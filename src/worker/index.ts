import {
  CreateSessionRequest,
  sessionPath,
  type CreateSessionResponse,
} from '../shared/protocol.ts'

export { Registry } from './registry.ts'
export { Session } from './session.ts'

// Only /api/* reaches this Worker (see run_worker_first in wrangler.jsonc).
// Everything else is a static asset, or index.html for client-side routes.
export default {
  async fetch(request, env): Promise<Response> {
    const url = new URL(request.url)

    if (url.pathname === '/api/sessions' && request.method === 'POST') {
      return createSession(request, env, url)
    }

    const socketMatch = url.pathname.match(/^\/api\/sessions\/([^/]+)\/ws$/)
    if (socketMatch?.[1] && request.method === 'GET') {
      const id = parseSessionId(env, decodeURIComponent(socketMatch[1]))
      if (!id) return new Response('Session not found', { status: 404 })
      return env.SESSION.get(id).fetch(request)
    }

    return new Response('Not found', { status: 404 })
  },
} satisfies ExportedHandler<Env>

async function createSession(request: Request, env: Env, url: URL): Promise<Response> {
  const body = CreateSessionRequest.safeParse(await request.json().catch(() => null))
  if (!body.success) return new Response('Expected { requestId: uuid }', { status: 400 })

  // The session object is named after the device's random request ID, so a repeated
  // request reaches the same object and gets the same session back (ticket 03, Scenario 6).
  const id = env.SESSION.idFromName(`create:${body.data.requestId}`)
  const created = await env.SESSION.get(id).create(id.toString())
  if (!created) return new Response('This request has already been used', { status: 409 })

  const response: CreateSessionResponse = {
    ...created,
    url: new URL(sessionPath(created.sessionId), url.origin).toString(),
  }
  return Response.json(response, { status: 201 })
}

// Anything idFromString rejects cannot be a session.
function parseSessionId(env: Env, value: string): DurableObjectId | null {
  try {
    return env.SESSION.idFromString(value)
  } catch {
    return null
  }
}
