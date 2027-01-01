import { useEffect, useRef, useState } from 'react'
import { request } from '../api/client'
import DeviceAnalytics from './DeviceAnalytics'
import Icon from '../components/Icon'
import { planName, readable, rupees } from './plan-format'

const base = '/subscriptions'
const day = value => value ? new Date(value).toLocaleDateString('en-GB') : '-'

export default function SuperAdmin({ monthlyPrice, refresh }) {
  const [rows, setRows] = useState(null)
  const [id, select] = useState('')
  const [months, setMonths] = useState(1)
  const [price, setPrice] = useState(monthlyPrice ?? '')
  const [query, setQuery] = useState('')
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const panel = useRef(null)
  const owner = rows?.find(row => row._id === id)
  const visible = (rows || []).filter(row =>
    [row.ownerName, row.ownerEmail, row.name].join(' ').toLowerCase().includes(query.trim().toLowerCase()))

  useEffect(() => {
    let active = true
    request(base).then(list => { if (active) setRows(list) })
      .catch(err => { if (active) setError(err.message) })
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (id) panel.current?.scrollIntoView({ block: 'nearest' })
  }, [id])

  async function run(task, text) {
    if (busy) return
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await task()
      setNotice(text)
      refresh()
    } catch (err) { setError(err.message) }
    // Reload after a failure too: another change may have made this list stale.
    try { setRows(await request(base)) } catch (err) { setError(err.message) }
    setBusy(false)
  }

  function savePrice(e) {
    e.preventDefault()
    const value = Number(price)
    run(() => request(base + '/price', { method: 'PUT', body: JSON.stringify({ monthlyPrice: value }) }),
      `Basic plan price set to ${rupees(value)} per month.`)
  }

  function change(action) {
    const extra = action === 'ACTIVATE' ? { plan: 'BASIC', months } : action === 'RENEW' ? { months } : {}
    const detail = action === 'ACTIVATE' ? `Basic for ${months} month(s) starting now. This replaces the existing term.` :
      action === 'RENEW' ? `Extend by ${months} month(s).` : 'Access will change immediately.'
    if (!window.confirm(`${readable(action)} ${owner.name}? ${detail}`)) return
    run(() => request(base + '/' + id, {
      method: 'PATCH', body: JSON.stringify({ action, ...extra, revision: owner.revision }),
    }), `Subscription updated for ${owner.name}.`)
  }

  return <>
    <DeviceAnalytics />
    <form className="g-panel g-form" onSubmit={savePrice}>
      <h2>Basic plan price</h2>
      <div className="g-form-grid">
        <label>Price per month (PKR)
          <input type="number" min="1" max="10000000" step="1" required value={price} disabled={busy}
            onChange={e => setPrice(e.target.value)} />
        </label>
      </div>
      <button className="g-button" disabled={busy}>Save price</button>
    </form>
    {error && <p role="alert" className="msg-banner msg-error">{error}</p>}
    {notice && <p role="status" className="msg-banner msg-success">{notice}</p>}
    {owner && <section className="g-panel g-form" aria-label="Manage plan" ref={panel}>
      <h2>Manage plan: {owner.name}</h2>
      <p>{owner.ownerName} · {planName(owner.plan)} · {readable(owner.status)} · Expiry {day(owner.expiresAt)}</p>
      <div className="g-form-grid">
        <label>Term<select value={months} disabled={busy} onChange={e => setMonths(Number(e.target.value))}>
          <option value={1}>1 month{monthlyPrice ? ' · ' + rupees(monthlyPrice) : ''}</option>
          <option value={12}>12 months{monthlyPrice ? ' · ' + rupees(monthlyPrice * 12) : ''}</option>
        </select></label>
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
        {['ACTIVATE',
          ...(!['TRIAL', 'LEGACY'].includes(owner.plan) && owner.status !== 'SUSPENDED' ? ['RENEW'] : []),
          ...(owner.status === 'ACTIVE' ? ['SUSPEND'] : []),
          ...(owner.status === 'SUSPENDED' ? ['RESUME'] : []),
          ...(owner.status !== 'EXPIRED' ? ['EXPIRE'] : []),
        ].map(action => <button key={action} className="g-button secondary" disabled={busy} onClick={() => change(action)}>{readable(action)}</button>)}
        <button className="ws-text-btn" disabled={busy} onClick={() => select('')}>Close</button>
      </div>
    </section>}
    <section className="g-panel" aria-label="Users">
      <h2>Users{rows && ` (${rows.length})`}</h2>
      <p>People who created a workspace.</p>
      <div className="ws-toolbar">
        <div className="ws-search-field">
          <Icon name="search" size={17} />
          <input type="search" aria-label="Search users" placeholder="Search by name, email or workspace"
            value={query} onChange={e => setQuery(e.target.value)} />
        </div>
      </div>
      {!rows ? !error && <p role="status">Loading users…</p> : !visible.length ? <p>No matching users.</p> : (
        <div className="g-table-wrap">
          <table>
            <thead><tr><th>User</th><th>Workspace</th><th>Joined</th><th>Plan</th><th>Expiry</th><th>Action</th></tr></thead>
            <tbody>
              {visible.map(row => <tr key={row._id}>
                <td data-label="User"><div style={{ overflowWrap: 'anywhere' }}>
                  <strong>{row.ownerName || 'Unknown'}{row.own && ' (you)'}</strong>
                  <small style={{ display: 'block' }}>{row.ownerEmail}</small>
                </div></td>
                <td data-label="Workspace">{row.name}</td>
                <td data-label="Joined">{day(row.createdAt)}</td>
                <td data-label="Plan">{planName(row.plan)} · {readable(row.status)}</td>
                <td data-label="Expiry">{day(row.expiresAt)}</td>
                <td data-label="Action"><button className="ws-text-btn" disabled={busy} aria-label={'Manage plan of ' + row.name}
                  onClick={() => { setNotice(''); setError(''); select(row._id) }}>Manage plan</button></td>
              </tr>)}
            </tbody>
          </table>
        </div>
      )}
    </section>
  </>
}
