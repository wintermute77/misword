import {
  CLOSE_INVALID_CREDENTIAL,
  CreateSessionRequest,
  JoinSessionRequest,
  sessionPath,
  type JoinSessionResponse,
} from '../shared/protocol.ts'
import { validateCode } from '../shared/session-code.ts'
import { registryFor } from './registry.ts'
import type { IssuedPlayer } from './session.ts'

export { Registry } from './registry.ts'
export { Session } from './session.ts'

// Only /api/* reaches this Worker (see run_worker_first in wrangler.jsonc).
// Everything else is a static asset, or index.html for client-side routes.
export default {
  async fetch(request, env): Promise<Response> {
    const url = new URL(request.url)
    const path = url.pathname

    if (request.method === 'POST' && path === '/api/sessions') {
      return createSession(request, env, url)
    }
    if (request.method === 'POST' && path === '/api/sessions/resolve') {
      return resolveCode(request, env)
    }

    const joinMatch = path.match(/^\/api\/sessions\/([^/]+)\/join$/)
    if (request.method === 'POST' && joinMatch?.[1]) {
      return joinSession(request, env, url, decodeURIComponent(joinMatch[1]))
    }

    const socketMatch = path.match(/^\/api\/sessions\/([^/]+)\/ws$/)
    if (request.method === 'GET' && socketMatch?.[1]) {
      const id = parseSessionId(env, decodeURIComponent(socketMatch[1]))
      if (id) return env.SESSION.get(id).fetch(request)
      if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') {
        return new Response('Session not found', { status: 404 })
      }
      // No session can have this ID. Accept the socket and close it as an invalid credential,
      // which a browser can see; a refused upgrade would look like a network failure (ticket 21).
      const { 0: client, 1: server } = new WebSocketPair()
      server.accept()
      server.close(CLOSE_INVALID_CREDENTIAL, 'Invalid credential')
      return new Response(null, { status: 101, webSocket: client })
    }

    return new Response('Not found', { status: 404 })
  },
} satisfies ExportedHandler<Env>

const apiError = (status: number, error: string) => Response.json({ error }, { status })

const readJson = (request: Request): Promise<unknown> => request.json().catch(() => null)

function entryResponse(issued: IssuedPlayer, url: URL): Response {
  const body: JoinSessionResponse = {
    ...issued,
    url: new URL(sessionPath(issued.sessionId), url.origin).toString(),
  }
  return Response.json(body, { status: 201 })
}

// Ticket 03.
async function createSession(request: Request, env: Env, url: URL): Promise<Response> {
  const body = CreateSessionRequest.safeParse(await readJson(request))
  if (!body.success) return apiError(400, 'invalid-request')

  // The session object is named after the device's random request ID, so a repeated
  // request reaches the same object and gets the same session back (ticket 03, Scenario 6).
  const id = env.SESSION.idFromName(`create:${body.data.requestId}`)
  const issued = await env.SESSION.get(id).create(id.toString(), body.data.requestId)
  if (!issued) return apiError(409, 'used')
  return entryResponse(issued, url)
}

// Ticket 04: turns a session code into a session ID. Creates no membership; the code is not
// authentication, only a way to find the session.
async function resolveCode(request: Request, env: Env): Promise<Response> {
  const body = (await readJson(request)) as { code?: unknown } | null
  const check = validateCode(body?.code)
  if (!check.ok) return apiError(400, check.error)
  const sessionId = await registryFor(env).lookup(check.code)
  if (!sessionId) return apiError(404, 'not-found')
  return Response.json({ sessionId })
}

// Ticket 04: joins a session by its ID, whether found by code or from the session URL.
async function joinSession(
  request: Request,
  env: Env,
  url: URL,
  sessionId: string,
): Promise<Response> {
  const id = parseSessionId(env, sessionId)
  if (!id) return apiError(404, 'not-found')
  const body = JoinSessionRequest.safeParse(await readJson(request))
  if (!body.success) return apiError(400, 'invalid-request')

  const result = await env.SESSION.get(id).join(body.data.requestId)
  if (result.ok) return entryResponse(result.issued, url)
  const status = { 'not-found': 404, ended: 410, full: 409, used: 409 }[result.reason]
  return apiError(status, result.reason)
}

// Anything idFromString rejects cannot be a session.
function parseSessionId(env: Env, value: string): DurableObjectId | null {
  try {
    return env.SESSION.idFromString(value)
  } catch {
    return null
  }
}
