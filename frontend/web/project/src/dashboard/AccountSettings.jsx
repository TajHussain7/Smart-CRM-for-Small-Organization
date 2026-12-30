import { useEffect, useState } from 'react'
import { useAccount, saveAccount } from '../account-store'
import { useAuth, setAuthSession } from '../auth-store.js'
import ThemePicker from '../components/ThemePicker'
import {
  getProfile,
  updateProfile,
  requestEmailChange,
  resendEmailChangeOtp,
  verifyEmailChange,
  cancelEmailChange,
} from '../api/auth.js'
import Icon from '../components/Icon'
import { SectionHeader, VerifiedBadge } from '../components/WorkspaceUI'
import OtpVerificationView from '../auth/OtpVerificationView.jsx'
import '../auth/auth.css'

const PENDING_EMAIL_CHANGE_KEY = 'crm_pending_email_change'
const SETTINGS_NOTICE_KEY = 'crm_settings_notice'

function loadPendingEmailChange() {
  try {
    const raw = sessionStorage.getItem(PENDING_EMAIL_CHANGE_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

function savePendingEmailChange(data) {
  try {
    if (data) sessionStorage.setItem(PENDING_EMAIL_CHANGE_KEY, JSON.stringify(data))
    else sessionStorage.removeItem(PENDING_EMAIL_CHANGE_KEY)
  } catch {
    // ignore storage errors
  }
}

function consumeSettingsNotice() {
  try {
    const raw = sessionStorage.getItem(SETTINGS_NOTICE_KEY)
    if (!raw) return null
    sessionStorage.removeItem(SETTINGS_NOTICE_KEY)
    return JSON.parse(raw)
  } catch {
    return null
  }
}

function storeSettingsNotice(notice) {
  try {
    sessionStorage.setItem(SETTINGS_NOTICE_KEY, JSON.stringify(notice))
  } catch {
    // ignore storage errors
  }
}

function Spinner() {
  return <span className="spinner" aria-hidden="true" />
}

export default function AccountSettings({ verifyEmailRoute = false }) {
  const account = useAccount()
  const auth = useAuth()
  const isDemo = Boolean(auth.workspace?.isDemo || auth.user?.isDemo)
  const isEmailVerified = auth.user?.isEmailVerified !== false && Boolean(auth.user?.email)

  const initialName =
    (account.name && account.name !== 'School Admin' ? account.name : '') ||
    auth.user?.name ||
    account.name ||
    ''
  const currentEmail = auth.user?.email || account.email || ''

  const [draft, setDraft] = useState({
    ...account,
    name: initialName,
    email: currentEmail,
  })
  const [notice, setNotice] = useState(() => consumeSettingsNotice())
  const [saving, setSaving] = useState(false)

  const [showChangeEmail, setShowChangeEmail] = useState(false)
  const [newEmailInput, setNewEmailInput] = useState('')
  const [emailChangeError, setEmailChangeError] = useState('')
  const [requestingOtp, setRequestingOtp] = useState(false)
  const [pendingChange, setPendingChange] = useState(() => loadPendingEmailChange())

  useEffect(() => {
    let active = true
    getProfile()
      .then((p) => {
        if (!active) return
        setDraft((prev) => ({
          ...prev,
          name: p.name,
          email: p.email,
          phone: p.phone,
          address: p.address,
          bio: p.bio,
        }))
        if (auth.user && (auth.user.email !== p.email || auth.user.name !== p.name)) {
          setAuthSession(
            { ...auth.user, name: p.name, email: p.email, isEmailVerified: p.isEmailVerified },
            auth.workspace
          )
        }
      })
      .catch(() => {})
    return () => { active = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function handleSubmit(e) {
    e.preventDefault()
    setSaving(true)
    setNotice(null)
    try {
      const p = await updateProfile({
        name: draft.name,
        phone: draft.phone || '',
        address: draft.address || '',
        bio: draft.bio || '',
      })
      const err = saveAccount({ ...draft, name: p.name, email: p.email })
      if (err) {
        setNotice({ tone: 'warning', text: err })
      } else {
        setAuthSession({ ...auth.user, name: p.name, email: p.email }, auth.workspace)
        setNotice({ tone: 'success', text: 'Profile saved successfully.' })
      }
    } catch (error) {
      setNotice({ tone: 'error', text: error?.message || 'Unable to save profile.' })
    } finally {
      setSaving(false)
    }
  }

  async function handleRequestEmailChange(e) {
    e.preventDefault()
    setEmailChangeError('')
    const normalized = newEmailInput.trim().toLowerCase()

    if (!normalized || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
      setEmailChangeError('Please enter a valid email address.')
      return
    }
    if (normalized === currentEmail.trim().toLowerCase()) {
      setEmailChangeError('Please enter a different email address from your current email.')
      return
    }

    setRequestingOtp(true)
    try {
      const res = await requestEmailChange(normalized)
      const pending = {
        newEmail: res.newEmail || normalized,
        expiresInSeconds: res.expiresInSeconds || 600,
        resendCooldownSeconds: res.resendCooldownSeconds || 60,
      }
      savePendingEmailChange(pending)
      setPendingChange(pending)
      setShowChangeEmail(false)
      setNewEmailInput('')
      location.hash = '#school-settings/verify-email'
    } catch (err) {
      setEmailChangeError(err?.message || 'Unable to send verification code. Please try again.')
    } finally {
      setRequestingOtp(false)
    }
  }

  async function handleVerifyEmailChangeOtp(otp) {
    if (!pendingChange?.newEmail) {
      storeSettingsNotice({
        tone: 'warning',
        text: 'Your email change session expired. Your existing email remains unchanged. Please try again.',
      })
      location.hash = '#school-settings'
      return
    }
    const res = await verifyEmailChange({
      newEmail: pendingChange.newEmail,
      otp,
    })
    const nextUser = res.user
    const nextWorkspace = res.workspace || auth.workspace
    setAuthSession(nextUser, nextWorkspace)
    saveAccount({ ...draft, name: draft.name || nextUser.name, email: nextUser.email })
    savePendingEmailChange(null)
    setPendingChange(null)
    storeSettingsNotice({
      tone: 'success',
      text: `Your registered email address has been updated to ${nextUser.email}.`,
    })
    location.hash = '#school-settings'
  }

  async function handleResendEmailChangeOtp() {
    if (!pendingChange?.newEmail) {
      throw new Error('No pending email change request found. Please start again from Settings.')
    }
    const res = await resendEmailChangeOtp(pendingChange.newEmail)
    const updated = {
      newEmail: res.newEmail || pendingChange.newEmail,
      expiresInSeconds: res.expiresInSeconds || 600,
      resendCooldownSeconds: res.resendCooldownSeconds || 60,
    }
    savePendingEmailChange(updated)
    setPendingChange(updated)
    return updated
  }

  async function handleCancelEmailChange() {
    const targetEmail = pendingChange?.newEmail
    try {
      await cancelEmailChange(targetEmail)
    } catch {
      // Keep cancellation resilient on client side even if network fails
    }
    savePendingEmailChange(null)
    setPendingChange(null)
    storeSettingsNotice({
      tone: 'warning',
      text: 'Email change cancelled. Your existing email address remains unchanged.',
    })
    location.hash = '#school-settings'
  }

  if (verifyEmailRoute) {
    if (!pendingChange?.newEmail) {
      return (
        <div className="ws-section">
          <SectionHeader
            title="Verify New Email"
            subtitle="Confirm ownership of your new email address before your account is updated."
            actions={
              <a className="g-button secondary" href="#school-settings">
                <Icon name="back" size={16} />
                <span>Back to Settings</span>
              </a>
            }
          />
          <section className="g-panel">
            <p className="msg-banner msg-warning" role="status">
              No active email change request was found. Your existing email address ({currentEmail || 'on file'}) has not been changed.
            </p>
            <div className="g-form-footer" style={{ marginTop: 16 }}>
              <a className="g-button" href="#school-settings">Return to Settings</a>
            </div>
          </section>
        </div>
      )
    }

    return (
      <div className="ws-section">
        <SectionHeader
          title="Verify New Email Address"
          subtitle="Your existing email stays active until you enter the 6-digit verification code sent to your new inbox."
          actions={
            <button type="button" className="g-button secondary" onClick={handleCancelEmailChange}>
              <Icon name="close" size={16} />
              <span>Cancel Change</span>
            </button>
          }
        />
        <section className="g-panel" style={{ display: 'flex', justifyContent: 'center', padding: '32px 20px' }}>
          <div style={{ width: '100%', maxWidth: 460 }}>
            <OtpVerificationView
              kicker="SECURITY VERIFICATION"
              title="Verify your new email"
              subtitle="Enter the 6-digit code we sent to"
              email={pendingChange.newEmail}
              submitLabel="Confirm Email Change"
              initialExpirySeconds={pendingChange.expiresInSeconds}
              initialCooldownSeconds={pendingChange.resendCooldownSeconds}
              onVerify={handleVerifyEmailChangeOtp}
              onResend={handleResendEmailChangeOtp}
              onBack={handleCancelEmailChange}
              backLabel="Cancel and return to Settings"
              Icon={Icon}
              Spinner={Spinner}
              stepLabel="Email Change"
            />
          </div>
        </section>
      </div>
    )
  }

  const initials = (draft.name || auth.user?.name || 'A')
    .split(/\s+/)
    .filter(Boolean)
    .map(n => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase() || 'A'

  return (
    <div className="ws-section">
      <SectionHeader
        title="Profile & Settings"
        subtitle="Manage your administrator profile and workspace account details."
      />

      {notice && (
        <p
          role={notice.tone === 'error' ? 'alert' : 'status'}
          className={`msg-banner msg-${notice.tone}`}
          style={{ marginBottom: 16 }}
        >
          {notice.text}
        </p>
      )}

      <div className="g-profile-hero">
        {draft.photo ? (
          <img
            src={draft.photo}
            alt="Profile"
            style={{ width: 64, height: 64, borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }}
          />
        ) : (
          <span className="g-avatar">{initials}</span>
        )}
        <div style={{ minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <h2>{draft.name || auth.user?.name || 'Administrator'}</h2>
            {isEmailVerified && <VerifiedBadge size={18} showLabel label="Email verified" />}
          </div>
          <p>{currentEmail || 'No email on file'} · {auth.workspace?.name || 'Smart CRM Workspace'}</p>
        </div>
        <div className="g-profile-hero-actions">
          <label className="g-button secondary" style={{ cursor: 'pointer' }}>
            <Icon name="upload" size={16} />
            <span>Change Photo</span>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              style={{ display: 'none' }}
              onChange={e => {
                const file = e.target.files?.[0]
                if (!file) return
                if (
                  !['image/png', 'image/jpeg', 'image/webp'].includes(file.type) ||
                  file.size > 5 * 1024 * 1024
                ) {
                  setNotice({ tone: 'warning', text: 'Choose a PNG, JPEG or WebP image under 5 MB.' })
                  return
                }
                const reader = new FileReader()
                reader.onload = () => setDraft(prev => ({ ...prev, photo: reader.result }))
                reader.onerror = () => setNotice({ tone: 'error', text: 'Unable to read image.' })
                reader.readAsDataURL(file)
              }}
            />
          </label>
          {draft.photo && (
            <button
              type="button"
              className="g-button danger"
              onClick={() => setDraft(prev => ({ ...prev, photo: '' }))}
            >
              Remove
            </button>
          )}
        </div>
      </div>

      <section className="g-panel profile-theme" aria-labelledby="theme-title">
        <div>
          <h2 id="theme-title">Color palette</h2>
          <p>Changes apply immediately and are saved in this browser.</p>
        </div>
        <ThemePicker />
      </section>

      <section className="g-panel">
        <div className="g-panel-head">
          <h2>Account Information</h2>
        </div>
        <form className="g-form" onSubmit={handleSubmit}>
          <div className="g-form-grid">
            <label>
              Full Name<span className="required-mark" aria-hidden="true">*</span>
              <input
                required
                type="text"
                value={draft.name || ''}
                onChange={e => setDraft(prev => ({ ...prev, name: e.target.value }))}
              />
            </label>
            <label>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                Registered Email Address
                {isEmailVerified && <VerifiedBadge size={14} label="Email verified" />}
              </span>
              <input
                type="email"
                value={currentEmail}
                readOnly
                disabled
                aria-label="Registered email address"
              />
              <small style={{ color: '#68758b' }}>
                Use the Change Email section below to update your email with OTP verification.
              </small>
            </label>
            <label>
              Phone Number
              <input
                type="tel"
                value={draft.phone || ''}
                onChange={e => setDraft(prev => ({ ...prev, phone: e.target.value }))}
              />
            </label>
            <label>
              Address
              <input
                type="text"
                value={draft.address || ''}
                onChange={e => setDraft(prev => ({ ...prev, address: e.target.value }))}
              />
            </label>
            <label style={{ gridColumn: '1 / -1' }}>
              Personal Details
              <input
                type="text"
                value={draft.bio || ''}
                onChange={e => setDraft(prev => ({ ...prev, bio: e.target.value }))}
              />
            </label>
          </div>

          <div className="g-form-footer">
            <button className="g-button" type="submit" disabled={saving}>
              {saving ? 'Saving…' : 'Save Changes'}
            </button>
          </div>
        </form>
      </section>

      <section className="g-panel">
        <div className="g-panel-head">
          <div>
            <h2>Email Address &amp; Verification</h2>
            <p className="g-caption">
              Update your registered sign-in email securely using a one-time verification code sent to the new address.
            </p>
          </div>
          {!isDemo && !showChangeEmail && (
            <button
              type="button"
              className="g-button secondary"
              onClick={() => {
                setShowChangeEmail(true)
                setEmailChangeError('')
                setNewEmailInput('')
              }}
            >
              <Icon name="mail" size={16} />
              <span>Change Email</span>
            </button>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <span className="g-caption" style={{ display: 'block', marginBottom: 4 }}>Current Registered Email</span>
            <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              {currentEmail || 'Not set'}
              {isEmailVerified && <VerifiedBadge size={15} label="Email verified" />}
            </strong>
          </div>
          {pendingChange?.newEmail && (
            <a className="g-button" href="#school-settings/verify-email">
              Resume Pending Verification
            </a>
          )}
        </div>

        {isDemo && (
          <p className="g-caption" style={{ marginTop: 12 }}>
            Email changes are disabled for the shared demo workspace account.
          </p>
        )}

        {showChangeEmail && !isDemo && (
          <form className="g-form" onSubmit={handleRequestEmailChange} style={{ marginTop: 20, paddingTop: 20, borderTop: '1px solid var(--g-border)' }}>
            <div className="g-form-grid">
              <label style={{ gridColumn: '1 / -1' }}>
                New Email Address<span className="required-mark" aria-hidden="true">*</span>
                <input
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="new.email@example.com"
                  value={newEmailInput}
                  onChange={e => {
                    setNewEmailInput(e.target.value)
                    if (emailChangeError) setEmailChangeError('')
                  }}
                />
              </label>
            </div>
            <p className="g-caption">
              Your existing email ({currentEmail}) will remain active until the new address is verified with a 6-digit code.
            </p>
            {emailChangeError && (
              <p className="msg-banner msg-error" role="alert">{emailChangeError}</p>
            )}
            <div className="g-form-footer">
              <button
                type="button"
                className="g-button secondary"
                disabled={requestingOtp}
                onClick={() => {
                  setShowChangeEmail(false)
                  setEmailChangeError('')
                  setNewEmailInput('')
                }}
              >
                Cancel
              </button>
              <button type="submit" className="g-button" disabled={requestingOtp}>
                {requestingOtp ? 'Sending Verification Code…' : 'Send Verification Code'}
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  )
}
