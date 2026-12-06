import { useMemo, useState } from 'react'
import { Notice } from '@/shared/components/form/FormParts.jsx'
import Icon from '@/shared/components/Icon.jsx'
import { ListColumns, ListState, MoreMenu } from '@/shared/components/ui/UiParts.jsx'
import { takeFlash } from '@/shared/components/ui/uiHelpers.js'
import { navigate } from '@/shared/lib/nav.jsx'
import { useSession } from '@/shared/lib/session.js'
import { can } from '@/shared/lib/access.js'
import { invalidate, setQueryData, useQuery } from '@/shared/lib/cache.js'
import { CATEGORIES_KEY, deleteCategory, listCategories } from './api.js'
import { descendantsOf, flatten, productTotals } from './categoryTree.js'
import { Sk } from '@/shared/components/ui/UiParts.jsx'

const COLS = '2rem minmax(12rem, 2fr) 7rem 2.5rem'

// Categories as an indented list. /inventory/categories/new and /edit?id= open the full form (CategoryEditor).
export default function CategoriesTab() {
  const session = useSession()
  const { data: categories, error, isLoading, refetch } = useQuery(CATEGORIES_KEY, listCategories)
  const [flash] = useState(() => takeFlash())
  const [rowError, setRowError] = useState('')
  const canUpdate = can(session, 'inventory', 'update')
  const canDelete = can(session, 'inventory', 'delete')

  const rows = useMemo(() => flatten(categories ?? []), [categories])
  const totals = useMemo(() => productTotals(categories ?? []), [categories])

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

  return (
    <div className="inv-tab">
      <div className="ui-list-head">
        <p className="ui-list-count">{categories ? `${categories.length} ${categories.length === 1 ? 'category' : 'categories'}` : ''}</p>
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
                <li key={i} className="ui-lrow is-static inv-lrow">
                  <Sk w="1.5rem" h="1.5rem" r="0.375rem" />
                  <Sk w={`${w}%`} h="0.9375rem" />
                  <Sk w="3.5rem" />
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
          <ul className="ui-lrows inv-rows">
            {rows.map((c) => (
              <li key={c.categoryId} className="ui-lrow inv-lrow inv-cat" style={{ '--depth': c.depth }}>
                <span className="inv-cat-icon" aria-hidden="true">
                  <Icon name="folder" />
                </span>
                <div className="ui-lrow-title inv-cat-name">
                  <h3>{c.categoryName}</h3>
                </div>
                <span className="inv-num" title={totals.get(c.categoryId)?.total !== totals.get(c.categoryId)?.own ? `${totals.get(c.categoryId)?.own} directly in ${c.categoryName}, the rest in its sub-categories` : undefined}>
                  {totals.get(c.categoryId)?.total ?? 0} {(totals.get(c.categoryId)?.total ?? 0) === 1 ? 'product' : 'products'}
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
            ))}
          </ul>
        </div>
      </ListState>
    </div>
  )
}
