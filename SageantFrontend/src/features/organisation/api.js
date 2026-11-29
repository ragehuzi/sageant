import { request } from '@/shared/lib/http.js'
import { authHeader } from '@/shared/lib/session.js'

// Reading the organisation (GET /me) lives in shared/lib/organisation.js,
// because the app shell refreshes it on every signed-in page.

// PATCH /{id} as form-data. Send only the fields that changed:
// name, email, password, currentPassword, website, removeWebsite,
// logo (File), removeLogo, timezone, currency.
// Returns orgId, name, email, website, logoStorageKey, logoUrl, currency, timezone.
export function updateOrganisation(orgId, fields) {
  const form = new FormData()
  for (const [key, value] of Object.entries(fields)) {
    if (value === undefined || value === null) continue
    form.append(key, typeof value === 'boolean' ? String(value) : value)
  }
  return request(`/api/sageant/organisation/${orgId}`, {
    method: 'PATCH',
    headers: authHeader(),
    body: form,
  })
}
