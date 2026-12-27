import { useState, useEffect } from 'react'
import { money, visitLabel } from './barber-store'
import { getClientById, updateClient as apiUpdateClient } from '../api/barber.js'
import Icon from '../components/Icon'
import { SectionHeader, LoadingState, ErrorState, StatusText } from '../components/WorkspaceUI'

const BARBER_TABS = [
  { id: '#barber-clients', href: '#barber-clients', label: 'Clients', icon: 'people' },
  { id: '#barber-appointments', href: '#barber-appointments', label: 'Appointments', icon: 'calendar' },
  { id: '#barber-payments', href: '#barber-payments', label: 'Record Service', icon: 'wallet' },
  { id: '#barber-reports', href: '#barber-reports', label: 'Reports', icon: 'reports' },
]

export default function ClientProfile({ clientId }) {
  const [client, setClient] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [editing, setEditing] = useState(false)
  const [all, setAll] = useState(false)
  const [notice, setNotice] = useState('')
  const [saving, setSaving] = useState(false)
  const [reload, setReload] = useState(0)

  useEffect(() => {
    let mounted = true
    getClientById(clientId)
      .then(res => {
        if (!mounted) return
        setClient(res)
        setError('')
        setLoading(false)
      })
      .catch(err => {
        if (!mounted) return
        setClient(null)
        setError(err.message || 'Unable to load client details.')
        setLoading(false)
      })
    return () => { mounted = false }
  }, [clientId, reload])

  if (loading) {
    return (
      <div className="ws-section barber">
        <SectionHeader
          title="Barber Client Profile"
          tabs={BARBER_TABS}
          currentTab="#barber-clients"
          actions={
            <a className="g-button secondary" href="#barber-clients">
              <Icon name="back" size={16} />
              <span>Back to Clients</span>
            </a>
          }
        />
        <LoadingState message="Loading client profile…" />
      </div>
    )
  }

  if (!client) {
    return (
      <div className="ws-section barber">
        <SectionHeader
          title="Barber Client Profile"
          tabs={BARBER_TABS}
          currentTab="#barber-clients"
          actions={
            <a className="g-button secondary" href="#barber-clients">
              <Icon name="back" size={16} />
              <span>Back to Clients</span>
            </a>
          }
        />
        <ErrorState
          title="Client not found"
          message={error || 'The requested client profile could not be found.'}
          onRetry={() => { setLoading(true); setError(''); setReload(v => v + 1) }}
        />
      </div>
    )
  }

  const history = client.visitHistory || client.history || []
  const points = client.loyaltyPoints || client.points || 0
  const remaining = Math.max(0, 3000 - points)

  async function save(event) {
    event.preventDefault()
    setSaving(true)
    setNotice('')
    const data = new FormData(event.currentTarget)
    const prefs = (data.get('preferences') || '').split(',').map(p => p.trim()).filter(Boolean)

    try {
      const updated = await apiUpdateClient(client._id || client.id, {
        name: data.get('name'),
        phone: data.get('phone'),
        email: data.get('email'),
        notes: data.get('notes'),
        preferences: prefs,
      })
      setClient(updated)
      setNotice('Client profile updated successfully.')
      setEditing(false)
    } catch (err) {
      setNotice(err.message || 'Failed to update client profile.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="ws-section barber">
      <SectionHeader
        title="Barber Client Profile"
        subtitle={`${client.name} · ${client.phone}`}
        tabs={BARBER_TABS}
        currentTab="#barber-clients"
        actions={
          <>
            <a className="g-button secondary" href="#barber-clients">
              <Icon name="back" size={16} />
              <span>Back to Clients</span>
            </a>
            <button
              type="button"
              className={editing ? 'g-button secondary' : 'g-button'}
              onClick={() => { setEditing(!editing); setNotice('') }}
            >
              <Icon name={editing ? 'close' : 'edit'} size={16} />
              <span>{editing ? 'Cancel' : 'Edit Profile'}</span>
            </button>
          </>
        }
      />

      {notice && (
        <p role="status" className={`msg-banner ${/success/i.test(notice) ? 'msg-success' : 'msg-error'}`}>
          {notice}
        </p>
      )}

      {editing ? (
        <form className="g-panel bp-edit" onSubmit={save}>
          <h2>Edit {client.name}</h2>
          {[
            ['name', 'Full Name', 'text', true],
            ['email', 'Email (optional)', 'email', false],
            ['phone', 'Phone', 'tel', true],
          ].map(([key, label, type, isRequired]) => (
            <label key={key}>
              <span>{label}{isRequired && <span className="required-mark" aria-hidden="true">*</span>}</span>
              <input required={isRequired} name={key} type={type} defaultValue={client[key] || ''} />
            </label>
          ))}
          <label>
            Staff Notes
            <textarea name="notes" rows={4} defaultValue={client.notes || ''} />
          </label>
          <label>
            Preferences (comma separated)
            <input name="preferences" defaultValue={client.preferences?.join(', ') || ''} />
          </label>
          <button className="g-button" type="submit" disabled={saving}>
            {saving ? 'Saving…' : 'Save Changes'}
          </button>
        </form>
      ) : (
        <div className="bp-layout">
          <div style={{ display: 'grid', gap: 20 }}>
            <section className="g-panel bp-identity" style={{ marginBottom: 0 }}>
              <span className="bp-avatar">
                {client.name.split(' ').slice(0, 2).map(n => n[0]).join('').toUpperCase()}
              </span>
              <h2>{client.name}</h2>
              <div style={{ marginTop: 8 }}>
                <StatusText status={points >= 2000 ? 'Premium Member' : 'Loyalty Member'} tone="accent" />
              </div>
              <dl>
                {[
                  ['Email', client.email || 'Not provided'],
                  ['Phone', client.phone],
                  ['Client Since', client.createdAt ? visitLabel(client.createdAt.split('T')[0]) : 'Recently'],
                ].map(([label, value]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
            </section>
            <section className="bp-loyalty">
              <small>LOYALTY PROGRAM</small>
              <h2>{points.toLocaleString()} <span>points</span></h2>
              <progress aria-label="Progress toward Gold Status" value={Math.min(points, 3000)} max={3000} />
              <p>
                {remaining ? `${remaining.toLocaleString()} points until Gold Status reward` : 'Gold Status reward reached'}
              </p>
            </section>
          </div>
          <div style={{ display: 'grid', gap: 20 }}>
            <section className="g-panel" style={{ marginBottom: 0 }}>
              <div className="g-panel-head">
                <h2>Service History</h2>
                {history.length > 3 && (
                  <button type="button" className="g-link" onClick={() => setAll(!all)}>
                    {all ? 'Show Less' : 'View All'}
                  </button>
                )}
              </div>
              {(all ? history : history.slice(0, 3)).map((visit, idx) => (
                <div className="b-service" key={visit._id || idx}>
                  <span className="b-scissors"><Icon name="scissors" size={18} /></span>
                  <span>
                    <strong>{visit.serviceName || visit.name || 'Barber Service'}</strong>
                    <small>{visitLabel(visit.date?.split('T')[0])} · Stylist: {visit.stylist || 'Barber Staff'}</small>
                  </span>
                  <span className="bp-price">
                    <strong>{money(visit.amountInPaisas || visit.cents || 100000)}</strong>
                    <div style={{ marginTop: 4 }}><StatusText status="Completed" tone="good" /></div>
                  </span>
                </div>
              ))}
              {!history.length && <p className="g-empty">No services recorded for this client yet.</p>}
            </section>
            <section className="g-panel" style={{ marginBottom: 0 }}>
              <div className="g-panel-head">
                <h2>Staff Notes</h2>
                <button type="button" className="ws-text-btn" onClick={() => setEditing(true)}>
                  <Icon name="edit" size={14} />
                  <span>Edit</span>
                </button>
              </div>
              <p className="bp-note">{client.notes || 'No staff notes added yet.'}</p>
            </section>
            <section className="g-panel" style={{ marginBottom: 0 }}>
              <div className="g-panel-head">
                <h2>Preferences</h2>
              </div>
              <div className="bp-preferences">
                {client.preferences?.length ? (
                  client.preferences.map((p, i) => <span key={i}>{p}</span>)
                ) : (
                  <p className="g-muted" style={{ margin: 0 }}>No preferences added yet.</p>
                )}
              </div>
            </section>
          </div>
        </div>
      )}
    </div>
  )
}
