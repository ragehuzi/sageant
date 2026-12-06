// "PKR 4,500.00" in the person's locale; a plain number if the currency code is unknown.
export function money(value, currency) {
  const n = Number(value)
  if (value == null || Number.isNaN(n)) return '—'
  try {
    return new Intl.NumberFormat(undefined, { style: 'currency', currency: currency || 'USD', maximumFractionDigits: 2 }).format(n)
  } catch {
    return n.toFixed(2)
  }
}

export function dateText(value, withTime = false) {
  if (!value) return ''
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleString(undefined, withTime ? { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' } : { day: 'numeric', month: 'short', year: 'numeric' })
}

// <input type="datetime-local"> wants local time "2026-12-06T14:30"; the API wants an ISO date.
export function toLocalInput(value) {
  const d = value ? new Date(value) : new Date()
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export const fromLocalInput = (text) => (text ? new Date(text).toISOString() : null)

// The invoice number is made from the order number: order 5 -> INV-00005
export const invoiceNo = (orderId) => `INV-${String(orderId).padStart(5, '0')}`
