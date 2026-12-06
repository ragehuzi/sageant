import Icon from '@/shared/components/Icon.jsx'
import OrgAvatar from '@/shared/components/OrgAvatar.jsx'
import { addressToForm } from '@/shared/lib/address.js'
import { useSession } from '@/shared/lib/session.js'
import { PAYMENT_METHOD_LABEL } from './api.js'
import { dateText, invoiceNo, money } from './format.js'
import { PaymentStatus } from './parts.jsx'

// The bill, formed when the order is confirmed: seller, buyer, items, totals. "Print / save as PDF" uses
// the browser's print dialog (the menus are hidden when printing, see Orders.css).
export default function Invoice({ order }) {
  const session = useSession()
  const cur = order.currency
  const ship = addressToForm(order.shippingAddress)
  const shipLines = [ship.line1, [ship.city, ship.state, ship.postalCode].filter(Boolean).join(', '), ship.country].filter(Boolean)
  const c = order.customer
  const hasDiscount = order.items.some((i) => Number(i.discountTotal) > 0)

  return (
    <article className="ord-invoice" aria-label={`Invoice ${invoiceNo(order.orderId)}`}>
      <div className="ord-inv-actions ord-noprint">
        <button type="button" className="btn btn-outline" onClick={() => window.print()}>
          <Icon name="printer" />
          Print / save as PDF
        </button>
      </div>

      <header className="ord-inv-head">
        <div className="ord-inv-seller">
          <OrgAvatar name={session?.name ?? ''} logoUrl={session?.logoUrl} size="xl" />
          <div>
            <strong>{session?.name}</strong>
            {session?.email && <span>{session.email}</span>}
          </div>
        </div>
        <div className="ord-inv-meta">
          <h2>Invoice</h2>
          <dl>
            <div>
              <dt>Invoice no.</dt>
              <dd>{invoiceNo(order.orderId)}</dd>
            </div>
            <div>
              <dt>Order</dt>
              <dd>#{order.orderId}</dd>
            </div>
            <div>
              <dt>Date</dt>
              <dd>{dateText(order.placedAt ?? order.createdAt)}</dd>
            </div>
          </dl>
        </div>
      </header>

      <div className="ord-inv-parties">
        <section>
          <h3>Bill to</h3>
          {c ? (
            <p>
              <strong>{c.fullName || c.email || 'Customer'}</strong>
              {c.email && c.fullName && <span>{c.email}</span>}
              {c.phoneE164 && <span>{c.phoneE164}</span>}
            </p>
          ) : (
            <p>
              <strong>Guest</strong>
            </p>
          )}
        </section>
        <section>
          <h3>Ship to</h3>
          {shipLines.length ? (
            <p>
              {shipLines.map((l) => (
                <span key={l}>{l}</span>
              ))}
            </p>
          ) : (
            <p className="ord-inv-none">No shipping address</p>
          )}
        </section>
        <section>
          <h3>Payment</h3>
          <p>
            <PaymentStatus status={order.paymentStatus} />
            {order.paymentMethod && <span>{PAYMENT_METHOD_LABEL[order.paymentMethod] ?? order.paymentMethod}</span>}
          </p>
        </section>
      </div>

      <table className="ord-inv-table">
        <thead>
          <tr>
            <th scope="col">#</th>
            <th scope="col">Description</th>
            <th scope="col" className="num">Qty</th>
            <th scope="col" className="num">Unit price</th>
            {hasDiscount && <th scope="col" className="num">Discount</th>}
            <th scope="col" className="num">Amount</th>
          </tr>
        </thead>
        <tbody>
          {order.items.map((i, n) => (
            <tr key={i.orderItemId}>
              <td>{n + 1}</td>
              <td>
                <strong>{i.title}</strong>
                {i.sku && <span>{i.sku}</span>}
              </td>
              <td className="num">{i.quantity}</td>
              <td className="num">{money(i.unitPrice, cur)}</td>
              {hasDiscount && <td className="num">{Number(i.discountTotal) ? `−${money(i.discountTotal, cur)}` : '—'}</td>}
              <td className="num">{money(i.lineTotal, cur)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <dl className="ord-inv-totals">
        <div>
          <dt>Subtotal</dt>
          <dd>{money(order.subtotal, cur)}</dd>
        </div>
        {Number(order.discountTotal) > 0 && (
          <div>
            <dt>Discount</dt>
            <dd>−{money(order.discountTotal, cur)}</dd>
          </div>
        )}
        {Number(order.shippingTotal) > 0 && (
          <div>
            <dt>Shipping</dt>
            <dd>{money(order.shippingTotal, cur)}</dd>
          </div>
        )}
        {Number(order.taxTotal) > 0 && (
          <div>
            <dt>Tax</dt>
            <dd>{money(order.taxTotal, cur)}</dd>
          </div>
        )}
        <div className="is-total">
          <dt>Total</dt>
          <dd>{money(order.total, cur)}</dd>
        </div>
      </dl>

      {order.note && (
        <section className="ord-inv-note">
          <h3>Note</h3>
          <p>{order.note}</p>
        </section>
      )}
      <p className="ord-inv-thanks">Thank you for your order.</p>
    </article>
  )
}
