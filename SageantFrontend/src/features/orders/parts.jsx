import Icon from '@/shared/components/Icon.jsx'
import { Sk } from '@/shared/components/ui/UiParts.jsx'
import { ORDER_STATUS_LABEL, PAYMENT_STATUS_LABEL } from './api.js'

// Status always has an icon and a word, never colour alone.
// pending = amber, confirmed = sky (processing), shortage = terracotta (alert), completed = mint (done), cancelled = rose.
const ORDER_ICON = { PENDING: 'clock', CONFIRMED: 'check', SHORTAGE: 'alert', COMPLETED: 'check', CANCELLED: 'close' }
const PAYMENT_ICON = { UNPAID: 'clock', PARTIAL: 'clock', PAID: 'check', REFUNDED: 'arrow' }

export function OrderStatus({ status }) {
  return (
    <span className={`ord-chip ord-chip--${String(status).toLowerCase()}`}>
      <Icon name={ORDER_ICON[status] ?? 'check'} />
      {ORDER_STATUS_LABEL[status] ?? status}
    </span>
  )
}

export function PaymentStatus({ status }) {
  return (
    <span className={`ord-chip ord-chip--pay-${String(status).toLowerCase()}`}>
      <Icon name={PAYMENT_ICON[status] ?? 'clock'} />
      {PAYMENT_STATUS_LABEL[status] ?? status}
    </span>
  )
}

// The order's stages as a row: Pending > Confirmed > Completed, with the current one marked.
const STAGES = ['PENDING', 'CONFIRMED', 'COMPLETED']
export function Stages({ status }) {
  if (status === 'CANCELLED') {
    return (
      <p className="ord-stages-note">
        <OrderStatus status="CANCELLED" />
        <span>This order was cancelled.</span>
      </p>
    )
  }
  // Shortage sits at the Confirmed step: the order was accepted but can't be filled yet.
  const at = status === 'SHORTAGE' ? 1 : STAGES.indexOf(status)
  return (
    <ol className="ord-stages" aria-label="Order stages">
      {STAGES.map((s, i) => (
        <li key={s} className={i < at ? 'is-done' : i === at ? 'is-now' : ''} aria-current={i === at ? 'step' : undefined}>
          <span className="ord-stage-dot" aria-hidden="true">
            {i < at ? <Icon name="check" /> : i + 1}
          </span>
          {i === 1 && status === 'SHORTAGE' ? 'Shortage' : ORDER_STATUS_LABEL[s]}
        </li>
      ))}
    </ol>
  )
}

export function OrderRowsSkeleton({ cols, count = 5 }) {
  return (
    <div className="ui-ltable" style={{ '--ui-cols': cols }} aria-hidden="true">
      <div className="ui-lcols">
        <Sk w="4rem" h="0.75rem" />
      </div>
      <ul className="ui-lrows">
        {Array.from({ length: count }, (_, i) => (
          <li key={i} className="ui-lrow is-static ord-lrow">
            <div className="ui-lrow-title">
              <Sk w="55%" h="0.9375rem" />
              <Sk w="40%" h="0.75rem" />
            </div>
            <Sk w="60%" />
            <Sk w="50%" />
            <Sk w="6rem" h="1.5rem" r="999px" />
            <Sk w="65%" />
            <Sk w="6rem" h="1.5rem" r="999px" />
            <span />
          </li>
        ))}
      </ul>
    </div>
  )
}
