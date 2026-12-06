import { useId, useRef } from 'react'
import Icon from '@/shared/components/Icon.jsx'

// A dynamic list of "header → detail" pairs, stored by the API as a JSON object.
// Used for product specifications (Ram → 16 GB DDR4) and variant attributes (Colour → Black).
// The parent keeps `rows` ([{ id, key, value }]) and passes `onChange`.

let nextId = 1
export const newRow = (key = '', value = '') => ({ id: nextId++, key, value })

export function toRows(object) {
  return Object.entries(object ?? {}).map(([key, value]) => newRow(key, value == null ? '' : String(value)))
}

// rows -> { object } or { error }. Empty rows are ignored; a half-filled row or a repeated header is an error.
export function fromRows(rows, noun = 'row') {
  const object = {}
  const seen = new Set()
  for (const r of rows) {
    const key = r.key.trim()
    const value = r.value.trim()
    if (!key && !value) continue
    if (!key) return { error: `Add a header for “${value}”, or remove that ${noun}.` }
    if (!value) return { error: `Add a detail for “${key}”, or remove that ${noun}.` }
    const lower = key.toLowerCase()
    if (seen.has(lower)) return { error: `“${key}” is listed twice. Keep one.` }
    seen.add(lower)
    object[key] = value
  }
  return { object }
}

export default function PairsEditor({
  rows,
  onChange,
  noun = 'row',
  keyLabel = 'Header',
  valueLabel = 'Detail',
  keyPlaceholder,
  valuePlaceholder,
  addLabel = 'Add row',
  emptyText,
  suggestions = [],
  maxKey = 100,
  maxValue = 255,
}) {
  const listId = useId()
  const wrap = useRef(null)

  const patch = (id, field) => (e) => onChange(rows.map((r) => (r.id === id ? { ...r, [field]: e.target.value } : r)))
  const remove = (id) => onChange(rows.filter((r) => r.id !== id))

  function add() {
    onChange([...rows, newRow()])
    // focus the new header box once it exists
    requestAnimationFrame(() => {
      const inputs = wrap.current?.querySelectorAll('.inv-pair-key')
      inputs?.[inputs.length - 1]?.focus()
    })
  }

  // Enter in the last detail box adds the next row, like a spreadsheet.
  function onValueKey(e, i) {
    if (e.key === 'Enter' && i === rows.length - 1 && rows[i].key.trim() && rows[i].value.trim()) {
      e.preventDefault()
      add()
    }
  }

  return (
    <div className="inv-pairs" ref={wrap}>
      {suggestions.length > 0 && (
        <datalist id={listId}>
          {suggestions.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
      )}

      {rows.length === 0 ? (
        <p className="inv-pairs-empty">{emptyText}</p>
      ) : (
        <>
          <div className="inv-pair inv-pair--head" aria-hidden="true">
            <span>{keyLabel}</span>
            <span>{valueLabel}</span>
            <span />
          </div>
          <ul className="inv-pairs-list">
            {rows.map((r, i) => (
              <li key={r.id} className="inv-pair">
                <input
                  className="inv-pair-key"
                  type="text"
                  value={r.key}
                  onChange={patch(r.id, 'key')}
                  maxLength={maxKey}
                  placeholder={keyPlaceholder}
                  aria-label={`${keyLabel} ${i + 1}`}
                  list={suggestions.length ? listId : undefined}
                  autoComplete="off"
                />
                <input
                  type="text"
                  value={r.value}
                  onChange={patch(r.id, 'value')}
                  onKeyDown={(e) => onValueKey(e, i)}
                  maxLength={maxValue}
                  placeholder={valuePlaceholder}
                  aria-label={`${valueLabel} ${i + 1}`}
                  autoComplete="off"
                />
                <button type="button" className="inv-pair-x" onClick={() => remove(r.id)} aria-label={`Remove ${noun} ${i + 1}`}>
                  <Icon name="trash" />
                </button>
              </li>
            ))}
          </ul>
        </>
      )}

      <button type="button" className="btn btn-outline btn-small inv-pairs-add" onClick={add}>
        <Icon name="plus" />
        {addLabel}
      </button>
    </div>
  )
}
