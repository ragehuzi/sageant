import { apiCall } from '@/shared/lib/apiCall.js'
import { request } from '@/shared/lib/http.js'
import { authHeader, clearSession } from '@/shared/lib/session.js'

// { dataSource, shopify, whatsApp, orders, stock, messages, runs } — parts the role can't read are null
export const getDashboard = () => apiCall('/api/sageant/dashboard')

const AGENTS_DOWN = "The agent service isn't running. Start it (see agents/README.md) and try again."

// Ask the agents (Python service, reached at /agents). They act with this person's own token.
// { runId, intent, chosenBy, status, summary, details }
export async function runAgents(text) {
  try {
    return await request('/agents/run', {
      method: 'POST',
      headers: { ...authHeader(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ request: text }),
    })
  } catch (err) {
    if (err.status === 401) {
      clearSession()
      err.message = 'Your session ended. Please sign in again.'
    } else if ([0, 404, 500, 503, 504].includes(err.status)) {
      err.message = AGENTS_DOWN
    }
    throw err
  }
}
