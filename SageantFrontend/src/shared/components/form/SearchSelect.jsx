import { useEffect, useId, useMemo, useRef, useState } from 'react'
import './SearchSelect.css'

// A select with a search box at the top of its list.
// options: [{ value, label, hint?, media? }] — search matches label, value and hint;
// media is an optional picture (e.g. a logo) shown before the label.
// multiple: value is an array; picking toggles an option and the list stays open.
export default function SearchSelect({
  id,
  value,
  options,
  onChange,
  placeholder = 'Search…',
  emptyText = 'No matches.',
  chooseText = 'Choose…',
  disabled = false,
  multiple = false,
}) {
  const [open, setOpen] = useState(false)
  const [place, setPlace] = useState({ up: false, max: 256 }) // where the list opens, and its height
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const wrap = useRef(null)
  const trigger = useRef(null)
  const input = useRef(null)
  const list = useRef(null)
  const listId = useId()

  const picked = multiple ? (Array.isArray(value) ? value : []) : [value]
  const isPicked = (v) => picked.includes(v)
  const selected = multiple ? null : options.find((o) => o.value === value)
  const summary = multiple
    ? picked.length
      ? `${picked.length} selected`
      : chooseText
    : selected
      ? selected.label
      : chooseText

  const results = useMemo(() => {
    const words = query.toLowerCase().replace(/[_/]/g, ' ').split(/\s+/).filter(Boolean)
    if (!words.length) return options
    return options.filter((o) => {
      const text = `${o.label} ${o.value} ${o.hint ?? ''}`.toLowerCase().replace(/[_/]/g, ' ')
      return words.every((w) => text.includes(w))
    })
  }, [options, query])

  // Open below the field, or above it when there isn't room, and never past the screen edge.
  function openList() {
    const r = trigger.current?.getBoundingClientRect()
    if (r) {
      const chrome = 64 + (multiple ? 52 : 0) + 24 // search box, footer, gaps
      const below = window.innerHeight - r.bottom - chrome
      const above = r.top - chrome - 72 // keep clear of the sticky top bar
      const up = below < 200 && above > below
      setPlace({ up, max: Math.max(140, Math.min(256, up ? above : below)) })
    }
    setQuery('')
    setOpen(true)
  }

  function close(focusTrigger = true) {
    setOpen(false)
    if (focusTrigger) trigger.current?.focus()
  }

  function choose(option) {
    if (multiple) {
      onChange(isPicked(option.value) ? picked.filter((v) => v !== option.value) : [...picked, option.value])
      return
    }
    onChange(option.value)
    close()
  }

  // On open: focus the search and start at the current value.
  useEffect(() => {
    if (!open) return
    input.current?.focus()
    const i = options.findIndex((o) => isPicked(o.value))
    setActive(Math.max(0, i))
    const onDown = (e) => !wrap.current?.contains(e.target) && setOpen(false)
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  // Typing jumps back to the first match.
  useEffect(() => {
    if (open && query) setActive(0)
  }, [query, open])

  // Keep the highlighted row in view.
  useEffect(() => {
    if (!open) return
    list.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [active, open, results])

  function onKeyDown(e) {
    const last = results.length - 1
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActive((i) => Math.min(last, i + 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((i) => Math.max(0, i - 1))
    } else if (e.key === 'PageDown') {
      e.preventDefault()
      setActive((i) => Math.min(last, i + 8))
    } else if (e.key === 'PageUp') {
      e.preventDefault()
      setActive((i) => Math.max(0, i - 8))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      if (results[active]) choose(results[active])
    } else if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      close()
    } else if (e.key === 'Tab') {
      close(false)
    }
  }

  return (
    <div
      className={`sselect${open ? ' is-open' : ''}${open && place.up ? ' opens-up' : ''}`}
      ref={wrap}
      style={{ '--sselect-max': `${place.max}px` }}
    >
      <button
        ref={trigger}
        id={id}
        type="button"
        className="sselect-trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        disabled={disabled}
        onClick={() => (open ? close() : openList())}
        onKeyDown={(e) => {
          if (!open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
            e.preventDefault()
            openList()
          }
        }}
      >
        {selected?.media}
        <span className={`sselect-value${summary === chooseText ? ' is-empty' : ''}`}>{summary}</span>
        {selected?.hint && <span className="sselect-hint">{selected.hint}</span>}
      </button>

      {open && (
        <div className="sselect-panel">
          <div className="sselect-search">
            <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
              <circle cx="11" cy="11" r="6.5" />
              <path d="m16 16 4 4" />
            </svg>
            <input
              ref={input}
              type="text"
              role="combobox"
              aria-expanded="true"
              aria-controls={listId}
              aria-autocomplete="list"
              aria-activedescendant={results[active] ? `${listId}-${active}` : undefined}
              aria-label="Search"
              placeholder={placeholder}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={onKeyDown}
              autoComplete="off"
              spellCheck="false"
            />
          </div>
          <ul
            className="sselect-list"
            role="listbox"
            id={listId}
            ref={list}
            aria-multiselectable={multiple || undefined}
          >
            {results.map((o, i) => (
              <li
                key={o.value}
                id={`${listId}-${i}`}
                data-index={i}
                role="option"
                aria-selected={isPicked(o.value)}
                className={`sselect-option${i === active ? ' is-active' : ''}`}
                onPointerMove={() => i !== active && setActive(i)}
                onClick={() => choose(o)}
              >
                {multiple && <span className="sselect-box" aria-hidden="true" />}
                {o.media}
                <span className="sselect-option-label">{o.label}</span>
                {o.hint && <span className="sselect-hint">{o.hint}</span>}
                {!multiple && isPicked(o.value) && (
                  <svg className="icon sselect-check" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                    <path d="M5 12.5l4.5 4.5L19 7.5" />
                  </svg>
                )}
              </li>
            ))}
          </ul>
          {!results.length && <p className="sselect-empty">{emptyText}</p>}
          {multiple && (
            <div className="sselect-foot">
              <span>{picked.length} selected</span>
              <button type="button" className="sselect-done" onClick={() => close()}>
                Done
              </button>
            </div>
          )}
          <p className="sr-only" aria-live="polite">
            {query ? `${results.length} results` : ''}
          </p>
        </div>
      )}
    </div>
  )
}
