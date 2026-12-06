// Numbers for the dashboard, worked out from the loaded orders and stock (integer cents, local days).
const DAY = 86_400_000
const SOLD = ['CONFIRMED', 'COMPLETED'] // pending, shortage and cancelled orders are not sales yet
export const LOW_STOCK = 5

const when = (o) => new Date(o.placedAt ?? o.createdAt)
const dayKey = (d) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate())
const cents = (n) => Math.round(Number(n) * 100)

// Sales per day for the last `days` days (oldest first), and totals for this and the previous period.
export function salesByDay(orders, currency, days = 14, now = new Date()) {
  const today = startOfDay(now)
  const buckets = Array.from({ length: days }, (_, i) => {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - (days - 1 - i))
    return { key: dayKey(d), date: d, cents: 0, orders: 0 }
  })
  const byKey = new Map(buckets.map((b) => [b.key, b]))
  let prev = 0
  const prevFrom = today.getTime() - (2 * days - 1) * DAY
  const from = today.getTime() - (days - 1) * DAY
  for (const o of orders) {
    if (!SOLD.includes(o.orderStatus) || (currency && o.currency !== currency)) continue
    const d = when(o)
    if (Number.isNaN(d.getTime())) continue
    const b = byKey.get(dayKey(d))
    if (b) {
      b.cents += cents(o.total)
      b.orders += 1
    } else if (d.getTime() >= prevFrom && d.getTime() < from) prev += cents(o.total)
  }
  const total = buckets.reduce((s, b) => s + b.cents, 0)
  const count = buckets.reduce((s, b) => s + b.orders, 0)
  return { buckets: buckets.map((b) => ({ ...b, value: b.cents / 100 })), total: total / 100, previous: prev / 100, count }
}

export function countByStatus(orders) {
  const out = { PENDING: 0, CONFIRMED: 0, SHORTAGE: 0, COMPLETED: 0, CANCELLED: 0 }
  for (const o of orders) if (o.orderStatus in out) out[o.orderStatus] += 1
  return out
}

// Percent change; null when there is nothing to compare with.
export const change = (now, before) => (before > 0 ? Math.round(((now - before) / before) * 100) : null)

export const lowStock = (variants) => variants.filter((v) => v.available <= LOW_STOCK).sort((a, b) => a.available - b.available)

export const mostCommonCurrency = (orders, fallback) => {
  const n = {}
  for (const o of orders) n[o.currency] = (n[o.currency] ?? 0) + 1
  return Object.entries(n).sort((a, b) => b[1] - a[1])[0]?.[0] ?? fallback
}
