import { useState, useEffect } from 'react'
import './App.css'
import './auth/auth.css'
import SchoolWorkspace from './dashboard/SchoolWorkspace'
import { saveWorkspace } from './workspace-store'
import { saveAccount } from './account-store'
import {
  login,
  register,
  verifyEmail,
  resendVerificationOtp,
  forgotPassword,
  resendResetOtp,
  verifyResetOtp,
  resetPassword,
  logout,
  loginDemo,
} from './api/auth.js'
import {
  useAuth,
  setAuthSession,
  setAuthLoading,
  setAuthError,
  clearAuthSession,
} from './auth-store.js'
import OtpVerificationView from './auth/OtpVerificationView'
import ForgotPasswordView from './auth/ForgotPasswordView'
import ResetPasswordView from './auth/ResetPasswordView'

// ─── SVG icon paths ───────────────────────────────────────────────────────────
const paths = {
  mail: 'M3 5h18v14H3z M3 6l9 7 9-7',
  lock: 'M5 10h14v11H5z M8 10V6a4 4 0 0 1 8 0v4 M12 14v3',
  user: 'M16 6a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M4 21v-3c0-5 16-5 16 0v3z',
  store: 'M3 3h18 M4 6h16l2 5H2z M4 11v10h16V11 M8 21v-7h8',
  type: 'M12 2l4 7H8z M3 14h7v7H3z M21 17.5a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0',
  arrow: 'M4 12h16 M13 5l7 7-7 7',
  back: 'M20 12H4 M11 5l-7 7 7 7',
  rocket:
    'M9 15l-4-4C9 4 14 2 22 2c0 8-2 13-9 17l-4-4z M9 15l-3 3 M5 15c-3 1-3 6-3 7 1 0 6 0 7-3 M14 7l3 3 M5 11H2l3-6 5-1 M13 19v3l6-3 1-5',
  eye: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  eyeOff:
    'M9.88 9.88a3 3 0 1 0 4.24 4.24 M10.73 5.08A10.43 10.43 0 0 1 12 5c6.5 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68 M6.61 6.61A13.52 13.52 0 0 0 2 12s3.5 7 10 7a9.74 9.74 0 0 0 5.39-1.61 M2 2l20 20',
}

const passwordRules = [
  { id: 'length', label: 'At least 8 characters', test: (v) => v.length >= 8 },
  { id: 'upper', label: 'At least one uppercase letter (A-Z)', test: (v) => /[A-Z]/.test(v) },
  { id: 'lower', label: 'At least one lowercase letter (a-z)', test: (v) => /[a-z]/.test(v) },
  { id: 'number', label: 'At least one number (0-9)', test: (v) => /[0-9]/.test(v) },
  { id: 'special', label: 'At least one special character (!@#$%^&*)', test: (v) => /[^A-Za-z0-9]/.test(v) },
]

const AUTH_FLOW_ROUTES = new Set([
  '#login',
  '',
  '#create-workspace',
  '#verify-email',
  '#forgot-password',
  '#verify-reset-otp',
  '#reset-password',
])

function readSessionJson(key) {
  try {
    return JSON.parse(sessionStorage.getItem(key) || 'null')
  } catch {
    return null
  }
}

function writeSessionJson(key, value) {
  try {
    if (value) sessionStorage.setItem(key, JSON.stringify(value))
    else sessionStorage.removeItem(key)
  } catch {
    // Ignore storage quota / privacy mode failures
  }
}

function setHash(hash) {
  window.location.hash = hash
}

function buildFlowState(email, expiresInSeconds = 600, cooldownSeconds = 60, extra = {}) {
  const now = Date.now()
  return {
    email,
    expiresAt: now + expiresInSeconds * 1000,
    cooldownUntil: now + cooldownSeconds * 1000,
    ...extra,
  }
}

function remainingSeconds(targetTimestamp, fallback = 0) {
  if (!targetTimestamp) return fallback
  return Math.max(0, Math.ceil((targetTimestamp - Date.now()) / 1000))
}

function Icon({ name, size = 24 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[name]} />
    </svg>
  )
}

function Field({ label, icon, required = true, children, ...props }) {
  return (
    <div className="field">
      <label htmlFor={props.id}>
        {label}
        {required && <span className="required-mark" aria-hidden="true">*</span>}
      </label>
      <div className="input-wrap">
        <Icon name={icon} />
        {children || <input {...props} required={required} />}
      </div>
    </div>
  )
}

function Spinner() {
  return (
    <span
      style={{
        display: 'inline-block',
        width: 18,
        height: 18,
        border: '2px solid currentColor',
        borderTopColor: 'transparent',
        borderRadius: '50%',
        animation: 'spin 0.7s linear infinite',
        marginLeft: 8,
        verticalAlign: 'middle',
      }}
      aria-hidden="true"
    />
  )
}

// ─── Main App ─────────────────────────────────────────────────────────────────
export default function App() {
  const { isAuthenticated, isLoading, error } = useAuth()
  const [route, setRoute] = useState(location.hash || '#login')
  const [notice, setNotice] = useState('')
  const [passwordValue, setPasswordValue] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [unverifiedEmail, setUnverifiedEmail] = useState('')

  // OTP flow state (no passwords stored!)
  const [verifyState, setVerifyState] = useState(() => readSessionJson('crm_verify_flow'))
  const [resetState, setResetState] = useState(() => readSessionJson('crm_reset_flow'))

  function updateVerifyFlow(next) {
    setVerifyState(next)
    writeSessionJson('crm_verify_flow', next)
  }

  function updateResetFlow(next) {
    setResetState(next)
    writeSessionJson('crm_reset_flow', next)
  }

  function navigate(hash) {
    if (window.location.hash === hash) {
      setRoute(hash)
      return
    }
    setHash(hash)
  }

  // Update route on hash change
  useEffect(() => {
    const update = () => {
      setRoute(location.hash || '#login')
      setPasswordValue('')
      setShowPassword(false)
      setNotice('')
      setUnverifiedEmail('')
      setAuthError(null)
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', update)
    return () => window.removeEventListener('hashchange', update)
  }, [])

  // If authenticated and on any auth page, redirect to dashboard
  useEffect(() => {
    if (isAuthenticated && AUTH_FLOW_ROUTES.has(route)) {
      location.hash = '#school-dashboard'
    }
  }, [isAuthenticated, route])

  const isWorkspacePage = route === '#create-workspace'
  const isVerifyEmailPage = route === '#verify-email'
  const isForgotPasswordPage = route === '#forgot-password'
  const isVerifyResetOtpPage = route === '#verify-reset-otp'
  const isResetPasswordPage = route === '#reset-password'

  // ─── Guard direct visits to OTP/Reset routes without active flow email ────
  useEffect(() => {
    if (isAuthenticated) return
    if (isVerifyEmailPage && !verifyState?.email) {
      location.hash = '#create-workspace'
    } else if (isVerifyResetOtpPage && !resetState?.email) {
      location.hash = '#forgot-password'
    } else if (isResetPasswordPage && (!resetState?.email || !resetState?.resetToken)) {
      location.hash = '#forgot-password'
    }
  }, [isAuthenticated, isVerifyEmailPage, isVerifyResetOtpPage, isResetPasswordPage, verifyState, resetState])

  // ─── Login / Registration Submit ──────────────────────────────────────────
  async function handleSubmit(event) {
    event.preventDefault()
    if (isLoading) return

    setNotice('')
    setUnverifiedEmail('')
    setAuthError(null)
    setAuthLoading(true)

    const form = event.currentTarget
    const email = form.querySelector('#email')?.value?.trim().toLowerCase() || ''
    const password = form.querySelector('#password')?.value || ''

    try {
      if (isWorkspacePage) {
        const name = form.querySelector('#owner')?.value?.trim() || ''
        const businessName = form.querySelector('#business')?.value?.trim() || ''

        if (!businessName) {
          setAuthLoading(false)
          setNotice('Please enter your school / organization name.')
          return
        }

        const unmetRule = passwordRules.find((rule) => !rule.test(password))
        if (unmetRule) {
          setAuthLoading(false)
          setNotice(`Password requirement not met: ${unmetRule.label}.`)
          return
        }

        const data = await register({
          name,
          email,
          password,
          businessName,
          schoolEnabled: true,
          gymEnabled: true,
          barberEnabled: true,
        })

        updateVerifyFlow(
          buildFlowState(
            data?.email || email,
            data?.expiresInSeconds || 600,
            data?.resendCooldownSeconds || 60
          )
        )
        setAuthLoading(false)
        navigate('#verify-email')
      } else {
        const { user, workspace } = await login({ email, password })

        saveAccount({ name: user.name, email: user.email, phone: '', address: '', bio: '', photo: '' })
        saveWorkspace(workspace?.name || 'My Workspace')
        updateVerifyFlow(null)
        updateResetFlow(null)
        setAuthSession(user, workspace)
        setHash('#school-dashboard')
      }
    } catch (err) {
      setAuthLoading(false)
      if (err?.code === 'EMAIL_NOT_VERIFIED') {
        setUnverifiedEmail(err?.data?.email || email)
      }
      if (isWorkspacePage && err?.code === 'OTP_COOLDOWN' && email) {
        const retry = err?.data?.retryAfterSeconds || 60
        updateVerifyFlow(buildFlowState(email, 600, retry))
      }
      setAuthError(err.message || 'Unable to sign in right now. Please check your details and try again.')
    }
  }

  // ─── Verify existing unverified account from Login screen ─────────────────
  async function handleStartVerifyExisting() {
    if (!unverifiedEmail) return
    setAuthError(null)
    setAuthLoading(true)
    try {
      const data = await resendVerificationOtp(unverifiedEmail)
      updateVerifyFlow(
        buildFlowState(
          unverifiedEmail,
          data?.expiresInSeconds || 600,
          data?.resendCooldownSeconds || 60
        )
      )
      setAuthLoading(false)
      navigate('#verify-email')
    } catch (err) {
      setAuthLoading(false)
      if (err?.code === 'OTP_COOLDOWN') {
        updateVerifyFlow(
          buildFlowState(unverifiedEmail, 600, err?.data?.retryAfterSeconds || 60)
        )
        navigate('#verify-email')
        return
      }
      setAuthError(err?.message || 'Unable to send verification code. Please try again.')
    }
  }

  // ─── Demo Workspace Handler ───────────────────────────────────────────────
  async function handleDemoLogin() {
    setNotice('')
    setAuthError(null)
    setAuthLoading(true)

    try {
      const { user, workspace } = await loginDemo()
      saveAccount({ name: user.name, email: user.email, phone: '', address: '', bio: '', photo: '' })
      saveWorkspace(workspace?.name || 'Demo Workspace')
      setAuthSession(user, workspace)
      location.hash = '#school-dashboard'
    } catch (err) {
      setAuthLoading(false)
      setAuthError(err.message || 'Unable to access Demo Workspace. Please ensure demo data is loaded.')
    }
  }

  // ─── Route-based authenticated workspace rendering ────────────────────────
  const handleLogout = () => {
    clearAuthSession()
    logout()
  }

  if (isAuthenticated) {
    if (route.startsWith('#school-') || route === '#students' || route.startsWith('#student/')) {
      return <SchoolWorkspace route={route} onLogout={handleLogout} />
    }
    if (route.startsWith('#barber-')) {
      return <SchoolWorkspace route={route} onLogout={handleLogout} />
    }
    if (route.startsWith('#gym-')) {
      return <SchoolWorkspace route={route} onLogout={handleLogout} />
    }
  }

  // ─── Render active auth pane card ─────────────────────────────────────────
  function renderAuthCard() {
    if (isVerifyEmailPage && verifyState?.email) {
      return (
        <OtpVerificationView
          key={`verify-email-${verifyState.email}`}
          kicker="EMAIL VERIFICATION"
          title="Check your inbox"
          subtitle="We sent a 6-digit verification code to"
          email={verifyState.email}
          stepLabel="Step 2 of 2"
          submitLabel="Verify & Activate Workspace"
          backLabel="Back to registration"
          initialExpirySeconds={remainingSeconds(verifyState.expiresAt, 600)}
          initialCooldownSeconds={remainingSeconds(verifyState.cooldownUntil, 0)}
          Icon={Icon}
          Spinner={Spinner}
          onBack={() => navigate('#create-workspace')}
          onVerify={async (otp) => {
            const data = await verifyEmail({ email: verifyState.email, otp })
            saveAccount({
              name: data.user.name,
              email: data.user.email,
              phone: '',
              address: '',
              bio: '',
              photo: '',
            })
            saveWorkspace(data.workspace?.name || 'My Workspace')
            updateVerifyFlow(null)
            setAuthSession(data.user, data.workspace)
            location.hash = '#school-dashboard'
          }}
          onResend={async () => {
            const data = await resendVerificationOtp(verifyState.email)
            updateVerifyFlow(
              buildFlowState(
                verifyState.email,
                data?.expiresInSeconds || 600,
                data?.resendCooldownSeconds || 60
              )
            )
            return data
          }}
        />
      )
    }

    if (isForgotPasswordPage) {
      return (
        <ForgotPasswordView
          initialEmail={resetState?.email || ''}
          Field={Field}
          Icon={Icon}
          Spinner={Spinner}
          onBack={() => {
            updateResetFlow(null)
            navigate('#login')
          }}
          onSubmitEmail={async (email) => {
            const data = await forgotPassword(email)
            updateResetFlow(
              buildFlowState(
                data?.email || email,
                data?.expiresInSeconds || 600,
                data?.resendCooldownSeconds || 60,
                { resetToken: null }
              )
            )
            navigate('#verify-reset-otp')
          }}
        />
      )
    }

    if (isVerifyResetOtpPage && resetState?.email) {
      return (
        <OtpVerificationView
          key={`verify-reset-${resetState.email}`}
          kicker="VERIFY RESET CODE"
          title="Enter security code"
          subtitle="If an account exists, we sent a 6-digit password reset code to"
          email={resetState.email}
          stepLabel="Step 2 of 3"
          submitLabel="Verify Code"
          backLabel="Change email"
          initialExpirySeconds={remainingSeconds(resetState.expiresAt, 600)}
          initialCooldownSeconds={remainingSeconds(resetState.cooldownUntil, 0)}
          Icon={Icon}
          Spinner={Spinner}
          onBack={() => navigate('#forgot-password')}
          onVerify={async (otp) => {
            const data = await verifyResetOtp({ email: resetState.email, otp })
            updateResetFlow({
              ...resetState,
              resetToken: data.resetToken,
            })
            navigate('#reset-password')
          }}
          onResend={async () => {
            const data = await resendResetOtp(resetState.email)
            updateResetFlow({
              ...resetState,
              ...buildFlowState(
                resetState.email,
                data?.expiresInSeconds || 600,
                data?.resendCooldownSeconds || 60
              ),
            })
            return data
          }}
        />
      )
    }

    if (isResetPasswordPage && resetState?.email && resetState?.resetToken) {
      return (
        <ResetPasswordView
          email={resetState.email}
          passwordRules={passwordRules}
          Field={Field}
          Icon={Icon}
          Spinner={Spinner}
          onRestart={() => {
            updateResetFlow(null)
            navigate('#forgot-password')
          }}
          onBackToLogin={() => {
            updateResetFlow(null)
            navigate('#login')
          }}
          onSubmitPassword={async (newPassword) => {
            await resetPassword({
              email: resetState.email,
              resetToken: resetState.resetToken,
              newPassword,
            })
          }}
        />
      )
    }

    // Default: Login / Workspace Setup
    return (
      <section
        className={`page card ${isWorkspacePage ? 'workspace-card' : 'login-card'}`}
        aria-labelledby="title"
      >
        {isWorkspacePage && <div className="auth-step-pill">Step 1 of 2</div>}
        <p className="auth-kicker">
          {isWorkspacePage ? 'LET\u2019S GET YOU STARTED' : 'YOUR WORKSPACE AWAITS'}
        </p>
        <h1 id="title">{isWorkspacePage ? 'Workspace Setup' : 'Welcome Back'}</h1>
        <p className="subtitle">
          {isWorkspacePage
            ? 'Set up your school with Gym and Barber services included.'
            : 'Enter your details to access your dashboard.'}
        </p>

        <form onSubmit={handleSubmit} key={isWorkspacePage ? 'workspace' : 'login'}>
          {isWorkspacePage && (
            <>
              <Field label="School Name" id="business" icon="store" placeholder="Sunrise School" autoComplete="organization" pattern=".*\S.*" />
              <Field label="Owner Name" id="owner" icon="user" placeholder="Full Name" autoComplete="name" pattern=".*\S.*" />
            </>
          )}

          <Field
            label="Email"
            id="email"
            icon="mail"
            type="email"
            placeholder={isWorkspacePage ? 'name@business.com' : 'name@school.edu'}
            autoComplete="email"
          />

          <div className="password-field">
            {!isWorkspacePage && (
              <button
                type="button"
                className="forgot text-link"
                onClick={() => navigate('#forgot-password')}
              >
                Forgot password?
              </button>
            )}
            <Field label="Password" id="password" icon="lock">
              <input
                id="password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                value={passwordValue}
                onChange={(e) => setPasswordValue(e.target.value)}
                minLength={isWorkspacePage ? 8 : undefined}
                placeholder={isWorkspacePage ? 'Create a strong password' : '••••••••'}
                autoComplete={isWorkspacePage ? 'new-password' : 'current-password'}
                required
              />
              <button
                type="button"
                className="password-toggle"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                aria-pressed={showPassword}
                onClick={() => setShowPassword((prev) => !prev)}
              >
                <Icon name={showPassword ? 'eyeOff' : 'eye'} size={18} />
              </button>
            </Field>
            {isWorkspacePage && (
              <ul className="password-rules" aria-live="polite" aria-label="Password requirements">
                {passwordRules.map((rule) => {
                  const met = rule.test(passwordValue)
                  return (
                    <li key={rule.id} className={met ? 'is-met' : 'is-unmet'}>
                      <span aria-hidden="true">{met ? '✓' : '○'}</span>
                      <span>{rule.label}</span>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>

          {isWorkspacePage && (
            <fieldset className="workspace-modules">
              <legend>Included services</legend>
              <p>One workspace for your school and student facilities.</p>
              {[
                'School — students, admission, fees and timetable',
                'Gym — student training sessions',
                'Barber — clients, appointments and services',
              ].map((label) => (
                <div key={label} className="auth-included">
                  <span>{label}</span><strong>Included ✓</strong>
                </div>
              ))}
              <p>Shared overview, alerts and reports.</p>
            </fieldset>
          )}

          {!isWorkspacePage && (
            <label className="remember">
              <input type="checkbox" />Remember me for 30 days
            </label>
          )}

          <button className="primary" type="submit" disabled={isLoading}>
            {isWorkspacePage ? 'Continue & Verify Email' : 'Login'}
            {isLoading ? <Spinner /> : <Icon name={isWorkspacePage ? 'rocket' : 'arrow'} size={26} />}
          </button>
        </form>

        {/* API error */}
        {error && (
          <div className="notice error" role="alert">
            <div>{error}</div>
            {unverifiedEmail && (
              <button
                type="button"
                className="text-link auth-inline-action"
                onClick={handleStartVerifyExisting}
                disabled={isLoading}
              >
                Verify {unverifiedEmail} now &rarr;
              </button>
            )}
          </div>
        )}

        {isWorkspacePage && verifyState?.email && error && (
          <button
            type="button"
            className="text-link auth-inline-action"
            onClick={() => navigate('#verify-email')}
          >
            Already have a code? Enter verification code &rarr;
          </button>
        )}

        {/* Local UI notices */}
        {notice && !error && <p className="notice warning" role="status">{notice}</p>}

        {!isWorkspacePage && (
          <p className="footer">
            Don&apos;t have a workspace? <a href="#create-workspace">Create one</a>
          </p>
        )}

        <div className="auth-demo-action">
          <button
            type="button"
            className="demo-btn"
            disabled={isLoading}
            onClick={handleDemoLogin}
          >
            <Icon name="rocket" size={18} />
            <span>Explore Demo Workspace</span>
          </button>
        </div>
      </section>
    )
  }

  // ─── Auth Shell ───────────────────────────────────────────────────────────
  return (
    <main className={`auth-shell ${isWorkspacePage ? 'auth-setup' : 'auth-login'}`}>
      <aside className="auth-story">
        <a href="#login" className="auth-logo">
          <span><Icon name="store" /></span>Smart CRM
        </a>
        <div className="auth-story-content">
          <span className="auth-eyebrow">YOUR SCHOOL. ONE WORKSPACE.</span>
          <h2>More connected.<br />Better managed.</h2>
          <p>Bring your school, people and everyday operations together in one place.</p>
          <div className="auth-preview" aria-hidden="true">
            <div className="auth-preview-top">
              <span>Workspace overview</span><span className="auth-preview-dot" />
            </div>
            <div className="auth-preview-grid">
              <div><Icon name="user" /><strong>School</strong><small>Students &amp; teachers</small></div>
              <div><Icon name="type" /><strong>Modules</strong><small>Built around you</small></div>
            </div>
            <div className="auth-preview-bars">
              {[38, 58, 45, 74, 60, 90, 78].map((height, i) => <span key={i} style={{ height }} />)}
            </div>
            <div className="auth-preview-bottom">
              <span>One workspace</span><span>More possibilities ↗</span>
            </div>
          </div>
          <ul>
            <li><span>✓</span> Manage students, teachers and timetables</li>
            <li><span>✓</span> School, Gym and Barber services included</li>
            <li><span>✓</span> Keep your team&apos;s work in one place</li>
          </ul>
        </div>
        <p className="auth-story-footer">Smart CRM · Made for small organizations</p>
      </aside>

      <div className="auth-form-pane">
        <header className="auth-topline">
          <a href="#login" className="auth-mobile-brand">Smart CRM</a>
          <span>{isWorkspacePage ? 'Already have a workspace?' : 'New to Smart CRM?'}</span>
          <a href={isWorkspacePage ? '#login' : '#create-workspace'}>
            {isWorkspacePage ? 'Sign in' : 'Create a workspace'} →
          </a>
        </header>

        {renderAuthCard()}

        <footer className="auth-page-footer">Smart CRM · School Management Workspace</footer>
      </div>
    </main>
  )
}
