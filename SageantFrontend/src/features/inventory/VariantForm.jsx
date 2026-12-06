import { useEffect, useMemo, useRef, useState } from 'react'
import Busy from '@/shared/components/Busy.jsx'
import { Field, Notice } from '@/shared/components/form/FormParts.jsx'
import SearchSelect from '@/shared/components/form/SearchSelect.jsx'
import { ConfirmButton, FormSkeleton } from '@/shared/components/ui/UiParts.jsx'
import { useSession } from '@/shared/lib/session.js'
import { useQuery } from '@/shared/lib/cache.js'
import { createVariant, deleteVariant, listAllProducts, productsKey, updateVariant } from './api.js'
import ImageManager from './ImageManager.jsx'
import PairsEditor from './PairsEditor.jsx'
import { fromRows, isPlainObject, sameObject, toRows } from './pairs.js'
import { changeProduct, recheckProducts, useHeaderSuggestions, useProduct } from './store.js'

// product_variants: sku VARCHAR(100) unique per organisation, title VARCHAR(255) optional,
// price NUMERIC(12,2) >= 0, attributes JSONB (header -> detail, any headers).
const MAX_SKU = 100
const MAX_TITLE = 255
const ATTRIBUTE_HINTS = ['Colour', 'Size', 'Screen size', 'Storage', 'Memory', 'Material', 'Capacity', 'Pack of']

// Put a saved variant into its product's remembered record (keeping stock and images).
function commitVariant(productId, saved) {
  changeProduct(productId, (p) => {
    const old = p.variants.find((v) => v.variantId === saved.variantId)
    const merged = { stock: { onHand: 0, reserved: 0, available: 0 }, images: [], ...old, ...saved }
    const rest = p.variants.filter((v) => v.variantId !== saved.variantId)
    return { ...p, variants: [...rest, merged].sort((a, b) => a.sku.localeCompare(b.sku)) }
  })
}

// Create or edit one variant. Used as a sub-window on a product's page and as a full form on the
// Variants page. `productId` fixes the product; without it, the person chooses one (create only).
// Images need a saved variant, so after creating, the form switches to edit mode with the images
// section open (`onCreated`).
// `draft` is for a product that is not saved yet: nothing is sent, the variant (with its images, held
// in the browser) goes to `onDraftSave(variant)`. `initial` re-opens a draft; `takenSkus` are the SKUs
// of the other drafts.
export default function VariantForm({ productId: fixedProductId, variantId, onCreated, onSaved, onClose, onDeleted, notice = '', dialog = false, draft = false, initial = null, takenSkus = [], onDraftSave }) {
  const session = useSession()
  const editing = variantId != null
  const [chosenProduct, setChosenProduct] = useState('')
  const productId = fixedProductId ?? (chosenProduct ? Number(chosenProduct) : null)

  // The product's remembered record holds its variants, and each variant's images.
  const productQ = useProduct(productId)
  const product = productQ.data ?? null
  const variant = editing ? product?.variants.find((v) => v.variantId === variantId) ?? null : null

  // Products to pick from (create on the Variants page): Active and Draft ones.
  const askProducts = fixedProductId == null && !editing && !draft
  const activeQ = useQuery(askProducts ? productsKey('ACTIVE') : null, () => listAllProducts('ACTIVE'))
  const draftQ = useQuery(askProducts ? productsKey('DRAFT') : null, () => listAllProducts('DRAFT'))
  const productOptions = useMemo(
    () =>
      [...(activeQ.data ?? []), ...(draftQ.data ?? [])]
        .sort((a, b) => a.title.localeCompare(b.title))
        .map((p) => ({ value: String(p.productId), label: p.title, hint: p.status === 'DRAFT' ? 'Draft' : '' })),
    [activeQ.data, draftQ.data],
  )

  const attributeHints = useHeaderSuggestions('attributes', ATTRIBUTE_HINTS)
  const [form, setForm] = useState({ sku: initial?.sku ?? '', title: initial?.title ?? '', price: initial?.price ?? '' })
  const [rows, setRows] = useState(() => (initial ? toRows(initial.attributes, 'attributes') : []))
  const [draftImages, setDraftImages] = useState(initial?.images ?? [])
  const [touched, setTouched] = useState(false) // attributes edited by the person
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [info, setInfo] = useState(notice)

  // Fill once when the variant first arrives (a background refresh never undoes typing).
  const filled = useRef(false)
  useEffect(() => {
    if (!variant || filled.current) return
    filled.current = true
    setForm({ sku: variant.sku, title: variant.title ?? '', price: variant.price == null ? '' : String(variant.price) })
    setRows(toRows(variant.attributes, 'attributes'))
  }, [variant])

  const attributesKnown = !editing || variant?.attributes !== undefined
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))
  const money = (n) => {
    try {
      return new Intl.NumberFormat(undefined, { style: 'currency', currency: session?.currency || 'USD' }).format(n)
    } catch {
      return String(n)
    }
  }

  function problem() {
    if (!draft && !productId) return 'Choose the product this variant belongs to.'
    if (!form.sku.trim()) return 'Enter the SKU.'
    if (form.title.length > MAX_TITLE) return `The title can be up to ${MAX_TITLE} characters.`
    const price = form.price.trim()
    if (!price || Number.isNaN(Number(price)) || Number(price) < 0) return 'Enter a price of 0 or more.'
    if (!/^\d+(\.\d{1,2})?$/.test(price)) return 'The price can have up to 2 decimals.'
    if (Number(price) >= 1e10) return 'The price is too large. The most is 9,999,999,999.99.' // NUMERIC(12,2)
    return fromRows(rows, 'attribute').error ?? ''
  }

  async function onSubmit(e) {
    e.preventDefault()
    const p = problem()
    if (p) return setError(p)
    const attributes = fromRows(rows, 'attribute').object
    setSaving(true)
    setError('')
    setInfo('')
    try {
      if (draft) {
        const sku = form.sku.trim()
        if (takenSkus.some((s) => s.toLowerCase() === sku.toLowerCase())) {
          setSaving(false)
          return setError('Another variant of this product already uses that SKU.')
        }
        onDraftSave?.({ key: initial?.key ?? `d${Date.now()}`, sku, title: form.title.trim(), price: form.price.trim(), attributes, images: draftImages })
        return
      }
      if (!editing) {
        const saved = await createVariant(productId, {
          sku: form.sku.trim(),
          ...(form.title.trim() ? { title: form.title.trim() } : {}),
          price: Number(form.price),
          attributes,
        })
        commitVariant(productId, saved)
        recheckProducts()
        onCreated?.(saved)
      } else {
        const body = {}
        if (form.sku.trim() !== variant.sku) body.sku = form.sku.trim()
        if (form.title.trim() !== (variant.title ?? '')) {
          if (form.title.trim()) body.title = form.title.trim()
          else body.removeTitle = true
        }
        if (Number(form.price) !== Number(variant.price)) body.price = Number(form.price)
        if (touched && !(attributesKnown && isPlainObject(variant.attributes) && sameObject(variant.attributes, attributes))) body.attributes = attributes
        if (Object.keys(body).length) {
          const saved = await updateVariant(variant.variantId, body)
          commitVariant(productId, saved)
          recheckProducts()
          onSaved?.(saved)
        } else onSaved?.(variant)
      }
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  async function remove() {
    setError('')
    try {
      await deleteVariant(variant.variantId)
      changeProduct(productId, (p) => ({ ...p, variants: p.variants.filter((v) => v.variantId !== variant.variantId) }))
      recheckProducts()
      onDeleted?.(variant)
    } catch (err) {
      setError(err.message)
    }
  }

  if (editing && productQ.error && !product) {
    return (
      <div className="ui-state ui-state--error" role="alert">
        <p>{productQ.error.message}</p>
      </div>
    )
  }
  if (editing && (!product || !variant)) {
    if (product && !variant)
      return (
        <div className="ui-state" role="alert">
          <strong>That variant wasn’t found.</strong>
          <p>It may have been deleted.</p>
        </div>
      )
    return (
      <div aria-busy="true">
        <span className="sr-only">Loading…</span>
        <FormSkeleton fields={3} />
      </div>
    )
  }

  return (
    <form onSubmit={onSubmit} noValidate className="inv-vform">
      <Notice kind="success">{info}</Notice>

      <h3 className="ui-fsec">Details</h3>
      <div className="inv-grid">
        {fixedProductId == null && (
          <div className="inv-span">
            <Field label="Product" hint={editing ? undefined : 'The product this variant is a version of.'}>
              {(id) =>
                editing ? (
                  <input id={id} type="text" value={product?.title ?? ''} disabled readOnly />
                ) : (
                  <SearchSelect
                    id={id}
                    value={chosenProduct}
                    options={productOptions}
                    onChange={setChosenProduct}
                    chooseText={activeQ.isLoading ? 'Loading products…' : 'Choose a product'}
                    placeholder="Search products"
                    emptyText="No product matches that. Create the product first."
                  />
                )
              }
            </Field>
          </div>
        )}
        <Field label="SKU" hint="Your own code for this variant. Must be unique in your organisation.">
          {(id) => (
            <input id={id} type="text" value={form.sku} onChange={set('sku')} maxLength={MAX_SKU} placeholder="LAP-15-16GB-BLK" autoComplete="off" autoFocus={dialog || !editing} required />
          )}
        </Field>
        <Field label={`Price${session?.currency ? ` (${session.currency})` : ''}`} hint={form.price && !Number.isNaN(Number(form.price)) ? `Shown as ${money(Number(form.price))}` : 'Up to 2 decimals.'}>
          {(id) => <input id={id} type="number" inputMode="decimal" min="0" step="0.01" value={form.price} onChange={set('price')} placeholder="0.00" required />}
        </Field>
        <div className="inv-span">
          <Field label="Title" optional hint="A short name, for example “16 GB · Black”.">
            {(id) => <input id={id} type="text" value={form.title} onChange={set('title')} maxLength={MAX_TITLE} autoComplete="off" />}
          </Field>
        </div>
      </div>

      <h3 className="ui-fsec">Attributes</h3>
      {!attributesKnown && (
        <Notice kind="info">
          This variant’s saved attributes can’t be shown until the server sends them. Rows you add here will replace what is saved.
        </Notice>
      )}
      <PairsEditor
        rows={rows}
        onChange={(next) => {
          setRows(next)
          setTouched(true)
        }}
        noun="attribute"
        keyLabel="Attribute"
        valueLabel="Value"
        keyPlaceholder="Colour"
        valuePlaceholder="Black"
        addLabel="Add attribute"
        emptyText="No attributes yet. Add the ways this variant differs, like Colour or Screen size."
        suggestions={attributeHints}
      />

      {editing && product && (
        <>
          <h3 className="ui-fsec">Images</h3>
          <ImageManager
            productId={product.productId}
            variantId={variant.variantId}
            images={variant.images ?? []}
            onChange={(images) =>
              changeProduct(product.productId, (p) => ({
                ...p,
                variants: p.variants.map((v) => (v.variantId === variant.variantId ? { ...v, images } : v)),
              }))
            }
          />
        </>
      )}
      {draft && (
        <>
          <h3 className="ui-fsec">Images</h3>
          <ImageManager local images={draftImages} onChange={setDraftImages} />
        </>
      )}
      {!editing && !draft && <p className="ui-muted inv-after-note">Save the variant first, then add up to 5 images.</p>}

      <Notice kind="error">{error}</Notice>
      <div className="ui-row-actions inv-actions">
        {editing && onDeleted && (
          <span className="inv-actions-start">
            <ConfirmButton label="Delete variant" question="Delete this variant?" onConfirm={remove} />
          </span>
        )}
        <button type="button" className="btn btn-quiet" onClick={onClose}>
          {dialog && editing ? 'Close' : 'Cancel'}
        </button>
        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving ? <Busy>Saving</Busy> : draft ? (initial ? 'Update variant' : 'Add variant') : editing ? 'Save changes' : 'Create variant'}
        </button>
      </div>
    </form>
  )
}
