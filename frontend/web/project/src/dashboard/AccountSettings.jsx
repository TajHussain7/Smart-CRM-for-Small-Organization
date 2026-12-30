import { useAccount, saveAccount, clearAccount } from '../account-store'
import ThemePicker from '../components/ThemePicker'
import Icon from '../components/Icon'
import { SectionHeader, VerifiedBadge } from '../components/WorkspaceUI'
import { useState, useEffect } from 'react'
import { useAuth, clearAuthSession, setAuthSession } from '../auth-store.js'
import { logout, getProfile, updateProfile } from '../api/auth.js'
export default function AccountSettings({ onLogout }) {
  const account = useAccount()
  const auth = useAuth()
  const isEmailVerified = auth.user?.isEmailVerified === true

  const initialName =
    (account.name && account.name !== 'School Admin' ? account.name : '') ||
    auth.user?.name ||
    account.name ||
    ''
  const initialEmail = account.email || auth.user?.email || ''

  const [draft, setDraft] = useState({
    ...account,
    name: initialName,
    email: initialEmail,
  })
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
      })
      .catch(() => {})
    return () => { active = false }
  }, [])
  const authEmail = (auth.user?.email || '').trim().toLowerCase()
  const isDraftEmailVerified =
    isEmailVerified &&
    Boolean(authEmail) &&
    (draft.email || '').trim().toLowerCase() === authEmail
  const [notice, setNotice] = useState('')
  const [saving, setSaving] = useState(false)

  function handleLogout() {
    clearAccount()
    clearAuthSession()
    if (onLogout) {
      onLogout()
    } else {
      logout()
    }
  }

   async function handleSubmit(e) {
    e.preventDefault()
    setSaving(true)
    setNotice('')
    try {
      const p = await updateProfile({
        name: draft.name,
        phone: draft.phone || '',
        address: draft.address || '',
        bio: draft.bio || '',
      })
      const err = saveAccount({ ...draft, name: p.name, email: p.email })
      if (err) {
        setNotice(err)
      } else {
        setAuthSession({ ...auth.user, name: p.name }, auth.workspace)
        setNotice('Profile saved successfully.')
      }
    } catch (error) {
      setNotice(error?.message || 'Unable to save profile.')
    } finally {
      setSaving(false)
    }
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
        actions={
          <button type="button" className="g-button secondary" onClick={handleLogout}>
            <Icon name="logout" size={16} />
            <span>Log Out</span>
          </button>
        }
      />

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
          <p>{draft.email || auth.user?.email || 'No email on file'} · {auth.workspace?.name || 'Smart CRM Workspace'}</p>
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
                  setNotice('Choose a PNG, JPEG or WebP image under 5 MB.')
                  return
                }
                const reader = new FileReader()
                reader.onload = () => setDraft(prev => ({ ...prev, photo: reader.result }))
                reader.onerror = () => setNotice('Unable to read image.')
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
                Email Address
                {isDraftEmailVerified && <VerifiedBadge size={14} label="Email verified" />}
              </span>
                            <input
                type="email"
                value={draft.email || ''}
                readOnly={isEmailVerified}
                title={isEmailVerified ? 'Verified email cannot be changed' : undefined}
                style={isEmailVerified ? { opacity: 0.7, cursor: 'not-allowed' } : undefined}
                onChange={e => setDraft(prev => ({ ...prev, email: e.target.value }))}
              />
              {isEmailVerified && (
                <small style={{ color: '#68758b' }}>Verified email cannot be changed.</small>
              )}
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

          {notice && (
            <p
              role="status"
              className={`msg-banner ${/success/i.test(notice) ? 'msg-success' : 'msg-warning'}`}
            >
              {notice}
            </p>
          )}

          <div className="g-form-footer">
            <button className="g-button" type="submit" disabled={saving}>
              {saving ? 'Saving…' : 'Save Changes'}
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}
