import { useEffect, useState } from 'react'
import Icon from '../components/Icon'
import { SectionHeader, LoadingState, ErrorState, EmptyState } from '../components/WorkspaceUI'
import { getSchoolDashboard, getStudents, getPayments, getInvoices } from '../api/school.js'
import { outstandingInvoices } from './fee-status'
import { getSessions } from '../api/gym.js'
import { listVisits } from '../api/barber'
import './dashboard.css'

function buildRevenueSeries(payments, period) {
  const now = new Date()
  if (period === 'weekly') {
    const buckets = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6 + i)
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
      return {
        key,
        label: d.toLocaleDateString('en-US', { weekday: 'short' }),
        full: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        value: 0,
      }
    })
    const map = new Map(buckets.map(b => [b.key, b]))
    for (const p of payments) {
      const d = new Date(p.paidAt || p.createdAt)
      if (Number.isNaN(d.getTime())) continue
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
      const bucket = map.get(key)
      if (bucket) bucket.value += Number(p.amount) || 0
    }
    return buckets
  }

  const buckets = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1)
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
    return {
      key,
      label: d.toLocaleDateString('en-US', { month: 'short' }),
      full: d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
      value: 0,
    }
  })
  const map = new Map(buckets.map(b => [b.key, b]))
  for (const p of payments) {
    const d = new Date(p.paidAt || p.createdAt)
    if (Number.isNaN(d.getTime())) continue
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
    const bucket = map.get(key)
    if (bucket) bucket.value += Number(p.amount) || 0
  }
  return buckets
}

function StudentGrowth({ students, loading, error }) {
  const [selected, setSelected] = useState(5)

  const now = new Date()
  const months = Array.from({ length: 6 }, (_, i) => {
    const date = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1)
    return {
      label: date.toLocaleDateString('en-US', { month: 'short' }),
      full: date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
      count: 0,
    }
  })

  for (const student of students) {
    const raw = student.admissionDate || student.createdAt
    if (!raw) continue
    const date = new Date(raw)
    if (Number.isNaN(date.getTime())) continue
    const age = (now.getFullYear() - date.getFullYear()) * 12 + now.getMonth() - date.getMonth()
    if (age >= 0 && age < 6 && date <= now) months[5 - age].count++
  }

  const peak = Math.max(1, ...months.map(m => m.count))
  const hasAny = months.some(m => m.count > 0)

  return (
    <section className="school-panel school-growth">
      <div className="school-panel-heading">
        <div>
          <h2>Student Growth</h2>
          <p>New admissions over the last 6 months</p>
        </div>
      </div>

      {loading ? (
        <LoadingState compact message="Loading admissions…" />
      ) : error ? (
        <p className="g-empty" role="alert">{error}</p>
      ) : !hasAny ? (
        <p className="g-empty">No admissions recorded in the last 6 months.</p>
      ) : (
        <>
          <div className="revenue-readout" aria-live="polite">
            <strong>{months[selected].count.toLocaleString()}</strong>
            <span>{months[selected].full}</span>
          </div>
          <div className="growth-columns" role="group" aria-label="Monthly admissions">
            {months.map(({ label, full, count }, i) => (
              <button
                key={full}
                type="button"
                aria-label={`${full}: ${count} admissions`}
                aria-pressed={selected === i}
                onClick={() => setSelected(i)}
                onMouseEnter={() => setSelected(i)}
                onFocus={() => setSelected(i)}
              >
                <span style={{ height: `${Math.max(count > 0 ? 8 : 0, (count / peak) * 84)}%` }}>
                  <b>{count.toLocaleString()}</b>
                </span>
                <small>{label}</small>
              </button>
            ))}
          </div>
        </>
      )}
    </section>
  )
}

export default function SchoolDashboard({ access }) {
  const [activeBarberCount, setActiveBarberCount] = useState(null)
  const [period, setPeriod] = useState('monthly')
  const [selectedPoint, setSelectedPoint] = useState(5)
  const [expanded, setExpanded] = useState(false)
  const [summary, setSummary] = useState(null)
  const [pendingInvoices, setPendingInvoices] = useState(null)
  const [payments, setPayments] = useState([])
  const [students, setStudents] = useState([])
  const [sessionCount, setSessionCount] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)

  useEffect(() => {
    let active = true
    Promise.allSettled([getSchoolDashboard(), getPayments(), getStudents(), access.gym ? getSessions() : [], getInvoices(), access.barber ? listVisits() : []])
      .then(([dashRes, payRes, stuRes, sessRes, invoiceRes, visitRes]) => {
        if (!active) return
        setActiveBarberCount(visitRes.status === 'fulfilled'
          ? visitRes.value.filter(v => ['CONFIRMED', 'IN_PROGRESS'].includes(v.status)).length
          : null)
        setPendingInvoices(invoiceRes.status === 'fulfilled' ? outstandingInvoices(invoiceRes.value).length : null)
        if (dashRes.status === 'fulfilled') {
          setSummary(dashRes.value)
          setError('')
        } else {
          setError(dashRes.reason?.message || 'Unable to load workspace overview.')
        }
        if (payRes.status === 'fulfilled') {
          const list = Array.isArray(payRes.value) ? payRes.value : payRes.value?.data || []
          setPayments(list)
        }
        if (stuRes.status === 'fulfilled') {
          const list = Array.isArray(stuRes.value) ? stuRes.value : stuRes.value?.data || []
          setStudents(list)
        }
        if (sessRes.status === 'fulfilled') {
          const list = Array.isArray(sessRes.value) ? sessRes.value : sessRes.value?.data || []
          setSessionCount(list.length)
        } else {
          setSessionCount(null)
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [reload, access.gym, access.barber])

  const totalStudents = summary?.totalStudents ?? 0
  const monthlyCollection = summary?.fees?.monthlyCollection ?? 0
  const todayClasses = summary?.today?.classes ?? []


  const series = buildRevenueSeries(payments, period)
  const safeSelected = Math.min(selectedPoint, series.length - 1)
  const maxVal = Math.max(...series.map(p => p.value), 0)
  const hasRevenueData = maxVal > 0
  const ceiling = Math.max(1000, Math.ceil(maxVal / 1000) * 1000)
  const points = series.map((item, i) => ({
    x: (100 * i) / Math.max(1, series.length - 1),
    y: 100 - (item.value * 100) / ceiling,
    ...item,
  }))
  const line = points.map(({ x, y }) => `${x},${y}`).join(' ')

  return (
    <div className="ws-section">
      <SectionHeader
        title="Workspace Overview"
        subtitle="Key activity across students, teachers, fees, gym, and barber services."
        actions={
          <>
            <a className="g-button secondary" href="#school-fees">
              <Icon name="fees" size={16} />
              <span>Fee Management</span>
            </a>
            <a className="g-button" href="#school-admission">
              <Icon name="plus" size={16} />
              <span>Add Student</span>
            </a>
          </>
        }
      />

      {loading && !summary ? (
        <LoadingState message="Loading workspace metrics…" />
      ) : error && !summary ? (
        <ErrorState
          message={error}
          onRetry={() => { setError(''); setLoading(true); setReload(v => v + 1) }}
        />
      ) : (
        <div className="school-shell">
          <section className="ws-kpi-grid" aria-label="Key metrics">
            <article className="ws-kpi-card">
              <div className="ws-kpi-top">
                <span className="ws-kpi-label">Total Students</span>
                <Icon name="students" size={18} />
              </div>
              <strong className="ws-kpi-value">{totalStudents.toLocaleString()}</strong>
              <a className="ws-kpi-link" href="#students">View directory →</a>
            </article>
            <article className="ws-kpi-card">
              <div className="ws-kpi-top">
                <span className="ws-kpi-label">Monthly Collection</span>
                <Icon name="wallet" size={18} />
              </div>
              <strong className="ws-kpi-value">Rs. {monthlyCollection.toLocaleString()}</strong>
              <a className="ws-kpi-link" href="#school-fees">Manage fees →</a>
            </article>
            <article className="ws-kpi-card">
              <div className="ws-kpi-top">
                <span className="ws-kpi-label">Pending Invoices · All months</span>
                <Icon name="alerts" size={18} />
              </div>
              <strong className={`ws-kpi-value${pendingInvoices > 0 ? ' danger' : ''}`}>
                {pendingInvoices?.toLocaleString() ?? 'Unavailable'}
              </strong>
              <a className="ws-kpi-link" href="#school-fees">Record payment →</a>
            </article>
            <article className="ws-kpi-card">
              <div className="ws-kpi-top">
                <span className="ws-kpi-label">Today&apos;s Classes</span>
                <Icon name="calendar" size={18} />
              </div>
              <strong className="ws-kpi-value">{todayClasses.length.toLocaleString()}</strong>
              <a className="ws-kpi-link" href="#school-timetable">Open timetable →</a>
            </article>
          </section>

          <div className="facilities-strip" aria-label="Facilities overview">
            {access.gym && <a className="facility-link-card" href="#gym-sessions">
              <div>
                <span className="facility-link-icon"><Icon name="gym" size={18} /></span>
                <div>
                  <strong>Gym Management</strong>
                  <small>Training sessions and student schedules</small>
                </div>
              </div>
              <span className="facility-link-value">
                {sessionCount === null ? 'Open →' : `${sessionCount} session${sessionCount === 1 ? '' : 's'} →`}
              </span>
            </a>}
            {access.barber && <a className="facility-link-card" href="#barber-students">
              <div>
                <span className="facility-link-icon"><Icon name="scissors" size={18} /></span>
                <div>
                  <strong>Barber Management</strong>
                  <small>Student appointments and history</small>
                </div>
              </div>
              <span className="facility-link-value">
                {activeBarberCount !== null
                  ? `${activeBarberCount} active booking${activeBarberCount === 1 ? '' : 's'} →`
                  : 'Open →'}
              </span>
            </a>}
          </div>

          <div className="school-charts">
            <section className="school-panel school-revenue">
              <div className="school-panel-heading">
                <div>
                  <h2>Fee Revenue</h2>
                  <p>{period === 'monthly' ? 'Recorded payments · Last 6 months' : 'Recorded payments · Last 7 days'}</p>
                </div>
                <select
                  aria-label="Revenue period"
                  value={period}
                  onChange={e => {
                    const next = e.target.value
                    setPeriod(next)
                    setSelectedPoint(next === 'monthly' ? 5 : 6)
                  }}
                >
                  <option value="monthly">Monthly</option>
                  <option value="weekly">Weekly</option>
                </select>
              </div>

              {!hasRevenueData ? (
                <p className="g-empty">No fee payments recorded during this period.</p>
              ) : (
                <>
                  <div className="revenue-readout" aria-live="polite">
                    <strong>Rs. {series[safeSelected].value.toLocaleString()}</strong>
                    <span>{series[safeSelected].full}</span>
                  </div>
                  <div className="revenue-plot" role="group" aria-label="Revenue chart">
                    {[0, 1, 2, 3, 4].map(step => {
                      const val = (ceiling * step) / 4
                      const formatted = val >= 1000 ? `${Math.round(val / 1000)}K` : String(Math.round(val))
                      return (
                        <div key={step} className="revenue-grid" style={{ bottom: `${step * 25}%` }}>
                          <span>{formatted}</span>
                        </div>
                      )
                    })}
                    <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                      <defs>
                        <linearGradient id="revenue-fill" x1="0" y1="0" x2="0" y2="1">
                          <stop stopColor="var(--color-primary)" stopOpacity=".16" />
                          <stop offset="1" stopColor="var(--color-primary)" stopOpacity=".01" />
                        </linearGradient>
                      </defs>
                      <polygon points={`0,100 ${line} 100,100`} fill="url(#revenue-fill)" />
                      <polyline
                        points={line}
                        fill="none"
                        stroke="var(--color-primary)"
                        strokeWidth="2.5"
                        strokeLinejoin="round"
                        vectorEffect="non-scaling-stroke"
                      />
                    </svg>
                    {points.map((pt, i) => (
                      <button
                        key={pt.key}
                        type="button"
                        className="revenue-point"
                        style={{ left: `${pt.x}%`, '--point-y': `${pt.y}%` }}
                        aria-label={`${pt.full}: Rs. ${pt.value.toLocaleString()}`}
                        aria-pressed={safeSelected === i}
                        onClick={() => setSelectedPoint(i)}
                        onMouseEnter={() => setSelectedPoint(i)}
                        onFocus={() => setSelectedPoint(i)}
                      >
                        <span>{pt.label}</span>
                      </button>
                    ))}
                  </div>
                </>
              )}
            </section>

            <StudentGrowth students={students} loading={loading} error="" />
          </div>

          <section className="school-panel school-schedule" id="school-schedule">
            <div className="school-panel-heading">
              <div>
                <h2>Today&apos;s Schedule</h2>
                <p>{todayClasses.length} class{todayClasses.length === 1 ? '' : 'es'} scheduled</p>
              </div>
              {todayClasses.length > 4 ? (
                <button type="button" className="school-link" onClick={() => setExpanded(v => !v)}>
                  {expanded ? 'Show less' : 'View all'}
                </button>
              ) : (
                <a className="school-link" href="#school-timetable">Manage timetable →</a>
              )}
            </div>
            {todayClasses.length > 0 ? (
              <div className="school-lessons">
                {todayClasses.slice(0, expanded ? 12 : 4).map((lesson, idx) => (
                  <article className="school-lesson" key={lesson._id || idx}>
                    <span className="school-lesson-icon">
                      <Icon name="clock" size={18} />
                    </span>
                    <div>
                      <h3>{lesson.subject}</h3>
                      <p>
                        {lesson.startTime} – {lesson.endTime} · {lesson.teacherId?.name || 'Assigned staff'}
                      </p>
                    </div>
                    <span className="school-status confirmed">
                      {lesson.classLevel}-{lesson.section}
                    </span>
                  </article>
                ))}
              </div>
            ) : (
              <EmptyState
                icon="calendar"
                title="No classes scheduled today"
                description="Add class schedules under Teacher Management to see today's lineup here."
                action={<a className="g-button secondary" href="#school-timetable">Open Teacher Timetable</a>}
              />
            )}
          </section>
        </div>
      )}
    </div>
  )
}
