import { useState } from 'react'
import { fetchQuery, getQueryData, invalidate, setQueryData, useQuery } from '@/shared/lib/cache.js'
import { getProduct, listAllProducts, productKey, productsKey, STATUSES } from './api.js'

// Products are remembered twice: inside each status list (what the lists show) and as one
// record per product (what the form shows). These helpers keep both in step after a change,
// so nothing is reloaded to show it.

const byTitle = (a, b) => a.title.localeCompare(b.title)

// Every product we already have in memory, from any status list.
export function findProduct(id) {
  const own = getQueryData(productKey(id))
  if (own) return own
  for (const status of STATUSES) {
    const hit = getQueryData(productsKey(status))?.find((p) => p.productId === id)
    if (hit) return hit
  }
  return undefined
}

// Save a product into its record and into the status list it now belongs to (and out of the others).
export function commitProduct(product) {
  setQueryData(productKey(product.productId), product)
  for (const status of STATUSES) {
    setQueryData(productsKey(status), (list) => {
      if (!list) return list // never loaded: it will load fresh when opened
      const rest = list.filter((p) => p.productId !== product.productId)
      return product.status === status ? [...rest, product].sort(byTitle) : rest
    })
  }
}

// Change a remembered product with `fn(old) -> new` (variants, images ...). Returns the new product.
export function changeProduct(id, fn) {
  const old = findProduct(id)
  if (!old) return undefined
  const next = fn(old)
  commitProduct(next)
  return next
}

export function forgetProduct(id) {
  setQueryData(productKey(id), undefined)
  for (const status of STATUSES) {
    setQueryData(productsKey(status), (list) => list?.filter((p) => p.productId !== id))
  }
}

// Quietly re-check with the server.
export function recheckProducts() {
  invalidate('products')
  invalidate('product')
}

// One product, fresh from the server. Uses GET /products/{id} when the API has it; otherwise
// finds it in the status lists (which carry everything except, for now, description,
// specifications and variant attributes).
export async function fetchProduct(id) {
  const one = await getProduct(id)
  if (one) return { images: [], variants: [], ...one }
  for (const status of STATUSES) {
    const list = await fetchQuery(productsKey(status), () => listAllProducts(status))
    const hit = list.find((p) => p.productId === id)
    if (hit) return hit
  }
  const err = new Error('That product was not found.')
  err.status = 404
  throw err
}

// React hook: the product with this id (null id = nothing to load). Starts from what the lists
// already hold, so the form fills at once, then refreshes quietly.
export function useProduct(id) {
  useState(() => {
    if (id == null || getQueryData(productKey(id))) return
    const seed = findProduct(id)
    if (seed) setQueryData(productKey(id), seed)
  })
  return useQuery(id != null ? productKey(id) : null, () => fetchProduct(id))
}

// What the API returns after create/update has no images or variants: keep ours.
export function mergeSaved(old, saved) {
  return { images: [], variants: [], ...old, ...saved }
}

// ---------- Helpers for showing a product ----------
export const primaryImage = (images) => images?.find((i) => i.isPrimary) ?? images?.[0] ?? null

// The picture a product shows in lists: its own primary image, else its first variant's.
export function thumbOf(product) {
  const own = primaryImage(product.images)
  if (own) return own.imageUrl
  for (const v of product.variants ?? []) {
    const img = primaryImage(v.images)
    if (img) return img.imageUrl
  }
  return null
}

export function priceRange(variants) {
  const prices = (variants ?? []).map((v) => Number(v.price)).filter((n) => !Number.isNaN(n))
  if (!prices.length) return null
  return { min: Math.min(...prices), max: Math.max(...prices) }
}

export const stockOf = (variants) => (variants ?? []).reduce((sum, v) => sum + (v.stock?.available ?? 0), 0)

// A flat list of "Parent › Child" labels for the category dropdown.
export function categoryPaths(categories) {
  const byId = new Map((categories ?? []).map((c) => [c.categoryId, c]))
  const path = (c) => {
    const names = []
    for (let cur = c, guard = 0; cur && guard < 20; cur = byId.get(cur.parentCategoryId), guard += 1) names.unshift(cur.categoryName)
    return names.join(' › ')
  }
  return (categories ?? []).map((c) => ({ ...c, path: path(c) })).sort((a, b) => a.path.localeCompare(b.path))
}
