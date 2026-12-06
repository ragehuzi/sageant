// Role-based access (RBAC) on the frontend: permissions follow the MENUS.
//
// Every menu page has up to four permissions: create · read · update · delete, written
// `<menu>.<action>`, e.g. `inventory.read`. The rows live in the `permissions` table and are
// created ONLY in the database (pgAdmin). Owners never create permissions: they give a role
// access per menu on the role's Access page.
//
// This file is the frontend's record of which menus exist and which codes each one uses.
// To add a menu: add one entry to MENU (or SETTINGS_MENU) and insert its codes in the DB.
//
// The organisation owner (signed in with the organisation's email) can do everything.
// A team member gets their role's codes from the API at sign-in and on every page load.
// This only hides what a person can't use; the API must still check every request.

export const ACTIONS = ['create', 'read', 'update', 'delete']
export const ACTION_LABEL = { create: 'Create', read: 'Read', update: 'Update', delete: 'Delete' }
export const ACTION_SHORT = { create: 'C', read: 'R', update: 'U', delete: 'D' }

const ALL = ACTIONS

// Sidebar menus. `key` is the permission prefix; `actions` lists the permissions the page uses;
// `soon` marks a page that isn't built yet (shown disabled). The dashboard is home: everyone has it.
export const MENU = [
  { key: 'dashboard', to: '/dashboard', label: 'Dashboard', icon: 'dashboard', everyone: true },
  { key: 'notifications', to: '/notifications', label: 'Notifications', icon: 'bell', everyone: true },
  { key: 'orders', to: '/orders', label: 'Orders', icon: 'orders', actions: ALL },
  { key: 'inventory', to: '/inventory/products', label: 'Inventory', icon: 'inventory', actions: ALL },
  // The Shopify connection holds the store's secret, and the API lets only the organisation owner reach it,
  // so this menu is for owners only (`ownerOnly`): no role permissions, not on the Access page.
  { key: 'shopify', to: '/shopify', label: 'Shopify', icon: 'store', actions: ['read', 'create', 'update'], ownerOnly: true },
  { key: 'customers', to: '/customers', label: 'Customers', icon: 'customers', actions: ALL },
  { key: 'messages', label: 'Messages', icon: 'messages', actions: ALL, soon: true },
  { key: 'agent_runs', label: 'Agent runs', icon: 'agents', actions: ['read'], soon: true },
]

// Settings pages (account menu, top right). Same rules as MENU.
export const SETTINGS_MENU = [
  { key: 'organisation', to: '/organisation', label: 'Manage organisation', icon: 'settings', actions: ['read', 'update'] },
  { key: 'users', to: '/team/users', label: 'Users', icon: 'team', actions: ALL, team: true },
  { key: 'roles', to: '/team/roles', label: 'Roles', icon: 'shield', actions: ALL, team: true },
]

// Team & access screens (a subset of SETTINGS_MENU).
export const TEAM_MENU = SETTINGS_MENU.filter((m) => m.team)

// Every menu that has permissions, in the order the Access page shows them.
export const ACCESS_MENUS = [
  ...MENU.filter((m) => !m.everyone && !m.ownerOnly).map((m) => ({ ...m, group: 'Main menu' })),
  ...SETTINGS_MENU.map((m) => ({ ...m, group: 'Settings' })),
]

// 'inventory' + 'read' -> 'inventory.read'
export const code = (key, action = 'read') => `${key}.${action}`

// Every permission code the frontend expects to find in the database.
export const ALL_CODES = ACCESS_MENUS.flatMap((m) => m.actions.map((a) => code(m.key, a)))

// Sessions saved before team sign-in existed have no `kind`: they are owners.
export function isOwner(session) {
  return !!session && (session.kind ?? 'owner') === 'owner'
}

// Can this session do `action` on menu `key`? No key means anyone signed in.
export function can(session, key, action = 'read') {
  if (!session) return false
  if (!key || key === 'dashboard' || isOwner(session)) return true
  if ([...MENU, ...SETTINGS_MENU].find((m) => m.key === key)?.ownerOnly) return false
  return Array.isArray(session.permissions) && session.permissions.includes(code(key, action))
}

// The sidebar items this session may see (read access).
export function menuFor(session) {
  return MENU.filter((item) => item.everyone || can(session, item.key))
}

// The settings items this session may see (read access).
export function settingsFor(session) {
  return SETTINGS_MENU.filter((item) => can(session, item.key))
}

// Who is signed in, for the top bar: a person's name and role, or the organisation.
export function whoIs(session) {
  if (!session) return { name: '', detail: '' }
  if (isOwner(session)) return { name: session.name, detail: session.email ?? '', role: 'Owner' }
  return {
    name: session.user?.fullName || session.user?.email || 'Team member',
    detail: session.user?.email ?? '',
    role: session.role?.roleName ?? 'Team member',
  }
}

// [{ code }] -> [{ label: 'Inventory', letters: 'C R U', full: 'Create, Read, Update' }]
// Short per-menu summary for lists, in menu order. Unknown codes are ignored.
export function summarise(permissions) {
  const codes = new Set((permissions ?? []).map((p) => p.code))
  return ACCESS_MENUS.map((m) => {
    const actions = m.actions.filter((a) => codes.has(code(m.key, a)))
    return {
      key: m.key,
      label: m.label,
      letters: actions.map((a) => ACTION_SHORT[a]).join(' '),
      full: actions.map((a) => ACTION_LABEL[a]).join(', '),
    }
  }).filter((s) => s.letters)
}
