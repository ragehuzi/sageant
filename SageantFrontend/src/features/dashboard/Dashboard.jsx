import { useMemo } from 'react'
import AppShell from '@/shared/components/app-shell/AppShell.jsx'
import Icon from '@/shared/components/Icon.jsx'
import { Sk } from '@/shared/components/ui/UiParts.jsx'
import { can, isOwner, whoIs } from '@/shared/lib/access.js'
import { useQuery } from '@/shared/lib/cache.js'
import { Link } from '@/shared/lib/nav.jsx'
import { useSession } from '@/shared/lib/session.js'
import { CUSTOMERS_COUNT_KEY, loadCustomerCount, loadOrders, loadStock, ORDERS_KEY, STOCK_KEY } from './api.js'
import { BarChart, StackBar } from './charts.jsx'
import { change, countByStatus, LOW_STOCK, lowStock, mostCommonCurrency, salesByDay } from './stats.js'
import './Dashboard.css'

const DAYS = 14
const STAGES = [
  { key: 'PENDING', label: 'Pending', tone: 'amber', icon: 'clock' },
  { key: 'CONFIRMED', label: 'Confirmed', tone: 'sky', icon: 'check' },
  { key: 'SHORTAGE', label: 'Shortage', tone: 'terracotta', icon: 'alert' },
  { key: 'COMPLETED', label: 'Completed', tone: 'mint', icon: 'check' },
  { key: 'CANCELLED', label: 'Cancelled', tone: 'rose', icon: 'close' },
]

function money(value, currency, compact = false) {
  try {
    return new Intl.NumberFormat(undefined, { style: 'currency', currency: currency || 'USD', maximumFractionDigits: compact ? 0 : 2, notation: compact && value >= 100000 ? 'compact' : 'standard' }).format(value)
  } catch {
    return String(Math.round(value))
  }
}
const dayLabel = (d) => d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })

function Kpi({ label, value, note, to, tone, loading }) {
  const body = (
    <>
      <span className="dash-kpi-label">{label}</span>
      {loading ? <Sk w="6rem" h="1.75rem" /> : <strong className="dash-kpi-value">{value}</strong>}
      {loading ? <Sk w="8rem" h="0.75rem" /> : <span className={`dash-kpi-note${tone ? ` dash-kpi-note--${tone}` : ''}`}>{note}</span>}
    </>
  )
  return <li>{to ? <Link to={to} className="dash-kpi">{body}</Link> : <div className="dash-kpi">{body}</div>}</li>
}

function Panel({ title, action, wide, children }) {
  return (
    <section className={`dash-panel${wide ? ' dash-panel--wide' : ''}`}>
      <header>
        <h2>{title}</h2>
        {action}
      </header>
      {children}
    </section>
  )
}

const PanelError = ({ error }) => <p className="dash-panel-error" role="alert">{error.message}</p>

// Signed-in home: how sales are going, where orders stand, what is running low. Each block shows only
// what the role may see, and keeps old numbers on screen while it refreshes.
export default function Dashboard() {
  const session = useSession()
  const owner = isOwner(session)
  const welcome = session ? `Welcome back, ${owner ? session.name : whoIs(session).name}.` : undefined

  const seeOrders = can(session, 'orders')
  const seeStock = can(session, 'inventory')
  const seeCustomers = can(session, 'customers')
  const orders = useQuery(seeOrders ? ORDERS_KEY : null, loadOrders)
  const stock = useQuery(seeStock ? STOCK_KEY : null, loadStock)
  const customers = useQuery(seeCustomers ? CUSTOMERS_COUNT_KEY : null, loadCustomerCount)

  const list = orders.data
  const currency = useMemo(() => mostCommonCurrency(list ?? [], session?.currency ?? 'PKR'), [list, session?.currency])
  const sales = useMemo(() => (list ? salesByDay(list, currency, DAYS) : null), [list, currency])
  const stages = useMemo(() => (list ? countByStatus(list) : null), [list])
  const low = useMemo(() => (stock.data ? lowStock(stock.data) : null), [stock.data])
  const recent = list?.slice(0, 5) ?? []
  const delta = sales ? change(sales.total, sales.previous) : null
  const oLoading = seeOrders && orders.isLoading && !list
  const anything = (list?.length ?? 0) > 0 || (stock.data?.length ?? 0) > 0

  const points = sales?.buckets.map((b) => ({
    key: b.key,
    label: dayLabel(b.date),
    value: b.value,
    title: `${dayLabel(b.date)}: ${money(b.value, currency)} from ${b.orders} ${b.orders === 1 ? 'order' : 'orders'}`,
  }))

  return (
    <AppShell title="Dashboard" description={welcome}>
      {!seeOrders && !seeStock && !seeCustomers && (
        <section className="dash-empty">
          <span className="dash-empty-mark" aria-hidden="true"><Icon name="dashboard" /></span>
          <h2>Nothing to show here</h2>
          <p>Your role doesn’t include orders, inventory or customers. Ask the owner for access.</p>
        </section>
      )}

      {(seeOrders || seeStock || seeCustomers) && (
        <ul className="dash-kpis">
          {seeOrders && (
            <>
              <Kpi
                label={`Sales, last ${DAYS} days`}
                loading={oLoading}
                value={sales ? money(sales.total, currency, true) : '—'}
                note={delta == null ? `${sales?.count ?? 0} confirmed or completed` : `${delta >= 0 ? '▲' : '▼'} ${Math.abs(delta)}% vs the ${DAYS} days before`}
                tone={delta == null ? '' : delta >= 0 ? 'up' : 'down'}
                to="/orders"
              />
              <Kpi label="Orders" loading={oLoading} value={list?.length ?? '—'} note={`${stages?.COMPLETED ?? 0} completed`} to="/orders" />
              <Kpi label="To confirm" loading={oLoading} value={stages?.PENDING ?? '—'} note={stages?.PENDING ? 'Pending orders' : 'All caught up'} tone={stages?.PENDING ? 'warn' : ''} to="/orders" />
            </>
          )}
          {seeStock && <Kpi label="Low stock" loading={seeStock && stock.isLoading && !stock.data} value={low?.length ?? '—'} note={`${LOW_STOCK} or fewer available`} tone={low?.length ? 'warn' : ''} to="/inventory/variants" />}
          {seeCustomers && <Kpi label="Customers" loading={seeCustomers && customers.isLoading && customers.data == null} value={customers.data ?? '—'} note="In your list" to="/customers" />}
        </ul>
      )}

      <div className="dash-grid">
        {seeOrders && (
          <Panel wide title={`Sales, last ${DAYS} days`} action={sales && <span className="dash-panel-meta">{money(sales.total, currency)}</span>}>
            {orders.error && !list ? (
              <PanelError error={orders.error} />
            ) : oLoading ? (
              <Sk w="100%" h="11rem" r="0.5rem" />
            ) : (
              <>
                <BarChart points={points} caption={`Sales per day for the last ${DAYS} days`} format={(v) => money(v, currency, true)} />
                <p className="dash-foot">Counts confirmed and completed orders only.</p>
              </>
            )}
          </Panel>
        )}

        {seeOrders && (
          <Panel title="Orders by stage" action={<Link to="/orders" className="dash-link">All orders</Link>}>
            {orders.error && !list ? (
              <PanelError error={orders.error} />
            ) : oLoading ? (
              <Sk w="100%" h="11rem" r="0.5rem" />
            ) : (
              <StackBar parts={STAGES.map((s) => ({ ...s, value: stages[s.key] }))} total={list.length} caption={`${list.length} orders by stage`}>
                <ul className="dash-legend">
                  {STAGES.map((s) => (
                    <li key={s.key}>
                      <span className={`dash-key dash-tone--${s.tone}`} aria-hidden="true"><Icon name={s.icon} /></span>
                      <span>{s.label}</span>
                      <strong>{stages[s.key]}</strong>
                    </li>
                  ))}
                </ul>
              </StackBar>
            )}
          </Panel>
        )}

        {seeOrders && (
          <Panel title="Recent orders" action={<Link to="/orders" className="dash-link">View all</Link>}>
            {oLoading ? (
              <Sk w="100%" h="9rem" r="0.5rem" />
            ) : recent.length ? (
              <ul className="dash-recent">
                {recent.map((o) => (
                  <li key={o.orderId}>
                    <Link to={`/orders/edit?id=${o.orderId}`}>
                      <span className="dash-recent-main">
                        <strong>Order #{o.orderId}</strong>
                        <span title={o.customerName ?? ''}>{o.customerName ?? 'Guest'}</span>
                      </span>
                      <span className={`dash-pill dash-tone--${STAGES.find((s) => s.key === o.orderStatus)?.tone ?? 'none'}`}>
                        <Icon name={STAGES.find((s) => s.key === o.orderStatus)?.icon ?? 'check'} />
                        {STAGES.find((s) => s.key === o.orderStatus)?.label ?? o.orderStatus}
                      </span>
                      <span className="dash-recent-total">{money(o.total, o.currency)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="dash-none">No orders yet. <Link to="/orders/new">Create the first one.</Link></p>
            )}
          </Panel>
        )}

        {seeStock && (
          <Panel title="Running low" action={<Link to="/inventory/variants" className="dash-link">Inventory</Link>}>
            {stock.error && !stock.data ? (
              <PanelError error={stock.error} />
            ) : stock.isLoading && !stock.data ? (
              <Sk w="100%" h="9rem" r="0.5rem" />
            ) : low.length ? (
              <ul className="dash-low">
                {low.slice(0, 6).map((v) => (
                  <li key={v.variantId}>
                    <span className="dash-low-name" title={`${v.name} (${v.sku})`}>{v.name}</span>
                    <span className="dash-low-meter" aria-hidden="true"><span style={{ transform: `scaleX(${Math.min(v.available, LOW_STOCK) / LOW_STOCK})` }} className={v.available === 0 ? 'is-out' : ''} /></span>
                    <strong className={v.available === 0 ? 'is-out' : ''}>{v.available === 0 ? 'Out of stock' : `${v.available} left`}</strong>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="dash-none">Every product has more than {LOW_STOCK} available.</p>
            )}
          </Panel>
        )}
      </div>

      {owner && !anything && !oLoading && !(stock.isLoading && !stock.data) && (
        <section className="dash-start" aria-labelledby="dash-start-title">
          <h2 id="dash-start-title">Getting started</h2>
          <ol>
            <li>
              <span className="dash-step-mark">1</span>
              <span className="dash-step-text"><strong>Add your products</strong><span>Products, variants and stock in Inventory.</span></span>
              <Link to="/inventory/products/new" className="btn btn-outline btn-small dash-step-action">Add product</Link>
            </li>
            <li>
              <span className="dash-step-mark">2</span>
              <span className="dash-step-text"><strong>Create your first order</strong><span>Add items, confirm it and get the invoice.</span></span>
              <Link to="/orders/new" className="btn btn-outline btn-small dash-step-action">Create order</Link>
            </li>
          </ol>
        </section>
      )}
    </AppShell>
  )
}
