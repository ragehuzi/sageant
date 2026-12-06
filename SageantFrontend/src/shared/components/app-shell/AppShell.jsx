import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, navigate, useRoute } from '@/shared/lib/nav.jsx'
import { clearSession, useSession } from '@/shared/lib/session.js'
import { refreshSession } from '@/shared/lib/organisation.js'
import { useIsFetching, useQuery } from '@/shared/lib/cache.js'
import { fullTime, getSeen, listLatestNotifications, markSeen, NOTES_BELL_KEY, timeAgo } from '@/shared/lib/notifications.js'
import { can, menuFor, TEAM_MENU, whoIs } from '@/shared/lib/access.js'
import Icon from '@/shared/components/Icon.jsx'
import OrgAvatar from '@/shared/components/OrgAvatar.jsx'
import { Notice } from '@/shared/components/form/FormParts.jsx'
import './AppShell.css'

// Shown instead of the page when the role doesn't allow it.
function NoAccess() {
  return (
    <section className="shell-noaccess">
      <span className="shell-noaccess-mark" aria-hidden="true">
        <Icon name="lock" />
      </span>
      <h2>You don't have access to this page</h2>
      <p>Your role doesn't include it. Ask your organisation owner if you need it.</p>
      <Link to="/dashboard" className="btn btn-outline btn-small">
        Go to dashboard
      </Link>
    </section>
  )
}

// Close a popover on outside click or Esc; Esc returns focus to its button.
function usePopover() {
  const [open, setOpen] = useState(false)
  const box = useRef(null)
  const button = useRef(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e) => {
      if (!box.current?.contains(e.target) && !button.current?.contains(e.target)) setOpen(false)
    }
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setOpen(false)
        button.current?.focus()
      }
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return { open, setOpen, box, button }
}

function Notifications() {
  const pop = usePopover()
  const session = useSession()
  const { data, error, isLoading, refetch } = useQuery(NOTES_BELL_KEY, listLatestNotifications, { staleMs: 60_000 })
  const [seen, setSeen] = useState(() => getSeen(session))
  const items = data?.items ?? []
  const fresh = items.filter((n) => new Date(n.createdAt).getTime() > seen).length

  // opening the bell refreshes the list and counts what is on screen as seen
  const { open, setOpen } = pop
  useEffect(() => {
    if (!open) return
    refetch().catch(() => {})
    markSeen(session)
    return () => setSeen(Date.now()) // however it closes (button, outside click, a link), what was shown is now seen
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="shell-pop-wrap">
      <button
        ref={pop.button}
        type="button"
        className="shell-icon-btn shell-bell"
        aria-label={fresh ? `Notifications, ${fresh} new` : 'Notifications'}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen((o) => !o)}
      >
        <Icon name="bell" />
        {fresh > 0 && !open && <span className="shell-bell-badge" aria-hidden="true">{fresh > 9 ? '9+' : fresh}</span>}
      </button>
      {open && (
        <div ref={pop.box} className="shell-pop shell-pop--notes" role="dialog" aria-label="Notifications">
          <div className="shell-pop-head">
            <span>Notifications</span>
          </div>
          {isLoading ? (
            <div className="shell-notes-empty" aria-busy="true"><span>Loading…</span></div>
          ) : error && !data ? (
            <div className="shell-notes-empty"><strong>Couldn't load</strong><span>{error.message}</span></div>
          ) : items.length === 0 ? (
            <div className="shell-notes-empty">
              <span className="shell-notes-mark" aria-hidden="true">
                <Icon name="bell" />
              </span>
              <strong>You're all caught up</strong>
              <span>Changes to orders, stock and customers will show up here.</span>
            </div>
          ) : (
            <ul className="shell-notes-list">
              {items.map((n) => {
                const body = (
                  <>
                    <span className="shell-note-title">{n.title}</span>
                    <span className="shell-note-time" title={fullTime(n.createdAt)}>{timeAgo(n.createdAt)}</span>
                  </>
                )
                return (
                  <li key={n.notificationId} className={new Date(n.createdAt).getTime() > seen ? 'is-new' : ''}>
                    {n.link ? <Link to={n.link} className="shell-note" onClick={() => setOpen(false)}>{body}</Link> : <div className="shell-note">{body}</div>}
                  </li>
                )
              })}
            </ul>
          )}
          <Link to="/notifications" className="shell-notes-all" onClick={() => setOpen(false)}>
            View all notifications
          </Link>
        </div>
      )}
    </div>
  )
}

function OrgMenu({ session, path }) {
  const pop = usePopover()
  const firstItem = useRef(null)

  useEffect(() => {
    if (pop.open) firstItem.current?.focus()
  }, [pop.open])

  function go(to) {
    pop.setOpen(false)
    navigate(to)
  }

  function signOut() {
    clearSession()
    navigate('/')
  }

  const who = whoIs(session)
  const canManage = can(session, 'organisation')
  const teamItems = TEAM_MENU.filter((item) => can(session, item.key))

  return (
    <div className="shell-pop-wrap">
      <button
        ref={pop.button}
        type="button"
        className="shell-org-btn"
        aria-expanded={pop.open}
        aria-haspopup="menu"
        aria-label={`${session.name}: account menu`}
        onClick={() => pop.setOpen((o) => !o)}
      >
        <OrgAvatar name={session.name} logoUrl={session.logoUrl} size="sm" />
        <span className="shell-org-btn-name">{session.name}</span>
        <Icon name="chevron" className="shell-chevron" />
      </button>
      {pop.open && (
        <div ref={pop.box} className="shell-pop shell-pop--menu" role="menu" aria-label="Account">
          <div className="shell-menu-org">
            <OrgAvatar name={session.name} logoUrl={session.logoUrl} size="md" />
            <span className="shell-menu-org-text">
              <strong>{session.name}</strong>
              {who.name !== session.name && <span className="shell-menu-person">{who.name}</span>}
              {who.detail && <span>{who.detail}</span>}
              <span className="shell-role-badge">{who.role}</span>
            </span>
          </div>
          {canManage && (
            <button
              ref={firstItem}
              type="button"
              role="menuitem"
              className={`shell-menu-item${path === '/organisation' ? ' is-current' : ''}`}
              onClick={() => go('/organisation')}
            >
              <Icon name="settings" />
              Manage organisation
            </button>
          )}
          {teamItems.length > 0 && (
            <>
              <p className="shell-menu-group" aria-hidden="true">
                Team & access
              </p>
              {teamItems.map((item, i) => (
                <button
                  key={item.to}
                  ref={!canManage && i === 0 ? firstItem : undefined}
                  type="button"
                  role="menuitem"
                  className={`shell-menu-item${path === item.to ? ' is-current' : ''}`}
                  onClick={() => go(item.to)}
                >
                  <Icon name={item.icon} />
                  {item.label}
                </button>
              ))}
            </>
          )}
          {(canManage || teamItems.length > 0) && <div className="shell-menu-sep" role="separator" />}
          <button
            ref={canManage || teamItems.length ? undefined : firstItem}
            type="button"
            role="menuitem"
            className="shell-menu-item"
            onClick={signOut}
          >
            <Icon name="logout" />
            Sign out
          </button>
        </div>
      )}
    </div>
  )
}

// The frame for every signed-in page: sidebar, top bar, page title, content.
// Browser-style tabs in a bar right under the top bar.
// tabs: [{ to, label, icon?, current, onSelect?, onPrefetch? }]. onPrefetch runs on hover/focus
// so the tab's data can start loading before the click. With onSelect the tab switches in
// place (e.g. #profile → #region) instead of opening another address.
function TabBar({ tabs, label }) {
  return (
    <nav className="shell-tabbar" aria-label={label}>
      <div className="shell-tabbar-inner">
        {tabs.map((t) => (
          <Link
            key={t.to}
            to={t.to}
            className={`shell-tab${t.current ? ' is-current' : ''}`}
            aria-current={t.current ? 'page' : undefined}
            onPointerEnter={t.onPrefetch}
            onFocus={t.onPrefetch}
            {...(t.onSelect && {
              onClick: (e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
                e.preventDefault()
                t.onSelect()
              },
            })}
          >
            {t.icon && <Icon name={t.icon} />}
            <span>{t.label}</span>
          </Link>
        ))}
      </div>
    </nav>
  )
}


// ---------- Frame (sidebar + top bar), kept mounted across signed-in pages ----------
// The app renders one ShellFrame around every signed-in page (see app/App.jsx), so moving
// between pages only swaps the page area: the sidebar, top bar and avatar never redraw.
const ShellContext = createContext(null)

// Thin moving bar under the top bar while a page or data is loading. It waits a moment
// before showing, so quick loads don't flash it.
function ProgressBar({ active }) {
  const [shown, setShown] = useState(false)
  useEffect(() => {
    if (!active) return setShown(false)
    const t = setTimeout(() => setShown(true), 200)
    return () => clearTimeout(t)
  }, [active])
  return (
    <div className={`shell-progress${shown ? ' is-on' : ''}`} role="progressbar" aria-hidden={!shown} aria-label="Loading">
      <span />
    </div>
  )
}

// `pending`: a page change is in progress (from useRouteState in app/App.jsx).
// A menu item is open for its own page and every page under the same first folder (/inventory/*).
const inSection = (path, to) => path === to || path.split('/')[1] === to.split('/')[1]

export function ShellFrame({ pending = false, children }) {
  const path = useRoute()
  const session = useSession()
  const fetching = useIsFetching()
  const [drawer, setDrawer] = useState(false)
  const [crumb, setCrumb] = useState('')
  const [refreshError, setRefreshError] = useState('')
  const menuButton = useRef(null)
  const sidebar = useRef(null)

  // Signed out (or the token expired): go to sign in.
  useEffect(() => {
    if (!session) navigate('/signin', { replace: true })
  }, [session])

  // Fresh organisation details (name, logo, settings); throttled in refreshSession.
  useEffect(() => {
    if (!session) return
    refreshSession()
      .then(() => setRefreshError(''))
      .catch((err) => {
        if (err.status === 401) clearSession()
        else setRefreshError(err.message)
      })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path])

  // A page change closes the phone drawer.
  useEffect(() => setDrawer(false), [path])

  // Phone drawer: Esc closes it, focus moves in and back, the page behind can't scroll.
  useEffect(() => {
    if (!drawer) return
    const button = menuButton.current
    const onKey = (e) => e.key === 'Escape' && setDrawer(false)
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    sidebar.current?.focus()
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
      button?.focus()
    }
  }, [drawer])

  if (!session) return null

  const menu = menuFor(session)

  return (
    <ShellContext.Provider value={{ setCrumb, refreshError }}>
      <div className="shell">
        <div
          className={`shell-scrim${drawer ? ' is-open' : ''}`}
          onClick={() => setDrawer(false)}
          aria-hidden="true"
        />

        <aside
          id="shell-sidebar"
          ref={sidebar}
          tabIndex={-1}
          className={`shell-sidebar${drawer ? ' is-open' : ''}`}
          aria-label="Main menu"
        >
          <div className="shell-sidebar-head">
            {/* Dark sidebar: solid app icon + white wordmark (brand rule for dark surfaces) */}
            <Link to="/dashboard" className="shell-logo shell-logo--dark" aria-label="Sageant dashboard">
              <img src="/favicon.png" width="36" height="36" alt="" />
              <span className="shell-wordmark">Sageant</span>
            </Link>
            <button
              type="button"
              className="shell-icon-btn shell-close"
              aria-label="Close menu"
              onClick={() => setDrawer(false)}
            >
              <Icon name="close" />
            </button>
          </div>

          <nav className="shell-nav" aria-label="Main navigation">
            {menu.map((item) =>
              item.soon ? (
                <span key={item.label} className="shell-link is-soon" aria-disabled="true">
                  <Icon name={item.icon} />
                  <span>{item.label}</span>
                  <span className="shell-soon">Soon</span>
                </span>
              ) : (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`shell-link${inSection(path, item.to) ? ' is-active' : ''}`}
                  aria-current={inSection(path, item.to) ? 'page' : undefined}
                >
                  <Icon name={item.icon} />
                  <span>{item.label}</span>
                </Link>
              ),
            )}
          </nav>

          <p className="shell-sidebar-note">More modules arrive as Sageant grows.</p>
        </aside>

        <div className="shell-body">
          <header className="shell-topbar">
            <button
              ref={menuButton}
              type="button"
              className="shell-icon-btn shell-menu-btn"
              aria-label="Open menu"
              aria-expanded={drawer}
              aria-controls="shell-sidebar"
              onClick={() => setDrawer(true)}
            >
              <Icon name="menu" />
            </button>
            {/* Dark top bar (phones): solid app icon + white wordmark (brand rule for dark surfaces) */}
            <Link to="/dashboard" className="shell-logo shell-logo--dark shell-topbar-logo" aria-label="Sageant dashboard">
              <img src="/favicon.png" width="32" height="32" alt="" />
              <span className="shell-wordmark">Sageant</span>
            </Link>
            <p className="shell-crumb">
              <span>{session.name}</span>
              <Icon name="chevron" className="shell-crumb-sep" />
              <strong>{crumb}</strong>
            </p>
            <div className="shell-topbar-actions">
              <Notifications />
              <OrgMenu session={session} path={path} />
            </div>
            <ProgressBar active={pending || fetching > 0} />
          </header>

          {children}
        </div>
      </div>
    </ShellContext.Provider>
  )
}

// Shown in the page area while a page's code downloads for the first time.
export function PageSkeleton() {
  return (
    <main className="shell-main" aria-busy="true">
      <div className="shell-page">
        <span className="sr-only">Loading…</span>
        <div className="shell-page-head" aria-hidden="true">
          <span className="skeleton" style={{ width: '12rem', height: '1.75rem' }} />
          <span className="skeleton" style={{ width: '22rem', maxWidth: '100%', height: '0.9375rem', marginTop: '0.625rem' }} />
        </div>
        <div className="shell-page-sk" aria-hidden="true">
          <span className="skeleton" style={{ height: '5rem' }} />
          <span className="skeleton" style={{ height: '5rem' }} />
          <span className="skeleton" style={{ height: '5rem' }} />
        </div>
      </div>
    </main>
  )
}

// ---------- Page area ----------
// `permission`: the menu key this page belongs to (see shared/lib/access.js), and
// `permissionAction` the action it needs (default 'read'). Without it the page shows
// "no access" instead of its content.
// `tabs` / `tabsLabel`: optional section tabs shown as a bar under the top bar.
// `actions`: the page's main button(s), shown under the title and description.
// Must be rendered inside ShellFrame (app/App.jsx does this for every signed-in page).
export default function AppShell({
  title,
  description,
  crumb,
  permission,
  permissionAction = 'read',
  tabs,
  tabsLabel,
  actions,
  children,
}) {
  const path = useRoute()
  const session = useSession()
  const frame = useContext(ShellContext)

  // Breadcrumb in the frame's top bar.
  const crumbText = crumb ?? title ?? ''
  useLayoutEffect(() => {
    frame?.setCrumb(crumbText)
  }, [frame, crumbText])

  if (!session) return null
  const allowed = can(session, permission, permissionAction)

  return (
    <>
      {allowed && tabs?.length > 0 && <TabBar tabs={tabs} label={tabsLabel ?? 'Sections'} />}

      <main className="shell-main">
        {/* Keyed by address: each page fades in softly when it opens */}
        <div className="shell-page shell-page-enter" key={path}>
          <Notice kind="error">
            {frame?.refreshError && `Couldn't refresh your account details. ${frame.refreshError}`}
          </Notice>
          {allowed && (title || description) && (
            <div className="shell-page-head">
              <div className="shell-page-title">
                {title && <h1>{title}</h1>}
                {description && <p>{description}</p>}
              </div>
              {actions && <div className="shell-page-actions">{actions}</div>}
            </div>
          )}
          {allowed ? children : <NoAccess />}
        </div>
      </main>
    </>
  )
}