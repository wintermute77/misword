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
| `adr/` | Architecture Decision Records. `adr/README.md` is the index | Governs architecture and stack |
| `plan/` | Reviewed plan for each step, `NN-slug.md` | Records what was agreed before each piece of work |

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
## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Vite dev server with the Worker and Durable Objects in workerd. Listens on the LAN, so phones can connect. |
| `npm run check` | Typecheck, oxlint, Prettier check and all tests. Run this before every PR. |
| `npm test -- --project game` | One Vitest project: `game` (pure rules, Node), `worker` (workerd) or `client` (jsdom) |
| `npm run format` | Prettier on the code. Markdown and documents are excluded. |
| `npm run types` | Regenerate `worker-configuration.d.ts` (gitignored) after changing `wrangler.jsonc` |

Production logs: a read-only API token (Workers Metadata Read-Only, scoped to the `misword` Worker) is in the macOS Keychain. Run it outside the sandbox:

```
CLOUDFLARE_API_TOKEN=$(security find-generic-password -s misword-cloudflare-logs -w) \
CLOUDFLARE_ACCOUNT_ID=1a12898d4649c9001b3e423769c71a8a npx wrangler tail misword --format json
```

This tails production only. `wrangler tail` can't reach branch previews, and it shows only live logs, not past ones.

Code layout: `src/client` (React), `src/worker` (Worker and Durable Objects), `src/game` (pure rules, no `cloudflare:*` imports), `src/shared` (protocol types and zod schemas). Tests sit next to the code as `*.test.ts(x)`.

## Development process

We work through the tickets in `tickets/2026-12-15-1230/` roughly in their numbered order. Epics (01, 07, 16) only group tickets.

1. **Plan.** Write the plan for each ticket, or each sub-task, to `plan/NN-slug.md`, numbered by step. The user reviews it before any code is written.
2. **Build.** Work on a branch named `ticket/NN-slug`. Write the game rules test-first.
3. **Verify.** Run `npm run check`, then a local run with three or more browser players. For UI work, also check the branch's preview URL.
4. **PR.** The PR description maps each acceptance criterion to the test or check that covers it. The user reviews and merges; Claude never merges.
5. **Close out.** Update the ticket's status in `tickets/2026-12-15-1230/session.md`. If the work made an architectural decision, add an ADR.

Git and GitHub mechanics:
- Run pushes outside the sandbox, because the credential helper reads the keychain.
- Create PRs as `wintermute77`: `GH_TOKEN=$(gh auth token --user wintermute77) gh pr create …`. The active `gh` account is normally `ekinoben`.

## Agreed defaults

These values were agreed on 2026-12-15. They fill the open parameters in UI spec §11.

| Parameter | Value |
|---|---|
| Item `difficulty` column | Ignored by the game; kept in the data |
| Owner-transfer grace period | 60 seconds |
| A disconnected player counts as permanently gone after | 2 minutes |
| Session expiry | 24 hours after the last activity; 1 hour after the session ends |
| Generated handles | Adjective + animal ("Bemused Panda"), up to 20 characters |
| Player icons | The emoji of the handle's animal. If a player renames themselves, their icon stays the same. |
| Maximum players per session | 12 |
| Fonts | Self-hosted through Fontsource |
| Supported browsers | Current iOS Safari and Android Chrome; desktop browsers stay usable |

## Architecture decisions

- Architectural decisions live in `adr/` as Nygard-style ADRs, and `adr/README.md` indexes them. An architectural decision is about hosting, framework, storage, transport, deployment, or a pattern the whole codebase follows.
- Before making or changing an architectural choice, check the existing ADRs. Record a new decision as a new ADR, and add it to the index.
- Never edit the decision in an accepted ADR. Write a new ADR, and mark the old one `Superseded by NNNN`.

## Tech stack

The reasons for each choice are in the ADRs; this is the summary for coding.

- **Hosting (ADR 2):** Cloudflare Workers Free plan, with a target cost of £0. Flag anything that would add a running cost before adding it.
- **Frontend (ADR 3):** Vite + React + TypeScript SPA, served as static assets by the same Worker. The Cloudflare Vite plugin runs everything locally in workerd.
- **Real time (ADR 4):** one Durable Object per session, written directly against the WebSocket Hibernation API.
  - Memory is empty after hibernation. Persist state in SQLite or in socket attachments, and treat in-memory state as a cache.
  - Every deploy drops all sockets, so clients must reconnect and resync from a snapshot.
  - An object has one alarm at a time, so schedule the earliest pending deadline.
- **Session codes (ADR 5):** a singleton registry Durable Object (`src/worker/registry.ts`). Never use KV for codes.
- **Player identity (ADR 9):** each socket's first message is `hello` with the player's resume credential. The server stores only credential hashes, outside the game state. Session creation is idempotent per device `requestId` (`idFromName`).
- **Storage (ADR 6):** Durable Object SQLite only. `data/items.csv` is bundled into the Worker at build time.
- **Game rules (ADR 7):** pure functions with no Cloudflare imports. Randomness and time are passed in. Testing uses Vitest, with the Workers test pool for the Durable Objects.
- **Deployment (ADR 8):** Workers Builds. A push to `main` deploys; other branches get preview URLs.
