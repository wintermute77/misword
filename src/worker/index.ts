export { Session } from './session.ts'

// Only /api/* reaches this Worker (see run_worker_first in wrangler.jsonc).
// Everything else is a static asset, or index.html for client-side routes.
export default {
  async fetch(request, env): Promise<Response> {
    const url = new URL(request.url)

    if (url.pathname === '/api/sessions' && request.method === 'POST') {
      // Temporary: ticket 03 adds the session code, the session owner and player identity.
      const id = env.SESSION.newUniqueId()
      const sessionId = id.toString()
      await env.SESSION.get(id).init(sessionId)
      return Response.json({ sessionId }, { status: 201 })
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

// Session IDs come from newUniqueId(), so anything idFromString rejects cannot be a session.
function parseSessionId(env: Env, value: string): DurableObjectId | null {
  try {
    return env.SESSION.idFromString(value)
  } catch {
    return null
  }
}
