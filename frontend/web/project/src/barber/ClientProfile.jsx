import { barberTabs as BARBER_TABS } from './tabs'
import { useState, useEffect } from 'react'
import { visitLabel } from './barber-store'
import { getAppointments, getClientById, updateClient as apiUpdateClient } from '../api/barber.js'
import Icon from '../components/Icon'
import { SectionHeader, LoadingState, ErrorState, StatusText } from '../components/WorkspaceUI'



export default function ClientProfile({ clientId }) {
  const [client, setClient] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [editing, setEditing] = useState(false)
  const [history, setHistory] = useState([])
  const [all, setAll] = useState(false)
  const [notice, setNotice] = useState('')
  const [saving, setSaving] = useState(false)
  const [reload, setReload] = useState(0)

  useEffect(() => {
    let mounted = true
    Promise.all([getClientById(clientId), getAppointments({ clientId })])
      .then(([res, visits]) => {
        if (!mounted) return
        setClient(res)
        setHistory(visits)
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

  const points = client.loyaltyPoints || client.points || 0

  async function save(event) {
    event.preventDefault()
    setSaving(true)
    setNotice('')
    const data = new FormData(event.currentTarget)
    try {
      const updated = await apiUpdateClient(client._id || client.id, {
        notes: data.get('notes'),
        style: 'Cutting',
        preferences: ['Cutting'],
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
          <p>{client.phone} {client.email}</p>
          <label>
            Staff Notes
            <textarea name="notes" rows={4} defaultValue={client.notes || ''} />
          </label>
          <p>Service preference: Cutting</p>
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
                <StatusText status={client.loyaltyMember ? client.loyaltyTier : 'Not enrolled'} tone="accent" />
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
            </section>
          </div>
          <div style={{ display: 'grid', gap: 20 }}>
            <section className="g-panel" style={{ marginBottom: 0 }}>
              <div className="g-panel-head">
                <h2>Appointment History</h2>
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
                    <strong>{visit.serviceId?.name || 'Barber Service'}</strong>
                    <small>{visitLabel(visit.date?.split('T')[0])} · {visit.time} · Stylist: {visit.barberId?.name || 'Unassigned'}</small>
                  </span>
                  <StatusText status={visit.status} />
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
