import AppShell from '@/shared/components/app-shell/AppShell.jsx'
import Icon from '@/shared/components/Icon.jsx'
import { Link } from '@/shared/lib/nav.jsx'
import { useSession } from '@/shared/lib/session.js'
import { can, TEAM_MENU } from '@/shared/lib/access.js'
import UsersTab from './UsersTab.jsx'
import UserEditor from './UserEditor.jsx'
import RolesTab from './RolesTab.jsx'
import RoleEditor from './RoleEditor.jsx'
import { prefetch } from '@/shared/lib/cache.js'
import { listRoles, listUsers, ROLES_KEY, USERS_KEY } from './api.js'
import './Team.css'

// Each section: a list page, plus /new and /edit?id= pages. `key` is the menu's permission
// prefix (see shared/lib/access.js): the list needs read, /new needs create, /edit needs update.
const SECTIONS = {
  '/team/users': {
    key: 'users',
    List: UsersTab,
    Editor: UserEditor,
    idProp: 'userId',
    title: 'Users',
    description: 'The people who work with you, each with a role.',
    newTitle: 'Create user',
    editTitle: 'Edit user',
  },
  '/team/roles': {
    key: 'roles',
    List: RolesTab,
    Editor: RoleEditor,
    idProp: 'roleId',
    title: 'Roles',
    description: 'The roles your team works in, and which menus each role can use.',
    newTitle: 'Create role',
    editTitle: 'Role access',
  },
}

// Load a tab's list ahead of time (pointer over it, or keyboard focus).
const PREFETCH = {
  '/team/users': () => prefetch(USERS_KEY, listUsers),
  '/team/roles': () => prefetch(ROLES_KEY, listRoles),
}

// Team & access: /team/users and /team/roles, each with /new and /edit?id=.
export default function TeamPage({ path }) {
  const session = useSession()
  const base = Object.keys(SECTIONS).find((b) => path === b || path.startsWith(`${b}/`)) ?? '/team/users'
  const sub = path.slice(base.length + 1) // '' | 'new' | 'edit'
  const section = SECTIONS[base]
  const tabs = TEAM_MENU.filter((m) => can(session, m.key))

  const id = Number(new URLSearchParams(window.location.search).get('id'))
  const isEdit = sub === 'edit' && id > 0
  const isNew = sub === 'new'
  const title = isNew ? section.newTitle : isEdit ? section.editTitle : section.title
  const action = isNew ? 'create' : isEdit ? 'update' : 'read'
  const { List, Editor } = section

  return (
    <AppShell
      title={
        isNew || isEdit ? (
          // Odoo-style breadcrumb title: "Users › Edit user" (the first part goes back to the list)
          <span className="team-title-crumb">
            <Link to={base}>{section.title}</Link>
            <Icon name="chevron" className="team-title-crumb-sep" />
            <span>{title}</span>
          </span>
        ) : (
          title
        )
      }
      description={isNew || isEdit ? undefined : section.description}
      crumb={`Team & access · ${title}`}
      permission={section.key}
      permissionAction={action}
      actions={
        !isNew && !isEdit && can(session, section.key, 'create') ? (
          <Link to={`${base}/new`} className="btn btn-primary">
            <Icon name="plus" />
            {section.newTitle}
          </Link>
        ) : undefined
      }
      tabsLabel="Team & access"
      tabs={tabs.map((t) => ({
        to: t.to,
        label: t.label,
        icon: t.icon,
        current: t.to === base,
        onPrefetch: PREFETCH[t.to], // start loading on hover, so the click feels instant
      }))}
    >
      {isNew || isEdit ? (
        <Editor key={`${path}${id}`} {...{ [section.idProp]: isEdit ? id : undefined }} />
      ) : (
        <List key={path} />
      )}
    </AppShell>
  )
}
