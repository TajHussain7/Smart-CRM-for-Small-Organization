import { useEffect, useState, useCallback, useRef } from 'react'
import Icon from '../components/Icon'
import { SectionHeader, LoadingState, ErrorState, EmptyState, StatusText } from '../components/WorkspaceUI'
import { searchStudents, getSchoolDashboard } from '../api/school.js'
import { studentGrades as grades } from './student-fields'
import './dashboard.css'
import './students.css'

const PAGE_SIZE = 25

export default function Students() {
  const [students, setStudents] = useState([])
  const [query, setQuery] = useState('')
  const [debouncedQuery, setDebouncedQuery] = useState('')
  const [grade, setGrade] = useState('All')
  const [status, setStatus] = useState('All')
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [summary, setSummary] = useState({ totalStudents: 0, paidCount: null, pendingCount: null })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [reloadKey, setReloadKey] = useState(0)
  const reqIdRef = useRef(0)

  const loadPage = useCallback(() => {
    setLoading(true)
    setError('')
    setReloadKey(k => k + 1)
  }, [])

  useEffect(() => {
    const reqId = ++reqIdRef.current
    const timer = setTimeout(() => {
      const trimmed = query.trim()
      setDebouncedQuery(trimmed)
      searchStudents({
        search: trimmed || undefined,
        grade: grade !== 'All' ? grade : undefined,
        feeStatus: status !== 'All' ? status : undefined,
        page,
        limit: PAGE_SIZE,
      })
        .then(res => {
          if (reqId !== reqIdRef.current) return
          const items = Array.isArray(res?.items) ? res.items : []
          setStudents(items)
          setTotal(Number(res?.total ?? items.length))
          setTotalPages(Math.max(1, Number(res?.totalPages ?? 1)))
          setError('')
        })
        .catch(err => {
          if (reqId !== reqIdRef.current) return
          setError(err.message || 'Unable to load students.')
        })
        .finally(() => {
          if (reqId === reqIdRef.current) setLoading(false)
        })
    }, query ? 280 : 0)
    return () => clearTimeout(timer)
  }, [grade, page, query, reloadKey, status])

  useEffect(() => {
    let active = true
    getSchoolDashboard()
      .then(dash => {
        if (!active || !dash) return
        setSummary({
          totalStudents: Number(dash.totalStudents ?? 0),
          paidCount: dash.fees?.paidStudents ?? null,
          pendingCount: dash.fees?.pendingInvoices ?? null,
        })
      })
      .catch(() => undefined)
    return () => { active = false }
  }, [])

  const hasActiveFilter = Boolean(debouncedQuery) || grade !== 'All' || status !== 'All'

  function clearFilters() {
    setQuery('')
    setDebouncedQuery('')
    setGrade('All')
    setStatus('All')
    setPage(1)
  }

  return (
    <div className="ws-section">
      <SectionHeader
        title="Student Management"
        subtitle="Browse student records with fast server-side search and pagination."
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
          <strong className="ws-kpi-value">
            {(summary.totalStudents || total).toLocaleString()}
          </strong>
        </article>
        <article className="ws-kpi-card">
          <div className="ws-kpi-top">
            <span className="ws-kpi-label">Matching Results</span>
            <Icon name="search" size={18} />
          </div>
          <strong className="ws-kpi-value">{total.toLocaleString()}</strong>
        </article>
        <article className="ws-kpi-card">
          <div className="ws-kpi-top">
            <span className="ws-kpi-label">Pending Invoices</span>
            <Icon name="alertCircle" size={18} />
          </div>
          <strong className={`ws-kpi-value${(summary.pendingCount || 0) > 0 ? ' danger' : ''}`}>
            {summary.pendingCount === null ? '—' : summary.pendingCount.toLocaleString()}
          </strong>
        </article>
      </section>

      <section className="g-panel" aria-label="Student directory">
        <div className="ws-toolbar">
          <div className="ws-search-field">
            <Icon name="search" size={17} />
            <input
              type="search"
              aria-label="Search students by name, ID, or phone"
              placeholder="Search students by name, student ID, guardian name, or phone…"
              value={query}
              onChange={event => {
                setQuery(event.target.value)
                setPage(1)
              }}
            />
          </div>
          <select
            aria-label="Filter by grade"
            value={grade}
            onChange={event => { setGrade(event.target.value); setPage(1) }}
          >
            <option value="All">All classes</option>
            {grades.map(value => (
              <option key={value} value={value}>{value}</option>
            ))}
          </select>
          <select
            aria-label="Filter by fee status"
            value={status}
            onChange={event => { setStatus(event.target.value); setPage(1) }}
          >
            <option value="All">All statuses</option>
            <option value="Paid">Paid</option>
            <option value="Partial">Partial</option>
            <option value="Pending">Pending</option>
            <option value="Overdue">Overdue</option>
          </select>
        </div>

        <div className="ws-toolbar-meta" role="status">
          <span>
            {loading
              ? 'Loading students…'
              : `Showing ${students.length} of ${total.toLocaleString()} student${total === 1 ? '' : 's'} (Page ${page} of ${totalPages})`}
          </span>
          {hasActiveFilter && (
            <button type="button" className="ws-text-btn" onClick={clearFilters}>
              Clear filters
            </button>
          )}
        </div>

        {loading ? (
          <LoadingState compact message="Loading students…" />
        ) : error ? (
          <ErrorState message={error} onRetry={loadPage} />
        ) : students.length === 0 ? (
          <EmptyState
            icon="students"
            title="No students found"
            description={
              !hasActiveFilter
                ? 'Add your first student to start managing enrollment and fees.'
                : 'Try adjusting your search query, class, or fee status filter.'
            }
            action={
              !hasActiveFilter ? (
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
          <>
            <div className="g-table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Student ID</th>
                    <th>Grade</th>
                    <th>Section</th>
                    <th>Gym</th>
                    <th>Fee Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {students.map(student => {
                    const targetId = encodeURIComponent(student._id || student.studentId)
                    return (
                      <tr key={student._id || student.studentId}>
                        <td data-label="Student">
                          <a
                            className="g-person"
                            href={`#student/${targetId}`}
                            aria-label={`View profile for ${student.name}, ${student.studentId}`}
                          >
                            <span className="student-avatar">
                              <Icon name="profile" size={17} />
                            </span>
                            <div>
                              <strong>{student.name}</strong>
                              {student.guardianPhone && (
                                <small style={{ display: 'block', color: '#68758b' }}>{student.guardianPhone}</small>
                              )}
                            </div>
                          </a>
                        </td>
                        <td data-label="Student ID">{student.studentId}</td>
                        <td data-label="Grade">{student.grade}</td>
                        <td data-label="Section">{student.section || 'A'}</td>
                        <td data-label="Gym">
                          {student.isGymMember ? (
                            <StatusText status={student.gymMembership?.plan || 'Member'} tone="good" />
                          ) : (
                            <span className="g-muted" style={{ fontSize: 12 }}>—</span>
                          )}
                        </td>
                        <td data-label="Fee Status"><StatusText status={student.feeStatus || 'Pending'} /></td>
                        <td data-label="Actions">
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

            {totalPages > 1 && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                  marginTop: 16,
                  paddingTop: 14,
                  borderTop: '1px solid var(--g-border, #d7dfec)',
                  flexWrap: 'wrap',
                }}
              >
                <span className="g-caption">
                  Page {page} of {totalPages}
                </span>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    className="g-button secondary"
                    disabled={page <= 1 || loading}
                    onClick={() => setPage(p => Math.max(1, p - 1))}
                  >
                    ← Previous
                  </button>
                  <button
                    type="button"
                    className="g-button secondary"
                    disabled={page >= totalPages || loading}
                    onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                  >
                    Next →
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  )
}
