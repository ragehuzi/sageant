// A round badge with the customer's initials (no photo is stored for customers).
export function Initials({ name = '', size = 'md' }) {
  const parts = String(name).trim().split(/\s+/).filter(Boolean)
  const letters = ((parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase() || '?'
  return (
    <span className={`cus-initials cus-initials--${size}`} aria-hidden="true">
      {letters}
    </span>
  )
}
