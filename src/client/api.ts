import {
  ApiError,
  CreateSessionResponse,
  JoinSessionResponse,
  ResolveCodeResponse,
} from '../shared/protocol.ts'

// API calls. Errors come back as the server's error code (such as 'not-found'), or 'network'
// when the request didn't complete.

export type ApiResult<T> = { ok: true; data: T } | { ok: false; error: string }

async function post<T>(
  path: string,
  body: unknown,
  parse: (data: unknown) => T,
): Promise<ApiResult<T>> {
  let res: Response
  try {
    res = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
  } catch {
    return { ok: false, error: 'network' }
  }
  const data: unknown = await res.json().catch(() => null)
  if (res.ok) {
    try {
      return { ok: true, data: parse(data) }
    } catch {
      return { ok: false, error: 'network' }
    }
  }
  const error = ApiError.safeParse(data)
  return { ok: false, error: error.success ? error.data.error : 'network' }
}

// Starts a session. Pass the same requestId when retrying, so that a request which reached the
// server before failing on the way back returns the same session instead of creating another.
export async function createSession(requestId: string): Promise<CreateSessionResponse> {
  const result = await post('/api/sessions', { requestId }, (d) => CreateSessionResponse.parse(d))
  if (!result.ok) throw new Error(`Could not create a session: ${result.error}`)
  return result.data
}

export const resolveCode = (code: string) =>
  post('/api/sessions/resolve', { code }, (d) => ResolveCodeResponse.parse(d))

// Same idempotency rule as createSession: reuse the requestId when retrying.
export const joinSession = (sessionId: string, requestId: string) =>
  post(`/api/sessions/${encodeURIComponent(sessionId)}/join`, { requestId }, (d) =>
    JoinSessionResponse.parse(d),
  )
