import { setQueryData, useQuery } from '@/shared/lib/cache.js'
import { getOrder, ORDER_STATUSES, orderKey, ordersKey } from './api.js'

// Orders are remembered twice: as one row per order inside each status list (what the list shows) and as
// one full record per order (what the form shows). commitOrder keeps both in step after a change.

export const useOrder = (id) => useQuery(id != null ? orderKey(id) : null, () => getOrder(id))

const summaryOf = (o) => ({
  orderId: o.orderId,
  customerId: o.customerId ?? null,
  customerName: o.customer?.fullName || o.customer?.email || o.customerName || null,
  orderStatus: o.orderStatus,
  paymentStatus: o.paymentStatus,
  paymentMethod: o.paymentMethod ?? null,
  currency: o.currency,
  total: o.total,
  itemCount: o.items?.length ?? o.itemCount ?? 0,
  placedAt: o.placedAt ?? null,
  createdAt: o.createdAt,
})

export function commitOrder(order) {
  setQueryData(orderKey(order.orderId), order)
  const row = summaryOf(order)
  for (const f of ['', ...ORDER_STATUSES]) {
    setQueryData(ordersKey(f), (list) => {
      if (!list) return list // never loaded: it will load fresh when opened
      const exists = list.some((o) => o.orderId === row.orderId)
      if (f && order.orderStatus !== f) return list.filter((o) => o.orderId !== row.orderId)
      return exists ? list.map((o) => (o.orderId === row.orderId ? row : o)) : [row, ...list]
    })
  }
}

export function forgetOrder(id) {
  setQueryData(orderKey(id), undefined)
  for (const f of ['', ...ORDER_STATUSES]) setQueryData(ordersKey(f), (list) => list?.filter((o) => o.orderId !== id))
}
