import { useEffect, useState } from 'react'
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

  return <section className="g-panel plan-card" aria-label="Device Analytics">
    <div className="plan-top">
      <div><h2>Device Analytics</h2><p>Android · Production</p></div>
      <button className="g-button secondary" disabled={loading} onClick={() => {
        setLoading(true)
        setError('')
        setVersion(v => v + 1)
      }}>{loading ? 'Checking…' : 'Refresh devices'}</button>
    </div>
    {error && <p role="alert">{error}</p>}
    {data && <>
      <dl className="plan-facts" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 155px), 1fr))' }}>
        <div><dt>Reported installs · 90 days</dt><dd>{data.total}</dd></div>
        <div><dt>Active · 7 days</dt><dd>{data.active}</dd></div>
        <div><dt>Latest update</dt><dd>{data.updated ?? '—'}</dd></div>
        <div><dt>Not confirmed</dt><dd>{data.pending ?? '—'}</dd></div>
      </dl>
      {data.release ? <div>
        <p>Latest release · {data.release.id.slice(0, 8)} · {new Date(data.release.published).toLocaleString()}</p>
        {data.total > 0 && <>
          <progress max={data.total} value={data.updated} aria-label="Latest update adoption" />
          <strong>{Math.round(data.updated / data.total * 100)}% on the latest update</strong>
        </>}
      </div> : <p>Latest release unavailable. Try refreshing.</p>}
      <p>{data.lastSeen ? 'Last check-in · ' + new Date(data.lastSeen).toLocaleString() : 'Waiting for the first Android check-in.'}</p>
    </>}
    <small>Counts installations that opened a tracking-enabled version. Reinstalls may count again. Uninstalls are not detected.</small>
  </section>
}
