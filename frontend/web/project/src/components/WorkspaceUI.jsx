import Icon from './Icon'
import './workspace-ui.css'

export function SectionHeader({ title, subtitle, actions, tabs, currentTab, onTabSelect }) {
  return (
    <>
      <header className="ws-page-header">
        <div className="ws-page-title-block">
          <h1>{title}</h1>
          {subtitle && <p className="ws-page-subtitle">{subtitle}</p>}
        </div>
        {actions && <div className="ws-page-actions">{actions}</div>}
      </header>

      {tabs && tabs.length > 0 && (
        <nav className="ws-subnav" aria-label={`${title} views`}>
          {tabs.map((tab) => {
            const active = currentTab === tab.id || currentTab === tab.href
            if (tab.href) {
              return (
                <a
                  key={tab.id || tab.href}
                  href={tab.href}
                  aria-current={active ? 'page' : undefined}
                >
                  {tab.icon && <Icon name={tab.icon} size={16} />}
                  <span>{tab.label}</span>
                </a>
              )
            }
            return (
              <button
                key={tab.id}
                type="button"
                aria-pressed={active}
                onClick={() => onTabSelect?.(tab.id)}
              >
                {tab.icon && <Icon name={tab.icon} size={16} />}
                <span>{tab.label}</span>
              </button>
            )
          })}
        </nav>
      )}
    </>
  )
}

export function VerifiedBadge({ size = 16, showLabel = false, label = 'Email verified' }) {
  return (
    <span
      className={`ws-verified-badge${showLabel ? ' with-label' : ''}`}
      title={label}
      aria-label={label}
      role="img"
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M12 2.25l2.38 1.72 2.94-.01.92 2.79 2.38 1.73-.9 2.8.9 2.8-2.38 1.73-.92 2.79-2.94-.01L12 21.75l-2.38-1.72-2.94.01-.92-2.79-2.38-1.73.9-2.8-.9-2.8 2.38-1.73.92-2.79 2.94.01L12 2.25z"
          fill="var(--color-primary)"
        />
        <path
          d="M8.5 12.2l2.3 2.3 4.7-4.8"
          stroke="#ffffff"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {showLabel && <span>Verified</span>}
    </span>
  )
}

export function LoadingState({ message = 'Loading…', compact = false }) {
  if (compact) {
    return (
      <div className="ws-state-inline" role="status" aria-live="polite">
        <span className="ws-spinner" aria-hidden="true" />
        <span>{message}</span>
      </div>
    )
  }
  return (
    <div className="ws-state-card" role="status" aria-live="polite">
      <span className="ws-spinner" aria-hidden="true" />
      <p>{message}</p>
    </div>
  )
}

export function ErrorState({ title = 'Unable to load data', message, onRetry }) {
  return (
    <div className="ws-state-card is-error" role="alert">
      <Icon name="alertCircle" size={24} />
      <h3>{title}</h3>
      {message && <p>{message}</p>}
      {onRetry && (
        <button type="button" className="g-button secondary" onClick={onRetry}>
          <Icon name="refresh" size={16} />
          <span>Retry</span>
        </button>
      )}
    </div>
  )
}

export function EmptyState({ icon = 'search', title, description, action }) {
  return (
    <div className="ws-state-card">
      <Icon name={icon} size={26} />
      <h3>{title}</h3>
      {description && <p>{description}</p>}
      {action && <div>{action}</div>}
    </div>
  )
}

export function StatusText({ status, tone }) {
  const normalized = String(status || '').toLowerCase()
  const resolved =
    tone ||
    (['paid', 'active', 'confirmed', 'completed', 'sent'].includes(normalized)
      ? 'good'
      : ['pending', 'partial', 'in_progress', 'in progress', 'upcoming'].includes(normalized)
        ? 'warn'
        : ['overdue', 'expired', 'failed', 'cancelled', 'no_show', 'no show'].includes(normalized)
          ? 'bad'
          : normalized === 'ongoing'
            ? 'accent'
            : '')
  return (
    <span className={`ws-status${resolved ? ` ${resolved}` : ''}`}>
      {status}
    </span>
  )
}
