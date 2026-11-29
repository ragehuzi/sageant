import { useEffect, useRef, useState } from 'react'
import Busy from '@/shared/components/Busy.jsx'
import Icon from '@/shared/components/Icon.jsx'

// "Update logo" button that opens a small menu: choose a file, adjust (crop) the current
// logo, or remove it. A popover on wide screens, a bottom sheet on phones (see CSS).
export default function LogoMenu({ label, canAdjust, adjusting, canRemove, onChoose, onAdjust, onRemove }) {
  const [open, setOpen] = useState(false)
  const wrap = useRef(null)
  const button = useRef(null)
  const list = useRef(null)

  // Focus the first item on open; close on outside click or Esc.
  useEffect(() => {
    if (!open) return
    list.current?.querySelector('[role="menuitem"]:not(:disabled)')?.focus()
    const onDown = (e) => !wrap.current?.contains(e.target) && setOpen(false)
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        setOpen(false)
        button.current?.focus()
      }
    }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  function onListKey(e) {
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return
    e.preventDefault()
    const items = [...list.current.querySelectorAll('[role="menuitem"]:not(:disabled)')]
    const i = items.indexOf(document.activeElement)
    const next =
      e.key === 'Home' ? 0 : e.key === 'End' ? items.length - 1 : (i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length
    items[next]?.focus()
  }

  function pick(action) {
    setOpen(false)
    action()
  }

  return (
    <div className="org-logomenu" ref={wrap}>
      <button
        ref={button}
        type="button"
        className="btn btn-outline btn-small org-logomenu-btn"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        disabled={adjusting}
      >
        {adjusting ? <Busy>Opening</Busy> : label}
        <Icon name="chevron" />
      </button>

      {open && (
        <>
          <div className="org-logomenu-scrim" aria-hidden="true" onClick={() => setOpen(false)} />
          <div className="org-logomenu-panel" role="menu" aria-label={label} ref={list} onKeyDown={onListKey}>
            <p className="org-logomenu-title" aria-hidden="true">
              {label}
            </p>
            <button type="button" role="menuitem" className="org-logomenu-item" onClick={() => pick(onChoose)}>
              <span className="org-logomenu-icon">
                <Icon name="upload" />
              </span>
              <span>
                <strong>Choose from files</strong>
                <small>PNG, JPG or WebP, up to 10 MB</small>
              </span>
            </button>
            <button
              type="button"
              role="menuitem"
              className="org-logomenu-item"
              onClick={() => pick(onAdjust)}
              disabled={!canAdjust}
            >
              <span className="org-logomenu-icon">
                <Icon name="crop" />
              </span>
              <span>
                <strong>Adjust current logo</strong>
                <small>{canAdjust ? 'Crop, zoom or move it' : 'Add a logo first'}</small>
              </span>
            </button>
            {canRemove && (
              <button
                type="button"
                role="menuitem"
                className="org-logomenu-item org-logomenu-item--remove"
                onClick={() => pick(onRemove)}
              >
                <span className="org-logomenu-icon">
                  <Icon name="trash" />
                </span>
                <span>
                  <strong>Remove logo</strong>
                  <small>Show your initials instead</small>
                </span>
              </button>
            )}
            <button type="button" className="btn btn-quiet org-logomenu-cancel" onClick={() => setOpen(false)}>
              Cancel
            </button>
          </div>
        </>
      )}
    </div>
  )
}
