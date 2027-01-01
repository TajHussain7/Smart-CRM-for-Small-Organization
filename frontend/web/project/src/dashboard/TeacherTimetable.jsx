import { useEffect, useState } from 'react'
import { classLevels, studentGrades, studentClassLevel } from './student-fields'
import Icon from '../components/Icon'
import { SectionHeader, LoadingState, ErrorState, EmptyState, StatusText } from '../components/WorkspaceUI'
import {
  useTeachers,
  setTeachersFromAPI,
  setScheduleFromAPI,
  localDate,
  weekDates,
  minutes,
  lessonStatus,
  timeLabel,
} from './teachers-store'
import {
  getTeachers,
  getSchedule,
  getScheduleByClass,
  createScheduleEntry,
  updateScheduleEntry,
  deleteScheduleEntry,
} from '../api/school.js'
import AddTeacher from './AddTeacher'
import './timetable.css'

const DAY_NAMES = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY']
const dayOf = date => DAY_NAMES[new Date(`${date}T12:00:00`).getDay()]
const dayLabel = day => day[0] + day.slice(1).toLowerCase()
const gradeOf = item => studentGrades.find(grade => classLevels[grade] === item.classLevel) || item.grade

export default function TeacherTimetable({ teacherId }) {
  const { teachers, lessons } = useTeachers()
  const [selected, setSelected] = useState(teacherId || '')
  const [date, setDate] = useState(localDate())
  const [now, setNow] = useState(() => new Date())
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [reload, setReload] = useState(0)
  const [classFilter, setClassFilter] = useState('')
  const [sectionFilter, setSectionFilter] = useState('A')
  const [editingId, setEditingId] = useState('')
  const [deleteError, setDeleteError] = useState('')

  useEffect(() => {
    let mounted = true
    Promise.all([getTeachers(), classFilter ? getScheduleByClass(classFilter, sectionFilter) : getSchedule()])
      .then(([teachersRes, scheduleRes]) => {
        if (!mounted) return
        const tList = Array.isArray(teachersRes) ? teachersRes : teachersRes.data || []
        const sList = Array.isArray(scheduleRes) ? scheduleRes : scheduleRes.data || []
        setTeachersFromAPI(tList)
        setScheduleFromAPI(sList)
        setLoadError('')

        if (tList.length > 0) {
          setSelected(curr =>
            tList.some(t => t._id === curr)
              ? curr
              : tList.some(t => t._id === teacherId)
                ? teacherId
                : tList[0]._id
          )
        }
      })
      .catch(err => {
        if (mounted) setLoadError(err.message || 'Unable to load timetable.')
      })
      .finally(() => {
        if (mounted) setLoading(false)
      })

    const timer = setInterval(() => setNow(new Date()), 60000)
    return () => {
      mounted = false
      clearInterval(timer)
    }
  }, [teacherId, reload, classFilter, sectionFilter])

  const teacher = teachers.find(item => item.id === selected || item._id === selected)
  const currentDayOfWeek = dayOf(date)

  const daily = lessons
    .filter(item => {
      const matchTeacher = Boolean(teacher) && item.teacherId === teacher._id
      const matchDay = item.dayOfWeek ? item.dayOfWeek === currentDayOfWeek : item.date === date
      return matchTeacher && matchDay
    })
    .sort((a, b) => a.start.localeCompare(b.start))

  // Choosing another teacher or day leaves edit mode, because the class is no longer listed.
  const editing = daily.find(item => item.id === editingId)

  const completed = daily.filter(item => lessonStatus(item, now, date) === 'Completed').length
  const next = daily.find(item => lessonStatus(item, now, date) === 'Upcoming')

  async function save(event) {
    event.preventDefault()
    if (saving) return
    setSaving(true)
    setError('')
    setDeleteError('')
    setNotice('')
    const form = event.currentTarget
    const values = Object.fromEntries(new FormData(event.currentTarget))
    const teacherDocId = teacher?._id || teacher?.id || selected
    const dayOfWeek = values.day || currentDayOfWeek

    try {
      const entry = {
        teacherId: teacherDocId,
        subject: values.title.trim(),
        classLevel: studentClassLevel(values.grade),
        section: values.section,
        dayOfWeek,
        startTime: values.start,
        endTime: values.end,
      }
      if (editing) await updateScheduleEntry(editing.id, entry)
      else await createScheduleEntry(entry)

      setNotice(editing ? 'Class updated.' : 'Weekly class schedule saved successfully.')
      form.reset()
      setEditingId('')
      setDate(weekDates(date).find(day => dayOf(day) === dayOfWeek))
      setClassFilter('')
      setLoading(true)
      setLoadError('')
      setReload(value => value + 1)
    } catch (err) {
      setError(err.message || 'Failed to save class to schedule.')
    } finally {
      setSaving(false)
    }
  }

  async function remove(item) {
    if (saving || !window.confirm(`Delete ${item.title} (Grade ${gradeOf(item)}, Section ${item.section}) from every ${dayLabel(currentDayOfWeek)}?`)) return
    setSaving(true)
    setError('')
    setDeleteError('')
    setNotice('')
    try {
      await deleteScheduleEntry(item.id)
      setScheduleFromAPI(lessons.filter(lesson => lesson.id !== item.id))
      setNotice('Class deleted.')
    } catch (err) {
      setDeleteError(err.message || 'Failed to delete class.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="ws-section">
      <SectionHeader
        title="Teacher Timetable"
        subtitle="Inspect weekly teaching schedules and assign class periods."
        tabs={[
          { id: '#school-teachers', href: '#school-teachers', label: 'Teachers', icon: 'teachers' },
          { id: '#school-timetable', href: '#school-timetable', label: 'Timetable', icon: 'calendar' },
        ]}
        currentTab="#school-timetable"
        actions={
          <>
            <a className="g-button secondary" href="#school-teachers">
              <Icon name="back" size={16} />
              <span>All Teachers</span>
            </a>
            <AddTeacher
              variant="primary"
              onCreated={t => {
                setSelected(t._id)
                setLoading(true)
                setLoadError('')
                setReload(value => value + 1)
              }}
            />
          </>
        }
      />

      <section className="g-panel" style={{ marginBottom: 0 }}>
        <div className="tt-toolbar" style={{ marginBottom: 0 }}>
          <label>
            Teacher
            <select
              aria-label="Select teacher"
              value={selected}
              onChange={event => {
                setSelected(event.target.value)
                setNotice('')
                setError('')
              }}
            >
              <option value="" disabled>Select teacher</option>
              {teachers.map(item => (
                <option key={item.id} value={item.id}>
                  {item.name} · {item.subject}
                </option>
              ))}
            </select>
          </label>
          <label>
            Date
            <input
              aria-label="Timetable date"
              type="date"
              required
              value={date}
              onChange={event => {
                if (event.target.value) setDate(event.target.value)
                setError('')
                setNotice('')
              }}
            />
          </label>
          <label>
            Class
            <select
              value={classFilter}
              onChange={event => {
                setClassFilter(event.target.value)
                setLoading(true)
                setLoadError('')
              }}
            >
              <option value="">All classes</option>
              {studentGrades.map(grade => (
                <option key={grade} value={classLevels[grade]}>{grade}</option>
              ))}
            </select>
          </label>
          {classFilter && (
            <label style={{ flex: '0 0 110px', minWidth: 100 }}>
              Section
              <select
                value={sectionFilter}
                onChange={event => {
                  setSectionFilter(event.target.value)
                  setLoading(true)
                  setLoadError('')
                }}
              >
                <option>A</option>
                <option>B</option>
              </select>
            </label>
          )}
          {teacher && (
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <AddTeacher
                teacher={teacher}
                label="Edit"
                onCreated={() => {
                  setLoading(true)
                  setLoadError('')
                  setReload(value => value + 1)
                }}
              />
            </div>
          )}
        </div>
      </section>

      {loading ? (
        <LoadingState message="Loading teachers and timetable…" />
      ) : loadError ? (
        <ErrorState
          message={loadError}
          onRetry={() => { setLoading(true); setLoadError(''); setReload(value => value + 1) }}
        />
      ) : !teachers.length ? (
        <EmptyState
          icon="teachers"
          title="No teachers added yet"
          description="Add a teacher to start scheduling classes."
          action={
            <AddTeacher
              variant="primary"
              onCreated={t => {
                setSelected(t._id)
                setLoading(true)
                setLoadError('')
                setReload(value => value + 1)
              }}
            />
          }
        />
      ) : (
        <div className="tt-layout">
          <section className="g-panel">
            <div className="g-panel-head">
              <div>
                <h2>{teacher ? teacher.name : 'Select a teacher'}</h2>
                <p className="g-caption">
                  {teacher ? `${teacher.subject} · ${teacher.email}` : 'Choose a teacher above to inspect classes'}
                </p>
              </div>
              <span className="g-muted" style={{ fontSize: 13 }}>
                {new Date(`${date}T12:00:00`).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
              </span>
            </div>

            <div className="tt-week">
              {weekDates(date).map(day => (
                <button
                  type="button"
                  key={day}
                  className={day === date ? 'selected' : ''}
                  aria-pressed={day === date}
                  onClick={() => {
                    setDate(day)
                    setNotice('')
                    setError('')
                  }}
                >
                  <span>{new Date(`${day}T12:00:00`).toLocaleDateString('en-US', { weekday: 'short' })}</span>
                  <strong>{Number(day.slice(-2))}</strong>
                </button>
              ))}
            </div>

            {deleteError && <p role="alert" className="msg-banner msg-error">{deleteError}</p>}
            <div className="tt-timeline">
              {daily.map(item => {
                const status = lessonStatus(item, now, date)
                return (
                  <article className={`tt-lesson ${status.toLowerCase()}`} key={item.id}>
                    <div className="tt-line">
                      <span>{timeLabel(item.start)} – {timeLabel(item.end)}</span>
                      <StatusText status={status} />
                    </div>
                    <h3>{item.title}</h3>
                    <div className="tt-meta">
                      <span>Grade {gradeOf(item)}</span>
                      <span>Section {item.section}</span>
                    </div>
                    <div className="tt-actions">
                      <button
                        type="button"
                        className="ws-text-btn"
                        aria-label={`Edit ${item.title}`}
                        disabled={saving}
                        onClick={() => { setEditingId(item.id); setError(''); setNotice('') }}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="ws-text-btn danger"
                        aria-label={`Delete ${item.title}`}
                        disabled={saving}
                        onClick={() => remove(item)}
                      >
                        Delete
                      </button>
                    </div>
                  </article>
                )
              })}
              {!daily.length && (
                <p className="g-empty">No classes scheduled for this teacher on this day.</p>
              )}
            </div>

            <div className="tt-load">
              <h2>{date === localDate() ? 'Today’s' : 'Daily'} Load</h2>
              <p>
                {daily.length} class{daily.length === 1 ? '' : 'es'} scheduled ·{' '}
                {Number((daily.reduce((sum, item) => sum + minutes(item.end) - minutes(item.start), 0) / 60).toFixed(2))} hours total
              </p>
              <div>
                <section>
                  <small>COMPLETED</small>
                  <strong>{completed} / {daily.length}</strong>
                </section>
                <section>
                  <small>NEXT CLASS</small>
                  <strong>
                    {next
                      ? `${gradeOf(next)} / ${next.section}`
                      : '—'}
                  </strong>
                </section>
              </div>
            </div>
          </section>

          <aside>
            <section className="g-panel">
              <h2>{editing ? 'Edit Class' : 'Schedule a Class'}</h2>
              <form key={editing?.id || 'new'} className="student-form tt-form" onSubmit={save}>
                <p className="g-caption">{teacher?.name || 'Select a teacher'} · {currentDayOfWeek}</p>
                <label>
                  <span>Class Title / Subject<span className="required-mark" aria-hidden="true">*</span></span>
                  <input name="title" type="text" required maxLength={100} defaultValue={editing?.title} autoFocus={Boolean(editing)} />
                </label>
                {editing && (
                  <label>
                    <span>Day<span className="required-mark" aria-hidden="true">*</span></span>
                    <select name="day" required defaultValue={currentDayOfWeek}>
                      {weekDates(date).map(dayOf).map(day => (
                        <option key={day} value={day}>{dayLabel(day)}</option>
                      ))}
                    </select>
                  </label>
                )}
                <label>
                  <span>Start Time<span className="required-mark" aria-hidden="true">*</span></span>
                  <input name="start" type="time" required defaultValue={editing?.start} />
                </label>
                <label>
                  <span>End Time<span className="required-mark" aria-hidden="true">*</span></span>
                  <input name="end" type="time" required defaultValue={editing?.end} />
                </label>
                <label>
                  <span>Grade<span className="required-mark" aria-hidden="true">*</span></span>
                  <select name="grade" required defaultValue={editing ? gradeOf(editing) : ''}>
                    <option value="" disabled>Select class</option>
                    {studentGrades.map(grade => (
                      <option key={grade}>{grade}</option>
                    ))}
                  </select>
                </label>
                <label>
                  <span>Section<span className="required-mark" aria-hidden="true">*</span></span>
                  <select name="section" required defaultValue={editing?.section || 'A'}>
                    <option>A</option>
                    <option>B</option>
                  </select>
                </label>
                <p className="g-caption">
                  Repeats every {editing ? 'week' : currentDayOfWeek.toLowerCase()} in local school time.
                </p>
                {error && <p role="alert" className="msg-banner msg-error">{error}</p>}
                <button className="g-button" disabled={!teacher || saving || loading}>
                  {saving ? 'Saving…' : editing ? 'Save Changes' : 'Schedule Class'}
                </button>
                {editing && (
                  <button
                    type="button"
                    className="g-button secondary"
                    disabled={saving}
                    onClick={() => { setEditingId(''); setError('') }}
                  >
                    Cancel
                  </button>
                )}
              </form>
              {notice && <p role="status" className="msg-banner msg-success">{notice}</p>}
            </section>
          </aside>
        </div>
      )}
    </div>
  )
}
