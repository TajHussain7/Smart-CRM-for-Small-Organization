import { useEffect, useState } from 'react'
import OtpInput from './OtpInput'

function formatCountdown(totalSeconds) {
  const safe = Math.max(0, Math.floor(totalSeconds))
  const mins = Math.floor(safe / 60)
  const secs = safe % 60
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
}

function maskEmailAddress(email) {
  if (!email || !email.includes('@')) return email
  const [local, domain] = email.split('@')
  if (local.length <= 2) return `${local[0] || '*'}***@${domain}`
  return `${local.slice(0, 2)}${'*'.repeat(Math.min(4, local.length - 2))}@${domain}`
}

/**
 * Shared OTP verification screen used for both registration verification
 * and password-reset OTP verification.
 */
export default function OtpVerificationView({
  kicker,
  title,
  subtitle,
  email,
  submitLabel = 'Verify Code',
  initialExpirySeconds = 600,
  initialCooldownSeconds = 60,
  onVerify,
  onResend,
  onBack,
  backLabel = 'Back',
  Icon,
  Spinner,
  stepLabel,
}) {
  const [otp, setOtp] = useState('')
  const [expiryLeft, setExpiryLeft] = useState(initialExpirySeconds)
  const [cooldownLeft, setCooldownLeft] = useState(initialCooldownSeconds)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isResending, setIsResending] = useState(false)
  const [error, setError] = useState('')
  const [successMsg, setSuccessMsg] = useState('')
  const [infoMsg, setInfoMsg] = useState('')

  const hasActiveTimer = expiryLeft > 0 || cooldownLeft > 0

  useEffect(() => {
    if (!hasActiveTimer) return undefined
    const timer = window.setInterval(() => {
      setExpiryLeft((prev) => (prev > 0 ? prev - 1 : 0))
      setCooldownLeft((prev) => (prev > 0 ? prev - 1 : 0))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [hasActiveTimer])

  const isExpired = expiryLeft <= 0
  const isComplete = otp.length === 6

  async function handleSubmit(event) {
    event.preventDefault()
    if (isSubmitting || isResending) return

    setError('')
    setSuccessMsg('')
    setInfoMsg('')

    if (isExpired) {
      setError('This verification code has expired. Please request a new code.')
      return
    }

    if (!isComplete) {
      setError('Please enter the complete 6-digit verification code.')
      return
    }

    setIsSubmitting(true)
    try {
      await onVerify(otp)
    } catch (err) {
      const code = err?.code
      if (code === 'OTP_EXPIRED') {
        setExpiryLeft(0)
      }
      if (code === 'OTP_MAX_ATTEMPTS') {
        setOtp('')
      }
      setError(err?.message || 'Unable to verify the code. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleResend() {
    if (isResending || isSubmitting || cooldownLeft > 0) return

    setError('')
    setSuccessMsg('')
    setInfoMsg('')
    setIsResending(true)

    try {
      const result = await onResend()
      setOtp('')
      setExpiryLeft(result?.expiresInSeconds || initialExpirySeconds || 600)
      setCooldownLeft(result?.resendCooldownSeconds || 60)
      setSuccessMsg('A new 6-digit verification code has been sent to your email.')
    } catch (err) {
      if (err?.code === 'OTP_COOLDOWN' && err?.data?.retryAfterSeconds) {
        setCooldownLeft(err.data.retryAfterSeconds)
      }
      setError(err?.message || 'Could not resend the verification code. Please try again.')
    } finally {
      setIsResending(false)
    }
  }

  return (
    <section className="page card otp-card" aria-labelledby="otp-title">
      <button type="button" className="auth-back-btn" onClick={onBack}>
        <Icon name="back" size={16} />
        <span>{backLabel}</span>
      </button>

      {stepLabel && <div className="auth-step-pill">{stepLabel}</div>}
      <p className="auth-kicker">{kicker}</p>
      <h1 id="otp-title">{title}</h1>
      <p className="subtitle">
        {subtitle}{' '}
        {email && <strong className="auth-email-highlight">{maskEmailAddress(email)}</strong>}
      </p>

      <form onSubmit={handleSubmit} className="otp-form" noValidate>
        <div className="otp-timer-row" aria-live="polite">
          <span className={`otp-expiry-badge ${isExpired ? 'is-expired' : expiryLeft <= 60 ? 'is-warning' : ''}`}>
            {isExpired ? (
              'Code expired'
            ) : (
              <>
                Code expires in <strong>{formatCountdown(expiryLeft)}</strong>
              </>
            )}
          </span>
        </div>

        <OtpInput
          value={otp}
          onChange={(next) => {
            setOtp(next)
            if (error) setError('')
          }}
          disabled={isSubmitting || isResending || isExpired}
          error={Boolean(error)}
        />

        <p className="otp-helper-text">
          Didn&apos;t see the email? Check your spam or junk folder, or resend a new code below.
        </p>

        <button
          className="primary"
          type="submit"
          disabled={isSubmitting || isResending || isExpired || !isComplete}
        >
          {isSubmitting ? 'Verifying…' : submitLabel}
          {isSubmitting ? <Spinner /> : <Icon name="arrow" size={20} />}
        </button>

        <div className="otp-resend-row">
          <span>Didn&apos;t receive the code?</span>
          <button
            type="button"
            className="text-link otp-resend-btn"
            disabled={isResending || isSubmitting || cooldownLeft > 0}
            onClick={handleResend}
          >
            {isResending
              ? 'Sending…'
              : cooldownLeft > 0
                ? `Resend code in ${cooldownLeft}s`
                : 'Resend code'}
          </button>
        </div>
      </form>

      {error && <p className="notice error" role="alert">{error}</p>}
      {successMsg && !error && <p className="notice success" role="status">{successMsg}</p>}
      {infoMsg && !error && !successMsg && <p className="notice" role="status">{infoMsg}</p>}
    </section>
  )
}
