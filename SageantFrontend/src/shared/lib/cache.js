import { useCallback, useEffect, useSyncExternalStore } from 'react'

// A small in-memory cache for API reads (stale-while-revalidate):
// - The first visit loads and remembers the result.
// - Coming back shows the remembered result instantly, then quietly refreshes it in the
//   background if it is older than `staleMs`.
// - The same request made by two components at once is sent only once.
// - After a change, pages update the remembered data (setQueryData) or mark it old
//   (invalidate) instead of reloading everything.
// - Signing out clears it (see session.js), so one account never sees another's data.

const store = new Map() // key -> { data, error, at, promise, listeners: Set }
const EMPTY = { data: undefined, error: undefined, at: 0, fetching: false }

function entry(key) {
  if (!store.has(key)) store.set(key, { data: undefined, error: undefined, at: 0, promise: null, listeners: new Set(), snap: EMPTY })
  return store.get(key)
}

// How many requests are in flight right now (drives the top progress bar).
let inFlight = 0
const fetchingListeners = new Set()
function setInFlight(delta) {
  inFlight += delta
  fetchingListeners.forEach((fn) => fn())
}

function publish(key) {
  const e = entry(key)
  e.snap = { data: e.data, error: e.error, at: e.at, fetching: !!e.promise }
  e.listeners.forEach((fn) => fn())
}

// React hook: number of cache requests loading at this moment.
export function useIsFetching() {
  return useSyncExternalStore(
    (cb) => {
      fetchingListeners.add(cb)
      return () => fetchingListeners.delete(cb)
    },
    () => inFlight,
  )
}

// Load `key` with `fetcher` (deduplicated). Resolves with the data; keeps old data on error.
export function fetchQuery(key, fetcher) {
  const e = entry(key)
  if (e.promise) return e.promise
  setInFlight(1)
  e.promise = Promise.resolve()
    .then(fetcher)
    .then(
      (data) => {
        e.data = data
        e.error = undefined
        e.at = Date.now()
        return data
      },
      (err) => {
        e.error = err
        throw err
      },
    )
    .finally(() => {
      e.promise = null
      setInFlight(-1)
      publish(key)
    })
  publish(key)
  return e.promise
}

// Start loading ahead of time (e.g. on hover) when nothing fresh is remembered.
export function prefetch(key, fetcher, staleMs = 30_000) {
  const e = entry(key)
  if (e.data !== undefined && Date.now() - e.at < staleMs) return
  fetchQuery(key, fetcher).catch(() => {})
}

// Replace or update remembered data after a change: setQueryData('users', (list) => [...]).
export function setQueryData(key, updater) {
  const e = entry(key)
  e.data = typeof updater === 'function' ? updater(e.data) : updater
  e.at = Date.now()
  publish(key)
}

export function getQueryData(key) {
  return store.get(key)?.data
}

// Mark data as old so the next visit (and any page showing it now) refreshes it.
// `prefix` matches keys exactly or keys starting with `${prefix}:`, e.g. invalidate('role').
export function invalidate(prefix) {
  for (const [key, e] of store) {
    if (key === prefix || key.startsWith(`${prefix}:`)) {
      e.at = 0
      publish(key)
    }
  }
}

export function clearCache() {
  store.clear() // requests already running still finish and lower the in-flight count
}

// React hook. Returns { data, error, isLoading (nothing to show yet), isFetching, refetch }.
// `key` null/undefined = don't load (e.g. while waiting for an id).
export function useQuery(key, fetcher, { staleMs = 30_000 } = {}) {
  const subscribe = useCallback(
    (cb) => {
      if (!key) return () => {}
      const e = entry(key)
      e.listeners.add(cb)
      return () => e.listeners.delete(cb)
    },
    [key],
  )
  const snap = useSyncExternalStore(subscribe, () => (key ? entry(key).snap : EMPTY))

  // Load when nothing is remembered or it is older than staleMs (including after invalidate).
  useEffect(() => {
    if (!key) return
    const e = entry(key)
    const fresh = e.data !== undefined && Date.now() - e.at < staleMs
    if (!fresh && !e.promise) fetchQuery(key, fetcher).catch(() => {})
    // fetcher is a new function every render; the key decides what is loaded
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, snap.at, staleMs])

  const refetch = useCallback(() => (key ? fetchQuery(key, fetcher) : Promise.resolve()), [key, fetcher])

  return {
    data: snap.data,
    error: snap.data === undefined ? snap.error : undefined, // keep showing old data if a refresh fails
    isLoading: snap.data === undefined && !snap.error,
    isFetching: snap.fetching,
    refetch,
  }
}
