import AppShell from '@/shared/components/app-shell/AppShell.jsx'
import Icon from '@/shared/components/Icon.jsx'
import { Link } from '@/shared/lib/nav.jsx'
import { useSession } from '@/shared/lib/session.js'
import { can } from '@/shared/lib/access.js'
import { prefetch } from '@/shared/lib/cache.js'
import { CATEGORIES_KEY, listAllProducts, listCategories, productsKey } from './api.js'
import CategoriesTab from './CategoriesTab.jsx'
import CategoryEditor from './CategoryEditor.jsx'
import ProductEditor from './ProductEditor.jsx'
import ProductsTab from './ProductsTab.jsx'
import VariantEditorPage from './VariantEditorPage.jsx'
import VariantsTab from './VariantsTab.jsx'
import './Inventory.css'

// Inventory: three sections, each a list view with /new and /edit?id= pages.
// `key` is the menu permission prefix (shared/lib/access.js): every section uses `inventory`.
const SECTIONS = {
  '/inventory/products': {
    to: '/inventory/products',
    icon: 'inventory',
    tab: 'Products',
    title: 'Products',
    description: 'What you sell. Open a product to edit its details, specifications, images and variants.',
    newTitle: 'Create product',
    editTitle: 'Edit product',
  },
  '/inventory/variants': {
    to: '/inventory/variants',
    icon: 'layers',
    tab: 'Product variants',
    title: 'Product variants',
    description: 'Every buyable version of a product, with its own SKU, price, attributes and images.',
    newTitle: 'Create variant',
    editTitle: 'Edit variant',
  },
  '/inventory/categories': {
    to: '/inventory/categories',
    icon: 'folder',
    tab: 'Categories',
    title: 'Categories',
    description: 'Group products into categories and sub-categories.',
    newTitle: 'Create category',
    editTitle: 'Edit category',
  },
}

const PREFETCH = {
  '/inventory/products': () => prefetch(productsKey('ACTIVE'), () => listAllProducts('ACTIVE')),
  '/inventory/variants': () => prefetch(productsKey('ACTIVE'), () => listAllProducts('ACTIVE')),
  '/inventory/categories': () => prefetch(CATEGORIES_KEY, listCategories),
}

const num = (v) => {
  const n = Number(v)
  return n > 0 ? n : undefined
}

export default function InventoryPage({ path }) {
  const session = useSession()
  const base = Object.keys(SECTIONS).find((b) => path === b || path.startsWith(`${b}/`)) ?? '/inventory/products'
  const sub = path.slice(base.length + 1) // '' | 'new' | 'edit'
  const section = SECTIONS[base]
  const q = new URLSearchParams(window.location.search)
  const id = num(q.get('id'))
  const productParam = num(q.get('product'))
  const isNew = sub === 'new'
  const isEdit = sub === 'edit' && id != null
  const inForm = isNew || isEdit
  const action = isNew ? 'create' : isEdit ? 'update' : 'read'
  // Viewing a record needs only read; the form disables itself without update.
  const permissionAction = isEdit ? 'read' : action

  const title = isNew ? section.newTitle : isEdit ? section.editTitle : section.title

  let body
  if (base === '/inventory/products') body = inForm ? <ProductEditor key={`${path}${id}`} productId={isEdit ? id : undefined} /> : <ProductsTab key={path} />
  else if (base === '/inventory/variants')
    body = inForm ? <VariantEditorPage key={`${path}${id}`} productId={isEdit ? productParam : productParam} variantId={isEdit ? id : undefined} /> : <VariantsTab key={path} />
  else body = inForm ? <CategoryEditor key={`${path}${id}`} categoryId={isEdit ? id : undefined} /> : <CategoriesTab key={path} />

  return (
    <AppShell
      title={
        inForm ? (
          // ERP-style breadcrumb title: "Products › Edit product" (the first part returns to the list)
          <span className="ui-title-crumb">
            <Link to={base}>{section.title}</Link>
            <Icon name="chevron" className="ui-title-crumb-sep" />
            <span>{title}</span>
          </span>
        ) : (
          section.title
        )
      }
      description={inForm ? undefined : section.description}
      crumb={`Inventory · ${inForm ? title : section.title}`}
      permission="inventory"
      permissionAction={permissionAction}
      actions={
        !inForm && can(session, 'inventory', 'create') ? (
          <Link to={`${base}/new`} className="btn btn-primary">
            <Icon name="plus" />
            {section.newTitle}
          </Link>
        ) : undefined
      }
      tabsLabel="Inventory"
      tabs={Object.values(SECTIONS).map((s) => ({
        to: s.to,
        label: s.tab,
        icon: s.icon,
        current: s.to === base,
        onPrefetch: PREFETCH[s.to],
      }))}
    >
      {body}
    </AppShell>
  )
}
