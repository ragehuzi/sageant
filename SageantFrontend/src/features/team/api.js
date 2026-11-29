import { request } from '@/shared/lib/http.js'
import { authHeader, clearSession } from '@/shared/lib/session.js'

// Signed-in JSON call. A 401 means the session ended: clear it (the app shell then
// sends the person to sign in) and still throw, so the caller stops.
async function call(path, { method = 'GET', body } = {}) {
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

// Cache keys (shared/lib/cache.js): one name per kind of data, so pages share it.
export const USERS_KEY = 'users'
export const ROLES_KEY = 'roles'
export const PERMISSIONS_KEY = 'permissions'
export const userKey = (id) => `user:${id}`
export const roleKey = (id) => `role:${id}`

// ---------- Roles (belong to this organisation) ----------
const ROLES = '/api/sageant/roles'

// [{ roleId, roleName, isSystem, createdAt, userCount }]
export const listRoles = () => call(ROLES)
// { roleId, roleName, isSystem, createdAt, userCount, permissions: [{ permissionId, code, description }] }
export const getRole = (id) => call(`${ROLES}/${id}`)
export const createRole = (roleName) => call(ROLES, { method: 'POST', body: { roleName } })
export const renameRole = (id, roleName) => call(`${ROLES}/${id}`, { method: 'PATCH', body: { roleName } })
export const deleteRole = (id) => call(`${ROLES}/${id}`, { method: 'DELETE' })
// [{ permissionId, code, description }]
export const getRolePermissions = (id) => call(`${ROLES}/${id}/permissions`)
// Replaces the whole list; [] removes all.
export const setRolePermissions = (id, permissionIds) =>
  call(`${ROLES}/${id}/permissions`, { method: 'PUT', body: { permissionIds } })

// ---------- Permissions (read only: created in the database, never from the app) ----------
// Codes are `<menu>.<action>`, e.g. `inventory.read` (see shared/lib/access.js).
// [{ permissionId, code, description }]
export const listPermissions = () => call('/api/sageant/permissions')

// ---------- Users (team members of this organisation) ----------
const USERS = '/api/sageant/users'

// [{ userId, fullName, email, phone, roleId, roleName, isActive, lastLoginAt, createdAt }]
export const listUsers = () => call(USERS)
export const getUser = (id) => call(`${USERS}/${id}`)
// { fullName, email, password, roleId, phone? }
export const createUser = (fields) => call(USERS, { method: 'POST', body: fields })
// Send only what changes: fullName, email, phone ("" clears), password, roleId, isActive.
export const updateUser = (id, fields) => call(`${USERS}/${id}`, { method: 'PATCH', body: fields })

// Profile photo (multipart, field `photo`); both return the user with a fresh `profileImageUrl`.
// The API stores the file in Blob Storage and keeps only its path in users.profile_image_storage_key.
export async function uploadUserPhoto(id, file) {
  const form = new FormData()
  form.append('photo', file)
  try {
    return await request(`${USERS}/${id}/photo`, { method: 'POST', headers: authHeader(), body: form })
  } catch (err) {
    if (err.status === 401) clearSession()
    throw err
  }
}
export const removeUserPhoto = (id) => call(`${USERS}/${id}/photo`, { method: 'DELETE' })
