import { request } from '@/shared/lib/http.js'
import { authHeader, clearSession } from '@/shared/lib/session.js'

const API = '/api/sageant'

// Signed-in call. A 401 ends the session (the shell sends the person to sign in) and still throws.
// `form` sends multipart (images); `body` sends JSON.
async function call(path, { method = 'GET', body, form } = {}) {
  try {
    return await request(`${API}${path}`, {
      method,
      headers: { ...authHeader(), ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: form ?? (body ? JSON.stringify(body) : undefined),
    })
  } catch (err) {
    if (err.status === 401) {
      clearSession()
      err.message = 'Your session ended. Please sign in again.'
    }
    throw err
  }
}

// ---------- Cache keys (shared/lib/cache.js) ----------
export const STATUSES = ['ACTIVE', 'DRAFT', 'ARCHIVED']
export const STATUS_LABEL = { ACTIVE: 'Active', DRAFT: 'Draft', ARCHIVED: 'Archived' }
export const CATEGORIES_KEY = 'categories'
// A search gets its own remembered list (`products:ACTIVE:shoe`); the plain one is `products:ACTIVE`.
export const productsKey = (status, search = '') => `products:${status}${search ? `:${search.toLowerCase()}` : ''}`
export const productKey = (id) => `product:${id}`

// ---------- Categories (a tree per organisation, sent as a flat list) ----------
// [{ categoryId, categoryName, parentCategoryId, productCount, createdAt }]
export const listCategories = () => call('/categories')
export const createCategory = (categoryName, parentCategoryId) =>
  call('/categories', { method: 'POST', body: { categoryName, ...(parentCategoryId ? { parentCategoryId } : {}) } })
// fields: { categoryName?, parentCategoryId?, removeParent? }
export const updateCategory = (id, fields) => call(`/categories/${id}`, { method: 'PATCH', body: fields })
export const deleteCategory = (id) => call(`/categories/${id}`, { method: 'DELETE' })

// ---------- Products ----------
const PAGE = 50 // the API's largest page

// Every product with this status, with its variants, stock and images (pages of 50 joined).
// Items: { productId, title, status, categoryId, createdAt, images[], variants[] } and, once the API
// sends them, `description` and `specifications` (and `attributes` on each variant).
// `search` is the API's own search (product title or any variant SKU, ignoring case).
export async function listAllProducts(status, search = '') {
  const items = []
  for (let page = 1; page <= 20; page += 1) {
    const data = await call(`/products?status=${status}&page=${page}&pageSize=${PAGE}&sortBy=title${search ? `&search=${encodeURIComponent(search)}` : ''}`)
    items.push(...(data?.items ?? []))
    if (!data?.items?.length || items.length >= (data.totalCount ?? 0)) break
  }
  return items
}

// One product with everything. Needs GET /products/{id}; returns null when the API doesn't have it yet.
export async function getProduct(id) {
  try {
    return await call(`/products/${id}`)
  } catch (err) {
    if (err.status === 404 || err.status === 405) return null
    throw err
  }
}

// fields: { title, description?, categoryId?, status?, specifications? (object) }
export const createProduct = (fields) => call('/products', { method: 'POST', body: fields })
// Send only what changes. Clearing: removeDescription / removeCategory = true.
export const updateProduct = (id, fields) => call(`/products/${id}`, { method: 'PATCH', body: fields })
export const deleteProduct = (id) => call(`/products/${id}`, { method: 'DELETE' })

// ---------- Variants ----------
// fields: { sku, title?, price, attributes? (object) }
export const createVariant = (productId, fields) => call(`/products/${productId}/variants`, { method: 'POST', body: fields })
// Send only what changes. Clearing the title: removeTitle = true. `attributes` replaces the whole object.
export const updateVariant = (id, fields) => call(`/variants/${id}`, { method: 'PATCH', body: fields })
export const deleteVariant = (id) => call(`/variants/${id}`, { method: 'DELETE' })

// ---------- Images (png/jpg/webp, up to 2 MB; the app allows 5 per product and 5 per variant) ----------
export const MAX_IMAGES = 5
export function uploadImage(productId, { file, variantId, isPrimary }) {
  const form = new FormData()
  form.append('file', file)
  if (variantId) form.append('variantId', String(variantId))
  if (isPrimary) form.append('isPrimary', 'true')
  return call(`/products/${productId}/images`, { method: 'POST', form })
}
// fields: { isPrimary?, sortOrder? }
export const updateImage = (id, fields) => call(`/images/${id}`, { method: 'PATCH', body: fields })
export const deleteImage = (id) => call(`/images/${id}`, { method: 'DELETE' })
