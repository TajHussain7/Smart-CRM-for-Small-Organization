import { useState, useEffect, useCallback } from 'react'
import Subscriptions from './Subscriptions'
import { useSubscription } from './useSubscription'
import Alerts from './Alerts'
import FeeInvoiceForm from './FeeInvoiceForm'
import BarberApp from '../barber/BarberApp'
import BarberReports from '../barber/BarberReports'
import TrainingSessions from '../gym/TrainingSessions'
import GymApp from '../gym/GymApp'
import { getSessions } from '../api/gym.js'
import { useWorkspace } from '../workspace-store'
import { useAccount, clearAccount } from '../account-store'
import { logout } from '../api/auth.js'
import { useAuth, clearAuthSession } from '../auth-store.js'
import TeacherTimetable from './TeacherTimetable'
import Teachers from './Teachers'
import SchoolDashboard from './SchoolDashboard'
import Students from './Students'
import StudentProfile from './StudentProfile'
import Admission from './Admission'
import AccountSettings from './AccountSettings'
import Attendance from './Attendance'
import NotificationSettings from './NotificationSettings'
import Icon from '../components/Icon'
import AiAssistantDrawer from '../components/AiAssistantDrawer'
import { SectionHeader, VerifiedBadge, LoadingState, ErrorState, EmptyState, StatusText } from '../components/WorkspaceUI'
import { setStudents } from './students-store'
import { getSchoolDashboard, getStudents, getPayments } from '../api/school.js'
import '../gym/gym.css'
import '../components/workspace-ui.css'
import './school-workspace.css'

const navGroups = [
  {
    label: 'Workspace',
    items: [
      { href: '#school-dashboard', label: 'Overview', icon: 'dashboard', match: r => r === '#school-dashboard' },
    ],
  },
  {
    label: 'Management',
    items: [
      {
        href: '#students',
        label: 'Student Management',
        icon: 'students',
        match: r => r === '#students' || r === '#school-admission' || r.startsWith('#student/'),
      },
      {
        href: '#school-attendance',
        label: 'Attendance Management',
        icon: 'checkCircle',
        match: r => r === '#school-attendance',
      },
      {
        href: '#school-teachers',
        label: 'Teacher Management',
        icon: 'teachers',
        match: r => r === '#school-teachers' || r.startsWith('#school-timetable'),
      },
      {
        href: '#school-fees',
        label: 'Fee Management',
        icon: 'fees',
        match: r => r === '#school-fees',
      },
      {
        href: '#gym-sessions',
        label: 'Gym Management',
        icon: 'gym',
        match: r => r.startsWith('#gym-'),
      },
      {
        href: '#barber-students',
        label: 'Barber Management',
        icon: 'scissors',
        match: r => r.startsWith('#barber-'),
      },
    ],
  },
  {
    label: 'System',
    items: [
      { href: '#school-alerts', label: 'Alerts', icon: 'alerts', match: r => r === '#school-alerts' },
      { href: '#school-subscription', label: 'Subscription', icon: 'settings', match: r => r === '#school-subscription' },
      { href: '#school-teacher-attendance', label: 'Teacher Attendance', icon: 'teachers', match: r => r === '#school-teacher-attendance' },
      { href: '#school-notification-settings', label: 'Notification Settings', icon: 'settings', match: r => r === '#school-notification-settings' },
      { href: '#school-reports', label: 'Reports', icon: 'reports', match: r => r === '#school-reports' },
      { href: '#school-settings', label: 'Profile & Settings', icon: 'settings', match: r => r === '#school-settings' },
    ],
  },
]

function getPageTitle(route) {
  if (route === '#school-subscription') return 'Subscription'
  if (route === '#school-teacher-attendance') return 'Teacher Attendance'
  if (route === '#school-dashboard') return 'Workspace Overview'
  if (route === '#school-attendance') return 'Attendance Management'
  if (route === '#students') return 'Student Management'
  if (route === '#school-admission') return 'Add Student'
  if (route.startsWith('#student/')) return 'Student Profile'
  if (route === '#school-teachers') return 'Teacher Management'
  if (route.startsWith('#school-timetable')) return 'Teacher Timetable'
  if (route === '#school-fees') return 'Fee Management'
  if (route === '#gym-sessions') return 'Gym Management'
  if (route === '#gym-training') return 'Book Training Session'
  if (route === '#gym-members') return 'Gym Members'
  if (route === '#gym-add-member') return 'Add Students as Members'
  if (route.startsWith('#gym-edit-member/')) return 'Update Gym Membership'
  if (route.startsWith('#gym-renew-member/')) return 'Renew Gym Membership'
  if (route.startsWith('#gym-member/')) return 'Gym Member Profile'
  if (route === '#gym-reports') return 'Gym Reports'
  if (route === '#barber-students') return 'Barber Management'
  if (route === '#barber-reports') return 'Barber Reports'
  if (route === '#school-alerts') return 'Workspace Alerts'
  if (route === '#school-notification-settings') return 'Notification Settings'
  if (route === '#school-reports') return 'Workspace Reports'
  if (route === '#school-settings') return 'Profile & Settings'
  return 'Workspace'
}

function buildMonthlyBuckets(payments) {
  const now = new Date()
  const buckets = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1)
    return {
      key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`,
      month: d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
      total: 0,
      count: 0,
    }
  })
  const byKey = new Map(buckets.map(b => [b.key, b]))
  for (const p of payments) {
    const rawDate = p.paidAt || p.createdAt
    if (!rawDate) continue
    const d = new Date(rawDate)
    if (Number.isNaN(d.getTime())) continue
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
    const bucket = byKey.get(key)
    if (bucket) {
      bucket.total += Number(p.amount) || 0
      bucket.count += 1
    }
  }
  return buckets
}

function SchoolReports() {
  const [summary, setSummary] = useState(null)
  const [payments, setPayments] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)

  useEffect(() => {
    let active = true
    Promise.all([getSchoolDashboard(), getPayments()])
      .then(([dash, payRes]) => {
        if (!active) return
        setSummary(dash)
        const list = Array.isArray(payRes) ? payRes : payRes?.data || []
        setPayments(list)
        setError('')
      })
      .catch(err => {
        if (active) setError(err.message || 'Failed to load school report metrics.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [reload])

  if (loading) return <LoadingState message="Loading school report data…" />
  if (error) {
    return (
      <ErrorState
        message={error}
        onRetry={() => { setError(''); setLoading(true); setReload(v => v + 1) }}
      />
    )
  }

  const monthlyCollection = summary?.fees?.monthlyCollection || 0
  const totalStudents = summary?.totalStudents || 0
  const pendingAmount = summary?.fees?.pendingAmount || 0
  const overdueCount = summary?.fees?.overdueInvoices || 0

  const buckets = buildMonthlyBuckets(payments)
  const maxTotal = Math.max(...buckets.map(b => b.total), 1)
  const hasAnyPayments = buckets.some(b => b.total > 0)

  return (
    <>
      <div className="ws-kpi-grid">
        <article className="ws-kpi-card">
          <span className="ws-kpi-label">Monthly Collection</span>
          <strong className="ws-kpi-value">Rs. {monthlyCollection.toLocaleString()}</strong>
        </article>
        <article className="ws-kpi-card">
          <span className="ws-kpi-label">Total Enrollment</span>
          <strong className="ws-kpi-value">{totalStudents.toLocaleString()}</strong>
        </article>
        <article className="ws-kpi-card">
          <span className="ws-kpi-label">Pending Balance</span>
          <strong className="ws-kpi-value">Rs. {pendingAmount.toLocaleString()}</strong>
        </article>
        <article className="ws-kpi-card">
          <span className="ws-kpi-label">Overdue Invoices</span>
          <strong className={`ws-kpi-value${overdueCount > 0 ? ' danger' : ''}`}>{overdueCount}</strong>
        </article>
      </div>

      <section className="g-panel">
        <div className="g-panel-head">
          <div>
            <h2>Fee Collection Trend</h2>
            <p className="g-caption">Actual recorded payments over the last 6 months</p>
          </div>
        </div>
        {hasAnyPayments ? (
          <div className="g-table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Month</th>
                  <th>Payments</th>
                  <th>Amount Collected</th>
                  <th>Relative Share</th>
                </tr>
              </thead>
              <tbody>
                {buckets.map(bucket => (
                  <tr key={bucket.key}>
                    <td data-label="Month"><strong>{bucket.month}</strong></td>
                    <td data-label="Payments">{bucket.count}</td>
                    <td data-label="Amount Collected">Rs. {bucket.total.toLocaleString()}</td>
                    <td data-label="Relative Share" style={{ minWidth: 180 }}>
                      <div className="g-track">
                        <span style={{ width: `${(bucket.total / maxTotal) * 100}%` }} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            icon="wallet"
            title="No fee payments recorded yet"
            description="Record student fee payments in Fee Management to see monthly collection history here."
            action={<a className="g-button secondary" href="#school-fees">Open Fee Management</a>}
          />
        )}
      </section>
    </>
  )
}

function GymReport() {
  const [sessions, setSessions] = useState([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [reload, setReload] = useState(0)

  useEffect(() => {
    let mounted = true
    getSessions()
      .then(items => {
        if (!mounted) return
        const list = Array.isArray(items) ? items : items?.data || []
        setSessions(list)
        setError('')
      })
      .catch(err => {
        if (mounted) setError(err.message || 'Unable to load gym training sessions.')
      })
      .finally(() => {
        if (mounted) setLoading(false)
      })
    return () => { mounted = false }
  }, [reload])

  if (loading) return <LoadingState message="Loading gym training report…" />
  if (error) {
    return (
      <ErrorState
        message={error}
        onRetry={() => { setError(''); setLoading(true); setReload(v => v + 1) }}
      />
    )
  }

  const uniqueStudents = new Set(
    sessions.map(s => s.studentId?._id || s.studentId || s.memberId?._id).filter(Boolean)
  ).size
  const completed = sessions.filter(s => s.status === 'COMPLETED').length

  return (
    <>
      <div className="ws-kpi-grid cols-3">
        <article className="ws-kpi-card">
          <span className="ws-kpi-label">Total Sessions</span>
          <strong className="ws-kpi-value">{sessions.length}</strong>
        </article>
        <article className="ws-kpi-card">
          <span className="ws-kpi-label">Students Participating</span>
          <strong className="ws-kpi-value">{uniqueStudents}</strong>
        </article>
        <article className="ws-kpi-card">
          <span className="ws-kpi-label">Completed Sessions</span>
          <strong className="ws-kpi-value">{completed}</strong>
        </article>
      </div>

      <section className="g-panel">
        <div className="g-panel-head">
          <h2>Student Training Sessions</h2>
          <a className="g-button secondary" href="#gym-training">
            <Icon name="plus" size={16} />
            <span>Book Session</span>
          </a>
        </div>
        {sessions.length > 0 ? (
          <div className="g-table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Trainer</th>
                  <th>Session Notes</th>
                  <th>Scheduled</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {sessions.map(s => {
                  const studentName = s.studentId?.name || s.memberId?.name || 'Student'
                  const trainerName = s.staffName || s.trainerId?.name || 'Unassigned'
                  const dateObj = s.scheduledAt ? new Date(s.scheduledAt) : null
                  return (
                    <tr key={s._id || s.id}>
                      <td data-label="Student"><strong>{studentName}</strong></td>
                      <td data-label="Trainer">{trainerName}</td>
                      <td data-label="Session Notes">{s.notes || 'Training session'}</td>
                      <td data-label="Scheduled">{dateObj ? dateObj.toLocaleString() : '—'}</td>
                      <td data-label="Status"><StatusText status={(s.status || 'CONFIRMED').replaceAll('_', ' ')} /></td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            icon="gym"
            title="No training sessions recorded yet"
            description="Book a student gym training session to track participation and completion here."
            action={<a className="g-button" href="#gym-training">Book Training Session</a>}
          />
        )}
      </section>
    </>
  )
}

function SharedReports({ initial, access }) {
  const [section, setSection] = useState(initial)

  return (
    <div className="ws-section">
      <SectionHeader
        title="Workspace Reports"
        subtitle="Review real-time performance across School, Gym, and Barber operations."
        tabs={[
          { id: 'School', label: 'School', icon: 'students' },
          { id: 'Gym', label: 'Gym', icon: 'gym' },
          { id: 'Barber', label: 'Barber', icon: 'scissors' },
        ].filter(tab => access[tab.id.toLowerCase()])}
        currentTab={section}
        onTabSelect={setSection}
        actions={
          <button type="button" className="g-button secondary" onClick={() => window.print()}>
            <Icon name="print" size={16} />
            <span>Print Report</span>
          </button>
        }
      />
      {section === 'School' ? <SchoolReports /> : section === 'Gym' ? <GymReport /> : <BarberReports />}
    </div>
  )
}

export default function SchoolWorkspace({ route: requested, onLogout }) {
  const config = useWorkspace()
  const account = useAccount()
  const auth = useAuth()
  const { data: access, error: accessError, refresh } = useSubscription()
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [menu, setMenu] = useState(false)

  // Preload students for shared selectors (Fee Management, Gym Training)
  useEffect(() => {
    getStudents()
      .then(res => {
        const list = Array.isArray(res) ? res : res.data || []
        setStudents(list)
      })
      .catch(() => {
        // Individual pages display their own explicit load error states.
      })
  }, [])

  function allowed(path) {
    if (path === '#school-teacher-attendance') return access?.superAdmin
    if (['#school-settings', '#school-subscription'].includes(path)) return true
    if (path.startsWith('#gym-')) return access?.gym
    if (path.startsWith('#barber-')) return access?.barber
    return access?.school
  }

  let route = allowed(requested) ? requested : '#school-subscription'
  if (['#gym-dashboard', '#barber-dashboard'].includes(route)) route = '#school-dashboard'
  if (['#gym-alerts', '#barber-alerts'].includes(route)) route = '#school-alerts'
  const reportTab = route === '#barber-reports' ? 'Barber' : route === '#gym-reports' ? 'Gym' : 'School'
  if (['#gym-reports', '#barber-reports'].includes(route)) route = '#school-reports'

  function handleLogout() {
    clearAccount()
    clearAuthSession()
    if (onLogout) {
      onLogout()
    } else {
      logout()
    }
  }

  const closeMenu = useCallback(() => setMenu(false), [])

  useEffect(() => {
    const title = getPageTitle(route)
    document.title = `${title} · Smart CRM`
  }, [route])

  useEffect(() => {
    if (!menu) return undefined
    const onKeyDown = (event) => {
      if (event.key === 'Escape') closeMenu()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [menu, closeMenu])

  const displayName =
    (account.name && account.name !== 'School Admin' ? account.name : '') ||
    auth.user?.name ||
    account.name ||
    'Administrator'
  const workspaceName = auth.workspace?.name || config.name || 'Smart CRM Workspace'
  const isEmailVerified = auth.user?.isEmailVerified === true
  const initials = displayName
    .split(/\s+/)
    .filter(Boolean)
    .map(n => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase() || 'A'

  const isStudentProfile = route.startsWith('#student/')

  return (
    <div className={`gym-app school-web${sidebarCollapsed ? " sidebar-collapsed" : ""}`}>
      <div
        className={`ws-sidebar-backdrop${menu ? ' open' : ''}`}
        aria-hidden="true"
        onClick={closeMenu}
      />

      <aside id="workspace-sidebar" className={`g-sidebar${menu ? ' open' : ''}`} aria-label="Primary sidebar">
        <a className="g-brand" aria-label="Smart CRM" href="#school-dashboard" onClick={closeMenu}>
          <img className="g-brand-mark" src="/crm-logo.png" alt="" />
          <span>Smart CRM</span>
        </a>

        <div className="g-workspace">
          <span className="g-workspace-icon">
            <Icon name="students" size={16} />
          </span>
          <div>
            <strong>{workspaceName}</strong>
            <small>Organization workspace</small>
          </div>
        </div>

        <nav aria-label="Workspace navigation">
          {navGroups.map(group => (
            <div className="ws-nav-group" key={group.label}>
              <p className="ws-nav-group-label">{group.label}</p>
              {group.items.filter(item => allowed(item.href)).map(item => (
                <a
                  key={item.href}
                  href={item.href}
                  aria-label={item.label}
                  title={sidebarCollapsed ? item.label : undefined}
                  aria-current={item.match(route) ? 'page' : undefined}
                  onClick={closeMenu}
                >
                  <Icon name={item.icon} size={18} />
                  <span>{item.label}</span>
                </a>
              ))}
            </div>
          ))}
        </nav>
        <div className="g-sidebar-bottom">
          <a className="g-admin" href="#school-settings" onClick={closeMenu} aria-label={`Open profile settings for ${displayName}`}>
            {account.photo ? (
              <img
                src={account.photo}
                alt=""
                style={{ width: 34, height: 34, borderRadius: '50%', objectFit: 'cover' }}
              />
            ) : (
              <span className="g-avatar">{initials}</span>
            )}
            <span className="g-admin-identity">
              <strong>{displayName}</strong>
              {isEmailVerified && <VerifiedBadge size={15} label="Email verified" />}
            </span>
          </a>
          <button type="button" className="sidebar-logout" aria-label="Log Out" onClick={handleLogout}>
            <Icon name="logout" size={18} />
            <span>Log Out</span>
          </button>
        </div>
      </aside>

      <div className="g-mobile-bar" aria-hidden="true">
        <img src="/crm-logo.png" alt="" />
        <span>Smart CRM</span>
      </div>
      <button
        type="button"
        className="g-menu"
        aria-controls="workspace-sidebar"
        aria-label={menu ? 'Close navigation' : 'Open navigation'}
        aria-expanded={menu}
        onClick={() => setMenu(open => !open)}
      >
        <Icon name={menu ? 'close' : 'menu'} size={20} />
      </button>

      <button
        type="button"
        className="sidebar-toggle"
        aria-controls="workspace-sidebar"
        aria-expanded={!sidebarCollapsed}
        aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        onClick={() => setSidebarCollapsed(collapsed => !collapsed)}
      >
        <Icon name={sidebarCollapsed ? 'chevronRight' : 'chevronLeft'} size={20} />
      </button>

      <div className="g-main">
        <main className="g-content">
          {accessError ? (
            <ErrorState message={accessError} onRetry={refresh} />
          ) : !access ? <LoadingState message="Loading subscription..." /> :
            route === '#school-subscription' || route === '#school-teacher-attendance' ? (
              <Subscriptions key={route} account={access} refresh={refresh} attendance={route === '#school-teacher-attendance'} />
          ) : route === '#school-dashboard' ? (
            <SchoolDashboard access={access} />
          ) : route === '#school-attendance' ? (
            <Attendance />
          ) : route === '#students' ? (
            <Students />
          ) : route === '#school-admission' ? (
            <Admission gym={access.gym} />
          ) : isStudentProfile ? (
            <StudentProfile key={route} studentId={decodeURIComponent(route.slice(9))} />
          ) : route === '#school-teachers' ? (
            <Teachers />
          ) : route.startsWith('#school-timetable') ? (
            <TeacherTimetable key={route} teacherId={route.split('/')[1]} />
          ) : route === '#school-fees' ? (
            <FeeInvoiceForm />
          ) : route === '#gym-sessions' ? (
            <TrainingSessions key="gym-sessions" sessionsOnly />
          ) : route === '#gym-training' ? (
            <TrainingSessions key="gym-training" />
          ) : route.startsWith('#gym-') ? (
            <GymApp key={route} route={route} />
          ) : route.startsWith('#barber-') ? (
            <BarberApp key={route} page={route.slice(8)} />
          ) : route === '#school-alerts' ? (
            <Alerts />
          ) : route === '#school-notification-settings' ? (
            <NotificationSettings />
          ) : route === '#school-reports' ? (
            <SharedReports access={access} key={reportTab + access.plan} initial={reportTab} />
          ) : route === '#school-settings' ? (
            <AccountSettings />
          ) : route === '#school-settings/verify-email' ? (
            <AccountSettings verifyEmailRoute />
          ) : (
            <EmptyState
              icon="alertCircle"
              title="Page not found"
              description="The page you requested does not exist in this workspace."
              action={<a className="g-button" href="#school-dashboard">Return to Overview</a>}
            />
          )}
        </main>
      </div>
      <AiAssistantDrawer />
    </div>
  )
}
