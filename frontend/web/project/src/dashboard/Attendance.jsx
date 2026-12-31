import { useEffect, useState } from 'react'
import { loadAttendance, saveAttendance } from '../api/attendance'
import { SectionHeader } from '../components/WorkspaceUI'
import './attendance.css'

const statuses = ['Present', 'Absent', 'Late', 'Leave']
const ALL = 'ALL'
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
  const [failure, setFailure] = useState('')
  const [saving, setSaving] = useState(false)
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
  const groups = [...new Set(rows.map(row => row.group))]
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
  const roster = group === ALL ? rows : rows.filter(row => row.group === group)
  const statusOf = row => draft[row._id] || row.entry?.status
  const count = status => roster.filter(row => statusOf(row) === status).length
  const changes = roster.filter(row => draft[row._id] && draft[row._id] !== row.entry?.status)
  const newAbsences = changes.filter(row => draft[row._id] === 'ABSENT').length
  const marked = roster.filter(statusOf).length
  const visible = roster.filter(row =>
    (!filter || filter === label(row.entry?.status)) &&
    [row.name, row.studentId].join(' ').toLowerCase().includes(query.trim().toLowerCase())
  )

  function refresh() {
    setData(null)
    setError('')
    setReload(n => n + 1)
  }

  // Changing class or date drops unsaved marks, so ask first.
  function leaveRegister() {
    if (changes.length && !window.confirm('Attendance is not saved yet. Discard these changes?')) return false
    setDraft({})
    setNotice('')
    setFailure('')
    setQuery('')
    setFilter('')
    return true
  }

  function markAllPresent() {
    setNotice('')
    setFailure('')
    setQuery('')
    setFilter('')
    setDraft(Object.fromEntries(roster.map(row => [row._id, 'PRESENT'])))
  }

  async function save() {
    if (saving || !changes.length) return
    setSaving(true)
    setNotice('')
    setFailure('')
    try {
      await saveAttendance(date, changes.map(row => ({
        studentId: row._id,
        entryId: row.entry?._id,
        status: draft[row._id],
        note: row.entry?.note,
      })))
      setNotice(`Attendance saved for ${group === ALL ? 'all classes' : group}: ` +
        statuses.map(s => count(s.toUpperCase()) + ' ' + s.toLowerCase()).join(', ') + '.')
      setDraft({})
    } catch (err) {
      setFailure(err.message + ' Check the refreshed records before retrying.')
    } finally {
      setSaving(false)
      refresh()
    }
  }

  return (
    <div className="ws-section attendance-page">
      <SectionHeader title="Attendance Management" subtitle="Select a class, mark everyone present, then change only the students who are not."
        actions={<button className="g-button secondary" disabled={saving || !date}
          onClick={() => { setNotice(''); setFailure(''); refresh() }}>Refresh</button>} />
      <section className="g-panel attendance-filters">
        <label>Date
          <input type="date" value={date} disabled={saving}
            onChange={e => {
              if (!leaveRegister()) return
              setDate(e.target.value)
              refresh()
            }} />
        </label>
        <label>Class and section
          <select value={group} disabled={saving} onChange={e => {
            if (leaveRegister()) setGroup(e.target.value)
          }}>
            <option value="">Select class</option>
            {group && group !== ALL && !groups.includes(group) && <option>{group}</option>}
            {groups.map(g => {
              const members = rows.filter(row => row.group === g)
              return <option key={g} value={g}>{g} ({members.filter(row => row.entry).length}/{members.length} marked)</option>
            })}
            <option value={ALL}>All classes</option>
          </select>
        </label>
      </section>
      {notice && <p className="msg-banner msg-success" role="status">{notice}</p>}
      {failure && <p className="msg-banner msg-error" role="alert">{failure}</p>}
      {error && <p role="alert">{error}</p>}
      {!date ? <p>Select a date.</p> : !data && !error && <p role="status">Loading attendance…</p>}
      {data && !group && (
        <p className="g-panel attendance-hint">
          {rows.length ? 'Select a class to see its students.' : 'No students enrolled.'}
        </p>
      )}
      {data && group && (
        <>
          <section className="attendance-summary" aria-label="Class totals">
            {['Marked', ...statuses].map(s => (
              <div key={s} className="g-panel">
                <span>{s}</span>
                <strong>{s === 'Marked' ? marked + '/' + roster.length : count(s.toUpperCase())}</strong>
              </div>
            ))}
          </section>
          <section className="g-panel attendance-register">
            <div className="attendance-actions">
              <h2>{group === ALL ? 'All classes' : group} ({roster.length} students)</h2>
              {group !== ALL && roster.length > 0 && (
                <button className="g-button secondary" disabled={saving} onClick={markAllPresent}>Mark all present</button>
              )}
            </div>
            <div className="attendance-filters attendance-find">
              <input type="search" aria-label="Find student" placeholder="Find by name or ID" value={query}
                onChange={e => setQuery(e.target.value)} />
              <select aria-label="Saved status" value={filter} onChange={e => setFilter(e.target.value)}>
                <option value="">All statuses</option>
                {[...statuses, 'Not marked'].map(s => <option key={s}>{s}</option>)}
              </select>
            </div>
            {!visible.length && <p>{roster.length ? 'No matching students.' : 'No students in this class.'}</p>}
            {visible.map(row => (
              <div key={row._id} className="attendance-row">
                <div>
                  <strong>{row.name}</strong>
                  <small>{row.studentId}{group === ALL && ' · ' + row.group}</small>
                  {row.entry?.note && <small>{row.entry.note}</small>}
                </div>
                <span>{statusOf(row) === row.entry?.status
                  ? (row.entry ? 'Saved: ' : '') + label(row.entry?.status)
                  : 'Not saved yet'}</span>
                <div role="group" aria-label={'Attendance for ' + row.name + ' ' + row.studentId}>
                  {statuses.map(s => {
                    const value = s.toUpperCase()
                    return (
                      <button key={s} data-status={value} disabled={saving} aria-pressed={statusOf(row) === value}
                        onClick={() => {
                          setNotice('')
                          setDraft(current => ({ ...current, [row._id]: value }))
                        }}>{s}</button>
                    )
                  })}
                </div>
              </div>
            ))}
            {changes.length > 0 && (
              <div className="attendance-save">
                <p>{changes.length} not saved{roster.length > marked && ` · ${roster.length - marked} not marked`}
                  {newAbsences > 0 && ` · Guardians of ${newAbsences} absent may be notified`}</p>
                <button className="g-button secondary" disabled={saving} onClick={() => setDraft({})}>Discard</button>
                <button className="g-button" disabled={saving} onClick={save}>{saving ? 'Saving…' : 'Save attendance'}</button>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  )
}
