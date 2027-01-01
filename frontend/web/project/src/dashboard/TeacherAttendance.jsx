import { useEffect, useState } from 'react'
import { request } from '../api/client'
import { SectionHeader } from '../components/WorkspaceUI'
import './attendance.css'

const path = '/school/teacher-attendance'
const statuses = ['Present', 'Absent', 'Late', 'Leave']
const label = value => statuses.find(s => s.toUpperCase() === value) || 'Not marked'

function today() {
  const now = new Date()
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()]
    .map(n => String(n).padStart(2, '0')).join('-')
}

export default function TeacherAttendance() {
  const [date, setDate] = useState(today)
  const [data, setData] = useState(null)
  const [reload, setReload] = useState(0)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [failure, setFailure] = useState('')
  const [saving, setSaving] = useState(false)
  const [query, setQuery] = useState('')
  const [draft, setDraft] = useState({})

  useEffect(() => {
    if (!date) return
    let active = true
    request(path + '?date=' + date).then(result => {
      if (active) setData(result)
    }).catch(err => {
      if (active) setError(err.message || 'Could not load teacher attendance.')
    })
    return () => { active = false }
  }, [date, reload])

  const entries = new Map(data?.records.map(r => [r.teacherId, r]))
  const rows = (data?.teachers || []).map(t => {
    const entry = entries.get(t._id)
    const status = draft[t._id]?.status ?? entry?.status
    const notes = draft[t._id]?.notes ?? entry?.notes ?? ''
    const changed = !!status && (status !== entry?.status || notes.trim() !== (entry?.notes || ''))
    return { ...t, entry, status, notes, changed }
  })
  const changes = rows.filter(row => row.changed)
  const marked = rows.filter(row => row.status).length
  const count = name => rows.filter(row => row.status === name.toUpperCase()).length
  const visible = rows.filter(row =>
    [row.name, row.subject].join(' ').toLowerCase().includes(query.trim().toLowerCase()))

  function refresh() {
    setData(null)
    setError('')
    setReload(n => n + 1)
  }

  function edit(id, change) {
    setNotice('')
    setDraft(current => ({ ...current, [id]: { ...current[id], ...change } }))
  }

  function markAllPresent() {
    setNotice('')
    setFailure('')
    setQuery('')
    setDraft(current => Object.fromEntries(rows.map(row => [row._id, { ...current[row._id], status: 'PRESENT' }])))
  }

  async function run(task, message) {
    if (saving) return
    setSaving(true)
    setNotice('')
    setFailure('')
    try {
      await task()
      setNotice(message)
      setDraft({})
    } catch (err) {
      setFailure(err.message + ' Check the refreshed records before retrying.')
    } finally {
      setSaving(false)
      refresh()
    }
  }

  function save() {
    const records = changes.map(row => ({ teacherId: row._id, status: row.status, notes: row.notes.trim() }))
    run(() => request(path, { method: 'POST', body: JSON.stringify({ date, records }) }),
      'Teacher attendance saved: ' + statuses.map(s => count(s) + ' ' + s.toLowerCase()).join(', ') + '.')
  }

  function remove(row) {
    if (window.confirm(`Remove the saved attendance of ${row.name} for ${date}?`)) {
      run(() => request(path + '/' + row.entry._id, { method: 'DELETE' }), 'Attendance removed for ' + row.name + '.')
    }
  }

  return (
    <div className="ws-section attendance-page">
      <SectionHeader title="Teacher Attendance" subtitle="Mark everyone present, then change only the teachers who are not."
        actions={<button className="g-button secondary" disabled={saving || !date}
          onClick={() => { setNotice(''); setFailure(''); refresh() }}>Refresh</button>} />
      <section className="g-panel attendance-filters">
        <label>Date
          <input type="date" value={date} disabled={saving} onChange={e => {
            if (changes.length && !window.confirm('Attendance is not saved yet. Discard these changes?')) return
            setDraft({})
            setNotice('')
            setFailure('')
            setDate(e.target.value)
            refresh()
          }} />
        </label>
        <label>Find teacher
          <input type="search" placeholder="Name or subject" value={query} onChange={e => setQuery(e.target.value)} />
        </label>
      </section>
      {notice && <p className="msg-banner msg-success" role="status">{notice}</p>}
      {failure && <p className="msg-banner msg-error" role="alert">{failure}</p>}
      {error && <p role="alert">{error}</p>}
      {!date ? <p>Select a date.</p> : !data && !error && <p role="status">Loading teachers…</p>}
      {data && !rows.length && (
        <p className="g-panel attendance-hint">No teachers yet. <a href="#school-teachers">Add a teacher</a> first.</p>
      )}
      {rows.length > 0 && (
        <>
          <section className="attendance-summary" aria-label="Teacher totals">
            {['Marked', ...statuses].map(s => (
              <div key={s} className="g-panel">
                <span>{s}</span>
                <strong>{s === 'Marked' ? marked + '/' + rows.length : count(s)}</strong>
              </div>
            ))}
          </section>
          <section className="g-panel attendance-register">
            <div className="attendance-actions">
              <h2>Teachers ({rows.length})</h2>
              <button className="g-button secondary" disabled={saving} onClick={markAllPresent}>Mark all present</button>
            </div>
            {!visible.length && <p>No matching teachers.</p>}
            {visible.map(row => (
              <div key={row._id} className="attendance-row">
                <div>
                  <strong>{row.name}</strong>
                  <small>{row.subject}</small>
                </div>
                <span>{row.changed ? 'Not saved yet' : (row.entry ? 'Saved: ' : '') + label(row.entry?.status)}</span>
                <div role="group" aria-label={'Attendance for ' + row.name}>
                  {statuses.map(s => {
                    const value = s.toUpperCase()
                    return (
                      <button key={s} data-status={value} disabled={saving} aria-pressed={row.status === value}
                        onClick={() => edit(row._id, { status: value })}>{s}</button>
                    )
                  })}
                </div>
                {row.status && (
                  <div className="attendance-note">
                    <input aria-label={'Note for ' + row.name} placeholder="Note (optional)" maxLength={500}
                      value={row.notes} disabled={saving} onChange={e => edit(row._id, { notes: e.target.value })} />
                    {row.entry && !changes.length && (
                      <button disabled={saving} onClick={() => remove(row)} aria-label={'Remove attendance of ' + row.name}>Remove</button>
                    )}
                  </div>
                )}
              </div>
            ))}
            {changes.length > 0 && (
              <div className="attendance-save">
                <p>{changes.length} not saved{rows.length > marked && ` · ${rows.length - marked} not marked`}</p>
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
