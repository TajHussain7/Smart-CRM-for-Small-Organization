import { useState, useEffect, useRef } from 'react'
import { loadAlerts, markAlertRead, markAllAlertsRead, retryAlert } from '../api/alerts.js'
import Icon from '../components/Icon'
import { SectionHeader, LoadingState, ErrorState, EmptyState, StatusText } from '../components/WorkspaceUI'
import './alerts.css'

const ALERT_TYPES = ['Fee Reminder', 'Appointment Reminder', 'Membership Reminder', 'Attendance Alert', 'Subscription Reminder']
const AUTO_REFRESH_INTERVAL_MS = 30_000
const VISIBILITY_REFRESH_MIN_AGE_MS = 5_000

function alertIconName(type) {
  if (type === 'Fee Reminder') return 'fees'
  if (type === 'Membership Reminder') return 'gym'
  if (type === 'Attendance Alert') return 'tasks'
  if (type === 'Subscription Reminder') return 'clock'
  return 'calendar'
}

export default function Alerts({ module }) {
  const [result, setResult] = useState(null)
  const [status, setStatus] = useState('All')
  const [type, setType] = useState('All Types')
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busyId, setBusyId] = useState('')
  const [reload, setReload] = useState(0)
  const [limit, setLimit] = useState(30)
  const [lastUpdated, setLastUpdated] = useState(null)

  const inFlightRef = useRef(false)
  const requestIdRef = useRef(0)
  const hasResultRef = useRef(false)
  const silentRef = useRef(false)
  const busyIdRef = useRef('')
  const lastUpdatedRef = useRef(0)
  const prevModuleRef = useRef(module)

  useEffect(() => {
    busyIdRef.current = busyId
  }, [busyId])

  function refreshAlerts({ silent = false } = {}) {
    silentRef.current = silent
    if (!silent) {
      setError('')
      if (!hasResultRef.current) setLoading(true)
    }
    setRefreshing(true)
    setReload(n => n + 1)
  }

  useEffect(() => {
    let active = true
    const isModuleSwitch = prevModuleRef.current !== module
    prevModuleRef.current = module
    const isSilent = silentRef.current && !isModuleSwitch && hasResultRef.current
    silentRef.current = false

    const reqId = ++requestIdRef.current
    inFlightRef.current = true

    loadAlerts(module)
      .then(data => {
        if (!active || reqId !== requestIdRef.current) return
        hasResultRef.current = true
        lastUpdatedRef.current = Date.now()
        setResult(data)
        setError('')
        setLastUpdated(new Date(lastUpdatedRef.current))
      })
      .catch(err => {
        if (!active || reqId !== requestIdRef.current) return
        if (!isSilent || !hasResultRef.current) {
          setError(err.message || 'Unable to load alerts.')
        }
      })
      .finally(() => {
        if (reqId !== requestIdRef.current) return
        inFlightRef.current = false
        if (active) {
          setLoading(false)
          setRefreshing(false)
        }
      })

    return () => {
      active = false
      inFlightRef.current = false
    }
  }, [module, reload])

  useEffect(() => {
    function triggerAutoRefresh() {
      if (document.hidden || inFlightRef.current || busyIdRef.current) return
      silentRef.current = true
      setRefreshing(true)
      setReload(n => n + 1)
    }

    const intervalId = window.setInterval(triggerAutoRefresh, AUTO_REFRESH_INTERVAL_MS)

    function handleVisibilityChange() {
      if (document.hidden) return
      if (Date.now() - lastUpdatedRef.current >= VISIBILITY_REFRESH_MIN_AGE_MS) {
        triggerAutoRefresh()
      }
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)
    return () => {
      window.clearInterval(intervalId)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [module, reload])

  async function perform(id, action) {
    if (busyId || loading) return
    setBusyId(id)
    setNotice('')
    try {
      if (action === 'retry') {
        const updated = await retryAlert(id)
        setNotice(updated.status === 'FAILED'
          ? 'Retry failed. Check the alert details.'
          : 'Retry status: ' + updated.status)
      } else if (action === 'all') {
        await markAllAlertsRead()
        setNotice('All workspace alerts marked as read.')
      } else {
        await markAlertRead(id)
        setNotice('Alert marked as read.')
      }
    } catch (err) {
      setNotice(err.message || 'Unable to update alert.')
    } finally {
      setBusyId('')
      refreshAlerts({ silent: hasResultRef.current })
    }
  }

  const entries = result?.items ?? []
  const sentCount = entries.filter(e => (e.status || '').toUpperCase() === 'SENT').length
  const pendingCount = entries.filter(e => (e.status || '').toUpperCase() === 'PENDING').length
  const failedCount = entries.filter(e => (e.status || '').toUpperCase() === 'FAILED').length

  const visible = entries.filter(e => {
    const normStatus = (e.status || '').toUpperCase()
    const matchesStatus = status === 'All' || normStatus === status.toUpperCase()
    const matchesType = type === 'All Types' || e.type === type
    const query = search.trim().toLowerCase()
    const matchesSearch = !query || `${e.recipient} ${e.message} ${e.contact} ${e.module} ${e.channel} ${e.type}`.toLowerCase().includes(query)
    return matchesStatus && matchesType && matchesSearch
  })

  const isBusyRefreshing = loading || refreshing

  return (
    <div className="ws-section alerts-page">
      <SectionHeader
        title="Workspace Alerts"
        subtitle="Track notification status across your workspace. Sent does not confirm receipt."
        actions={
          <div className="al-header-actions">
            {lastUpdated && (
              <span className="al-updated" title="Automatically refreshes every 30 seconds">
                Auto-refresh 30s · Updated {lastUpdated.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
              </span>
            )}
            <button
              type="button"
              className="g-button secondary"
              disabled={isBusyRefreshing || !!busyId}
              onClick={() => { setNotice(''); refreshAlerts() }}
            >
              <Icon name="refresh" size={16} />
              <span>{isBusyRefreshing ? 'Refreshing…' : 'Refresh'}</span>
            </button>
          </div>
        }
      />

      <div className="ws-kpi-grid cols-3">
        <article className="ws-kpi-card">
          <div className="ws-kpi-top">
            <span className="ws-kpi-label">Pending Queue</span>
            <Icon name="clock" size={18} />
          </div>
          <strong className="ws-kpi-value">{result && !error ? pendingCount : '—'}</strong>
        </article>
        <article className="ws-kpi-card">
          <div className="ws-kpi-top">
            <span className="ws-kpi-label">Sent</span>
            <Icon name="checkCircle" size={18} />
          </div>
          <strong className="ws-kpi-value">{result && !error ? sentCount : '—'}</strong>
        </article>
        <article className="ws-kpi-card">
          <div className="ws-kpi-top">
            <span className="ws-kpi-label">Failed</span>
            <Icon name="alertCircle" size={18} />
          </div>
          <strong className={`ws-kpi-value${failedCount > 0 ? ' danger' : ''}`}>{result && !error ? failedCount : '—'}</strong>
        </article>
      </div>

      <div className="al-controls">
        {!module && (
          <button className="g-button secondary" disabled={!result?.count || !!busyId || loading || !!error}
            onClick={() => perform('all', 'all')}>Mark all workspace alerts as read</button>
        )}
        <a className="g-button secondary" href="#school-notification-settings">Notification settings</a>
      </div>
      {notice && <p role="status">{notice}</p>}
      <div className="al-toolbar">
        <div className="al-tabs" role="tablist" aria-label="Alert delivery status">
          {['All', 'Pending', 'Processing', 'Sent', 'Failed', 'Cancelled'].map(tab => (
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
        <ErrorState message={error} onRetry={() => refreshAlerts()} />
      ) : visible.length === 0 ? (
        <EmptyState
          icon="alerts"
          title="No matching alerts"
          description="Try switching tabs or adjusting your search query."
        />
      ) : (
        <div className="al-list">
          {visible.slice(0, limit).map(entry => {
            const id = entry._id || entry.id
            const upperStatus = entry.status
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
                  {entry.scheduledFor && upperStatus === 'PENDING' && (
                    <small>Scheduled: {new Date(entry.scheduledFor).toLocaleString()}</small>
                  )}
                  {entry.sentAt && <small>Sent: {new Date(entry.sentAt).toLocaleString()}</small>}
                  {entry.retryCount > 0 && <small>Retries: {entry.retryCount}</small>}
                  {entry.lastError && upperStatus !== 'SENT' && <small>{entry.lastError}</small>}
                  <div className="al-meta">
                    <StatusText status={upperStatus} />
                    {entry.type !== 'Subscription Reminder' && <span>{(entry.module || 'school').toUpperCase()}</span>}
                    <span>{entry.channel}</span>
                    {upperStatus === 'FAILED' && (
                      <button
                        type="button"
                        disabled={!!busyId}
                        onClick={() => perform(id, 'retry')}
                      >
                        Retry
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => perform(id, 'read')}
                      disabled={entry.read || !!busyId}
                    >
                      {entry.read ? 'Read' : 'Mark read'}
                    </button>
                  </div>
                </div>
              </article>
            )
          })}
          {visible.length > limit && (
            <button className="g-button secondary" onClick={() => setLimit(n => n + 30)}>Show more alerts</button>
          )}
        </div>
      )}
    </div>
  )
}
