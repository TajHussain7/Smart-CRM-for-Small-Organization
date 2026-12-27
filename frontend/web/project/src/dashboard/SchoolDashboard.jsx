import { useEffect, useRef, useState } from 'react'
import icons from './icons.json'
import { getSchoolDashboard, getStudents } from '../api/school.js'
import './dashboard.css'

function Icon({ name, size = 22 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={icons[name] || icons.dashboard} />
    </svg>
  )
}

function DetailDialog({ title, close, open }) {
  const ref = useRef(null)
  useEffect(() => {
    const dialog = ref.current
    dialog.showModal()
    return () => dialog.close()
  }, [])

  const menu = title === 'Menu' || title === 'Quick add'
  const options = title === 'Menu' ? ['Students', 'Fee Mgt', 'Reports', 'Timetable', 'Profile'] : ['Students', 'Fee Mgt', 'Timetable']

  return (
    <dialog
      ref={ref}
      aria-label={title}
      className="school-dialog"
      onCancel={close}
      onClick={e => { if (e.target === e.currentTarget) close() }}
    >
      <div className="school-panel-heading">
        <h2>{title}</h2>
        <button className="school-icon-button" aria-label="Close dialog" onClick={close}>
          <Icon name="close" />
        </button>
      </div>
      {menu ? (
        <div className="school-menu">
          {options.map(item => (
            <button key={item} onClick={() => open(item)}>
              {item}<span>→</span>
            </button>
          ))}
          {title === 'Menu' && <a href="#login" onClick={close}>Back to login</a>}
        </div>
      ) : (
        <p className="school-detail-note" style={{ padding: '20px 0' }}>
          Select an action above to navigate directly to the relevant workspace module.
        </p>
      )}
    </dialog>
  )
}

function StudentGrowth() {
  const [months, setMonths] = useState(null)
  const [selected, setSelected] = useState(5)

  useEffect(() => {
    let active = true
    getStudents().then(students => {
      if (!active) return
      const now = new Date()
      const buckets = Array.from({ length: 6 }, (_, i) => {
        const date = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1)
        return {
          label: date.toLocaleDateString('en', { month: 'short' }),
          full: date.toLocaleDateString('en', { month: 'long', year: 'numeric' }),
          count: 0,
        }
      })
      for (const student of students) {
        const date = new Date(student.admissionDate || student.createdAt)
        const age = (now.getFullYear() - date.getFullYear()) * 12 + now.getMonth() - date.getMonth()
        if (age >= 0 && age < 6 && date <= now) buckets[5 - age].count++
      }
      setMonths(buckets)
    }).catch(() => { if (active) setMonths([]) })
    return () => { active = false }
  }, [])

  const peak = Math.max(1, ...(months || []).map(month => month.count))
  return (
    <section className="school-panel school-growth">
      <div className="school-panel-heading">
        <div>
          <h2>Student Growth</h2>
          <p>New admissions · Last 6 months</p>
        </div>
      </div>
      {!months?.length ? (
        <p role="status">{months ? 'Unable to load admissions.' : 'Loading admissions…'}</p>
      ) : (
        <>
          <div className="revenue-readout" aria-live="polite">
            <strong>{months[selected].count.toLocaleString()}</strong>
            <span>{months[selected].full}</span>
          </div>
          <div className="growth-columns" role="group" aria-label="Monthly admissions">
            {months.map(({ label, full, count }, i) => (
              <button key={full} type="button" aria-label={full + ': ' + count + ' admissions'}
                aria-pressed={selected === i} onClick={() => setSelected(i)}
                onMouseEnter={() => setSelected(i)} onFocus={() => setSelected(i)}>
                <span style={{ height: (count / peak) * 86 + '%' }}>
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

export default function SchoolDashboard() {
  const [period, setPeriod] = useState('monthly')
  const [selectedPoint, setSelectedPoint] = useState(5)
  const [expanded, setExpanded] = useState(false)
  const [panel, setPanel] = useState(null)
  const [summary, setSummary] = useState(null)

  useEffect(() => {
    let mounted = true
    getSchoolDashboard()
      .then(res => {
        if (!mounted) return
        setSummary(res)
      })
      .catch(err => {
        console.error('Failed to fetch school dashboard summary:', err)
      })
    return () => { mounted = false }
  }, [])

  function open(name) {
    if (name === 'Profile') { location.hash = '#school-settings'; return }
    if (name === 'Alerts') { location.hash = '#school-alerts'; return }
    if (name === 'Students' || name === 'Tasks') { location.hash = '#students'; return }
    if (name === 'Fee Mgt') { location.hash = '#school-fees'; return }
    if (name === 'Reports') { location.hash = '#school-reports'; return }
    if (name === 'Timetable') {
      setPanel(null)
      location.hash = '#school-timetable'
    } else {
      setPanel(name)
    }
  }

  const totalStudents = summary?.totalStudents ?? 0
  const monthlyCollection = summary?.fees?.monthlyCollection ?? 0
  const pendingInvoices = summary?.fees?.pendingInvoices ?? 0
  const todayClasses = summary?.today?.classes ?? []

  const stats = [
    { label: 'TOTAL STUDENTS', value: totalStudents.toLocaleString(), icon: 'students' },
    { label: 'MONTHLY COLLECTION', value: `Rs. ${monthlyCollection.toLocaleString()}`, icon: 'fees' },
    { label: 'PENDING INVOICES', value: pendingInvoices.toLocaleString(), icon: 'alerts' },
    { label: 'TODAY’S CLASSES', value: todayClasses.length.toLocaleString(), icon: 'calendar' },
  ]

  const actions = [
    { label: 'Students', icon: 'students' },
    { label: 'Fee Mgt', icon: 'fees' },
    { label: 'Timetable', icon: 'calendar' },
    { label: 'Reports', icon: 'reports' },
  ]

  const monthlyLabels = ['Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov']
  const baseVal = Math.round(monthlyCollection / 1000) || 50
  const monthlyValues = [
    Math.max(10, Math.round(baseVal * 0.7)),
    Math.max(15, Math.round(baseVal * 0.8)),
    Math.max(20, Math.round(baseVal * 0.85)),
    Math.max(25, Math.round(baseVal * 0.95)),
    Math.max(30, Math.round(baseVal * 0.9)),
    baseVal,
  ]

  const weeklyLabels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
  const weeklyValues = [12, 18, 15, 24, 20, 32, 10]

  const series = period === 'monthly'
    ? { labels: monthlyLabels, values: monthlyValues }
    : { labels: weeklyLabels, values: weeklyValues }

  const ceiling = Math.ceil(Math.max(...series.values, 1) / 4) * 4
  const points = series.values.map((value, i) => ({
    x: 100 * i / (series.values.length - 1),
    y: 100 - value * 100 / ceiling,
  }))
  const line = points.map(({ x, y }) => x + ',' + y).join(' ')

  return (
    <div className="school-shell">
      <header className="school-header">
        <div className="school-header-inner">
          <button className="school-icon-button" aria-label="Open menu" onClick={() => open('Menu')}>
            <Icon name="menu" />
          </button>
          <h1>School Management</h1>
          <button className="school-avatar" aria-label="Open administrator profile" onClick={() => open('Profile')}>
            SA
          </button>
        </div>
      </header>
      <main className="school-main">
        <section className="school-stats" aria-label="School overview">
          {stats.map((stat, index) => (
            <article className={'school-stat' + (index === 2 ? ' overdue' : '')} key={stat.label}>
              <h2>{stat.label}</h2>
              <div>
                <strong>{stat.value}</strong>
                <Icon name={stat.icon} />
              </div>
            </article>
          ))}
        </section>

        <section className="school-actions" aria-label="Quick actions">
          <h2>QUICK ACTIONS</h2>
          <div>
            {actions.map((action, index) => (
              <button key={action.label} onClick={() => open(action.label)}>
                <span className={index === 0 ? 'selected' : ''}>
                  <Icon name={action.icon} />
                </span>
                {action.label}
              </button>
            ))}
          </div>
        </section>

        <div className="school-charts">
          <section className="school-panel school-revenue">
            <div className="school-panel-heading">
              <div>
                <h2>Revenue Trend</h2>
                <p>{period === 'monthly' ? 'Estimated monthly trend' : 'Sample week'}</p>
              </div>
              <select
                aria-label="Revenue period"
                value={period}
                onChange={e => {
                  setPeriod(e.target.value)
                  setSelectedPoint(e.target.value === 'monthly' ? 5 : 6)
                }}
              >
                <option value="monthly">Monthly</option>
                <option value="weekly">Weekly</option>
              </select>
            </div>
            <div className="revenue-readout" aria-live="polite">
              <strong>Rs. {series.values[selectedPoint].toLocaleString()}K</strong>
              <span>{series.labels[selectedPoint]}</span>
            </div>
            <div className="revenue-plot" role="group" aria-label="Revenue chart">
              {[0, 1, 2, 3, 4].map(step => (
                <div key={step} className="revenue-grid" style={{ bottom: step * 25 + '%' }}>
                  <span>{ceiling * step / 4}K</span>
                </div>
              ))}
              <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                <defs>
                  <linearGradient id="revenue-fill" x1="0" y1="0" x2="0" y2="1">
                    <stop stopColor="#2563eb" stopOpacity=".23" />
                    <stop offset="1" stopColor="#2563eb" stopOpacity=".01" />
                  </linearGradient>
                </defs>
                <polygon points={'0,100 ' + line + ' 100,100'} fill="url(#revenue-fill)" />
                <polyline points={line} fill="none" stroke="#155bd7" strokeWidth="3" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
              </svg>
              {points.map(({ x, y }, i) => (
                <button key={series.labels[i]} type="button" className="revenue-point"
                  style={{ left: x + '%', '--point-y': y + '%' }}
                  aria-label={series.labels[i] + ': Rs. ' + series.values[i] + 'K'}
                  aria-pressed={selectedPoint === i}
                  onClick={() => setSelectedPoint(i)}
                  onMouseEnter={() => setSelectedPoint(i)}
                  onFocus={() => setSelectedPoint(i)}>
                  <span>{series.labels[i]}</span>
                </button>
              ))}
            </div>
          </section>

          <StudentGrowth />
        </div>

        <section className="school-panel school-schedule" id="school-schedule">
          <div className="school-panel-heading">
            <h2>Today’s Schedule</h2>
            <button className="school-link" onClick={() => setExpanded(!expanded)}>
              {expanded ? 'Show Less' : 'View All'}
            </button>
          </div>
          <div className="school-lessons">
            {todayClasses.slice(0, expanded ? 10 : 3).map((lesson, idx) => (
              <article className="school-lesson" key={lesson._id || idx}>
                <span className="school-lesson-icon">
                  <Icon name="calendar" />
                </span>
                <div>
                  <h3>{lesson.subject}</h3>
                  <p>
                    {lesson.startTime} – {lesson.endTime} • Teacher: {lesson.teacherId?.name || 'Assigned Staff'}
                  </p>
                </div>
                <span className="school-status confirmed">Class {lesson.classLevel}-{lesson.section}</span>
              </article>
            ))}
            {!todayClasses.length && (
              <p className="g-empty" style={{ padding: '16px 0', color: '#68758b' }}>
                No classes scheduled for today. Check the timetable to add classes.
              </p>
            )}
          </div>
        </section>
      </main>

      <button className="school-add" aria-label="Open quick add" onClick={() => open('Quick add')}>
        <Icon name="plus" size={28} />
      </button>

      <nav className="school-nav" aria-label="School navigation">
        {['Dashboard', 'Tasks', 'Alerts', 'Profile'].map(item => (
          <button
            key={item}
            className={item === 'Dashboard' ? 'active' : ''}
            aria-current={item === 'Dashboard' ? 'page' : undefined}
            onClick={() => {
              if (item === 'Dashboard') {
                window.scrollTo({ top: 0, behavior: 'smooth' })
              } else {
                open(item)
              }
            }}
          >
            <Icon name={item.toLowerCase()} size={20} />
            <span>{item}</span>
          </button>
        ))}
      </nav>

      {panel && <DetailDialog title={panel} close={() => setPanel(null)} open={open} />}
    </div>
  )
}
