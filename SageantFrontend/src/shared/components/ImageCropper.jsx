import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import Busy from './Busy.jsx'
import './ImageCropper.css'

const VIEW = 240 // on-screen crop box, CSS px (fits a 320px-wide phone)
const OUT = 512 // exported image, px (square)

// Keep the image covering the box when it is bigger than the box,
// and inside the box when it is smaller (zoomed out to "fit").
function clamp(pos, size) {
  const min = Math.min(0, VIEW - size)
  const max = Math.max(0, VIEW - size)
  return Math.min(max, Math.max(min, pos))
}

// Square crop for logos: drag to move, slider / wheel / keys to zoom.
// Returns a new File (same type as the original) through onDone.
// shape: 'rounded' (logos, the app's rounded square) or 'circle' (profile photos).
export default function ImageCropper({
  file,
  onCancel,
  onDone,
  shape = 'rounded',
  title = 'Crop your logo',
  hint = 'Drag to move. Zoom to fill the square or fit the whole logo.',
  doneLabel = 'Use this logo',
}) {
  const [src, setSrc] = useState('')
  const [img, setImg] = useState(null) // { w, h }
  const [scale, setScale] = useState(1)
  const [pos, setPos] = useState({ x: 0, y: 0 })
  const [busy, setBusy] = useState(false)
  const drag = useRef(null)
  const imgEl = useRef(null)
  const dialog = useRef(null)

  const fit = img ? Math.min(VIEW / img.w, VIEW / img.h) : 1
  const fill = img ? Math.max(VIEW / img.w, VIEW / img.h) : 1
  const maxScale = fill * 4

  useEffect(() => {
    const url = URL.createObjectURL(file)
    setSrc(url)
    return () => URL.revokeObjectURL(url)
  }, [file])

  // Start filled and centred.
  function onLoad(e) {
    const w = e.currentTarget.naturalWidth
    const h = e.currentTarget.naturalHeight
    const s = Math.max(VIEW / w, VIEW / h)
    setImg({ w, h })
    setScale(s)
    setPos({ x: (VIEW - w * s) / 2, y: (VIEW - h * s) / 2 })
  }

  // Zoom around the centre of the box.
  const zoomTo = useCallback(
    (next) => {
      if (!img) return
      const s = Math.min(maxScale, Math.max(fit, next))
      setPos((p) => {
        const cx = (VIEW / 2 - p.x) / scale
        const cy = (VIEW / 2 - p.y) / scale
        return { x: clamp(VIEW / 2 - cx * s, img.w * s), y: clamp(VIEW / 2 - cy * s, img.h * s) }
      })
      setScale(s)
    },
    [img, fit, maxScale, scale],
  )

  function onPointerDown(e) {
    if (!img) return
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { x: e.clientX - pos.x, y: e.clientY - pos.y }
  }

  function onPointerMove(e) {
    if (!drag.current || !img) return
    setPos({
      x: clamp(e.clientX - drag.current.x, img.w * scale),
      y: clamp(e.clientY - drag.current.y, img.h * scale),
    })
  }

  function onKeyDown(e) {
    if (!img) return
    const step = e.shiftKey ? 20 : 6
    const moves = { ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] }
    if (moves[e.key]) {
      e.preventDefault()
      const [dx, dy] = moves[e.key]
      setPos((p) => ({ x: clamp(p.x + dx, img.w * scale), y: clamp(p.y + dy, img.h * scale) }))
    } else if (e.key === '+' || e.key === '=') {
      zoomTo(scale * 1.1)
    } else if (e.key === '-') {
      zoomTo(scale / 1.1)
    }
  }

  function onWheel(e) {
    e.preventDefault()
    zoomTo(scale * (e.deltaY < 0 ? 1.08 : 1 / 1.08))
  }

  // Esc closes; focus starts inside the dialog (once, so it never jumps while you work).
  const cancelRef = useRef(onCancel)
  cancelRef.current = onCancel
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && cancelRef.current()
    document.addEventListener('keydown', onKey)
    dialog.current?.focus()
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  // The wheel listener must be non-passive to stop the page scrolling.
  const box = useRef(null)
  useEffect(() => {
    const el = box.current
    if (!el) return
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  })

  async function save() {
    if (!img) return
    setBusy(true)
    const canvas = document.createElement('canvas')
    canvas.width = OUT
    canvas.height = OUT
    const ctx = canvas.getContext('2d')
    const type = file.type === 'image/jpeg' ? 'image/jpeg' : file.type // png / webp keep transparency
    if (type === 'image/jpeg') {
      ctx.fillStyle = '#ffffff' // JPEG has no transparency, so empty space is white
      ctx.fillRect(0, 0, OUT, OUT)
    }
    const r = OUT / VIEW
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(imgEl.current, pos.x * r, pos.y * r, img.w * scale * r, img.h * scale * r)
    canvas.toBlob(
      (blob) => {
        setBusy(false)
        if (!blob) return
        const name = file.name.replace(/\.[^.]+$/, '') + (type === 'image/jpeg' ? '.jpg' : type === 'image/webp' ? '.webp' : '.png')
        onDone(new File([blob], name, { type }))
      },
      type,
      0.92,
    )
  }

  const percent = img ? Math.round(((scale - fit) / (maxScale - fit)) * 100) : 0

  // Rendered on <body>: a transformed page area would otherwise make "fixed" mean "inside the page"
  return createPortal(
    <div className="cropper-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onCancel()}>
      <div
        ref={dialog}
        className="cropper"
        role="dialog"
        aria-modal="true"
        aria-labelledby="cropper-title"
        tabIndex={-1}
      >
        <h2 id="cropper-title">{title}</h2>
        <p className="cropper-sub">{hint}</p>

        <div
          ref={box}
          className="cropper-box"
          style={{ width: VIEW, height: VIEW }}
          tabIndex={0}
          role="application"
          aria-label="Crop area. Use the arrow keys to move and plus or minus to zoom."
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={() => (drag.current = null)}
          onPointerCancel={() => (drag.current = null)}
          onKeyDown={onKeyDown}
        >
          {src && (
            <img
              ref={imgEl}
              src={src}
              alt=""
              draggable="false"
              onLoad={onLoad}
              style={
                img
                  ? { width: img.w * scale, height: img.h * scale, transform: `translate(${pos.x}px, ${pos.y}px)` }
                  : { opacity: 0 }
              }
            />
          )}
          <span className={`cropper-guide${shape === 'circle' ? ' is-circle' : ''}`} aria-hidden="true" />
        </div>

        <div className="cropper-zoom">
          <button type="button" className="cropper-zoom-btn" onClick={() => zoomTo(fit)} disabled={!img}>
            Fit
          </button>
          <input
            type="range"
            min="0"
            max="100"
            value={percent}
            aria-label="Zoom"
            disabled={!img}
            onChange={(e) => zoomTo(fit + (Number(e.target.value) / 100) * (maxScale - fit))}
          />
          <button type="button" className="cropper-zoom-btn" onClick={() => zoomTo(fill)} disabled={!img}>
            Fill
          </button>
        </div>

        <div className="cropper-actions">
          <button type="button" className="btn btn-quiet" onClick={onCancel}>
            Cancel
          </button>
          <button type="button" className="btn btn-primary" onClick={save} disabled={!img || busy}>
            {busy ? <Busy>Saving</Busy> : doneLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
