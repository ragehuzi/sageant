import { useDeferredValue, useMemo, useState } from 'react'
import { Notice } from '@/shared/components/form/FormParts.jsx'
import { ListColumns, ListSearch, ListState, matches, MoreMenu, openRow, takeFlash } from '@/shared/components/ui/UiParts.jsx'
import { Link, navigate } from '@/shared/lib/nav.jsx'
import { useSession } from '@/shared/lib/session.js'
import { can } from '@/shared/lib/access.js'
import { prefetch, useQuery } from '@/shared/lib/cache.js'
import { deleteVariant, listAllProducts, productsKey } from './api.js'
import { InvRowsSkeleton, Thumb } from './parts.jsx'
import StatusFilter from './StatusFilter.jsx'
import { changeProduct, primaryImage, recheckProducts } from './store.js'
import { priceText } from './format.js'

const PAGE = 30

const prefetchStatus = (s) => prefetch(productsKey(s), () => listAllProducts(s))

// Every variant of every product as one list: picture, name and SKU, product, attributes, price, stock.
export default function VariantsTab() {
  const session = useSession()
  const [status, setStatus] = useState('ACTIVE')
  const [query, setQuery] = useState('')
  const [shownCount, setShownCount] = useState(PAGE)
  const [flash] = useState(() => takeFlash())
  const [rowError, setRowError] = useState({})
  const canDelete = can(session, 'inventory', 'delete')

  const { data: products, error, isLoading, refetch } = useQuery(productsKey(status), () => listAllProducts(status))

  const rows = useMemo(
    () => (products ?? []).flatMap((p) => (p.variants ?? []).map((v) => ({ ...v, product: p }))),
    [products],
  )
  const withAttributes = rows.some((r) => r.attributes && Object.keys(r.attributes).length)
  const COLS = withAttributes
    ? '3rem minmax(10rem, 1.3fr) minmax(0, 1fr) minmax(0, 1.4fr) 6.5rem 6rem 2.5rem'
    : '3rem minmax(10rem, 1.4fr) minmax(0, 1.2fr) 6.5rem 6rem 2.5rem'

  const search = useDeferredValue(query)
  const filtered = rows.filter((r) =>
    matches(search, r.title, r.sku, r.product.title, ...Object.entries(r.attributes ?? {}).flat().map(String)),
  )
  const visible = filtered.slice(0, shownCount)

  async function remove(r) {
    setRowError((e) => ({ ...e, [r.variantId]: '' }))
    try {
      await deleteVariant(r.variantId)
      changeProduct(r.product.productId, (p) => ({ ...p, variants: p.variants.filter((v) => v.variantId !== r.variantId) }))
      recheckProducts()
    } catch (err) {
      setRowError((e) => ({ ...e, [r.variantId]: err.message }))
    }
  }

  return (
    <div className="inv-tab">
      <div className="ui-list-head">
        <div className="inv-toolbar-start">
          <ListSearch value={query} onChange={(v) => { setQuery(v); setShownCount(PAGE) }} label="Search variants, SKUs or products" />
        </div>
        <div className="inv-toolbar-end">
          <p className="ui-list-count">{products ? `${filtered.length} ${filtered.length === 1 ? 'variant' : 'variants'}` : ''}</p>
          <StatusFilter value={status} onChange={(s) => { setStatus(s); setShownCount(PAGE) }} onPrefetch={prefetchStatus} />
        </div>
      </div>

      <Notice kind={flash?.kind}>{flash?.text}</Notice>

      <ListState
        loading={isLoading}
        error={error?.message}
        onRetry={() => refetch().catch(() => {})}
        skeleton={<InvRowsSkeleton cols="3rem minmax(10rem, 1.4fr) minmax(0, 1.2fr) 6.5rem 6rem 2.5rem" />}
        empty={products && !filtered.length}
        emptyTitle={query ? 'No variant matches that' : 'No variants yet'}
        emptyText={query ? 'Try another name, SKU or product.' : 'Add a variant with “Create variant”, or from inside a product.'}
      >
        <div className="ui-ltable" style={{ '--ui-cols': COLS }}>
          <ListColumns columns={['Variant', 'Product', ...(withAttributes ? ['Attributes'] : []), 'Price', 'Stock', '']} />
          <ul className="ui-lrows inv-rows">
            {visible.map((r) => {
              const to = `/inventory/variants/edit?product=${r.product.productId}&id=${r.variantId}`
              const stock = r.stock?.available ?? 0
              const attrs = Object.entries(r.attributes ?? {})
              return (
                <li key={r.variantId} className="ui-lrow inv-lrow" onClick={openRow(to)}>
                  <Thumb src={primaryImage(r.images)?.imageUrl ?? primaryImage(r.product.images)?.imageUrl ?? null} name={r.title || r.sku} size="md" />
                  <div className="ui-lrow-title">
                    <h3>
                      <Link to={to}>{r.title || r.sku}</Link>
                    </h3>
                    <span>{r.title ? r.sku : ''}</span>
                  </div>
                  <span className="ui-lrow-text">
                    <Link className="inv-plain" to={`/inventory/products/edit?id=${r.product.productId}`}>{r.product.title}</Link>
                  </span>
                  {withAttributes && (
                    <div className="ui-lrow-body">
                      {attrs.length ? (
                        <ul className="inv-chips">
                          {attrs.map(([k, val]) => (
                            <li key={k} title={`${k}: ${val}`}>
                              <b>{k}</b> {String(val)}
                            </li>
                          ))}
                        </ul>
                      ) : null}
                    </div>
                  )}
                  <span className="inv-num">{priceText(r.price, session?.currency)}</span>
                  <span className={`inv-stock${stock > 0 ? '' : ' is-out'}`}>{stock > 0 ? `${stock} left` : 'Out of stock'}</span>
                  <div className="ui-lrow-actions">
                    <MoreMenu
                      label={`Actions for ${r.title || r.sku}`}
                      items={[
                        { label: can(session, 'inventory', 'update') ? 'Edit' : 'Open', icon: 'edit', onSelect: () => navigate(to) },
                        canDelete && { label: 'Delete', icon: 'trash', danger: true, confirm: `Delete ${r.title || r.sku}?`, onSelect: () => remove(r) },
                      ].filter(Boolean)}
                    />
                  </div>
                  {rowError[r.variantId] && <Notice kind="error">{rowError[r.variantId]}</Notice>}
                </li>
              )
            })}
          </ul>
        </div>
        {filtered.length > visible.length && (
          <div className="inv-more">
            <button type="button" className="btn btn-outline btn-small" onClick={() => setShownCount((n) => n + PAGE)}>
              Show {Math.min(PAGE, filtered.length - visible.length)} more
            </button>
            <span className="ui-muted">Showing {visible.length} of {filtered.length}</span>
          </div>
        )}
      </ListState>
    </div>
  )
}
