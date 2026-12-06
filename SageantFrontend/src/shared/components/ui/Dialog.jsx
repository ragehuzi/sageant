import { useEffect, useId, useRef } from 'react'
import { createPortal } from 'react-dom'
import Icon from '@/shared/components/Icon.jsx'
import './ui.css'

// A small sub-window over the page ("sub screen"): dims the page, traps focus, closes on Esc,
// the backdrop or the ✕. Opens with a short fade + 6px rise (transform and opacity only).
export default function Dialog({ title, subtitle, onClose, wide = false, children }) {
  const id = useId()
  const box = useRef(null)
  const closeRef = useRef(onClose)
  // keep the latest onClose for the key handler below (written after render, not during it)
  useEffect(() => {
    closeRef.current = onClose
  })

  useEffect(() => {
    const opener = document.activeElement
    const first = box.current?.querySelector('input:not([type=hidden]), select, textarea, button:not(.ui-dialog-x)')
    ;(first ?? box.current)?.focus()
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        closeRef.current()
        return
      }
      if (e.key !== 'Tab') return
      const items = [...box.current.querySelectorAll('a[href], button:not(:disabled), input:not(:disabled):not([type=hidden]), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])')]
      if (!items.length) return
      const a = items[0]
      const z = items[items.length - 1]
      if (e.shiftKey && document.activeElement === a) {
        e.preventDefault()
        z.focus()
      } else if (!e.shiftKey && document.activeElement === z) {
        e.preventDefault()
        a.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = overflow
      opener?.focus?.()
    }
  }, [])

  // Rendered on <body>, not inside the page: the page area fades in with a transform, which would
  // make "fixed" mean "inside the page" and push a tall dialog below the screen.
  return createPortal(
    <div className="ui-dialog-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={box} className={`ui-dialog${wide ? ' is-wide' : ''}`} role="dialog" aria-modal="true" aria-labelledby={id} tabIndex={-1}>
        <header className="ui-dialog-head">
          <div>
            <h2 id={id}>{title}</h2>
            {subtitle && <p>{subtitle}</p>}
          </div>
          <button type="button" className="ui-dialog-x" aria-label="Close" onClick={onClose}>
            <Icon name="close" />
          </button>
        </header>
        <div className="ui-dialog-body">{children}</div>
      </div>
    </div>,
    document.body,
  )
}
