import { navigate } from '@/shared/lib/nav.jsx'

// Plain helpers for list and form pages (kept apart from UiParts.jsx, which holds only components).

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

// Clicking anywhere on a row opens the record (as in Odoo), except on its own links and buttons.
// Keyboard users use the name link in the row, so the row itself needs no focus.
export function openRow(to) {
  return (e) => {
    if (e.target.closest('a, button, input, label')) return
    if (window.getSelection()?.toString()) return // don't open while selecting text
    navigate(to)
  }
}
