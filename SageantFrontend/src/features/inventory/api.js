import { apiCall } from '@/shared/lib/apiCall.js'

const INVENTORY = '/api/sageant/inventory'

// [{ productId, sku, name, price, isActive, onHand, reserved, available, reorderLevel, stockStatus, updatedAt }]
export const listProducts = () => apiCall(`${INVENTORY}/products`)
// [{ sku, name, unitsShort, ordersAffected, available, productId }]
export const listShortages = () => apiCall(`${INVENTORY}/shortages`)
// reason: 'restock' (adds) or 'adjustment' (+ or -). Returns the product row.
export const adjustStock = (id, { qtyChange, reason, note }) =>
  apiCall(`${INVENTORY}/products/${id}/adjust`, { method: 'POST', body: { qtyChange, reason, note } })
