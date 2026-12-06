import AppShell from '@/shared/components/app-shell/AppShell.jsx'
import Icon from '@/shared/components/Icon.jsx'
import { can } from '@/shared/lib/access.js'
import { Link } from '@/shared/lib/nav.jsx'
import { useSession } from '@/shared/lib/session.js'
import OrderEditor from './OrderEditor.jsx'
import OrdersTab from './OrdersTab.jsx'
import './Orders.css'

// Orders: a list view, and /orders/new + /orders/edit?id= as full form views.
export default function OrdersPage({ path }) {
  const session = useSession()
  const sub = path.slice('/orders'.length + 1) // '' | 'new' | 'edit'
  const id = Number(new URLSearchParams(window.location.search).get('id')) || undefined
  const isNew = sub === 'new'
  const isEdit = sub === 'edit' && id != null
  const inForm = isNew || isEdit
  const title = isNew ? 'Create order' : isEdit ? `Order #${id}` : 'Orders'

  return (
    <AppShell
      title={
        inForm ? (
          <span className="ui-title-crumb">
            <Link to="/orders">Orders</Link>
            <Icon name="chevron" className="ui-title-crumb-sep" />
            <span>{title}</span>
          </span>
        ) : (
          'Orders'
        )
      }
      description={inForm ? undefined : 'Every order, from pending to completed. Confirm one to get its invoice.'}
      crumb={`Orders${inForm ? ` · ${title}` : ''}`}
      permission="orders"
      permissionAction={isNew ? 'create' : 'read'}
      actions={
        !inForm && can(session, 'orders', 'create') ? (
          <Link to="/orders/new" className="btn btn-primary">
            <Icon name="plus" />
            Create order
          </Link>
        ) : undefined
      }
    >
      {inForm ? <OrderEditor key={`${path}${id}`} orderId={isEdit ? id : undefined} /> : <OrdersTab key={path} />}
    </AppShell>
  )
}
