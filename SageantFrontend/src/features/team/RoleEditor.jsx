import { useEffect, useMemo, useRef, useState } from 'react'
import Busy from '@/shared/components/Busy.jsx'
import { Field, Notice } from '@/shared/components/form/FormParts.jsx'
import Icon from '@/shared/components/Icon.jsx'
import { Link, navigate } from '@/shared/lib/nav.jsx'
import { useSession } from '@/shared/lib/session.js'
import { ACCESS_MENUS, ACTION_LABEL, ACTIONS, can, code } from '@/shared/lib/access.js'
import { invalidate, setQueryData, useQuery } from '@/shared/lib/cache.js'
import {
  createRole,
  deleteRole,
  getRole,
  listPermissions,
  PERMISSIONS_KEY,
  renameRole,
  roleKey,
  ROLES_KEY,
  setRolePermissions,
} from './api.js'
import { BackLink, ConfirmButton, FormSkeleton, RowsSkeleton, setFlash } from './parts.jsx'

const MAX_NAME = 50 // roles.role_name VARCHAR(50) NOT NULL, unique per organisation

// A checkbox that can show "some ticked" (for the row's All box).
function TriCheckbox({ checked, mixed, ...rest }) {
  const ref = useRef(null)
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = !!mixed
  }, [mixed])
  return <input ref={ref} type="checkbox" checked={checked} {...rest} />
}

// Role page (/team/roles/new or /team/roles/edit?id=3): the role's name and its access matrix:
// every menu (from shared/lib/access.js) × Create · Read · Update · Delete.
// Permission rows themselves are created only in the database; this page just picks them.
export default function RoleEditor({ roleId }) {
  const session = useSession()
  const editing = roleId != null
  // Both remembered (shared/lib/cache.js): permissions change rarely (only in pgAdmin),
  // and the role is often already loaded by the Roles list.
  const permsQ = useQuery(PERMISSIONS_KEY, listPermissions, { staleMs: 5 * 60_000 })
  const roleQ = useQuery(editing ? roleKey(roleId) : null, () => getRole(roleId))
  const role = editing ? roleQ.data ?? null : null
  const idByCode = useMemo(
    () => (permsQ.data ? Object.fromEntries(permsQ.data.map((p) => [p.code, p.permissionId])) : null),
    [permsQ.data],
  )
  const loadError = permsQ.error?.message || (editing && roleQ.error?.message) || ''
  const ready = !!idByCode && (!editing || !!role)

  const [name, setName] = useState('')
  const [granted, setGranted] = useState(() => new Set()) // codes ticked
  const [extraIds, setExtraIds] = useState([]) // role's permissions that aren't in any menu (kept as they are)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  // Fill the form once, when the role first arrives (a background refresh won't undo your ticks).
  const filled = useRef(false)
  useEffect(() => {
    if (!role || filled.current) return
    filled.current = true
    const known = new Set(ACCESS_MENUS.flatMap((m) => m.actions.map((a) => code(m.key, a))))
    const mine = role.permissions ?? []
    setName(role.roleName)
    setGranted(new Set(mine.map((p) => p.code).filter((c) => known.has(c))))
    setExtraIds(mine.filter((p) => !known.has(p.code)).map((p) => p.permissionId))
  }, [role])

  const locked = !!role?.isSystem
  const canDelete = can(session, 'roles', 'delete')

  // Codes the app uses that aren't in the database yet (the "keep track" list).
  const missing = useMemo(
    () =>
      idByCode
        ? ACCESS_MENUS.flatMap((m) => m.actions.map((a) => code(m.key, a))).filter((c) => idByCode[c] == null)
        : [],
    [idByCode],
  )

  const exists = (c) => idByCode?.[c] != null

  // Tick / untick one box. Create, Update and Delete need Read; removing Read removes them.
  function toggle(key, action, on) {
    setGranted((prev) => {
      const next = new Set(prev)
      const c = code(key, action)
      if (on) {
        next.add(c)
        if (action !== 'read' && exists(code(key, 'read'))) next.add(code(key, 'read'))
      } else {
        next.delete(c)
        if (action === 'read') ACTIONS.forEach((a) => next.delete(code(key, a)))
      }
      return next
    })
  }

  // Row "All": every action this menu has (and that exists in the database).
  function toggleRow(menu, on) {
    setGranted((prev) => {
      const next = new Set(prev)
      menu.actions.forEach((a) => {
        const c = code(menu.key, a)
        if (on && exists(c)) next.add(c)
        else next.delete(c)
      })
      return next
    })
  }

  async function onSubmit(e) {
    e.preventDefault()
    const clean = name.trim()
    if (!clean) return setError('Enter a role name.')
    setSaving(true)
    setError('')
    const ids = [...[...granted].map((c) => idByCode[c]).filter((id) => id != null), ...extraIds]
    try {
      if (!editing) {
        const created = await createRole(clean)
        const permissions = ids.length ? await setRolePermissions(created.roleId, ids) : []
        // Show the new role in the list straight away, then refresh the list quietly.
        setQueryData(roleKey(created.roleId), { userCount: 0, ...created, permissions })
        setQueryData(ROLES_KEY, (list) =>
          [...(list ?? []), { userCount: 0, ...created }].sort((a, b) => a.roleName.localeCompare(b.roleName)),
        )
        setFlash(`${created.roleName} created.`)
      } else {
        if (clean !== role.roleName) await renameRole(role.roleId, clean)
        const permissions = await setRolePermissions(role.roleId, ids)
        setQueryData(roleKey(role.roleId), { ...role, roleName: clean, permissions })
        setQueryData(ROLES_KEY, (list) =>
          (list ?? []).map((r) => (r.roleId === role.roleId ? { ...r, roleName: clean } : r)),
        )
        setFlash(`${clean} saved.`)
      }
      invalidate(ROLES_KEY)
      navigate('/team/roles')
    } catch (err) {
      setError(err.message)
      setSaving(false)
    }
  }

  async function remove() {
    setError('')
    try {
      await deleteRole(role.roleId)
      setQueryData(ROLES_KEY, (list) => (list ?? []).filter((r) => r.roleId !== role.roleId))
      setFlash(`${role.roleName} deleted.`)
      navigate('/team/roles')
    } catch (err) {
      setError(err.message)
    }
  }

  const back = <BackLink to="/team/roles" label="All roles" />

  if (loadError) {
    return (
      <div className="team-tab">
        {back}
        <div className="team-state team-state--error" role="alert">
          <p>{loadError}</p>
          <button type="button" className="btn btn-outline btn-small" onClick={() => window.location.reload()}>
            Try again
          </button>
        </div>
      </div>
    )
  }

  if (!ready) {
    return (
      <div className="team-tab" aria-busy="true">
        {back}
        <span className="sr-only">Loading…</span>
        <FormSkeleton fields={1} />
        <RowsSkeleton count={6} />
      </div>
    )
  }

  const users = role?.userCount ?? 0
  const deleteBlock = users
    ? `${users} ${users === 1 ? 'user has' : 'users have'} this role. Move them to another role first.`
    : ''
  const groups = [...new Set(ACCESS_MENUS.map((m) => m.group))]

  return (
    <div className="team-tab">
      {back}

      <form className="team-access" onSubmit={onSubmit} noValidate>
        <div className="team-access-name">
          <Field label="Role name" hint={`Required. Up to ${MAX_NAME} characters, unique in your organisation.`}>
            {(id) => (
              <input
                id={id}
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={MAX_NAME}
                placeholder="For example, Manager"
                disabled={locked}
                autoFocus={!editing}
                required
              />
            )}
          </Field>
          {editing && (
            <p className="team-muted">
              {users} {users === 1 ? 'person has' : 'people have'} this role.
            </p>
          )}
        </div>

        <section aria-labelledby="access-title">
          <div className="team-card-head">
            <h2 id="access-title">Access</h2>
            <p>
              {locked
                ? 'This is a system role with full access. It can’t be changed.'
                : 'Tick what people with this role can do on each menu. Read shows the menu; Create, Update and Delete need Read.'}
            </p>
          </div>

          {missing.length > 0 && (
            <Notice kind="info">
              {missing.length} {missing.length === 1 ? 'permission is' : 'permissions are'} not in the database yet,
              so {missing.length === 1 ? 'its box is' : 'their boxes are'} turned off: {missing.join(', ')}. Add them
              in pgAdmin to use them.
            </Notice>
          )}

          <div className="team-matrix-wrap">
            <table className="team-matrix">
              <thead>
                <tr>
                  <th scope="col">Menu</th>
                  {ACTIONS.map((a) => (
                    <th key={a} scope="col">
                      {ACTION_LABEL[a]}
                    </th>
                  ))}
                  <th scope="col">All</th>
                </tr>
              </thead>
              {groups.map((group) => (
                <tbody key={group}>
                  <tr className="team-matrix-group">
                    <th scope="colgroup" colSpan={ACTIONS.length + 2}>
                      {group}
                    </th>
                  </tr>
                  {ACCESS_MENUS.filter((m) => m.group === group).map((m) => {
                    const available = m.actions.filter((a) => exists(code(m.key, a)))
                    const on = available.filter((a) => granted.has(code(m.key, a)))
                    return (
                      <tr key={m.key} className={on.length ? 'is-on' : undefined}>
                        <th scope="row">
                          <span className="team-matrix-menu">
                            <Icon name={m.icon} />
                            {m.label}
                          </span>
                        </th>
                        {ACTIONS.map((a) => {
                          const c = code(m.key, a)
                          if (!m.actions.includes(a)) {
                            return (
                              <td key={a} className="team-matrix-na">
                                <span aria-hidden="true">–</span>
                                <span className="sr-only">Not used on this menu</span>
                              </td>
                            )
                          }
                          const inDb = exists(c)
                          return (
                            <td key={a}>
                              <label className="team-matrix-cell" title={inDb ? undefined : `Add ${c} in the database first`}>
                                <input
                                  type="checkbox"
                                  checked={locked || granted.has(c)}
                                  disabled={locked || !inDb}
                                  onChange={(e) => toggle(m.key, a, e.target.checked)}
                                  aria-label={`${m.label}: ${ACTION_LABEL[a]}`}
                                />
                                <span className="team-matrix-cap">{ACTION_LABEL[a]}</span>
                              </label>
                            </td>
                          )
                        })}
                        <td>
                          <label className="team-matrix-cell">
                            <TriCheckbox
                              checked={locked || (available.length > 0 && on.length === available.length)}
                              mixed={!locked && on.length > 0 && on.length < available.length}
                              disabled={locked || !available.length}
                              onChange={(e) => toggleRow(m, e.target.checked)}
                              aria-label={`${m.label}: all`}
                            />
                            <span className="team-matrix-cap">All</span>
                          </label>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              ))}
            </table>
          </div>

          {extraIds.length > 0 && (
            <p className="team-muted team-access-extra">
              This role also has {extraIds.length} older {extraIds.length === 1 ? 'permission' : 'permissions'} that
              no menu uses. {extraIds.length === 1 ? 'It stays as it is.' : 'They stay as they are.'}
            </p>
          )}
        </section>

        <Notice kind="error">{error}</Notice>
        <div className="team-row-actions team-row-actions--start">
          {!locked && (
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? <Busy>Saving</Busy> : editing ? 'Save changes' : 'Create role'}
            </button>
          )}
          <Link to="/team/roles" className="btn btn-quiet">
            {locked ? 'Back' : 'Cancel'}
          </Link>
        </div>
      </form>

      {editing && !locked && canDelete && (
        <div className="team-danger">
          <div>
            <strong>Delete this role</strong>
            <span>{deleteBlock || 'Its access is removed with it. This can’t be undone.'}</span>
          </div>
          <ConfirmButton label="Delete role" question="Delete it?" onConfirm={remove} disabled={!!deleteBlock} />
        </div>
      )}
    </div>
  )
}
