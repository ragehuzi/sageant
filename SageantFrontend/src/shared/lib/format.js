// "Noor Textiles" -> "NT". Used for logo placeholders.
export function initialsOf(name = '') {
  const words = name.trim().split(/\s+/).filter(Boolean)
  if (!words.length) return ''
  return words
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase()
}

// 4500 -> "Rs 4,500" style money in the person's locale; currency is the organisation's (e.g. PKR).
export function formatMoney(amount, currency = 'PKR') {
  const n = Number(amount ?? 0)
  try {
    return n.toLocaleString(undefined, { style: 'currency', currency, maximumFractionDigits: 0 })
  } catch {
    return `${currency} ${n.toLocaleString()}`
  }
}

// "5 Dec, 14:05" (adds the year when it isn't this year).
export function formatDateTime(value) {
  if (!value) return ''
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return ''
  const sameYear = d.getFullYear() === new Date().getFullYear()
  return d.toLocaleString(undefined, {
    day: 'numeric',
    month: 'short',
    ...(sameYear ? {} : { year: 'numeric' }),
    hour: '2-digit',
    minute: '2-digit',
  })
}

// "just now", "12 min ago", "3 h ago", then a date.
export function timeAgo(value) {
  if (!value) return ''
  const d = new Date(value)
  const mins = Math.round((Date.now() - d.getTime()) / 60000)
  if (Number.isNaN(mins)) return ''
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins} min ago`
  if (mins < 24 * 60) return `${Math.round(mins / 60)} h ago`
  return formatDateTime(value)
}
