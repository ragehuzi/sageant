import { useState } from 'react'
import AppShell from '@/shared/components/app-shell/AppShell.jsx'
import Icon from '@/shared/components/Icon.jsx'
import { ListState, Sk } from '@/shared/components/ui/UiParts.jsx'
import { useQuery } from '@/shared/lib/cache.js'
import { Link } from '@/shared/lib/nav.jsx'
import { fullTime, listAllNotifications, NOTES_ALL_KEY, timeAgo } from '@/shared/lib/notifications.js'
import './Notifications.css'

const PAGE = 30

// Every notification, newest first. The API adds one after each create, update and delete.
export default function NotificationsPage() {
  const { data, error, isLoading, refetch } = useQuery(NOTES_ALL_KEY, listAllNotifications, { staleMs: 15_000 })
  const [shown, setShown] = useState(PAGE)
  const items = data ?? []
  const visible = items.slice(0, shown)

  return (
    <AppShell title="Notifications" description="What changed in your orders, stock, customers and settings.">
      <div className="not-tab">
        <ListState
          loading={isLoading}
          error={error?.message}
          onRetry={() => refetch().catch(() => {})}
          skeleton={
            <ul className="not-list" aria-hidden="true">
              {[70, 55, 80, 50, 65].map((w, i) => (
                <li key={i} className="not-row">
                  <Sk w="2.25rem" h="2.25rem" r="50%" />
                  <div className="not-text"><Sk w={`${w}%`} h="0.9375rem" /><Sk w="6rem" h="0.75rem" /></div>
                </li>
              ))}
            </ul>
          }
          empty={data && !items.length}
          emptyTitle="No notifications yet"
          emptyText="When you or your team change something, it shows up here."
        >
          <p className="ui-list-count">{items.length} {items.length === 1 ? 'notification' : 'notifications'}</p>
          <ul className="not-list">
            {visible.map((n) => (
              <li key={n.notificationId} className="not-row">
                <span className="not-mark" aria-hidden="true"><Icon name="bell" /></span>
                <div className="not-text">
                  <span className="not-title">{n.title}</span>
                  <span className="not-time" title={fullTime(n.createdAt)}>{timeAgo(n.createdAt)} · {fullTime(n.createdAt)}</span>
                </div>
                {n.link && <Link to={n.link} className="btn btn-outline btn-small">Open</Link>}
              </li>
            ))}
          </ul>
          {items.length > visible.length && (
            <div className="not-more">
              <button type="button" className="btn btn-outline btn-small" onClick={() => setShown((c) => c + PAGE)}>
                Show {Math.min(PAGE, items.length - visible.length)} more
              </button>
              <span className="ui-muted">Showing {visible.length} of {items.length}</span>
            </div>
          )}
        </ListState>
      </div>
    </AppShell>
  )
}
