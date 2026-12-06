import { request } from '@/shared/lib/http.js'
import { authHeader, clearSession } from '@/shared/lib/session.js'

// The organisation's one Shopify connection (owner token only). API.md #52 to #54 and #61 to #64.
const URL = '/api/sageant/shopify-integration' // full record + edit (#52 to #54)
const SHOPIFY = '/api/sageant/shopify' // connect, status, orders, disconnect (#61 to #64)

// invalidate(SHOPIFY_KEY) also refreshes the status and orders keys (same prefix).
export const SHOPIFY_KEY = 'shopify'
export const SHOPIFY_STATUS_KEY = 'shopify:status'
export const SHOPIFY_ORDERS_KEY = 'shopify:orders'
export const DEFAULT_API_VERSION = '2026-10'
export const STATUS_LABEL = { ACTIVE: 'Active', DISABLED: 'Disabled', ERROR: 'Error' }

// Signed-in call. A 401 ends the session (the shell sends the person to sign in) and still throws.
async function call({ url = URL, method = 'GET', body } = {}) {
  try {
    return await request(url, {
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

// { integrationId, shopDomain, apiVersion, clientId, status } or null when nothing is connected yet (404).
// GET also sends the client secret back; it is dropped here on purpose, so the secret is never kept in
// memory or shown on screen. To change it, the person types a new one.
export async function getIntegration() {
  try {
    // eslint-disable-next-line no-unused-vars
    const { clientSecret, ...safe } = await call()
    return safe
  } catch (err) {
    if (err.status === 404) return null
    throw err
  }
}

// fields: { shopDomain, clientId, clientSecret, apiVersion?, status? } -> { integrationId, shopDomain, apiVersion, status }
export const connectStore = (fields) => call({ method: 'POST', body: fields })

// Send only what changes: shopDomain, apiVersion, clientId, clientSecret, status. None can be empty.
export const updateConnection = (fields) => call({ method: 'PATCH', body: fields })

// { connected, shopDomain, status }; never the secret.
export const getStatus = () => call({ url: `${SHOPIFY}/status` })

// { shopDomain, clientId, clientSecret } -> { connected, shopDomain, status }. The API tests the keys with Shopify first.
export const connect = (fields) => call({ url: `${SHOPIFY}/connect`, method: 'POST', body: fields })

// The store's latest 20 orders, read live from Shopify (nothing is saved):
// [{ id, orderNumber, createdAt, total, currency, paymentStatus, fulfillmentStatus, customerName, items: [{ title, sku, quantity }] }]
export const getOrders = () => call({ url: `${SHOPIFY}/orders` })

// Removes the saved connection.
export const disconnect = () => call({ url: `${SHOPIFY}/disconnect`, method: 'DELETE' })
