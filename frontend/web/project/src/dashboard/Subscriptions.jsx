import { useEffect, useState } from 'react'
import { request } from '../api/client'

const base = '/subscriptions'
const write = (path, method, body) => request(path, { method, body: JSON.stringify(body) })
const planName = plan => plan === 'TRIAL' ? 'Free trial' : readable(plan)
const readable = value => value[0] + value.slice(1).toLowerCase()

function Summary({ item }) {
  return <div>
    <h3>{planName(item.plan)} · {readable(item.status)}</h3>
    <p>{item.expiresAt ? 'Expiry ' + new Date(item.expiresAt).toLocaleString() : 'No scheduled expiry'}</p>
    <p>{['school', 'gym', 'barber'].filter(key => item[key]).map(readable).join(' + ') || 'Module access paused. Contact the subscription administrator.'}</p>
  </div>
}

export default function Subscriptions({ account, refresh }) {
  const [rows, setRows] = useState([])
  const [id, select] = useState('')
  const [months, term] = useState(1)
  const [notice, message] = useState('')
  const [error, fail] = useState('')
  const [busy, lock] = useState(false)
  const [version, reload] = useState(0)
  const workspace = rows.find(w => w._id === id)
  const path = base + '/' + id
  useEffect(() => {
    if (!account.superAdmin) return
    let active = true
    request(base).then(list => { if (active) setRows(list) })
      .catch(err => { if (active) fail(err.message) })
    return () => { active = false }
  }, [version, account.superAdmin])
  function clear() {
    fail('')
    message('')
  }
  async function run(task, text) {
    if (busy) return
    lock(true)
    fail('')
    message('')
    try {
      await task()
      clear()
      message(text)
      setRows([])
      reload(v => v + 1)
      refresh()
    } catch (err) { fail(err.message) }
    finally { lock(false) }
  }
  function change(action) {
    const extra = action === 'ACTIVATE' ? { plan: 'BASIC', months } : action === 'RENEW' ? { months } : {}
    const detail = action === 'ACTIVATE' ? 'Basic for ' + months + ' month(s) starting now. This replaces the existing term.' :
      action === 'RENEW' ? 'Extend by ' + months + ' month(s).' : 'Access will change immediately.'
    if (window.confirm(readable(action) + ' ' + workspace.name + '? ' + detail)) {
      run(() => write(path, 'PATCH', { action, ...extra, revision: workspace.revision }), 'Subscription updated.')
    }
  }
  return <div className="ws-section">
    <section className="g-panel g-form">
      <h2>My subscription</h2>
      <Summary item={account} />
      {!account.superAdmin && <p>Contact your Super Admin for plan changes.</p>}
      {account.superAdmin && <>
        <h3>Super Admin</h3>
        <label>Workspace
          <select disabled={busy} value={id} onChange={e => { clear(); select(e.target.value) }}>
            <option value="">Select workspace</option>
            {rows.map(w => <option key={w._id} value={w._id}>{w.name} · {w._id.slice(-6)}</option>)}
          </select>
        </label>
        {workspace && <Summary item={workspace} />}
      </>}
      {error && <p role="alert" className="msg-banner msg-error">{error}</p>}
      {notice && <p role="status" className="msg-banner msg-success">{notice}</p>}
      <button className="g-button secondary" disabled={busy} onClick={() => { clear(); reload(v => v + 1); refresh() }}>Refresh</button>
    </section>
    {workspace && <section className="g-panel g-form">
      <h3>Manage subscription</h3>
      <p>Basic plan · School + Gym + Barber</p>
      <div className="g-form-grid">
        <label>Term<select value={months} onChange={e => term(Number(e.target.value))}>
          <option value={1}>1 month</option><option value={12}>12 months</option>
        </select></label>
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
        {['ACTIVATE',
          ...(!['TRIAL','LEGACY'].includes(workspace.plan) && workspace.status !== 'SUSPENDED' ? ['RENEW'] : []),
          ...(workspace.status === 'ACTIVE' ? ['SUSPEND'] : []),
          ...(workspace.status === 'SUSPENDED' ? ['RESUME'] : []),
          ...(workspace.status !== 'EXPIRED' ? ['EXPIRE'] : []),
        ].map(action => <button key={action} className="g-button secondary" disabled={busy} onClick={() => change(action)}>{readable(action)}</button>)}
      </div>
    </section>}
  </div>
}
