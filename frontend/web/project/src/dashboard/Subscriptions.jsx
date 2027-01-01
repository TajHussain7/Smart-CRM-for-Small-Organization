import Icon from '../components/Icon'
import { SectionHeader } from '../components/WorkspaceUI'
import { longDate, planState, readable, rupees, TRIAL_DAYS } from './plan-format'
import SuperAdmin from './SuperAdmin'

const modules = ['school', 'gym', 'barber']

function summary({ plan, status }, date) {
  if (status === 'SUSPENDED') return 'Your plan is paused. Your records are safe, and the modules open again when it is resumed.'
  if (status === 'EXPIRED') {
    return `Your ${plan === 'TRIAL' ? 'free trial' : 'plan'} has ended. Your records are safe, and the modules open again when Basic is ${plan === 'TRIAL' ? 'activated' : 'renewed'}.`
  }
  if (plan === 'LEGACY') return 'Your workspace keeps its existing access with no expiry date.'
  return plan === 'TRIAL' ? `You are using the free trial. Every module is open until ${date}.` : `Your paid plan is valid until ${date}. Renew it for the next month to keep access after that.`
}

export default function Subscriptions({ account, refresh }) {
  const state = planState(account)
  const date = account.expiresAt && longDate(account.expiresAt)
  const showDays = state.active && state.days !== null
  return <div className="ws-section">
    <SectionHeader title="Subscription" subtitle="Your current plan and what it includes."
      actions={<button className="g-button secondary" onClick={refresh}>Refresh</button>} />
    <section className="g-panel plan-card" aria-label="My subscription">
      <div className="plan-top">
        <div>
          <span className={'g-badge ' + state.tone}>{readable(account.status)}</span>
          <h2>{state.name}</h2>
          <p>{summary(account, date)}</p>
        </div>
        {showDays && <div className={'plan-days ' + state.tone}>
          <strong>{state.days}</strong><span>day{state.days !== 1 && 's'} left</span>
        </div>}
      </div>
      {showDays && account.plan === 'TRIAL' && <div>
        <progress max={TRIAL_DAYS} value={TRIAL_DAYS - state.days} aria-label="Free trial used" />
        <small>{Math.max(0, TRIAL_DAYS - state.days)} of {TRIAL_DAYS} trial days used</small>
      </div>}
      <dl className="plan-facts">
        <div><dt>Plan type</dt><dd>{{ TRIAL: 'Free', BASIC: 'Paid', LEGACY: 'Existing access' }[account.plan]}</dd></div>
        <div><dt>{account.status === 'EXPIRED' ? 'Ended on' : 'Valid until'}</dt><dd>{date || 'No expiry'}</dd></div>
        <div><dt>Basic plan price</dt><dd>{account.monthlyPrice ? rupees(account.monthlyPrice) + ' / month' : 'Not set yet'}</dd></div>
      </dl>
      <div>
        <h3>Modules</h3>
        <ul className="plan-modules">
          {modules.map(key => <li key={key} className={account[key] ? '' : 'off'}>
            <Icon name={account[key] ? 'checkCircle' : 'lock'} size={17} />
            {readable(key)}{!account[key] && ' (closed)'}
          </li>)}
        </ul>
      </div>
      {account.plan !== 'LEGACY' && <p>{account.superAdmin
        ? 'To change this plan, use Manage plan next to your name in Users below.'
        : 'To start or renew the Basic plan, contact your Super Admin.'} Basic runs by calendar month, from the 1st to the last day.</p>}
    </section>
    {account.superAdmin && <SuperAdmin monthlyPrice={account.monthlyPrice} refresh={refresh} />}
  </div>
}
