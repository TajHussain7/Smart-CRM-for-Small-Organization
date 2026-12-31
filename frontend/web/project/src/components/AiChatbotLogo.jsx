import './ai-chatbot-logo.css'

/**
 * Animated Smart CRM logo -> AI Chatbot emblem.
 *
 * states:
 * - "idle": original CRM logo (pen idle); hover smoothly morphs pen -> chat bubble with glow
 * - "chatbot": chat bubble active (header / welcome emblem)
 * - "active": glowing open/clicked state
 * - "thinking": animated typing dots inside chat bubble + glowing curve
 * - "done": brief checkmark inside chat bubble
 */
export default function AiChatbotLogo({
  size = 56,
  state = 'idle',
  className = '',
  idPrefix = 'ai-crm',
}) {
  const stateClass =
    state === 'thinking'
      ? 'is-thinking'
      : state === 'done'
        ? 'is-done'
        : state === 'active'
          ? 'is-active'
          : state === 'chatbot'
            ? 'is-chatbot'
            : ''

  return (
    <span
      className={`ai-logo ${stateClass}${className ? ` ${className}` : ''}`}
      style={{ '--ai-logo-size': `${size}px` }}
      aria-hidden="true"
    >
      <span className="ai-logo-halo" />
      <svg
        className="ai-logo-svg"
        viewBox="0 0 120 120"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <linearGradient id={`${idPrefix}-arc`} x1="18" y1="14" x2="88" y2="108" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#0f3b8c" />
            <stop offset="55%" stopColor="#0b2a66" />
            <stop offset="100%" stopColor="#1d4ed8" />
          </linearGradient>
          <linearGradient id={`${idPrefix}-accent`} x1="12" y1="74" x2="104" y2="54" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#0284c7" />
            <stop offset="55%" stopColor="#0e7ae6" />
            <stop offset="100%" stopColor="#38bdf8" />
          </linearGradient>
          <linearGradient id={`${idPrefix}-bubble`} x1="72" y1="34" x2="112" y2="76" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#38bdf8" />
            <stop offset="100%" stopColor="#1d4ed8" />
          </linearGradient>
        </defs>

        {/* Outer C arc (CRM brand identity) */}
        <path
          className="ai-logo-arc"
          d="M84 27.5C75.9 20.3 65.3 16 53.6 16C28.4 16 8 36.4 8 61.6C8 86.8 28.4 107.2 53.6 107.2C66.4 107.2 78 102 86.3 93.6"
          stroke={`url(#${idPrefix}-arc)`}
          strokeWidth="13.5"
          strokeLinecap="round"
        />

        {/* Graduation cap */}
        <path d="M55 29L35 37.5L55 46L75 37.5L55 29Z" fill="#0b2a66" />
        <path
          d="M69 40.5V50.5"
          stroke="#0e7ae6"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <circle cx="69" cy="52" r="2.2" fill="#0e7ae6" />

        {/* Center student */}
        <circle cx="55" cy="51.5" r="7" fill="#0b2a66" />
        <path
          d="M42 70.5C42 63.3 47.8 59.5 55 59.5C62.2 59.5 68 63.3 68 70.5V73H42V70.5Z"
          fill="#0b2a66"
        />

        {/* Left student */}
        <circle cx="37.5" cy="56" r="5.3" fill="#0e7ae6" />
        <path
          d="M28.5 72C28.5 66.8 32.5 63.5 37.5 63.5C40.1 63.5 42.3 64.4 43.9 66C41.8 68.1 40.8 70.6 40.8 73H28.5V72Z"
          fill="#0e7ae6"
        />

        {/* Right student */}
        <circle cx="72.5" cy="56" r="5.3" fill="#0e7ae6" />
        <path
          d="M66.1 66C67.7 64.4 69.9 63.5 72.5 63.5C77.5 63.5 81.5 66.8 81.5 72V73H69.2C69.2 70.6 68.2 68.1 66.1 66Z"
          fill="#0e7ae6"
        />

        {/* Open book */}
        <path
          d="M28 73.5C37 72 46.5 73.5 54 78.5V88.5C46.5 83.5 37 82 28 83.5V73.5Z"
          fill="#0e7ae6"
        />
        <path
          d="M82 73.5C73 72 63.5 73.5 56 78.5V88.5C63.5 83.5 73 82 82 83.5V73.5Z"
          fill="#0e7ae6"
        />

        {/* Dynamic swoosh curve linking C to pen / chat bubble */}
        <path
          className="ai-logo-curve"
          d="M12.5 73.5C15.5 92.5 36.5 101 58.5 95C71.5 91.4 81.5 83.5 89 74.5"
          stroke={`url(#${idPrefix}-accent)`}
          strokeWidth="4.8"
          strokeLinecap="round"
        />

        {/* Idle state: CRM Pen nib */}
        <g className="ai-logo-pen">
          <path
            d="M88.5 72.5L96.5 58L108.5 65.5L95.5 77.5L88.5 72.5Z"
            fill="#0b2a66"
            stroke="#e0f2fe"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <path
            d="M95 60.5L106 67.5"
            stroke="#38bdf8"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <circle cx="96" cy="70" r="1.8" fill="#38bdf8" />
        </g>

        {/* Active/Chatbot state: AI Chat Bubble */}
        <g className="ai-logo-bubble">
          <path
            d="M92.5 36C104.4 36 114 44.3 114 54.6C114 64.9 104.4 73.2 92.5 73.2C88.7 73.2 85.1 72.3 82 70.8L74.5 73.8L77.3 66.8C73.3 63.5 71 59.3 71 54.6C71 44.3 80.6 36 92.5 36Z"
            fill={`url(#${idPrefix}-bubble)`}
            stroke="#e0f2fe"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <g className="ai-logo-dots-group">
            <circle className="ai-logo-dot" cx="84.5" cy="54.6" r="2.7" fill="#ffffff" />
            <circle className="ai-logo-dot" cx="92.5" cy="54.6" r="2.7" fill="#ffffff" />
            <circle className="ai-logo-dot" cx="100.5" cy="54.6" r="2.7" fill="#ffffff" />
          </g>
          <path
            className="ai-logo-check"
            d="M84.5 55L90.2 60.6L101.2 48.6"
            stroke="#ffffff"
            strokeWidth="3.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        </g>

        {/* AI Sparkles */}
        <g className="ai-logo-sparkles">
          <path
            d="M104 20L105.7 25.3L111 27L105.7 28.7L104 34L102.3 28.7L97 27L102.3 25.3L104 20Z"
            fill="#38bdf8"
          />
          <path
            d="M91 14L92 17L95 18L92 19L91 22L90 19L87 18L90 17L91 14Z"
            fill="#60a5fa"
          />
        </g>
      </svg>
    </span>
  )
}
