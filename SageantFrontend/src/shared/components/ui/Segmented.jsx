import { useRef } from 'react'

// A segmented control: one choice at a time, like a radio group. Arrow keys move the choice
// (only the chosen button is a tab stop), as keyboard users expect from role="radiogroup".
// options: [{ value, label }]. `onPrefetch(value)` warms the data on hover/focus.
export default function Segmented({ label, value, options, onChange, onPrefetch }) {
  const wrap = useRef(null)

  function onKeyDown(e) {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]
    if (!step) return
    e.preventDefault()
    const i = Math.max(0, options.findIndex((o) => o.value === value))
    onChange(options[(i + step + options.length) % options.length].value)
    // the chosen button re-renders as the tab stop; move focus onto it
    requestAnimationFrame(() => wrap.current?.querySelector('[aria-checked="true"]')?.focus())
  }

  return (
    <div ref={wrap} className="ui-seg" role="radiogroup" aria-label={label} onKeyDown={onKeyDown}>
      {options.map((o, i) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          tabIndex={value === o.value || (i === 0 && !options.some((x) => x.value === value)) ? 0 : -1}
          className={value === o.value ? 'is-on' : ''}
          onClick={() => onChange(o.value)}
          onPointerEnter={() => onPrefetch?.(o.value)}
          onFocus={() => onPrefetch?.(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}
