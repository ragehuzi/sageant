import { useEffect, useMemo, useRef, useState } from 'react'
import Busy from '@/shared/components/Busy.jsx'
import { Field, Notice } from '@/shared/components/form/FormParts.jsx'
import SearchSelect from '@/shared/components/form/SearchSelect.jsx'
import Icon from '@/shared/components/Icon.jsx'
import Dialog from '@/shared/components/ui/Dialog.jsx'
import { ConfirmButton, FormSkeleton, ListColumns } from '@/shared/components/ui/UiParts.jsx'
import { setFlash, takeFlash } from '@/shared/components/ui/uiHelpers.js'
import { Link, navigate } from '@/shared/lib/nav.jsx'
import { useSession } from '@/shared/lib/session.js'
import { can } from '@/shared/lib/access.js'
import { useQuery } from '@/shared/lib/cache.js'
import { CATEGORIES_KEY, createProduct, createVariant, deleteProduct, deleteVariant, listCategories, STATUS_LABEL, STATUSES, updateProduct, uploadImage } from './api.js'
import ImageManager from './ImageManager.jsx'
import PairsEditor from './PairsEditor.jsx'
import Segmented from '@/shared/components/ui/Segmented.jsx'
import { fromRows, isPlainObject, orderedEntries, sameObject, toRows } from './pairs.js'
import { StatusChip, StockLabel, Thumb } from './parts.jsx'
import { categoryPaths, changeProduct, commitProduct, forgetProduct, mergeSaved, primaryImage, recheckProducts, stockOf, thumbOf, useHeaderSuggestions, useProduct } from './store.js'
import VariantForm from './VariantForm.jsx'
import { priceText } from './format.js'

// products: title VARCHAR(255) NOT NULL, description TEXT, category_id (optional), status ACTIVE/DRAFT/ARCHIVED,
// specifications JSONB (header -> detail, any headers).
const MAX_TITLE = 255
const STATUS_OPTIONS = STATUSES.map((s) => ({ value: s, label: STATUS_LABEL[s] }))
const PRODUCT_IMAGES = 1 // a product has one picture; each variant can have up to 5
const DRAFT_COLS = '3rem minmax(9rem, 1.3fr) minmax(0, 1.4fr) 6.5rem 9rem'
const SPEC_HINTS = ['Brand', 'Model', 'Processor', 'RAM', 'Storage', 'Display', 'Graphics', 'Battery', 'Weight', 'Warranty', 'Material', 'Dimensions']
const VARIANT_COLS = '3rem minmax(9rem, 1.3fr) minmax(0, 1.4fr) 6.5rem 7.5rem 6.5rem'

// Full page to create a product (/inventory/products/new) or open one (/inventory/products/edit?id=5):
// details, specifications, images and variants in one form view. Images and variants are saved as
// soon as they're added (they need a saved product), the rest with "Save changes".
export default function ProductEditor({ productId }) {
  const session = useSession()
  const editing = productId != null
  const canUpdate = can(session, 'inventory', 'update')
  const canCreate = can(session, 'inventory', 'create')
  const canDelete = can(session, 'inventory', 'delete')
  const editable = editing ? canUpdate : canCreate

  const productQ = useProduct(editing ? productId : null)
  const catQ = useQuery(CATEGORIES_KEY, listCategories)
  const specHints = useHeaderSuggestions('specifications', SPEC_HINTS)
  const product = editing ? productQ.data ?? null : null
  const loadError = (editing && !product && productQ.error?.message) || (!catQ.data && catQ.error?.message) || ''

  const [form, setForm] = useState({ title: '', description: '', categoryId: '', status: 'ACTIVE' })
  const [rows, setRows] = useState([])
  const [specsTouched, setSpecsTouched] = useState(false)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [flash] = useState(() => takeFlash())
  const [dialog, setDialog] = useState(null) // null | { variantId: number | null, created?: boolean }
  const [variantError, setVariantError] = useState('')
  // Creating: the picture and variants are held here until "Create product" sends everything.
  const [newImages, setNewImages] = useState([])
  const [drafts, setDrafts] = useState([])
  const [draftDialog, setDraftDialog] = useState(null) // null | { key?: string }
  const [progress, setProgress] = useState('')

  // Fill once, when the product first arrives (a background refresh never undoes typing).
  const filled = useRef(false)
  useEffect(() => {
    if (!product || filled.current) return
    filled.current = true
    setForm({
      title: product.title,
      description: product.description ?? '',
      categoryId: product.categoryId == null ? '' : String(product.categoryId),
      status: product.status,
    })
    setRows(toRows(product.specifications, 'specifications'))
  }, [product])

  const specsKnown = !editing || product?.specifications !== undefined
  const descriptionKnown = !editing || product?.description !== undefined
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e?.target ? e.target.value : e }))

  const categories = useMemo(() => categoryPaths(catQ.data), [catQ.data])
  const categoryOptions = useMemo(
    () => [{ value: '', label: 'No category' }, ...categories.map((c) => ({ value: String(c.categoryId), label: c.path }))],
    [categories],
  )
  const categoryName = (id) => categories.find((c) => c.categoryId === id)?.path

  function problem() {
    if (!form.title.trim()) return 'Enter the product name.'
    const specError = fromRows(rows, 'specification').error
    if (specError) return specError
    if (!editing && !drafts.length) return 'Add at least one variant (SKU and price) before creating the product.'
    return ''
  }

  async function onSubmit(e) {
    e.preventDefault()
    const p = problem()
    if (p) return setError(p)
    const specifications = fromRows(rows, 'specification').object
    setSaving(true)
    setError('')
    try {
      if (!editing) {
        const body = { title: form.title.trim(), status: form.status, specifications }
        if (form.description.trim()) body.description = form.description.trim()
        if (form.categoryId) body.categoryId = Number(form.categoryId)
        setProgress('Saving the product')
        const saved = await createProduct(body)
        const record = { images: [], variants: [], ...saved }
        const failed = []
        const addImages = async (images, variantId) => {
          const out = []
          for (const img of [...images].sort((a, b) => a.sortOrder - b.sortOrder)) {
            try {
              const up = await uploadImage(saved.productId, { file: img.file, variantId, isPrimary: out.length === 0 })
              out.push({ imageId: up.imageId, imageUrl: up.imageUrl, isPrimary: up.isPrimary, sortOrder: up.sortOrder })
            } catch {
              failed.push(variantId ? 'a variant image' : 'the product image')
            }
          }
          return out
        }
        if (newImages.length) {
          setProgress('Uploading the image')
          record.images = await addImages(newImages.slice(0, PRODUCT_IMAGES), null)
        }
        for (const d of drafts) {
          setProgress(`Saving variant ${d.sku}`)
          try {
            const v = await createVariant(saved.productId, {
              sku: d.sku,
              ...(d.title ? { title: d.title } : {}),
              price: Number(d.price),
              attributes: d.attributes,
            })
            record.variants.push({ stock: { onHand: 0, reserved: 0, available: 0 }, ...v, images: await addImages(d.images, v.variantId) })
          } catch (err) {
            failed.push(`variant ${d.sku} (${err.message})`)
          }
        }
        record.variants.sort((a, b) => a.sku.localeCompare(b.sku))
        commitProduct(record)
        recheckProducts()
        if (failed.length) setFlash(`${saved.title} was created, but ${failed.join(', ')} could not be saved. Add ${failed.length === 1 ? 'it' : 'them'} again below.`, 'error')
        else setFlash(`${saved.title} created.`)
        navigate(failed.length ? `/inventory/products/edit?id=${saved.productId}` : '/inventory/products')
      } else {
        const body = {}
        if (form.title.trim() !== product.title) body.title = form.title.trim()
        if (descriptionKnown && form.description.trim() !== (product.description ?? '')) {
          if (form.description.trim()) body.description = form.description.trim()
          else body.removeDescription = true
        } else if (!descriptionKnown && form.description.trim()) body.description = form.description.trim()
        if (form.categoryId !== (product.categoryId == null ? '' : String(product.categoryId))) {
          if (form.categoryId) body.categoryId = Number(form.categoryId)
          else body.removeCategory = true
        }
        if (form.status !== product.status) body.status = form.status
        if (specsTouched && !(specsKnown && isPlainObject(product.specifications) && sameObject(product.specifications, specifications))) body.specifications = specifications
        if (Object.keys(body).length) {
          const saved = await updateProduct(product.productId, body)
          commitProduct(mergeSaved(product, saved))
          recheckProducts()
          setFlash(`${saved.title} saved.`)
        }
        navigate('/inventory/products')
      }
    } catch (err) {
      setError(err.message)
      setSaving(false)
      setProgress('')
    }
  }

  async function onDelete() {
    setError('')
    try {
      await deleteProduct(product.productId)
      forgetProduct(product.productId)
      recheckProducts()
      setFlash(`${product.title} deleted.`)
      navigate('/inventory/products')
    } catch (err) {
      setError(err.message)
    }
  }

  async function removeVariant(v) {
    setVariantError('')
    try {
      await deleteVariant(v.variantId)
      changeProduct(product.productId, (p) => ({ ...p, variants: p.variants.filter((x) => x.variantId !== v.variantId) }))
      recheckProducts()
    } catch (err) {
      setVariantError(err.message)
    }
  }

  if (loadError) {
    return (
      <div className="inv-tab">
        <div className="ui-state ui-state--error" role="alert">
          <p>{loadError}</p>
          <button type="button" className="btn btn-outline btn-small" onClick={() => window.location.reload()}>
            Try again
          </button>
        </div>
      </div>
    )
  }
  if ((editing && !product) || !catQ.data) {
    return (
      <div className="inv-tab" aria-busy="true">
        <span className="sr-only">Loading…</span>
        <FormSkeleton fields={6} />
      </div>
    )
  }

  const variants = product?.variants ?? []
  const shownImage = product ? primaryImage(product.images)?.imageUrl ?? thumbOf(product) : null

  return (
    <div className="inv-tab">
      <Notice kind="success">{flash?.kind !== 'error' ? flash?.text : ''}</Notice>
      <Notice kind="error">{flash?.kind === 'error' ? flash.text : ''}</Notice>
      {!editable && <Notice kind="info">Your role can look at this product but not change it.</Notice>}

      <form onSubmit={onSubmit} noValidate>
        <fieldset className="inv-fieldset" disabled={!editable || saving}>
          <div className="ui-record-head inv-record">
            <Thumb src={shownImage} name={form.title || 'New product'} size="xl" />
            <div className="inv-record-side">
              <h2 className="ui-record-name">{form.title.trim() || 'New product'}</h2>
              <p className="ui-record-sub">
                {editing ? (
                  <>
                    <StatusChip status={form.status} />
                    <span>{variants.length} {variants.length === 1 ? 'variant' : 'variants'}</span>
                    <span>{stockOf(variants)} in stock</span>
                    {categoryName(product.categoryId) && <span>{categoryName(product.categoryId)}</span>}
                  </>
                ) : (
                  'Fill in the details, then add images and variants once it is saved.'
                )}
              </p>
            </div>
          </div>

          <h3 className="ui-fsec">Details</h3>
          <div className="inv-grid">
            <div className="inv-span">
              <Field label="Product name">
                {(id) => (
                  <input id={id} type="text" value={form.title} onChange={set('title')} maxLength={MAX_TITLE} placeholder="For example, Dell Inspiron 15 Laptop" autoComplete="off" autoFocus={!editing} required />
                )}
              </Field>
            </div>
            <Field label="Category" optional>
              {(id) => (
                <SearchSelect id={id} value={form.categoryId} options={categoryOptions} onChange={set('categoryId')} chooseText="No category" placeholder="Search categories" emptyText="No category matches that." />
              )}
            </Field>
            <div className="field">
              <span className="field-label">Status</span>
              <Segmented label="Status" value={form.status} options={STATUS_OPTIONS} onChange={set('status')} />
              <p className="field-hint">Only Active products are sold. Draft is a work in progress.</p>
            </div>
            <div className="inv-span">
              <Field label="Description" optional>
                {(id) => <textarea id={id} rows={4} value={form.description} onChange={set('description')} placeholder="What is it, and who is it for?" />}
              </Field>
              {!descriptionKnown && <p className="field-hint">The saved description can’t be shown until the server sends it. Typing one here replaces it.</p>}
            </div>
          </div>

          <h3 className="ui-fsec">Specifications</h3>
          {!specsKnown && (
            <Notice kind="info">
              The saved specifications can’t be shown until the server sends them. Rows you add here will replace what is saved.
            </Notice>
          )}
          <PairsEditor
            rows={rows}
            onChange={(next) => {
              setRows(next)
              setSpecsTouched(true)
            }}
            noun="specification"
            keyLabel="Specification"
            valueLabel="Detail"
            keyPlaceholder="RAM"
            valuePlaceholder="16 GB DDR4"
            addLabel="Add specification"
            emptyText="No specifications yet. Add details like RAM, Storage or Warranty, each with its own header."
            suggestions={specHints}
          />
        </fieldset>

        {!editing ? (
          <fieldset className="inv-fieldset" disabled={!editable || saving}>
            <h3 className="ui-fsec">Product image</h3>
            <ImageManager local max={PRODUCT_IMAGES} images={newImages} onChange={setNewImages} />

            <h3 className="ui-fsec inv-fsec-row">
              Variants
              <button type="button" className="btn btn-outline btn-small" onClick={() => setDraftDialog({})}>
                <Icon name="plus" />
                Add variant
              </button>
            </h3>
            {drafts.length === 0 ? (
              <p className="inv-pairs-empty">Add at least one variant. A variant is one buyable version, like “16 GB · Black”, with its own SKU, price, attributes and up to 5 images.</p>
            ) : (
              <div className="ui-ltable inv-vtable" style={{ '--ui-cols': DRAFT_COLS }}>
                <ListColumns columns={['Variant', 'Attributes', 'Price', '']} />
                <ul className="ui-lrows">
                  {drafts.map((d) => (
                    <li key={d.key} className="ui-lrow inv-lrow" onClick={(e) => !e.target.closest('button, a') && setDraftDialog({ key: d.key })}>
                      <Thumb src={primaryImage(d.images)?.imageUrl ?? null} name={d.title || d.sku} size="sm" />
                      <div className="ui-lrow-title">
                        <h3>
                          <button type="button" className="inv-linkish" onClick={() => setDraftDialog({ key: d.key })}>
                            {d.title || d.sku}
                          </button>
                        </h3>
                        <span>{d.title ? d.sku : ''}</span>
                      </div>
                      <div className="ui-lrow-body">
                        {orderedEntries(d.attributes, 'attributes').length ? (
                          <ul className="inv-chips">
                            {orderedEntries(d.attributes, 'attributes').map(([k, val]) => (
                              <li key={k} title={`${k}: ${val}`}>
                                <b>{k}</b> {String(val)}
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <span className="ui-muted">{d.images.length} of 5 images</span>
                        )}
                      </div>
                      <span className="inv-num">{priceText(Number(d.price), session?.currency)}</span>
                      <div className="ui-lrow-actions">
                        <button type="button" className="ui-link-btn" onClick={() => setDraftDialog({ key: d.key })}>
                          Edit
                        </button>
                        <ConfirmButton label="Remove" question="Remove?" onConfirm={() => setDrafts((l) => l.filter((x) => x.key !== d.key))} />
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </fieldset>
        ) : (
          <>
            <h3 className="ui-fsec">Product image</h3>
            <ImageManager
              productId={product.productId}
              images={product.images ?? []}
              canEdit={canUpdate}
              max={PRODUCT_IMAGES}
              onChange={(images) => changeProduct(product.productId, (p) => ({ ...p, images }))}
            />

            <h3 className="ui-fsec inv-fsec-row">
              Variants
              {canCreate && (
                <button type="button" className="btn btn-outline btn-small" onClick={() => setDialog({ variantId: null })}>
                  <Icon name="plus" />
                  Add variant
                </button>
              )}
            </h3>
            <Notice kind="error">{variantError}</Notice>
            {variants.length === 0 ? (
              <p className="inv-pairs-empty">No variants yet. A variant is one buyable version, like “16 GB · Black”, with its own SKU and price.</p>
            ) : (
              <div className="ui-ltable inv-vtable" style={{ '--ui-cols': VARIANT_COLS }}>
                <ListColumns columns={['Variant', 'Attributes', 'Price', 'Stock', '']} />
                <ul className="ui-lrows">
                  {variants.map((v) => (
                    <li key={v.variantId} className="ui-lrow inv-lrow" onClick={(e) => !e.target.closest('button, a') && setDialog({ variantId: v.variantId })}>
                      <Thumb src={primaryImage(v.images)?.imageUrl ?? null} name={v.title || v.sku} size="sm" />
                      <div className="ui-lrow-title">
                        <h3>
                          <button type="button" className="inv-linkish" onClick={() => setDialog({ variantId: v.variantId })}>
                            {v.title || v.sku}
                          </button>
                        </h3>
                        <span>{v.title ? v.sku : ''}</span>
                      </div>
                      <div className="ui-lrow-body">
                        {orderedEntries(v.attributes, 'attributes').length ? (
                          <ul className="inv-chips">
                            {orderedEntries(v.attributes, 'attributes').map(([k, val]) => (
                              <li key={k} title={`${k}: ${val}`}>
                                <b>{k}</b> {String(val)}
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <span className="inv-none">No attributes</span>
                        )}
                      </div>
                      <span className="inv-num">{priceText(v.price, session?.currency)}</span>
                      <StockLabel count={v.stock?.available ?? 0} />
                      <div className="ui-lrow-actions">
                        <button type="button" className="ui-link-btn" onClick={() => setDialog({ variantId: v.variantId })}>
                          {canUpdate ? 'Edit' : 'View'}
                        </button>
                        {canDelete && <ConfirmButton label="Delete" question="Delete?" onConfirm={() => removeVariant(v)} />}
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </>
        )}

        <Notice kind="error">{error}</Notice>
        <div className="ui-row-actions inv-actions">
          {editing && canDelete && (
            <span className="inv-actions-start">
              <ConfirmButton label="Delete product" question="Delete this product?" onConfirm={onDelete} />
            </span>
          )}
          <Link to="/inventory/products" className="btn btn-quiet">
            Cancel
          </Link>
          {editable && (
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? <Busy>{progress || 'Saving'}</Busy> : editing ? 'Save changes' : 'Create product'}
            </button>
          )}
        </div>
      </form>

      {draftDialog && (
        <Dialog wide title={draftDialog.key ? 'Edit variant' : 'Add a variant'} subtitle={form.title.trim() || 'New product'} onClose={() => setDraftDialog(null)}>
          <VariantForm
            key={draftDialog.key ?? 'new'}
            dialog
            draft
            initial={drafts.find((d) => d.key === draftDialog.key) ?? null}
            takenSkus={drafts.filter((d) => d.key !== draftDialog.key).map((d) => d.sku)}
            onClose={() => setDraftDialog(null)}
            onDraftSave={(v) => {
              setDrafts((l) => (l.some((x) => x.key === v.key) ? l.map((x) => (x.key === v.key ? v : x)) : [...l, v]))
              setDraftDialog(null)
            }}
          />
        </Dialog>
      )}

      {dialog && (
        <Dialog
          wide
          title={dialog.variantId == null ? 'Add a variant' : 'Edit variant'}
          subtitle={product?.title}
          onClose={() => setDialog(null)}
        >
          <VariantForm
            key={dialog.variantId ?? 'new'}
            dialog
            productId={product.productId}
            variantId={dialog.variantId}
            notice={dialog.created ? 'Variant created. You can add up to 5 images below.' : ''}
            onCreated={(v) => setDialog({ variantId: v.variantId, created: true })}
            onSaved={() => setDialog(null)}
            onDeleted={() => setDialog(null)}
            onClose={() => setDialog(null)}
          />
        </Dialog>
      )}
    </div>
  )
}
