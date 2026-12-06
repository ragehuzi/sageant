import { useState } from 'react'
import Busy from '@/shared/components/Busy.jsx'
import AppShell from '@/shared/components/app-shell/AppShell.jsx'
import { Field, Notice, PasswordInput } from '@/shared/components/form/FormParts.jsx'
import Icon from '@/shared/components/Icon.jsx'
import Segmented from '@/shared/components/ui/Segmented.jsx'
import { ConfirmButton, FormSkeleton, ListColumns, ListState } from '@/shared/components/ui/UiParts.jsx'
import { formatDate } from '@/shared/components/ui/uiHelpers.js'
import { can } from '@/shared/lib/access.js'
import { invalidate, prefetch, setQueryData, useQuery } from '@/shared/lib/cache.js'
import { useSession } from '@/shared/lib/session.js'
import {
  connect,
  DEFAULT_API_VERSION,
  disconnect,
  getIntegration,
  getOrders,
  getStatus,
  SHOPIFY_KEY,
  SHOPIFY_ORDERS_KEY,
  SHOPIFY_STATUS_KEY,
  STATUS_LABEL,
  updateConnection,
} from './api.js'
import { cleanDomain, isValidDomain, isValidVersion } from './domain.js'
import './Shopify.css'

const STATUS_ICON = { ACTIVE: 'check', DISABLED: 'power', ERROR: 'close' }
const STATUS_OPTIONS = [
  { value: 'ACTIVE', label: 'Active' },
  { value: 'DISABLED', label: 'Disabled' },
]

// Status always has an icon and a word, never colour alone.
function StatusChip({ status }) {
  return (
    <span className={`shop-status shop-status--${String(status).toLowerCase()}`}>
      <Icon name={STATUS_ICON[status] ?? 'check'} />
      {STATUS_LABEL[status] ?? status}
    </span>
  )
}

// Nothing connected yet: what this does, what is needed, and the button that opens the form.
function Intro({ onConnect, canConnect }) {
  return (
    <section className="shop-intro" aria-labelledby="shop-intro-title">
      <span className="shop-tile" aria-hidden="true">
        <Icon name="store" />
      </span>
      <div className="shop-intro-body">
        <h2 id="shop-intro-title">Connect your Shopify store</h2>
        <p>Link your store so Sageant can read its orders. It takes a minute, and you will need three things from your Shopify app:</p>
        <ol className="shop-needs">
          <li>
            <b>Store address</b>
            <span>like my-store.myshopify.com</span>
          </li>
          <li>
            <b>Client ID</b>
            <span>from your app’s API credentials</span>
          </li>
          <li>
            <b>Client secret</b>
            <span>from the same page</span>
          </li>
        </ol>
        {canConnect ? (
          <button type="button" className="btn btn-primary" onClick={onConnect}>
            <Icon name="plug" />
            Connect Shopify store
          </button>
        ) : (
          <Notice kind="info">Your role can’t connect a store.</Notice>
        )}
      </div>
      <span className="shop-status shop-status--none">
        <Icon name="close" />
        Not connected
      </span>
    </section>
  )
}

// Connect (no integration yet) or edit one. The secret is never shown: when editing, leave it blank to keep it.
function ConnectionForm({ integration, onCancel, onDone }) {
  const editing = !!integration
  const [domain, setDomain] = useState(integration?.shopDomain ?? '')
  const [version, setVersion] = useState(integration?.apiVersion ?? DEFAULT_API_VERSION)
  const [clientId, setClientId] = useState(integration?.clientId ?? '')
  const [secret, setSecret] = useState('')
  const [status, setStatus] = useState(integration?.status ?? 'ACTIVE')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  function problem(cleanedDomain) {
    if (!cleanedDomain) return 'Enter your store address.'
    if (!isValidDomain(cleanedDomain)) return 'The store address must look like my-store.myshopify.com.'
    if (editing && !isValidVersion(version.trim())) return 'The API version is a year and month, like 2026-10.'
    if (!clientId.trim()) return 'Enter the client ID.'
    if (!editing && !secret.trim()) return 'Enter the client secret.'
    return ''
  }

  async function onSubmit(e) {
    e.preventDefault()
    const shopDomain = cleanDomain(domain)
    setDomain(shopDomain)
    const p = problem(shopDomain)
    if (p) return setError(p)
    setSaving(true)
    setError('')
    try {
      if (!editing) {
        // the API checks the keys with Shopify and saves them only if they work
        const saved = await connect({ shopDomain, clientId: clientId.trim(), clientSecret: secret.trim() })
        setQueryData(SHOPIFY_STATUS_KEY, saved)
        invalidate(SHOPIFY_KEY)
        onDone('Your Shopify store is connected.')
      } else {
        const body = {}
        if (shopDomain !== integration.shopDomain) body.shopDomain = shopDomain
        if (version.trim() !== integration.apiVersion) body.apiVersion = version.trim()
        if (clientId.trim() !== integration.clientId) body.clientId = clientId.trim()
        if (secret.trim()) body.clientSecret = secret.trim()
        if (status !== integration.status) body.status = status
        if (Object.keys(body).length) {
          const saved = await updateConnection(body)
          setQueryData(SHOPIFY_KEY, { ...integration, ...saved, clientId: body.clientId ?? integration.clientId })
          setQueryData(SHOPIFY_STATUS_KEY, { connected: true, shopDomain: saved.shopDomain, status: saved.status })
          invalidate(SHOPIFY_KEY)
          onDone('Connection saved.')
        } else onDone('')
      }
    } catch (err) {
      setError(err.message)
      setSaving(false)
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="shop-form">
      <fieldset className="shop-fieldset" disabled={saving}>
        <div className="ui-record-head shop-record">
          <span className="shop-tile" aria-hidden="true">
            <Icon name="store" />
          </span>
          <div className="shop-record-side">
            <h2 className="ui-record-name">{editing ? integration.shopDomain : 'Connect your Shopify store'}</h2>
            <p className="ui-record-sub">
              {editing ? 'Change the connection details. Leave the secret blank to keep the saved one.' : 'Enter the details of your store and its Shopify app.'}
            </p>
          </div>
        </div>

        <h3 className="ui-fsec">Store</h3>
        <div className="shop-grid">
          <Field label="Store address" hint="The address that ends in .myshopify.com.">
            {(id) => (
              <input
                id={id}
                type="text"
                inputMode="url"
                value={domain}
                onChange={(e) => setDomain(e.target.value)}
                onBlur={() => setDomain(cleanDomain(domain))}
                maxLength={255}
                placeholder="my-store.myshopify.com"
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                autoFocus={!editing}
                required
              />
            )}
          </Field>
          {editing && (
            <Field label="API version" hint="Leave it as is unless Shopify tells you to change it.">
              {(id) => <input id={id} type="text" value={version} onChange={(e) => setVersion(e.target.value)} maxLength={10} placeholder={DEFAULT_API_VERSION} autoComplete="off" spellCheck={false} required />}
            </Field>
          )}
        </div>

        <h3 className="ui-fsec">App credentials</h3>
        <div className="shop-grid">
          <Field label="Client ID">
            {(id) => <input id={id} type="text" value={clientId} onChange={(e) => setClientId(e.target.value)} maxLength={255} autoComplete="off" autoCapitalize="none" spellCheck={false} required />}
          </Field>
          <Field
            label="Client secret"
            optional={editing}
            hint={editing ? 'A secret is saved. Type a new one only to replace it.' : 'Sageant keeps it to read your orders. It is not shown again.'}
          >
            {(id) => (
              <PasswordInput
                id={id}
                value={secret}
                onChange={(e) => setSecret(e.target.value)}
                autoComplete="new-password"
                autoCapitalize="none"
                spellCheck={false}
                placeholder={editing ? 'Leave blank to keep the saved secret' : ''}
              />
            )}
          </Field>
        </div>

        {editing && (
          <>
            <h3 className="ui-fsec">Order sync</h3>
            {integration.status === 'ERROR' && (
              <Notice kind="error">This connection is marked Error. Check the details above and save, then set it to Active to try again.</Notice>
            )}
            <div className="field">
              <span className="field-label">Status</span>
              <Segmented label="Status" value={status} options={STATUS_OPTIONS} onChange={setStatus} />
              <p className="field-hint">Disabled pauses reading orders from this store. Nothing is deleted.</p>
            </div>
          </>
        )}
      </fieldset>

      <Notice kind="error">{error}</Notice>
      <div className="ui-row-actions shop-actions">
        <button type="button" className="btn btn-quiet" onClick={onCancel} disabled={saving}>
          Cancel
        </button>
        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving ? <Busy>{editing ? 'Saving' : 'Connecting'}</Busy> : editing ? 'Save changes' : 'Connect store'}
        </button>
      </div>
    </form>
  )
}

// "PARTIALLY_REFUNDED" -> "Partially refunded"
const statusWord = (v) => (v ? v.charAt(0) + v.slice(1).toLowerCase().replaceAll('_', ' ') : '—')

// "PKR 4,500.00" in the person's locale; a plain number if the currency code is unknown.
function moneyText(value, currency) {
  if (value == null) return '—'
  try {
    return new Intl.NumberFormat(undefined, { style: 'currency', currency: currency || 'USD' }).format(value)
  } catch {
    return `${currency ?? ''} ${value}`.trim()
  }
}

// "2 × Blue shirt (SKU-1), 1 × Cap"
const itemsText = (items) => (items ?? []).map((i) => `${i.quantity} × ${i.title ?? 'Item'}${i.sku ? ` (${i.sku})` : ''}`).join(', ')

const ORDER_COLS = '2rem minmax(7rem, 0.9fr) minmax(7rem, 1fr) minmax(0, 1.5fr) 7.5rem 8.5rem'

// The store's latest orders, read live from Shopify through the API (nothing is saved yet).
function Orders({ status }) {
  // a failed read can change the saved status (ERROR), and a good read clears it, so re-check it then
  const load = () =>
    getOrders().then(
      (rows) => {
        if (status !== 'ACTIVE') invalidate(SHOPIFY_STATUS_KEY)
        return rows
      },
      (err) => {
        invalidate(SHOPIFY_STATUS_KEY)
        throw err
      },
    )
  const { data: orders, error, isLoading, isFetching, refetch } = useQuery(SHOPIFY_ORDERS_KEY, load)
  const [refreshError, setRefreshError] = useState('')

  async function refresh() {
    setRefreshError('')
    try {
      await refetch()
    } catch (err) {
      setRefreshError(err.message) // the old list stays on screen
    }
  }

  const noNames = orders?.length > 0 && orders.every((o) => !o.customerName)

  return (
    <section className="shop-orders" aria-labelledby="shop-orders-title">
      <div className="ui-list-head shop-orders-head">
        <h3 id="shop-orders-title" className="shop-orders-title">
          Latest orders
        </h3>
        <div className="shop-orders-tools">
          <p className="ui-list-count">{orders ? `${orders.length} ${orders.length === 1 ? 'order' : 'orders'}` : ''}</p>
          <button type="button" className="btn btn-outline btn-small" onClick={refresh} disabled={isFetching}>
            {isFetching ? <Busy>Refreshing</Busy> : 'Refresh'}
          </button>
        </div>
      </div>

      {orders !== undefined && <Notice kind="error">{refreshError}</Notice>}

      <ListState
        loading={isLoading}
        error={error?.message}
        onRetry={() => refetch().catch(() => {})}
        empty={orders && !orders.length}
        emptyTitle="No orders yet"
        emptyText="Orders placed in your Shopify store show up here."
      >
        <div className="ui-ltable" style={{ '--ui-cols': ORDER_COLS }}>
          <ListColumns columns={['Order', 'Customer', 'Items', 'Total', 'Status']} />
          <ul className="ui-lrows shop-orows">
            {(orders ?? []).map((o) => {
              const items = itemsText(o.items)
              return (
                <li key={o.id ?? o.orderNumber} className="ui-lrow is-static">
                  <span className="shop-otile" aria-hidden="true">
                    <Icon name="orders" />
                  </span>
                  <div className="ui-lrow-title">
                    <h3>{o.orderNumber}</h3>
                    <span>{formatDate(o.createdAt)}</span>
                  </div>
                  <span className="ui-lrow-text shop-clip" title={o.customerName ?? ''}>
                    {o.customerName ?? <span className="ui-muted">No name</span>}
                  </span>
                  <span className="ui-lrow-text shop-clip" title={items}>
                    {items || <span className="ui-muted">No items</span>}
                  </span>
                  <span className="ui-lrow-text shop-num">{moneyText(o.total, o.currency)}</span>
                  <span className="shop-ostat">
                    <span>
                      <span className="sr-only">Payment: </span>
                      {statusWord(o.paymentStatus)}
                    </span>
                    <span>
                      <span className="sr-only">Fulfilment: </span>
                      {statusWord(o.fulfillmentStatus)}
                    </span>
                  </span>
                </li>
              )
            })}
          </ul>
        </div>
        {noNames && <p className="ui-muted shop-note">Customer names stay hidden until your Shopify app is allowed to read customer data.</p>}
      </ListState>
    </section>
  )
}

// A connected store: address, status, Disconnect, then its latest orders. The client secret is never shown.
function Overview({ shop, canDisconnect, onDone }) {
  const [error, setError] = useState('')

  async function onDisconnect() {
    setError('')
    try {
      await disconnect()
    } catch (err) {
      // 404 = already gone, which is what we wanted
      if (err.status !== 404) return setError(err.message)
    }
    setQueryData(SHOPIFY_STATUS_KEY, { connected: false, shopDomain: null, status: null })
    setQueryData(SHOPIFY_KEY, null)
    setQueryData(SHOPIFY_ORDERS_KEY, undefined)
    onDone('Your Shopify store is disconnected.')
  }

  return (
    <div className="shop-overview">
      <div className="ui-record-head shop-record">
        <span className="shop-tile" aria-hidden="true">
          <Icon name="store" />
        </span>
        <div className="shop-record-side">
          <h2 className="ui-record-name">
            <a href={`https://${shop.shopDomain}/admin`} target="_blank" rel="noopener noreferrer" title="Open this store’s Shopify admin in a new tab">
              {shop.shopDomain}
            </a>
          </h2>
          <p className="ui-record-sub">
            <StatusChip status={shop.status} />
            {canDisconnect && <ConfirmButton label="Disconnect" question="Disconnect this store?" yes="Disconnect" onConfirm={onDisconnect} />}
          </p>
        </div>
      </div>

      <Notice kind="error">{error}</Notice>
      {shop.status === 'ERROR' && <Notice kind="error">Shopify did not accept the saved details. Open “Edit connection” to check them, or disconnect and connect again.</Notice>}
      {shop.status === 'DISABLED' ? (
        <Notice kind="info">Order sync is disabled. Open “Edit connection” and set the status to Active to see orders.</Notice>
      ) : (
        <Orders status={shop.status} />
      )}
    </div>
  )
}

// Edit form: loads the full record (client id, API version) only when it is opened.
function EditConnection({ onCancel, onDone }) {
  const { data: integration, error, isLoading, refetch } = useQuery(SHOPIFY_KEY, getIntegration)

  if (isLoading) {
    return (
      <div aria-busy="true">
        <span className="sr-only">Loading…</span>
        <FormSkeleton fields={4} />
      </div>
    )
  }
  if (error || !integration) {
    return (
      <div className="ui-state ui-state--error" role="alert">
        <p>{error?.message ?? 'This store is no longer connected.'}</p>
        <button type="button" className="btn btn-outline btn-small" onClick={() => (error ? refetch().catch(() => {}) : onCancel())}>
          {error ? 'Try again' : 'Back'}
        </button>
      </div>
    )
  }
  return <ConnectionForm integration={integration} onCancel={onCancel} onDone={onDone} />
}

export default function ShopifyPage() {
  const session = useSession()
  const canConnect = can(session, 'shopify', 'create')
  const canEdit = can(session, 'shopify', 'update')
  // Remembered between visits and refreshed quietly (shared/lib/cache.js).
  const { data: shop, error, isLoading, refetch } = useQuery(SHOPIFY_STATUS_KEY, getStatus)
  const connected = !!shop?.connected
  const [mode, setMode] = useState('view') // 'view' | 'form': opens the connect or edit form
  const [notice, setNotice] = useState('')

  const done = (text) => {
    setMode('view')
    setNotice(text)
  }

  let body
  if (isLoading) {
    body = (
      <div aria-busy="true">
        <span className="sr-only">Loading…</span>
        <FormSkeleton fields={3} />
      </div>
    )
  } else if (error) {
    body = (
      <div className="ui-state ui-state--error" role="alert">
        <p>{error.message}</p>
        <button type="button" className="btn btn-outline btn-small" onClick={() => refetch().catch(() => {})}>
          Try again
        </button>
      </div>
    )
  } else if (mode === 'form') {
    body = connected ? <EditConnection onCancel={() => done('')} onDone={done} /> : <ConnectionForm integration={null} onCancel={() => done('')} onDone={done} />
  } else if (connected) {
    body = <Overview shop={shop} canDisconnect={canEdit} onDone={done} />
  } else {
    body = <Intro canConnect={canConnect} onConnect={() => { setNotice(''); setMode('form') }} />
  }

  const showEdit = connected && mode === 'view' && !isLoading && !error && canEdit
  const prefetchEdit = () => prefetch(SHOPIFY_KEY, getIntegration)

  return (
    <AppShell
      title="Shopify"
      description="Connect your Shopify store to bring its orders into Sageant."
      crumb="Shopify"
      permission="shopify"
      actions={
        showEdit ? (
          <button type="button" className="btn btn-outline" onMouseEnter={prefetchEdit} onFocus={prefetchEdit} onClick={() => { setNotice(''); setMode('form') }}>
            <Icon name="edit" />
            Edit connection
          </button>
        ) : undefined
      }
    >
      <div className="shop-page">
        <Notice kind="success">{notice}</Notice>
        {body}
      </div>
    </AppShell>
  )
}
