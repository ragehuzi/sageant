import { useState } from 'react'
import AppShell from '@/shared/components/app-shell/AppShell.jsx'
import Busy from '@/shared/components/Busy.jsx'
import { Notice } from '@/shared/components/form/FormParts.jsx'
import { ConfirmAction, OpsState, SampleNote, Section, StatusChip, TableSkeleton, TitleCrumb } from '@/shared/components/ops/OpsParts.jsx'
import { getQueryData, setQueryData, useQuery } from '@/shared/lib/cache.js'
import { ORDERS_KEY, orderKey, invalidateBusiness } from '@/shared/lib/keys.js'
import { Link } from '@/shared/lib/nav.jsx'
import { useSession } from '@/shared/lib/session.js'
import { can } from '@/shared/lib/access.js'
import { formatDateTime, formatMoney } from '@/shared/lib/format.js'
import { cancelOrder, fulfilOrder, getOrder } from './api.js'

// One order: header with status and actions, then items, customer and messages.
export default function OrderView({ id }) {
  const session = useSession()
  const { data, error, isLoading, refetch } = useQuery(orderKey(id), () => getOrder(id))
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState(null)

  // the list row fills the header straight away while the full order loads
  const row = (getQueryData(ORDERS_KEY) ?? []).find((o) => o.orderId === id)
  const order = data ?? row
  const currency = order?.currency || session?.currency

  async function act(fn, done) {
    setBusy(true)
    setNotice(null)
    try {
      const updated = await fn(id)
      setQueryData(orderKey(id), updated)
      setNotice({ kind: 'success', text: done })
      invalidateBusiness()
    } catch (err) {
      setNotice({ kind: 'error', text: err.message })
    } finally {
      setBusy(false)
    }
  }

  const number = order?.orderNumber ?? `Order ${id}`
  const canFulfil = order?.status === 'ready' && can(session, 'orders', 'update')
  const canCancel = order && !['fulfilled', 'cancelled'].includes(order.status) && can(session, 'orders', 'delete')

  return (
    <AppShell title={<TitleCrumb to="/orders" parent="Orders" current={number} />} crumb={`Orders · ${number}`} permission="orders">
      <SampleNote />

      {!order ? (
        <OpsState loading={isLoading} error={error?.message} onRetry={refetch} skeleton={<TableSkeleton rows={3} cols={4} />} />
      ) : (
        <>
          <div className="orders-head">
            <div className="orders-head-main">
              <h2 className="orders-head-title">
                {order.orderNumber}
                <StatusChip type="order" value={order.status} />
              </h2>
              <p className="orders-head-sub">
                {formatMoney(order.total, currency)} · placed {formatDateTime(order.placedAt)}
                {order.checkedAt && <> · stock checked {formatDateTime(order.checkedAt)}</>}
              </p>
              {order.tags?.length > 0 && (
                <ul className="orders-tags" aria-label="Tags">
                  {order.tags.map((t) => (
                    <li key={t}>{t}</li>
                  ))}
                </ul>
              )}
            </div>
            {(canFulfil || canCancel) && (
              <div className="orders-head-actions">
                {canCancel && (
                  <ConfirmAction
                    label="Cancel order"
                    question={`Cancel ${order.orderNumber}?`}
                    yes="Cancel order"
                    disabled={busy}
                    onConfirm={() => act(cancelOrder, `${order.orderNumber} cancelled.`)}
                  />
                )}
                {canFulfil && (
                  <button
                    type="button"
                    className="btn btn-primary btn-small"
                    disabled={busy}
                    onClick={() => act(fulfilOrder, `${order.orderNumber} fulfilled. Its stock has left the shelf.`)}
                  >
                    {busy ? <Busy>Saving</Busy> : 'Mark fulfilled'}
                  </button>
                )}
              </div>
            )}
          </div>

          <Notice kind={notice?.kind}>{notice?.text}</Notice>
          {order.status === 'short' && (
            <Notice kind="info">
              This order is short, so no stock is reserved for it yet. Restock on the{' '}
              <Link to="/inventory">Inventory</Link> page, then check stock again from Orders.
            </Notice>
          )}

          <Section title="Items" id="order-items">
            {!data ? (
              <TableSkeleton rows={2} cols={4} />
            ) : (
              <div className="ops-table-wrap">
                <table className="ops-table">
                  <thead>
                    <tr>
                      <th scope="col">Item</th>
                      <th scope="col" className="ops-hide-sm">SKU</th>
                      <th scope="col" className="ops-num">Qty</th>
                      <th scope="col" className="ops-num">Price</th>
                      <th scope="col" className="ops-num">Missing</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.items.map((i, n) => (
                      <tr key={`${i.sku}-${n}`}>
                        <td className="ops-strong">{i.name}</td>
                        <td className="ops-hide-sm">{i.sku}</td>
                        <td className="ops-num">{i.quantity}</td>
                        <td className="ops-num">{formatMoney(i.unitPrice, currency)}</td>
                        <td className="ops-num">
                          {i.shortQty > 0 ? <span className="ops-alert-text">{i.shortQty}</span> : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Section>

          {data && (
            <div className="orders-cols">
              <Section title="Customer" id="order-customer">
                {data.customer ? (
                  <dl className="orders-facts">
                    <dt>Name</dt>
                    <dd>{data.customer.fullName}</dd>
                    <dt>Email</dt>
                    <dd>{data.customer.email ?? '—'}</dd>
                    <dt>WhatsApp</dt>
                    <dd>{data.customer.phone ?? 'No number'}</dd>
                    <dt>Consent</dt>
                    <dd>{data.customer.whatsAppOptIn ? 'Agreed to WhatsApp messages' : 'Has not agreed to WhatsApp messages'}</dd>
                  </dl>
                ) : (
                  <p className="ops-muted">No customer on this order.</p>
                )}
              </Section>

              <Section title="Customer messages" id="order-messages">
                {data.messages.length ? (
                  <ul className="orders-msgs">
                    {data.messages.map((m) => (
                      <li key={m.messageId}>
                        <StatusChip type="message" value={m.status} />
                        <span>{formatDateTime(m.sentAt ?? m.createdAt)}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="ops-muted">No messages yet.</p>
                )}
                {data.messages.length > 0 && can(session, 'messages') && (
                  <Link to="/messages" className="orders-link">
                    Open messages
                  </Link>
                )}
              </Section>
            </div>
          )}
        </>
      )}
    </AppShell>
  )
}
