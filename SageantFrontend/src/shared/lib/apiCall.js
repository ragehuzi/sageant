import { request } from './http.js'
import { authHeader, clearSession } from './session.js'

// Signed-in JSON call for the business pages (orders, inventory, messages, agent runs).
// A 401 means the session ended: clear it (the app shell then sends the person to sign in)
// and still throw, so the caller stops.
export async function apiCall(path, { method = 'GET', body } = {}) {
  try {
    return await request(path, {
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
