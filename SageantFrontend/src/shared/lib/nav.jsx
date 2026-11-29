import { useEffect, useState, useTransition } from 'react'

// Tiny router: no library, just the browser history.
export function navigate(to, { replace = false } = {}) {
  window.history[replace ? 'replaceState' : 'pushState']({}, '', to)
  window.dispatchEvent(new PopStateEvent('popstate'))
  window.scrollTo(0, 0)
}

// The current address. Route changes run as a React transition: the current screen stays
// up (and interactive) until the next page is ready, instead of flashing a blank or a
// fallback while its code or data loads. `pending` is true during that moment.
export function useRoute() {
  return useRouteState().path
}

export function useRouteState() {
  const [path, setPath] = useState(window.location.pathname)
  const [pending, startTransition] = useTransition()

  useEffect(() => {
    const onPop = () => startTransition(() => setPath(window.location.pathname))
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  return { path, pending }
}

// The app registers a function that downloads a page's code ahead of time (see app/App.jsx).
let preloadRoute = () => {}
export function setRoutePreloader(fn) {
  preloadRoute = fn
}

// Start downloading a page you're about to open (e.g. the dashboard while the sign-in form is up).
export function preload(to) {
  preloadRoute(to)
}

// In-app link. Hovering or focusing it starts downloading the target page, so the click
// feels instant. Extra onPointerEnter/onFocus handlers passed in still run.
export function Link({ to, children, onPointerEnter, onFocus, ...rest }) {
  const onClick = (e) => {
    // Let the browser handle new-tab clicks.
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
    e.preventDefault()
    navigate(to)
  }
  return (
    <a
      href={to}
      onClick={onClick}
      onPointerEnter={(e) => {
        preloadRoute(to)
        onPointerEnter?.(e)
      }}
      onFocus={(e) => {
        preloadRoute(to)
        onFocus?.(e)
      }}
      {...rest}
    >
      {children}
    </a>
  )
}
