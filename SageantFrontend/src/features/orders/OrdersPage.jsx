import { useDeferredValue, useMemo, useState } from 'react'
import AppShell from '@/shared/components/app-shell/AppShell.jsx'
import Icon from '@/shared/components/Icon.jsx'
import Busy from '@/shared/components/Busy.jsx'
import { Notice } from '@/shared/components/form/FormParts.jsx'
import { FilterTabs, OpsSearch, OpsState, OpsToolbar, SampleNote, StatusChip } from '@/shared/components/ops/OpsParts.jsx'
import { matches, queryId, rowOpener } from '@/shared/lib/listing.js'
import { useQuery, prefetch } from '@/shared/lib/cache.js'
import { ORDERS_KEY, orderKey, invalidateBusiness } from '@/shared/lib/keys.js'
import { Link, navigate } from '@/shared/lib/nav.jsx'
import { useSession } from '@/shared/lib/session.js'
import { can } from '@/shared/lib/access.js'
import { formatDateTime, formatMoney } from '@/shared/lib/format.js'
import { checkStock, getOrder, listOrders, syncOrders } from './api.js'
import OrderView from './OrderView.jsx'
import './Orders.css'

const FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'new', label: 'New' },
  { value: 'short', label: 'Short' },
  { value: 'ready', label: 'Ready' },
  { value: 'fulfilled', label: 'Fulfilled' },
  { value: 'cancelled', label: 'Cancelled' },
]

// /orders (list) and /orders/view?id= (one order)
export default function OrdersPage({ path }) {
  const session = useSession()
  const id = queryId()

  if (path === '/orders/view' && id > 0) {
    return <OrderView key={id} id={id} />
  }
  return <OrdersList session={session} />
}

function OrdersList({ session }) {
  const { data, error, isLoading, refetch } = useQuery(ORDERS_KEY, listOrders)
  const [filter, setFilter] = useState('all')
  const [query, setQuery] = useState('')
  const deferredQuery = useDeferredValue(query)
  const [busy, setBusy] = useState('') // 'sync' | 'check'
  const [notice, setNotice] = useState(null) // { kind, text }

  const canSync = can(session, 'orders', 'create')
  const canCheck = can(session, 'inventory', 'update')

  const counts = useMemo(() => {
    const c = { all: data?.length ?? 0 }
    for (const o of data ?? []) c[o.status] = (c[o.status] ?? 0) + 1
    return c
  }, [data])

  const rows = (data ?? []).filter(
    (o) => (filter === 'all' || o.status === filter) && matches(deferredQuery, o.orderNumber, o.customerName, ...(o.tags ?? [])),
  )

  async function run(kind) {
    setBusy(kind)
    setNotice(null)
    try {
      if (kind === 'sync') {
        const r = await syncOrders()
        setNotice({ kind: 'success', text: r.addedCount ? `Loaded ${r.addedCount} new orders from Shopify (sample).` : 'No new orders.' })
      } else {
        const r = await checkStock()
        setNotice({
          kind: r.shortCount ? 'info' : 'success',
          text: r.checkedCount
            ? `Checked ${r.checkedCount} orders: ${r.readyCount} ready, ${r.shortCount} short.`
            : 'No new or short orders to check.',
        })
        if (r.shortCount) setFilter('short')
      }
      invalidateBusiness()
    } catch (err) {
      setNotice({ kind: 'error', text: err.message })
    } finally {
      setBusy('')
    }
  }

  return (
    <AppShell
      title="Orders"
      description="Orders from Shopify and the result of their stock check."
      permission="orders"
      actions={
        (canSync || canCheck) && (
          <>
            {canCheck && (
              <button type="button" className="btn btn-outline" onClick={() => run('check')} disabled={!!busy}>
                <Icon name="inventory" />
                {busy === 'check' ? <Busy>Checking</Busy> : 'Check stock'}
              </button>
            )}
            {canSync && (
              <button type="button" className="btn btn-primary" onClick={() => run('sync')} disabled={!!busy}>
                <Icon name="refresh" />
                {busy === 'sync' ? <Busy>Loading</Busy> : 'Load new orders'}
              </button>
            )}
          </>
        )
      }
    >
      <SampleNote>Orders come from a sample Shopify store and reset when the API restarts.</SampleNote>
      <Notice kind={notice?.kind}>{notice?.text}</Notice>

      <OpsToolbar>
        <FilterTabs
          label="Filter orders by status"
          options={FILTERS.map((f) => ({ ...f, count: counts[f.value] ?? 0 }))}
          value={filter}
          onChange={setFilter}
        />
        <OpsSearch value={query} onChange={setQuery} label="Search orders" />
      </OpsToolbar>

      <OpsState
        loading={isLoading}
        error={error?.message}
        onRetry={refetch}
        empty={rows.length === 0}
        emptyTitle={data?.length ? 'No orders match' : 'No orders yet'}
        emptyText={data?.length ? 'Try another status or search.' : 'Use "Load new orders" to pull orders from Shopify.'}
      >
        <div className="ops-table-wrap">
          <table className="ops-table">
            <thead>
              <tr>
                <th scope="col">Order</th>
                <th scope="col">Customer</th>
                <th scope="col" className="ops-num">Items</th>
                <th scope="col" className="ops-num">Total</th>
                <th scope="col">Status</th>
                <th scope="col" className="ops-hide-sm">Placed</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((o) => (
                <tr
                  key={o.orderId}
                  className="is-link"
                  onClick={rowOpener(() => navigate(`/orders/view?id=${o.orderId}`))}
                  onPointerEnter={() => prefetch(orderKey(o.orderId), () => getOrder(o.orderId))}
                >
                  <td>
                    <Link to={`/orders/view?id=${o.orderId}`}>{o.orderNumber}</Link>
                    {o.tags?.length > 0 && <span className="ops-sub">{o.tags.join(', ')}</span>}
                  </td>
                  <td>
                    <span className="ops-ellipsis" title={o.customerName ?? ''}>
                      {o.customerName ?? '—'}
                    </span>
                  </td>
                  <td className="ops-num">{o.itemCount}</td>
                  <td className="ops-num">{formatMoney(o.total, o.currency || session?.currency)}</td>
                  <td>
                    <span className="orders-status">
                      <StatusChip type="order" value={o.status} />
                      {o.status === 'short' && o.shortCount > 0 && (
                        <span className="ops-alert-text orders-short">{o.shortCount} missing</span>
                      )}
                    </span>
                  </td>
                  <td className="ops-hide-sm">{formatDateTime(o.placedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </OpsState>
    </AppShell>
  )
}
