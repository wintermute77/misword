import { useEffect, useState } from 'react'
import {
  PING,
  PONG,
  ServerMessage,
  sessionSocketPath,
  type SessionView,
} from '../shared/protocol.ts'
import { nextReconnectDelay } from './reconnect.ts'
import { applySnapshot } from './snapshot.ts'

// Matches the Connection type in UI spec §3.
export type ConnectionStatus = 'connecting' | 'connected' | 'reconnecting' | 'failed'

const HEARTBEAT_INTERVAL_MS = 25_000
// If nothing arrives this long after a ping, treat the socket as dead (common after a phone sleeps).
const HEARTBEAT_TIMEOUT_MS = 10_000

function socketUrl(sessionId: string): string {
  const protocol = location.protocol === 'https:' ? 'wss:' : 'ws:'
  return `${protocol}//${location.host}${sessionSocketPath(sessionId)}`
}

// Keeps a live connection to a session. Every (re)connect receives a full snapshot from the
// server, so the client never has to work out what it missed.
export function useSessionSocket(sessionId: string) {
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
        attempt = 0
        setStatus('connected')
        heartbeatTimer = setInterval(() => {
          ws.send(PING)
          deadTimer = setTimeout(() => ws.close(), HEARTBEAT_TIMEOUT_MS)
        }, HEARTBEAT_INTERVAL_MS)
      })

      ws.addEventListener('message', (event) => {
        clearTimeout(deadTimer)
        if (event.data === PONG) return
        const parsed = ServerMessage.safeParse(JSON.parse(String(event.data)))
        if (!parsed.success) return
        const incoming = parsed.data.view
        setView((current) => applySnapshot(current, incoming))
      })

      ws.addEventListener('close', () => {
        clearTimers()
        if (socket === ws) scheduleReconnect()
      })
    }

    open()
    return () => {
      stopped = true
      clearTimers()
      socket?.close()
    }
  }, [sessionId])

  return { view, status }
}
