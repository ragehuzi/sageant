import { request } from './http.js'
import { authHeader } from './session.js'

// Where the Sageant agent (agents/server.py) lives.
// Empty VITE_AGENT_URL: this site's /agent (Vite proxy in dev, a host rewrite when deployed).
// Otherwise the agent's full address (it must allow this site in AGENT_ALLOWED_ORIGINS).
const AGENT_BASE = (import.meta.env.VITE_AGENT_URL || `${window.location.origin}/agent`).replace(/\/$/, '')

// The agent refuses chats longer than this, so only the latest messages are sent.
const MAX_MESSAGES = 40

// Send the chat so far; the agent answers as the signed-in person (their own token).
export async function askAgent(messages) {
  const data = await request(`${AGENT_BASE}/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeader() },
    body: JSON.stringify({ messages: messages.slice(-MAX_MESSAGES) }),
  })
  return data?.reply ?? ''
}
