import { useEffect, useState } from 'react'
import { Notice } from '@/shared/components/form/FormParts.jsx'
import { ListColumns, ListSearch, ListState, MoreMenu, openRow, takeFlash } from '@/shared/components/ui/UiParts.jsx'
import { Link, navigate } from '@/shared/lib/nav.jsx'
import { useSession } from '@/shared/lib/session.js'
import { can } from '@/shared/lib/access.js'
import { prefetch, useQuery } from '@/shared/lib/cache.js'
import { CATEGORIES_KEY, deleteProduct, listAllProducts, listCategories, productsKey } from './api.js'
import { InvRowsSkeleton, StatusChip, Thumb } from './parts.jsx'
import StatusFilter from './StatusFilter.jsx'
import { categoryPaths, forgetProduct, priceRange, recheckProducts, stockOf, thumbOf } from './store.js'
import { priceRangeText } from './format.js'

const COLS = '3rem minmax(11rem, 1.5fr) minmax(0, 1fr) minmax(10.5rem, 1fr) 6.5rem 6.5rem 2.5rem'
const PAGE = 25

const prefetchStatus = (s) => prefetch(productsKey(s), () => listAllProducts(s))

// Products as a list view: thumbnail (the primary image), name, category, price, stock, status.
export default function ProductsTab() {
  const session = useSession()
  const [status, setStatus] = useState('ACTIVE')
  const [query, setQuery] = useState('')
  const [shownCount, setShownCount] = useState(PAGE)
  const [flash] = useState(() => takeFlash())
  const [rowError, setRowError] = useState({})
  const canDelete = can(session, 'inventory', 'delete')

  // The box updates on every key; the API is asked (GET /products?search=) a moment after typing stops.
  const [term, setTerm] = useState('')
  useEffect(() => {
    const t = setTimeout(() => setTerm(query.trim()), 300)
    return () => clearTimeout(t)
  }, [query])

  const { data: products, error, isLoading, refetch } = useQuery(productsKey(status, term), () => listAllProducts(status, term))
  const cats = useQuery(CATEGORIES_KEY, listCategories)
  const paths = new Map(categoryPaths(cats.data).map((c) => [c.categoryId, c.path]))

  const filtered = products ?? []
  const visible = filtered.slice(0, shownCount)

  async function remove(p) {
    setRowError((e) => ({ ...e, [p.productId]: '' }))
    try {
      await deleteProduct(p.productId)
      forgetProduct(p.productId)
      recheckProducts()
    } catch (err) {
      setRowError((e) => ({ ...e, [p.productId]: err.message }))
    }
  }

  return (
    <div className="inv-tab">
      <div className="ui-list-head">
        <div className="inv-toolbar-start">
          <ListSearch value={query} onChange={(v) => { setQuery(v); setShownCount(PAGE) }} label="Search by product name or SKU" />
        </div>
        <div className="inv-toolbar-end">
          <p className="ui-list-count">{products ? `${filtered.length} ${filtered.length === 1 ? 'product' : 'products'}` : ''}</p>
          <StatusFilter value={status} onChange={(s) => { setStatus(s); setShownCount(PAGE) }} onPrefetch={prefetchStatus} />
        </div>
      </div>

      <Notice kind={flash?.kind}>{flash?.text}</Notice>

      <ListState
        loading={isLoading}
        error={error?.message}
        onRetry={() => refetch().catch(() => {})}
        skeleton={<InvRowsSkeleton cols={COLS} />}
        empty={products && !filtered.length}
        emptyTitle={term ? 'No product matches that' : status === 'ACTIVE' ? 'No products yet' : `No ${status.toLowerCase()} products`}
        emptyText={term ? 'Try another name or SKU.' : status === 'ACTIVE' ? 'Add your first product with “Create product”.' : 'Products you set to this status show up here.'}
      >
        <div className="ui-ltable" style={{ '--ui-cols': COLS }}>
          <ListColumns columns={['Product', 'Category', 'Price', 'Stock', 'Status', '']} />
          <ul className="ui-lrows inv-rows">
            {visible.map((p) => {
              const to = `/inventory/products/edit?id=${p.productId}`
              const stock = stockOf(p.variants)
              const n = p.variants?.length ?? 0
              return (
                <li key={p.productId} className="ui-lrow inv-lrow" onClick={openRow(to)}>
                  <Thumb src={thumbOf(p)} name={p.title} size="md" />
                  <div className="ui-lrow-title">
                    <h3>
                      <Link to={to}>{p.title}</Link>
                    </h3>
                    <span>{n} {n === 1 ? 'variant' : 'variants'}</span>
                  </div>
                  <span className="ui-lrow-text" title={paths.get(p.categoryId)}>{paths.get(p.categoryId) ?? <span className="inv-none">No category</span>}</span>
                  <span className="inv-num">{priceRangeText(priceRange(p.variants), session?.currency)}</span>
                  <span className={`inv-stock${n && stock > 0 ? '' : ' is-out'}`}>{n === 0 ? 'No variants' : stock > 0 ? `${stock} in stock` : 'Out of stock'}</span>
                  <StatusChip status={p.status} />
                  <div className="ui-lrow-actions">
                    <MoreMenu
                      label={`Actions for ${p.title}`}
                      items={[
                        { label: can(session, 'inventory', 'update') ? 'Edit' : 'Open', icon: 'edit', onSelect: () => navigate(to) },
                        canDelete && { label: 'Delete', icon: 'trash', danger: true, confirm: `Delete ${p.title}?`, onSelect: () => remove(p) },
                      ].filter(Boolean)}
                    />
                  </div>
                  {rowError[p.productId] && <Notice kind="error">{rowError[p.productId]}</Notice>}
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
