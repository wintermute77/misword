import { SELF } from 'cloudflare:test'
import { expect } from 'vitest'
import { CreateSessionResponse, ServerMessage, type SessionView } from '../shared/protocol.ts'

// Shared helpers for the worker tests. Not imported by production code.

export const LIVE_UPDATE_LIMIT_MS = 1000
export const BASE = 'http://misword.test'

const open: WebSocket[] = []

// Call from afterEach in each test file.
export function closeAllSockets(): void {
  for (const ws of open.splice(0)) ws.close()
}

export const postJson = (path: string, body: unknown) =>
  SELF.fetch(`${BASE}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })

export const postCreate = (requestId: string = crypto.randomUUID()) =>
  postJson('/api/sessions', { requestId })

export async function createSession(requestId?: string): Promise<CreateSessionResponse> {
  const res = await postCreate(requestId)
  expect(res.status).toBe(201)
  return CreateSessionResponse.parse(await res.json())
}

export const postJoin = (sessionId: string, requestId: string = crypto.randomUUID()) =>
  postJson(`/api/sessions/${sessionId}/join`, { requestId })

export async function joinSession(
  sessionId: string,
  requestId?: string,
): Promise<CreateSessionResponse> {
  const res = await postJoin(sessionId, requestId)
  expect(res.status).toBe(201)
  return CreateSessionResponse.parse(await res.json())
}

// A connected test client that sends hello and records every snapshot it receives.
export async function connectAs(sessionId: string, credential: string) {
  const res = await SELF.fetch(`${BASE}/api/sessions/${sessionId}/ws`, {
    headers: { Upgrade: 'websocket' },
  })
  const ws = res.webSocket
  if (!ws) throw new Error(`Expected a WebSocket, got status ${res.status}`)
  ws.accept()
  open.push(ws)

  const views: SessionView[] = []
  const rejections: Array<{ intent: string; reason: string }> = []
  // Replies to intents that carry a requestId: 'accepted', or the refusal reason.
  const replies = new Map<string, string>()
  let closeCode: number | null = null
  const waiters: Array<() => void> = []
  const wake = () => waiters.splice(0).forEach((w) => w())
  ws.addEventListener('message', (event) => {
    const message = ServerMessage.parse(JSON.parse(event.data as string))
    if (message.type === 'snapshot') views.push(message.view)
    else if (message.type === 'accepted') replies.set(message.requestId, 'accepted')
    else if (message.requestId) replies.set(message.requestId, message.reason)
    else rejections.push({ intent: message.intent, reason: message.reason })
    wake()
  })
  ws.addEventListener('close', (event) => {
    closeCode = event.code
    wake()
  })
  ws.send(JSON.stringify({ type: 'hello', credential }))

  async function waitFor<T>(check: () => T | undefined, what: string): Promise<T> {
    const deadline = Date.now() + LIVE_UPDATE_LIMIT_MS
    for (;;) {
      const found = check()
      if (found !== undefined) return found
      const remaining = deadline - Date.now()
      if (remaining <= 0) throw new Error(`Timed out waiting for ${what}`)
      await new Promise<void>((resolve) => {
        waiters.push(resolve)
        setTimeout(resolve, remaining)
      })
    }
  }

  return {
    ws,
    views,
    rejections,
    send: (message: unknown) => ws.send(JSON.stringify(message)),
    replyTo: (requestId: string) =>
      waitFor(() => replies.get(requestId), `a reply to ${requestId}`),
    nextRejection: (after: number) =>
      waitFor(() => rejections[after], `rejection number ${after + 1}`),
    nextViewAfter: (revision: number) =>
      waitFor(() => views.find((v) => v.revision > revision), `a view after ${revision}`),
    closed: () => waitFor(() => closeCode ?? undefined, 'the socket to close'),
  }
}
