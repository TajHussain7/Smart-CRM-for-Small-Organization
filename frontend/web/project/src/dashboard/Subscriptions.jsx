import { planName, readable, rupees } from './plan-format'
import SuperAdmin from './SuperAdmin'

export default function Subscriptions({ account, refresh }) {
  return <div className="ws-section">
    <section className="g-panel g-form">
      <h2>My subscription</h2>
      <h3>{planName(account.plan)} · {readable(account.status)}</h3>
      <p>{account.expiresAt ? 'Expiry ' + new Date(account.expiresAt).toLocaleString() : 'No scheduled expiry'}</p>
      <p>{['school', 'gym', 'barber'].filter(key => account[key]).map(readable).join(' + ') || 'Module access paused. Contact the subscription administrator.'}</p>
      {account.monthlyPrice && <p>Basic plan price: <strong>{rupees(account.monthlyPrice)} per month</strong></p>}
      {!account.superAdmin && <p>Contact your Super Admin for plan changes.</p>}
      <button className="g-button secondary" onClick={refresh}>Refresh</button>
    </section>
    {account.superAdmin && <SuperAdmin monthlyPrice={account.monthlyPrice} refresh={refresh} />}
  </div>
}
