import { useEffect, useMemo, useRef, useState } from 'react'
import Busy from '@/shared/components/Busy.jsx'
import AddressFields from '@/shared/components/form/AddressFields.jsx'
import { Field, Notice } from '@/shared/components/form/FormParts.jsx'
import SearchSelect from '@/shared/components/form/SearchSelect.jsx'
import Icon from '@/shared/components/Icon.jsx'
import Segmented from '@/shared/components/ui/Segmented.jsx'
import { ConfirmButton, FormSkeleton } from '@/shared/components/ui/UiParts.jsx'
import { setFlash, takeFlash } from '@/shared/components/ui/uiHelpers.js'
import { addressToForm, formToAddress, sameAddress } from '@/shared/lib/address.js'
import { can, isOwner } from '@/shared/lib/access.js'
import { getQueryData, invalidate, useQuery } from '@/shared/lib/cache.js'
import { Link, navigate } from '@/shared/lib/nav.jsx'
import { useSession } from '@/shared/lib/session.js'
import {
  addItem,
  createOrder,
  CUSTOMER_OPTIONS_KEY,
  deleteItem,
  deleteOrder,
  getOrder,
  listCustomerOptions,
  orderKey,
  PAYMENT_METHOD_LABEL,
  PAYMENT_METHODS,
  PAYMENT_STATUS_LABEL,
  PAYMENT_STATUSES,
  updateItem,
  updateOrder,
  VARIANT_OPTIONS_KEY,
} from './api.js'
import { dateText, fromLocalInput, money, toLocalInput } from './format.js'
import Invoice from './Invoice.jsx'
import LineItems from './LineItems.jsx'
import { checkLine, computeTotals, optionalMoney } from './money.js'
import { OrderStatus, PaymentStatus, Stages } from './parts.jsx'
import { commitOrder, forgetOrder, useOrder } from './store.js'
import { takeStock } from './stock.js'

const LIST = '/orders'
const MAX_NOTE = 2000
const METHOD_OPTIONS = [{ value: '', label: 'Not set' }, ...PAYMENT_METHODS.map((m) => ({ value: m, label: PAYMENT_METHOD_LABEL[m] }))]
const PAY_OPTIONS = PAYMENT_STATUSES.map((s) => ({ value: s, label: PAYMENT_STATUS_LABEL[s] }))
const VIEW_OPTIONS = [
  { value: 'order', label: 'Order' },
  { value: 'invoice', label: 'Invoice' },
]

// The next stages an order can move to (the API allows any change; these are the ones that make sense).
const NEXT = {
  PENDING: [
    { to: 'CONFIRMED', label: 'Confirm order', primary: true },
    { to: 'CANCELLED', label: 'Cancel order', danger: true },
  ],
  CONFIRMED: [
    { to: 'COMPLETED', label: 'Mark completed', primary: true },
    { to: 'SHORTAGE', label: 'Report shortage' },
    { to: 'CANCELLED', label: 'Cancel order', danger: true },
  ],
  SHORTAGE: [
    { to: 'CONFIRMED', label: 'Confirm order', primary: true },
    { to: 'CANCELLED', label: 'Cancel order', danger: true },
  ],
}
const ITEMS_LOCKED = ['COMPLETED', 'CANCELLED'] // the API refuses item changes on these
const HAS_INVOICE = ['CONFIRMED', 'COMPLETED']

const itemsToLines = (items) =>
  (items ?? []).map((i) => ({ id: i.orderItemId, variantId: i.variantId ?? null, sku: i.sku ?? '', title: i.title, quantity: i.quantity, unitPrice: Number(i.unitPrice), discountTotal: Number(i.discountTotal) }))

const moneyText = (n) => String(Number(n ?? 0))
const totalsFrom = (t) => ({ subtotal: t.subtotal, shippingTotal: t.shippingTotal, discountTotal: t.discountTotal, taxTotal: t.taxTotal, total: t.total })
let draftN = 0

// Create an order (/orders/new) or open one (/orders/edit?id=): customer and payment, shipping address,
// items, totals. A new order stays PENDING; on an existing one the stage buttons move it on, and from
// CONFIRMED the invoice is available. Items of an existing order are saved as they change (the API
// recalculates the totals); the rest is saved with "Save changes".
export default function OrderEditor({ orderId }) {
  const session = useSession()
  const editing = orderId != null
  const canCreate = can(session, 'orders', 'create')
  const canUpdate = can(session, 'orders', 'update')
  const canDelete = can(session, 'orders', 'delete')

  const orderQ = useOrder(editing ? orderId : null)
  const order = editing ? orderQ.data ?? null : null
  const customersQ = useQuery(CUSTOMER_OPTIONS_KEY, listCustomerOptions)
  const customers = customersQ.data // array, or null when the server has no customers service

  const [form, setForm] = useState({ customerId: '', paymentMethod: '', paymentStatus: 'UNPAID', placedAt: toLocalInput(), note: '', shipping: '', discount: '', tax: '' })
  const [address, setAddress] = useState(addressToForm(null))
  const [drafts, setDrafts] = useState([]) // lines of a new order
  const [view, setView] = useState('order')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [moving, setMoving] = useState(false)
  const [notice, setNotice] = useState(() => takeFlash())

  // Fill once, when the order first arrives (a background refresh never undoes typing).
  const filled = useRef(false)
  useEffect(() => {
    if (!order || filled.current) return
    filled.current = true
    setForm({
      customerId: order.customerId == null ? '' : String(order.customerId),
      paymentMethod: order.paymentMethod ?? '',
      paymentStatus: order.paymentStatus,
      placedAt: order.placedAt ? toLocalInput(order.placedAt) : '',
      note: order.note ?? '',
      shipping: moneyText(order.shippingTotal),
      discount: moneyText(order.discountTotal),
      tax: moneyText(order.taxTotal),
    })
    setAddress(addressToForm(order.shippingAddress))
  }, [order])

  const currency = order?.currency ?? session?.currency ?? 'PKR'
  const lines = editing ? itemsToLines(order?.items) : drafts
  const itemsEditable = editing ? canUpdate && !ITEMS_LOCKED.includes(order?.orderStatus) : canCreate
  const headerEditable = editing ? canUpdate : canCreate
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e?.target ? e.target.value : e }))

  const shipping = optionalMoney(form.shipping)
  const discount = optionalMoney(form.discount)
  const tax = optionalMoney(form.tax)
  const sums = useMemo(
    () => computeTotals(lines, { shipping: Number.isNaN(shipping) ? 0 : shipping, discount: Number.isNaN(discount) ? 0 : discount, tax: Number.isNaN(tax) ? 0 : tax }),
    [lines, shipping, discount, tax],
  )

  // ----- customers -----
  const customerOptions = useMemo(() => {
    const list = (customers ?? []).map((c) => ({ value: String(c.customerId), label: c.fullName || c.email || c.phoneE164 || `Customer ${c.customerId}`, hint: [c.email, c.phoneE164].filter(Boolean).join(' · ') }))
    const known = order?.customer && !list.some((o) => o.value === String(order.customerId))
    return [{ value: '', label: 'Guest (no customer)' }, ...(known ? [{ value: String(order.customerId), label: order.customer.fullName || order.customer.email || `Customer ${order.customerId}` }] : []), ...list]
  }, [customers, order])
  const pickedCustomer = customers?.find((c) => String(c.customerId) === form.customerId)
  const emptyAddress = Object.values(address).every((v) => !v.trim())

  function chooseCustomer(value) {
    setForm((f) => ({ ...f, customerId: value }))
    const c = customers?.find((x) => String(x.customerId) === value)
    if (c?.defaultAddress && emptyAddress) setAddress(addressToForm(c.defaultAddress))
  }

  // ----- items: a new order keeps them in the form, an existing one saves each change -----
  async function freshOrder() {
    const o = await getOrder(orderId)
    commitOrder(o)
    return o
  }
  const latest = () => getQueryData(orderKey(orderId)) ?? order

  async function onAddLine(item) {
    if (!editing) {
      setDrafts((l) => {
        const same = item.variantId && l.find((x) => x.variantId === item.variantId)
        if (same) return l.map((x) => (x === same ? { ...x, quantity: x.quantity + item.quantity } : x))
        return [...l, { ...item, id: `d${(draftN += 1)}` }]
      })
      return
    }
    const body = item.variantId
      ? { variantId: item.variantId, quantity: item.quantity, unitPrice: item.unitPrice, discountTotal: item.discountTotal }
      : { title: item.title, quantity: item.quantity, unitPrice: item.unitPrice, discountTotal: item.discountTotal }
    const res = await addItem(orderId, body)
    commitOrder({ ...latest(), ...totalsFrom(res.orderTotals), items: [...latest().items, res.item] })
  }

  async function onCommitLine(id, patch) {
    if (!editing) {
      setDrafts((l) => l.map((x) => (x.id === id ? { ...x, ...patch } : x)))
      return
    }
    const old = latest().items.find((i) => i.orderItemId === id)
    const body = {}
    if (patch.quantity !== old.quantity) body.quantity = patch.quantity
    if (patch.unitPrice !== Number(old.unitPrice)) body.unitPrice = patch.unitPrice
    if (patch.discountTotal !== Number(old.discountTotal)) body.discountTotal = patch.discountTotal
    if (!Object.keys(body).length) return
    const res = await updateItem(id, body)
    commitOrder({ ...latest(), ...totalsFrom(res.orderTotals), items: latest().items.map((i) => (i.orderItemId === id ? res.item : i)) })
  }

  async function onRemoveLine(id) {
    if (!editing) {
      setDrafts((l) => l.filter((x) => x.id !== id))
      return
    }
    await deleteItem(id)
    await freshOrder() // the delete answers with no totals: read the order again
  }

  // ----- what changed in the header (existing order) -----
  function headerChanges() {
    if (!order) return {}
    const body = {}
    const was = (v) => v ?? ''
    if (form.customerId !== was(order.customerId == null ? '' : String(order.customerId))) {
      if (form.customerId) body.customerId = Number(form.customerId)
      else body.removeCustomer = true
    }
    if (form.paymentMethod !== was(order.paymentMethod)) {
      if (form.paymentMethod) body.paymentMethod = form.paymentMethod
      else body.removePaymentMethod = true
    }
    if (form.paymentStatus !== order.paymentStatus) body.paymentStatus = form.paymentStatus
    if (form.placedAt !== (order.placedAt ? toLocalInput(order.placedAt) : '')) {
      if (form.placedAt) body.placedAt = fromLocalInput(form.placedAt)
      else body.removePlacedAt = true
    }
    if (form.note.trim() !== was(order.note)) {
      if (form.note.trim()) body.note = form.note.trim()
      else body.removeNote = true
    }
    const addr = formToAddress(address, order.shippingAddress)
    if (!sameAddress(addr, order.shippingAddress ?? null)) {
      if (addr) body.shippingAddress = addr
      else body.removeShippingAddress = true
    }
    if (!Number.isNaN(shipping) && shipping !== Number(order.shippingTotal)) body.shippingTotal = shipping
    if (!Number.isNaN(discount) && discount !== Number(order.discountTotal)) body.discountTotal = discount
    if (!Number.isNaN(tax) && tax !== Number(order.taxTotal)) body.taxTotal = tax
    return body
  }
  const dirty = editing && Object.keys(headerChanges()).length > 0

  function problem() {
    if (Number.isNaN(shipping)) return 'Enter the shipping as an amount, with up to 2 decimals.'
    if (Number.isNaN(discount)) return 'Enter the order discount as an amount, with up to 2 decimals.'
    if (Number.isNaN(tax)) return 'Enter the tax as an amount, with up to 2 decimals.'
    if (form.note.length > MAX_NOTE) return `The note can be up to ${MAX_NOTE} characters.`
    if (!editing) {
      if (!drafts.length) return 'Add at least one item.'
      const bad = drafts.map((l) => checkLine(l)).find(Boolean)
      if (bad) return bad
    }
    if (sums.negative) return 'The discount is more than the order amount.'
    return ''
  }

  async function onSubmit(e) {
    e.preventDefault()
    const p = problem()
    if (p) return setError(p)
    setSaving(true)
    setError('')
    try {
      if (!editing) {
        const addr = formToAddress(address, null)
        const saved = await createOrder({
          ...(form.customerId ? { customerId: Number(form.customerId) } : {}),
          ...(form.paymentMethod ? { paymentMethod: form.paymentMethod } : {}),
          paymentStatus: form.paymentStatus,
          ...(form.placedAt ? { placedAt: fromLocalInput(form.placedAt) } : {}),
          shippingTotal: shipping,
          discountTotal: discount,
          taxTotal: tax,
          ...(addr ? { shippingAddress: addr } : {}),
          ...(form.note.trim() ? { note: form.note.trim() } : {}),
          items: drafts.map((l) =>
            l.variantId
              ? { variantId: l.variantId, quantity: l.quantity, unitPrice: l.unitPrice, discountTotal: l.discountTotal }
              : { title: l.title, quantity: l.quantity, unitPrice: l.unitPrice, discountTotal: l.discountTotal },
          ),
        })
        commitOrder(saved)
        invalidate('orders')
        setFlash('Order created. It stays Pending until you confirm it.')
        navigate(`/orders/edit?id=${saved.orderId}`)
        return
      }
      const body = headerChanges()
      if (Object.keys(body).length) {
        const saved = await updateOrder(orderId, body)
        commitOrder(saved)
        invalidate('orders')
        setNotice({ kind: 'success', text: 'Order saved.' })
      } else setNotice({ kind: 'info', text: 'Nothing to save: no changes.' })
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  // ----- stages -----
  async function moveTo(status, doneText) {
    setError('')
    setNotice(null)
    if (dirty) return setError('Save your changes first, then change the stage.')
    if (status === 'CONFIRMED' && !latest().items.length) return setError('Add at least one item before confirming.')
    // Completing a sale takes the sold quantities out of stock (owner login only: that is the stock API's rule).
    const items = latest().items
    const sells = status === 'COMPLETED' && items.some((i) => i.variantId != null)
    if (sells && !isOwner(session)) return setError('Only the owner can complete an order, because it lowers the stock.')
    setMoving(true)
    let undoStock = null
    try {
      if (sells) undoStock = await takeStock(items)
      const saved = await updateOrder(orderId, { orderStatus: status })
      commitOrder(saved)
      invalidate('orders')
      if (sells) {
        invalidate('products')
        invalidate(VARIANT_OPTIONS_KEY)
      }
      setNotice({ kind: 'success', text: doneText })
      setView(HAS_INVOICE.includes(status) && status === 'CONFIRMED' ? 'invoice' : 'order')
    } catch (err) {
      if (undoStock) await undoStock() // the order didn't move, so give the stock back
      setError(err.message)
    } finally {
      setMoving(false)
    }
  }

  async function markPaid() {
    setError('')
    setMoving(true)
    try {
      const saved = await updateOrder(orderId, { paymentStatus: 'PAID' })
      commitOrder(saved)
      setForm((f) => ({ ...f, paymentStatus: 'PAID' }))
      invalidate('orders')
      setNotice({ kind: 'success', text: 'Marked as paid.' })
    } catch (err) {
      setError(err.message)
    } finally {
      setMoving(false)
    }
  }

  async function onDelete() {
    setError('')
    try {
      await deleteOrder(orderId)
      forgetOrder(orderId)
      invalidate('orders')
      setFlash(`Order #${orderId} deleted.`)
      navigate(LIST)
    } catch (err) {
      setError(err.message)
    }
  }

  // ----- loading and errors -----
  if (editing && !order) {
    if (orderQ.error) {
      return (
        <div className="ord-tab">
          <Notice kind="error">{orderQ.error.status === 404 ? 'That order doesn’t exist.' : orderQ.error.message}</Notice>
          <Link to={LIST} className="btn btn-outline">Back to orders</Link>
        </div>
      )
    }
    return (
      <div className="ord-tab" aria-busy="true">
        <span className="sr-only">Loading…</span>
        <FormSkeleton fields={6} />
      </div>
    )
  }

  const stage = order?.orderStatus
  const actions = editing && canUpdate ? NEXT[stage] ?? [] : []
  const showInvoice = editing && HAS_INVOICE.includes(stage)
  const canPay = editing && canUpdate && ['CONFIRMED', 'COMPLETED'].includes(stage) && order.paymentStatus !== 'PAID' && order.paymentStatus !== 'REFUNDED'
  const customerName = order?.customer?.fullName || order?.customer?.email

  return (
    <div className="ord-tab ord-editor">
      <Notice kind={notice?.kind}>{notice?.text}</Notice>
      {!headerEditable && <Notice kind="info">Your role can look at this order but not change it.</Notice>}

      <div className="ui-record-head ord-record">
        <span className="ord-tile" aria-hidden="true">
          <Icon name="orders" />
        </span>
        <div className="ord-record-side">
          <h2 className="ui-record-name">{editing ? `Order #${order.orderId}` : 'New order'}</h2>
          <p className="ui-record-sub">
            {editing ? (
              <>
                <OrderStatus status={order.orderStatus} />
                <PaymentStatus status={order.paymentStatus} />
                <span>{dateText(order.placedAt ?? order.createdAt, true)}</span>
                <span>{customerName ?? 'Guest'}</span>
              </>
            ) : (
              'Pick a customer, add the items and save. It stays Pending until you confirm it.'
            )}
          </p>
        </div>
        <div className="ord-record-total">
          <span>Total</span>
          <strong>{money(editing && !dirty && view === 'order' ? order.total : sums.total, currency)}</strong>
        </div>
      </div>

      {editing && (
        <div className="ord-stagebar ord-noprint">
          <Stages status={stage} />
          <div className="ord-stage-actions">
            {actions.map((a) =>
              a.danger ? (
                <ConfirmButton key={a.to} label={a.label} question={`${a.label}?`} onConfirm={() => moveTo(a.to, 'Order cancelled.')} disabled={moving} />
              ) : (
                <button
                  key={a.to}
                  type="button"
                  className={`btn ${a.primary ? 'btn-primary' : 'btn-outline'}`}
                  disabled={moving}
                  onClick={() => moveTo(a.to, a.to === 'CONFIRMED' ? 'Order confirmed. The invoice is ready.' : a.to === 'COMPLETED' ? 'Order completed. Stock was updated.' : 'Marked as a shortage.')}
                >
                  {moving ? <Busy>Saving</Busy> : a.label}
                </button>
              ),
            )}
            {canPay && (
              <button type="button" className="btn btn-outline" disabled={moving} onClick={markPaid}>
                <Icon name="check" />
                Mark as paid
              </button>
            )}
          </div>
        </div>
      )}

      {showInvoice && (
        <div className="ord-viewswitch ord-noprint">
          <Segmented label="View" value={view} options={VIEW_OPTIONS} onChange={setView} />
        </div>
      )}

      {view === 'invoice' && showInvoice ? (
        <Invoice order={order} />
      ) : (
        <form onSubmit={onSubmit} noValidate>
          <fieldset className="ord-fieldset" disabled={!headerEditable || saving}>
            <h3 className="ui-fsec">Customer and payment</h3>
            <div className="ui-grid2">
              <Field
                label="Customer"
                optional
                hint={customers === null ? 'The customers service isn’t on your server yet, so orders are guest orders for now.' : 'Leave empty for a guest order.'}
              >
                {(id) => (
                  <SearchSelect
                    id={id}
                    value={form.customerId}
                    options={customerOptions}
                    onChange={chooseCustomer}
                    disabled={customers === null && !form.customerId}
                    chooseText={customersQ.isLoading ? 'Loading customers…' : 'Guest (no customer)'}
                    placeholder="Search customers"
                    emptyText="No customer matches that."
                  />
                )}
              </Field>
              <Field label="Order date">
                {(id) => <input id={id} type="datetime-local" value={form.placedAt} onChange={set('placedAt')} />}
              </Field>
              <Field label="Payment method" optional>
                {(id) => <SearchSelect id={id} value={form.paymentMethod} options={METHOD_OPTIONS} onChange={set('paymentMethod')} chooseText="Not set" placeholder="Search" />}
              </Field>
              <Field label="Payment status">
                {(id) => <SearchSelect id={id} value={form.paymentStatus} options={PAY_OPTIONS} onChange={set('paymentStatus')} chooseText="Unpaid" placeholder="Search" />}
              </Field>
            </div>

            <h3 className="ui-fsec ord-fsec-row">
              Shipping address
              {pickedCustomer?.defaultAddress && !sameAddress(formToAddress(address, null), pickedCustomer.defaultAddress) && (
                <button type="button" className="btn btn-outline btn-small" onClick={() => setAddress(addressToForm(pickedCustomer.defaultAddress))}>
                  Use customer’s address
                </button>
              )}
            </h3>
            <AddressFields value={address} onChange={setAddress} />
          </fieldset>

          <h3 className="ui-fsec">Items</h3>
          <LineItems lines={lines} currency={currency} editable={itemsEditable && !saving} onAdd={onAddLine} onCommit={onCommitLine} onRemove={onRemoveLine} />
          {editing && ITEMS_LOCKED.includes(stage) && <p className="ui-muted ord-locked">Items can’t be changed on a {stage === 'COMPLETED' ? 'completed' : 'cancelled'} order.</p>}

          <fieldset className="ord-fieldset" disabled={!headerEditable || saving}>
            <div className="ord-totals">
              <dl>
                <div>
                  <dt>Subtotal</dt>
                  <dd>{money(sums.subtotal, currency)}</dd>
                </div>
                <div>
                  <dt><label htmlFor="ord-shipping">Shipping ({currency})</label></dt>
                  <dd><input id="ord-shipping" className="ord-in" inputMode="decimal" value={form.shipping} onChange={set('shipping')} placeholder="0" aria-invalid={Number.isNaN(shipping)} /></dd>
                </div>
                <div>
                  <dt><label htmlFor="ord-discount">Discount ({currency})</label></dt>
                  <dd><input id="ord-discount" className="ord-in" inputMode="decimal" value={form.discount} onChange={set('discount')} placeholder="0" aria-invalid={Number.isNaN(discount)} /></dd>
                </div>
                <div>
                  <dt><label htmlFor="ord-tax">Tax ({currency})</label></dt>
                  <dd><input id="ord-tax" className="ord-in" inputMode="decimal" value={form.tax} onChange={set('tax')} placeholder="0" aria-invalid={Number.isNaN(tax)} /></dd>
                </div>
                <div className="is-total">
                  <dt>Total</dt>
                  <dd>{money(sums.total, currency)}</dd>
                </div>
              </dl>
            </div>

            <h3 className="ui-fsec">Note</h3>
            <Field label="Note" optional hint="For your team, for example “Call before delivery”.">
              {(id) => <textarea id={id} rows={3} value={form.note} onChange={set('note')} maxLength={MAX_NOTE} placeholder="Anything to remember about this order" />}
            </Field>
          </fieldset>

          <Notice kind="error">{error}</Notice>
          <div className="ui-row-actions ord-actions">
            {editing && canDelete && (stage === 'PENDING' || stage === 'CANCELLED') && (
              <span className="ord-actions-start">
                <ConfirmButton label="Delete order" question="Delete this order?" onConfirm={onDelete} />
              </span>
            )}
            <Link to={LIST} className="btn btn-quiet">
              {editing ? 'Back to orders' : 'Cancel'}
            </Link>
            {headerEditable && (
              <button type="submit" className="btn btn-primary" disabled={saving || (editing && !dirty)}>
                {saving ? <Busy>Saving</Busy> : editing ? 'Save changes' : 'Create order'}
              </button>
            )}
          </div>
        </form>
      )}
      {view === 'invoice' && showInvoice && <Notice kind="error">{error}</Notice>}
    </div>
  )
}
