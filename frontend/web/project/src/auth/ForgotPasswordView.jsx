import { useState } from 'react'

export default function ForgotPasswordView({
  initialEmail = '',
  onSubmitEmail,
  onBack,
  Field,
  Icon,
  Spinner,
}) {
  const [email, setEmail] = useState(initialEmail)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(event) {
    event.preventDefault()
    if (isLoading) return

    const trimmed = email.trim()
    setError('')

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setError('Please enter a valid email address.')
      return
    }

    setIsLoading(true)
    try {
      const result = await onSubmitEmail(trimmed)
      return result
    } catch (err) {
      setError(err?.message || 'Unable to process your request right now. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <section className="page card forgot-card" aria-labelledby="forgot-title">
      <button type="button" className="auth-back-btn" onClick={onBack}>
        <Icon name="back" size={16} />
        <span>Back to sign in</span>
      </button>

      <div className="auth-step-pill">Step 1 of 3</div>
      <p className="auth-kicker">PASSWORD RECOVERY</p>
      <h1 id="forgot-title">Forgot your password?</h1>
      <p className="subtitle">
        Enter the email address associated with your workspace and we&apos;ll send you a 6-digit code to reset your password.
      </p>

      <form onSubmit={handleSubmit} noValidate>
        <Field
          label="Email Address"
          id="forgot-email"
          icon="mail"
          type="email"
          placeholder="name@school.edu"
          autoComplete="email"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value)
            if (error) setError('')
          }}
        />

        <button className="primary" type="submit" disabled={isLoading}>
          {isLoading ? 'Sending code…' : 'Send Verification Code'}
          {isLoading ? <Spinner /> : <Icon name="arrow" size={20} />}
        </button>
      </form>

      {error && <p className="notice error" role="alert">{error}</p>}

      <p className="footer">
        Remembered your password? <a href="#login">Return to login</a>
      </p>
    </section>
  )
}
