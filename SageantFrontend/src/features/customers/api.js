import { request } from '@/shared/lib/http.js'
import { authHeader, clearSession } from '@/shared/lib/session.js'

// Customers (DB table `customers`). The API does not have these endpoints yet (nothing in API.md), so this
// file follows the same conventions as the other lists and the table's columns:
//   GET    /customers?search=&page=&pageSize=   -> { page, pageSize, totalCount, items: [customer] }  (a plain array also works)
//   GET    /customers/{id}                      -> customer          (optional: the list is used when missing)
//   POST   /customers                           -> customer, body { fullName?, email?, phoneE164?, defaultAddress?, notes? }
//   PATCH  /customers/{id}                      -> customer, send only what changes; to clear a value send
//                                                  removeFullName / removeEmail / removePhoneE164 / removeDefaultAddress / removeNotes = true
// customer = { customerId, fullName, email, phoneE164, defaultAddress (object), notes, createdAt, updatedAt }
// Errors: { message } as everywhere (409 when the email or phone already belongs to another customer).
const API = '/api/sageant/customers'

export const CUSTOMERS_KEY = 'customers'
export const customerKey = (id) => `customer:${id}`

async function call(path = '', { method = 'GET', body } = {}) {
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
    // the address isn't known to the server: say so plainly instead of "Not found"
    if (path === '' || path.startsWith('?')) {
      if (method === 'GET' && (err.status === 404 || err.status === 405)) {
        err.missing = true
        err.message = 'Your server doesn’t have the customers service yet, so customers can’t be loaded or saved.'
      }
    }
    throw err
  }
}

// Every customer (pages of 50 joined), newest first.
export async function listCustomers() {
  const out = []
  for (let page = 1; page <= 20; page += 1) {
    const data = await call(`?page=${page}&pageSize=50`)
    if (Array.isArray(data)) return data
    out.push(...(data?.items ?? []))
    if (!data?.items?.length || out.length >= (data.totalCount ?? 0)) break
  }
  return out
}

export async function getCustomer(id) {
  try {
    return await call(`/${id}`)
  } catch (err) {
    if (err.status === 404 || err.status === 405) return null
    throw err
  }
}

export const createCustomer = (fields) => call('', { method: 'POST', body: fields })
export const updateCustomer = (id, fields) => call(`/${id}`, { method: 'PATCH', body: fields })
