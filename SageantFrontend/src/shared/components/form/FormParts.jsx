import { useId, useState } from 'react'
import './form.css'

export function Field({ label, hint, optional, children }) {
  const id = useId()
  return (
    <div className="field">
      <label htmlFor={id}>
        {label}
        {optional && <span className="field-optional"> (optional)</span>}
      </label>
      {children(id)}
      {hint && <p className="field-hint">{hint}</p>}
    </div>
  )
}

export function PasswordInput({ id, value, onChange, autoComplete, ...rest }) {
  const [shown, setShown] = useState(false)
  return (
    <div className="password">
      <input
        id={id}
        type={shown ? 'text' : 'password'}
        value={value}
        onChange={onChange}
        autoComplete={autoComplete}
        {...rest}
      />
      <button
        type="button"
        className="password-toggle"
        onClick={() => setShown((s) => !s)}
        aria-pressed={shown}
      >
        {shown ? 'Hide' : 'Show'}
      </button>
    </div>
  )
}

// Small drawn status icons (same stroke style as shared/components/Icon.jsx).
const NOTICE_ICONS = {
  error: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.75v5M12 16.25v.01" />
    </>
  ),
  success: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  info: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 11v5M12 7.75v.01" />
    </>
  ),
}

export function Notice({ kind = 'info', children }) {
  if (!children) return null
  return (
    <div className={`notice notice-${kind}`} role={kind === 'error' ? 'alert' : 'status'}>
      <svg className="icon notice-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        {NOTICE_ICONS[kind] ?? NOTICE_ICONS.info}
      </svg>
      <span>{children}</span>
    </div>
  )
}
