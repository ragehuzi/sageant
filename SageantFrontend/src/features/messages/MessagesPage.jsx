import { useDeferredValue, useMemo, useState } from 'react'
import AppShell from '@/shared/components/app-shell/AppShell.jsx'
import Icon from '@/shared/components/Icon.jsx'
import Busy from '@/shared/components/Busy.jsx'
import { Notice } from '@/shared/components/form/FormParts.jsx'
import {
  ConfirmAction,
  FilterTabs,
  OpsSearch,
  OpsState,
  OpsToolbar,
  SampleNote,
  StatusChip,
  TableSkeleton,
} from '@/shared/components/ops/OpsParts.jsx'
import { matches } from '@/shared/lib/listing.js'
import { setQueryData, useQuery } from '@/shared/lib/cache.js'
import { MESSAGES_KEY, invalidateBusiness } from '@/shared/lib/keys.js'
import { Link } from '@/shared/lib/nav.jsx'
import { useSession } from '@/shared/lib/session.js'
import { can } from '@/shared/lib/access.js'
import { formatDateTime } from '@/shared/lib/format.js'
import { approveMessages, cancelMessage, listMessages } from './api.js'
import './Messages.css'

const FILTERS = [
  { value: 'draft', label: 'Needs approval' },
  { value: 'sent', label: 'Sent' },
  { value: 'failed', label: 'Failed' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'all', label: 'All' },
]

export default function MessagesPage() {
  const session = useSession()
  const { data, error, isLoading, refetch } = useQuery(MESSAGES_KEY, listMessages)
  const [filter, setFilter] = useState('draft')
  const [query, setQuery] = useState('')
  const deferredQuery = useDeferredValue(query)
  const [picked, setPicked] = useState(() => new Set())
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState(null)

  const canApprove = can(session, 'messages', 'update')
  const canCancel = can(session, 'messages', 'delete')
  const canOrders = can(session, 'orders')

  const counts = useMemo(() => {
    const c = { all: data?.length ?? 0 }
    for (const m of data ?? []) c[m.status] = (c[m.status] ?? 0) + 1
    return c
  }, [data])

  const rows = (data ?? []).filter(
    (m) => (filter === 'all' || m.status === filter) && matches(deferredQuery, m.customerName, m.orderNumber, m.body),
  )
  const drafts = rows.filter((m) => m.status === 'draft')
  // only drafts still on screen count as picked
  const chosen = drafts.filter((m) => picked.has(m.messageId)).map((m) => m.messageId)
  const allPicked = drafts.length > 0 && chosen.length === drafts.length

  function toggle(id) {
    setPicked((old) => {
      const next = new Set(old)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function replace(updated) {
    const byId = new Map(updated.map((m) => [m.messageId, m]))
    setQueryData(MESSAGES_KEY, (old) => (old ?? []).map((m) => byId.get(m.messageId) ?? m))
  }

  async function approve() {
    setBusy(true)
    setNotice(null)
    try {
      const r = await approveMessages(chosen)
      replace(r.messages)
      setPicked(new Set())
      const sent = r.messages.filter((m) => m.status === 'sent').length
      const failed = r.messages.length - sent
      setNotice({
        kind: failed ? 'error' : 'success',
        text:
          `${sent} message${sent === 1 ? '' : 's'} approved and sent${r.mode === 'sample' ? ' (sample mode: nothing left Sageant)' : ''}.` +
          (failed ? ` ${failed} failed.` : ''),
      })
      invalidateBusiness()
    } catch (err) {
      setNotice({ kind: 'error', text: err.message })
    } finally {
      setBusy(false)
    }
  }

  async function cancel(m) {
    setNotice(null)
    try {
      replace([await cancelMessage(m.messageId)])
      setNotice({ kind: 'success', text: `Message to ${m.customerName ?? 'the customer'} cancelled.` })
      invalidateBusiness()
    } catch (err) {
      setNotice({ kind: 'error', text: err.message })
    }
  }

  return (
    <AppShell
      title="Messages"
      description="Customer messages written by the Notification Agent. Nothing is sent until you approve it."
      permission="messages"
      actions={
        canApprove && (
          <button type="button" className="btn btn-primary" onClick={approve} disabled={busy || chosen.length === 0}>
            <Icon name="send" />
            {busy ? <Busy>Sending</Busy> : `Approve and send${chosen.length ? ` (${chosen.length})` : ''}`}
          </button>
        )
      }
    >
      <SampleNote>WhatsApp is in sample mode: approved messages are marked sent, but nothing leaves Sageant.</SampleNote>
      <Notice kind={notice?.kind}>{notice?.text}</Notice>

      <OpsToolbar>
        <FilterTabs
          label="Filter messages by status"
          options={FILTERS.map((f) => ({ ...f, count: counts[f.value] ?? 0 }))}
          value={filter}
          onChange={setFilter}
        />
        <OpsSearch value={query} onChange={setQuery} label="Search messages" />
      </OpsToolbar>

      <OpsState
        loading={isLoading}
        error={error?.message}
        onRetry={refetch}
        skeleton={<TableSkeleton rows={3} cols={3} />}
        empty={rows.length === 0}
        emptyTitle={filter === 'draft' ? 'Nothing waiting for approval' : 'No messages here'}
        emptyText={
          filter === 'draft'
            ? 'When orders are short, the Notification Agent drafts a delay notice for each customer. They appear here for you to approve.'
            : undefined
        }
      >
        {canApprove && drafts.length > 0 && (
          <label className="msg-pick-all">
            <input type="checkbox" checked={allPicked} onChange={() => setPicked(allPicked ? new Set() : new Set(drafts.map((m) => m.messageId)))} />
            Select all {drafts.length} drafts
          </label>
        )}

        <ul className="msg-list">
          {rows.map((m) => (
            <li key={m.messageId} className={`msg-item${picked.has(m.messageId) && m.status === 'draft' ? ' is-picked' : ''}`}>
              {canApprove && m.status === 'draft' ? (
                <input
                  type="checkbox"
                  className="msg-check"
                  checked={picked.has(m.messageId)}
                  onChange={() => toggle(m.messageId)}
                  aria-label={`Select message to ${m.customerName ?? 'customer'}`}
                />
              ) : (
                <span className="msg-check-gap" aria-hidden="true" />
              )}
              <div className="msg-main">
                <div className="msg-meta">
                  <strong>{m.customerName ?? 'Customer'}</strong>
                  <span>{m.to}</span>
                  {m.orderNumber &&
                    (canOrders ? <Link to={`/orders/view?id=${m.orderId}`}>{m.orderNumber}</Link> : <span>{m.orderNumber}</span>)}
                  <StatusChip type="message" value={m.status} />
                </div>
                <p className="msg-body">{m.body}</p>
                <p className="msg-foot">
                  WhatsApp · {m.createdBy === 'agent:notification' ? 'drafted by the Notification Agent' : `written by ${m.createdBy}`} ·{' '}
                  {formatDateTime(m.createdAt)}
                  {m.sentAt && <> · sent {formatDateTime(m.sentAt)}</>}
                  {m.error && <span className="msg-error"> · {m.error}</span>}
                </p>
              </div>
              {canCancel && m.status === 'draft' && (
                <div className="msg-actions">
                  <ConfirmAction
                    label="Cancel"
                    question="Cancel this message?"
                    yes="Cancel it"
                    className="btn btn-quiet btn-small"
                    onConfirm={() => cancel(m)}
                    disabled={busy}
                  />
                </div>
              )}
            </li>
          ))}
        </ul>
      </OpsState>
    </AppShell>
  )
}
