import { useEffect, useState } from 'react'
import { SectionHeader, LoadingState, ErrorState, StatusText } from '../components/WorkspaceUI'
import { AnimatedTicket } from '../components/ui/ticket-confirmation-card'
import { getStudents, getInvoices } from '../api/school'
import { getBarbers, listVisits, getVisit, createVisit, setVisitStatus } from '../api/barber'
import { barberTabs } from './tabs'
import './visits.css'

const statuses = ['CONFIRMED', 'IN_PROGRESS', 'COMPLETED', 'NO_SHOW', 'CANCELLED']
const actions = { IN_PROGRESS: 'Start', COMPLETED: 'Complete', NO_SHOW: 'No show', CANCELLED: 'Cancel' }
const format = value => value.replaceAll('_', ' ').toLowerCase().replace(/^./, c => c.toUpperCase())
const when = value => new Date(value).toLocaleString('en-GB', {
  timeZone: 'Asia/Karachi', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
})

export function VisitActions({ status, client = false, busy, change }) {
  const options = status === 'CONFIRMED'
    ? ['IN_PROGRESS', ...(client ? ['COMPLETED'] : []), 'NO_SHOW', 'CANCELLED']
    : status === 'IN_PROGRESS' ? ['COMPLETED', 'CANCELLED'] : []
  if (!options.length) return null
  return (
    <div className="visit-actions">
      {options.map(next => (
        <button key={next} disabled={busy} className="g-button secondary" type="button" onClick={() => {
          if (['CANCELLED', 'NO_SHOW'].includes(next) && !window.confirm(actions[next] + ' this appointment?')) return
          change(next)
        }}>{actions[next]}</button>
      ))}
    </div>
  )
}

export default function StudentVisits({ report = false }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [version, setVersion] = useState(0)
  const [studentId, setStudent] = useState('')
  const [staffName, setStaff] = useState('')
  const [date, setDate] = useState('')
  const [time, setTime] = useState('')
  const [notes, setNotes] = useState('')
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('')
  const [detail, setDetail] = useState(null)
  const [confirmedTicket, setConfirmedTicket] = useState(null)

  useEffect(() => {
    let active = true
    Promise.all([listVisits(), ...(report ? [] : [getStudents(), getBarbers(), getInvoices()])])
      .then(([visits, students, team, invoices]) => {
        if (active) setData({ visits, students, team, invoices })
      })
      .catch(err => { if (active) setError(err.message) })
    return () => { active = false }
  }, [version, report])

  function refresh() {
    setDetail(null)
    setData(null)
    setError('')
    setVersion(n => n + 1)
  }

  async function submit(action, message) {
    if (busy) return
    setBusy(true)
    setNotice('')
    setError('')
    try {
      await action()
      setNotice(message)
      refresh()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  if (!data) return error ? <ErrorState message={error} onRetry={refresh} /> : <LoadingState message="Loading student appointments…" />
  const invoice = data.invoices?.find(i => {
    const invoiceStudentId = i.studentId?._id ?? i.studentId
    return String(invoiceStudentId) === String(studentId) &&
      i.year === Number(date.slice(0, 4)) && i.month === Number(date.slice(5, 7))
  })
  const start = new Date(date + 'T' + time + ':00+05:00')
  const conflict = data.visits.some(v =>
    ['CONFIRMED', 'IN_PROGRESS'].includes(v.status) &&
    (v.studentId?._id === studentId || (staffName.trim() && staffName.trim() === v.staffName)) &&
    Math.abs(Date.parse(v.scheduledAt) - start.getTime()) <= 30 * 60000)
  const visits = data.visits.filter(v => (!status || v.status === status) &&
    [v.studentId?.name, v.studentId?.studentId, v.staffName, v.notes, when(v.scheduledAt)]
      .join(' ').toLowerCase().includes(query.trim().toLowerCase()))
  const ready = invoice?.status === 'PAID' && !conflict && Number.isFinite(start.getTime())

  function book(event) {
    event.preventDefault()
    if (!ready) return
    if (start.getTime() <= Date.now()) return setError('Choose a future date and time.')
    submit(async () => {
      const selectedStudent = data.students.find(s => s._id === studentId)
      const created = await createVisit({ studentId, staffName: staffName.trim() || undefined,
        scheduledAt: start.toISOString(), notes: notes.trim() || undefined })
      const savedId = String(created?._id || created?.id || `${studentId}-${Date.now()}`)
      const rawIdentifier = String(selectedStudent?.studentId || savedId)
      setConfirmedTicket({
        ticketId: savedId,
        amount: 0,
        date: new Date(created?.scheduledAt || start.toISOString()),
        cardHolder: selectedStudent?.name || 'Student',
        last4Digits: rawIdentifier.slice(-4),
        barcodeValue: savedId,
      })
      setTime('')
      setNotes('')
      setQuery('')
      setStatus('')
    }, 'Student appointment booked.')
  }

  return (
    <div className="ws-section student-visits">
      {!report && <SectionHeader title="Barber Management"
        subtitle="School facility for registered students with a paid invoice for the visit month."
        tabs={barberTabs} currentTab="#barber-students"
        actions={<button className="g-button secondary" disabled={busy} onClick={refresh}>Refresh</button>} />}
      {notice && <p className="msg-banner msg-success" role="status">{notice}</p>}
      {error && <p className="msg-banner msg-error" role="alert">{error}</p>}
      {!report && confirmedTicket && (
        <div style={{ margin: '16px 0' }} role="status">
          <AnimatedTicket
            key={confirmedTicket.ticketId}
            ticketId={confirmedTicket.ticketId}
            amount={confirmedTicket.amount}
            date={confirmedTicket.date}
            cardHolder={confirmedTicket.cardHolder}
            last4Digits={confirmedTicket.last4Digits}
            barcodeValue={confirmedTicket.barcodeValue}
          />
        </div>
      )}
      {!report && (
        <form className="g-panel g-form" onSubmit={book}>
          <h2>Book student appointment</h2>
          <div className="g-form-grid">
            <label>Student
              <select required value={studentId} onChange={e => setStudent(e.target.value)}>
                <option value="">Select a student</option>
                {data.students.map(s => <option key={s._id} value={s._id}>{s.name} · {s.studentId}</option>)}
              </select>
            </label>
            <label>Barber (optional)
              <input list="barber-team" value={staffName} onChange={e => setStaff(e.target.value)} placeholder="Enter or select staff name" />
              <datalist id="barber-team">{data.team.map(t => <option key={t._id} value={t.name} />)}</datalist>
            </label>
            <label>Visit date<input type="date" required value={date} onChange={e => setDate(e.target.value)} /></label>
            <label>Time (PKT)<input type="time" required value={time} onChange={e => setTime(e.target.value)} /></label>
          </div>
          <label>Notes (optional)<input value={notes} onChange={e => setNotes(e.target.value)} /></label>
          {studentId && date && <p role="status">Visit month fee: {invoice?.status || 'No invoice found'}</p>}
          {conflict && <p role="alert">Student or barber already booked within 30 minutes. Choose another time.</p>}
          <button className="g-button" disabled={busy || !ready}>Book appointment</button>
        </form>
      )}
      <section className="g-panel">
        <div className="g-panel-head">
          <h2>Student appointments ({visits.length})</h2>
          {report && <button className="g-button secondary" onClick={refresh}>Refresh</button>}
        </div>
        <div className="visit-filters">
          <input type="search" aria-label="Find appointment" placeholder="Student, ID, barber or date" value={query} onChange={e => setQuery(e.target.value)} />
          <select aria-label="Appointment status" value={status} onChange={e => setStatus(e.target.value)}>
            <option value="">All statuses</option>
            {statuses.map(s => <option key={s} value={s}>{format(s)}</option>)}
          </select>
        </div>
        {!visits.length && <p className="g-empty">No matching appointments.</p>}
        {visits.map(v => (
          <article className="student-visit" key={v._id}>
            <div>
              <strong>{v.studentId?.name || 'Student unavailable'} · {v.studentId?.studentId}</strong>
              <p>{when(v.scheduledAt)} PKT · {v.staffName || 'Unassigned'}</p>
              <button className="ws-text-btn" disabled={busy} onClick={async () => {
                if (detail?._id === v._id) return setDetail(null)
                setBusy(true)
                setError('')
                try { setDetail(await getVisit(v._id)) }
                catch (err) { setError(err.message) }
                finally { setBusy(false) }
              }}>{detail?._id === v._id ? 'Hide details' : 'View details'}</button>
              {detail?._id === v._id && <p>{detail.notes || 'No notes'} · {format(detail.status)}</p>}
            </div>
            <StatusText status={format(v.status)} />
            {!report && <VisitActions status={v.status} busy={busy}
              change={next => submit(() => setVisitStatus(v._id, next), 'Appointment updated.')} />}
          </article>
        ))}
      </section>
    </div>
  )
}
