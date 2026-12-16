import { useCallback, useEffect, useRef, useState } from 'react'
import {
  CLOSE_INVALID_CREDENTIAL,
  CLOSE_LEFT,
  PING,
  PONG,
  ServerMessage,
  sessionSocketPath,
  type ClientMessage,
  type SessionView,
} from '../shared/protocol.ts'
import { nextReconnectDelay } from './reconnect.ts'
import { applySnapshot } from './snapshot.ts'

// UI spec §3's Connection states, plus 'rejected' when the server refuses the credential, and
// 'left' when the player has left the session (ticket 15).
export type ConnectionStatus =
  'connecting' | 'connected' | 'reconnecting' | 'failed' | 'rejected' | 'left'

// How long to wait for the reply to a request before treating it as failed (ticket 06).
export const REQUEST_TIMEOUT_MS = 5000

// The reply to an intent sent with request(): accepted, the server's refusal reason, or
// 'network' when there was no connection or no reply in time.
export type RequestResult = { ok: true } | { ok: false; reason: string }

const HEARTBEAT_INTERVAL_MS = 25_000
// If nothing arrives this long after a ping, treat the socket as dead (common after a phone sleeps).
const HEARTBEAT_TIMEOUT_MS = 10_000

function socketUrl(sessionId: string): string {
  const protocol = location.protocol === 'https:' ? 'wss:' : 'ws:'
  return `${protocol}//${location.host}${sessionSocketPath(sessionId)}`
}

// Keeps a live, authenticated connection to a session. Every (re)connect sends the credential
// in a hello message (ADR 9) and receives a full snapshot, so the client never has to work
// out what it missed.
export function useSessionSocket(sessionId: string, credential: string) {
  const [view, setView] = useState<SessionView | null>(null)
  const [status, setStatus] = useState<ConnectionStatus>('connecting')
  // Server clock minus this device's clock, from the latest snapshot, for showing deadlines.
  const [clockOffset, setClockOffset] = useState(0)
  const live = useRef<WebSocket | null>(null)
  const pending = useRef(new Map<string, (result: RequestResult) => void>())
  // Starts a fresh set of attempts at once (ticket 21). Set by the effect below.
  const reconnectNow = useRef<() => void>(() => {})

  useEffect(() => {
    let socket: WebSocket | null = null
    let attempt = 0
    let stopped = false
    let retryTimer: ReturnType<typeof setTimeout> | undefined
    let heartbeatTimer: ReturnType<typeof setInterval> | undefined
    let deadTimer: ReturnType<typeof setTimeout> | undefined

    const clearTimers = () => {
      clearTimeout(retryTimer)
      clearInterval(heartbeatTimer)
      clearTimeout(deadTimer)
    }

    const scheduleReconnect = () => {
      if (stopped) return
      attempt += 1
      const delay = nextReconnectDelay(attempt)
      if (delay === null) {
        setStatus('failed')
        return
      }
      setStatus('reconnecting')
      retryTimer = setTimeout(open, delay)
    }

    function open() {
      const ws = new WebSocket(socketUrl(sessionId))
      socket = ws
      live.current = ws

      ws.addEventListener('open', () => {
        const hello: ClientMessage = { type: 'hello', credential }
        ws.send(JSON.stringify(hello))
        heartbeatTimer = setInterval(() => {
          ws.send(PING)
          deadTimer = setTimeout(() => ws.close(), HEARTBEAT_TIMEOUT_MS)
        }, HEARTBEAT_INTERVAL_MS)
      })

      ws.addEventListener('message', (event) => {
        clearTimeout(deadTimer)
        if (event.data === PONG) return
        let parsed
        try {
          parsed = ServerMessage.safeParse(JSON.parse(String(event.data)))
        } catch {
          return
        }
        if (!parsed.success) return
        const message = parsed.data
        if (message.type === 'accepted' || message.type === 'rejected') {
          // Replies to request(). A refusal without a requestId needs no handling: the server
          // follows it with a fresh snapshot.
          const settle = message.requestId ? pending.current.get(message.requestId) : undefined
          settle?.(
            message.type === 'accepted' ? { ok: true } : { ok: false, reason: message.reason },
          )
          return
        }
        // The first snapshot confirms the credential was accepted.
        attempt = 0
        setStatus('connected')
        const { view: incoming, serverTime } = message
        setClockOffset(serverTime - Date.now())
        setView((current) => applySnapshot(current, incoming))
      })

      ws.addEventListener('close', (event) => {
        clearTimers()
        if (socket !== ws) return
        // No reply can arrive on a closed socket, so no button waits on one (Scenario 18).
        for (const settle of [...pending.current.values()]) settle({ ok: false, reason: 'network' })
        if (event.code === CLOSE_INVALID_CREDENTIAL || event.code === CLOSE_LEFT) {
          stopped = true
          setStatus(event.code === CLOSE_LEFT ? 'left' : 'rejected')
          return
        }
        scheduleReconnect()
      })
    }

    // A fresh set of attempts, for Retry and when the phone comes back to the page or regains its
    // network. A locked phone is the usual reason for a lost connection.
    reconnectNow.current = () => {
      if (stopped || (socket && socket.readyState <= WebSocket.OPEN)) return
      clearTimeout(retryTimer)
      attempt = 0
      setStatus('reconnecting')
      open()
    }
    const onReturn = () => {
      if (document.visibilityState === 'visible') reconnectNow.current()
    }
    document.addEventListener('visibilitychange', onReturn)
    window.addEventListener('online', onReturn)

    open()
    return () => {
      stopped = true
      clearTimers()
      document.removeEventListener('visibilitychange', onReturn)
      window.removeEventListener('online', onReturn)
      socket?.close()
    }
  }, [sessionId, credential])

  // Sends an intent. Returns false when there is no open connection to send it on.
  const send = useCallback((message: ClientMessage) => {
    const ws = live.current
    if (!ws || ws.readyState !== WebSocket.OPEN) return false
    ws.send(JSON.stringify(message))
    return true
  }, [])

  // Sends an intent that carries a requestId, and resolves with the server's reply.
  const request = useCallback(
    (message: Extract<ClientMessage, { requestId: string }>) =>
      new Promise<RequestResult>((resolve) => {
        const timer = setTimeout(() => settle({ ok: false, reason: 'network' }), REQUEST_TIMEOUT_MS)
        function settle(result: RequestResult) {
          clearTimeout(timer)
          pending.current.delete(message.requestId)
          resolve(result)
        }
        pending.current.set(message.requestId, settle)
        if (!send(message)) settle({ ok: false, reason: 'network' })
      }),
    [send],
  )

  const retry = useCallback(() => reconnectNow.current(), [])

  return { view, status, send, request, clockOffset, retry }
}
