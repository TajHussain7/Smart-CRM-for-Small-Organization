import { useEffect, useState } from 'react'
import Icon from '../components/Icon'
import './device-analytics.css'
import { request } from '../api/client'

export default function DeviceAnalytics() {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [version, setVersion] = useState(0)
  useEffect(() => {
    let active = true
    request('/subscriptions/devices')
      .then(result => { if (active) setData(result) })
      .catch(err => { if (active) setError(err.message) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [version])

  const known = data?.release && data.updated != null && data.total > 0
  const percent = known ? data.updated / data.total * 100 : 0
  const label = percent > 99 && percent < 100 ? '>99%' : percent > 0 && percent < 1 ? '<1%' : Math.round(percent) + '%'
  const date = value => new Date(value).toLocaleString('en-GB', {
    day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  })

  return <section className="g-panel device-analytics" aria-label="Device Analytics" aria-busy={loading}>
    <div className="device-head">
      <div>
        <h2>Device Analytics</h2>
        <span className="device-label">Android &middot; Production</span>
      </div>
      <button className="g-button secondary" aria-label="Refresh devices" disabled={loading} onClick={() => {
        setLoading(true)
        setError('')
        setVersion(v => v + 1)
      }}>
        <Icon name="refresh" size={16} />
        <span>{loading ? 'Checking...' : 'Refresh'}</span>
      </button>
    </div>
    {error && <p role="alert" className="msg-banner msg-error">{data && 'Showing previous results. '}{error}</p>}
    {loading && !data && <div className="device-empty" role="status">Checking Android installations...</div>}
    {data && <>
      <div className="device-summary">
        {known ? <div className="device-adoption">
          <div className="device-meter" role="img" aria-label={label + ' on the latest update'}>
            <div className="device-dial" style={{ '--adoption': percent + '%' }} />
            <strong>{label}</strong>
          </div>
          <div className="device-legend">
            <strong>Update adoption</strong>
            <dl>
              <div><dt>Latest update</dt><dd>{data.updated.toLocaleString()}</dd></div>
              <div><dt>Not confirmed</dt><dd>{data.pending?.toLocaleString() ?? 'N/A'}</dd></div>
            </dl>
          </div>
        </div> : <div className="device-empty" role="status">
          <strong>{data.total ? 'Release unavailable' : 'Waiting for the first check-in'}</strong><br />
          {data.total ? 'Refresh to check the latest release again.' : 'Counts appear when a compatible Android app opens online.'}
        </div>}
        <dl className="device-counts">
          <div><dt className="device-label"><Icon name="reports" size={17} />Reported installs</dt>
            <dd>{data.total.toLocaleString()}</dd><small>Last 90 days</small></div>
          <div><dt className="device-label"><Icon name="checkCircle" size={17} />Active devices</dt>
            <dd>{data.active.toLocaleString()}</dd><small>Last 7 days</small></div>
        </dl>
      </div>
      {(data.release || data.lastSeen) && <div className="device-meta">
        {data.release && <span className="device-label"><Icon name="calendar" size={16} />Released {date(data.release.published)}</span>}
        {data.lastSeen && <span className="device-label"><Icon name="clock" size={16} />Last check-in {date(data.lastSeen)}</span>}
      </div>}
    </>}
    <details className="device-help">
      <summary>How devices are counted</summary>
      <p>Each installation that checked in within 90 days counts once. Reinstalling may create a new entry. Uninstalls cannot be detected.</p>
      <p>Not confirmed means the last check-in reported an older version or the original APK.</p>
      {data?.release && <span>Release ID &middot; {data.release.id.slice(0, 8)}</span>}
    </details>
  </section>
}
