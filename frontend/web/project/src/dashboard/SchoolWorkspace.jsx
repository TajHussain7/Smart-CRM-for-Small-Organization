import { useState, useEffect, useCallback } from 'react'
import Subscriptions from './Subscriptions'
import { useSubscription } from './useSubscription'
import { planState } from './plan-format'
import Alerts from './Alerts'
import FeeInvoiceForm from './FeeInvoiceForm'
import BarberApp from '../barber/BarberApp'
import TrainingSessions from '../gym/TrainingSessions'
import GymApp from '../gym/GymApp'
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
import TeacherAttendance from './TeacherAttendance'
import NotificationSettings from './NotificationSettings'
import Reports from './Reports'
import Icon from '../components/Icon'
import AiAssistantDrawer from '../components/AiAssistantDrawer'
import { VerifiedBadge, LoadingState, ErrorState, EmptyState } from '../components/WorkspaceUI'
import { setStudents } from './students-store'
import { getStudents } from '../api/school.js'
import '../gym/gym.css'
import '../components/workspace-ui.css'
import './school-workspace.css'
import './subscription.css'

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
        href: '#school-teacher-attendance',
        label: 'Teacher Attendance',
        icon: 'checkCircle',
        match: r => r === '#school-teacher-attendance',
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

  const plan = access && planState(access)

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
            {plan ? (
              <a className={'g-badge ' + plan.tone} href="#school-subscription" onClick={closeMenu}>
                {plan.name}{plan.note && ' · ' + plan.note}
              </a>
            ) : <small>Organization workspace</small>}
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
        {plan && <span className={'g-badge ' + plan.tone}>{plan.name}{!plan.active && ' · ' + plan.note}</span>}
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
            route === '#school-subscription' ? (
              <Subscriptions account={access} refresh={refresh} />
          ) : route === '#school-teacher-attendance' ? (
            <TeacherAttendance />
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
            <Reports access={access} key={reportTab + access.plan} initial={reportTab} />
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
