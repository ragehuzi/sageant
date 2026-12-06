import { lazy, Suspense, useEffect } from 'react'
import { setRoutePreloader, useRouteState } from '@/shared/lib/nav.jsx'
import { getSession } from '@/shared/lib/session.js'
import { PageSkeleton, ShellFrame } from '@/shared/components/app-shell/AppShell.jsx'
import Landing from '@/features/landing/Landing.jsx'
import SignIn from '@/features/auth/SignIn.jsx'
import SignUp from '@/features/auth/SignUp.jsx'
import '@/shared/styles/mobile.css' // keep last: phone rules override the page styles above

// Code splitting: the public pages (landing, sign-in, sign-up) ship in the main bundle,
// because that's where visitors arrive and mobile.css must load after their styles.
// Signed-in pages are separate files, downloaded when first needed, ahead of time when a
// link to them is hovered or focused, and all at once in idle time after signing in.
// (Their styles carry their own phone rules, so loading later is safe.)
function lazyPage(load) {
  const Page = lazy(load)
  Page.preload = load
  return Page
}

const Dashboard = lazyPage(() => import('@/features/dashboard/Dashboard.jsx'))
const ManageOrganisation = lazyPage(() => import('@/features/organisation/ManageOrganisation.jsx'))
const TeamPage = lazyPage(() => import('@/features/team/TeamPage.jsx'))
const InventoryPage = lazyPage(() => import('@/features/inventory/InventoryPage.jsx'))
const NotificationsPage = lazyPage(() => import('@/features/notifications/NotificationsPage.jsx'))
const OrdersPage = lazyPage(() => import('@/features/orders/OrdersPage.jsx'))
const CustomersPage = lazyPage(() => import('@/features/customers/CustomersPage.jsx'))
const ShopifyPage = lazyPage(() => import('@/features/shopify/ShopifyPage.jsx'))
const SIGNED_IN_PAGES = [Dashboard, ManageOrganisation, TeamPage, InventoryPage, ShopifyPage, OrdersPage, CustomersPage, NotificationsPage]

// The route table: address -> page. Anything else shows the landing page.
const routes = {
  '/signin': SignIn,
  '/create-organisation': SignUp,
  '/dashboard': Dashboard,
  '/organisation': ManageOrganisation,
  '/team': TeamPage,
  '/team/users': TeamPage,
  '/team/users/new': TeamPage,
  '/team/users/edit': TeamPage,
  '/team/roles': TeamPage,
  '/team/roles/new': TeamPage,
  '/team/roles/edit': TeamPage,
  '/shopify': ShopifyPage,
  '/notifications': NotificationsPage,
  '/orders': OrdersPage,
  '/orders/new': OrdersPage,
  '/orders/edit': OrdersPage,
  '/customers': CustomersPage,
  '/customers/new': CustomersPage,
  '/customers/edit': CustomersPage,
  '/inventory': InventoryPage,
  '/inventory/products': InventoryPage,
  '/inventory/products/new': InventoryPage,
  '/inventory/products/edit': InventoryPage,
  '/inventory/variants': InventoryPage,
  '/inventory/variants/new': InventoryPage,
  '/inventory/variants/edit': InventoryPage,
  '/inventory/categories': InventoryPage,
  '/inventory/categories/new': InventoryPage,
  '/inventory/categories/edit': InventoryPage,
}

// Links call this on hover/focus (see shared/lib/nav.jsx) to fetch the page's file early.
setRoutePreloader((to) => {
  const path = String(to).split(/[?#]/)[0]
  routes[path]?.preload?.()
})

export default function App() {
  // Page changes run as transitions: the current page stays up until the next is ready.
  const { path, pending } = useRouteState()
  const Page = routes[path] ?? Landing
  const signedInPage = SIGNED_IN_PAGES.includes(Page)

  // Signed in: fetch the other app pages in idle time, so moving around never waits.
  useEffect(() => {
    if (!getSession()) return
    const idle = window.requestIdleCallback ?? ((fn) => setTimeout(fn, 1500))
    const id = idle(() => SIGNED_IN_PAGES.forEach((p) => p.preload()))
    return () => (window.cancelIdleCallback ?? clearTimeout)(id)
  }, [path])

  // Signed-in pages share one frame (sidebar + top bar) that stays mounted between pages;
  // only the page area changes. If a page's code is still downloading on a direct visit,
  // the page area shows a skeleton (never a blank screen).
  if (signedInPage) {
    return (
      <ShellFrame pending={pending}>
        <Suspense fallback={<PageSkeleton />}>
          <Page path={path} />
        </Suspense>
      </ShellFrame>
    )
  }

  return <Page path={path} />
}
