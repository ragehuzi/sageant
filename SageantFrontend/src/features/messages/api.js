import { apiCall } from '@/shared/lib/apiCall.js'

const MESSAGES = '/api/sageant/messages'

// [{ messageId, orderId, orderNumber, customerName, channel, to (masked), body, status, runId, createdBy, approvedBy, sentAt, createdAt, error }]
export const listMessages = () => apiCall(MESSAGES)
// Approves drafts and sends them (WhatsApp sample mode sends nothing outside). { mode, messages }
export const approveMessages = (messageIds) => apiCall(`${MESSAGES}/approve`, { method: 'POST', body: { messageIds } })
export const cancelMessage = (id) => apiCall(`${MESSAGES}/${id}/cancel`, { method: 'POST' })
