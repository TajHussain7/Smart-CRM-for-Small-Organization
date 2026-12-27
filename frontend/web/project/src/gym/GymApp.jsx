import { useState, useEffect } from 'react'
import {
  getMembers,
  createMember,
  updateMember,
  renewMember as apiRenewMember,
  getGymReports,
} from '../api/gym.js'
import Icon from '../components/Icon'
import { SectionHeader, LoadingState, ErrorState, EmptyState, StatusText } from '../components/WorkspaceUI'
import './gym.css'
import TrainingSessions from './TrainingSessions'

const GYM_TABS = [
  { id: '#gym-sessions', href: '#gym-sessions', label: 'Training Sessions', icon: 'calendar' },
  { id: '#gym-training', href: '#gym-training', label: 'Book Session', icon: 'gym' },
  { id: '#gym-members', href: '#gym-members', label: 'Members', icon: 'users' },
  { id: '#gym-renewal', href: '#gym-renewal', label: 'Membership Renewal', icon: 'renewal' },
]

const money = value => `Rs. ${Math.round(value).toLocaleString()}`

const plans = [
  { name: 'STANDARD', label: 'Standard', price: 5000, description: 'Basic gym floor and cardio equipment access.' },
  { name: 'PREMIUM', label: 'Premium', price: 8000, description: 'All access: strength machines, group classes, locker.' },
  { name: 'ANNUAL', label: 'Annual Pass', price: 60000, description: 'Best value 1-year unlimited fitness pass.' },
]

function Avatar({ member }) {
  const initials = (member.name || 'M')
    .split(/\s+/)
    .slice(0, 2)
    .map(s => s[0])
    .join('')
    .toUpperCase()
  return <span className="g-avatar">{initials}</span>
}

function Members({ members }) {
  const [search, setSearch] = useState('')
  const [plan, setPlan] = useState('All plans')

  const filtered = members.filter(
    m =>
      `${m.name} ${m.membershipId} ${m.phone}`.toLowerCase().includes(search.toLowerCase()) &&
      (plan === 'All plans' || m.plan === plan)
  )

  return (
    <section className="g-panel">
      <div className="ws-toolbar">
        <div className="ws-search-field">
          <Icon name="search" size={17} />
          <input
            type="search"
            aria-label="Search members"
            placeholder="Search by name, ID, or phone…"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
        <select aria-label="Membership plan" value={plan} onChange={e => setPlan(e.target.value)}>
          {['All plans', 'STANDARD', 'PREMIUM', 'ANNUAL'].map(p => (
            <option key={p} value={p}>{p}</option>
          ))}
        </select>
      </div>

      <div className="ws-toolbar-meta" role="status">
        <span>{filtered.length} member{filtered.length === 1 ? '' : 's'}</span>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon="users"
          title="No gym members found"
          description={members.length === 0 ? 'Add your first member to manage plans and renewals.' : 'Adjust your search or plan filter.'}
          action={
            members.length === 0 ? (
              <a className="g-button" href="#gym-add-member">
                <Icon name="plus" size={16} />
                <span>Add Member</span>
              </a>
            ) : undefined
          }
        />
      ) : (
        <div className="g-table-wrap">
          <table>
            <thead>
              <tr>
                <th>Member</th>
                <th>Plan</th>
                <th>Phone</th>
                <th>Expiry Date</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(m => (
                <tr key={m._id || m.id}>
                  <td>
                    <div className="g-person">
                      <Avatar member={m} />
                      <div>
                        <strong>{m.name}</strong>
                        <small>{m.membershipId}</small>
                      </div>
                    </div>
                  </td>
                  <td>{m.plan}</td>
                  <td>{m.phone}</td>
                  <td>{m.expiryDate ? m.expiryDate.split('T')[0] : 'N/A'}</td>
                  <td><StatusText status={m.status || 'Active'} /></td>
                  <td>
                    <a className="ws-text-btn" href={`#gym-member/${m._id || m.id}`}>View profile →</a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

function AddMember({ onAdd, member }) {
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function submit(e) {
    e.preventDefault()
    setError('')
    setLoading(true)

    const form = new FormData(e.currentTarget)
    const name = form.get('name')?.trim()
    const phone = form.get('phone')?.trim()
    const email = form.get('email')?.trim()
    const plan = form.get('plan')

    if (!name || !phone || phone.replace(/\D/g, '').length < 10) {
      setLoading(false)
      return setError('Enter a valid name and phone number (min 10 digits).')
    }

    try {
      await onAdd({ name, phone, email: email || undefined, plan })
    } catch (err) {
      setError(err.message || 'Failed to save member.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="g-form-layout">
      <section className="g-panel">
        <div className="g-panel-head">
          <h2>{member ? 'Edit Member Details' : 'Member Registration'}</h2>
        </div>
        <form className="g-form" onSubmit={submit}>
          <div className="g-form-grid">
            <label>
              Full Name<span className="required-mark" aria-hidden="true">*</span>
              <input name="name" defaultValue={member?.name} type="text" minLength={2} required maxLength={100} placeholder="Usman Ali" />
            </label>
            <label>
              Phone Number<span className="required-mark" aria-hidden="true">*</span>
              <input name="phone" defaultValue={member?.phone} type="tel" minLength={10} required placeholder="03001234567" />
            </label>
            <label>
              Email Address (Optional)
              <input name="email" defaultValue={member?.email} type="email" placeholder="usman@example.com" />
            </label>
            <label>
              Membership Plan<span className="required-mark" aria-hidden="true">*</span>
              <select name="plan" required defaultValue={member?.plan || 'STANDARD'}>
                {plans.map(p => (
                  <option key={p.name} value={p.name}>
                    {p.label} (Rs. {p.price.toLocaleString()})
                  </option>
                ))}
              </select>
            </label>
          </div>
          {error && <p role="alert" className="msg-banner msg-error">{error}</p>}
          <div className="g-form-footer">
            <a className="g-button secondary" href="#gym-members">Cancel</a>
            <button className="g-button" type="submit" disabled={loading}>
              {loading ? 'Saving…' : member ? 'Save Changes' : 'Add Member'}
            </button>
          </div>
        </form>
      </section>
      <section className="g-panel">
        <span className="g-large-icon"><Icon name="users" size={24} /></span>
        <h2>Membership Benefits</h2>
        <p className="g-muted" style={{ marginTop: 8, fontSize: 13 }}>
          Members can book personal training, track scheduled workouts, and receive automated session reminders.
        </p>
      </section>
    </div>
  )
}

function Profile({ member }) {
  const price = member.plan === 'PREMIUM' ? 8000 : member.plan === 'ANNUAL' ? 60000 : 5000

  return (
    <>
      <div className="g-profile-hero">
        <Avatar member={member} />
        <div>
          <h2>{member.name}</h2>
          <p>{member.membershipId} · Joined {member.startDate ? member.startDate.split('T')[0] : 'Recently'}</p>
        </div>
        <StatusText status={member.status || 'Active'} />
        <div className="g-profile-hero-actions">
          <a className="g-button secondary" href={`#gym-edit-member/${member._id || member.id}`}>
            <Icon name="edit" size={16} />
            <span>Edit Member</span>
          </a>
          <a className="g-button" href={`#gym-renewal/${member._id || member.id}`}>
            <Icon name="renewal" size={16} />
            <span>Renew</span>
          </a>
        </div>
      </div>
      <div className="g-columns">
        <section className="g-panel">
          <div className="g-panel-head">
            <h2>Personal Information</h2>
          </div>
          <dl className="g-details">
            {[
              ['Email', member.email || 'Not provided'],
              ['Phone', member.phone],
              ['Membership ID', member.membershipId],
              ['Expires', member.expiryDate ? member.expiryDate.split('T')[0] : 'N/A'],
            ].map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </section>
        <section className="g-panel">
          <div className="g-panel-head">
            <h2>Membership Plan</h2>
          </div>
          <span className="g-eyebrow">{member.plan}</span>
          <p className="g-price">{money(price)}<small> / billing cycle</small></p>
          <StatusText status={member.status || 'Active'} />
        </section>
      </div>
    </>
  )
}

function Renewal({ members, initialId, onRenewed }) {
  const [id, setId] = useState(initialId || members[0]?._id || members[0]?.id || '')
  const [selectedPlan, setSelectedPlan] = useState('STANDARD')
  const [notice, setNotice] = useState('')
  const [isError, setIsError] = useState(false)
  const [loading, setLoading] = useState(false)

  const selected = members.find(m => m._id === id || m.id === id)
  const planInfo = plans.find(p => p.name === selectedPlan) || plans[0]

  async function handleRenew() {
    if (!id) return
    setNotice('')
    setIsError(false)
    setLoading(true)

    try {
      await apiRenewMember(selected?._id || selected?.id || id, { plan: selectedPlan })
      setNotice(`Membership for ${selected?.name} renewed with ${planInfo.label} plan.`)
      if (onRenewed) onRenewed()
    } catch (err) {
      setIsError(true)
      setNotice(err.message || 'Renewal failed.')
    } finally {
      setLoading(false)
    }
  }

  if (!members.length) {
    return (
      <EmptyState
        icon="renewal"
        title="No members available to renew"
        description="Add a gym member first to process membership renewals."
        action={<a className="g-button" href="#gym-add-member">Add Member</a>}
      />
    )
  }

  return (
    <div className="g-form-layout">
      <div>
        <section className="g-panel">
          <div className="g-panel-head">
            <h2>Select Member</h2>
          </div>
          <label className="g-label">
            Member
            <select value={id} onChange={e => setId(e.target.value)}>
              {members.map(m => (
                <option key={m._id || m.id} value={m._id || m.id}>
                  {m.name} · {m.membershipId} ({m.plan})
                </option>
              ))}
            </select>
          </label>
          {selected && (
            <div className="g-person g-selected">
              <Avatar member={selected} />
              <div>
                <strong>{selected.name}</strong>
                <small>
                  Current plan: {selected.plan} · Expires {selected.expiryDate ? selected.expiryDate.split('T')[0] : 'N/A'}
                </small>
              </div>
            </div>
          )}
        </section>

        <section className="g-panel">
          <div className="g-panel-head">
            <h2>Choose Renewal Plan</h2>
          </div>
          <div className="g-plans">
            {plans.map(p => (
              <label className={selectedPlan === p.name ? 'selected' : ''} key={p.name}>
                <input
                  type="radio"
                  name="renewal-plan"
                  checked={selectedPlan === p.name}
                  onChange={() => setSelectedPlan(p.name)}
                />
                <div>
                  <strong>{p.label}</strong>
                  <p>{p.description}</p>
                </div>
                <b>{money(p.price)}</b>
              </label>
            ))}
          </div>
        </section>
      </div>

      <section className="g-panel g-summary">
        <div className="g-panel-head">
          <h2>Renewal Summary</h2>
        </div>
        <p className="g-muted" style={{ fontSize: 13 }}>
          {planInfo.label} renewal extends membership dates only; displayed fees are reference prices.
        </p>
        <dl>
          <div>
            <dt>Renewal Fee</dt>
            <dd>{money(planInfo.price)}</dd>
          </div>
          <div className="g-total">
            <dt>Total</dt>
            <dd>{money(planInfo.price)}</dd>
          </div>
        </dl>
        <button type="button" className="g-button" disabled={loading} onClick={handleRenew}>
          {loading ? 'Processing…' : 'Confirm Renewal'}
        </button>
        {notice && (
          <p role={isError ? 'alert' : 'status'} className={`msg-banner ${isError ? 'msg-error' : 'msg-success'}`}>
            {notice}
          </p>
        )}
      </section>
    </div>
  )
}

function Reports() {
  const [reports, setReports] = useState(null)
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)

  useEffect(() => {
    let active = true
    getGymReports()
      .then(res => {
        if (active) setReports(res)
      })
      .catch(err => {
        if (active) setError(err.message || 'Failed to load gym reports.')
      })
    return () => { active = false }
  }, [reload])

  if (error) return <ErrorState message={error} onRetry={() => { setError(''); setReload(v => v + 1) }} />
  if (!reports) return <LoadingState message="Loading gym reports…" />

  const totalMembers = reports?.totalMembers ?? 0
  const newSignups = reports?.newSignups30Days ?? 0
  const activeMembers = reports?.activeMembers ?? 0

  return (
    <>
      <div className="ws-kpi-grid cols-3">
        <article className="ws-kpi-card">
          <div className="ws-kpi-top">
            <span className="ws-kpi-label">Total Registered</span>
            <Icon name="users" size={18} />
          </div>
          <strong className="ws-kpi-value">{totalMembers}</strong>
        </article>
        <article className="ws-kpi-card">
          <div className="ws-kpi-top">
            <span className="ws-kpi-label">Active Members</span>
            <Icon name="checkCircle" size={18} />
          </div>
          <strong className="ws-kpi-value">{activeMembers}</strong>
        </article>
        <article className="ws-kpi-card">
          <div className="ws-kpi-top">
            <span className="ws-kpi-label">New Signups (30d)</span>
            <Icon name="trend" size={18} />
          </div>
          <strong className="ws-kpi-value">{newSignups}</strong>
        </article>
      </div>

      <div className="g-columns">
        <section className="g-panel">
          <div className="g-panel-head"><h2>Training Sessions</h2></div>
          <p className="g-muted">Manage scheduled sessions and completion status.</p>
          <a className="ws-text-btn" href="#gym-sessions">Open training sessions →</a>
        </section>
        <section className="g-panel">
          <div className="g-panel-head"><h2>Plan Distribution</h2></div>
          {(reports?.planBreakdown || []).map(p => (
            <div className="g-growth" key={p.plan}>
              <div>
                <span>{p.plan}</span>
                <strong>{p.count}</strong>
              </div>
              <div className="g-track">
                <span style={{ width: `${Math.min(100, (p.count / Math.max(1, totalMembers)) * 100)}%` }} />
              </div>
            </div>
          ))}
          {!reports?.planBreakdown?.length && <p className="g-empty">No plan records yet.</p>}
        </section>
      </div>
    </>
  )
}

export default function GymApp({ route }) {
  const [members, setMembers] = useState([])
  const [notice, setNotice] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)

  async function loadGymData() {
    try {
      const membersRes = await getMembers()
      const mList = Array.isArray(membersRes) ? membersRes : membersRes?.data || []
      setMembers(mList)
      setError('')
    } catch (err) {
      setError(err.message || 'Failed to load gym data.')
    }
  }

  useEffect(() => {
    let mounted = true
    getMembers()
      .then(membersRes => {
        if (!mounted) return
        const mList = Array.isArray(membersRes) ? membersRes : membersRes?.data || []
        setMembers(mList)
        setError('')
      })
      .catch(err => {
        if (mounted) setError(err.message || 'Failed to load gym data.')
      })
      .finally(() => {
        if (mounted) setLoading(false)
      })
    return () => { mounted = false }
  }, [route, reload])

  const path = route.slice(5).split('/')
  const page = path[0]

  if (page === 'training') {
    return <TrainingSessions />
  }

  const pageMeta = {
    members: { title: 'Gym Members', subtitle: 'Directory of registered gym members and plan status.', tab: '#gym-members' },
    'add-member': { title: 'Add Gym Member', subtitle: 'Register a new gym membership plan.', tab: '#gym-members' },
    member: { title: 'Gym Member Profile', subtitle: 'Personal details and membership status.', tab: '#gym-members' },
    'edit-member': { title: 'Edit Gym Member', subtitle: 'Update member contact details and plan.', tab: '#gym-members' },
    renewal: { title: 'Membership Renewal', subtitle: 'Extend an active or expired gym membership.', tab: '#gym-renewal' },
    reports: { title: 'Gym Reports', subtitle: 'Membership distribution and activity metrics.', tab: '#gym-sessions' },
  }

  const meta = pageMeta[page] || { title: 'Gym Management', subtitle: 'Manage gym members, plans, and sessions.', tab: '#gym-sessions' }
  const member = members.find(m => m._id === path[1] || m.id === path[1])

  async function handleAddMember(data) {
    const created = await createMember(data)
    setNotice(`Member ${created.name} added successfully.`)
    await loadGymData()
    location.hash = '#gym-members'
  }

  const actions =
    page === 'members' ? (
      <a href="#gym-add-member" className="g-button">
        <Icon name="plus" size={16} />
        <span>Add Member</span>
      </a>
    ) : ['add-member', 'edit-member', 'member'].includes(page) ? (
      <a href="#gym-members" className="g-button secondary">
        <Icon name="back" size={16} />
        <span>Back to Members</span>
      </a>
    ) : (
      <a href="#gym-training" className="g-button">
        <Icon name="plus" size={16} />
        <span>Book Session</span>
      </a>
    )

  return (
    <div className="ws-section">
      <SectionHeader
        title={meta.title}
        subtitle={meta.subtitle}
        tabs={GYM_TABS}
        currentTab={meta.tab}
        actions={actions}
      />

      {notice && (
        <div className="g-notice" role="status">
          <span>{notice}</span>
          <button type="button" aria-label="Dismiss message" onClick={() => setNotice('')}>
            <Icon name="close" size={16} />
          </button>
        </div>
      )}

      {loading ? (
        <LoadingState message="Loading gym data…" />
      ) : error ? (
        <ErrorState
          message={error}
          onRetry={() => { setError(''); setLoading(true); setReload(v => v + 1) }}
        />
      ) : page === 'members' ? (
        <Members members={members} />
      ) : page === 'add-member' ? (
        <AddMember onAdd={handleAddMember} />
      ) : page === 'edit-member' && member ? (
        <AddMember
          key={member._id || member.id}
          member={member}
          onAdd={async data => {
            await updateMember(member._id || member.id, data)
            setNotice('Member updated successfully.')
            await loadGymData()
            location.hash = `#gym-member/${member._id || member.id}`
          }}
        />
      ) : page === 'member' && member ? (
        <Profile key={member._id || member.id} member={member} />
      ) : page === 'renewal' ? (
        <Renewal key={route} members={members} initialId={path[1]} onRenewed={loadGymData} />
      ) : page === 'reports' ? (
        <Reports />
      ) : (
        <EmptyState
          icon="alertCircle"
          title="Page not found"
          description="Return to Gym Management to continue."
          action={<a className="g-button" href="#gym-sessions">Training Sessions</a>}
        />
      )}
    </div>
  )
}
