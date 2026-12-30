import { useState, useEffect } from 'react'
import {
  getNotificationSettings,
  updateNotificationSettings,
} from '../api/alerts.js'
import Icon from '../components/Icon'
import {
  SectionHeader,
  LoadingState,
  ErrorState,
} from '../components/WorkspaceUI'
import './notification-settings.css'

function parseNumberList(raw, { min, max, label }) {
  const cleaned = (raw || '').trim()
  if (!cleaned) return { values: [] }

  const parts = cleaned
    .split(',')
    .map(p => p.trim())


  if (parts.length > 10) return { error: label + ' allows up to 10 timings.' }
  const values = []
  for (const part of parts) {
    const n = Number(part)
    if (!/^\d+$/.test(part) || !Number.isInteger(n) || n < min || n > max) {
      return {
        error: `${label} must be comma-separated whole numbers between ${min} and ${max}.`,
      }
    }
    values.push(n)
  }

  return { values: Array.from(new Set(values)).sort((a, b) => b - a) }
}

function changedFields(saved, next) {
  const patch = {}
  for (const [section, fields] of Object.entries(next)) {
    for (const [field, value] of Object.entries(fields)) {
      if (JSON.stringify(value) === JSON.stringify(saved[section][field])) continue
      patch[section] ??= {}
      patch[section][field] = value
    }
  }
  return patch
}

function toDraft(settings) {
  return {
    attendance: {
      whatsappEnabled: settings.attendance?.whatsappEnabled ?? true,
      emailEnabled: settings.attendance?.emailEnabled ?? true,
      delayMinutes: settings.attendance?.delayMinutes ?? 5,
    },
    fees: {
      whatsappEnabled: settings.fees?.whatsappEnabled ?? true,
      emailEnabled: settings.fees?.emailEnabled ?? true,
      daysBeforeText: (settings.fees?.daysBefore ?? [3, 1]).join(', '),
      overdueEnabled: settings.fees?.overdueEnabled ?? true,
    },
    membership: {
      whatsappEnabled: settings.membership?.whatsappEnabled ?? true,
      emailEnabled: settings.membership?.emailEnabled ?? true,
      daysBeforeText: (settings.membership?.daysBefore ?? [7, 1]).join(', '),
      expiredEnabled: settings.membership?.expiredEnabled ?? true,
    },
    appointments: {
      whatsappEnabled: settings.appointments?.whatsappEnabled ?? true,
      emailEnabled: settings.appointments?.emailEnabled ?? true,
      hoursBeforeText: (settings.appointments?.hoursBefore ?? [24, 2]).join(', '),
    },
  }
}

export default function NotificationSettings() {
  const [saved, setSaved] = useState(null)
  const [draft, setDraft] = useState(null)
  const [meta, setMeta] = useState(null)
  const [version, setVersion] = useState(0)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  function loadSettings() {
    setLoading(true)
    setNotice('')
    setError('')
    setSaved(null)
    setVersion(n => n + 1)
  }

  function applySettings(data) {
    if (!data?.meta || !data.settings) throw new Error('Notification settings unavailable.')
    setSaved(data.settings)
    setDraft(toDraft(data.settings))
    setMeta(data.meta)
  }

  useEffect(() => {
    let active = true
    getNotificationSettings()
      .then(data => {
        if (active) applySettings(data)
      })
      .catch(err => {
        if (active) setError(err.message || 'Unable to load notification settings.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [version])

  function updateSection(section, key, value) {
    setNotice('')
    setDraft(prev => ({
      ...prev,
      [section]: { ...prev[section], [key]: value },
    }))
  }

  async function handleSave(e) {
    e.preventDefault()
    if (!meta.isOwner || saving) return

    setError('')
    setNotice('')

    const delayMinutes = Number(draft.attendance.delayMinutes)
    if (draft.attendance.delayMinutes === '' || !Number.isInteger(delayMinutes) || delayMinutes < 0 || delayMinutes > 1440) {
      setError('Absence delay must be a whole number between 0 and 1440 minutes.')
      return
    }

    const feeDays = parseNumberList(draft.fees.daysBeforeText, {
      min: 0,
      max: 60,
      label: 'Fee reminder days',
    })
    if (feeDays.error) {
      setError(feeDays.error)
      return
    }

    const memberDays = parseNumberList(draft.membership.daysBeforeText, {
      min: 0,
      max: 90,
      label: 'Membership reminder days',
    })
    if (memberDays.error) {
      setError(memberDays.error)
      return
    }

    const apptHours = parseNumberList(draft.appointments.hoursBeforeText, {
      min: 1,
      max: 168,
      label: 'Appointment reminder hours',
    })
    if (apptHours.error) {
      setError(apptHours.error)
      return
    }

    const payload = {
      attendance: {
        whatsappEnabled: draft.attendance.whatsappEnabled,
        emailEnabled: draft.attendance.emailEnabled,
        delayMinutes,
      },
      fees: {
        whatsappEnabled: draft.fees.whatsappEnabled,
        emailEnabled: draft.fees.emailEnabled,
        daysBefore: feeDays.values,
        overdueEnabled: draft.fees.overdueEnabled,
      },
      membership: {
        whatsappEnabled: draft.membership.whatsappEnabled,
        emailEnabled: draft.membership.emailEnabled,
        daysBefore: memberDays.values,
        expiredEnabled: draft.membership.expiredEnabled,
      },
      appointments: {
        whatsappEnabled: draft.appointments.whatsappEnabled,
        emailEnabled: draft.appointments.emailEnabled,
        hoursBefore: apptHours.values,
      },
    }

    const patch = changedFields(saved, payload)
    if (!Object.keys(patch).length) {
      setNotice('No changes to save.')
      return
    }
    setSaving(true)
    try {
      const data = await updateNotificationSettings(patch)
      applySettings(data)
      const cancelled = data?.reconciled?.cancelled ?? 0
      const rescheduled = data?.reconciled?.rescheduled ?? 0
      const extras = []
      if (rescheduled > 0) extras.push(`${rescheduled} rescheduled`)
      if (cancelled > 0) extras.push(`${cancelled} cancelled`)
      const suffix = extras.length > 0 ? ` Pending reminders updated: ${extras.join(', ')}.` : ''
      setNotice(`Notification settings saved.${suffix}`)
    } catch (err) {
      setError(err.message || 'Failed to save notification settings.')
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <LoadingState message="Loading notification settings…" />

  if (!saved) {
    return <ErrorState message={error} onRetry={loadSettings} />
  }

  const readOnly = !meta.isOwner

  return (
    <form className="ws-section" onSubmit={handleSave}>
      <SectionHeader
        title="Notification Settings"
        subtitle="Configure automated WhatsApp and email channels and reminder timings for your workspace."
        actions={
          <button
            type="submit"
            className="g-button"
            disabled={saving || readOnly}
          >
            <Icon name="checkCircle" size={16} />
            <span>{saving ? 'Saving…' : 'Save Settings'}</span>
          </button>
        }
      />

      <div className="ns-meta-bar">
        <span><strong>Organisation:</strong> {meta.organizationName || 'Smart CRM'}</span>
        <span><strong>Timezone:</strong> {meta.timezone}</span>
        <span><strong>Country code:</strong> +{meta.defaultCountryCode}</span>
        <span><strong>WhatsApp mode:</strong> {meta.provider === 'whatsapp' ? 'Meta Cloud API' : 'Test mode (no WhatsApp messages sent)'}</span>
      </div>

      {readOnly && (
        <div className="ns-banner info">
          Read-only view: only the workspace owner can modify notification settings.
        </div>
      )}
      {error && <div className="ns-banner error">{error}</div>}
      {notice && <div className="ns-banner success">{notice}</div>}

      <div className="ns-grid">
        <section className="g-panel ns-card">
          <div className="ns-card-head">
            <div>
              <h3>Attendance / Absence</h3>
              <p>Notify guardians after a student is marked absent.</p>
            </div>
            <Icon name="tasks" size={18} />
          </div>

          <div className="ns-switches">
            <label className="ns-toggle">
              <input
                type="checkbox"
                checked={draft.attendance.whatsappEnabled}
                disabled={readOnly || saving}
                onChange={e => updateSection('attendance', 'whatsappEnabled', e.target.checked)}
              />
              <span>WhatsApp</span>
            </label>
            <label className="ns-toggle">
              <input
                type="checkbox"
                checked={draft.attendance.emailEnabled}
                disabled={readOnly || saving}
                onChange={e => updateSection('attendance', 'emailEnabled', e.target.checked)}
              />
              <span>Email</span>
            </label>
          </div>

          <div className="ns-field">
            <label htmlFor="ns-att-delay">Delay after marking absent (minutes)</label>
            <input
              id="ns-att-delay"
              type="number"
              required min={0}
              max={1440}
              disabled={readOnly || saving}
              value={draft.attendance.delayMinutes}
              onChange={e => updateSection('attendance', 'delayMinutes', e.target.value)}
            />
            <small>Default: 5 minutes. Changing this reschedules pending absence alerts.</small>
          </div>
        </section>

        <section className="g-panel ns-card">
          <div className="ns-card-head">
            <div>
              <h3>Fee Payment Reminders</h3>
              <p>Remind guardians about upcoming and overdue fee invoices.</p>
            </div>
            <Icon name="fees" size={18} />
          </div>

          <div className="ns-switches">
            <label className="ns-toggle">
              <input
                type="checkbox"
                checked={draft.fees.whatsappEnabled}
                disabled={readOnly || saving}
                onChange={e => updateSection('fees', 'whatsappEnabled', e.target.checked)}
              />
              <span>WhatsApp</span>
            </label>
            <label className="ns-toggle">
              <input
                type="checkbox"
                checked={draft.fees.emailEnabled}
                disabled={readOnly || saving}
                onChange={e => updateSection('fees', 'emailEnabled', e.target.checked)}
              />
              <span>Email</span>
            </label>
          </div>

          <div className="ns-field">
            <label htmlFor="ns-fee-days">Days before due date</label>
            <input
              id="ns-fee-days"
              type="text"
              disabled={readOnly || saving}
              placeholder="e.g. 3, 1"
              value={draft.fees.daysBeforeText}
              onChange={e => updateSection('fees', 'daysBeforeText', e.target.value)}
            />
            <small>Up to 10 days from 0 to 60, separated by commas. Use 0 for the due date.</small>
          </div>

          <label className="ns-toggle">
            <input
              type="checkbox"
              checked={draft.fees.overdueEnabled}
              disabled={readOnly || saving}
              onChange={e => updateSection('fees', 'overdueEnabled', e.target.checked)}
            />
            <span>Send overdue fee reminders</span>
          </label>
        </section>

        <section className="g-panel ns-card">
          <div className="ns-card-head">
            <div>
              <h3>Membership Expiry Reminders</h3>
              <p>Notify gym members before and after their plan expires.</p>
            </div>
            <Icon name="gym" size={18} />
          </div>

          <div className="ns-switches">
            <label className="ns-toggle">
              <input
                type="checkbox"
                checked={draft.membership.whatsappEnabled}
                disabled={readOnly || saving}
                onChange={e => updateSection('membership', 'whatsappEnabled', e.target.checked)}
              />
              <span>WhatsApp</span>
            </label>
            <label className="ns-toggle">
              <input
                type="checkbox"
                checked={draft.membership.emailEnabled}
                disabled={readOnly || saving}
                onChange={e => updateSection('membership', 'emailEnabled', e.target.checked)}
              />
              <span>Email</span>
            </label>
          </div>

          <div className="ns-field">
            <label htmlFor="ns-mem-days">Days before expiry</label>
            <input
              id="ns-mem-days"
              type="text"
              disabled={readOnly || saving}
              placeholder="e.g. 7, 1"
              value={draft.membership.daysBeforeText}
              onChange={e => updateSection('membership', 'daysBeforeText', e.target.value)}
            />
            <small>Up to 10 days from 0 to 90, separated by commas. Use 0 for the expiry date.</small>
          </div>

          <label className="ns-toggle">
            <input
              type="checkbox"
              checked={draft.membership.expiredEnabled}
              disabled={readOnly || saving}
              onChange={e => updateSection('membership', 'expiredEnabled', e.target.checked)}
            />
            <span>Send expired membership reminders</span>
          </label>
        </section>

        <section className="g-panel ns-card">
          <div className="ns-card-head">
            <div>
              <h3>Appointments &amp; Sessions</h3>
              <p>Remind clients and students ahead of bookings and sessions.</p>
            </div>
            <Icon name="calendar" size={18} />
          </div>

          <div className="ns-switches">
            <label className="ns-toggle">
              <input
                type="checkbox"
                checked={draft.appointments.whatsappEnabled}
                disabled={readOnly || saving}
                onChange={e => updateSection('appointments', 'whatsappEnabled', e.target.checked)}
              />
              <span>WhatsApp</span>
            </label>
            <label className="ns-toggle">
              <input
                type="checkbox"
                checked={draft.appointments.emailEnabled}
                disabled={readOnly || saving}
                onChange={e => updateSection('appointments', 'emailEnabled', e.target.checked)}
              />
              <span>Email</span>
            </label>
          </div>

          <div className="ns-field">
            <label htmlFor="ns-appt-hours">Hours before appointment</label>
            <input
              id="ns-appt-hours"
              type="text"
              disabled={readOnly || saving}
              placeholder="e.g. 24, 2"
              value={draft.appointments.hoursBeforeText}
              onChange={e => updateSection('appointments', 'hoursBeforeText', e.target.value)}
            />
            <small>Up to 10 timings from 1 to 168 hours, separated by commas.</small>
          </div>
        </section>
      </div>

      {!readOnly && (
        <div className="ns-actions">
          <button
            type="button"
            className="g-button secondary"
            disabled={saving}
            onClick={loadSettings}
          >
            Reset
          </button>
          <button type="submit" className="g-button" disabled={saving}>
            <Icon name="checkCircle" size={16} />
            <span>{saving ? 'Saving…' : 'Save Settings'}</span>
          </button>
        </div>
      )}
    </form>
  )
}
