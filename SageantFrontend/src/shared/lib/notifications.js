import { request } from '@/shared/lib/http.js'
import { authHeader, clearSession } from '@/shared/lib/session.js'

// Notifications (API.md #61): { notificationId, title, link, isRead, createdAt }, newest first.
// The API only lists them (no "mark as read"), so "new" in the bell means newer than the last time it was opened here.
export const NOTES_BELL_KEY = 'notifications:bell'
export const NOTES_ALL_KEY = 'notifications:all'

async function page(n, size) {
  try {
    return await request(`/api/sageant/notifications?page=${n}&pageSize=${size}`, { headers: authHeader() })
  } catch (err) {
    if (err.status === 401) {
      clearSession()
      err.message = 'Your session ended. Please sign in again.'
    }
    throw err
  }
}

export async function listLatestNotifications() {
  const data = await page(1, 8)
  return { items: data?.items ?? [], totalCount: data?.totalCount ?? 0 }
}

// Up to 500, pages of 50 joined.
export async function listAllNotifications() {
  const out = []
  for (let n = 1; n <= 10; n += 1) {
    const data = await page(n, 50)
    out.push(...(data?.items ?? []))
    if (!data?.items?.length || out.length >= (data.totalCount ?? 0)) break
  }
  return out
}

// "5 min ago", "yesterday", or the date for older ones.
export function timeAgo(value, now = Date.now()) {
  const t = new Date(value).getTime()
  if (Number.isNaN(t)) return ''
  const s = Math.max(0, Math.round((now - t) / 1000))
  if (s < 60) return 'just now'
  if (s < 3600) return `${Math.floor(s / 60)} min ago`
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`
  if (s < 172800) return 'yesterday'
  return new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
}

export const fullTime = (value) => {
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

// The time the bell was last opened on this browser, per signed-in person.
const seenKey = (s) => `sageant:notes-seen:${s?.kind ?? 'owner'}:${s?.orgId}:${s?.user?.userId ?? ''}`
export const getSeen = (s) => {
  try {
    return Number(localStorage.getItem(seenKey(s))) || 0
  } catch {
    return 0
  }
}
export const markSeen = (s) => {
  try {
    localStorage.setItem(seenKey(s), String(Date.now()))
  } catch {
    /* private mode: the badge just returns next time */
  }
}
