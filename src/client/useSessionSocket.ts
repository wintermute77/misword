import { useEffect, useState } from 'react'
import {
  CLOSE_INVALID_CREDENTIAL,
  PING,
  PONG,
  ServerMessage,
  sessionSocketPath,
  type ClientMessage,
  type SessionView,
} from '../shared/protocol.ts'
import { nextReconnectDelay } from './reconnect.ts'
import { applySnapshot } from './snapshot.ts'

// UI spec §3's Connection states, plus 'rejected' when the server refuses the credential.
export type ConnectionStatus = 'connecting' | 'connected' | 'reconnecting' | 'failed' | 'rejected'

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
        // The first snapshot confirms the credential was accepted.
        attempt = 0
        setStatus('connected')
        const incoming = parsed.data.view
        setView((current) => applySnapshot(current, incoming))
      })

      ws.addEventListener('close', (event) => {
        clearTimers()
        if (socket !== ws) return
        if (event.code === CLOSE_INVALID_CREDENTIAL) {
          stopped = true
          setStatus('rejected')
          return
        }
        scheduleReconnect()
      })
    }

    open()
    return () => {
      stopped = true
      clearTimers()
      socket?.close()
    }
  }, [sessionId, credential])

  return { view, status }
}
