# Step 2: ticket 04, join a session by session code or session URL

Ticket: `tickets/2026-12-15-1230/04-join-a-session-by-session-code-or-session-url/ticket.md`
Branch: `ticket/04-join-session`

## Context

Ticket 03 lets one player create a session, but nobody else can get in. Ticket 04 adds the two ways in: typing the four-digit code on the join screen (WF-02), or following the session URL. Joining gives the player a generated identity and a resume credential (ADR 9). A device that already holds a credential for the session is restored instead of joining twice. Joining during a round makes the player a waiting player; rounds don't exist until ticket 10, so this step builds the rule and a minimal late-joiner screen (WF-09).

## Decisions for you to review

1. **Joining by code takes two steps, sharing the URL path.**
   - First, `POST /api/sessions/resolve { code }` turns the code into a session ID. This step creates no membership.
   - Then the client follows the same path as joining by URL: if the device already holds a credential for that session, it goes straight to the lobby (Scenario 7). Otherwise it calls `POST /api/sessions/:id/join`.
   - This keeps one join path for both entry routes. It also lets the device find its own credential before anything is created, which a single "join by code" request couldn't do.
2. **Joining is idempotent per request, like creating.** Each Join tap sends a random `requestId`. A repeat with the same ID returns the same player and credential until that player first connects, so a double tap or a retry after a lost response never creates a phantom player.
3. **The code field is one input styled as four cells.** WF-02 and the visual spec show four boxes. A single `<input inputmode="numeric">` drawn as four cells keeps native paste (Scenario 16), the numeric keyboard (Scenario 15) and screen-reader labelling simple. Four separate inputs would need custom paste and focus handling.
4. **Proposed error wording.** No document defines these messages, so please approve or change them:

| Case | Message |
|---|---|
| Empty (Scenarios 10, 27) | "Enter your four-digit session code." |
| Fewer than 4 digits (12, 28) | "The session code must be 4 digits." |
| More than 4 digits pasted (13, 29) | "Session codes are only 4 digits. We kept the first 4." |
| No active session uses the code (9, 21) | "No active session uses that code. Check it and try again." |
| Session has ended (9, 21) | "That session has ended." |
| Session full | "That session is full." |
| Network failure (22) | "Couldn't connect. Check your connection and try again." |
| Session URL not available (23, 24) | Heading "This session isn't available", text "It may have ended or expired.", button "Back to start" |

5. **The 12-player limit is enforced.** It is an agreed default, not in the ticket. A join beyond it is refused with "That session is full."
6. **Minimal late-joiner screen.** It uses the WF-09 copy: "You're in!", the player's handle and icon, "A round is in progress" and "You join when the next round begins." Ticket 15 completes the screen, adding the round number, identity editing and leaving.

## Changes

**Game rules (`src/game/`):**
- Players gain `membership: 'active' | 'waiting'`.
- `addPlayer(state, newPlayer, now)` makes the player waiting in the countdown, clues and voting phases, and active otherwise. It refuses with an error result when the session has ended or already holds 12 players.
- `generateIdentity` is given every existing handle, so handles stay unique.
- The projection adds `membership` to each player.

**Worker (`src/worker/`):**
- `POST /api/sessions/resolve { code }`:
  - Validates the code and returns `400` with `{ error }`: `required`, `not-digits`, `too-short` or `too-long` (Scenarios 10–13).
  - Looks the code up in the registry. Returns `404` if no session uses it, otherwise `{ sessionId }`.
- `POST /api/sessions/:id/join { requestId }`:
  - Returns `201` with `{ sessionId, code, playerId, credential, url }`.
  - Returns `404` if the session doesn't exist, `410` if it has ended and `409` if it is full.
- `Session` Durable Object:
  - Adds `join(requestId)`.
  - `create()` and `join()` share one "issue a player" routine: generate the identity, issue the credential and store its hash.
  - The single stored creation result becomes a map of pending results by `requestId`. Each entry is deleted on that player's first hello.

**Client (`src/client/`):**
- `JoinPage` (WF-02) gains its behaviour:
  - Strips non-digits as the player types or pastes (Scenario 26). Leading zeros are kept.
  - Validates on submit, leaving the Join button enabled so that an error can appear (Scenarios 27–29).
  - Shows errors inline in a `role="alert"` element linked to the field with `aria-describedby` and `aria-invalid` (Scenario 30).
  - Keeps the entered code after a failure, so the player can submit again (Scenarios 21, 22).
- `LobbyPage`, opened without a credential, now joins automatically (Scenario 18). It shows the "This session isn't available" screen for `404` or `410`, and a Retry option for network failures.
- A minimal `WaitingScreen` (WF-09) appears when the viewer's membership is `waiting`.
- `api.ts` gains `resolveCode` and `joinSession`, which return typed errors.

## Verification

| Scenario | Check |
|---|---|
| 1, 2, 4, 5, 8 | Worker tests: joining by URL adds an active player with a unique generated handle, score 0 and a working credential. A second device becomes a separate player even if the handles match. |
| 3 | Worker test: a session holding code `0042` resolves from `"0042"`. The test seeds the registry directly. |
| 6 | Game test: `addPlayer` in the clues phase makes a waiting player. Worker test: not possible until rounds exist; ticket 10 adds it. |
| 7 | Client test: entering the code of a session the device already belongs to goes to the lobby without calling join. |
| 9 | Worker tests: an unknown code returns 404; joining an ended session returns 410. The test sets the ended phase in storage with `runInDurableObject`, so production code has no test hooks. |
| 10–13 | Worker tests for each `400` error code. |
| Idempotency | Worker test: the same `requestId` returns the same player; after that player connects, the request is refused. |
| 14–17, 21, 22, 25–31 | Client tests: the field, Join and Back; digits-only filtering; paste trimmed to 4 with its message; each validation message; inline errors that keep the code; Back to the landing screen; `role="alert"` errors. |
| 18, 20, 23, 24 | Client tests: a URL without a credential joins and stores the credential; 404 shows the unavailable screen; Back to start goes to the landing screen. |
| 19 | Client test: the waiting screen shows no round information. |
| 15, 16, 31 | Manual check on the preview: numeric keyboard on a phone, pasting a code, keyboard use with visible focus. |

Then run `npm run check`, a two-device check on the preview (one device creates, the other joins by code, then a third joins by URL), and a production tail after the merge.
