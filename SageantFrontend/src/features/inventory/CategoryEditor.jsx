import { useMemo, useState } from 'react'
import Busy from '@/shared/components/Busy.jsx'
import { Field, Notice } from '@/shared/components/form/FormParts.jsx'
import SearchSelect from '@/shared/components/form/SearchSelect.jsx'
import Icon from '@/shared/components/Icon.jsx'
import { ConfirmButton, FormSkeleton } from '@/shared/components/ui/UiParts.jsx'
import { setFlash } from '@/shared/components/ui/uiHelpers.js'
import { Link, navigate } from '@/shared/lib/nav.jsx'
import { useSession } from '@/shared/lib/session.js'
import { can } from '@/shared/lib/access.js'
import { invalidate, setQueryData, useQuery } from '@/shared/lib/cache.js'
import { CATEGORIES_KEY, createCategory, deleteCategory, listCategories, updateCategory } from './api.js'
import { descendantsOf, flatten, pathLabels, productTotals } from './categoryTree.js'

const MAX_NAME = 100
const LIST = '/inventory/categories'

// Full form view to create (/inventory/categories/new) or edit (/edit?id=) a category.
export default function CategoryEditor({ categoryId }) {
  const session = useSession()
  const { data: categories, error: loadError, isLoading } = useQuery(CATEGORIES_KEY, listCategories)
  const category = categoryId != null ? categories?.find((c) => c.categoryId === categoryId) : null
  const editing = categoryId != null
  const editable = can(session, 'inventory', editing ? 'update' : 'create')
  const canDelete = editing && can(session, 'inventory', 'delete')

  const [name, setName] = useState(null) // null = untouched, so the form fills once from the record
  const [parent, setParent] = useState(null)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const labels = useMemo(() => pathLabels(categories ?? []), [categories])
  const options = useMemo(() => {
    const blocked = category ? descendantsOf(categories, category.categoryId) : new Set()
    return [
      { value: '', label: 'Top level (no parent)' },
      ...flatten(categories ?? [])
        .filter((c) => !blocked.has(c.categoryId))
        .map((c) => ({ value: String(c.categoryId), label: labels.get(c.categoryId) })),
    ]
  }, [categories, category, labels])

  if (isLoading || (editing && !category && !loadError)) {
    return (
      <div className="inv-tab" aria-busy="true">
        <span className="sr-only">Loading…</span>
        <FormSkeleton fields={2} />
      </div>
    )
  }
  if (loadError && !categories) return <div className="inv-tab"><Notice kind="error">{loadError.message}</Notice></div>
  if (editing && !category) {
    return (
      <div className="inv-tab">
        <Notice kind="error">That category no longer exists.</Notice>
        <Link to={LIST} className="btn btn-outline">Back to categories</Link>
      </div>
    )
  }

  const savedParent = category?.parentCategoryId == null ? '' : String(category.parentCategoryId)
  const nameValue = name ?? category?.categoryName ?? ''
  const parentValue = parent ?? savedParent
  const count = productTotals(categories ?? []).get(category?.categoryId)?.total ?? 0

  async function onSubmit(e) {
    e.preventDefault()
    const trimmed = nameValue.trim()
    if (!trimmed) return setError('Enter the category name.')
    setSaving(true)
    setError('')
    try {
      let saved
      if (!editing) saved = await createCategory(trimmed, parentValue ? Number(parentValue) : null)
      else {
        const body = {}
        if (trimmed !== category.categoryName) body.categoryName = trimmed
        if (parentValue !== savedParent) {
          if (parentValue) body.parentCategoryId = Number(parentValue)
          else body.removeParent = true
        }
        saved = Object.keys(body).length ? await updateCategory(category.categoryId, body) : category
      }
      setQueryData(CATEGORIES_KEY, (list) => [...(list ?? []).filter((c) => c.categoryId !== saved.categoryId), saved])
      invalidate(CATEGORIES_KEY)
      setFlash(editing ? `${saved.categoryName} saved.` : `${saved.categoryName} added.`)
      navigate(LIST)
    } catch (err) {
      setError(err.message)
      setSaving(false)
    }
  }

  async function onDelete() {
    setError('')
    try {
      await deleteCategory(category.categoryId)
      setQueryData(CATEGORIES_KEY, (list) => {
        const gone = descendantsOf(list ?? [], category.categoryId)
        return (list ?? []).filter((x) => !gone.has(x.categoryId))
      })
      invalidate(CATEGORIES_KEY)
      setFlash(`${category.categoryName} deleted.`)
      navigate(LIST)
    } catch (err) {
      setError(err.message)
    }
  }

  const where = category?.parentCategoryId != null ? labels.get(category.parentCategoryId) : null

  return (
    <div className="inv-tab">
      {!editable && <Notice kind="info">Your role can look at this category but not change it.</Notice>}
      <form onSubmit={onSubmit} noValidate>
        <fieldset className="inv-fieldset" disabled={!editable || saving}>
          <div className="ui-record-head inv-record">
            <span className="inv-record-icon" aria-hidden="true">
              <Icon name="folder" />
            </span>
            <div className="inv-record-side">
              <h2 className="ui-record-name">{nameValue.trim() || 'New category'}</h2>
              <p className="ui-record-sub">
                {editing ? (
                  <>
                    <span>{count} {count === 1 ? 'product' : 'products'}</span>
                    <span>{where ? `Inside ${where}` : 'Top level'}</span>
                  </>
                ) : (
                  'Name it, and pick a parent if it belongs inside another category.'
                )}
              </p>
            </div>
          </div>

          <h3 className="ui-fsec">Details</h3>
          <div className="inv-grid">
            <Field label="Category name">
              {(id) => (
                <input id={id} type="text" value={nameValue} onChange={(e) => setName(e.target.value)} maxLength={MAX_NAME} placeholder="For example, Laptops" autoComplete="off" autoFocus={!editing} required />
              )}
            </Field>
            <Field label="Inside" optional hint="Pick a parent to make this a sub-category.">
              {(id) => (
                <SearchSelect id={id} value={parentValue} options={options} onChange={setParent} chooseText="Top level (no parent)" placeholder="Search categories" emptyText="No category matches that." />
              )}
            </Field>
          </div>
        </fieldset>

        <Notice kind="error">{error}</Notice>
        <div className="ui-row-actions inv-actions">
          {canDelete && (
            <span className="inv-actions-start">
              <ConfirmButton label="Delete category" question={`Delete this category${count ? ' (products in it are blocked)' : ' and its sub-categories'}?`} onConfirm={onDelete} />
            </span>
          )}
          <Link to={LIST} className="btn btn-quiet">
            Cancel
          </Link>
          {editable && (
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? <Busy>Saving</Busy> : editing ? 'Save changes' : 'Create category'}
            </button>
          )}
        </div>
      </form>
    </div>
  )
}
