import { useEffect, useRef, useState } from 'react'
import Icon from '@/shared/components/Icon.jsx'
import { Link } from '@/shared/lib/nav.jsx'
import './Ops.css'

// Shared pieces for the business pages (dashboard, orders, inventory, messages, agent runs).

// ---------- Status chips: colour + icon + word, never colour alone ----------
// tone: done (mint), alert (terracotta), info (sky), pending (amber), failed (rose), neutral
const STATUS = {
  order: {
    new: ['pending', 'clock', 'New'],
    ready: ['done', 'check', 'Ready'],
    short: ['alert', 'alert', 'Short'],
    fulfilled: ['neutral', 'check', 'Fulfilled'],
    cancelled: ['neutral', 'close', 'Cancelled'],
  },
  stock: {
    ok: ['done', 'check', 'In stock'],
    low: ['pending', 'clock', 'Low'],
    out: ['alert', 'alert', 'Out of stock'],
  },
  message: {
    draft: ['pending', 'clock', 'Needs approval'],
    approved: ['info', 'send', 'Sending'],
    sent: ['done', 'check', 'Sent'],
    failed: ['failed', 'alert', 'Failed'],
    cancelled: ['neutral', 'close', 'Cancelled'],
  },
  run: {
    running: ['info', 'refresh', 'Running'],
    waiting: ['pending', 'clock', 'Waiting for you'],
    done: ['done', 'check', 'Done'],
    failed: ['failed', 'alert', 'Failed'],
  },
  step: {
    ok: ['done', 'check', 'OK'],
    error: ['failed', 'alert', 'Error'],
  },
}

export function StatusChip({ type, value }) {
  const [tone, icon, label] = STATUS[type]?.[value] ?? ['neutral', null, value]
  return (
    <span className={`ops-chip ops-chip--${tone}`}>
      {icon && <Icon name={icon} />}
      {label}
    </span>
  )
}

// ---------- Honest labelling: this data is a sample ----------
export function SampleNote({ children }) {
  return (
    <p className="ops-sample">
      <Icon name="plug" />
      <span>
        <strong>Sample data.</strong>{' '}
        {children ?? 'Orders, stock and messages are demo rows kept by the API; they reset when it restarts.'}
      </span>
    </p>
  )
}

// ---------- Page title as a breadcrumb: "Orders › #1005" ----------
export function TitleCrumb({ to, parent, current }) {
  return (
    <span className="ops-title-crumb">
      <Link to={to}>{parent}</Link>
      <Icon name="chevron" className="ops-title-crumb-sep" />
      <span>{current}</span>
    </span>
  )
}

// ---------- Toolbar above a list: filters left, search right ----------
export function OpsToolbar({ children }) {
  return <div className="ops-toolbar">{children}</div>
}

// options: [{ value, label, count }]
export function FilterTabs({ label, options, value, onChange }) {
  return (
    <div className="ops-filter" role="group" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          className="ops-filter-btn"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
        >
          {o.label}
          {o.count != null && <span className="ops-filter-count">{o.count}</span>}
        </button>
      ))}
    </div>
  )
}

export function OpsSearch({ value, onChange, label }) {
  return (
    <label className="ops-search">
      <Icon name="search" />
      <span className="sr-only">{label}</span>
      <input type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={label} />
    </label>
  )
}

// ---------- Section separator inside a page: small heading + rule ----------
export function Section({ title, aside, children, id }) {
  return (
    <section className="ops-section" aria-labelledby={id}>
      <div className="ops-section-head">
        <h2 id={id} className="ops-fsec">
          {title}
        </h2>
        {aside}
      </div>
      {children}
    </section>
  )
}

// ---------- Loading / failed / empty for a list ----------
const Sk = ({ w, h = '0.875rem' }) => <span className="skeleton" style={{ width: w, height: h }} />

export function TableSkeleton({ rows = 5, cols = 5 }) {
  return (
    <div className="ops-sk" aria-hidden="true" style={{ '--ops-cols': cols - 1 }}>
      <div className="ops-sk-row ops-sk-head">
        {Array.from({ length: cols }, (_, i) => (
          <Sk key={i} w={i === 0 ? '5rem' : '3.5rem'} h="0.75rem" />
        ))}
      </div>
      {Array.from({ length: rows }, (_, r) => (
        <div key={r} className="ops-sk-row">
          {Array.from({ length: cols }, (_, i) => (
            <Sk key={i} w={i === 0 ? '70%' : i === cols - 1 ? '4.5rem' : '55%'} />
          ))}
        </div>
      ))}
    </div>
  )
}

export function OpsState({ loading, error, onRetry, empty, emptyTitle, emptyText, skeleton, children }) {
  if (loading) {
    return (
      <div aria-busy="true">
        <span className="sr-only">Loading…</span>
        {skeleton ?? <TableSkeleton />}
      </div>
    )
  }
  if (error) {
    return (
      <div className="ops-state ops-state--error" role="alert">
        <p>{error}</p>
        <button type="button" className="btn btn-outline btn-small" onClick={onRetry}>
          <Icon name="refresh" />
          Try again
        </button>
      </div>
    )
  }
  if (empty) {
    return (
      <div className="ops-state">
        <strong>{emptyTitle}</strong>
        {emptyText && <p>{emptyText}</p>}
      </div>
    )
  }
  return children
}

// ---------- An action that asks once inline: "Cancel order" → "Cancel #1005? Yes / No" ----------
export function ConfirmAction({ label, question, yes = 'Yes', onConfirm, disabled, className = 'btn btn-outline btn-small' }) {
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
      <button type="button" className={className} onClick={() => setAsking(true)} disabled={disabled}>
        {label}
      </button>
    )
  }
  return (
    <span className="ops-confirm" role="group" aria-label={question}>
      <span>{question}</span>
      <button ref={yesRef} type="button" className="btn btn-small ops-confirm-yes" onClick={confirm} disabled={busy}>
        {busy ? 'Working…' : yes}
      </button>
      <button type="button" className="btn btn-quiet btn-small" onClick={() => setAsking(false)} disabled={busy}>
        No
      </button>
    </span>
  )
}
