# Step 1: ticket 03, create a session from the landing screen

Ticket: `tickets/2026-12-15-1230/03-create-a-session-from-the-landing-screen/ticket.md`
Branch: `ticket/03-create-session`

## Context

Step 0 proved the live connection, using anonymous "browsers" and a temporary test button. Ticket 03 replaces both with the real thing:

- The landing screen (WF-01).
- A session with an owner, a four-digit session code and a shareable URL.
- A generated identity and a resume credential for the player who starts it.

This step also adds the registry Durable Object (ADR 5) and the way a socket proves which player it belongs to. Joining (ticket 04), the full lobby with copy and share (ticket 05) and identity editing (ticket 06) build on these pieces.

## Decisions for you to review

1. **Sockets authenticate with their first message.** Browsers can't set headers on a WebSocket, and a credential in the URL would end up in request logs. So after the socket opens, the client sends `{ type: 'hello', credential }`. The server ignores the socket until a valid `hello` arrives, and closes it if the credential is wrong. The server stores only a SHA-256 hash of each credential. I'd record this as **ADR 9**, because every later ticket relies on it.
2. **Session creation is idempotent per request (Scenario 6).** Each tap on Start generates a random `requestId` on the device. The Worker derives the session's Durable Object from it with `SESSION.idFromName(requestId)`. A repeated request with the same `requestId` reaches the same object, which returns the same session and credential instead of creating a second one. The session ID stays unguessable, because the `requestId` is a random UUID that only the device knows.
3. **How to play needs content.** No document defines it. I'll write a short, read-only summary from the design document: the aim, the roles, one clue per player, voting, the scoring and the clue rules. It is a dismissible overlay. Please review the wording in the PR.
4. **Players without a credential.** Until ticket 04 exists, someone who opens a session URL without a stored credential sees "You're not in this session" and a link home.

## Changes

**Game rules (`src/game/`), all pure:**
- `identity.ts`: about 40 animals, each with an emoji, and about 40 adjectives. `generateIdentity(random, takenHandles)` returns a handle such as "Bemused Panda" (up to 20 characters, unique without regard to case) and the animal's emoji as the icon.
- `session.ts` gains players (`id`, `handle`, `icon`, `score: 0`, `joinedAt`), `ownerId` and `code`, plus `createSession({ sessionId, code, owner })`. Connections now belong to players.
- `projection.ts` sends `{ sessionId, code, phase, revision, you, players: [{ id, handle, icon, score, isOwner, connected }] }`. Credential hashes are kept outside the game state, so a projection can't include them.

**Worker (`src/worker/`):**
- `registry.ts`: a new `Registry` Durable Object, with migration `v2` and a matching `previews` binding.
  - `claim(sessionId)` picks a free random code from 0000–9999 and records it. It is idempotent for the same session.
  - `lookup(code)` and `release(code, sessionId)` are added now for tickets 04 and 21.
- `POST /api/sessions` with `{ requestId }`:
  1. Gets the session object from `idFromName(requestId)`.
  2. Calls `create()`, which claims a code, generates the owner and returns `{ sessionId, code, playerId, credential }`. Calling it again returns the same result.
  3. Returns that result, plus `url` (`/s/<sessionId>`).
- `Session` Durable Object: sockets carry `{ connectionId, playerId | null }`. A `hello` checks the credential hash, binds the socket to the player and sends a snapshot. Sockets that haven't authenticated receive nothing.

**Client (`src/client/`):**
- Routes: `/` (landing, WF-01), `/join` (the WF-02 code entry screen, display only; its behaviour is ticket 04) and `/s/:id` (lobby).
- `LandingPage`:
  - Shows "Misword", "Think fast. Blend in.", Start a session, Join a session and a How to play link.
  - Start is disabled while the request is pending.
  - If the request fails, a `role="alert"` error says the session could not be started, and Start can be tapped again.
- `credentials.ts` stores `{ playerId, credential }` in `localStorage` under `misword:session:<sessionId>` (Scenario 11).
- Minimal lobby: the session code in `type-code` style, the session URL as selectable text, and the player list with "(you)" and an "Owner" tag. Copy link, Share link and Start game belong to ticket 05.
- Remove the Step 0 test button and the "Connected browsers" list.

## Verification

| Scenario | Check |
|---|---|
| 1, 3, 4, 5 | Worker test: `POST /api/sessions` returns an owner, a session ID, a URL without the credential, a generated identity with score 0, and a credential that only works for that session |
| 2 | Worker test: the registry gives 200 sessions 200 distinct four-digit codes; the same session always gets the same code |
| 6 | Worker test: two requests with the same `requestId` return the same session and code |
| Credential rules | Worker test: a wrong credential gets no snapshot and the socket is closed; a credential from session A is rejected by session B |
| Privacy | Game test: the projection parses with no extra keys, and contains no credential or hash |
| Identity | Game test: handles are at most 20 characters, unique without regard to case, and their icons match their animals |
| 7–9, 12–16 | Client tests: the landing controls render; Join opens WF-02; How to play opens and closes, and focus returns to the link; Start is disabled while pending; a failure shows an alert and Start works again; the buttons are native `<button>` elements |
| 10–11 | Client test for credential storage; manual check on the preview URL that Start goes straight to the lobby, with the code and URL shown |

Then run `npm run check` and a manual check on the branch's preview URL. Open the PR as `wintermute77`.
