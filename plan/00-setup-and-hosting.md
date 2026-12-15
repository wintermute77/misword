# Step 0: project setup, ticket 02 (hosting and live updates) and the process

## Context

The repo has the specs, the ADRs, `CLAUDE.md` and 21 refined tickets, but no code. Before the feature tickets can start, we need these things:

- A project that runs locally and deploys, following ADRs 2–8.
- The live-update path from ticket 02, so that a change on the server reaches every connected browser within a second.
- The agreed development process and defaults, written down where future sessions will find them.

We pull basic automatic reconnection forward from ticket 21, because every deploy drops all sockets (ADR 4). The resume credential stays with tickets 03 and 04, where players first get an identity.

**Outcome:** a live `workers.dev` URL. Opening it in several browsers shows a live list of the connected browsers, which updates within a second. Every push to `main` deploys.

## 1. Record the process and defaults (first commit)

- Copy this plan to `plan/00-setup-and-hosting.md`. From now on, each step's plan lives in `plan/NN-slug.md`, numbered by step.
- Add a **Development process** section to `CLAUDE.md`:
  - Plan each ticket (or sub-task) into `plan/`. The user reviews the plan before any code is written.
  - Work on a branch named `ticket/NN-slug`. Write the rules test-first.
  - Verify with typecheck, lint, tests and a local run with three or more browser players.
  - Open a PR that maps each acceptance criterion to its check. The user merges; Claude never merges.
  - Close out: update the ticket's status in `tickets/2026-12-15-1230/session.md`, and add an ADR if the work made an architectural decision.
  - Create PRs as `wintermute77`: `GH_TOKEN=$(gh auth token --user wintermute77) gh pr create …`. Pushes need to run outside the sandbox, because the credential helper reads the keychain.
- Add an **Agreed defaults** section to `CLAUDE.md`:
  - Ignore the item `difficulty` column, but keep it in the data.
  - Owner-transfer grace period: 60 seconds.
  - A disconnected player counts as permanently gone after 2 minutes.
  - Sessions expire 24 hours after the last activity, or 1 hour after the session ends.
  - Handles are an adjective plus an animal ("Bemused Panda"), up to 20 characters. Each player's icon is the emoji of their animal; if the player renames themselves, the icon stays as it is.
  - Maximum 12 players per session.
  - Self-hosted fonts through Fontsource.
  - Supported browsers: current iOS Safari and Android Chrome. Desktop browsers stay usable.
- Add a **Commands** section to `CLAUDE.md` after scaffolding (step 2).

## 2. Scaffold the project

- Generate the official template in the scratchpad with `npm create cloudflare@latest -- misword --framework=react`, then copy the useful parts into the repo. We use npm.
- Arrange the code by layer (ADR 7):

| Path | Contents |
|---|---|
| `src/client/` | React app: `main.tsx`, `App.tsx` and simple routing for `/` and `/s/:id` |
| `src/worker/index.ts` | Worker entry: routes `/api/*` and WebSocket upgrades, and serves the SPA for everything else |
| `src/worker/session.ts` | The `Session` Durable Object |
| `src/game/` | Pure rules, with no `cloudflare:*` imports. Step 0 needs only the projection function |
| `src/shared/protocol.ts` | Message types and zod schemas for client↔server messages |

- In `wrangler.jsonc`:
  - Name the Worker `misword`, and set `compatibility_date` to 2026-12-15.
  - Add the `SESSION` binding to the `Session` class, with a migration `v1` that lists `new_sqlite_classes: ["Session"]`.
  - Set `assets.not_found_handling: "single-page-application"`, and `run_worker_first: ["/api/*"]`.
- Leave the registry Durable Object (ADR 5) to ticket 03, which first needs it. Adding it then is a second migration (`v2`), which is normal practice.
- Styling: import the tokens from `design/misword.css` (one source for them) and add the Fontsource packages for Fraunces, Plus Jakarta Sans and JetBrains Mono. Build a minimal page with the broadsheet look.
- Tooling: strict TypeScript, ESLint (from the template), Prettier, and a `.nvmrc` with Node 24.
- Vitest projects:
  - `game`: plain Node.
  - `worker`: `@cloudflare/vitest-pool-workers`.
  - `client`: jsdom with React Testing Library.
- npm scripts: `dev` (which runs `vite --host`, so phones on the LAN can connect), `build`, `typecheck`, `lint`, `test`, and `check` (which runs typecheck, lint and test).

## 3. Live updates (ticket 02)

**Server:**
- `POST /api/sessions` creates a session with `SESSION.newUniqueId()` and returns its ID. Tickets 03 and 04 later add the session code, the owner and the generated identities to this endpoint.
- `GET /api/sessions/:id/ws` upgrades to a WebSocket and forwards it to the `Session` Durable Object.
- The `Session` Durable Object:
  - Accepts sockets with `ctx.acceptWebSocket`, and stores a connection ID in each socket's attachment.
  - Keeps `{ revision, connections }` in SQLite through `ctx.storage`.
  - On every connect or disconnect, increments `revision` and sends each socket its own projection.
  - Uses `setWebSocketAutoResponse("ping", "pong")` for keep-alive, which doesn't wake the object.
- `src/game/projection.ts` has `projectFor(state, viewerId)`, which builds one player's view. The Durable Object never sends raw state. This is the pattern for ticket 02's Scenario 2. It becomes meaningful once secrets exist in tickets 10 and 11.

**Client:**
- The `useSessionSocket` hook:
  - Connects to the session's WebSocket.
  - Applies only snapshots whose `revision` is higher than the last one it applied.
  - Reconnects automatically with backoff. On reconnect, the server sends a full snapshot.
  - Exposes the connection status, so ticket 21 can add its banner.
- The Learning style asks for one piece of code from the user. I'll leave the backoff schedule `nextReconnectDelay(attempt)` as a `TODO(human)` for you to write.
- A `LiveAnnouncer` component uses a polite `aria-live` region to announce phase changes (Scenario 7). Scenario 8 (screen readers must not read the role or target) can't be checked until tickets 11 and 12 add roles. Those tickets will add the test.
- The page `/s/:id` shows the session's phase ("lobby") and the live list of connected browsers. The landing page has a temporary "Create test session" button, which ticket 03 replaces with the real landing page.

## 4. Deployment (ADR 8)

These steps need you, in the Cloudflare dashboard:
1. Go to Workers & Pages → Create → Import a repository, and authorise the Cloudflare GitHub app on `wintermute77/misword`.
2. Set the build command to `npm run check && npm run build` and the deploy command to `npx wrangler deploy`. Leave non-production branch builds on, so branches get preview URLs.

I'll write the exact values in the PR description.

## Verification

- **Automated (`npm run check`):**
  - `game`: each viewer's projection marks only that viewer as "you"; the projection contains nothing beyond the declared view type.
  - `worker` (vitest-pool-workers): open three WebSockets to one session; when the third connects, the first two each receive a snapshot with a higher revision within 1,000 ms (Scenarios 1, 2 and 6). A closed socket triggers a new snapshot for the others.
  - `client`: `LiveAnnouncer` announces a phase change; the socket hook ignores a snapshot with a stale revision.
- **Manual, local:** run `npm run dev`. Open one session in three browser tabs and on a phone on the LAN. Check that the list updates on every device as tabs open and close (Scenarios 3, 4 and 5). Restart the dev server and check that every client reconnects on its own.
- **Manual, deployed:** after Workers Builds is connected, repeat the multi-device check on the PR's preview URL, and then on production after the merge. Check that pushing a change reconnects the open clients.
- **Close out:** set ticket 02 to done in `session.md`. Open the PR as `wintermute77`, and you merge it.
