import { useEffect, useState } from 'react'
import { loadAttendance, saveAttendance } from '../api/attendance'
import { SectionHeader } from '../components/WorkspaceUI'
import './attendance.css'

const statuses = ['Present', 'Absent', 'Late', 'Leave']
const label = value => statuses.find(s => s.toUpperCase() === value) || 'Not marked'

function today() {
  const now = new Date()
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()]
    .map(n => String(n).padStart(2, '0')).join('-')
}

export default function Attendance() {
  const [date, setDate] = useState(today)
  const [data, setData] = useState(null)
  const [reload, setReload] = useState(0)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [saving, setSaving] = useState(false)
  const [review, setReview] = useState(false)
  const [group, setGroup] = useState('')
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('')
  const [draft, setDraft] = useState({})

  useEffect(() => {
    if (!date) return
    let active = true
    loadAttendance(date).then(result => {
      if (active) setData(result)
    }).catch(err => {
      if (active) setError(err.message || 'Could not load attendance.')
    })
    return () => { active = false }
  }, [date, reload])

  const rows = data?.rows || []
  const summary = data?.summary
  const groups = [...new Set(rows.map(row => row.group))]
  const changes = rows.filter(row => draft[row._id] && draft[row._id] !== row.entry?.status)
  const visible = review ? changes : rows.filter(row =>
    (!group || group === row.group) &&
    (!filter || filter === label(row.entry?.status)) &&
    [row.name, row.studentId].join(' ').toLowerCase().includes(query.trim().toLowerCase())
  )

  function refresh() {
    setData(null)
    setError('')
    setReview(false)
    setReload(n => n + 1)
  }

  async function confirm() {
    if (saving || !changes.length) return
    setSaving(true)
    setNotice('')
    try {
      await saveAttendance(date, changes.map(row => ({
        studentId: row._id,
        entryId: row.entry?._id,
        status: draft[row._id],
        note: row.entry?.note,
      })))
      setDraft({})
      setNotice('Attendance saved.')
    } catch (err) {
      setNotice(err.message + ' Check the refreshed records before retrying.')
    } finally {
      setSaving(false)
      refresh()
    }
  }

  return (
    <div className="ws-section attendance-page">
      <SectionHeader title="Attendance Management" subtitle="Daily attendance across all classes"
        actions={<button className="g-button secondary" disabled={saving || !date}
          onClick={() => { setNotice(''); refresh() }}>Refresh</button>} />
      <section className="g-panel attendance-filters">
        <label>Date
          <input type="date" value={date} disabled={review || saving || changes.length > 0}
            onChange={e => {
              setDate(e.target.value)
              setNotice('')
              setDraft({})
              refresh()
            }} />
        </label>
        <label>Class and section
          <select value={group} disabled={review} onChange={e => setGroup(e.target.value)}>
            <option value="">All classes</option>
            {groups.map(g => <option key={g}>{g}</option>)}
          </select>
        </label>
        <label>Saved status
          <select value={filter} disabled={review} onChange={e => setFilter(e.target.value)}>
            <option value="">All statuses</option>
            {[...statuses, 'Not marked'].map(s => <option key={s}>{s}</option>)}
          </select>
        </label>
        <label>Find student
          <input type="search" placeholder="Name or student ID" value={query} disabled={review}
            onChange={e => setQuery(e.target.value)} />
        </label>
      </section>
      {notice && <p role="status">{notice}</p>}
      {error && <p role="alert">{error}</p>}
      {!date ? <p>Select a date.</p> : !data && !error && <p role="status">Loading attendance…</p>}
      {summary && (
        <section className="attendance-summary" aria-label="Daily school totals">
          {['School total', ...statuses].map(s => (
            <div key={s} className="g-panel">
              <span>{s === 'School total' ? 'School marked' : s}</span>
              <strong>{s === 'School total' ? summary.markedCount + ' / ' + summary.totalStudents : summary[s.toLowerCase()]}</strong>
            </div>
          ))}
        </section>
      )}
      {data && (
        <section className="g-panel attendance-register">
          <div className="attendance-actions">
            <h2>{review ? 'Review changes' : 'Students'} ({visible.length})</h2>
            {changes.length > 0 && (
              <>
                <button className="g-button secondary" disabled={saving} onClick={() => {
                  if (review) setReview(false)
                  else setDraft({})
                }}>{review ? 'Back to list' : 'Discard changes'}</button>
                <button className="g-button" disabled={saving} onClick={review ? confirm : () => setReview(true)}>
                  {saving ? 'Saving…' : review ? 'Confirm attendance' : 'Review changes'} ({changes.length})
                </button>
              </>
            )}
          </div>
          {review && <p>All changes for {date}, including filtered students. Absences may notify guardians.</p>}
          {!visible.length && <p>{rows.length ? 'No matching students.' : 'No students enrolled.'}</p>}
          {visible.map(row => (
            <div key={row._id} className="attendance-row">
              <div>
                <strong>{row.name}</strong>
                <small>{row.studentId} · {row.group}</small>
                {row.entry?.note && <small>{row.entry.note}</small>}
              </div>
              <span>Saved: {label(row.entry?.status)}</span>
              {review ? <strong>{label(draft[row._id])}</strong> : (
                <div role="group" aria-label={'Attendance for ' + row.name + ' ' + row.studentId}>
                  {statuses.map(s => {
                    const value = s.toUpperCase()
                    const selected = (draft[row._id] || row.entry?.status) === value
                    return (
                      <button key={s} aria-pressed={selected} onClick={() => {
                        setNotice('')
                        setDraft(current => ({ ...current, [row._id]: selected ? undefined : value }))
                      }}>{s}</button>
                    )
                  })}
                </div>
              )}
            </div>
          ))}
        </section>
      )}
    </div>
  )
}
