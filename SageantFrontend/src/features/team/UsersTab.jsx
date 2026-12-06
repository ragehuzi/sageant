import { useDeferredValue, useState } from 'react'
import { Notice } from '@/shared/components/form/FormParts.jsx'
import OrgAvatar from '@/shared/components/OrgAvatar.jsx'
import Icon from '@/shared/components/Icon.jsx'
import { navigate } from '@/shared/lib/nav.jsx'
import { useSession } from '@/shared/lib/session.js'
import { can } from '@/shared/lib/access.js'
import { setQueryData, useQuery } from '@/shared/lib/cache.js'
import { listUsers, updateUser, userKey, USERS_KEY } from './api.js'
import { ListHeader, ListState, MoreMenu } from '@/shared/components/ui/UiParts.jsx'
import { formatDate, matches, takeFlash } from '@/shared/components/ui/uiHelpers.js'
import { UserCardsSkeleton } from './parts.jsx'

// One user as a profile card: photo, name, role, email, contact number and status.
// The photo shows when the API sends `profileImageUrl`; otherwise their initials.
// `rights`: { update, delete } from the role's users.* permissions (deactivate = delete).
function UserCard({ user, rights, onChanged }) {
  const [error, setError] = useState('')

  async function setActive(isActive) {
    setError('')
    try {
      onChanged(await updateUser(user.userId, { isActive }))
    } catch (err) {
      setError(err.message)
    }
  }

  // Actions live in the card's "⋮" menu (top right), filtered by the role's rights.
  const actions = [
    rights.update && { label: 'Edit', icon: 'edit', onSelect: () => navigate(`/team/users/edit?id=${user.userId}`) },
    user.isActive
      ? rights.delete && {
          label: 'Deactivate',
          icon: 'power',
          danger: true,
          confirm: `Deactivate ${user.fullName}?`,
          onSelect: () => setActive(false),
        }
      : rights.update && { label: 'Reactivate', icon: 'power', onSelect: () => setActive(true) },
  ].filter(Boolean)

  return (
    <li>
      <article className={`team-ucard${user.isActive ? '' : ' is-inactive'}`}>
        <div className="team-ucard-corner">
          <MoreMenu label={`Actions for ${user.fullName}`} items={actions} />
        </div>
        <OrgAvatar name={user.fullName} logoUrl={user.profileImageUrl} size="xl" className="team-ucard-photo" />
        <h3>{user.fullName}</h3>
        <div className="team-ucard-tags">
          <span className="team-ucard-role">
            <Icon name="shield" />
            {user.roleName}
          </span>
          {user.isActive ? (
            <span className="team-status team-status--on">
              <Icon name="check" />
              Active
            </span>
          ) : (
            <span className="team-status team-status--off">
              <Icon name="lock" />
              Inactive
            </span>
          )}
        </div>
        <dl className="team-ucard-info">
          <div>
            <dt>Email</dt>
            <dd>
              <a href={`mailto:${user.email}`} title={user.email}>
                {user.email}
              </a>
            </dd>
          </div>
          <div>
            <dt>Contact</dt>
            <dd>{user.phone ? <a href={`tel:${user.phone.replace(/[^\d+]/g, '')}`}>{user.phone}</a> : 'Not added'}</dd>
          </div>
        </dl>
        <p className="team-ucard-meta">
          {user.lastLoginAt ? `Last sign-in ${formatDate(user.lastLoginAt)}` : 'Never signed in'}
        </p>
        {error && <Notice kind="error">{error}</Notice>}
      </article>
    </li>
  )
}

export default function UsersTab() {
  const session = useSession()
  const rights = { update: can(session, 'users', 'update'), delete: can(session, 'users', 'delete') }
  // Remembered between visits; refreshed quietly in the background (see shared/lib/cache.js).
  const { data: users, error, isLoading, refetch } = useQuery(USERS_KEY, listUsers)
  const [flash] = useState(takeFlash)
  const [query, setQuery] = useState('')
  const [showInactive, setShowInactive] = useState(true)

  const inactive = (users ?? []).filter((u) => !u.isActive).length
  // The box updates on every key; the (bigger) list catches up a moment later, so typing never lags.
  const search = useDeferredValue(query)
  const shown = (users ?? []).filter(
    (u) => (showInactive || u.isActive) && matches(search, u.fullName, u.email, u.roleName, u.phone),
  )

  return (
    <div className="team-tab">
      <ListHeader
        title="Users"
        summary={users ? `${users.length - inactive} active${inactive ? `, ${inactive} inactive` : ''}` : ''}
        query={query}
        onQuery={setQuery}
        searchLabel="Search users"
        showSearch={users?.length > 0}
      />

      <Notice kind={flash?.kind}>{flash?.text}</Notice>

      {inactive > 0 && (
        <label className="team-check">
          <input type="checkbox" checked={showInactive} onChange={(e) => setShowInactive(e.target.checked)} />
          Show inactive users
        </label>
      )}

      <ListState
        loading={isLoading}
        error={error?.message}
        onRetry={() => refetch().catch(() => {})}
        skeleton={<UserCardsSkeleton />}
        empty={users && !shown.length}
        emptyTitle={query ? 'No user matches that' : 'No users yet'}
        emptyText={query ? 'Try another name or email.' : 'Add your first team member with “Create user”.'}
      >
        <ul className="team-cards team-cards--users">
          {shown.map((u) => (
            <UserCard
              key={u.userId}
              user={u}
              rights={rights}
              onChanged={(n) => {
                setQueryData(USERS_KEY, (list) => (list ?? []).map((x) => (x.userId === n.userId ? n : x)))
                setQueryData(userKey(n.userId), n)
              }}
            />
          ))}
        </ul>
      </ListState>
    </div>
  )
}
