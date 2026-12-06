// "PKR 4,500.00" in the person's locale; falls back to a plain number if the currency code is unknown.
export function priceText(value, currency) {
  const n = Number(value)
  if (value == null || Number.isNaN(n)) return '—'
  try {
    return new Intl.NumberFormat(undefined, { style: 'currency', currency: currency || 'USD', maximumFractionDigits: 2 }).format(n)
  } catch {
    return n.toFixed(2)
  }
}

export function priceRangeText(range, currency) {
  if (!range) return '—'
  return range.min === range.max ? priceText(range.min, currency) : `${priceText(range.min, currency)} – ${priceText(range.max, currency)}`
}
