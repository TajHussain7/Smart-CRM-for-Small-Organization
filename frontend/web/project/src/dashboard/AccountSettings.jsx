import { useState } from 'react'
import { useAccount, saveAccount, clearAccount } from '../account-store'
import { useAuth, clearAuthSession } from '../auth-store.js'
import { logout } from '../api/auth.js'
import ThemePicker from '../components/ThemePicker'
import Icon from '../components/Icon'
import { SectionHeader, VerifiedBadge } from '../components/WorkspaceUI'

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

  function handleSubmit(e) {
    e.preventDefault()
    setSaving(true)
    const err = saveAccount(draft)
    setNotice(err || 'Profile saved successfully.')
    setSaving(false)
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
          <h2 id="theme-title">Color theme</h2>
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
                onChange={e => setDraft(prev => ({ ...prev, email: e.target.value }))}
              />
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
