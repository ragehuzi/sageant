import { useState } from 'react'
import AppShell from '@/shared/components/app-shell/AppShell.jsx'
import Icon from '@/shared/components/Icon.jsx'
import Busy from '@/shared/components/Busy.jsx'
import { Notice } from '@/shared/components/form/FormParts.jsx'
import { SampleNote, Section, StatusChip } from '@/shared/components/ops/OpsParts.jsx'
import { useQuery } from '@/shared/lib/cache.js'
import { DASHBOARD_KEY, invalidateBusiness } from '@/shared/lib/keys.js'
import { Link } from '@/shared/lib/nav.jsx'
import { useSession } from '@/shared/lib/session.js'
import { can, isOwner, whoIs } from '@/shared/lib/access.js'
import { timeAgo } from '@/shared/lib/format.js'
import { getDashboard, runAgents } from './api.js'
import './Dashboard.css'

const SUGGESTIONS = [
  'We received new orders. Check stock, find shortages and notify the customers.',
  'Which products are low on stock?',
  'What is the status of order #1005?',
]

// The last answer stays when you leave the dashboard and come back.
let lastResult = null

// Home: ask the agents, see what needs attention, recent runs.
export default function Dashboard() {
  const session = useSession()
  const owner = isOwner(session)
  const welcome = session ? `Welcome back, ${owner ? session.name : whoIs(session).name}.` : undefined
  const { data, error, isLoading, refetch } = useQuery(DASHBOARD_KEY, getDashboard)

  return (
    <AppShell title="Dashboard" description={welcome}>
      {data?.dataSource === 'sample' && (
        <SampleNote>
          Orders, stock and messages are demo rows. Shopify and WhatsApp are in sample mode, so nothing is sent outside Sageant.
        </SampleNote>
      )}

      <AskSageant session={session} />

      {error && !data ? (
        <div className="ops-state ops-state--error" role="alert">
          <p>{error.message}</p>
          <button type="button" className="btn btn-outline btn-small" onClick={refetch}>
            <Icon name="refresh" />
            Try again
          </button>
        </div>
      ) : (
        <Overview data={data} loading={isLoading} session={session} />
      )}

      {owner && <GettingStarted session={session} />}
    </AppShell>
  )
}

function AskSageant({ session }) {
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState(lastResult)
  const [error, setError] = useState('')

  async function ask(e) {
    e.preventDefault()
    const request = text.trim()
    if (!request) return setError('Type what you want Sageant to do.')
    setBusy(true)
    setError('')
    try {
      const r = await runAgents(request)
      lastResult = r
      setResult(r)
      setText('')
      invalidateBusiness()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="dash-ask" aria-labelledby="dash-ask-title">
      <h2 id="dash-ask-title" className="dash-ask-title">
        Ask Sageant
      </h2>
      <p className="dash-ask-text">
        The agents load orders, check stock and draft customer messages. Anything sent to a customer waits for your approval.
      </p>
      <form className="dash-ask-form" onSubmit={ask}>
        <label htmlFor="dash-ask-input" className="sr-only">
          What should Sageant do?
        </label>
        <input
          id="dash-ask-input"
          value={text}
          maxLength={1000}
          onChange={(e) => setText(e.target.value)}
          placeholder="e.g. Check the new orders and notify customers about shortages"
          autoComplete="off"
        />
        <button type="submit" className="btn btn-primary" disabled={busy}>
          <Icon name="play" />
          {busy ? <Busy>Working</Busy> : 'Run'}
        </button>
      </form>
      <div className="dash-suggest" role="group" aria-label="Examples">
        {SUGGESTIONS.map((s) => (
          <button key={s} type="button" className="dash-suggest-btn" onClick={() => setText(s)} disabled={busy}>
            {s}
          </button>
        ))}
      </div>

      <Notice kind="error">{error}</Notice>

      {result && (
        <div className="dash-result" role="status">
          <div className="dash-result-head">
            <StatusChip type="run" value={result.status} />
            <span className="dash-result-meta">
              Run {result.runId} · {result.chosenBy === 'llm' ? 'intent chosen by the language model' : 'intent chosen by rules'}
            </span>
          </div>
          <p className="dash-result-summary">{result.summary}</p>
          <div className="dash-result-links">
            {result.status === 'waiting' && can(session, 'messages') && (
              <Link to="/messages" className="btn btn-primary btn-small">
                <Icon name="messages" />
                Review messages
              </Link>
            )}
            {can(session, 'agent_runs') && (
              <Link to={`/agent-runs/view?id=${result.runId}`} className="btn btn-outline btn-small">
                <Icon name="agents" />
                See each step
              </Link>
            )}
          </div>
        </div>
      )}
    </section>
  )
}

// Slim strip of figures + what needs attention + recent runs. Sections the role can't read are left out.
function Overview({ data, loading, session }) {
  if (loading) {
    return (
      <div className="dash-figures dash-figures--sk" aria-hidden="true">
        {Array.from({ length: 5 }, (_, i) => (
          <span key={i} className="skeleton" style={{ height: '3.25rem' }} />
        ))}
      </div>
    )
  }
  if (!data) return null

  const { orders, stock, messages, runs } = data
  const figures = [
    orders && { to: '/orders', value: orders.newCount, label: 'New orders' },
    orders && { to: '/orders', value: orders.shortCount, label: 'Short orders', alert: orders.shortCount > 0 },
    orders && { to: '/orders', value: orders.readyCount, label: 'Ready to fulfil' },
    stock && { to: '/inventory', value: stock.lowCount + stock.outCount, label: 'Low or out of stock', alert: stock.outCount > 0 },
    messages && { to: '/messages', value: messages.draftCount, label: 'Messages to approve', pending: messages.draftCount > 0 },
  ].filter(Boolean)

  if (!figures.length && !runs) {
    return (
      <section className="dash-empty">
        <span className="dash-empty-mark" aria-hidden="true">
          <Icon name="dashboard" />
        </span>
        <h2>Nothing to show yet</h2>
        <p>Your role doesn't include orders, stock, messages or agent runs. Ask your organisation owner if you need them.</p>
      </section>
    )
  }

  return (
    <>
      {figures.length > 0 && (
        <ul className="dash-figures" aria-label="Today at a glance">
          {figures.map((f) => (
            <li key={f.label}>
              <Link to={f.to} className={`dash-figure${f.alert ? ' is-alert' : f.pending ? ' is-pending' : ''}`}>
                <span className="dash-figure-value">{f.value}</span>
                <span className="dash-figure-label">
                  {f.alert && <Icon name="alert" />}
                  {f.label}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <div className="dash-cols">
        {(orders || stock) && (
          <Section title="Needs attention" id="dash-attention">
            {orders?.shortOrders.length === 0 && (!stock || stock.lowItems.length === 0) ? (
              <p className="ops-muted">All clear: no short orders and no low stock.</p>
            ) : (
              <ul className="dash-list">
                {orders?.shortOrders.map((o) => (
                  <li key={`o${o.orderId}`}>
                    <StatusChip type="order" value="short" />
                    <span className="dash-list-text">
                      <span>
                        <Link to={`/orders/view?id=${o.orderId}`}>{o.orderNumber}</Link>
                        {o.customerName && <> · {o.customerName}</>}
                      </span>
                      <span className="dash-list-sub">Missing: {o.shortItems.join(', ')}</span>
                    </span>
                  </li>
                ))}
                {stock?.lowItems.map((p) => (
                  <li key={`p${p.productId}`}>
                    <StatusChip type="stock" value={p.stockStatus} />
                    <span className="dash-list-text">
                      {can(session, 'inventory') ? <Link to="/inventory">{p.name}</Link> : p.name}
                      <span className="dash-list-sub">
                        {p.available} available · reorder at {p.reorderLevel}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Section>
        )}

        {runs && (
          <Section
            title="Recent agent runs"
            id="dash-runs"
            aside={
              runs.length > 0 && (
                <Link to="/agent-runs" className="dash-more">
                  All runs
                </Link>
              )
            }
          >
            {runs.length === 0 ? (
              <p className="ops-muted">No runs yet. Ask Sageant something above.</p>
            ) : (
              <ul className="dash-list">
                {runs.map((r) => (
                  <li key={r.runId}>
                    <StatusChip type="run" value={r.status} />
                    <span className="dash-list-text">
                      <Link to={`/agent-runs/view?id=${r.runId}`} className="dash-run-link" title={r.requestText}>
                        {r.requestText}
                      </Link>
                      <span className="dash-list-sub">
                        {timeAgo(r.startedAt)} · {r.stepCount} steps
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Section>
        )}
      </div>
    </>
  )
}

function GettingStarted({ session }) {
  const canManage = can(session, 'organisation')
  return (
    <section className="dash-start" aria-labelledby="dash-start-title">
      <h2 id="dash-start-title">Getting started</h2>
      <ol>
        <li className="dash-step--done">
          <span className="dash-step-mark">
            <Icon name="check" />
          </span>
          <span className="dash-step-text">
            <strong>Create your organisation</strong>
            <span>Done. Your workspace is ready.</span>
          </span>
        </li>
        <li>
          <span className="dash-step-mark">2</span>
          <span className="dash-step-text">
            <strong>Check your organisation details</strong>
            <span>Name, logo, website, timezone and currency.</span>
          </span>
          {canManage && (
            <Link to="/organisation" className="btn btn-outline btn-small dash-step-action">
              Open
            </Link>
          )}
        </li>
        <li className="dash-step--later">
          <span className="dash-step-mark">
            <Icon name="plug" />
          </span>
          <span className="dash-step-text">
            <strong>Connect Shopify, WhatsApp and email</strong>
            <span>Until then the agents work on sample data.</span>
          </span>
          <span className="dash-badge">Coming soon</span>
        </li>
      </ol>
    </section>
  )
}
