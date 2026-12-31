import { useEffect, useState } from 'react'
import { request } from '../api/client'

const base = '/subscriptions'
const today = () => new Date(Date.now() + 18000000).toISOString().slice(0, 10)
const write = (path, method, body) => request(path, { method, body: JSON.stringify(body) })
const readable = value => value[0] + value.slice(1).toLowerCase()

function Summary({ item }) {
  return <div>
    <h3>{readable(item.plan)} · {readable(item.status)}</h3>
    <p>{item.expiresAt ? 'Expiry ' + new Date(item.expiresAt).toLocaleString() : 'No scheduled expiry'}</p>
    <p>{['school', 'gym', 'barber'].filter(key => item[key]).map(readable).join(' + ') || 'Module access paused. Contact the subscription administrator.'}</p>
  </div>
}

export default function Subscriptions({ account, refresh, attendance }) {
  const [rows, setRows] = useState([])
  const [id, select] = useState('')
  const [date, setDate] = useState(today)
  const [teacherId, choose] = useState('')
  const [roster, setRoster] = useState(null)
  const [plan, setPlan] = useState('BASIC')
  const [months, term] = useState(1)
  const [notice, message] = useState('')
  const [error, fail] = useState('')
  const [busy, lock] = useState(false)
  const [version, reload] = useState(0)
  const workspace = rows.find(w => w._id === id)
  const path = base + '/' + id
  const register = path + '/teacher-attendance'
  const record = roster?.records.find(r => r.teacherId === teacherId)
  const showRegister = attendance && workspace?.school && !!date
  useEffect(() => {
    if (!account.superAdmin) return
    let active = true
    request(base).then(list => { if (active) setRows(list) })
      .catch(err => { if (active) fail(err.message) })
    return () => { active = false }
  }, [version, account.superAdmin])
  useEffect(() => {
    if (!showRegister) return
    let active = true
    request(register + '?date=' + date)
      .then(data => { if (active) setRoster(data) })
      .catch(err => { if (active) fail(err.message) })
    return () => { active = false }
  }, [register, date, version, showRegister])
  function clear() {
    fail('')
    message('')
    setRoster(null)
    choose('')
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
    const extra = action === 'ACTIVATE' ? { plan, months } : action === 'RENEW' ? { months } : {}
    const detail = action === 'ACTIVATE' ? plan + ' for ' + months + ' month(s) starting now. This replaces the existing term.' :
      action === 'RENEW' ? 'Extend by ' + months + ' month(s).' : 'Access will change immediately.'
    if (window.confirm(readable(action) + ' ' + workspace.name + '? ' + detail)) {
      run(() => write(path, 'PATCH', { action, ...extra, revision: workspace.revision }), 'Subscription updated.')
    }
  }
  return <div className="ws-section">
    <section className="g-panel g-form">
      <h2>{attendance ? 'Teacher attendance' : 'My subscription'}</h2>
      {!attendance && <Summary item={account} />}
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
    {workspace && !attendance && <section className="g-panel g-form">
      <h3>Manage subscription</h3>
      <div className="g-form-grid">
        <label>New plan<select value={plan} onChange={e => setPlan(e.target.value)}>
          <option value="BASIC">Basic · School</option>
          <option value="STANDARD">Standard · School + Gym</option>
          <option value="PREMIUM">Premium · School + Gym + Barber</option>
        </select></label>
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
    {attendance && workspace?.school && <section className="g-panel g-form">
      <label>Date<input type="date" value={date} disabled={busy} onChange={e => { clear(); setDate(e.target.value) }} /></label>
      {roster && <>
        <h3>Daily register · {roster.records.length} marked</h3>
        {!roster.teachers.length && <p>No teachers registered.</p>}
        <label>Teacher<select disabled={busy} value={teacherId} onChange={e => { choose(e.target.value); message(''); fail('') }}>
          <option value="">Select teacher</option>
          {roster.teachers.map(t => <option key={t._id} value={t._id}>{t.name} · {t.subject} · {roster.records.find(r => r.teacherId === t._id)?.status || 'Unmarked'}</option>)}
        </select></label>
        {teacherId && <form key={teacherId} className="g-form" onSubmit={e => {
          e.preventDefault()
          const data = Object.fromEntries(new FormData(e.currentTarget))
          run(() => record ? write(register + '/' + record._id, 'PATCH', data) :
            write(register, 'POST', { teacherId, date, ...data }), 'Attendance saved.')
        }}>
          <label>Status<select name="status" defaultValue={record?.status || ''} required>
            <option value="">Select status</option>
            {['PRESENT','ABSENT','LATE','LEAVE'].map(s => <option key={s} value={s}>{readable(s)}</option>)}
          </select></label>
          <label>Notes<input name="notes" maxLength={500} defaultValue={record?.notes || ''} /></label>
          <button className="g-button" disabled={busy}>{record ? 'Update' : 'Mark'} attendance</button>
          {record && <button type="button" className="g-button secondary" disabled={busy} onClick={() => {
            if (window.confirm('Delete this attendance entry for ' + date + '?')) run(() => write(register + '/' + record._id, 'DELETE'), 'Entry removed.')
          }}>Delete entry</button>}
        </form>}
      </>}
    </section>}
  </div>
}
