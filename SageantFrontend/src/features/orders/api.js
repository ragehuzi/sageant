import { apiCall } from '@/shared/lib/apiCall.js'

const ORDERS = '/api/sageant/orders'

// [{ orderId, orderNumber, source, status, customerName, itemCount, shortCount, total, currency, tags, placedAt, checkedAt }]
export const listOrders = () => apiCall(ORDERS)
// { ...order, customer: { fullName, email, phone (masked), whatsAppOptIn }, items: [...], messages: [...] }
export const getOrder = (id) => apiCall(`${ORDERS}/${id}`)
// Order Agent tool: pull new orders from Shopify (sample mode adds 3). { mode, addedCount, orders }
export const syncOrders = () => apiCall(`${ORDERS}/sync`, { method: 'POST' })
// Inventory Agent tool: check stock for every new or short order. { checkedCount, readyCount, shortCount, orders }
export const checkStock = () => apiCall('/api/sageant/inventory/check', { method: 'POST', body: {} })
export const fulfilOrder = (id) => apiCall(`${ORDERS}/${id}/fulfil`, { method: 'POST' })
export const cancelOrder = (id) => apiCall(`${ORDERS}/${id}/cancel`, { method: 'POST' })
