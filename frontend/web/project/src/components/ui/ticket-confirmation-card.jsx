import * as React from 'react'
import './ticket-confirmation-card.css'

// --- SVG Icons ---

const CheckCircleIcon = (props) => (
  <svg
    {...props}
    xmlns="http://www.w3.org/2000/svg"
    width="24"
    height="24"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
    <polyline points="22 4 12 14.01 9 11.01" />
  </svg>
)

const MastercardIcon = (props) => (
  <svg
    {...props}
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    width="36"
    height="24"
  >
    <circle cx="8" cy="12" r="7" fill="#EA001B"></circle>
    <circle cx="16" cy="12" r="7" fill="#F79E1B" fillOpacity="0.8"></circle>
  </svg>
)

// --- Helper Components ---

const DashedLine = () => (
  <div className="tcc-dashed-line" aria-hidden="true" />
)

const seededRandom = (s) => {
  const x = Math.sin(s) * 10000
  return x - Math.floor(x)
}

const Barcode = ({ value }) => {
  const hashCode = (s) =>
    String(s)
      .split('')
      .reduce((a, b) => {
        a = (a << 5) - a + b.charCodeAt(0)
        return a & a
      }, 0)
  const seed = hashCode(value)

  const bars = Array.from({ length: 60 }).map((_, index) => {
    const rand = seededRandom(seed + index)
    const width = rand > 0.7 ? 2.5 : 1.5
    return { width }
  })

  const spacing = 1.5
  const totalWidth = bars.reduce((acc, bar) => acc + bar.width + spacing, 0) - spacing
  const svgWidth = 250
  const svgHeight = 70
  let currentX = (svgWidth - totalWidth) / 2

  return (
    <div className="tcc-barcode-wrap">
      <svg
        xmlns="http://www.w3.org/2000/svg"
        width={svgWidth}
        height={svgHeight}
        viewBox={`0 0 ${svgWidth} ${svgHeight}`}
        aria-label={`Barcode for value ${value}`}
        className="tcc-barcode-svg"
      >
        {bars.map((bar, index) => {
          const x = currentX
          currentX += bar.width + spacing
          return (
            <rect
              key={index}
              x={x}
              y="10"
              width={bar.width}
              height="50"
            />
          )
        })}
      </svg>
      <p className="tcc-barcode-value">{value}</p>
    </div>
  )
}

const ConfettiExplosion = () => {
  const confettiCount = 100
  const colors = ['#ef4444', '#3b82f6', '#22c55e', '#eab308', '#8b5cf6', '#f97316']

  return (
    <div className="tcc-confetti-layer" aria-hidden="true">
      {Array.from({ length: confettiCount }).map((_, i) => (
        <div
          key={i}
          className="tcc-confetti-piece"
          style={{
            left: `${seededRandom(i * 11 + 1) * 100}%`,
            top: `${-20 + seededRandom(i * 17 + 2) * 10}%`,
            backgroundColor: colors[i % colors.length],
            transform: `rotate(${seededRandom(i * 23 + 3) * 360}deg)`,
            animation: `tcc-fall ${2.5 + seededRandom(i * 29 + 4) * 2.5}s ${seededRandom(i * 31 + 5) * 2}s linear forwards`,
          }}
        />
      ))}
    </div>
  )
}

// --- Main Ticket Component ---

const AnimatedTicket = React.forwardRef(
  (
    {
      className = '',
      ticketId,
      amount,
      date,
      cardHolder,
      last4Digits,
      barcodeValue,
      ...props
    },
    ref
  ) => {
    const [showConfetti, setShowConfetti] = React.useState(false)

    React.useEffect(() => {
      const mountTimer = setTimeout(() => setShowConfetti(true), 100)
      const unmountTimer = setTimeout(() => setShowConfetti(false), 6000)
      return () => {
        clearTimeout(mountTimer)
        clearTimeout(unmountTimer)
      }
    }, [])

    const formattedAmount = new Intl.NumberFormat('en-PK', {
      style: 'currency',
      currency: 'PKR',
    }).format(amount)

    const formattedDate = new Intl.DateTimeFormat('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    })
      .format(date)
      .replace(',', ' •')

    return (
      <>
        {showConfetti && <ConfettiExplosion />}
        <div
          ref={ref}
          className={`tcc-card${className ? ` ${className}` : ''}`}
          {...props}
        >
          {/* Ticket cut-out effect */}
          <div className="tcc-cutout tcc-cutout-left" />
          <div className="tcc-cutout tcc-cutout-right" />

          <div className="tcc-header">
            <div className="tcc-icon-badge">
              <CheckCircleIcon className="tcc-check-icon" />
            </div>
            <h1 className="tcc-title">Thank you!</h1>
            <p className="tcc-subtitle">
              Your ticket has been issued successfully
            </p>
          </div>

          <div className="tcc-body">
            <DashedLine />

            <div className="tcc-grid">
              <div>
                <p className="tcc-label">Ticket ID</p>
                <p className="tcc-ticket-id">{ticketId}</p>
              </div>
              <div className="tcc-grid-right">
                <p className="tcc-label">Amount</p>
                <p className="tcc-amount">{formattedAmount}</p>
              </div>
            </div>

            <div>
              <p className="tcc-label">Date &amp; Time</p>
              <p className="tcc-date">{formattedDate}</p>
            </div>

            <div className="tcc-holder-box">
              <MastercardIcon />
              <div>
                <p className="tcc-holder-name">{cardHolder}</p>
                <p className="tcc-last4">•••• {last4Digits}</p>
              </div>
            </div>

            <DashedLine />

            <Barcode value={barcodeValue} />
          </div>
        </div>
      </>
    )
  }
)

AnimatedTicket.displayName = 'AnimatedTicket'

export { AnimatedTicket }
