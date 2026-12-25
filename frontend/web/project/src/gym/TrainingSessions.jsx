import { useState, useEffect } from 'react'
<<<<<<< HEAD
import { getMembers, getTrainers, getSessions, createSession, updateSessionStatus } from '../api/gym.js'
=======
import { createSession } from '../api/gym.js'
import { getStudents } from '../api/school.js'
import { useStudents, setStudents } from '../dashboard/students-store'
import { recordTraining } from '../training-store'
import { queueAlert } from '../alerts-store'
>>>>>>> origin/main
import banner from './gym-training.jpg'
import './training.css'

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

<<<<<<< HEAD
export default function TrainingSessions({ sessionsOnly = false }) {
  const [members, setMembers] = useState([])
  const [trainers, setTrainers] = useState([])
  const [sessions, setSessions] = useState([])
  const [fetching, setFetching] = useState(true)
  const [reload, setReload] = useState(0)
  const [updating, setUpdating] = useState('')

  const [contact, setContact] = useState('')
  const [memberId, setMemberId] = useState('')
  const [trainer, setTrainer] = useState('')
=======
export default function TrainingSessions() {
  const students = useStudents()
  const [memberships, setMemberships] = useState(loadMemberships)
  const [selectedPlan, setSelectedPlan] = useState(membershipPlans[0])

  const [contact, setContact] = useState('')
  const [studentId, setStudentId] = useState('')
  const [trainer, setTrainer] = useState(trainers[0].id)
>>>>>>> origin/main
  const [date, setDate] = useState('')
  const [time, setTime] = useState('10:00')
  const [type, setType] = useState(types[0])
  const [error, setError] = useState('')
  const [booking, setBooking] = useState(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (students.length > 0) return
    let mounted = true
<<<<<<< HEAD
    async function fetchData() {
      try {
        const [membersRes, users, sessionList] = await Promise.all([getMembers(), getTrainers(), getSessions()])
        if (!mounted) return
        const mList = Array.isArray(membersRes) ? membersRes : membersRes?.data || []
        setMembers(mList)
        const available = users.filter(user => ['ADMIN', 'STAFF'].includes(user.role)).map(user => ({ ...user, id: user._id || user.id, initials: user.name.split(' ').map(part => part[0]).slice(0, 2).join('') }))
        setTrainers(available)
        setTrainer(current => available.some(user => user.id === current) ? current : available[0]?.id || '')
        setSessions(sessionList)
      } catch (err) {
        if (mounted) setError(err.message || 'Failed to load training data.')
      } finally {
        if (mounted) setFetching(false)
      }
    }
    fetchData()
    return () => { mounted = false }
  }, [reload])
=======
    getStudents()
      .then(res => {
        if (!mounted) return
        const list = Array.isArray(res) ? res : res?.data || []
        setStudents(list)
      })
      .catch(err => console.error('Failed to load students for gym:', err))
    return () => { mounted = false }
  }, [students.length])
>>>>>>> origin/main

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
      setError('Only students who have taken a gym membership can be assigned a trainer.')
      return
    }

    if (!date || !time || !trainers.some(user => user.id === trainer)) {
      setError('Please choose a valid session date and time.')
      return
    }

    setError('')
    setLoading(true)

    const selectedTrainer = trainers.find(t => t.id === trainer)
    const trainerName = selectedTrainer ? selectedTrainer.name : 'Gym Trainer'
    const scheduledIso = new Date(`${date}T${time}:00`).toISOString()

    try {
<<<<<<< HEAD
      const created = await createSession({ memberId: member._id || member.id, trainerId: trainer, scheduledAt: scheduledIso, notes: `${type} session` })
      setSessions(current => [...current, { ...created, memberId: member, trainerId: selectedTrainer }])
=======
      if (student._id) {
        await createSession({
          memberId: student._id,
          trainerId: student._id,
          scheduledAt: scheduledIso,
          notes: `${type} session (${studentMembership.plan} membership)`,
        }).catch(() => {
          // Fallback if student is not yet mapped to a gym member record in backend
        })
      }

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
>>>>>>> origin/main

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
    <div className="training-layout" style={sessionsOnly ? { gridTemplateColumns: '1fr' } : undefined}>
      <div>
        {!sessionsOnly && <>
        <div className="training-banner">
          <img src={banner} alt="Gym training equipment" />
          <div>
            <span>TRAINING SESSIONS</span>
            <h2>Schedule Personal &amp; Group Training</h2>
          </div>
        </div>

<<<<<<< HEAD
        <div>{fetching && <p role="status">Loading training data...</p>}{error && <p role="alert" className="g-error">{error} <button onClick={() => { setError(''); setFetching(true); setReload(value => value + 1) }}>Retry</button></p>}</div>
=======
        <div>{error && <p role="alert" className="msg-banner msg-error">{error}</p>}</div>
>>>>>>> origin/main

        <form className="training-form" onSubmit={submit} onChange={() => setBooking(null)}>
          <section className="g-panel">
            <h2 className="training-section-title">SELECT STUDENT</h2>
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
                      {item.name} · {item.id} (Class {item.grade}-{item.section}) {m?.active ? `[Gym: ${m.plan}]` : '[No Gym Membership]'}
                    </option>
                  )
                })}
              </select>
            </label>
            {student && (
              <div style={{ marginTop: 10, display: 'grid', gap: 8 }}>
                <p className="g-caption">
                  Class {student.grade}-{student.section} ·{' '}
                  <span className={`g-badge ${hasMembership ? 'good' : 'warn'}`}>
                    {hasMembership ? `Gym Membership Active (${studentMembership.plan})` : 'No Gym Membership'}
                  </span>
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
                        Activate Gym Membership
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      className="g-button secondary"
                      onClick={() => toggleMembership(false)}
                    >
                      Cancel Gym Membership
                    </button>
                  )}
                </div>
              </div>
            )}
<<<<<<< HEAD
            {!fetching && !members.length && <p>No members registered yet. <a href="#gym-add-member">Add a member first.</a></p>}
=======
            {!students.length && <p>No students found in student records. Admit a student first.</p>}
>>>>>>> origin/main
          </section>

          <section className="g-panel">
            <label>
              Student / Guardian Phone Contact (for reminders)
              <input
<<<<<<< HEAD
                readOnly
                value={contact || (member?.phone || '')}
                placeholder="e.g. 03001234567"
=======
                value={contact || (student?.guardianPhone || '')}
                onChange={e => setContact(e.target.value)}
                placeholder="03001234567"
>>>>>>> origin/main
              />
            </label>
          </section>

          <section className="g-panel">
            <h2 className="training-section-title">SELECT DATE &amp; TIME</h2>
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
            </div>
          </section>

          <section className="g-panel">
            <h2 className="training-section-title">TRAINER &amp; WORKOUT</h2>
            {student && !hasMembership && (
              <p className="g-muted" style={{ marginBottom: 10 }}>
                Activate a gym membership for {student.name} above before assigning a trainer.
              </p>
            )}
            <fieldset className="training-trainers" disabled={!hasMembership}>
              <legend>Select Trainer</legend>
              {!fetching && !trainers.length && <p>No workspace staff available for training.</p>}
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

<<<<<<< HEAD
          <button className="g-button training-book" type="submit" disabled={loading || fetching || !members.length || !trainers.length}>
=======
          <button className="g-button training-book" type="submit" disabled={loading || !students.length || !hasMembership}>
>>>>>>> origin/main
            {loading ? 'Booking...' : '▣ Book Training Session'}
          </button>
        </form>
        </>}
        <section className="g-panel">
          <h2>Training Sessions</h2>
          {sessionsOnly && fetching && <p role="status">Loading sessions...</p>}
          {sessionsOnly && error && <p role="alert">{error}</p>}
          <div className="g-table-wrap"><table><thead><tr><th>Member</th><th>Trainer</th><th>Date &amp; time</th><th>Session</th><th>Status</th><th>Action</th></tr></thead><tbody>
            {sessions.map(session => <tr key={session._id}><td>{session.memberId?.name || 'Unavailable member'}</td><td>{session.trainerId?.name || 'Unavailable trainer'}</td><td>{new Date(session.scheduledAt).toLocaleString()}</td><td>{session.notes || 'Training'}</td><td>{session.status}</td><td>
              {(session.status === 'CONFIRMED' ? ['IN_PROGRESS', 'NO_SHOW', 'CANCELLED'] : session.status === 'IN_PROGRESS' ? ['COMPLETED', 'CANCELLED'] : []).map(status => <button className="g-button secondary" key={status} disabled={!!updating} onClick={async () => {
                setUpdating(session._id); setError('')
                try { const updated = await updateSessionStatus(session._id, status); setSessions(current => current.map(item => item._id === session._id ? { ...item, status: updated.status } : item)) }
                catch (err) { setError(err.message || 'Unable to update session.') }
                finally { setUpdating('') }
              }}>{status.replaceAll('_', ' ')}</button>)}
            </td></tr>)}
          </tbody></table></div>
          {!fetching && !error && !sessions.length && <p>No training sessions booked yet.</p>}
        </section>
      </div>

      {!sessionsOnly && <aside>
        <section className="g-panel training-summary">
          <div className="g-panel-head">
            <h2>Session Summary</h2>
            <span className="g-badge good">GYM</span>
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
            <p className="g-muted">Session saved successfully.</p>
          </section>
        )}
      </aside>}
    </div>
  )
}
