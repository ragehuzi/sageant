import { useDeferredValue, useMemo, useState } from 'react'
import { Notice } from '@/shared/components/form/FormParts.jsx'
import { ListColumns, ListSearch, ListState, MoreMenu, Sk } from '@/shared/components/ui/UiParts.jsx'
import { matches, openRow, takeFlash } from '@/shared/components/ui/uiHelpers.js'
import { addressLine } from '@/shared/lib/address.js'
import { can } from '@/shared/lib/access.js'
import { useQuery } from '@/shared/lib/cache.js'
import { Link, navigate } from '@/shared/lib/nav.jsx'
import { useSession } from '@/shared/lib/session.js'
import { CUSTOMERS_KEY, listCustomers } from './api.js'
import { Initials } from './parts.jsx'

const COLS = '2.75rem minmax(10rem, 1.3fr) minmax(0, 1.3fr) minmax(8rem, 0.9fr) minmax(0, 1.2fr) 2.5rem'
const PAGE = 30

// Customers as a list view: name, email, phone, where they are. Click a row to open the form.
export default function CustomersTab() {
  const session = useSession()
  const canUpdate = can(session, 'customers', 'update')
  const { data: customers, error, isLoading, refetch } = useQuery(CUSTOMERS_KEY, listCustomers)
  const [flash] = useState(() => takeFlash())
  const [query, setQuery] = useState('')
  const [shown, setShown] = useState(PAGE)

  const search = useDeferredValue(query)
  const filtered = useMemo(
    () => (customers ?? []).filter((c) => matches(search, c.fullName, c.email, c.phoneE164, addressLine(c.defaultAddress))),
    [customers, search],
  )
  const visible = filtered.slice(0, shown)

  return (
    <div className="cus-tab">
      <div className="ui-list-head">
        <div className="cus-toolbar-start">
          <ListSearch value={query} onChange={(v) => { setQuery(v); setShown(PAGE) }} label="Search by name, email or phone" />
        </div>
        <p className="ui-list-count">{customers ? `${filtered.length} ${filtered.length === 1 ? 'customer' : 'customers'}` : ''}</p>
      </div>

      <Notice kind={flash?.kind}>{flash?.text}</Notice>

      <ListState
        loading={isLoading}
        error={error?.message}
        onRetry={() => refetch().catch(() => {})}
        skeleton={
          <div className="ui-ltable" aria-hidden="true" style={{ '--ui-cols': COLS }}>
            <ul className="ui-lrows">
              {[60, 45, 55, 40].map((w, i) => (
                <li key={i} className="ui-lrow is-static cus-lrow">
                  <Sk w="2.25rem" h="2.25rem" r="50%" />
                  <Sk w={`${w}%`} h="0.9375rem" />
                  <Sk w="70%" />
                  <Sk w="60%" />
                  <Sk w="50%" />
                  <span />
                </li>
              ))}
            </ul>
          </div>
        }
        empty={customers && !filtered.length}
        emptyTitle={query ? 'No customer matches that' : 'No customers yet'}
        emptyText={query ? 'Try another name, email or phone.' : 'Add your first customer with “Create customer”.'}
      >
        <div className="ui-ltable" style={{ '--ui-cols': COLS }}>
          <ListColumns columns={['', 'Customer', 'Email', 'Phone', 'Location', '']} />
          <ul className="ui-lrows cus-rows">
            {visible.map((c) => {
              const to = `/customers/edit?id=${c.customerId}`
              const where = [c.defaultAddress?.city, c.defaultAddress?.country].filter(Boolean).join(', ')
              const name = c.fullName || c.email || c.phoneE164 || `Customer ${c.customerId}`
              return (
                <li key={c.customerId} className="ui-lrow cus-lrow" onClick={openRow(to)}>
                  <Initials name={name} />
                  <div className="ui-lrow-title">
                    <h3>
                      <Link to={to}>{name}</Link>
                    </h3>
                  </div>
                  <span className="ui-lrow-text cus-ellipsis" title={c.email ?? ''}>
                    {c.email ? <a className="cus-plain" href={`mailto:${c.email}`}>{c.email}</a> : <span className="cus-none">No email</span>}
                  </span>
                  <span className="ui-lrow-text">
                    {c.phoneE164 ? <a className="cus-plain" href={`tel:${c.phoneE164}`}>{c.phoneE164}</a> : <span className="cus-none">No phone</span>}
                  </span>
                  <span className="ui-lrow-text cus-ellipsis" title={addressLine(c.defaultAddress)}>
                    {where || <span className="cus-none">No address</span>}
                  </span>
                  <div className="ui-lrow-actions">
                    <MoreMenu label={`Actions for ${name}`} items={[{ label: canUpdate ? 'Edit' : 'Open', icon: 'edit', onSelect: () => navigate(to) }]} />
                  </div>
                </li>
              )
            })}
          </ul>
        </div>
        {filtered.length > visible.length && (
          <div className="cus-more">
            <button type="button" className="btn btn-outline btn-small" onClick={() => setShown((n) => n + PAGE)}>
              Show {Math.min(PAGE, filtered.length - visible.length)} more
            </button>
            <span className="ui-muted">Showing {visible.length} of {filtered.length}</span>
          </div>
        )}
      </ListState>
    </div>
  )
}
