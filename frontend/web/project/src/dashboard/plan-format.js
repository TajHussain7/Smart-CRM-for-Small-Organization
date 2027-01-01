export const readable = value => value[0].toUpperCase() + value.slice(1).toLowerCase()
export const planName = plan => plan === 'TRIAL' ? 'Free trial' : readable(plan)
export const rupees = value => 'PKR ' + value.toLocaleString('en-PK')
