import { useRef } from 'react'

/**
 * Accessible 6-digit OTP input with individual boxes, paste support,
 * keyboard navigation, and mobile numeric keypad hints.
 */
export default function OtpInput({ value, onChange, disabled = false, length = 6, error = false }) {
  const inputsRef = useRef([])
  const digits = Array.from({ length }, (_, idx) => value[idx] || '')

  function focusIndex(index) {
    const target = inputsRef.current[Math.max(0, Math.min(length - 1, index))]
    if (target) target.focus()
  }

  function updateValue(nextDigits) {
    const cleaned = nextDigits.join('').replace(/\D/g, '').slice(0, length)
    onChange(cleaned)
  }

  function handleChange(index, event) {
    const raw = event.target.value.replace(/\D/g, '')
    if (!raw) {
      const next = [...digits]
      next[index] = ''
      updateValue(next)
      return
    }

    // Handle autofill or multi-character paste typed into a single input
    if (raw.length > 1) {
      const next = [...digits]
      raw.split('').forEach((char, offset) => {
        if (index + offset < length) next[index + offset] = char
      })
      updateValue(next)
      focusIndex(Math.min(index + raw.length, length - 1))
      return
    }

    const next = [...digits]
    next[index] = raw
    updateValue(next)
    if (index < length - 1) focusIndex(index + 1)
  }

  function handleKeyDown(index, event) {
    if (event.key === 'Backspace') {
      if (digits[index]) {
        const next = [...digits]
        next[index] = ''
        updateValue(next)
      } else if (index > 0) {
        const next = [...digits]
        next[index - 1] = ''
        updateValue(next)
        focusIndex(index - 1)
      }
      event.preventDefault()
    } else if (event.key === 'ArrowLeft' && index > 0) {
      focusIndex(index - 1)
      event.preventDefault()
    } else if (event.key === 'ArrowRight' && index < length - 1) {
      focusIndex(index + 1)
      event.preventDefault()
    }
  }

  function handlePaste(event) {
    event.preventDefault()
    const pasted = (event.clipboardData?.getData('text') || '').replace(/\D/g, '').slice(0, length)
    if (!pasted) return
    onChange(pasted)
    focusIndex(Math.min(pasted.length, length - 1))
  }

  return (
    <div
      className={`otp-grid ${error ? 'has-error' : ''}`}
      role="group"
      aria-label={`Enter ${length}-digit verification code`}
      onPaste={handlePaste}
    >
      {digits.map((digit, index) => (
        <input
          key={index}
          ref={(el) => {
            inputsRef.current[index] = el
          }}
          type="text"
          inputMode="numeric"
          pattern="\d*"
          maxLength={index === 0 ? length : 1}
          autoComplete={index === 0 ? 'one-time-code' : 'off'}
          aria-label={`Digit ${index + 1} of ${length}`}
          className={`otp-box ${digit ? 'is-filled' : ''}`}
          value={digit}
          disabled={disabled}
          onChange={(e) => handleChange(index, e)}
          onKeyDown={(e) => handleKeyDown(index, e)}
          onFocus={(e) => e.target.select()}
          autoFocus={index === 0}
        />
      ))}
    </div>
  )
}
