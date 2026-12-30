import { useEffect, useState } from 'react'
import Icon from '../components/Icon'
import { SectionHeader, LoadingState, ErrorState, EmptyState, StatusText } from '../components/WorkspaceUI'
import { useStudents, setStudents } from './students-store'
import { getStudents, getInvoices } from '../api/school.js'
import { withInvoiceStatus } from './fee-status'
import { studentGrades as grades } from './student-fields'
import './dashboard.css'
import './students.css'

export default function Students() {
  const roster = useStudents()
  const [invoices, setInvoices] = useState([])
  const students = withInvoiceStatus(roster, invoices)
  const [query, setQuery] = useState('')
  const [grade, setGrade] = useState('All')
  const [status, setStatus] = useState('All')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [reload, setReload] = useState(0)

  useEffect(() => {
    let mounted = true
    Promise.all([getStudents(), getInvoices()])
      .then(([res, rows]) => {
        if (!mounted) return
        setInvoices(rows)
        const list = Array.isArray(res) ? res : res.data || []
        setStudents(list)
        setError('')
      })
      .catch(err => {
        if (mounted) setError(err.message || 'Unable to load students.')
      })
      .finally(() => {
        if (mounted) setLoading(false)
      })
    return () => { mounted = false }
  }, [reload])

  const trimmed = query.trim().toLowerCase()
  const filtered = students.filter(student => {
    const matchesQuery =
      !trimmed ||
      student.name.toLowerCase().includes(trimmed) ||
      String(student.id || '').toLowerCase().includes(trimmed)
    const matchesGrade = grade === 'All' || student.grade === grade
    const matchesStatus = status === 'All' || student.status === status
    return matchesQuery && matchesGrade && matchesStatus
  })

  const paidCount = students.filter(s => s.status === 'Paid').length
  const pendingCount = students.length - paidCount
  const feePaidPercentage = students.length ? Math.round((paidCount / students.length) * 100) : 0
  const hasActiveFilter = Boolean(trimmed) || grade !== 'All' || status !== 'All'

  function clearFilters() {
    setQuery('')
    setGrade('All')
    setStatus('All')
  }

  return (
    <div className="ws-section">
      <SectionHeader
        title="Student Management"
        subtitle="Browse student records, track fee status, and admit new students."
        tabs={[
          { id: '#students', href: '#students', label: 'Directory', icon: 'students' },
          { id: '#school-admission', href: '#school-admission', label: 'Add Student', icon: 'addPerson' },
          { id: '#school-attendance', href: '#school-attendance', label: 'Attendance', icon: 'checkCircle' },
        ]}
        currentTab="#students"
        actions={
          <a className="g-button" href="#school-admission">
            <Icon name="plus" size={16} />
            <span>Add Student</span>
          </a>
        }
      />

      <section className="ws-kpi-grid cols-3" aria-label="Student summary">
        <article className="ws-kpi-card">
          <div className="ws-kpi-top">
            <span className="ws-kpi-label">Total Enrollment</span>
            <Icon name="students" size={18} />
          </div>
          <strong className="ws-kpi-value">{students.length.toLocaleString()}</strong>
        </article>
        <article className="ws-kpi-card">
          <div className="ws-kpi-top">
            <span className="ws-kpi-label">Fees Paid</span>
            <Icon name="checkCircle" size={18} />
          </div>
          <strong className="ws-kpi-value">{feePaidPercentage}%</strong>
        </article>
        <article className="ws-kpi-card">
          <div className="ws-kpi-top">
            <span className="ws-kpi-label">Pending Fees</span>
            <Icon name="alertCircle" size={18} />
          </div>
          <strong className={`ws-kpi-value${pendingCount > 0 ? ' danger' : ''}`}>{pendingCount}</strong>
        </article>
      </section>

      <section className="g-panel" aria-label="Student directory">
        <div className="ws-toolbar">
          <div className="ws-search-field">
            <Icon name="search" size={17} />
            <input
              type="search"
              aria-label="Search students by name or ID"
              placeholder="Search students by name or ID…"
              value={query}
              onChange={event => setQuery(event.target.value)}
            />
          </div>
          <select
            aria-label="Filter by grade"
            value={grade}
            onChange={event => setGrade(event.target.value)}
          >
            <option value="All">All classes</option>
            {grades.map(value => (
              <option key={value} value={value}>{value}</option>
            ))}
          </select>
          <select
            aria-label="Filter by fee status"
            value={status}
            onChange={event => setStatus(event.target.value)}
          >
            <option value="All">All statuses</option>
            <option value="Paid">Paid</option>
            <option value="Partial">Partial</option>
            <option value="Pending">Pending</option>
            <option value="Overdue">Overdue</option>
          </select>
        </div>

        <div className="ws-toolbar-meta" role="status">
          <span>{filtered.length} student{filtered.length === 1 ? '' : 's'}</span>
          {hasActiveFilter && (
            <button type="button" className="ws-text-btn" onClick={clearFilters}>
              Clear filters
            </button>
          )}
        </div>

        {loading ? (
          <LoadingState compact message="Loading students…" />
        ) : error ? (
          <ErrorState
            message={error}
            onRetry={() => { setError(''); setLoading(true); setReload(value => value + 1) }}
          />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon="students"
            title="No students found"
            description={
              students.length === 0
                ? 'Add your first student to start managing enrollment and fees.'
                : 'Try adjusting your search query or class selection.'
            }
            action={
              students.length === 0 ? (
                <a className="g-button" href="#school-admission">
                  <Icon name="plus" size={16} />
                  <span>Add Student</span>
                </a>
              ) : (
                <button type="button" className="g-button secondary" onClick={clearFilters}>
                  Clear filters
                </button>
              )
            }
          />
        ) : (
          <div className="g-table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Student ID</th>
                  <th>Grade</th>
                  <th>Section</th>
                  <th>Fee Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(student => {
                  const targetId = encodeURIComponent(student._id || student.id)
                  return (
                    <tr key={student._id || student.id}>
                      <td>
                        <a
                          className="g-person"
                          href={`#student/${targetId}`}
                          aria-label={`View profile for ${student.name}, ${student.id}`}
                        >
                          <span className="student-avatar">
                            <Icon name="profile" size={17} />
                          </span>
                          <strong>{student.name}</strong>
                        </a>
                      </td>
                      <td>{student.id}</td>
                      <td>{student.grade}</td>
                      <td>{student.section || 'A'}</td>
                      <td><StatusText status={student.status} /> <small>{student.feePeriod}</small></td>
                      <td>
                        <a className="ws-text-btn" href={`#student/${targetId}`}>
                          View profile →
                        </a>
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
