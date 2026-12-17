import { useEffect, useRef } from 'react'
import type { SessionView } from '../shared/protocol.ts'
import { takePendingJoin, track } from './analytics.ts'
import { snapshotEvents } from './analytics-events.ts'
import type { ConnectionStatus } from './useSessionSocket.ts'

// Reports a session's analytics events from its snapshots and connection status (plan 19).
export function useSessionAnalytics(view: SessionView | null, status: ConnectionStatus) {
  const previous = useRef<SessionView | null>(null)
  // How the current loss of connection began, while it lasts.
  const outage = useRef<'drop' | 'failure' | null>(null)

  useEffect(() => {
    if (!view || view === previous.current) return
    const prev = previous.current
    previous.current = view
    // The first snapshot after joining says whether the player joined as active or waiting.
    if (!prev) {
      const method = takePendingJoin()
      const me = view.players.find((p) => p.id === view.you)
      if (method && me && me.membership !== 'departed') {
        track({ event: 'session_join', method, joined_as: me.membership })
      }
    }
    for (const entry of snapshotEvents(prev, view)) track(entry)
  }, [view])

  useEffect(() => {
    if (status === 'reconnecting') outage.current ??= 'drop'
    else if (status === 'failed') outage.current = 'failure'
    else if (status === 'connected' && outage.current) {
      track({ event: 'reconnect', after: outage.current })
      outage.current = null
    }
  }, [status])
}
