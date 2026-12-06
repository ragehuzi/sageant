import Segmented from '@/shared/components/ui/Segmented.jsx'
import { STATUS_LABEL, STATUSES } from './api.js'

const OPTIONS = STATUSES.map((s) => ({ value: s, label: STATUS_LABEL[s] }))

// Active / Draft / Archived switch above a list.
export default function StatusFilter({ value, onChange, onPrefetch }) {
  return <Segmented label="Show products that are" value={value} options={OPTIONS} onChange={onChange} onPrefetch={onPrefetch} />
}
