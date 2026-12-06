import { useEffect, useRef, useState } from 'react'
import Busy from '@/shared/components/Busy.jsx'
import AddressFields from '@/shared/components/form/AddressFields.jsx'
import { Field, Notice } from '@/shared/components/form/FormParts.jsx'
import { ConfirmButton, FormSkeleton } from '@/shared/components/ui/UiParts.jsx'
import { setFlash } from '@/shared/components/ui/uiHelpers.js'
import { addressToForm, formToAddress, sameAddress } from '@/shared/lib/address.js'
import { can } from '@/shared/lib/access.js'
import { getQueryData, invalidate, setQueryData, useQuery } from '@/shared/lib/cache.js'
import { isValidEmail } from '@/shared/lib/validate.js'
import { Link, navigate } from '@/shared/lib/nav.jsx'
import { useSession } from '@/shared/lib/session.js'
import { createCustomer, CUSTOMERS_KEY, customerKey, deleteCustomer, getCustomer, listCustomers, updateCustomer } from './api.js'
import { Initials } from './parts.jsx'

const LIST = '/customers'
// customers: full_name VARCHAR(150), email VARCHAR(150) unique per org, phone_e164 VARCHAR(20) unique per org
const MAX_NAME = 150
const MAX_EMAIL = 150

// "+92 300 1234567" -> "+923001234567" (spaces, dashes and brackets are dropped)
const cleanPhone = (v) => v.replace(/[\s\-().]/g, '')
const isE164 = (v) => /^\+[1-9]\d{6,14}$/.test(v)

// Full form to create (/customers/new) or edit (/customers/edit?id=) a customer.
export default function CustomerEditor({ customerId }) {
  const session = useSession()
  const editing = customerId != null
  const editable = can(session, 'customers', editing ? 'update' : 'create')
  const canDelete = editing && can(session, 'customers', 'delete')

  // The list row seeds the form at once; the single record (when the server has it) refreshes it.
  const list = useQuery(CUSTOMERS_KEY, listCustomers)
  const seed = editing ? list.data?.find((c) => c.customerId === customerId) : null
  const one = useQuery(editing ? customerKey(customerId) : null, async () => (await getCustomer(customerId)) ?? getQueryData(CUSTOMERS_KEY)?.find((c) => c.customerId === customerId) ?? null)
  const customer = editing ? one.data ?? seed ?? null : null

  const [form, setForm] = useState({ fullName: '', email: '', phone: '', notes: '' })
  const [address, setAddress] = useState(addressToForm(null))
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  // Fill once, when the customer first arrives (a background refresh never undoes typing).
  const filled = useRef(false)
  useEffect(() => {
    if (!customer || filled.current) return
    filled.current = true
    setForm({ fullName: customer.fullName ?? '', email: customer.email ?? '', phone: customer.phone ?? '', notes: customer.notes ?? '' })
    setAddress(addressToForm(customer.defaultAddress))
  }, [customer])

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))
  const displayName = form.fullName.trim() || form.email.trim() || form.phone.trim() || 'New customer'

  function problem() {
    const phone = cleanPhone(form.phone)
    if (!form.fullName.trim() && !form.email.trim() && !phone) return 'Enter a name, an email or a phone number.'
    if (form.email.trim() && !isValidEmail(form.email.trim())) return 'Enter a valid email address.'
    if (phone && !isE164(phone)) return 'Enter the phone with its country code, like +923001234567.'
    return ''
  }

  async function onSubmit(e) {
    e.preventDefault()
    const p = problem()
    if (p) return setError(p)
    const name = form.fullName.trim()
    const email = form.email.trim()
    const phone = cleanPhone(form.phone)
    const notes = form.notes.trim()
    const addr = formToAddress(address, customer?.defaultAddress)
    setSaving(true)
    setError('')
    try {
      let saved
      if (!editing) {
        saved = await createCustomer({
          ...(name ? { fullName: name } : {}),
          ...(email ? { email } : {}),
          ...(phone ? { phone } : {}),
          ...(addr ? { defaultAddress: addr } : {}),
          ...(notes ? { notes } : {}),
        })
      } else {
        const body = {}
        const diff = (value, was, key, removeKey) => {
          if (value === (was ?? '')) return
          if (value) body[key] = value
          else body[removeKey] = true
        }
        diff(name, customer.fullName, 'fullName', 'removeFullName')
        diff(email, customer.email, 'email', 'removeEmail')
        diff(phone, customer.phone, 'phone', 'removePhone')
        diff(notes, customer.notes, 'notes', 'removeNotes')
        if (!sameAddress(addr, customer.defaultAddress ?? null)) {
          if (addr) body.defaultAddress = addr // replaces the whole object
          else body.removeDefaultAddress = true
        }
        saved = Object.keys(body).length ? await updateCustomer(customer.customerId, body) : customer
      }
      setQueryData(CUSTOMERS_KEY, (l) => [saved, ...(l ?? []).filter((c) => c.customerId !== saved.customerId)])
      setQueryData(customerKey(saved.customerId), saved)
      invalidate(CUSTOMERS_KEY)
      setFlash(editing ? 'Customer saved.' : 'Customer added.')
      navigate(LIST)
    } catch (err) {
      setError(err.message)
      setSaving(false)
    }
  }

  async function onDelete() {
    setError('')
    try {
      await deleteCustomer(customer.customerId)
      setQueryData(CUSTOMERS_KEY, (l) => (l ?? []).filter((c) => c.customerId !== customer.customerId))
      setQueryData(customerKey(customer.customerId), undefined)
      invalidate(CUSTOMERS_KEY)
      setFlash('Customer deleted.')
      navigate(LIST)
    } catch (err) {
      setError(err.message)
    }
  }

  if (editing && !customer) {
    if (list.error && !list.data) return <div className="cus-tab"><Notice kind="error">{list.error.message}</Notice></div>
    if (!list.isLoading && !one.isLoading && one.data === null)
      return (
        <div className="cus-tab">
          <Notice kind="error">That customer no longer exists.</Notice>
          <Link to={LIST} className="btn btn-outline">Back to customers</Link>
        </div>
      )
    return (
      <div className="cus-tab" aria-busy="true">
        <span className="sr-only">Loading…</span>
        <FormSkeleton fields={5} />
      </div>
    )
  }

  return (
    <div className="cus-tab">
      {!editable && <Notice kind="info">Your role can look at this customer but not change it.</Notice>}
      <form onSubmit={onSubmit} noValidate>
        <fieldset className="cus-fieldset" disabled={!editable || saving}>
          <div className="ui-record-head cus-record">
            <Initials name={displayName} size="xl" />
            <div className="cus-record-side">
              <h2 className="ui-record-name">{displayName}</h2>
              <p className="ui-record-sub">
                {editing ? (customer.createdAt ? `${customer.orderCount ?? 0} ${customer.orderCount === 1 ? 'order' : 'orders'} · Customer since ${new Date(customer.createdAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}` : 'Customer') : 'Add a name, an email or a phone number.'}
              </p>
            </div>
          </div>

          <h3 className="ui-fsec">Details</h3>
          <div className="ui-grid2">
            <div className="is-wide">
              <Field label="Full name" optional>
                {(id) => <input id={id} type="text" value={form.fullName} onChange={set('fullName')} maxLength={MAX_NAME} placeholder="For example, Ali Khan" autoComplete="off" autoFocus={!editing} />}
              </Field>
            </div>
            <Field label="Email" optional hint="One customer per email.">
              {(id) => <input id={id} type="email" inputMode="email" value={form.email} onChange={set('email')} maxLength={MAX_EMAIL} placeholder="ali@example.com" autoComplete="off" autoCapitalize="none" spellCheck={false} />}
            </Field>
            <Field label="Phone" optional hint="With country code, like +923001234567.">
              {(id) => <input id={id} type="tel" inputMode="tel" value={form.phone} onChange={set('phone')} onBlur={() => setForm((f) => ({ ...f, phone: cleanPhone(f.phone) }))} maxLength={24} placeholder="+923001234567" autoComplete="off" />}
            </Field>
          </div>

          <h3 className="ui-fsec">Default address</h3>
          <AddressFields value={address} onChange={setAddress} />

          <h3 className="ui-fsec">Notes</h3>
          <Field label="Notes" optional hint="Only your team sees these.">
            {(id) => <textarea id={id} rows={3} value={form.notes} onChange={set('notes')} placeholder="Delivery instructions, preferences…" />}
          </Field>
        </fieldset>

        <Notice kind="error">{error}</Notice>
        <div className="ui-row-actions cus-actions">
          {canDelete && (
            <span className="cus-actions-start">
              {customer.orderCount > 0 ? (
                <span className="ui-muted">Has {customer.orderCount} {customer.orderCount === 1 ? 'order' : 'orders'}, so it can’t be deleted.</span>
              ) : (
                <ConfirmButton label="Delete customer" question="Delete this customer?" onConfirm={onDelete} />
              )}
            </span>
          )}
          <Link to={LIST} className="btn btn-quiet">
            Cancel
          </Link>
          {editable && (
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? <Busy>Saving</Busy> : editing ? 'Save changes' : 'Create customer'}
            </button>
          )}
        </div>
      </form>
    </div>
  )
}
