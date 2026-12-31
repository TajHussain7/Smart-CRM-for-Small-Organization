import { useState, useRef, useEffect } from 'react'
import Icon from './Icon'
import AiChatbotLogo from './AiChatbotLogo'
import { askCrmAssistant } from '../api/ai.js'
import './ai-assistant.css'

const PROMPT_CARDS = [
  {
    icon: 'wallet',
    title: 'Pending fees',
    prompt: 'Which invoices are pending or overdue?',
  },
  {
    icon: 'users',
    title: 'Student statistics',
    prompt: 'Give me a workspace overview',
  },
  {
    icon: 'calendar',
    title: "Today's sessions",
    prompt: "Show today's class schedule and gym sessions",
  },
  {
    icon: 'trend',
    title: 'Revenue reports',
    prompt: 'How much fee revenue did we collect this month and what is still pending?',
  },
]

/**
 * Safe, lightweight inline Markdown renderer (no dangerouslySetInnerHTML).
 * Supports **bold**, *italic*, and `code`.
 */
function renderInline(text, keyPrefix) {
  const nodes = []
  const pattern = /(\*\*[^*]+\*\*|\*[^*\n]+\*|`[^`]+`)/g
  let lastIndex = 0
  let match
  let idx = 0

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index))
    }
    const token = match[0]
    if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push(<strong key={`${keyPrefix}-b-${idx++}`}>{token.slice(2, -2)}</strong>)
    } else if (token.startsWith('*') && token.endsWith('*')) {
      nodes.push(<em key={`${keyPrefix}-i-${idx++}`}>{token.slice(1, -1)}</em>)
    } else if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(<code key={`${keyPrefix}-c-${idx++}`}>{token.slice(1, -1)}</code>)
    }
    lastIndex = pattern.lastIndex
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex))
  }
  return nodes
}

/**
 * Renders formatted Markdown blocks (paragraphs, bullet lists, numbered lists).
 */
function FormattedMessage({ content }) {
  const lines = String(content || '').replace(/\r\n/g, '\n').split('\n')
  const blocks = []
  let listType = null
  let listItems = []

  function flushList() {
    if (!listItems.length) return
    const key = `list-${blocks.length}`
    if (listType === 'ol') {
      blocks.push(
        <ol key={key}>
          {listItems.map((item, i) => (
            <li key={`${key}-${i}`}>{renderInline(item, `${key}-${i}`)}</li>
          ))}
        </ol>
      )
    } else {
      blocks.push(
        <ul key={key}>
          {listItems.map((item, i) => (
            <li key={`${key}-${i}`}>{renderInline(item, `${key}-${i}`)}</li>
          ))}
        </ul>
      )
    }
    listType = null
    listItems = []
  }

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i].trim()
    if (!raw) {
      flushList()
      continue
    }

    const bulletMatch = raw.match(/^(?:[-*•])\s+(.*)$/)
    const orderedMatch = raw.match(/^\d+\.\s+(.*)$/)

    if (bulletMatch) {
      if (listType !== 'ul') {
        flushList()
        listType = 'ul'
      }
      listItems.push(bulletMatch[1])
      continue
    }

    if (orderedMatch) {
      if (listType !== 'ol') {
        flushList()
        listType = 'ol'
      }
      listItems.push(orderedMatch[1])
      continue
    }

    flushList()
    blocks.push(
      <p key={`p-${blocks.length}`}>{renderInline(raw.replace(/^#{1,3}\s+/, ''), `p-${i}`)}</p>
    )
  }

  flushList()

  return <div className="ai-md">{blocks}</div>
}

export default function AiAssistantDrawer() {
  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [justFinished, setJustFinished] = useState(false)
  const [error, setError] = useState('')

  const listEndRef = useRef(null)
  const inputRef = useRef(null)
  const nextIdRef = useRef(1)
  const doneTimerRef = useRef(null)

  useEffect(() => {
    if (open) {
      inputRef.current?.focus()
    }
  }, [open])

  useEffect(() => {
    return () => {
      if (doneTimerRef.current) clearTimeout(doneTimerRef.current)
    }
  }, [])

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
    setJustFinished(false)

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

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${nextIdRef.current++}`,
          role: 'assistant',
          content: data?.reply || 'No response received.',
          links: Array.isArray(data?.links) ? data.links : [],
        },
      ])

      setJustFinished(true)
      if (doneTimerRef.current) clearTimeout(doneTimerRef.current)
      doneTimerRef.current = setTimeout(() => setJustFinished(false), 1800)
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

  const headerLogoState = loading ? 'thinking' : justFinished ? 'done' : 'chatbot'

  return (
    <>
      {!open && (
        <button
          type="button"
          className="ai-fab-logo"
          aria-label="Open AI Assistant"
          onClick={() => setOpen(true)}
        >
          <AiChatbotLogo size={54} state="idle" idPrefix="ai-fab" />
          <span className="ai-fab-tooltip">Ask AI</span>
        </button>
      )}

      <div
        className={`ai-backdrop${open ? ' open' : ''}`}
        aria-hidden="true"
        onClick={() => setOpen(false)}
      />

      <aside
        className={`ai-drawer${open ? ' open' : ''}`}
        aria-label="AI Assistant"
        aria-hidden={!open}
      >
        <header className="ai-drawer-header">
          <div className="ai-header-brand">
            <AiChatbotLogo size={38} state={headerLogoState} idPrefix="ai-hdr" />
            <div>
              <h2>AI Assistant</h2>
              <span className="ai-online-row">
                <span className="ai-online-dot" aria-hidden="true" />
                Online
              </span>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            {messages.length > 0 && (
              <button
                type="button"
                className="ai-icon-btn"
                title="New chat"
                aria-label="New chat"
                onClick={() => { setMessages([]); setError(''); setJustFinished(false) }}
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
            <div className="ai-welcome">
              <AiChatbotLogo size={76} state="chatbot" idPrefix="ai-welcome" />
              <p className="ai-welcome-sub">Ask me anything about your workspace data.</p>
              <h3 className="ai-welcome-heading">What would you like to know?</h3>
              <div className="ai-card-grid">
                {PROMPT_CARDS.map((card) => (
                  <button
                    key={card.title}
                    type="button"
                    className="ai-prompt-card"
                    onClick={() => sendMessage(card.prompt)}
                    disabled={loading}
                  >
                    <span className="ai-prompt-card-icon">
                      <Icon name={card.icon} size={18} />
                    </span>
                    <span className="ai-prompt-card-title">{card.title}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <div key={msg.id} className={`ai-msg ${msg.role}`}>
                <div className="ai-bubble">
                  {msg.role === 'assistant' ? (
                    <FormattedMessage content={msg.content} />
                  ) : (
                    msg.content
                  )}
                </div>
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
              </div>
            ))
          )}

          {loading && (
            <div className="ai-msg assistant">
              <div className="ai-bubble ai-thinking-bubble">
                <AiChatbotLogo size={30} state="thinking" idPrefix="ai-think" />
                <span>Thinking…</span>
              </div>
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
          <form className="ai-composer" onSubmit={handleSubmit}>
            <textarea
              ref={inputRef}
              className="ai-input"
              rows={2}
              maxLength={800}
              placeholder="Ask anything about your data..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              disabled={loading}
              aria-label="Ask anything about your data"
            />
            <div className="ai-composer-actions">
              <span className="ai-char-count">{input.length}/800</span>
              <button
                type="submit"
                className="ai-send-icon-btn"
                aria-label="Send message"
                disabled={loading || !input.trim()}
              >
                <Icon name="arrow" size={16} />
              </button>
            </div>
          </form>
        </footer>
      </aside>
    </>
  )
}
