import { CreateSessionResponse } from '../shared/protocol.ts'

// Starts a session. Pass the same requestId when retrying, so that a request which reached the
// server before failing on the way back returns the same session instead of creating another.
export async function createSession(requestId: string): Promise<CreateSessionResponse> {
  const res = await fetch('/api/sessions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ requestId }),
  })
  if (!res.ok) throw new Error(`Could not create a session: HTTP ${res.status}`)
  return CreateSessionResponse.parse(await res.json())
}
