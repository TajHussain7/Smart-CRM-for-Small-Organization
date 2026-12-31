import { useState, useRef, useEffect } from 'react'
import Icon from './Icon'
import { askCrmAssistant } from '../api/ai.js'
import './ai-assistant.css'

const SUGGESTIONS = [
  'Give me a workspace overview',
  'Which invoices are overdue?',
  "Show today's attendance summary",
  'Any gym memberships expiring soon?',
  'Inactive barber clients (30+ days)',
  "Today's class schedule",
]

function formatProviderLabel(provider) {
  if (provider === 'gemini') return 'Gemini · Free Tier'
  if (provider === 'openrouter') return 'OpenRouter · Free'
  if (provider === 'groq') return 'Groq · Free'
  return 'Local · Free'
}

export default function AiAssistantDrawer() {
  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [activeProvider, setActiveProvider] = useState('local')

  const listEndRef = useRef(null)
  const inputRef = useRef(null)
  const nextIdRef = useRef(1)

  useEffect(() => {
    if (open) {
      inputRef.current?.focus()
    }
  }, [open])

  useEffect(() => {
    if (!open) return undefined
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open])

  useEffect(() => {
    if (open) {
      listEndRef.current?.scrollIntoView({ behavior: 'smooth' })
    }
  }, [messages, loading, open])

  async function sendMessage(textOverride) {
    const trimmed = (textOverride ?? input).trim()
    if (!trimmed || loading) return

    setError('')
    setInput('')

    const userMsg = {
      id: `u-${nextIdRef.current++}`,
      role: 'user',
      content: trimmed,
    }
    const historyPayload = messages
      .slice(-6)
      .map((m) => ({ role: m.role, content: m.content }))

    setMessages((prev) => [...prev, userMsg])
    setLoading(true)

    try {
      const data = await askCrmAssistant(trimmed, historyPayload)
      const provider = data?.provider || 'local'
      setActiveProvider(provider)

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${nextIdRef.current++}`,
          role: 'assistant',
          content: data?.reply || 'No response received.',
          links: Array.isArray(data?.links) ? data.links : [],
          provider,
          model: data?.model || '',
          notice: data?.notice || '',
        },
      ])
    } catch (err) {
      setError(err?.message || 'Unable to reach the assistant right now.')
    } finally {
      setLoading(false)
    }
  }

  function handleSubmit(event) {
    event.preventDefault()
    sendMessage()
  }

  function handleKeyDown(event) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      sendMessage()
    }
  }

  return (
    <>
      {!open && (
        <button
          type="button"
          className="ai-fab"
          aria-label="Open Ask Your CRM AI assistant"
          onClick={() => setOpen(true)}
        >
          <Icon name="sparkles" size={18} />
          <span>Ask AI</span>
        </button>
      )}

      <div
        className={`ai-backdrop${open ? ' open' : ''}`}
        aria-hidden="true"
        onClick={() => setOpen(false)}
      />

      <aside
        className={`ai-drawer${open ? ' open' : ''}`}
        aria-label="Ask Your CRM Assistant"
        aria-hidden={!open}
      >
        <header className="ai-drawer-header">
          <div>
            <div className="ai-drawer-title-row">
              <Icon name="sparkles" size={18} />
              <h2>Ask Your CRM</h2>
              <span className="ai-drawer-badge">{formatProviderLabel(activeProvider)}</span>
            </div>
            <p className="ai-drawer-subtitle">
              Read-only assistant · scoped to your workspace
            </p>
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            {messages.length > 0 && (
              <button
                type="button"
                className="ai-icon-btn"
                title="Clear conversation"
                aria-label="Clear conversation"
                onClick={() => { setMessages([]); setError('') }}
              >
                <Icon name="trash" size={16} />
              </button>
            )}
            <button
              type="button"
              className="ai-icon-btn"
              title="Close assistant"
              aria-label="Close assistant"
              onClick={() => setOpen(false)}
            >
              <Icon name="close" size={16} />
            </button>
          </div>
        </header>

        <div className="ai-drawer-body" role="log" aria-live="polite">
          {messages.length === 0 ? (
            <div className="ai-empty-state">
              <p>
                Ask questions in <strong>English</strong> or <strong>Roman Urdu</strong> about
                students, overdue fees, attendance, schedules, gym memberships, barber visits,
                or alerts.
              </p>
              <div className="ai-suggestions">
                {SUGGESTIONS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    className="ai-chip"
                    onClick={() => sendMessage(prompt)}
                    disabled={loading}
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <div key={msg.id} className={`ai-msg ${msg.role}`}>
                <div className="ai-bubble">{msg.content}</div>
                {msg.role === 'assistant' && msg.links?.length > 0 && (
                  <div className="ai-links">
                    {msg.links.map((link) => (
                      <a
                        key={link.href}
                        href={link.href}
                        className="ai-link-pill"
                        onClick={() => {
                          if (window.innerWidth <= 640) setOpen(false)
                        }}
                      >
                        {link.label} →
                      </a>
                    ))}
                  </div>
                )}
                {msg.role === 'assistant' && (
                  <div className="ai-msg-meta">
                    <span>{formatProviderLabel(msg.provider)}</span>
                    {msg.notice && <span className="ai-notice">· {msg.notice}</span>}
                  </div>
                )}
              </div>
            ))
          )}

          {loading && (
            <div className="ai-msg assistant">
              <div className="ai-bubble">Checking your workspace data…</div>
            </div>
          )}

          {error && (
            <div className="ai-error" role="alert">
              {error}
            </div>
          )}

          <div ref={listEndRef} />
        </div>

        <footer className="ai-drawer-footer">
          <form className="ai-form" onSubmit={handleSubmit}>
            <textarea
              ref={inputRef}
              className="ai-input"
              rows={1}
              maxLength={800}
              placeholder="Ask about fees, attendance, gym, barber…"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              disabled={loading}
              aria-label="Ask Your CRM question"
            />
            <button
              type="submit"
              className="ai-send-btn"
              disabled={loading || !input.trim()}
            >
              Send
            </button>
          </form>
          <div className="ai-footer-hint">
            <span>Read-only · No data is modified</span>
            <span>{input.length}/800</span>
          </div>
        </footer>
      </aside>
    </>
  )
}
