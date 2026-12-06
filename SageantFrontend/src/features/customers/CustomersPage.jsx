import AppShell from '@/shared/components/app-shell/AppShell.jsx'
import Icon from '@/shared/components/Icon.jsx'
import { can } from '@/shared/lib/access.js'
import { Link } from '@/shared/lib/nav.jsx'
import { useSession } from '@/shared/lib/session.js'
import CustomerEditor from './CustomerEditor.jsx'
import CustomersTab from './CustomersTab.jsx'
import './Customers.css'

// Customers: a list view, and /customers/new + /customers/edit?id= as full form views.
export default function CustomersPage({ path }) {
  const session = useSession()
  const sub = path.slice('/customers'.length + 1) // '' | 'new' | 'edit'
  const id = Number(new URLSearchParams(window.location.search).get('id')) || undefined
  const isNew = sub === 'new'
  const isEdit = sub === 'edit' && id != null
  const inForm = isNew || isEdit
  const title = isNew ? 'Create customer' : isEdit ? 'Edit customer' : 'Customers'

  return (
    <AppShell
      title={
        inForm ? (
          <span className="ui-title-crumb">
            <Link to="/customers">Customers</Link>
            <Icon name="chevron" className="ui-title-crumb-sep" />
            <span>{title}</span>
          </span>
        ) : (
          'Customers'
        )
      }
      description={inForm ? undefined : 'The people who buy from you. Open one to see or change their details.'}
      crumb={`Customers${inForm ? ` · ${title}` : ''}`}
      permission="customers"
      permissionAction={isNew ? 'create' : 'read'}
      actions={
        !inForm && can(session, 'customers', 'create') ? (
          <Link to="/customers/new" className="btn btn-primary">
            <Icon name="plus" />
            Create customer
          </Link>
        ) : undefined
      }
    >
      {inForm ? <CustomerEditor key={`${path}${id}`} customerId={isEdit ? id : undefined} /> : <CustomersTab key={path} />}
    </AppShell>
  )
}
