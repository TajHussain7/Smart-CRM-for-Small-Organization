import { useState, useEffect, useCallback } from 'react'
import { createSession, getSessions, updateSessionStatus } from '../api/gym.js'
import { getStudents } from '../api/school.js'
import { useStudents, setStudents } from '../dashboard/students-store'
import { recordTraining } from '../training-store'
import { queueAlert } from '../alerts-store'
import Icon from '../components/Icon'
import { SectionHeader, LoadingState, ErrorState, EmptyState, StatusText } from '../components/WorkspaceUI'
import banner from './gym-training.jpg'
import './training.css'

const GYM_TABS = [
  { id: '#gym-sessions', href: '#gym-sessions', label: 'Training Sessions', icon: 'calendar' },
  { id: '#gym-training', href: '#gym-training', label: 'Book Session', icon: 'gym' },
  { id: '#gym-members', href: '#gym-members', label: 'Members', icon: 'users' },
  { id: '#gym-renewal', href: '#gym-renewal', label: 'Membership Renewal', icon: 'renewal' },
]

const trainers = [
  { id: 'trainer-1', name: 'Zubair Butt', initials: 'ZB', role: 'Head Fitness Trainer' },
  { id: 'trainer-2', name: 'Ayesha Tariq', initials: 'AT', role: 'Aerobics & Strength Coach' },
]

const types = ['Strength Training', 'Personal Training', 'Cardio & HIIT', 'Flexibility & Yoga']
const membershipPlans = ['Standard', 'Premium', 'Annual']
const GYM_MEMBERSHIPS_KEY = 'crm_student_gym_memberships'

function loadMemberships() {
  try {
    const raw = localStorage.getItem(GYM_MEMBERSHIPS_KEY)
    return raw ? JSON.parse(raw) : {}
  } catch {
    return {}
  }
}

export default function TrainingSessions({ sessionsOnly = false }) {
  return sessionsOnly ? <SessionList /> : <TrainingForm />
}

function SessionList() {
  const [sessions, setSessions] = useState([])
  const [fetching, setFetching] = useState(true)
  const [error, setError] = useState('')
  const [updating, setUpdating] = useState('')

  const loadSessions = useCallback(async () => {
    setFetching(true)
    setError('')
    try {
      const rows = await getSessions()
      setSessions(Array.isArray(rows) ? rows : rows?.data || [])
    } catch (err) {
      setError(err.message || 'Unable to load training sessions.')
    } finally {
      setFetching(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    getSessions()
      .then(rows => {
        if (!active) return
        setSessions(Array.isArray(rows) ? rows : rows?.data || [])
        setError('')
      })
      .catch(err => {
        if (active) setError(err.message || 'Unable to load training sessions.')
      })
      .finally(() => {
        if (active) setFetching(false)
      })
    return () => { active = false }
  }, [])

  const confirmedCount = sessions.filter(s => s.status === 'CONFIRMED').length
  const inProgressCount = sessions.filter(s => s.status === 'IN_PROGRESS').length
  const completedCount = sessions.filter(s => s.status === 'COMPLETED').length

  return (
    <div className="ws-section">
      <SectionHeader
        title="Gym Management"
        subtitle="Manage student training sessions, memberships, and trainer assignments."
        tabs={GYM_TABS}
        currentTab="#gym-sessions"
        actions={
          <>
            <button type="button" className="g-button secondary" disabled={fetching} onClick={loadSessions}>
              <Icon name="refresh" size={16} />
              <span>{fetching ? 'Refreshing…' : 'Refresh'}</span>
            </button>
            <a className="g-button" href="#gym-training">
              <Icon name="plus" size={16} />
              <span>Book Session</span>
            </a>
          </>
        }
      />

      <section className="ws-kpi-grid" aria-label="Gym session summary">
        <article className="ws-kpi-card">
          <div className="ws-kpi-top">
            <span className="ws-kpi-label">Total Sessions</span>
            <Icon name="gym" size={18} />
          </div>
          <strong className="ws-kpi-value">{sessions.length}</strong>
        </article>
        <article className="ws-kpi-card">
          <div className="ws-kpi-top">
            <span className="ws-kpi-label">Confirmed</span>
            <Icon name="calendar" size={18} />
          </div>
          <strong className="ws-kpi-value">{confirmedCount}</strong>
        </article>
        <article className="ws-kpi-card">
          <div className="ws-kpi-top">
            <span className="ws-kpi-label">In Progress</span>
            <Icon name="clock" size={18} />
          </div>
          <strong className="ws-kpi-value">{inProgressCount}</strong>
        </article>
        <article className="ws-kpi-card">
          <div className="ws-kpi-top">
            <span className="ws-kpi-label">Completed</span>
            <Icon name="checkCircle" size={18} />
          </div>
          <strong className="ws-kpi-value">{completedCount}</strong>
        </article>
      </section>

      <section className="g-panel">
        <div className="g-panel-head">
          <h2>Training Sessions</h2>
        </div>

        {fetching ? (
          <LoadingState compact message="Loading training sessions…" />
        ) : error ? (
          <ErrorState message={error} onRetry={loadSessions} />
        ) : sessions.length === 0 ? (
          <EmptyState
            icon="gym"
            title="No training sessions booked yet"
            description="Schedule a personal or group training session for an enrolled student."
            action={
              <a className="g-button" href="#gym-training">
                <Icon name="plus" size={16} />
                <span>Book Session</span>
              </a>
            }
          />
        ) : (
          <div className="g-table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Trainer</th>
                  <th>Date &amp; Time</th>
                  <th>Session</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {sessions.map(session => {
                  const nextStatuses =
                    session.status === 'CONFIRMED'
                      ? ['IN_PROGRESS', 'NO_SHOW', 'CANCELLED']
                      : session.status === 'IN_PROGRESS'
                        ? ['COMPLETED', 'CANCELLED']
                        : []
                  return (
                    <tr key={session._id}>
                      <td><strong>{session.studentId?.name || 'Unavailable student'}</strong></td>
                      <td>{session.staffName || 'Unassigned'}</td>
                      <td>{new Date(session.scheduledAt).toLocaleString()}</td>
                      <td>{session.notes || 'Training'}</td>
                      <td><StatusText status={(session.status || 'CONFIRMED').replaceAll('_', ' ')} /></td>
                      <td>
                        <div className="ws-row-actions">
                          {nextStatuses.length === 0 ? (
                            <span className="g-muted" style={{ fontSize: 12 }}>—</span>
                          ) : (
                            nextStatuses.map(status => (
                              <button
                                type="button"
                                className={`ws-text-btn${status === 'CANCELLED' ? ' danger' : ''}`}
                                key={status}
                                disabled={Boolean(updating)}
                                onClick={async () => {
                                  setUpdating(session._id)
                                  setError('')
                                  try {
                                    const updated = await updateSessionStatus(session._id, status)
                                    setSessions(current =>
                                      current.map(item =>
                                        item._id === session._id ? { ...item, status: updated.status } : item
                                      )
                                    )
                                  } catch (err) {
                                    setError(err.message || 'Unable to update session.')
                                  } finally {
                                    setUpdating('')
                                  }
                                }}
                              >
                                {status.replaceAll('_', ' ')}
                              </button>
                            ))
                          )}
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
    </div>
  )
}

function TrainingForm() {
  const students = useStudents()
  const [memberships, setMemberships] = useState(loadMemberships)
  const [selectedPlan, setSelectedPlan] = useState(membershipPlans[0])

  const [contact, setContact] = useState('')
  const [studentId, setStudentId] = useState('')
  const [trainer, setTrainer] = useState(trainers[0].id)
  const [date, setDate] = useState('')
  const [time, setTime] = useState('10:00')
  const [type, setType] = useState(types[0])
  const [error, setError] = useState('')
  const [booking, setBooking] = useState(null)
  const [loading, setLoading] = useState(false)
  const [studentsLoading, setStudentsLoading] = useState(students.length === 0)

  useEffect(() => {
    if (students.length > 0) return undefined
    let mounted = true
    getStudents()
      .then(res => {
        if (!mounted) return
        const list = Array.isArray(res) ? res : res?.data || []
        setStudents(list)
      })
      .catch(err => {
        if (mounted) setError(err.message || 'Failed to load students.')
      })
      .finally(() => {
        if (mounted) setStudentsLoading(false)
      })
    return () => { mounted = false }
  }, [students.length])

  const isStudentsLoading = studentsLoading && students.length === 0

  const student = students.find(item => (item._id || item.id) === studentId || item.id === studentId)
  const activeKey = student ? (student._id || student.id) : ''
  const studentMembership = activeKey ? memberships[activeKey] : null
  const hasMembership = Boolean(studentMembership?.active)

  function toggleMembership(active) {
    if (!activeKey) return
    const next = {
      ...memberships,
      [activeKey]: active ? { active: true, plan: selectedPlan } : { active: false, plan: '' },
    }
    setMemberships(next)
    try {
      localStorage.setItem(GYM_MEMBERSHIPS_KEY, JSON.stringify(next))
    } catch {
      // ignore storage errors
    }
    setError('')
  }

  async function submit(event) {
    event.preventDefault()
    if (!student) {
      setError('Please select a student from student records.')
      return
    }
    if (!hasMembership) {
      setError('Only students with an active gym membership can be assigned a trainer.')
      return
    }
    if (!date || !time) {
      setError('Please choose a valid session date and time.')
      return
    }

    setError('')
    setLoading(true)

    const selectedTrainer = trainers.find(t => t.id === trainer)
    const trainerName = selectedTrainer ? selectedTrainer.name : 'Gym Trainer'
    const scheduledIso = new Date(`${date}T${time}`).toISOString()

    try {
      await createSession({
        studentId: student._id || activeKey,
        staffName: trainerName,
        scheduledAt: scheduledIso,
        notes: `${type} session (${studentMembership.plan} membership)`,
      })

      recordTraining({
        id: `${activeKey}:${date}:${time}:${trainer}`,
        studentId: activeKey,
        student: student.name,
        trainer: trainerName,
        date,
        time,
        type,
      })

      queueAlert({
        module: 'gym',
        eventId: `training:${activeKey}:${date}:${time}`,
        type: 'Appointment Reminder',
        recipient: student.name,
        contact: student.guardianPhone || contact,
        channel: 'WHATSAPP',
        message: `${type} for ${student.name} on ${date} at ${time} with trainer ${trainerName}.`,
      })

      setBooking({
        date,
        time,
        type,
        student: `${student.name} (${student.id} · Class ${student.grade})`,
        trainer: trainerName,
      })
    } catch (err) {
      setError(err.message || 'Failed to record session.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="ws-section">
      <SectionHeader
        title="Book Training Session"
        subtitle="Assign a trainer and schedule a gym workout for an enrolled student."
        tabs={GYM_TABS}
        currentTab="#gym-training"
        actions={
          <>
            <a className="g-button secondary" href="#gym-sessions">
              <Icon name="back" size={16} />
              <span>View Sessions</span>
            </a>
            <button
              type="submit"
              form="gym-booking-form"
              className="g-button"
              disabled={loading || !students.length || !hasMembership}
            >
              <Icon name="calendar" size={16} />
              <span>{loading ? 'Booking…' : 'Book Session'}</span>
            </button>
          </>
        }
      />

      <div className="training-layout">
        <div>
          <div className="training-banner">
            <img src={banner} alt="Gym training equipment" />
            <div>
              <span>TRAINING SESSIONS</span>
              <h2>Schedule Personal &amp; Group Training</h2>
            </div>
          </div>

          {error && <p role="alert" className="msg-banner msg-error" style={{ marginBottom: 16 }}>{error}</p>}

          <form id="gym-booking-form" className="training-form" onSubmit={submit} onChange={() => setBooking(null)}>
            <section className="g-panel">
              <h2 className="training-section-title">Select Student</h2>
              {isStudentsLoading ? (
                <LoadingState compact message="Loading students…" />
              ) : (
                <>
                  <label>
                    Student (from Student Records)<span className="required-mark" aria-hidden="true">*</span>
                    <select
                      required
                      value={studentId}
                      onChange={event => {
                        setStudentId(event.target.value)
                        setContact('')
                        setError('')
                      }}
                    >
                      <option value="" disabled>Select a student</option>
                      {students.map(item => {
                        const key = item._id || item.id
                        const m = memberships[key]
                        return (
                          <option key={key} value={key}>
                            {item.name} · {item.id} (Class {item.grade}-{item.section}){m?.active ? ` · Gym ${m.plan}` : ''}
                          </option>
                        )
                      })}
                    </select>
                  </label>
                  {student && (
                    <div style={{ marginTop: 12, display: 'grid', gap: 10 }}>
                      <p className="g-caption" style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <span>Class {student.grade}-{student.section}</span>
                        <StatusText
                          status={hasMembership ? `Active (${studentMembership.plan})` : 'No Membership'}
                          tone={hasMembership ? 'good' : 'warn'}
                        />
                      </p>
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                        {!hasMembership ? (
                          <>
                            <select
                              aria-label="Gym membership plan"
                              value={selectedPlan}
                              onChange={e => setSelectedPlan(e.target.value)}
                              style={{ width: 'auto' }}
                            >
                              {membershipPlans.map(p => (
                                <option key={p} value={p}>{p} Plan</option>
                              ))}
                            </select>
                            <button
                              type="button"
                              className="g-button"
                              onClick={() => toggleMembership(true)}
                            >
                              Activate Membership
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            className="g-button secondary"
                            onClick={() => toggleMembership(false)}
                          >
                            Cancel Membership
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                  {!students.length && (
                    <p className="g-caption" style={{ marginTop: 10 }}>
                      No students found. <a href="#school-admission">Add a student first</a>.
                    </p>
                  )}
                </>
              )}
            </section>

            <section className="g-panel">
              <h2 className="training-section-title">Date, Time &amp; Contact</h2>
              <div className="g-form-grid">
                <label>
                  Session Date<span className="required-mark" aria-hidden="true">*</span>
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={event => setDate(event.target.value)}
                  />
                </label>
                <label>
                  Session Time<span className="required-mark" aria-hidden="true">*</span>
                  <input
                    type="time"
                    required
                    value={time}
                    onChange={event => setTime(event.target.value)}
                  />
                </label>
                <label style={{ gridColumn: '1 / -1' }}>
                  Student / Guardian Phone (for reminders)
                  <input
                    value={contact || student?.guardianPhone || ''}
                    onChange={e => setContact(e.target.value)}
                    placeholder="03001234567"
                  />
                </label>
              </div>
            </section>

            <section className="g-panel">
              <h2 className="training-section-title">Trainer &amp; Workout</h2>
              {student && !hasMembership && (
                <p className="g-caption" style={{ marginBottom: 12 }}>
                  Activate a gym membership for {student.name} above before assigning a trainer.
                </p>
              )}
              <fieldset className="training-trainers" disabled={!hasMembership}>
                <legend>Select Trainer</legend>
                {trainers.map(item => (
                  <label className={trainer === item.id ? 'selected' : ''} key={item.id}>
                    <input
                      type="radio"
                      name="trainer"
                      value={item.id}
                      checked={trainer === item.id}
                      onChange={() => setTrainer(item.id)}
                    />
                    <span className="g-avatar">{item.initials}</span>
                    <span>
                      <strong>{item.name}</strong>
                      <small>{item.role}</small>
                    </span>
                  </label>
                ))}
              </fieldset>
              <label>
                Session Type
                <select value={type} onChange={event => setType(event.target.value)}>
                  {types.map(item => (
                    <option key={item} value={item}>{item}</option>
                  ))}
                </select>
              </label>
            </section>
          </form>
        </div>

        <aside>
          <section className="g-panel training-summary">
            <div className="g-panel-head">
              <h2>Session Summary</h2>
            </div>
            <dl>
              {[
                ['Student', student ? `${student.name} (${student.id})` : 'Select a student'],
                ['Membership', hasMembership ? `${studentMembership.plan} (Active)` : 'Not enrolled'],
                ['Trainer', trainers.find(item => item.id === trainer)?.name || 'Trainer'],
                ['Session', type],
                ['Date', date || 'Select date'],
                ['Time', time || 'Select time'],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          </section>

          {booking && (
            <section className="g-panel training-success" role="status">
              <h2>Session Confirmed</h2>
              <p>Student: {booking.student}</p>
              <p>{booking.type} with {booking.trainer}</p>
              <p>{booking.date} at {booking.time}</p>
              <p>Reminder queued in Alerts.</p>
            </section>
          )}
        </aside>
      </div>
    </div>
  )
}
