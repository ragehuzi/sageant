// The one place that talks to the API over the network.
// In dev, VITE_API_URL is empty and Vite proxies /api to the API (see vite.config.js).
// In production it is empty too when the host forwards /api (see vercel.json), or the
// full API address when the API allows this site's domain (CORS).
const BASE = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '')

export class ApiError extends Error {
  constructor(message, status) {
    super(message)
    this.status = status
  }
}

// Turn whatever the API sent back into one readable sentence.
function messageFrom(data, status) {
  if (data?.message) return data.message
  if (data?.errors) {
    const first = Object.values(data.errors).flat()[0]
    if (first) return first
  }
  if (status === 401) return 'Invalid email or password.'
  if (status === 502 || status === 503 || status === 504) return "Can't reach the server. Make sure the API is running and try again."
  if (status >= 500) return 'Something went wrong on our side. Please try again in a moment.'
  return 'Something went wrong. Please check your details and try again.'
}

// path starts with /api, for example "/api/sageant/organisation/login".
// A full address (https://...) is used as it is, e.g. the agent service (shared/lib/agent.js).
export async function request(path, options = {}) {
  const url = /^https?:\/\//.test(path) ? path : `${BASE}${path}`
  let res
  try {
    res = await fetch(url, options)
  } catch {
    throw new ApiError("Can't reach the server. Check your connection and try again.", 0)
  }

  let data = null
  const text = await res.text()
  if (text) {
    try {
      data = JSON.parse(text)
    } catch {
      /* not JSON, ignore */
    }
  }

  if (!res.ok) {
    if (res.status === 404 && !data) {
      throw new ApiError('The server is not ready for this yet. Please try again later.', 404)
    }
    throw new ApiError(messageFrom(data, res.status), res.status)
  }
  return data
}
