import { request } from '@/shared/lib/http.js'
import { authHeader, clearSession } from '@/shared/lib/session.js'

// Read-only numbers for the dashboard, from the orders, products and customers endpoints (API.md #31, #42, #56).
const API = '/api/sageant'

export const ORDERS_KEY = 'dash:orders'
export const STOCK_KEY = 'dash:stock'
export const CUSTOMERS_COUNT_KEY = 'dash:customers'

async function call(path) {
  try {
    return await request(`${API}${path}`, { headers: authHeader() })
  } catch (err) {
    if (err.status === 401) {
      clearSession()
      err.message = 'Your session ended. Please sign in again.'
    }
    throw err
  }
}

// The newest orders (up to 300): { orderId, customerName, orderStatus, paymentStatus, currency, total, itemCount, placedAt, createdAt }
export async function loadOrders() {
  const out = []
  for (let page = 1; page <= 6; page += 1) {
    const data = await call(`/orders?page=${page}&pageSize=50`)
    out.push(...(data?.items ?? []))
    if (!data?.items?.length || out.length >= (data.totalCount ?? 0)) break
  }
  return out
}

// Variants of active products with their stock: { variantId, sku, name, available, onHand }
export async function loadStock() {
  const out = []
  for (let page = 1; page <= 10; page += 1) {
    const data = await call(`/products?status=ACTIVE&page=${page}&pageSize=50&sortBy=title`)
    for (const p of data?.items ?? []) {
      for (const v of p.variants ?? []) {
        out.push({ variantId: v.variantId, sku: v.sku, name: `${p.title}${v.title ? ` · ${v.title}` : ''}`, available: v.stock?.available ?? 0, onHand: v.stock?.onHand ?? 0 })
      }
    }
    if (!data?.items?.length || page * 50 >= (data.totalCount ?? 0)) break
  }
  return out
}

export async function loadCustomerCount() {
  const data = await call('/customers?page=1&pageSize=1')
  return data?.totalCount ?? 0
}
