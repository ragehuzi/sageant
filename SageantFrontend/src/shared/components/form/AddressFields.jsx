import { Field } from './FormParts.jsx'

// (saved/loaded with the helpers in shared/lib/address.js)

// An address stored as a JSON object (customers.default_address, orders.shipping_address):
// { line1, city, state, postalCode, country }. Other keys already saved on the record are kept.
const LABELS = {
  line1: ['Address', 'Street, area, house or flat'],
  city: ['City', 'Karachi'],
  state: ['State / province', 'Sindh'],
  postalCode: ['Postal code', '74000'],
  country: ['Country', 'Pakistan'],
}

export default function AddressFields({ value, onChange, disabled = false }) {
  const set = (k) => (e) => onChange({ ...value, [k]: e.target.value })
  return (
    <div className="ui-grid2">
      <div className="is-wide">
        <Field label="Address" optional>
          {(id) => <input id={id} type="text" value={value.line1} onChange={set('line1')} maxLength={200} placeholder={LABELS.line1[1]} autoComplete="street-address" disabled={disabled} />}
        </Field>
      </div>
      {['city', 'state', 'postalCode', 'country'].map((k) => (
        <Field key={k} label={LABELS[k][0]} optional>
          {(id) => (
            <input
              id={id}
              type="text"
              value={value[k]}
              onChange={set(k)}
              maxLength={100}
              placeholder={LABELS[k][1]}
              autoComplete={{ city: 'address-level2', state: 'address-level1', postalCode: 'postal-code', country: 'country-name' }[k]}
              disabled={disabled}
            />
          )}
        </Field>
      ))}
    </div>
  )
}
