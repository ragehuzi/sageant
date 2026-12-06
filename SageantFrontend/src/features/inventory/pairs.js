// Pure helpers for "header -> detail" data (product specifications, variant attributes).
// No React and no imports, so they can also be run by a plain Node script (scripts/verify-jsonb-rows.mjs).
//
// How the API stores them: PostgreSQL JSONB, a flat JSON object of text to text.
//  - JSONB does not keep key order, so nothing here depends on the order the API returns.
//  - An object cannot hold a key twice, so headers must be unique ignoring upper/lower case.
//  - PATCH replaces the whole object ({} clears it), so the whole object is always sent.

let nextId = 1
export const newRow = (key = '', value = '') => ({ id: nextId++, key, value })

// Headers the app lists first, in this order (compared ignoring case); everything else follows alphabetically.
export const PREFERRED = {
  specifications: ['Brand', 'Model', 'Processor', 'RAM', 'Storage', 'Display', 'Graphics', 'Battery', 'Weight', 'Warranty', 'Material', 'Dimensions'],
  attributes: ['Colour', 'Size', 'Screen size', 'Storage', 'Memory', 'Material', 'Capacity', 'Pack of'],
}

// A value as text. Data written some other way may hold a number, true/false, null or something nested;
// it is shown as text so nothing renders as "[object Object]".
export function asText(value) {
  if (value == null) return ''
  if (typeof value === 'object') return JSON.stringify(value)
  return String(value)
}

// Only a plain object counts. A missing field, null, an array or a string means "no rows".
export const isPlainObject = (value) => value != null && typeof value === 'object' && !Array.isArray(value)

// [[header, value], ...] in the order the app chooses: common headers first (PREFERRED[kind]), then A to Z.
// Used by the edit forms (on load) and by every list or detail view, so they all agree.
export function orderedEntries(object, kind = 'specifications') {
  if (!isPlainObject(object)) return []
  const list = (PREFERRED[kind] ?? []).map((h) => h.toLowerCase())
  const rank = (key) => {
    const i = list.indexOf(key.trim().toLowerCase())
    return i === -1 ? list.length : i
  }
  return Object.entries(object)
    .map(([k, v]) => [k, asText(v)])
    .sort((a, b) => rank(a[0]) - rank(b[0]) || a[0].localeCompare(b[0], undefined, { sensitivity: 'base' }) || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))
}

// Saved object -> editable rows, in the app's order. Rows the person adds later are appended below,
// and everything is put back in the app's order the next time the form is opened.
export const toRows = (object, kind = 'specifications') => orderedEntries(object, kind).map(([key, value]) => newRow(key, value))

// rows -> { object } or { error }. Headers and details are trimmed text; fully empty rows are skipped;
// a half-filled row, a hidden NUL character (JSONB cannot store it) or a repeated header (ignoring case) is an error.
export function fromRows(rows, noun = 'row') {
  const entries = []
  const seen = new Set()
  for (const r of rows) {
    const key = r.key.trim()
    const value = r.value.trim()
    if (!key && !value) continue
    if (key.includes('\u0000') || value.includes('\u0000')) return { error: `Remove the hidden character from “${key || value}”.` }
    if (!key) return { error: `Add a header for “${value}”, or remove that ${noun}.` }
    if (!value) return { error: `Add a detail for “${key}”, or remove that ${noun}.` }
    const lower = key.toLowerCase()
    if (seen.has(lower)) return { error: `“${key}” is listed twice. Keep one.` }
    seen.add(lower)
    entries.push([key, value])
  }
  // fromEntries creates real own keys, so a header like "__proto__" is kept, not silently dropped
  return { object: Object.fromEntries(entries) }
}

// Is the edited object the same as the saved one? By keys and values, never by position, so changing
// only the order of rows is "no change". Saved values are compared as text.
export function sameObject(saved, edited) {
  const a = isPlainObject(saved) ? saved : {}
  const keys = Object.keys(edited)
  if (Object.keys(a).length !== keys.length) return false
  return keys.every((k) => Object.prototype.hasOwnProperty.call(a, k) && asText(a[k]) === edited[k])
}
