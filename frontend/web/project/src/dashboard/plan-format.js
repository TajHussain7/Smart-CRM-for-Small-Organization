export const readable = value => value[0].toUpperCase() + value.slice(1).toLowerCase()
export const planName = plan => plan === 'TRIAL' ? 'Free trial' : readable(plan)
export const rupees = value => 'PKR ' + value.toLocaleString('en-PK')

export const TRIAL_DAYS = 14
const names = { TRIAL: 'Free trial', BASIC: 'Basic (Paid)', LEGACY: 'Legacy plan' }

// Keep in step with planState in the mobile app (src/api/subscription.ts).
export function planState({ plan, status, expiresAt }) {
  const days = expiresAt ? Math.max(0, Math.ceil((new Date(expiresAt) - Date.now()) / 86400000)) : null
  const active = status === 'ACTIVE'
  const note = !active ? readable(status) : days === null ? '' : `${days} day${days === 1 ? '' : 's'} left`
  return {
    days, active, note,
    name: names[plan],
    tone: !active ? 'bad' : days !== null && days <= 3 ? 'warn' : plan === 'TRIAL' ? 'trial' : 'good',
  }
}

export const longDate = value => new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
