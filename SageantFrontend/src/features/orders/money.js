// Order maths in whole cents, so 0.1 + 0.2 never shows as 0.30000000000000004. No React, no imports.
// The server does the real sums (API.md, Orders): these only show the person the same numbers while they type.
//   line total = quantity x unit price - line discount
//   subtotal   = sum of line totals
//   total      = subtotal + shipping + tax - order discount

const cents = (v) => Math.round(Number(v) * 100)

// "1,500.50" is not accepted; "1500.5" is. Empty = NaN here (see optionalMoney).
export function parseMoney(text) {
  const t = String(text ?? '').trim()
  return /^\d+(\.\d{1,2})?$/.test(t) ? Number(t) : NaN
}

// A field that may be left empty (shipping, tax, discount): empty means 0.
export const optionalMoney = (text) => (String(text ?? '').trim() === '' ? 0 : parseMoney(text))

export const lineTotal = (quantity, unitPrice, discount = 0) => (Math.round(Number(quantity)) * cents(unitPrice) - cents(discount)) / 100

// '' when the line is fine, otherwise the message to show. Texts as typed.
export function checkLine({ quantity, unitPrice, discountTotal }) {
  const q = String(quantity ?? '').trim()
  if (!/^\d+$/.test(q) || Number(q) < 1) return 'The quantity must be a whole number, 1 or more.'
  if (Number(q) > 1_000_000) return 'That quantity is too large.'
  const price = parseMoney(unitPrice)
  if (Number.isNaN(price)) return 'Enter a price of 0 or more, with up to 2 decimals.'
  const discount = optionalMoney(discountTotal)
  if (Number.isNaN(discount)) return 'Enter the discount as an amount, with up to 2 decimals.'
  if (cents(discount) > Number(q) * cents(price)) return 'The discount can’t be more than the quantity times the price.'
  return ''
}

// lines: [{ quantity, unitPrice, discountTotal }] (numbers or text). Lines that don't add up are skipped.
export function computeTotals(lines, { shipping = 0, discount = 0, tax = 0 } = {}) {
  let sub = 0
  for (const l of lines) {
    if (checkLine(l)) continue
    sub += Number(l.quantity) * cents(l.unitPrice) - cents(optionalMoney(l.discountTotal))
  }
  const total = sub + cents(shipping) + cents(tax) - cents(discount)
  return { subtotal: sub / 100, total: total / 100, negative: total < 0 }
}
