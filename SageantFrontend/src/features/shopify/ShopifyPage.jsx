import { useState } from 'react'
import Busy from '@/shared/components/Busy.jsx'
import AppShell from '@/shared/components/app-shell/AppShell.jsx'
import { Field, Notice, PasswordInput } from '@/shared/components/form/FormParts.jsx'
import Icon from '@/shared/components/Icon.jsx'
import Segmented from '@/shared/components/ui/Segmented.jsx'
import { FormSkeleton } from '@/shared/components/ui/UiParts.jsx'
import { can } from '@/shared/lib/access.js'
import { invalidate, setQueryData, useQuery } from '@/shared/lib/cache.js'
import { useSession } from '@/shared/lib/session.js'
import { connectStore, DEFAULT_API_VERSION, getIntegration, SHOPIFY_KEY, STATUS_LABEL, updateConnection } from './api.js'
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
    if (!isValidVersion(version.trim())) return 'The API version is a year and month, like 2026-10.'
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
        const saved = await connectStore({
          shopDomain,
          clientId: clientId.trim(),
          clientSecret: secret.trim(),
          apiVersion: version.trim(),
          status,
        })
        // POST does not send the client id back, so keep the one just typed
        setQueryData(SHOPIFY_KEY, { ...saved, clientId: clientId.trim() })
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
          <Field label="API version" hint="Leave it as is unless Shopify tells you to change it.">
            {(id) => <input id={id} type="text" value={version} onChange={(e) => setVersion(e.target.value)} maxLength={10} placeholder={DEFAULT_API_VERSION} autoComplete="off" spellCheck={false} required />}
          </Field>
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

// A connected store, read-only. The client secret is never shown.
function Overview({ integration }) {
  return (
    <div className="shop-overview">
      <div className="ui-record-head shop-record">
        <span className="shop-tile" aria-hidden="true">
          <Icon name="store" />
        </span>
        <div className="shop-record-side">
          <h2 className="ui-record-name">{integration.shopDomain}</h2>
          <p className="ui-record-sub">
            <StatusChip status={integration.status} />
            <span>API version {integration.apiVersion}</span>
          </p>
        </div>
      </div>

      {integration.status === 'ERROR' && <Notice kind="error">This connection is marked Error. Open “Edit connection” to check the details and try again.</Notice>}
      {integration.status === 'DISABLED' && <Notice kind="info">Order sync is disabled. Open “Edit connection” and set the status to Active to resume.</Notice>}

      <h3 className="ui-fsec">Connection</h3>
      <dl className="shop-dl">
        <div>
          <dt>Store address</dt>
          <dd>
            <a href={`https://${integration.shopDomain}/admin`} target="_blank" rel="noopener noreferrer" title="Open this store’s Shopify admin in a new tab">
              {integration.shopDomain}
            </a>
          </dd>
        </div>
        <div>
          <dt>API version</dt>
          <dd>{integration.apiVersion}</dd>
        </div>
        <div>
          <dt>Status</dt>
          <dd>
            <StatusChip status={integration.status} />
          </dd>
        </div>
      </dl>

      <h3 className="ui-fsec">App credentials</h3>
      <dl className="shop-dl">
        <div>
          <dt>Client ID</dt>
          <dd className="shop-mono" title={integration.clientId}>
            {integration.clientId}
          </dd>
        </div>
        <div>
          <dt>Client secret</dt>
          <dd>
            <span className="shop-secret">
              <Icon name="lock" />
              Saved and hidden
            </span>
          </dd>
        </div>
      </dl>
    </div>
  )
}

export default function ShopifyPage() {
  const session = useSession()
  const canConnect = can(session, 'shopify', 'create')
  const canEdit = can(session, 'shopify', 'update')
  // Remembered between visits and refreshed quietly (shared/lib/cache.js). null = nothing connected yet.
  const { data: integration, error, isLoading, refetch } = useQuery(SHOPIFY_KEY, getIntegration)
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
    body = <ConnectionForm key={integration ? 'edit' : 'connect'} integration={integration} onCancel={() => done('')} onDone={done} />
  } else if (integration) {
    body = <Overview integration={integration} />
  } else {
    body = <Intro canConnect={canConnect} onConnect={() => { setNotice(''); setMode('form') }} />
  }

  const showEdit = integration && mode === 'view' && !isLoading && !error && canEdit

  return (
    <AppShell
      title="Shopify"
      description="Connect your Shopify store to bring its orders into Sageant."
      crumb="Shopify"
      permission="shopify"
      actions={
        showEdit ? (
          <button type="button" className="btn btn-outline" onClick={() => { setNotice(''); setMode('form') }}>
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
