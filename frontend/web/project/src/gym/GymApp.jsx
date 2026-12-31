import { useState, useEffect } from 'react'
import {
  getMembers,
  createMember,
  updateMember,
  renewMember,
  getGymReports,
} from '../api/gym.js'
import Icon from '../components/Icon'
import StudentSearchSelect from '../components/StudentSearchSelect'
import { SectionHeader, LoadingState, ErrorState, EmptyState, StatusText } from '../components/WorkspaceUI'
import './gym.css'
import TrainingSessions from './TrainingSessions'

const GYM_TABS = [
  { id: '#gym-sessions', href: '#gym-sessions', label: 'Training Sessions', icon: 'calendar' },
  { id: '#gym-training', href: '#gym-training', label: 'Book Session', icon: 'gym' },
  { id: '#gym-members', href: '#gym-members', label: 'Members', icon: 'users' },
]

const money = value => `Rs. ${Math.round(value).toLocaleString()}`

const plans = [
  { name: 'STANDARD', label: 'Standard', days: 30, price: 5000, description: 'Basic gym floor and cardio equipment access.' },
  { name: 'PREMIUM', label: 'Premium', days: 90, price: 8000, description: 'All access: strength machines, group classes, locker.' },
  { name: 'ANNUAL', label: 'Annual Pass', days: 365, price: 60000, description: 'Best value 1-year unlimited fitness pass.' },
]

// Mirrors the backend: remaining days are kept, expired memberships restart today.
function renewedExpiry(expiryDate, days) {
  const start = Math.max(new Date(expiryDate).getTime(), Date.now())
  return new Date(start + days * 24 * 60 * 60 * 1000).toISOString()
}

const day = iso => iso.split('T')[0]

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
      `${m.name} ${m.membershipId} ${m.phone} ${m.studentId?.studentId || ''}`
        .toLowerCase()
        .includes(search.toLowerCase()) &&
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
          description={members.length === 0 ? 'Add registered students to enroll them in gym memberships.' : 'Adjust your search or plan filter.'}
          action={
            members.length === 0 ? (
              <a className="g-button" href="#gym-add-member">
                <Icon name="plus" size={16} />
                <span>Add Students as Members</span>
              </a>
            ) : undefined
          }
        />
      ) : (
        <div className="g-table-wrap">
          <table>
            <thead>
              <tr>
                <th>Student</th>
                <th>Class</th>
                <th>Plan</th>
                <th>Fee Status</th>
                <th>Expiry Date</th>
                <th>Membership</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(m => {
                const student = typeof m.studentId === 'object' ? m.studentId : null
                return (
                  <tr key={m._id || m.id}>
                    <td data-label="Student">
                      <div className="g-person">
                        <Avatar member={m} />
                        <div>
                          <strong>{student?.name || m.name}</strong>
                          <small>{student?.studentId ? `${student.studentId} · ` : ''}{m.membershipId}</small>
                        </div>
                      </div>
                    </td>
                    <td data-label="Class">{student?.grade ? `Class ${student.grade}-${student.section || 'A'}` : '—'}</td>
                    <td data-label="Plan">{m.plan}</td>
                    <td data-label="Fee Status">{student?.feeStatus ? <StatusText status={student.feeStatus} /> : <span className="g-muted">—</span>}</td>
                    <td data-label="Expiry Date">{m.expiryDate ? m.expiryDate.split('T')[0] : 'N/A'}</td>
                    <td data-label="Membership"><StatusText status={m.status || 'Active'} /></td>
                    <td data-label="Action">
                      <div className="ws-row-actions">
                        <a className="ws-text-btn" href={`#gym-renew-member/${m._id || m.id}`}>Renew</a>
                        <a className="ws-text-btn" href={`#gym-member/${m._id || m.id}`}>View profile →</a>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

function AddMember({ onAdd, member }) {
  const [selectedStudent, setSelectedStudent] = useState(null)
  const [plan, setPlan] = useState(member?.plan || 'STANDARD')
  const [notes, setNotes] = useState(member?.notes || '')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function submit(e) {
    e.preventDefault()
    setError('')

    if (member) {
      setLoading(true)
      try {
        await onAdd({ plan, notes: notes.trim() || undefined })
      } catch (err) {
        setError(err.message || 'Failed to update member.')
      } finally {
        setLoading(false)
      }
      return
    }

    if (!selectedStudent) {
      return setError('Select a registered student to enroll as a gym member.')
    }

    setLoading(true)
    try {
      await onAdd({
        studentId: selectedStudent._id || selectedStudent.studentId,
        plan,
        notes: notes.trim() || undefined,
      })
    } catch (err) {
      setError(err.message || 'Failed to enroll student.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="g-form-layout">
      <section className="g-panel">
        <div className="g-panel-head">
          <h2>{member ? 'Update Gym Membership' : 'Add Students as Members'}</h2>
        </div>
        <form className="g-form" onSubmit={submit}>
          {member ? (
            <div className="g-form-grid">
              <label>
                Student Name
                <input type="text" value={member.studentId?.name || member.name || ''} readOnly />
              </label>
              <label>
                Membership ID
                <input type="text" value={member.membershipId || ''} readOnly />
              </label>
            </div>
          ) : (
            <StudentSearchSelect
              mode="eligible-gym"
              value={selectedStudent}
              onSelect={student => {
                setSelectedStudent(student)
                setError('')
              }}
              label="Registered Student"
              placeholder="Search eligible students by name, ID, or guardian phone…"
              emptyTitle="No eligible students found"
              emptyDescription="All matching registered students may already be gym members, or add a new student in Student Management."
              required
            />
          )}

          <div className="g-form-grid">
            <label>
              Membership Plan<span className="required-mark" aria-hidden="true">*</span>
              <select name="plan" required value={plan} onChange={e => setPlan(e.target.value)}>
                {plans.map(p => (
                  <option key={p.name} value={p.name}>
                    {p.label} (Rs. {p.price.toLocaleString()})
                  </option>
                ))}
              </select>
            </label>
            <label>
              Notes (Optional)
              <input
                name="notes"
                type="text"
                value={notes}
                onChange={e => setNotes(e.target.value)}
                placeholder="Fitness goals or schedule notes"
              />
            </label>
          </div>
          {error && <p role="alert" className="msg-banner msg-error">{error}</p>}
          <div className="g-form-footer">
            <a className="g-button secondary" href="#gym-members">Cancel</a>
            <button className="g-button" type="submit" disabled={loading || (!member && !selectedStudent)}>
              {loading ? 'Saving…' : member ? 'Save Changes' : 'Add Student as Member'}
            </button>
          </div>
        </form>
      </section>
      <section className="g-panel">
        <span className="g-large-icon"><Icon name="users" size={24} /></span>
        <h2>Registered Students Only</h2>
        <p className="g-muted" style={{ marginTop: 8, fontSize: 13 }}>
          Only registered school students who are not already enrolled can be added as gym members. Duplicate memberships are automatically prevented.
        </p>
      </section>
    </div>
  )
}

function RenewMember({ member, onRenew }) {
  const [plan, setPlan] = useState(member.plan)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [renewed, setRenewed] = useState(null)
  const name = member.studentId?.name || member.name
  const profile = `#gym-member/${member._id}`

  async function submit(e) {
    e.preventDefault()
    setError('')
    setSaving(true)
    try {
      setRenewed(await onRenew(plan))
    } catch (err) {
      setError(err.message || 'Failed to renew membership.')
    } finally {
      setSaving(false)
    }
  }

  if (renewed) {
    return (
      <section className="g-panel">
        <div className="g-panel-head"><h2>Membership Renewed</h2></div>
        <p role="status" className="msg-banner msg-success">
          {name}&apos;s membership is now valid until {day(renewed.expiryDate)}.
        </p>
        <div className="g-form-footer">
          <a className="g-button secondary" href="#gym-members">Back to Members</a>
          <a className="g-button" href={profile}>View Profile</a>
        </div>
      </section>
    )
  }

  const selected = plans.find(p => p.name === plan)
  return (
    <section className="g-panel">
      <div className="g-panel-head">
        <h2>{name}</h2>
        <StatusText status={member.status} />
      </div>
      <form className="g-form" onSubmit={submit}>
        <label>
          Renewal Plan
          <select value={plan} disabled={saving} onChange={e => setPlan(e.target.value)}>
            {plans.map(p => (
              <option key={p.name} value={p.name}>
                {p.label} · {p.days} days (Rs. {p.price.toLocaleString()})
              </option>
            ))}
          </select>
        </label>
        <dl className="g-details" style={{ marginTop: 20 }}>
          <div><dt>Membership ID</dt><dd>{member.membershipId}</dd></div>
          <div><dt>Current expiry</dt><dd>{day(member.expiryDate)}</dd></div>
          <div><dt>New expiry</dt><dd><strong>{day(renewedExpiry(member.expiryDate, selected.days))}</strong></dd></div>
        </dl>
        <p className="g-muted" style={{ marginTop: 12, fontSize: 13 }}>
          Remaining days are kept. Expired memberships restart from today. Renewal does not record a payment.
        </p>
        {error && <p role="alert" className="msg-banner msg-error">{error}</p>}
        <div className="g-form-footer">
          <a className="g-button secondary" href={profile}>Cancel</a>
          <button className="g-button" type="submit" disabled={saving}>
            {saving ? 'Renewing…' : 'Renew Membership'}
          </button>
        </div>
      </form>
    </section>
  )
}

function Profile({ member }) {
  const price = member.plan === 'PREMIUM' ? 8000 : member.plan === 'ANNUAL' ? 60000 : 5000
  const student = typeof member.studentId === 'object' ? member.studentId : null

  return (
    <>
      <div className="g-profile-hero">
        <Avatar member={member} />
        <div>
          <h2>{student?.name || member.name}</h2>
          <p>{student?.studentId ? `${student.studentId} · ` : ''}{member.membershipId} · Joined {member.startDate ? member.startDate.split('T')[0] : 'Recently'}</p>
        </div>
        <StatusText status={member.status || 'Active'} />
        <div className="g-profile-hero-actions">
          <a className="g-button" href={`#gym-renew-member/${member._id || member.id}`}>
            <Icon name="refresh" size={16} />
            <span>Renew</span>
          </a>
          <a className="g-button secondary" href={`#gym-edit-member/${member._id || member.id}`}>
            <Icon name="edit" size={16} />
            <span>Edit Plan</span>
          </a>
        </div>
      </div>
      <div className="g-columns">
        <section className="g-panel">
          <div className="g-panel-head">
            <h2>Student Information</h2>
          </div>
          <dl className="g-details">
            {[
              ['Student ID', student?.studentId || '—'],
              ['Class', student?.grade ? `Class ${student.grade}-${student.section || 'A'}` : '—'],
              ['Guardian', student?.guardianName || '—'],
              ['Phone', student?.guardianPhone || member.phone],
              ['Email', student?.guardianEmail || member.email || 'Not provided'],
              ['Fee Status', student?.feeStatus ? <StatusText status={student.feeStatus} /> : '—'],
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
    members: { title: 'Gym Members', subtitle: 'Directory of registered students enrolled as gym members and their plan status.', tab: '#gym-members' },
    'add-member': { title: 'Add Students as Members', subtitle: 'Select eligible registered students to enroll in a gym membership plan.', tab: '#gym-members' },
    member: { title: 'Gym Member Profile', subtitle: 'Student details, fee status, and membership plan.', tab: '#gym-members' },
    'edit-member': { title: 'Update Gym Membership', subtitle: 'Update membership plan and notes for this student.', tab: '#gym-members' },
    'renew-member': { title: 'Renew Gym Membership', subtitle: 'Choose a plan and confirm the new expiry date.', tab: '#gym-members' },
    reports: { title: 'Gym Reports', subtitle: 'Membership distribution and activity metrics.', tab: '#gym-sessions' },
  }

  const meta = pageMeta[page] || { title: 'Gym Management', subtitle: 'Manage gym members, plans, and sessions.', tab: '#gym-sessions' }
  const member = members.find(m => m._id === path[1] || m.id === path[1])

  async function handleAddMember(data) {
    const created = await createMember(data)
    setNotice(`Student ${created.name} added as a gym member.`)
    await loadGymData()
    location.hash = '#gym-members'
  }

  async function handleRenew(plan) {
    const updated = await renewMember(member, plan)
    const { expiryDate, status } = updated
    setMembers(list => list.map(m => m._id === member._id ? { ...m, plan: updated.plan, expiryDate, status } : m))
    return updated
  }

  const actions =
    page === 'members' ? (
      <a href="#gym-add-member" className="g-button">
        <Icon name="plus" size={16} />
        <span>Add Students as Members</span>
      </a>
    ) : ['add-member', 'edit-member', 'renew-member', 'member'].includes(page) ? (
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
      ) : page === 'renew-member' && member ? (
        <RenewMember key={member._id} member={member} onRenew={handleRenew} />
      ) : page === 'member' && member ? (
        <Profile key={member._id || member.id} member={member} />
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
