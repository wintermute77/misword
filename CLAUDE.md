# Misword

Mobile-browser party game for co-located players (word association, deduction and bluffing). Personal side project: keep running costs near zero, and favour clean architecture over scale.

## Where things are

| Path | What it is | Authority |
|---|---|---|
| `docs/Design-Document.md` | Game rules, scoring, guesser weighting, lifecycle, privacy rules | Governs gameplay |
| `docs/misword-ui-state-spec.md` | Screens (WF-01–WF-13), state model, transition table, visibility matrix, AC-01–AC-24 | Governs UI behaviour; §11 lists prototype decisions it made |
| `docs/misword-wireframes.{svg,pdf}` | Static wireframes (same content in two formats) | Illustrative only; wording in them is agreed copy |
| `design/misword_ui_specifications.md` | Visual system: "Late Night Broadsheet", type scale, component states | Visual design |
| `design/misword.css` | Design tokens as CSS custom properties | Source for the styling tokens |
| `data/items.csv` | 199 curated item sets: `category,difficulty,item_1..item_5` | Item bank for the game |
| `data/prompt-*.md` | Prompts used to generate and adversarially evaluate item sets | Reference only, not used at runtime |
| `tickets/2026-12-15-1230/` | 21 refined tickets in three Epics (01 Joining and lobby, 07 Round gameplay, 16 Session control and recovery). `session.md` is the index; `input.md` has the Product Owner decisions | Acceptance criteria per feature |
| `.claude/ticket-framework.md` | Terminology overrides for the ticket framework | |

When documents disagree, ticket acceptance criteria (refined later) win over the UI spec, and the UI spec wins over the design document on interface behaviour. The design document wins on game rules.

## Terminology (use exactly these)

player, session owner (not host or admin), guesser (not imposter or spy), insider, waiting player (not late joiner or spectator), item set, target item, session code (four digits, keep leading zeros).

## Invariants that shape the code

- **Server is authoritative.** Clients send intents; the server validates role, phase and revision, and rejects stale or duplicate requests. Never compute authoritative scores on the client.
- **Per-player projections.** Each client receives only what its role and the phase allow. The guesser never receives the target ID before reveal. Insiders never receive the guesser's identity before reveal. Votes stay private until voting closes. Waiting players get no round data. The session owner gets no extra secrets. Test this at the payload level (AC-05, AC-06), not in the UI.
- **Role parity in the UI.** Insider and guesser screens must have identical layout geometry during clues and voting. No role text in the top bar. Screen readers must not read the role or target aloud by default.
- **Atomic, idempotent transitions.** Starting a round, closing voting, scoring and voiding each happen exactly once (AC-01, AC-10, AC-19).
- **The countdown uses a server deadline**, not client timers.
- **Identity.** A server-issued resume credential per player per session is stored in the browser. The public player ID never authorises anything. The share URL carries only the unguessable session ID.

## Git

- Remote: `origin` → `https://wintermute77@github.com/wintermute77/misword.git`. A repo-local credential helper replaces the keychain for github.com and returns `gh auth token --user wintermute77`. That works whichever `gh` account is active (normally `ekinoben`). `gh auth git-credential` can't be used here, because it only serves the active account. SSH to GitHub is blocked on this network. The token has no `workflow` scope, so pushing `.github/workflows/` files would need `gh auth refresh -s workflow` for `wintermute77`.
- Local identity for this repo only: the `wintermute77` noreply email. Do not change the global config.
## Tech stack

Agreed 2026-12-15. Target cost: £0 on the Workers Free plan. Flag anything that would add a running cost before adding it.

- **Frontend:** Vite + React + TypeScript SPA, served as static assets by the same Worker. We chose this over Next.js because the app is client-only and the logic lives in the backend.
- **Backend:** one Worker with the Cloudflare Vite plugin (runs workerd locally).
- **Real time:** one Durable Object per session, written directly against the WebSocket Hibernation API (no PartyServer). It sends each player their own projection.
  - After hibernation the object's memory is empty. Persist state in Durable Object SQLite or in socket attachments, and treat in-memory state as a cache.
  - Use alarms for the countdown deadline, disconnect grace, owner-transfer grace and session expiry.
  - Every deploy restarts Durable Objects and drops sockets, so clients must reconnect and resync.
- **Session codes:** a singleton registry Durable Object maps the four-digit code to the session ID and guarantees uniqueness. Do not use KV for this, because it is eventually consistent.
- **Storage:** Durable Object SQLite only. No D1 or KV. Item sets are bundled from `data/items.csv` at build time.
- **Game logic:** pure functions (`state + intent → state + per-player projections`), kept separate from the Durable Object plumbing and unit-tested on their own.
- **Testing:** Vitest with the Workers test pool.
- **Deployment:** Workers Builds (Cloudflare's GitHub integration) on the personal Cloudflare account. Pushes to `main` deploy; branches get preview URLs.
