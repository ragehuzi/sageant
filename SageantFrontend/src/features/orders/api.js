import { request } from '@/shared/lib/http.js'
import { authHeader, clearSession } from '@/shared/lib/session.js'

// Orders and their items (API.md #42 to #51), plus two read-only lookups for the order form:
// customers (GET /customers, not on the server yet) and variants (from GET /products).
const API = '/api/sageant'

async function call(path, { method = 'GET', body } = {}) {
  try {
    return await request(`${API}${path}`, {
      method,
      headers: { ...authHeader(), ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    })
  } catch (err) {
    if (err.status === 401) {
      clearSession()
      err.message = 'Your session ended. Please sign in again.'
    }
    throw err
  }
}

export const ORDER_STATUSES = ['PENDING', 'CONFIRMED', 'SHORTAGE', 'COMPLETED', 'CANCELLED']
export const ORDER_STATUS_LABEL = { PENDING: 'Pending', CONFIRMED: 'Confirmed', SHORTAGE: 'Shortage', COMPLETED: 'Completed', CANCELLED: 'Cancelled' }
export const PAYMENT_STATUSES = ['UNPAID', 'PARTIAL', 'PAID', 'REFUNDED']
export const PAYMENT_STATUS_LABEL = { UNPAID: 'Unpaid', PARTIAL: 'Partly paid', PAID: 'Paid', REFUNDED: 'Refunded' }
export const PAYMENT_METHODS = ['COD', 'CARD', 'BANK_TRANSFER', 'WALLET']
export const PAYMENT_METHOD_LABEL = { COD: 'Cash on delivery', CARD: 'Card', BANK_TRANSFER: 'Bank transfer', WALLET: 'Wallet' }

// ---------- Cache keys (shared/lib/cache.js) ----------
export const ordersKey = (status = '') => `orders:${status || 'ALL'}`
export const orderKey = (id) => `order:${id}`
export const CUSTOMER_OPTIONS_KEY = 'order-customers'
export const VARIANT_OPTIONS_KEY = 'order-variants'

// Every order with this status (all when empty), newest first, pages of 50 joined.
// Items: { orderId, customerId, customerName, orderStatus, paymentStatus, paymentMethod, currency, total, itemCount, placedAt, createdAt }
export async function listAllOrders(status = '') {
  const out = []
  for (let page = 1; page <= 20; page += 1) {
    const data = await call(`/orders?${status ? `orderStatus=${status}&` : ''}page=${page}&pageSize=50`)
    out.push(...(data?.items ?? []))
    if (!data?.items?.length || out.length >= (data.totalCount ?? 0)) break
  }
  return out
}

// One order with its customer and items (the shape of API.md #43).
export const getOrder = (id) => call(`/orders/${id}`)

// body: { customerId?, paymentMethod?, paymentStatus?, placedAt?, shippingTotal?, discountTotal?, taxTotal?, shippingAddress?, note?, items: [...] }
export const createOrder = (body) => call('/orders', { method: 'POST', body })

// Send only what changes. To clear: removeCustomer / removePaymentMethod / removeShippingAddress / removeNote / removePlacedAt = true.
export const updateOrder = (id, body) => call(`/orders/${id}`, { method: 'PATCH', body })

// Only PENDING or CANCELLED orders can be deleted (409 otherwise).
export const deleteOrder = (id) => call(`/orders/${id}`, { method: 'DELETE' })

// Items: each answers { item, orderTotals } and recalculates the order.
export const addItem = (orderId, body) => call(`/orders/${orderId}/items`, { method: 'POST', body })
export const updateItem = (itemId, body) => call(`/order-items/${itemId}`, { method: 'PATCH', body })
export const deleteItem = (itemId) => call(`/order-items/${itemId}`, { method: 'DELETE' })

// Customers to pick from. null = the server has no customers service yet (the order is then a guest order).
export async function listCustomerOptions() {
  const out = []
  try {
    for (let page = 1; page <= 20; page += 1) {
      const data = await call(`/customers?page=${page}&pageSize=50`)
      if (Array.isArray(data)) return data
      out.push(...(data?.items ?? []))
      if (!data?.items?.length || out.length >= (data.totalCount ?? 0)) break
    }
    return out
  } catch (err) {
    if (err.status === 404 || err.status === 405) return null
    throw err
  }
}

// Every variant of the Active products, flat, for the "add item" picker:
// { variantId, sku, title, productTitle, price, available }
export async function listVariantOptions() {
  const out = []
  for (let page = 1; page <= 20; page += 1) {
    const data = await call(`/products?status=ACTIVE&page=${page}&pageSize=50&sortBy=title`)
    for (const p of data?.items ?? []) {
      for (const v of p.variants ?? []) {
        out.push({ variantId: v.variantId, sku: v.sku, title: v.title ?? '', productTitle: p.title, price: Number(v.price), available: v.stock?.available ?? 0 })
      }
    }
    if (!data?.items?.length || (page * 50) >= (data.totalCount ?? 0)) break
  }
  return out
}

// Stock of one variant, read fresh by its SKU (exact match): { onHand, reserved, available }.
export async function getVariantStock(variantId, sku) {
  const data = await call(`/products?sku=${encodeURIComponent(sku)}&pageSize=50`)
  for (const p of data?.items ?? []) {
    const v = (p.variants ?? []).find((x) => x.variantId === variantId)
    if (v) return { onHand: v.stock?.onHand ?? 0, reserved: v.stock?.reserved ?? 0, available: v.stock?.available ?? 0 }
  }
  throw new Error(`Couldn't read the stock of ${sku}. Open the product and try again.`)
}

// PATCH /variants/{id}/stock (API.md #55, owner token only).
export const setVariantOnHand = (variantId, onHand) => call(`/variants/${variantId}/stock`, { method: 'PATCH', body: { onHand } })
