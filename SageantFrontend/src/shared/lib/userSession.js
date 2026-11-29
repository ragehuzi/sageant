import { request } from '@/shared/lib/http.js'

// Team-member endpoints (UsersController in the API).
export const USER_LOGIN = '/api/sageant/users/login'
export const USER_ME = '/api/sageant/users/me'

// Turn a team member's sign-in or /users/me response into session fields.
// `name`, `logoUrl`, `currency` and `timezone` are the organisation's, as for owners,
// so the shell and pages read them the same way for everyone.
//
// API response: { user: { userId, fullName, email, roleId, roleName, profileImageUrl, ... },
//                 org: { orgId, name, logoUrl, currency, timezone }, token?, expiresAt? }
// The role's permission codes come from GET /roles/{roleId}/permissions (a member may read their own role).
export async function userSessionFrom(data, token) {
  const { user = {}, org = {} } = data ?? {}
  const perms = await request(`/api/sageant/roles/${user.roleId}/permissions`, {
    headers: { Authorization: `Bearer ${token}` },
  })
  return {
    kind: 'user',
    orgId: org.orgId,
    name: org.name,
    logoUrl: org.logoUrl ?? null,
    currency: org.currency,
    timezone: org.timezone,
    user: {
      userId: user.userId,
      fullName: user.fullName,
      email: user.email,
      profileImageUrl: user.profileImageUrl ?? null,
    },
    role: user.roleId != null ? { roleId: user.roleId, roleName: user.roleName } : null,
    permissions: Array.isArray(perms) ? perms.map((p) => p.code).filter(Boolean) : [],
    token: data.token,
    expiresAt: data.expiresAt,
  }
}
