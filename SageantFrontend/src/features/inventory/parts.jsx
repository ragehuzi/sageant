import Icon from '@/shared/components/Icon.jsx'
import { Sk } from '@/shared/components/ui/UiParts.jsx'
import { STATUS_LABEL } from './api.js'

// Square picture for a product or variant, with a picture icon when there is no image.
export function Thumb({ src, name = '', size = 'md' }) {
  return (
    <span className={`inv-thumb inv-thumb--${size}${src ? ' has-image' : ''}`} aria-hidden="true">
      {src ? <img src={src} alt="" loading="lazy" decoding="async" /> : <Icon name="image" />}
    </span>
  )
}

const STATUS_ICON = { ACTIVE: 'check', DRAFT: 'edit', ARCHIVED: 'folder' }

// Status always has an icon and a word, never colour alone.
export function StatusChip({ status }) {
  return (
    <span className={`inv-status inv-status--${String(status).toLowerCase()}`}>
      <Icon name={STATUS_ICON[status] ?? 'check'} />
      {STATUS_LABEL[status] ?? status}
    </span>
  )
}

// The list's shape in grey while it loads the first time.
export function InvRowsSkeleton({ count = 5, cols }) {
  return (
    <div className="ui-ltable" style={cols ? { '--ui-cols': cols } : undefined} aria-hidden="true">
      <div className="ui-lcols">
        <Sk w="4rem" h="0.75rem" />
        <Sk w="4rem" h="0.75rem" />
      </div>
      <ul className="ui-lrows">
        {Array.from({ length: count }, (_, i) => (
          <li key={i} className="ui-lrow is-static inv-lrow">
            <Sk w="3rem" h="3rem" r="0.625rem" />
            <div className="ui-lrow-title">
              <Sk w="65%" h="0.9375rem" />
              <Sk w="35%" h="0.75rem" />
            </div>
            <Sk w="60%" />
            <Sk w="70%" />
            <Sk w="55%" />
            <Sk w="4.5rem" h="1.5rem" r="999px" />
          </li>
        ))}
      </ul>
    </div>
  )
}
