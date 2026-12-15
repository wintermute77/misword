import { DurableObject } from 'cloudflare:workers'

const CODE_COUNT = 10_000
const RANDOM_ATTEMPTS = 50

const formatCode = (n: number) => String(n).padStart(4, '0')

// The single registry of active session codes (ADR 5). One instance, reached by a fixed name.
// SQLite calls are synchronous and the object handles one event at a time, so each method is
// atomic: two sessions can never claim the same code.
export class Registry extends DurableObject<Env> {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env)
    ctx.storage.sql.exec(`
      CREATE TABLE IF NOT EXISTS codes (
        code TEXT PRIMARY KEY,
        session_id TEXT NOT NULL UNIQUE,
        claimed_at INTEGER NOT NULL
      )
    `)
  }

  // Returns the session's code, claiming a free one if it has none. Idempotent per session.
  claim(sessionId: string): string {
    const sql = this.ctx.storage.sql
    const existing = sql
      .exec<{ code: string }>('SELECT code FROM codes WHERE session_id = ?', sessionId)
      .toArray()[0]
    if (existing) return existing.code

    const tryCode = (code: string): boolean =>
      sql.exec('INSERT OR IGNORE INTO codes VALUES (?, ?, ?)', code, sessionId, Date.now())
        .rowsWritten > 0

    for (let i = 0; i < RANDOM_ATTEMPTS; i++) {
      const code = formatCode(crypto.getRandomValues(new Uint32Array(1))[0]! % CODE_COUNT)
      if (tryCode(code)) return code
    }
    // Nearly full: take the first free code. "No code available" is out of scope (ticket 03).
    for (let n = 0; n < CODE_COUNT; n++) {
      if (tryCode(formatCode(n))) return formatCode(n)
    }
    throw new Error('No session code is available')
  }

  lookup(code: string): string | null {
    const row = this.ctx.storage.sql
      .exec<{ session_id: string }>('SELECT session_id FROM codes WHERE code = ?', code)
      .toArray()[0]
    return row?.session_id ?? null
  }

  // Frees a code when its session expires (ticket 21). Only the owning session can release it.
  release(code: string, sessionId: string): void {
    this.ctx.storage.sql.exec(
      'DELETE FROM codes WHERE code = ? AND session_id = ?',
      code,
      sessionId,
    )
  }
}

export const registryFor = (env: Env) => env.REGISTRY.getByName('registry')
