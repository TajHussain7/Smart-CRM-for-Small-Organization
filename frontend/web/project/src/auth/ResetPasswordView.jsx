import { useState } from 'react'

export default function ResetPasswordView({
  email,
  passwordRules,
  onSubmitPassword,
  onBackToLogin,
  onRestart,
  Field,
  Icon,
  Spinner,
}) {
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showNew, setShowNew] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')
  const [completed, setCompleted] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    if (isLoading) return
    setError('')

    const unmetRule = passwordRules.find((rule) => !rule.test(newPassword))
    if (unmetRule) {
      setError(`Password requirement not met: ${unmetRule.label}.`)
      return
    }

    if (newPassword !== confirmPassword) {
      setError('Passwords do not match. Please re-enter them carefully.')
      return
    }

    setIsLoading(true)
    try {
      await onSubmitPassword(newPassword)
      setCompleted(true)
    } catch (err) {
      setError(err?.message || 'Unable to reset password. Your reset session may have expired.')
    } finally {
      setIsLoading(false)
    }
  }

  if (completed) {
    return (
      <section className="page card reset-success-card" aria-labelledby="reset-done-title">
        <div className="auth-success-icon" aria-hidden="true">✓</div>
        <p className="auth-kicker">ALL SET</p>
        <h1 id="reset-done-title">Password updated</h1>
        <p className="subtitle">
          Your password for <strong>{email}</strong> has been reset securely. You can now sign in with your new password.
        </p>

        <button type="button" className="primary auth-success-cta" onClick={onBackToLogin}>
          Continue to Sign In
          <Icon name="arrow" size={20} />
        </button>
      </section>
    )
  }

  return (
    <section className="page card reset-card" aria-labelledby="reset-title">
      <button type="button" className="auth-back-btn" onClick={onRestart}>
        <Icon name="back" size={16} />
        <span>Start over</span>
      </button>

      <div className="auth-step-pill">Step 3 of 3</div>
      <p className="auth-kicker">CREATE NEW PASSWORD</p>
      <h1 id="reset-title">Set a new password</h1>
      <p className="subtitle">
        Choose a strong new password for your account <strong>{email}</strong>.
      </p>

      <form onSubmit={handleSubmit} noValidate>
        <Field label="New Password" id="new-password" icon="lock">
          <input
            id="new-password"
            name="newPassword"
            type={showNew ? 'text' : 'password'}
            value={newPassword}
            onChange={(e) => {
              setNewPassword(e.target.value)
              if (error) setError('')
            }}
            placeholder="Create a strong password"
            autoComplete="new-password"
            required
          />
          <button
            type="button"
            className="password-toggle"
            aria-label={showNew ? 'Hide password' : 'Show password'}
            aria-pressed={showNew}
            onClick={() => setShowNew((prev) => !prev)}
          >
            <Icon name={showNew ? 'eyeOff' : 'eye'} size={18} />
          </button>
        </Field>

        <ul className="password-rules" aria-live="polite" aria-label="Password requirements">
          {passwordRules.map((rule) => {
            const met = rule.test(newPassword)
            return (
              <li key={rule.id} className={met ? 'is-met' : 'is-unmet'}>
                <span aria-hidden="true">{met ? '✓' : '○'}</span>
                <span>{rule.label}</span>
              </li>
            )
          })}
        </ul>

        <Field label="Confirm New Password" id="confirm-password" icon="lock">
          <input
            id="confirm-password"
            name="confirmPassword"
            type={showConfirm ? 'text' : 'password'}
            value={confirmPassword}
            onChange={(e) => {
              setConfirmPassword(e.target.value)
              if (error) setError('')
            }}
            placeholder="Re-enter your new password"
            autoComplete="new-password"
            required
          />
          <button
            type="button"
            className="password-toggle"
            aria-label={showConfirm ? 'Hide password' : 'Show password'}
            aria-pressed={showConfirm}
            onClick={() => setShowConfirm((prev) => !prev)}
          >
            <Icon name={showConfirm ? 'eyeOff' : 'eye'} size={18} />
          </button>
        </Field>

        <button className="primary" type="submit" disabled={isLoading}>
          {isLoading ? 'Updating password…' : 'Update Password'}
          {isLoading ? <Spinner /> : <Icon name="arrow" size={20} />}
        </button>
      </form>

      {error && <p className="notice error" role="alert">{error}</p>}
    </section>
  )
}
