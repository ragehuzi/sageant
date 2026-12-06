import { STATUS_LABEL, STATUSES } from './api.js'

// Active / Draft / Archived switch above a list (a segmented control: one choice at a time).
export default function StatusFilter({ value, onChange, onPrefetch }) {
  return (
    <div className="inv-seg" role="radiogroup" aria-label="Show products that are">
      {STATUSES.map((s) => (
        <button
          key={s}
          type="button"
          role="radio"
          aria-checked={value === s}
          className={value === s ? 'is-on' : ''}
          onClick={() => onChange(s)}
          onPointerEnter={() => onPrefetch?.(s)}
          onFocus={() => onPrefetch?.(s)}
        >
          {STATUS_LABEL[s]}
        </button>
      ))}
    </div>
  )
}
