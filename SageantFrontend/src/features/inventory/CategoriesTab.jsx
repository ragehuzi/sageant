import { useMemo, useState } from 'react'
import { Notice } from '@/shared/components/form/FormParts.jsx'
import Icon from '@/shared/components/Icon.jsx'
import { ListColumns, ListState, MoreMenu, Sk } from '@/shared/components/ui/UiParts.jsx'
import { takeFlash } from '@/shared/components/ui/uiHelpers.js'
import { Link, navigate } from '@/shared/lib/nav.jsx'
import { useSession } from '@/shared/lib/session.js'
import { can } from '@/shared/lib/access.js'
import { invalidate, setQueryData, useQuery } from '@/shared/lib/cache.js'
import { CATEGORIES_KEY, deleteCategory, listAllProducts, listCategories, productsKey } from './api.js'
import { descendantsOf, productTotals } from './categoryTree.js'
import { StatusChip, StockLabel, Thumb } from './parts.jsx'
import { stockOf, thumbOf } from './store.js'

const COLS = '1.5rem minmax(12rem, 1fr) 8.5rem 2.5rem'
const OPEN_KEY = 'inv.categories.open'

// Which categories are open, kept for the tab session so coming back shows the same tree.
function readOpen() {
  try {
    return new Set(JSON.parse(sessionStorage.getItem(OPEN_KEY) ?? '[]'))
  } catch {
    return new Set()
  }
}
function saveOpen(set) {
  try {
    sessionStorage.setItem(OPEN_KEY, JSON.stringify([...set]))
  } catch {
    /* private mode: just not remembered */
  }
}

const byName = (a, b) => a.categoryName.localeCompare(b.categoryName)
const byTitle = (a, b) => a.title.localeCompare(b.title)

// Categories as a folder tree: only top-level categories show at first. Opening one shows its
// sub-categories, then the products filed directly in it. /inventory/categories/new and /edit?id=
// open the full form (CategoryEditor).
export default function CategoriesTab() {
  const session = useSession()
  const { data: categories, error, isLoading, refetch } = useQuery(CATEGORIES_KEY, listCategories)
  const [flash] = useState(() => takeFlash())
  const [rowError, setRowError] = useState('')
  const [open, setOpen] = useState(readOpen)
  const canUpdate = can(session, 'inventory', 'update')
  const canDelete = can(session, 'inventory', 'delete')

  const totals = useMemo(() => productTotals(categories ?? []), [categories])
  const kids = useMemo(() => {
    const map = new Map()
    for (const c of categories ?? []) {
      const key = c.parentCategoryId ?? null
      map.set(key, [...(map.get(key) ?? []), c])
    }
    for (const list of map.values()) list.sort(byName)
    return map
  }, [categories])

  // Products are only asked for once a category with products of its own is opened. They share
  // the Products tab's remembered lists, so either tab fills the other. All statuses are read
  // because a category's count includes drafts and archived products.
  const wantProducts = (categories ?? []).some((c) => open.has(c.categoryId) && (c.productCount ?? 0) > 0)
  const active = useQuery(wantProducts ? productsKey('ACTIVE') : null, () => listAllProducts('ACTIVE'))
  const draft = useQuery(wantProducts ? productsKey('DRAFT') : null, () => listAllProducts('DRAFT'))
  const archived = useQuery(wantProducts ? productsKey('ARCHIVED') : null, () => listAllProducts('ARCHIVED'))
  const productsReady = active.data && draft.data && archived.data
  const productError = active.error || draft.error || archived.error
  const productsIn = useMemo(() => {
    const map = new Map()
    for (const p of [...(active.data ?? []), ...(draft.data ?? []), ...(archived.data ?? [])]) {
      if (p.categoryId == null) continue
      map.set(p.categoryId, [...(map.get(p.categoryId) ?? []), p])
    }
    for (const list of map.values()) list.sort(byTitle)
    return map
  }, [active.data, draft.data, archived.data])

  function toggle(id) {
    setOpen((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      saveOpen(next)
      return next
    })
  }

  function setAll(isOpen) {
    const next = isOpen ? new Set((categories ?? []).filter(hasContents).map((c) => c.categoryId)) : new Set()
    saveOpen(next)
    setOpen(next)
  }

  const hasContents = (c) => (kids.get(c.categoryId)?.length ?? 0) > 0 || (c.productCount ?? 0) > 0

  async function remove(c) {
    setRowError('')
    try {
      await deleteCategory(c.categoryId)
      setQueryData(CATEGORIES_KEY, (list) => {
        const gone = descendantsOf(list ?? [], c.categoryId)
        return (list ?? []).filter((x) => !gone.has(x.categoryId))
      })
      invalidate(CATEGORIES_KEY)
    } catch (err) {
      setRowError(err.message)
    }
  }

  // The visible rows, depth-first: a category, then (when open) its sub-categories and its products.
  const rows = []
  const walk = (parent, depth) => {
    for (const c of kids.get(parent) ?? []) {
      const isOpen = open.has(c.categoryId) && hasContents(c)
      rows.push({ kind: 'cat', c, depth, isOpen })
      if (!isOpen || depth > 12) continue
      walk(c.categoryId, depth + 1)
      const own = c.productCount ?? 0
      if (!own) continue
      if (productsReady) {
        for (const p of productsIn.get(c.categoryId) ?? []) rows.push({ kind: 'product', p, depth: depth + 1 })
      } else if (productError) {
        rows.push({ kind: 'error', id: c.categoryId, depth: depth + 1 })
      } else {
        for (let i = 0; i < Math.min(own, 3); i += 1) rows.push({ kind: 'loading', id: `${c.categoryId}-${i}`, depth: depth + 1 })
      }
    }
  }
  walk(null, 0)

  const anyOpen = (categories ?? []).some((c) => open.has(c.categoryId))

  return (
    <div className="inv-tab">
      <div className="ui-list-head">
        <p className="ui-list-count">{categories ? `${categories.length} ${categories.length === 1 ? 'category' : 'categories'}` : ''}</p>
        {categories?.some(hasContents) && (
          <button type="button" className="btn btn-quiet btn-small inv-tree-all" onClick={() => setAll(!anyOpen)}>
            <Icon name="chevron" className={anyOpen ? 'is-up' : undefined} />
            {anyOpen ? 'Collapse all' : 'Expand all'}
          </button>
        )}
      </div>

      <Notice kind={flash?.kind}>{flash?.text}</Notice>
      <Notice kind="error">{rowError}</Notice>

      <ListState
        loading={isLoading}
        error={error?.message}
        onRetry={() => refetch().catch(() => {})}
        skeleton={
          <div className="ui-ltable" aria-hidden="true" style={{ '--ui-cols': COLS }}>
            <ul className="ui-lrows">
              {[60, 40, 52, 36].map((w, i) => (
                <li key={i} className="ui-lrow is-static inv-trow">
                  <div className="inv-tree-cell">
                    <Sk w="1.5rem" h="1.5rem" r="0.375rem" />
                    <Sk w={`${w}%`} h="0.9375rem" />
                  </div>
                  <Sk w="4.5rem" />
                  <span />
                </li>
              ))}
            </ul>
          </div>
        }
        empty={categories && !categories.length}
        emptyTitle="No categories yet"
        emptyText="Add one with “Create category”, then pick it when you create a product."
      >
        <div className="ui-ltable" style={{ '--ui-cols': COLS }}>
          <ListColumns columns={['Category', 'Products', '']} />
          <ul className="ui-lrows inv-rows inv-tree">
            {rows.map((r) => {
              if (r.kind === 'cat') {
                const { c, depth, isOpen } = r
                const expandable = hasContents(c)
                const total = totals.get(c.categoryId)?.total ?? 0
                const own = totals.get(c.categoryId)?.own ?? 0
                return (
                  <li
                    key={c.categoryId}
                    className={`ui-lrow inv-trow inv-trow--cat${expandable ? '' : ' is-static'}${isOpen ? ' is-open' : ''}`}
                    style={{ '--depth': depth }}
                    onClick={(e) => {
                      if (!expandable || e.target.closest('a, button')) return
                      toggle(c.categoryId)
                    }}
                  >
                    {expandable ? (
                      <button
                        type="button"
                        className="inv-tree-cell inv-tree-toggle"
                        aria-label={`${isOpen ? 'Hide' : 'Show'} what is in ${c.categoryName}`}
                        aria-expanded={isOpen}
                        onClick={() => toggle(c.categoryId)}
                      >
                        <span className="inv-tree-chev" aria-hidden="true">
                          <Icon name="chevron" />
                        </span>
                        <span className="inv-cat-icon" aria-hidden="true">
                          <Icon name="folder" />
                        </span>
                        <span className="inv-tree-name" title={c.categoryName}>{c.categoryName}</span>
                      </button>
                    ) : (
                      <div className="inv-tree-cell">
                        <span className="inv-tree-chev" aria-hidden="true" />
                        <span className="inv-cat-icon" aria-hidden="true">
                          <Icon name="folder" />
                        </span>
                        <span className="inv-tree-name" title={c.categoryName}>{c.categoryName}</span>
                      </div>
                    )}
                    <span className="inv-num" title={total !== own ? `${own} directly in ${c.categoryName}, the rest in its sub-categories` : undefined}>
                      {total} {total === 1 ? 'product' : 'products'}
                    </span>
                    <div className="ui-lrow-actions">
                      <MoreMenu
                        label={`Actions for ${c.categoryName}`}
                        items={[
                          canUpdate && { label: 'Edit', icon: 'edit', onSelect: () => navigate(`/inventory/categories/edit?id=${c.categoryId}`) },
                          canDelete && { label: 'Delete', icon: 'trash', danger: true, confirm: `Delete ${c.categoryName} and its sub-categories?`, onSelect: () => remove(c) },
                        ].filter(Boolean)}
                      />
                    </div>
                  </li>
                )
              }

              if (r.kind === 'product') {
                const { p, depth } = r
                const to = `/inventory/products/edit?id=${p.productId}`
                const n = p.variants?.length ?? 0
                return (
                  <li
                    key={`p-${p.productId}`}
                    className="ui-lrow inv-trow inv-trow--product"
                    style={{ '--depth': depth }}
                    onClick={(e) => {
                      if (e.target.closest('a, button')) return
                      if (window.getSelection()?.toString()) return
                      navigate(to)
                    }}
                  >
                    <div className="inv-tree-cell">
                      <span className="inv-tree-chev" aria-hidden="true" />
                      <Thumb src={thumbOf(p)} size="sm" />
                      <Link to={to} className="inv-tree-name inv-tree-link" title={p.title}>{p.title}</Link>
                      {p.status !== 'ACTIVE' && <StatusChip status={p.status} />}
                    </div>
                    <StockLabel count={stockOf(p.variants)} variants={n} />
                    <div className="ui-lrow-actions">
                      <MoreMenu
                        label={`Actions for ${p.title}`}
                        items={[{ label: canUpdate ? 'Edit' : 'Open', icon: 'edit', onSelect: () => navigate(to) }]}
                      />
                    </div>
                  </li>
                )
              }

              if (r.kind === 'error') {
                return (
                  <li key={`e-${r.id}`} className="ui-lrow is-static inv-trow inv-trow--note" style={{ '--depth': r.depth }}>
                    <div className="inv-tree-cell">
                      <span className="inv-tree-chev" aria-hidden="true" />
                      <span className="inv-tree-note">Couldn’t load the products.</span>
                      <button type="button" className="btn btn-quiet btn-small" onClick={() => [active, draft, archived].forEach((q) => q.refetch().catch(() => {}))}>
                        Try again
                      </button>
                    </div>
                  </li>
                )
              }

              return (
                <li key={`l-${r.id}`} className="ui-lrow is-static inv-trow inv-trow--product" style={{ '--depth': r.depth }} aria-hidden="true">
                  <div className="inv-tree-cell">
                    <span className="inv-tree-chev" />
                    <Sk w="2.25rem" h="2.25rem" r="0.5rem" />
                    <Sk w="40%" h="0.9375rem" />
                  </div>
                  <Sk w="4.5rem" />
                  <span />
                </li>
              )
            })}
          </ul>
        </div>
      </ListState>
    </div>
  )
}
