import { useState, useEffect } from 'react'
import { getMembers, getTrainers, getSessions, createSession, updateSessionStatus } from '../api/gym.js'
import banner from './gym-training.jpg'
import './training.css'

const types = ['Strength Training', 'Personal Training', 'Cardio & HIIT', 'Flexibility & Yoga']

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
  const [date, setDate] = useState('')
  const [time, setTime] = useState('10:00')
  const [type, setType] = useState(types[0])
  const [error, setError] = useState('')
  const [booking, setBooking] = useState(null)
  const [loading, setLoading] = useState(false)


  useEffect(() => {
    let mounted = true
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

  const member = members.find(item => item._id === memberId || item.id === memberId)

  async function submit(event) {
    event.preventDefault()
    if (!member) {
      setError('Please select a member.')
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
      const created = await createSession({ memberId: member._id || member.id, trainerId: trainer, scheduledAt: scheduledIso, notes: `${type} session` })
      setSessions(current => [...current, { ...created, memberId: member, trainerId: selectedTrainer }])

      setBooking({
        date,
        time,
        type,
        member: `${member.name} (${member.membershipId || 'Member'})`,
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

        <div>{fetching && <p role="status">Loading training data...</p>}{error && <p role="alert" className="g-error">{error} <button onClick={() => { setError(''); setFetching(true); setReload(value => value + 1) }}>Retry</button></p>}</div>

        <form className="training-form" onSubmit={submit} onChange={() => setBooking(null)}>
          <section className="g-panel">
            <h2 className="training-section-title">SELECT MEMBER</h2>
            <label>
              Member / Athlete
              <select
                required
                value={memberId}
                onChange={event => {
                  setMemberId(event.target.value)
                  setContact('')
                }}
              >
                <option value="" disabled>Select a member</option>
                {members.map(item => (
                  <option key={item._id || item.id} value={item._id || item.id}>
                    {item.name} · {item.membershipId} ({item.plan})
                  </option>
                ))}
              </select>
            </label>
            {member && (
              <p className="g-caption">
                Plan: {member.plan} · Status: {member.status}
              </p>
            )}
            {!fetching && !members.length && <p>No members registered yet. <a href="#gym-add-member">Add a member first.</a></p>}
          </section>

          <section className="g-panel">
            <label>
              Member Phone Contact (for reminders)
              <input
                readOnly
                value={contact || (member?.phone || '')}
                placeholder="e.g. 03001234567"
              />
            </label>
          </section>

          <section className="g-panel">
            <h2 className="training-section-title">SELECT DATE &amp; TIME</h2>
            <div className="g-form-grid">
              <label>
                Session Date
                <input
                  type="date"
                  required
                  value={date}
                  onChange={event => setDate(event.target.value)}
                />
              </label>
              <label>
                Session Time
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
            <fieldset className="training-trainers">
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

          <button className="g-button training-book" type="submit" disabled={loading || fetching || !members.length || !trainers.length}>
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
              ['Member', member ? `${member.name} (${member.membershipId})` : 'Select a member'],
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
            <p>Member: {booking.member}</p>
            <p>{booking.type} with {booking.trainer}</p>
            <p>{booking.date} at {booking.time}</p>
            <p className="g-muted">Session saved successfully.</p>
          </section>
        )}
      </aside>}
    </div>
  )
}
