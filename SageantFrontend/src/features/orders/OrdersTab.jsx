import { useDeferredValue, useMemo, useState } from 'react'
import { Notice } from '@/shared/components/form/FormParts.jsx'
import Segmented from '@/shared/components/ui/Segmented.jsx'
import { ListColumns, ListSearch, ListState, MoreMenu } from '@/shared/components/ui/UiParts.jsx'
import { matches, openRow, takeFlash } from '@/shared/components/ui/uiHelpers.js'
import { can } from '@/shared/lib/access.js'
import { invalidate, prefetch, useQuery } from '@/shared/lib/cache.js'
import { Link, navigate } from '@/shared/lib/nav.jsx'
import { useSession } from '@/shared/lib/session.js'
import { deleteOrder, listAllOrders, ORDER_STATUS_LABEL, ORDER_STATUSES, ordersKey, PAYMENT_METHOD_LABEL } from './api.js'
import { dateText, money } from './format.js'
import { OrderRowsSkeleton, OrderStatus, PaymentStatus } from './parts.jsx'
import { forgetOrder } from './store.js'

const COLS = 'minmax(7.5rem, 0.9fr) minmax(9rem, 1.3fr) 5rem minmax(9.5rem, 1fr) 7.5rem 8.5rem 2.5rem'
const PAGE = 25
const FILTERS = [{ value: '', label: 'All' }, ...ORDER_STATUSES.map((s) => ({ value: s, label: ORDER_STATUS_LABEL[s] }))]
const prefetchFilter = (s) => prefetch(ordersKey(s), () => listAllOrders(s))

// Orders as a list view: number and date, customer, items, payment, total, stage.
export default function OrdersTab() {
  const session = useSession()
  const canDelete = can(session, 'orders', 'delete')
  const [status, setStatus] = useState('')
  const [query, setQuery] = useState('')
  const [shown, setShown] = useState(PAGE)
  const [flash] = useState(() => takeFlash())
  const [rowError, setRowError] = useState({})

  const { data: orders, error, isLoading, refetch } = useQuery(ordersKey(status), () => listAllOrders(status))

  const search = useDeferredValue(query)
  const filtered = useMemo(
    () => (orders ?? []).filter((o) => matches(search, `#${o.orderId}`, String(o.orderId), o.customerName ?? 'guest', o.paymentMethod)),
    [orders, search],
  )
  const visible = filtered.slice(0, shown)

  async function remove(o) {
    setRowError((e) => ({ ...e, [o.orderId]: '' }))
    try {
      await deleteOrder(o.orderId)
      forgetOrder(o.orderId)
      invalidate('orders')
    } catch (err) {
      setRowError((e) => ({ ...e, [o.orderId]: err.message }))
    }
  }

  return (
    <div className="ord-tab">
      <div className="ui-list-head">
        <div className="ord-toolbar-start">
          <ListSearch value={query} onChange={(v) => { setQuery(v); setShown(PAGE) }} label="Search by order number or customer" />
        </div>
        <div className="ord-toolbar-end">
          <p className="ui-list-count">{orders ? `${filtered.length} ${filtered.length === 1 ? 'order' : 'orders'}` : ''}</p>
          <div className="ord-filter">
            <Segmented label="Show orders that are" value={status} options={FILTERS} onChange={(s) => { setStatus(s); setShown(PAGE) }} onPrefetch={prefetchFilter} />
          </div>
        </div>
      </div>

      <Notice kind={flash?.kind}>{flash?.text}</Notice>

      <ListState
        loading={isLoading}
        error={error?.message}
        onRetry={() => refetch().catch(() => {})}
        skeleton={<OrderRowsSkeleton cols={COLS} />}
        empty={orders && !filtered.length}
        emptyTitle={query ? 'No order matches that' : status ? `No ${ORDER_STATUS_LABEL[status].toLowerCase()} orders` : 'No orders yet'}
        emptyText={query ? 'Try another order number or customer.' : status ? 'Orders in this stage show up here.' : 'Add your first order with “Create order”.'}
      >
        <div className="ui-ltable" style={{ '--ui-cols': COLS }}>
          <ListColumns columns={['Order', 'Customer', 'Items', 'Payment', 'Total', 'Status', '']} />
          <ul className="ui-lrows ord-rows">
            {visible.map((o) => {
              const to = `/orders/edit?id=${o.orderId}`
              const deletable = canDelete && (o.orderStatus === 'PENDING' || o.orderStatus === 'CANCELLED')
              return (
                <li key={o.orderId} className="ui-lrow ord-lrow" onClick={openRow(to)}>
                  <div className="ui-lrow-title">
                    <h3>
                      <Link to={to}>Order #{o.orderId}</Link>
                    </h3>
                    <span>{dateText(o.placedAt ?? o.createdAt)}</span>
                  </div>
                  <span className="ui-lrow-text ord-ellipsis" title={o.customerName ?? ''}>
                    {o.customerName ?? <span className="ord-none">Guest</span>}
                  </span>
                  <span className="ord-num">{o.itemCount} {o.itemCount === 1 ? 'item' : 'items'}</span>
                  <div className="ord-pay">
                    <PaymentStatus status={o.paymentStatus} />
                    {o.paymentMethod && <span>{PAYMENT_METHOD_LABEL[o.paymentMethod] ?? o.paymentMethod}</span>}
                  </div>
                  <span className="ord-money">{money(o.total, o.currency)}</span>
                  <OrderStatus status={o.orderStatus} />
                  <div className="ui-lrow-actions">
                    <MoreMenu
                      label={`Actions for order ${o.orderId}`}
                      items={[
                        { label: 'Open', icon: 'edit', onSelect: () => navigate(to) },
                        deletable && { label: 'Delete', icon: 'trash', danger: true, confirm: `Delete order #${o.orderId}?`, onSelect: () => remove(o) },
                      ].filter(Boolean)}
                    />
                  </div>
                  {rowError[o.orderId] && <Notice kind="error">{rowError[o.orderId]}</Notice>}
                </li>
              )
            })}
          </ul>
        </div>
        {filtered.length > visible.length && (
          <div className="ord-more">
            <button type="button" className="btn btn-outline btn-small" onClick={() => setShown((n) => n + PAGE)}>
              Show {Math.min(PAGE, filtered.length - visible.length)} more
            </button>
            <span className="ui-muted">Showing {visible.length} of {filtered.length}</span>
          </div>
        )}
      </ListState>
    </div>
  )
}
