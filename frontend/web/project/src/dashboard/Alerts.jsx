import { useState, useEffect, useCallback } from 'react'
import { useAlerts, setAlertsFromAPI } from '../alerts-store'
import { getAlerts, markAlertRead as apiMarkRead, retryAlert as apiRetry } from '../api/alerts.js'
import Icon from '../components/Icon'
import { SectionHeader, LoadingState, ErrorState, EmptyState, StatusText } from '../components/WorkspaceUI'
import './alerts.css'

const ALERT_TYPES = ['Fee Reminder', 'Appointment Reminder', 'Membership Reminder', 'Attendance Alert']

function alertIconName(type) {
  if (type === 'Fee Reminder') return 'fees'
  if (type === 'Membership Reminder') return 'gym'
  if (type === 'Attendance Alert') return 'tasks'
  return 'calendar'
}

export default function Alerts({ module }) {
  const entries = useAlerts()
  const [status, setStatus] = useState('Pending')
  const [type, setType] = useState('All Types')
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState('')

  const refreshAlerts = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await getAlerts(module ? { module } : {})
      const list = Array.isArray(res) ? res : res.data || []
      setAlertsFromAPI(list)
    } catch (err) {
      setError(err.message || 'Unable to load alerts.')
    } finally {
      setLoading(false)
    }
  }, [module])

  useEffect(() => {
    let mounted = true
    getAlerts(module ? { module } : {})
      .then(res => {
        if (!mounted) return
        const list = Array.isArray(res) ? res : res.data || []
        setAlertsFromAPI(list)
        setError('')
      })
      .catch(err => {
        if (mounted) setError(err.message || 'Unable to load alerts.')
      })
      .finally(() => {
        if (mounted) setLoading(false)
      })
    return () => { mounted = false }
  }, [module])

  async function handleMarkRead(id) {
    setBusyId(id)
    try {
      await apiMarkRead(id)
      await refreshAlerts()
    } catch (err) {
      setError(err.message || 'Failed to mark alert as read.')
    } finally {
      setBusyId('')
    }
  }

  async function handleRetry(id) {
    setBusyId(id)
    try {
      await apiRetry(id)
      await refreshAlerts()
    } catch (err) {
      setError(err.message || 'Failed to retry alert.')
    } finally {
      setBusyId('')
    }
  }

  const filteredByModule = module ? entries.filter(e => e.module === module) : entries
  const sentCount = filteredByModule.filter(e => (e.status || '').toUpperCase() === 'SENT').length
  const pendingCount = filteredByModule.filter(e => (e.status || '').toUpperCase() === 'PENDING').length
  const failedCount = filteredByModule.filter(e => (e.status || '').toUpperCase() === 'FAILED').length

  const visible = filteredByModule.filter(e => {
    const normStatus = (e.status || '').toUpperCase()
    const matchesStatus = normStatus === status.toUpperCase()
    const matchesType = type === 'All Types' || e.type === type
    const query = search.trim().toLowerCase()
    const matchesSearch = !query || `${e.recipient} ${e.message} ${e.contact} ${e.module}`.toLowerCase().includes(query)
    return matchesStatus && matchesType && matchesSearch
  })

  return (
    <div className="ws-section alerts-page">
      <SectionHeader
        title="Workspace Alerts"
        subtitle="Track pending, delivered, and failed notifications across all services."
        actions={
          <button type="button" className="g-button secondary" disabled={loading} onClick={refreshAlerts}>
            <Icon name="refresh" size={16} />
            <span>{loading ? 'Refreshing…' : 'Refresh'}</span>
          </button>
        }
      />

      <div className="ws-kpi-grid cols-3">
        <article className="ws-kpi-card">
          <div className="ws-kpi-top">
            <span className="ws-kpi-label">Pending Queue</span>
            <Icon name="clock" size={18} />
          </div>
          <strong className="ws-kpi-value">{pendingCount}</strong>
        </article>
        <article className="ws-kpi-card">
          <div className="ws-kpi-top">
            <span className="ws-kpi-label">Delivered</span>
            <Icon name="checkCircle" size={18} />
          </div>
          <strong className="ws-kpi-value">{sentCount}</strong>
        </article>
        <article className="ws-kpi-card">
          <div className="ws-kpi-top">
            <span className="ws-kpi-label">Failed</span>
            <Icon name="alertCircle" size={18} />
          </div>
          <strong className={`ws-kpi-value${failedCount > 0 ? ' danger' : ''}`}>{failedCount}</strong>
        </article>
      </div>

      <div className="al-toolbar">
        <div className="al-tabs" role="tablist" aria-label="Alert delivery status">
          {['Pending', 'Sent', 'Failed'].map(tab => (
            <button
              type="button"
              key={tab}
              role="tab"
              aria-selected={status === tab}
              className={status === tab ? 'active' : ''}
              onClick={() => setStatus(tab)}
            >
              {tab}
            </button>
          ))}
        </div>
        <div className="ws-search-field">
          <Icon name="search" size={17} />
          <input
            type="search"
            aria-label="Search alerts"
            placeholder="Search recipients or messages…"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
      </div>

      <div className="al-filters" role="group" aria-label="Alert types">
        {['All Types', ...ALERT_TYPES].map(value => (
          <button
            type="button"
            key={value}
            aria-pressed={type === value}
            className={type === value ? 'active' : ''}
            onClick={() => setType(value)}
          >
            {value}
          </button>
        ))}
      </div>

      {loading ? (
        <LoadingState message="Loading alerts…" />
      ) : error ? (
        <ErrorState message={error} onRetry={refreshAlerts} />
      ) : visible.length === 0 ? (
        <EmptyState
          icon="alerts"
          title={`No ${status.toLowerCase()} alerts`}
          description="Try switching tabs or adjusting your search query."
        />
      ) : (
        <div className="al-list">
          {visible.map(entry => {
            const id = entry._id || entry.id
            const upperStatus = (entry.status || 'PENDING').toUpperCase()
            return (
              <article className={`al-card${entry.read ? ' read' : ''}`} key={id}>
                <span className="al-icon">
                  <Icon name={alertIconName(entry.type)} size={18} />
                </span>
                <div className="al-body">
                  <div className="al-heading">
                    <h2>{entry.type}</h2>
                    <small>{entry.createdAt ? new Date(entry.createdAt).toLocaleString() : ''}</small>
                  </div>
                  <p>{entry.message}</p>
                  <small>To: {entry.recipient} · {entry.contact}</small>
                  <div className="al-meta">
                    <StatusText status={upperStatus} />
                    <span>{(entry.module || 'school').toUpperCase()}</span>
                    <span>{entry.channel}</span>
                    {upperStatus === 'FAILED' && (
                      <button
                        type="button"
                        disabled={busyId === id}
                        onClick={() => handleRetry(id)}
                      >
                        Retry
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleMarkRead(id)}
                      disabled={entry.read || busyId === id}
                    >
                      {entry.read ? 'Read' : 'Mark read'}
                    </button>
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}
