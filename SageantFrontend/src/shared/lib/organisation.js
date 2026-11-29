import { request } from '@/shared/lib/http.js'
import { authHeader, getSession, onSessionChange, updateSession } from '@/shared/lib/session.js'
import { isOwner } from '@/shared/lib/access.js'
import { USER_ME, userSessionFrom } from '@/shared/lib/userSession.js'

// GET /me: the signed-in organisation. Saves the fresh details into the session,
// so the top bar, sidebar and pages all show the same thing.
// The logo shows when the API also sends `logoUrl` (a short-lived image link).
export async function fetchMyOrganisation() {
  const org = await request('/api/sageant/organisation/me', { headers: authHeader() })
  updateSession({ ...org, logoUrl: org.logoUrl ?? (org.logoStorageKey ? undefined : null) })
  return org
}

// GET /users/me: the signed-in team member, their organisation, role and permissions.
// Re-read on every page so a role change takes effect without signing out.
export async function fetchMyUser() {
  const token = getSession()?.token
  const data = await request(USER_ME, { headers: authHeader() })
  updateSession(await userSessionFrom(data, token)) // token/expiresAt stay as they were (undefined is skipped)
  return data
}

// Refresh whichever kind of session this is. Every page asks for this when it opens, so it
// runs at most once a minute (and only once at a time); a role change still shows up quickly.
const REFRESH_EVERY_MS = 60_000
let lastRefresh = 0
let inFlight = null

export function refreshSession({ force = false } = {}) {
  if (inFlight) return inFlight
  if (!force && Date.now() - lastRefresh < REFRESH_EVERY_MS) return Promise.resolve()
  inFlight = (isOwner(getSession()) ? fetchMyOrganisation() : fetchMyUser())
    .then((data) => {
      lastRefresh = Date.now()
      return data
    })
    .finally(() => {
      inFlight = null
    })
  return inFlight
}

// A different person or organisation (sign-in, sign-out) gets fresh details on the next page.
const who = (s) => (s ? `${s.kind ?? 'owner'}:${s.orgId}:${s.user?.userId ?? ''}` : '')
let lastWho = who(getSession())
onSessionChange(() => {
  const now = who(getSession())
  if (now !== lastWho) lastRefresh = 0
  lastWho = now
})
