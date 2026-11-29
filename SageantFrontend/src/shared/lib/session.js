import { useEffect, useState } from 'react'
import { clearCache } from './cache.js'
// The signed-in session (token + organisation details) is kept in this browser only.
const SESSION_KEY = 'sageant.session'
const CHANGE_EVENT = 'sageant:session'

function announce() {
  window.dispatchEvent(new Event(CHANGE_EVENT))
}

export function getSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY)
    if (!raw) return null
    const session = JSON.parse(raw)
    if (!session?.token || new Date(session.expiresAt) <= new Date()) {
      localStorage.removeItem(SESSION_KEY)
      return null
    }
    return session
  } catch {
    return null
  }
}

// Who a session belongs to; a different person or organisation starts with an empty cache.
const identity = (s) => (s ? `${s.kind ?? 'owner'}:${s.orgId}:${s.user?.userId ?? ''}` : '')

export function saveSession(session) {
  if (identity(getSession()) !== identity(session)) clearCache()
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify(session))
  } catch {
    /* storage blocked: the user just has to sign in again next time */
  }
  announce()
}

// Merge fresh organisation details into the session (skips empty values).
export function updateSession(patch) {
  const session = getSession()
  if (!session) return
  const clean = Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined))
  saveSession({ ...session, ...clean })
}

export function clearSession() {
  clearCache() // nothing loaded for this account may show to the next one
  try {
    localStorage.removeItem(SESSION_KEY)
  } catch {
    /* ignore */
  }
  announce()
}

// Run cb whenever the session changes. Returns a function that stops listening.
export function onSessionChange(cb) {
  window.addEventListener(CHANGE_EVENT, cb)
  return () => window.removeEventListener(CHANGE_EVENT, cb)
}

// Bearer header for signed-in calls.
export function authHeader() {
  const session = getSession()
  return session ? { Authorization: `Bearer ${session.token}` } : {}
}

// React hook: the current session, re-rendering whenever it changes.
export function useSession() {
  const [session, setSession] = useState(getSession)
  useEffect(() => onSessionChange(() => setSession(getSession())), [])
  return session
}
