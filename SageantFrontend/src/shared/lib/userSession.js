// Turn a team member's sign-in or /user/me response into session fields.
// `name`, `logoUrl`, `currency` and `timezone` are the organisation's, as for owners,
// so the shell and pages read them the same way for everyone.
//
// Expected response (see the API notes in DesignStructureInfo.md):
// { userId, fullName, email, orgId, orgName, logoUrl, currency, timezone,
//   role: { roleId, roleName, isSystem }, permissions: ['order.view', ...],
//   token?, expiresAt? }
export function userSessionFields(data) {
  return {
    kind: 'user',
    orgId: data.orgId,
    name: data.orgName ?? data.name,
    logoUrl: data.logoUrl ?? null,
    currency: data.currency,
    timezone: data.timezone,
    user: { userId: data.userId, fullName: data.fullName, email: data.email },
    role: data.role ?? null,
    permissions: Array.isArray(data.permissions) ? data.permissions : [],
    token: data.token,
    expiresAt: data.expiresAt,
  }
}
