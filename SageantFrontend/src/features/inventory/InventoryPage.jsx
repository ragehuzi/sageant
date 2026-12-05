import { Fragment, useDeferredValue, useMemo, useState } from 'react'
import AppShell from '@/shared/components/app-shell/AppShell.jsx'
import Busy from '@/shared/components/Busy.jsx'
import { Notice } from '@/shared/components/form/FormParts.jsx'
import { FilterTabs, OpsSearch, OpsState, OpsToolbar, SampleNote, Section, StatusChip } from '@/shared/components/ops/OpsParts.jsx'
import { matches } from '@/shared/lib/listing.js'
import { setQueryData, useQuery } from '@/shared/lib/cache.js'
import { PRODUCTS_KEY, SHORTAGES_KEY, invalidateBusiness } from '@/shared/lib/keys.js'
import { useSession } from '@/shared/lib/session.js'
import { can } from '@/shared/lib/access.js'
import { adjustStock, listProducts, listShortages } from './api.js'
import './Inventory.css'

const FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'low', label: 'Low' },
  { value: 'out', label: 'Out of stock' },
]

export default function InventoryPage() {
  const session = useSession()
  const products = useQuery(PRODUCTS_KEY, listProducts)
  const shortages = useQuery(SHORTAGES_KEY, listShortages)
  const [filter, setFilter] = useState('all')
  const [query, setQuery] = useState('')
  const deferredQuery = useDeferredValue(query)
  const [editing, setEditing] = useState(0) // productId with the adjust form open
  const [notice, setNotice] = useState(null)

  const canAdjust = can(session, 'inventory', 'update')
  const list = useMemo(() => products.data ?? [], [products.data])

  const counts = useMemo(() => {
    const c = { all: list.length, low: 0, out: 0 }
    for (const p of list) if (c[p.stockStatus] != null) c[p.stockStatus] += 1
    return c
  }, [list])

  const rows = list.filter((p) => (filter === 'all' || p.stockStatus === filter) && matches(deferredQuery, p.name, p.sku))

  function saved(product, change) {
    setQueryData(PRODUCTS_KEY, (old) => (old ?? []).map((p) => (p.productId === product.productId ? product : p)))
    setEditing(0)
    setNotice({
      kind: 'success',
      text: `${product.name}: ${change > 0 ? '+' : ''}${change} on hand. Check stock on the Orders page to fill short orders.`,
    })
    invalidateBusiness()
  }

  return (
    <AppShell title="Inventory" description="Stock on hand, reserved for orders, and what is still free to sell." permission="inventory">
      <SampleNote>Products and stock are demo rows kept by the API; they reset when it restarts.</SampleNote>
      <Notice kind={notice?.kind}>{notice?.text}</Notice>

      {shortages.data?.length > 0 && (
        <Section title="Shortages" id="inv-shortages" aside={<span className="inv-aside">Missing units across short orders</span>}>
          <div className="ops-table-wrap inv-short-table">
            <table className="ops-table">
              <thead>
                <tr>
                  <th scope="col">Item</th>
                  <th scope="col" className="ops-num">Units short</th>
                  <th scope="col" className="ops-num">Order lines</th>
                  <th scope="col" className="ops-num">Available now</th>
                </tr>
              </thead>
              <tbody>
                {shortages.data.map((s) => (
                  <tr key={s.sku}>
                    <td>
                      <span className="ops-strong">{s.name}</span>
                      <span className="ops-sub">{s.sku}</span>
                    </td>
                    <td className="ops-num">
                      <span className="ops-alert-text">{s.unitsShort}</span>
                    </td>
                    <td className="ops-num">{s.ordersAffected}</td>
                    <td className="ops-num">{s.available}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>
      )}

      <Section title="Products" id="inv-products">
        <OpsToolbar>
          <FilterTabs
            label="Filter products by stock"
            options={FILTERS.map((f) => ({ ...f, count: counts[f.value] }))}
            value={filter}
            onChange={setFilter}
          />
          <OpsSearch value={query} onChange={setQuery} label="Search products" />
        </OpsToolbar>

        <OpsState
          loading={products.isLoading}
          error={products.error?.message}
          onRetry={products.refetch}
          empty={rows.length === 0}
          emptyTitle={list.length ? 'No products match' : 'No products yet'}
          emptyText={list.length ? 'Try another filter or search.' : undefined}
        >
          <div className="ops-table-wrap">
            <table className="ops-table">
              <thead>
                <tr>
                  <th scope="col">Product</th>
                  <th scope="col" className="ops-num">On hand</th>
                  <th scope="col" className="ops-num ops-hide-sm">Reserved</th>
                  <th scope="col" className="ops-num">Available</th>
                  <th scope="col" className="ops-num ops-hide-sm">Reorder at</th>
                  <th scope="col">Status</th>
                  {canAdjust && (
                    <th scope="col">
                      <span className="sr-only">Actions</span>
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {rows.map((p) => (
                  <Fragment key={p.productId}>
                    <tr className={editing === p.productId ? 'inv-row is-open' : 'inv-row'}>
                      <td>
                        <span className="ops-strong">{p.name}</span>
                        <span className="ops-sub">{p.sku}</span>
                      </td>
                      <td className="ops-num">{p.onHand}</td>
                      <td className="ops-num ops-hide-sm">{p.reserved}</td>
                      <td className="ops-num ops-strong">{p.available}</td>
                      <td className="ops-num ops-hide-sm">{p.reorderLevel}</td>
                      <td>
                        <StatusChip type="stock" value={p.stockStatus} />
                      </td>
                      {canAdjust && (
                        <td className="inv-action">
                          <button
                            type="button"
                            className="btn btn-outline btn-small"
                            aria-expanded={editing === p.productId}
                            onClick={() => setEditing(editing === p.productId ? 0 : p.productId)}
                          >
                            Adjust
                          </button>
                        </td>
                      )}
                    </tr>
                    {editing === p.productId && (
                      <tr className="inv-adjust-row">
                        <td colSpan={canAdjust ? 7 : 6}>
                          <AdjustForm product={p} onCancel={() => setEditing(0)} onSaved={saved} />
                        </td>
                      </tr>
                    )}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
        </OpsState>
      </Section>
    </AppShell>
  )
}

// Inline form under a product row: add a delivery or correct the count.
function AdjustForm({ product, onCancel, onSaved }) {
  const [reason, setReason] = useState('restock')
  const [qty, setQty] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(e) {
    e.preventDefault()
    const change = Number(qty)
    // same rules as the API
    if (!Number.isInteger(change) || change === 0) return setError('Enter a whole number that is not 0.')
    if (reason === 'restock' && change < 0) return setError('A restock must add stock. Use "Correction" to remove units.')
    if (product.onHand + change < product.reserved)
      return setError(`On hand can't go below ${product.reserved}, the units reserved for orders.`)

    setBusy(true)
    setError('')
    try {
      const updated = await adjustStock(product.productId, { qtyChange: change, reason, note: note.trim() || undefined })
      onSaved(updated, change)
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  const idBase = `inv-${product.productId}`
  return (
    <form className="inv-adjust" onSubmit={submit} aria-label={`Adjust stock for ${product.name}`}>
      <div className="inv-field">
        <label htmlFor={`${idBase}-reason`}>Type</label>
        <select id={`${idBase}-reason`} value={reason} onChange={(e) => setReason(e.target.value)}>
          <option value="restock">Restock (delivery)</option>
          <option value="adjustment">Correction (+ or −)</option>
        </select>
      </div>
      <div className="inv-field inv-field--qty">
        <label htmlFor={`${idBase}-qty`}>Units</label>
        <input
          id={`${idBase}-qty`}
          type="number"
          inputMode="numeric"
          step="1"
          value={qty}
          onChange={(e) => setQty(e.target.value)}
          placeholder={reason === 'restock' ? '10' : '-2'}
          required
          autoFocus
        />
      </div>
      <div className="inv-field inv-field--note">
        <label htmlFor={`${idBase}-note`}>
          Note <span className="inv-optional">(optional)</span>
        </label>
        <input id={`${idBase}-note`} value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} placeholder="Supplier delivery" />
      </div>
      <div className="inv-adjust-actions">
        <button type="button" className="btn btn-quiet btn-small" onClick={onCancel} disabled={busy}>
          Cancel
        </button>
        <button type="submit" className="btn btn-primary btn-small" disabled={busy}>
          {busy ? <Busy>Saving</Busy> : 'Save'}
        </button>
      </div>
      {error && (
        <p className="inv-error" role="alert">
          {error}
        </p>
      )}
    </form>
  )
}
