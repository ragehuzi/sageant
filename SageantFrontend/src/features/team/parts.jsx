import { useEffect, useRef, useState } from 'react'
import Icon from '@/shared/components/Icon.jsx'
import { Link, navigate } from '@/shared/lib/nav.jsx'

// A one-time message carried from one page to the next ("Ali Khan added.").
// kind: 'success' (default), 'info' or 'error'. takeFlash() returns { text, kind } or null.
let flash = null
export function setFlash(text, kind = 'success') {
  flash = { text, kind }
}
export function takeFlash() {
  const message = flash
  flash = null
  return message
}

// "Last signed in 3 Mar 2026, 14:05" style dates in the person's own locale.
export function formatDate(value) {
  if (!value) return ''
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

// Case-insensitive "every word appears" filter for the small search boxes.
export function matches(query, ...fields) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  const text = fields.filter(Boolean).join(' ').toLowerCase()
  return words.every((w) => text.includes(w))
}

// A destructive action that asks once inline before it runs: "Delete" → "Delete? Yes / No".
export function ConfirmButton({ label, question, yes = 'Yes', onConfirm, disabled, title }) {
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)
  const yesRef = useRef(null)

  useEffect(() => {
    if (asking) yesRef.current?.focus()
  }, [asking])

  async function confirm() {
    setBusy(true)
    try {
      await onConfirm()
    } finally {
      setBusy(false)
      setAsking(false)
    }
  }

  if (!asking) {
    return (
      <button type="button" className="team-link-btn team-link-btn--danger" onClick={() => setAsking(true)} disabled={disabled} title={title}>
        {label}
      </button>
    )
  }

  return (
    <span className="team-confirm" role="group" aria-label={question}>
      <span className="team-confirm-q">{question}</span>
      <button ref={yesRef} type="button" className="team-link-btn team-link-btn--danger" onClick={confirm} disabled={busy}>
        {busy ? 'Working…' : yes}
      </button>
      <button type="button" className="team-link-btn" onClick={() => setAsking(false)} disabled={busy}>
        No
      </button>
    </span>
  )
}

// "⋮" button that opens a small menu of actions for one record.
// items: [{ label, icon, onSelect, danger?, confirm? }]. With `confirm` (a question),
// the first click asks inside the menu ("Deactivate Ali? Yes / No") before running.
export function MoreMenu({ label, items }) {
  const [open, setOpen] = useState(false)
  const [asking, setAsking] = useState(null) // index of the item waiting for Yes
  const [busy, setBusy] = useState(false)
  const wrap = useRef(null)
  const button = useRef(null)
  const list = useRef(null)

  function close(focusButton = true) {
    setOpen(false)
    setAsking(null)
    if (focusButton) button.current?.focus()
  }

  useEffect(() => {
    if (!open) return
    list.current?.querySelector('button:not(:disabled)')?.focus()
    const onDown = (e) => !wrap.current?.contains(e.target) && close(false)
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        close()
      }
    }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  // Focus the "Yes" button when a confirmation appears.
  useEffect(() => {
    if (asking != null) list.current?.querySelector('.team-more-yes')?.focus()
  }, [asking])

  function onListKey(e) {
    if (!['ArrowDown', 'ArrowUp'].includes(e.key)) return
    e.preventDefault()
    const btns = [...list.current.querySelectorAll('button:not(:disabled)')]
    const i = btns.indexOf(document.activeElement)
    btns[(i + (e.key === 'ArrowDown' ? 1 : -1) + btns.length) % btns.length]?.focus()
  }

  async function run(item) {
    setBusy(true)
    try {
      await item.onSelect()
    } finally {
      setBusy(false)
      close(false)
    }
  }

  if (!items.length) return null

  return (
    <div className="team-more" ref={wrap}>
      <button
        ref={button}
        type="button"
        className="team-more-btn"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => (open ? close() : setOpen(true))}
      >
        <Icon name="more" />
      </button>
      {open && (
        <div className="team-more-menu" role="menu" aria-label={label} ref={list} onKeyDown={onListKey}>
          {items.map((item, i) =>
            asking === i ? (
              <div key={item.label} className="team-more-confirm" role="group" aria-label={item.confirm}>
                <span>{item.confirm}</span>
                <div>
                  <button
                    type="button"
                    className="team-link-btn team-link-btn--danger team-more-yes"
                    onClick={() => run(item)}
                    disabled={busy}
                  >
                    {busy ? 'Working…' : 'Yes'}
                  </button>
                  <button type="button" className="team-link-btn" onClick={() => setAsking(null)} disabled={busy}>
                    No
                  </button>
                </div>
              </div>
            ) : (
              <button
                key={item.label}
                type="button"
                role="menuitem"
                className={`team-more-item${item.danger ? ' is-danger' : ''}`}
                onClick={() => (item.confirm ? setAsking(i) : run(item))}
              >
                {item.icon && <Icon name={item.icon} />}
                {item.label}
              </button>
            ),
          )}
        </div>
      )}
    </div>
  )
}

// A small search box above a list.
export function ListSearch({ value, onChange, label }) {
  return (
    <label className="team-search">
      <Icon name="search" />
      <span className="sr-only">{label}</span>
      <input type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={label} />
    </label>
  )
}

// Toolbar above every list: the count on the left, search on the right.
// (The "Create …" button sits under the page title, see TeamPage.)
export function ListHeader({ summary, query, onQuery, searchLabel, showSearch }) {
  if (!summary && !showSearch) return null
  return (
    <div className="team-list-head">
      <p className="team-list-count">{summary}</p>
      {showSearch && <ListSearch value={query} onChange={onQuery} label={searchLabel} />}
    </div>
  )
}

// "← All roles" link at the top of a create / edit page.
export function BackLink({ to, label }) {
  return (
    <Link to={to} className="team-back">
      <Icon name="arrow" className="team-back-icon" />
      {label}
    </Link>
  )
}

// Column headings above a list, like a business-app list view.
// Lines up with .team-lrow's grid: icon + name share the first heading.
export function ListColumns({ columns }) {
  return (
    <div className="team-lcols" aria-hidden="true">
      {columns.map((c, i) => (
        <span key={i}>{c}</span>
      ))}
    </div>
  )
}

// Clicking anywhere on a row opens the record (as in Odoo), except on its own links and buttons.
// Keyboard users use the name link in the row, so the row itself needs no focus.
export function openRow(to) {
  return (e) => {
    if (e.target.closest('a, button, input, label')) return
    if (window.getSelection()?.toString()) return // don't open while selecting text
    navigate(to)
  }
}

// ---------- Skeletons: the page's shape in grey while it loads the first time ----------
const Sk = ({ w, h = '0.875rem', r, className = '' }) => (
  <span className={`skeleton ${className}`} style={{ width: w, height: h, borderRadius: r }} />
)

export function UserCardsSkeleton({ count = 4 }) {
  return (
    <ul className="team-cards" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <li key={i}>
          <div className="team-ucard team-sk-card">
            <Sk className="team-sk-photo" w="4.5rem" h="4.5rem" r="50%" />
            <Sk w="55%" h="1rem" />
            <Sk w="40%" h="1.375rem" r="999px" />
            <Sk w="80%" />
            <Sk w="60%" />
          </div>
        </li>
      ))}
    </ul>
  )
}

export function RowsSkeleton({ count = 4 }) {
  return (
    <div className="team-ltable" aria-hidden="true">
      <div className="team-lcols">
        <Sk w="3rem" h="0.75rem" />
        <Sk w="4rem" h="0.75rem" />
      </div>
      <ul className="team-lrows">
        {Array.from({ length: count }, (_, i) => (
          <li key={i} className="team-lrow is-static">
            <Sk w="2rem" h="2rem" />
            <div className="team-lrow-title">
              <Sk w="60%" h="0.9375rem" />
              <Sk w="35%" h="0.75rem" />
            </div>
            <div className="team-sk-chips">
              <Sk w="5.5rem" h="1.75rem" />
              <Sk w="6.5rem" h="1.75rem" />
              <Sk w="5rem" h="1.75rem" />
            </div>
            <Sk w="5rem" h="0.875rem" />
          </li>
        ))}
      </ul>
    </div>
  )
}

export function FormSkeleton({ fields = 4 }) {
  return (
    <div className="team-sk-form" aria-hidden="true">
      {Array.from({ length: fields }, (_, i) => (
        <div key={i} className="team-sk-field">
          <Sk w="7rem" h="0.8125rem" />
          <Sk w="100%" h="3rem" r="0.75rem" />
        </div>
      ))}
    </div>
  )
}

// Loading / failed / empty states for a list. `skeleton` is shown on the first load.
export function ListState({ loading, error, onRetry, empty, emptyTitle, emptyText, skeleton, children }) {
  if (loading) {
    return (
      <div aria-busy="true">
        <span className="sr-only">Loading…</span>
        {skeleton ?? <RowsSkeleton count={3} />}
      </div>
    )
  }
  if (error) {
    return (
      <div className="team-state team-state--error" role="alert">
        <p>{error}</p>
        <button type="button" className="btn btn-outline btn-small" onClick={onRetry}>
          Try again
        </button>
      </div>
    )
  }
  if (empty) {
    return (
      <div className="team-state">
        <strong>{emptyTitle}</strong>
        <p>{emptyText}</p>
      </div>
    )
  }
  return children
}
