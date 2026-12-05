// Small helpers for list pages (orders, inventory, messages, agent runs).

// Clicking anywhere on a row opens the record, except on its own links, buttons and inputs.
export function rowOpener(navigateTo) {
  return (e) => {
    if (e.target.closest('a, button, input, label, textarea, select')) return
    if (window.getSelection()?.toString()) return
    navigateTo()
  }
}

// Case-insensitive "every word appears" filter for the search boxes.
export function matches(query, ...fields) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  const text = fields.filter(Boolean).join(' ').toLowerCase()
  return words.every((w) => text.includes(w))
}

// The ?id= in the address, as a number (0 when missing).
export function queryId() {
  return Number(new URLSearchParams(window.location.search).get('id')) || 0
}
