import { request } from '@/shared/lib/http.js'
import { authHeader, clearSession } from '@/shared/lib/session.js'

// Customers (API.md #56 to #60):
//   GET    /customers?search=&page=&pageSize=   -> { page, pageSize, totalCount, items: [customer] }
//   GET    /customers/{id}                      -> customer
//   POST   /customers                           -> customer, body { fullName?, email?, phone?, defaultAddress?, notes? }
//   PATCH  /customers/{id}                      -> customer, send only what changes; to clear a value send
//                                                  removeFullName / removeEmail / removePhone / removeDefaultAddress / removeNotes = true
//   DELETE /customers/{id}                      -> 204 (409 when the customer has orders)
// customer = { customerId, fullName, email, phone, defaultAddress (object|null), notes, orderCount, createdAt, updatedAt }
// Errors: { message }; 409 when the email or phone already belongs to another customer.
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
export const deleteCustomer = (id) => call(`/${id}`, { method: 'DELETE' })
