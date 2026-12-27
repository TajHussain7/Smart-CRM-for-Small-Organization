import { useEffect, useState } from 'react'
import AddTeacher from './AddTeacher'
import Icon from '../components/Icon'
import { SectionHeader, LoadingState, ErrorState, EmptyState } from '../components/WorkspaceUI'
import { getTeachers, getSchedule, deleteTeacher } from '../api/school.js'
import { useTeachers, setTeachersFromAPI, setScheduleFromAPI } from './teachers-store'

export default function Teachers() {
  const { teachers, lessons } = useTeachers()
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [deletingId, setDeletingId] = useState('')
  const [reload, setReload] = useState(0)

  useEffect(() => {
    let mounted = true
    Promise.all([getTeachers(), getSchedule()])
      .then(([teachersRes, scheduleRes]) => {
        if (!mounted) return
        const tList = Array.isArray(teachersRes) ? teachersRes : teachersRes?.data || []
        const sList = Array.isArray(scheduleRes) ? scheduleRes : scheduleRes?.data || []
        setTeachersFromAPI(tList)
        setScheduleFromAPI(sList)
        setError('')
      })
      .catch(err => {
        if (mounted) setError(err.message || 'Unable to load teachers.')
      })
      .finally(() => {
        if (mounted) setLoading(false)
      })
    return () => { mounted = false }
  }, [reload])

  const trimmed = query.trim().toLowerCase()
  const filtered = teachers.filter(t =>
    !trimmed ||
    `${t.name} ${t.subject} ${t.email} ${t.phone || ''}`.toLowerCase().includes(trimmed)
  )

  const subjectsCount = new Set(teachers.map(t => (t.subject || '').trim().toLowerCase()).filter(Boolean)).size

  async function handleDelete(teacher) {
    if (!window.confirm(`Delete ${teacher.name}? Existing schedule entries will remain unassigned.`)) return
    setDeletingId(teacher._id)
    setError('')
    setNotice('')
    try {
      await deleteTeacher(teacher._id)
      setNotice(`${teacher.name} was removed.`)
      setLoading(true)
      setReload(v => v + 1)
    } catch (err) {
      setError(err.message || 'Unable to delete teacher.')
    } finally {
      setDeletingId('')
    }
  }

  return (
    <div className="ws-section">
      <SectionHeader
        title="Teacher Management"
        subtitle="Manage teaching staff, subjects, and weekly class schedules."
        tabs={[
          { id: '#school-teachers', href: '#school-teachers', label: 'Teachers', icon: 'teachers' },
          { id: '#school-timetable', href: '#school-timetable', label: 'Timetable', icon: 'calendar' },
        ]}
        currentTab="#school-teachers"
        actions={
          <>
            <a className="g-button secondary" href="#school-timetable">
              <Icon name="calendar" size={16} />
              <span>View Timetable</span>
            </a>
            <AddTeacher
              variant="primary"
              navigateOnCreate={false}
              onCreated={() => {
                setNotice('Teacher added successfully.')
                setLoading(true)
                setReload(v => v + 1)
              }}
            />
          </>
        }
      />

      {notice && <p role="status" className="msg-banner msg-success">{notice}</p>}

      <section className="ws-kpi-grid cols-3" aria-label="Teacher summary">
        <article className="ws-kpi-card">
          <div className="ws-kpi-top">
            <span className="ws-kpi-label">Total Teachers</span>
            <Icon name="teachers" size={18} />
          </div>
          <strong className="ws-kpi-value">{teachers.length}</strong>
        </article>
        <article className="ws-kpi-card">
          <div className="ws-kpi-top">
            <span className="ws-kpi-label">Subjects Covered</span>
            <Icon name="book" size={18} />
          </div>
          <strong className="ws-kpi-value">{subjectsCount}</strong>
        </article>
        <article className="ws-kpi-card">
          <div className="ws-kpi-top">
            <span className="ws-kpi-label">Weekly Classes</span>
            <Icon name="calendar" size={18} />
          </div>
          <strong className="ws-kpi-value">{lessons.length}</strong>
        </article>
      </section>

      <section className="g-panel" aria-label="Teacher directory">
        <div className="ws-toolbar">
          <div className="ws-search-field">
            <Icon name="search" size={17} />
            <input
              type="search"
              aria-label="Search teachers"
              placeholder="Search by name, subject, email, or phone…"
              value={query}
              onChange={e => setQuery(e.target.value)}
            />
          </div>
        </div>

        <div className="ws-toolbar-meta" role="status">
          <span>{filtered.length} teacher{filtered.length === 1 ? '' : 's'}</span>
          {trimmed && (
            <button type="button" className="ws-text-btn" onClick={() => setQuery('')}>
              Clear search
            </button>
          )}
        </div>

        {loading ? (
          <LoadingState compact message="Loading teachers…" />
        ) : error ? (
          <ErrorState
            message={error}
            onRetry={() => { setError(''); setLoading(true); setReload(v => v + 1) }}
          />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon="teachers"
            title="No teachers found"
            description={
              teachers.length === 0
                ? 'Add your first teacher to build weekly timetables.'
                : 'No teachers match your search query.'
            }
            action={
              teachers.length === 0 ? (
                <AddTeacher
                  variant="primary"
                  navigateOnCreate={false}
                  onCreated={() => {
                    setNotice('Teacher added successfully.')
                    setLoading(true)
                    setReload(v => v + 1)
                  }}
                />
              ) : (
                <button type="button" className="g-button secondary" onClick={() => setQuery('')}>
                  Clear search
                </button>
              )
            }
          />
        ) : (
          <div className="g-table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Teacher</th>
                  <th>Subject</th>
                  <th>Email</th>
                  <th>Phone</th>
                  <th>Classes / Week</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(teacher => {
                  const classCount = lessons.filter(l => l.teacherId === teacher._id).length
                  const initials = (teacher.name || 'T')
                    .split(/\s+/)
                    .slice(0, 2)
                    .map(p => p[0])
                    .join('')
                    .toUpperCase()
                  return (
                    <tr key={teacher._id || teacher.id}>
                      <td>
                        <div className="g-person">
                          <span className="g-avatar">{initials}</span>
                          <strong>{teacher.name}</strong>
                        </div>
                      </td>
                      <td>{teacher.subject}</td>
                      <td>{teacher.email}</td>
                      <td>{teacher.phone || '—'}</td>
                      <td>{classCount}</td>
                      <td>
                        <div className="ws-row-actions">
                          <a className="ws-text-btn" href={`#school-timetable/${teacher._id || teacher.id}`}>
                            <Icon name="calendar" size={14} />
                            <span>Timetable</span>
                          </a>
                          <AddTeacher
                            teacher={teacher}
                            label="Edit"
                            className="ws-text-btn"
                            onCreated={() => {
                              setNotice('Teacher updated successfully.')
                              setLoading(true)
                              setReload(v => v + 1)
                            }}
                          />
                          <button
                            type="button"
                            className="ws-text-btn danger"
                            disabled={deletingId === teacher._id}
                            onClick={() => handleDelete(teacher)}
                          >
                            <Icon name="trash" size={14} />
                            <span>{deletingId === teacher._id ? 'Deleting…' : 'Delete'}</span>
                          </button>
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
