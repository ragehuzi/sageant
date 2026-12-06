import { useMemo, useState } from 'react'
import Busy from '@/shared/components/Busy.jsx'
import SearchSelect from '@/shared/components/form/SearchSelect.jsx'
import Icon from '@/shared/components/Icon.jsx'
import { ConfirmButton } from '@/shared/components/ui/UiParts.jsx'
import { useQuery } from '@/shared/lib/cache.js'
import { listVariantOptions, VARIANT_OPTIONS_KEY } from './api.js'
import { money } from './format.js'
import { checkLine, lineTotal, optionalMoney, parseMoney } from './money.js'

const MAX_TITLE = 255

// One order line. The boxes keep what is typed; when one loses focus and the line is valid, the change is
// handed up (`onCommit`), where it is saved (existing order) or kept in the form (new order).
function LineRow({ line, currency, editable, onCommit, onRemove }) {
  const [q, setQ] = useState(String(line.quantity))
  const [p, setP] = useState(String(line.unitPrice))
  const [d, setD] = useState(String(line.discountTotal ?? 0))
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const problem = checkLine({ quantity: q, unitPrice: p, discountTotal: d })
  const amount = problem ? null : lineTotal(q, parseMoney(p), optionalMoney(d))
  const changed = q.trim() !== String(line.quantity) || p.trim() !== String(line.unitPrice) || d.trim() !== String(line.discountTotal ?? 0)

  async function commit() {
    if (!changed) return setError(problem)
    if (problem) return setError(problem)
    setError('')
    setBusy(true)
    try {
      await onCommit(line.id, { quantity: Number(q), unitPrice: parseMoney(p), discountTotal: optionalMoney(d) })
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  async function remove() {
    setError('')
    try {
      await onRemove(line.id)
    } catch (err) {
      setError(err.message)
    }
  }

  const onKey = (e) => e.key === 'Enter' && (e.preventDefault(), e.currentTarget.blur())
  const label = line.title

  return (
    <li className={`ord-line${busy ? ' is-busy' : ''}`}>
      <div className="ord-line-item">
        <strong title={line.title}>{line.title}</strong>
        <span>{line.sku ? line.sku : line.variantId ? '' : 'Other item'}</span>
      </div>
      {editable ? (
        <>
          <input className="ord-in" inputMode="numeric" value={q} onChange={(e) => setQ(e.target.value)} onBlur={commit} onKeyDown={onKey} aria-label={`Quantity of ${label}`} aria-invalid={!!problem} />
          <input className="ord-in" inputMode="decimal" value={p} onChange={(e) => setP(e.target.value)} onBlur={commit} onKeyDown={onKey} aria-label={`Unit price of ${label}`} aria-invalid={!!problem} />
          <input className="ord-in" inputMode="decimal" value={d} onChange={(e) => setD(e.target.value)} onBlur={commit} onKeyDown={onKey} aria-label={`Discount on ${label}, in ${currency}`} aria-invalid={!!problem} />
        </>
      ) : (
        <>
          <span className="ord-cell ord-cell--num" data-label="Qty">{line.quantity}</span>
          <span className="ord-cell ord-cell--num" data-label="Unit price">{money(line.unitPrice, currency)}</span>
          <span className="ord-cell ord-cell--num" data-label="Discount">{Number(line.discountTotal) ? money(line.discountTotal, currency) : '—'}</span>
        </>
      )}
      <span className="ord-line-amount" data-label="Amount">{busy ? <Busy>Saving</Busy> : amount == null ? '—' : money(amount, currency)}</span>
      <span className="ord-line-x">
        {editable && <ConfirmButton label="Remove" question="Remove?" onConfirm={remove} />}
      </span>
      {error && (
        <p className="ord-line-error" role="alert">
          {error}
        </p>
      )}
    </li>
  )
}

// A line for something that is not a product variant ("Gift wrap", "Delivery fee").
function OtherItem({ onAdd, onClose }) {
  const [title, setTitle] = useState('')
  const [q, setQ] = useState('1')
  const [p, setP] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e) {
    e.preventDefault()
    if (!title.trim()) return setError('Enter a name for the item.')
    const problem = checkLine({ quantity: q, unitPrice: p, discountTotal: 0 })
    if (problem) return setError(problem)
    setBusy(true)
    setError('')
    try {
      await onAdd({ variantId: null, title: title.trim(), sku: '', quantity: Number(q), unitPrice: parseMoney(p), discountTotal: 0 })
      onClose()
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <form className="ord-other" onSubmit={submit} noValidate>
      <label className="ord-other-title">
        <span>Item name</span>
        <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={MAX_TITLE} placeholder="Gift wrap" autoComplete="off" autoFocus />
      </label>
      <label>
        <span>Qty</span>
        <input inputMode="numeric" value={q} onChange={(e) => setQ(e.target.value)} />
      </label>
      <label>
        <span>Unit price</span>
        <input inputMode="decimal" value={p} onChange={(e) => setP(e.target.value)} placeholder="0.00" />
      </label>
      <div className="ord-other-actions">
        <button type="button" className="btn btn-quiet btn-small" onClick={onClose} disabled={busy}>
          Cancel
        </button>
        <button type="submit" className="btn btn-primary btn-small" disabled={busy}>
          {busy ? <Busy>Adding</Busy> : 'Add item'}
        </button>
      </div>
      {error && (
        <p className="ord-line-error" role="alert">
          {error}
        </p>
      )}
    </form>
  )
}

// The items of an order: a table of lines (quantity, price and discount can be edited) and the picker to add more.
// `lines`: [{ id, variantId, sku, title, quantity, unitPrice, discountTotal }]. Money is in `currency`.
export default function LineItems({ lines, currency, editable, onAdd, onCommit, onRemove }) {
  const variants = useQuery(editable ? VARIANT_OPTIONS_KEY : null, listVariantOptions)
  const [other, setOther] = useState(false)
  const [error, setError] = useState('')
  const [adding, setAdding] = useState(false)

  const options = useMemo(
    () =>
      (variants.data ?? []).map((v) => ({
        value: String(v.variantId),
        label: `${v.productTitle}${v.title ? ` · ${v.title}` : ''}`,
        hint: `${v.sku} · ${money(v.price, currency)}${v.available > 0 ? ` · ${v.available} in stock` : ' · out of stock'}`,
      })),
    [variants.data, currency],
  )

  async function pick(value) {
    const v = variants.data?.find((x) => String(x.variantId) === value)
    if (!v) return
    setError('')
    setAdding(true)
    try {
      await onAdd({ variantId: v.variantId, sku: v.sku, title: `${v.productTitle}${v.title ? ` - ${v.title}` : ''}`, quantity: 1, unitPrice: v.price, discountTotal: 0 })
    } catch (err) {
      setError(err.message)
    } finally {
      setAdding(false)
    }
  }

  return (
    <div className="ord-items">
      {editable && (
        <div className="ord-add">
          <div className="ord-add-pick">
            <SearchSelect
              value=""
              options={options}
              onChange={pick}
              disabled={adding}
              chooseText={variants.isLoading ? 'Loading products…' : adding ? 'Adding…' : 'Add a product variant'}
              placeholder="Search by product, variant or SKU"
              emptyText="No variant matches that. Active products only."
            />
          </div>
          <button type="button" className="btn btn-outline" onClick={() => setOther((o) => !o)} aria-expanded={other}>
            <Icon name="plus" />
            Other item
          </button>
        </div>
      )}
      {variants.error && !variants.data && <p className="ord-line-error" role="alert">{variants.error.message}</p>}
      {error && (
        <p className="ord-line-error" role="alert">
          {error}
        </p>
      )}
      {other && editable && <OtherItem onAdd={onAdd} onClose={() => setOther(false)} />}

      {lines.length === 0 ? (
        <p className="ord-empty">No items yet. Add a product variant above, or “Other item” for things like delivery or gift wrap.</p>
      ) : (
        <>
          <div className="ord-lines-head" aria-hidden="true">
            <span>Item</span>
            <span>Qty</span>
            <span>Unit price</span>
            <span>Discount</span>
            <span>Amount</span>
            <span />
          </div>
          <ul className="ord-lines">
            {lines.map((l) => (
              // a new key when the saved values change, so the boxes show what the server kept
              <LineRow key={`${l.id}:${l.quantity}:${l.unitPrice}:${l.discountTotal}`} line={l} currency={currency} editable={editable} onCommit={onCommit} onRemove={onRemove} />
            ))}
          </ul>
        </>
      )}
    </div>
  )
}
