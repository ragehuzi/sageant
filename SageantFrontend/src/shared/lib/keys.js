import { invalidate } from './cache.js'

// Cache keys for business data, shared because one change shows on several pages
// (a stock check changes orders, inventory and the dashboard).
export const DASHBOARD_KEY = 'dashboard'
export const ORDERS_KEY = 'orders'
export const PRODUCTS_KEY = 'products'
export const SHORTAGES_KEY = 'shortages'
export const MESSAGES_KEY = 'messages'
export const RUNS_KEY = 'runs'
export const orderKey = (id) => `order:${id}`
export const runKey = (id) => `run:${id}`

// After any business change: mark all of it old so every page refreshes quietly.
export function invalidateBusiness() {
  ;[DASHBOARD_KEY, ORDERS_KEY, 'order', PRODUCTS_KEY, SHORTAGES_KEY, MESSAGES_KEY, RUNS_KEY, 'run'].forEach(invalidate)
}
