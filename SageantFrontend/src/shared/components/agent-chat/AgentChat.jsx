import { useEffect, useRef, useState } from 'react'
import { askAgent } from '@/shared/lib/agent.js'
import Icon from '@/shared/components/Icon.jsx'
import Busy from '@/shared/components/Busy.jsx'
import { Notice } from '@/shared/components/form/FormParts.jsx'
import './AgentChat.css'

const MAX_CHARS = 4000 // same limit as the agent

// Starting points for an empty chat (the agent asks for anything missing).
const SUGGESTIONS = ['Show pending orders', 'Which products are out of stock?', 'Create a new order']

// Only the agent's own messages are shown as they are; anything else means it can't be reached.
function errorText(err) {
  if ([400, 401, 502].includes(err.status)) return err.message
  return "Can't reach the assistant right now. Make sure the agent service is running, then try again."
}

// Floating "Ask Sageant" chat, on every signed-in page (rendered once by ShellFrame).
export default function AgentChat() {
  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState([]) // [{ role: 'user' | 'assistant', content }]
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const fab = useRef(null)
  const input = useRef(null)
  const log = useRef(null)

  // Opening moves focus to the message box; Esc closes and returns focus to the button.
  useEffect(() => {
    if (!open) return
    input.current?.focus()
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setOpen(false)
        fab.current?.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open])

  // Keep the newest message in view.
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight
  }, [messages, busy, error, open])

  async function send(chat) {
    setMessages(chat)
    setBusy(true)
    setError('')
    try {
      const reply = await askAgent(chat)
      setMessages([...chat, { role: 'assistant', content: reply || 'Done.' }])
    } catch (err) {
      setError(errorText(err))
    } finally {
      setBusy(false)
      input.current?.focus()
    }
  }

  function submit(text) {
    const content = text.trim()
    if (!content || busy) return
    setDraft('')
    send([...messages, { role: 'user', content }])
  }

  function onKeyDown(e) {
    // Enter sends, Shift+Enter starts a new line
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault()
      submit(draft)
    }
  }

  function newChat() {
    setMessages([])
    setError('')
    setDraft('')
    input.current?.focus()
  }

  // After a failed send the last message is the person's; retry sends the same chat again.
  const canRetry = error && messages.at(-1)?.role === 'user'

  return (
    <>
      {open && (
        <section id="agent-chat" className="agent-panel" role="dialog" aria-label="Ask Sageant">
          <header className="agent-head">
            <span className="agent-head-mark" aria-hidden="true">
              <Icon name="agents" />
            </span>
            <div className="agent-head-text">
              <h2>Ask Sageant</h2>
              <p>Orders and products, using your access</p>
            </div>
            {messages.length > 0 && (
              <button type="button" className="btn btn-quiet btn-small" onClick={newChat} disabled={busy}>
                New chat
              </button>
            )}
            <button
              type="button"
              className="agent-icon-btn"
              aria-label="Close chat"
              onClick={() => {
                setOpen(false)
                fab.current?.focus()
              }}
            >
              <Icon name="close" />
            </button>
          </header>

          <div ref={log} className="agent-log" role="log" aria-live="polite" aria-busy={busy}>
            {messages.length === 0 ? (
              <div className="agent-empty">
                <p>
                  Ask about your orders and products, or create an order. Sageant asks for anything it
                  needs before creating.
                </p>
                <ul className="agent-suggestions">
                  {SUGGESTIONS.map((s) => (
                    <li key={s}>
                      <button type="button" className="agent-suggestion" onClick={() => submit(s)}>
                        {s}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              messages.map((m, i) => (
                <div key={i} className={`agent-msg agent-msg--${m.role}`}>
                  <span className="agent-sr">{m.role === 'user' ? 'You:' : 'Sageant:'}</span>
                  {m.content}
                </div>
              ))
            )}

            {busy && (
              <div className="agent-msg agent-msg--assistant agent-msg--busy">
                <Busy>Thinking</Busy>
              </div>
            )}

            {error && (
              <div className="agent-error">
                <Notice kind="error">{error}</Notice>
                {canRetry && (
                  <button type="button" className="btn btn-outline btn-small" onClick={() => send(messages)}>
                    Try again
                  </button>
                )}
              </div>
            )}
          </div>

          <form
            className="agent-compose"
            onSubmit={(e) => {
              e.preventDefault()
              submit(draft)
            }}
          >
            <label htmlFor="agent-input" className="agent-sr">
              Message
            </label>
            <textarea
              id="agent-input"
              ref={input}
              rows={1}
              value={draft}
              maxLength={MAX_CHARS}
              placeholder="Ask about orders or products"
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={onKeyDown}
            />
            <button
              type="submit"
              className="btn btn-primary agent-send"
              aria-label="Send"
              disabled={busy || !draft.trim()}
            >
              <Icon name="arrow" />
            </button>
          </form>
        </section>
      )}

      <button
        ref={fab}
        type="button"
        className={`agent-fab${open ? ' is-open' : ''}`}
        aria-label={open ? 'Close Ask Sageant' : 'Ask Sageant'}
        aria-expanded={open}
        aria-controls="agent-chat"
        onClick={() => setOpen((o) => !o)}
      >
        <Icon name={open ? 'close' : 'agents'} />
      </button>
    </>
  )
}
