import { useDeferredValue, useState } from 'react'
import { Notice } from '@/shared/components/form/FormParts.jsx'
import Icon from '@/shared/components/Icon.jsx'
import { Link } from '@/shared/lib/nav.jsx'
import { useSession } from '@/shared/lib/session.js'
import { can, summarise } from '@/shared/lib/access.js'
import { getQueryData, setQueryData, useQuery } from '@/shared/lib/cache.js'
import { deleteRole, getRole, listRoles, roleKey, ROLES_KEY } from './api.js'
import { ConfirmButton, ListColumns, ListHeader, ListState, RowsSkeleton } from '@/shared/components/ui/UiParts.jsx'
import { matches, openRow, takeFlash } from '@/shared/components/ui/uiHelpers.js'

const MENUS_SHOWN = 4

// One role as a list row: name, how many people have it, its access per menu, actions.
function RoleRow({ role, canEdit, canDelete, onDeleted }) {
  const [error, setError] = useState('')
  // The role's permissions, remembered per role (shared with the role's Access page).
  const details = useQuery(roleKey(role.roleId), () => getRole(role.roleId))
  const access = details.data ? summarise(details.data.permissions ?? []) : details.error ? null : undefined
  const users = role.userCount ?? 0
  const deleteBlock = role.isSystem ? 'System roles cannot be deleted.' : users ? 'Move this role’s users to another role first.' : ''
  const to = `/team/roles/edit?id=${role.roleId}`
  const opens = canEdit

  async function remove() {
    setError('')
    try {
      await deleteRole(role.roleId)
      onDeleted(role.roleId)
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <li className={`ui-lrow${opens ? '' : ' is-static'}`} onClick={opens ? openRow(to) : undefined}>
      <span className="team-role-mark" aria-hidden="true">
        <Icon name="shield" />
      </span>
      <div className="ui-lrow-title">
        <h3>
          {opens ? <Link to={to}>{role.roleName}</Link> : <span>{role.roleName}</span>}
          {role.isSystem && <span className="team-badge">System</span>}
        </h3>
        <span>
          {users} {users === 1 ? 'user' : 'users'}
        </span>
      </div>

      <div className="ui-lrow-body">
        {access === undefined ? (
          <div className="ui-sk-chips" aria-label="Loading access">
            <span className="skeleton" style={{ width: '5.5rem', height: '1.75rem' }} />
            <span className="skeleton" style={{ width: '6.5rem', height: '1.75rem' }} />
          </div>
        ) : access === null ? (
          <p className="ui-muted">Couldn’t load its access.</p>
        ) : role.isSystem ? (
          <p className="ui-lrow-text">Full access</p>
        ) : access.length ? (
          <ul className="team-access-sum" aria-label={`Access of ${role.roleName}`}>
            {access.slice(0, MENUS_SHOWN).map((a) => (
              <li key={a.key} title={`${a.label}: ${a.full}`}>
                {a.label}
                <span aria-hidden="true">{a.letters}</span>
                <span className="sr-only">: {a.full}</span>
              </li>
            ))}
            {access.length > MENUS_SHOWN && <li className="team-access-more">+{access.length - MENUS_SHOWN} more</li>}
          </ul>
        ) : (
          <p className="ui-muted">No access yet (dashboard only)</p>
        )}
      </div>

      <div className="ui-lrow-actions">
        {canEdit && (
          <Link to={to} className="ui-link-btn">
            {role.isSystem ? 'View' : 'Edit access'}
          </Link>
        )}
        {canDelete && !role.isSystem && (
          <ConfirmButton
            label="Delete"
            question={`Delete ${role.roleName}?`}
            onConfirm={remove}
            disabled={!!deleteBlock}
            title={deleteBlock || undefined}
          />
        )}
      </div>

      {error && <Notice kind="error">{error}</Notice>}
    </li>
  )
}

export default function RolesTab() {
  const session = useSession()
  // Remembered between visits; refreshed quietly in the background (see shared/lib/cache.js).
  const { data: roles, error, isLoading, refetch } = useQuery(ROLES_KEY, listRoles)
  const [flash] = useState(takeFlash)
  const [query, setQuery] = useState('')

  // Search matches the role name and the menus it can use (when those are loaded).
  // The box updates on every key; the list catches up a moment later, so typing never lags.
  const search = useDeferredValue(query)
  const shown = (roles ?? []).filter((r) =>
    matches(search, r.roleName, ...summarise(getQueryData(roleKey(r.roleId))?.permissions ?? []).map((a) => a.label)),
  )

  return (
    <div className="team-tab">
      <ListHeader
        summary={roles ? `${roles.length} in your organisation` : ''}
        query={query}
        onQuery={setQuery}
        searchLabel="Search roles"
        showSearch={roles?.length > 0}
      />

      <Notice kind={flash?.kind}>{flash?.text}</Notice>

      <ListState
        loading={isLoading}
        error={error?.message}
        onRetry={() => refetch().catch(() => {})}
        skeleton={<RowsSkeleton />}
        empty={roles && !shown.length}
        emptyTitle={query ? 'No role matches that' : 'No roles yet'}
        emptyText={query ? 'Try another name.' : 'Create your first role, for example Manager or Cashier.'}
      >
        <div className="ui-ltable">
          <ListColumns columns={['Role', 'Access', '']} />
          <ul className="ui-lrows">
            {shown.map((role) => (
              <RoleRow
                key={role.roleId}
                role={role}
                canEdit={can(session, 'roles', 'update')}
                canDelete={can(session, 'roles', 'delete')}
                onDeleted={(id) => setQueryData(ROLES_KEY, (list) => (list ?? []).filter((x) => x.roleId !== id))}
              />
            ))}
          </ul>
        </div>
      </ListState>
    </div>
  )
}
