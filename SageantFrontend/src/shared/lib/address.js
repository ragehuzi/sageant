// Addresses are stored as JSON objects (customers.default_address, orders.shipping_address):
// { line1, city, state, postalCode, country }. Other keys already saved on the record are kept.
export const ADDRESS_KEYS = ['line1', 'city', 'state', 'postalCode', 'country']

// saved object -> the five text boxes (anything that isn't a flat object counts as empty)
export function addressToForm(address) {
  const a = address != null && typeof address === 'object' && !Array.isArray(address) ? address : {}
  return Object.fromEntries(ADDRESS_KEYS.map((k) => [k, a[k] == null ? '' : String(a[k])]))
}

// the five boxes (+ the saved object, so unknown keys survive) -> the object to send, or null when empty
export function formToAddress(form, saved) {
  const base = saved != null && typeof saved === 'object' && !Array.isArray(saved) ? { ...saved } : {}
  for (const k of ADDRESS_KEYS) {
    const v = (form[k] ?? '').trim()
    if (v) base[k] = v
    else delete base[k]
  }
  return Object.keys(base).length ? base : null
}

export const sameAddress = (a, b) => JSON.stringify(Object.entries(a ?? {}).sort()) === JSON.stringify(Object.entries(b ?? {}).sort())

// One-line version for lists: "House 4, Karachi, Pakistan"
export const addressLine = (address) => ADDRESS_KEYS.map((k) => addressToForm(address)[k]).filter(Boolean).join(', ')

