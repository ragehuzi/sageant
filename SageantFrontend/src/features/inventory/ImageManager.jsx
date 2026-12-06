import { useEffect, useRef, useState } from 'react'
import Busy from '@/shared/components/Busy.jsx'
import Icon from '@/shared/components/Icon.jsx'
import ImageCropper from '@/shared/components/ImageCropper.jsx'
import { LOGO_TYPES, MAX_LOGO_BYTES } from '@/shared/lib/validate.js'
import { Notice } from '@/shared/components/form/FormParts.jsx'
import { deleteImage, MAX_IMAGES, updateImage, uploadImage } from './api.js'
import { recheckProducts } from './store.js'

const MAX_SOURCE_BYTES = 10 * 1024 * 1024 // picked file; the cropped square must be under 2 MB

// Up to `max` images (5 by default; a product itself has just 1) for a product (variantId null) or
// for one variant. With `local`, nothing is sent: the cropped pictures are held in the browser
// (each carries its `file`) until the parent record is saved. The primary image is the
// thumbnail in lists; the others show when the product is opened. Changes are saved at once:
// add (crop to a square first), make primary, remove. `images` come from the remembered product
// and `onChange(newImages)` writes the result back, so lists update without reloading.
export default function ImageManager({ productId, variantId = null, images, onChange, canEdit = true, max = MAX_IMAGES, local = false }) {
  const [raw, setRaw] = useState(null) // picked file waiting in the cropper
  const [busy, setBusy] = useState(false) // an upload is running
  const [workingId, setWorkingId] = useState(null) // image being made primary / removed
  const [asking, setAsking] = useState(null) // image waiting for "Remove? yes"
  const [error, setError] = useState('')
  const input = useRef(null)
  const live = useRef(true)
  // Set true on every mount: React's dev double-mount runs the cleanup once, which would otherwise
  // leave this false for good and the "Uploading" tile stuck on screen.
  useEffect(() => {
    live.current = true
    return () => {
      live.current = false
    }
  }, [])

  const list = [...images].sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary) || a.sortOrder - b.sortOrder || a.imageId - b.imageId)
  const full = list.length >= max
  const many = max > 1

  function pick(e) {
    const file = e.target.files?.[0] ?? null
    e.target.value = ''
    if (!file) return
    if (!LOGO_TYPES.includes(file.type)) return setError('The image must be a png, jpg or webp file.')
    if (file.size > MAX_SOURCE_BYTES) return setError('That image is too large. Pick one under 10 MB.')
    setError('')
    setRaw(file)
  }

  async function onCropped(file) {
    setRaw(null)
    if (file.size > MAX_LOGO_BYTES) return setError('The cropped image is over 2 MB. Try a smaller picture.')
    setBusy(true)
    setError('')
    try {
      if (local) {
        const order = Math.max(-1, ...images.map((i) => i.sortOrder)) + 1
        const added = { imageId: `local-${Date.now()}-${order}`, imageUrl: URL.createObjectURL(file), file, isPrimary: list.length === 0, sortOrder: order }
        onChange([...images, added])
        return
      }
      const saved = await uploadImage(productId, { file, variantId, isPrimary: list.length === 0 })
      const added = { imageId: saved.imageId, imageUrl: saved.imageUrl, isPrimary: saved.isPrimary, sortOrder: saved.sortOrder }
      onChange([...(saved.isPrimary ? images.map((i) => ({ ...i, isPrimary: false })) : images), added])
      recheckProducts() // quiet re-check: fresh links and the server's own primary choice
    } catch (err) {
      if (live.current) setError(err.status === 404 || err.status === 405 ? 'The server doesn’t accept images yet.' : err.message)
    } finally {
      if (live.current) setBusy(false)
    }
  }

  async function makePrimary(img) {
    setWorkingId(img.imageId)
    setError('')
    try {
      if (!local) await updateImage(img.imageId, { isPrimary: true })
      onChange(images.map((i) => ({ ...i, isPrimary: i.imageId === img.imageId })))
      if (!local) recheckProducts()
    } catch (err) {
      if (live.current) setError(err.message)
    } finally {
      if (live.current) setWorkingId(null)
    }
  }

  async function remove(img) {
    setWorkingId(img.imageId)
    setError('')
    try {
      if (local) URL.revokeObjectURL(img.imageUrl)
      else await deleteImage(img.imageId)
      const rest = images.filter((i) => i.imageId !== img.imageId)
      // the API hands "primary" to the lowest sort order when the primary one is removed
      if (img.isPrimary && rest.length) {
        const next = [...rest].sort((a, b) => a.sortOrder - b.sortOrder || a.imageId - b.imageId)[0]
        onChange(rest.map((i) => ({ ...i, isPrimary: i.imageId === next.imageId })))
      } else onChange(rest)
      if (!local) recheckProducts() // the server may have promoted another image
    } catch (err) {
      if (live.current) setError(err.message)
    } finally {
      if (live.current) {
        setWorkingId(null)
        setAsking(null)
      }
    }
  }

  return (
    <div className="inv-images">
      {raw && (
        <ImageCropper
          file={raw}
          title="Crop the image"
          hint="Drag to move. Zoom to fill the square, or fit the whole picture."
          doneLabel="Use this image"
          onCancel={() => setRaw(null)}
          onDone={onCropped}
        />
      )}
      <input
        ref={input}
        className="sr-only"
        type="file"
        tabIndex={-1}
        aria-label="Image file"
        accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp"
        onChange={pick}
      />

      <ul className="inv-img-grid">
        {list.map((img) => (
          <li key={img.imageId} className={`inv-img${img.isPrimary ? ' is-primary' : ''}${workingId === img.imageId ? ' is-working' : ''}`}>
            {img.imageUrl ? (
              <img src={img.imageUrl} alt={img.isPrimary ? 'Primary image' : 'Image'} loading="lazy" decoding="async" />
            ) : (
              <span className="inv-img-missing" title="The server couldn’t make a link for this image">
                <Icon name="image" />
              </span>
            )}
            {img.isPrimary && (
              <span className="inv-img-badge">
                <Icon name="star" />
                Primary
              </span>
            )}
            {canEdit &&
              (asking === img.imageId ? (
                <div className="inv-img-ask" role="group" aria-label="Remove this image?">
                  <span>Remove?</span>
                  <button type="button" className="inv-img-yes" onClick={() => remove(img)} disabled={workingId === img.imageId}>
                    Remove
                  </button>
                  <button type="button" onClick={() => setAsking(null)}>
                    Keep
                  </button>
                </div>
              ) : (
                <div className="inv-img-actions">
                  {!img.isPrimary && (
                    <button type="button" onClick={() => makePrimary(img)} disabled={workingId != null} aria-label="Make this the primary image" title="Make primary">
                      <Icon name="star" />
                    </button>
                  )}
                  <button type="button" onClick={() => setAsking(img.imageId)} disabled={workingId != null} aria-label="Remove this image" title="Remove">
                    <Icon name="trash" />
                  </button>
                </div>
              ))}
          </li>
        ))}
        {busy && (
          <li className="inv-img inv-img--busy" aria-live="polite">
            <span className="skeleton" />
            <span className="inv-img-busy-text">
              <Busy>Uploading</Busy>
            </span>
          </li>
        )}
        {canEdit && !full && !busy && (
          <li>
            <button type="button" className="inv-img-add" onClick={() => input.current?.click()}>
              <Icon name="plus" />
              <span>{many ? (list.length ? 'Add image' : 'Add first image') : 'Add image'}</span>
            </button>
          </li>
        )}
      </ul>

      <p className="inv-img-count">
        {many ? `${list.length} of ${max} images. ` : 'The image is the thumbnail in lists. '}
        {many && (list.length ? 'The primary image is the thumbnail in lists.' : 'The first image becomes the primary one.')}
        {full && (many ? ' Remove one to add another.' : ' Remove it to add another.')}
        {local && ' Uploaded when you save.'}
      </p>
      <Notice kind="error">{error}</Notice>
    </div>
  )
}
