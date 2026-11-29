import { request } from '@/shared/lib/http.js'
import { saveSession } from '@/shared/lib/session.js'
import { USER_LOGIN, userSessionFrom } from '@/shared/lib/userSession.js'

const ORG = '/api/sageant/organisation'

// Owner sign-in: the organisation's own email and password. Owners can do everything.
export async function login(email, password) {
  const data = await request(`${ORG}/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  })
  saveSession({ ...data, kind: 'owner', email: email.trim().toLowerCase() })
  return data
}

// Organisations a team member can pick from on the sign-in page.
// Returns [{ orgId, name, logoUrl }].
export async function listOrganisations() {
  const data = await request(`${ORG}/list`)
  return Array.isArray(data) ? data : []
}

// Team member sign-in, inside the chosen organisation. The response carries the
// member's role and permission codes, which decide what they see.
export async function loginUser(orgId, email, password) {
  const data = await request(USER_LOGIN, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ orgId: Number(orgId), email, password }),
  })
  saveSession(await userSessionFrom(data, data.token))
  return data
}

// fields: { email, password, name, website?, logo? (File) }
export function signup({ email, password, name, website, logo }) {
  const form = new FormData()
  form.append('email', email)
  form.append('password', password)
  form.append('name', name)
  if (website) form.append('website', website)
  if (logo) form.append('logo', logo)
  return request(`${ORG}/signup`, { method: 'POST', body: form })
}
