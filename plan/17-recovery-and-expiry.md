# Step 17: ticket 21, recovery and expiry

## Context

Ticket 21 closes Epic 16. Much of it already holds from earlier tickets:

- Credentials, restoring the same player, and new players by URL (Scenarios 1–4, 14, 15): tickets 03 and 04.
- A confirmed vote stays locked after a refresh (Scenario 16): the projection sends confirmed choices (ticket 12).
- A disconnected player stays in the round (Scenario 5), and a former owner returns as an ordinary player (Scenario 9): ticket 19.
- The lobby's "Disconnected" status (Scenario 23): ticket 04.
- Automatic reconnection with backoff: step 0. The 8 attempts take about 45 seconds.

The new work is in three parts:

1. Treat a disconnection as permanent after 2 minutes during a round.
2. Expire sessions and free their codes.
3. Add the connection banner and the rejected-credential notice to the client.

## Decisions for you to review

1. **A permanent disconnection affects only the round in progress.** The player stays a member, and can come back at any time before the session expires (Scenario 11). After 2 minutes away during a round:
   - A guesser who is gone voids the round (Scenario 8).
   - In voting, insiders who are gone and haven't confirmed no longer hold voting open. Voting closes on its own once every other insider has confirmed, and the missing votes count as missing (Scenario 6). A vote confirmed before the disconnection still counts (Scenario 7).
2. **New wording for a round voided by a lost connection:** "A player lost their connection, so this round has been voided. No points were awarded." The "A player left" text would be wrong here, because the player hasn't left. The ticket doesn't give the wording.
3. **One away time per player.** Each player gets `awaySince`, set when their last socket closes and cleared when they connect. It replaces `ownerAwaySince` from ticket 19, which becomes the owner's own `awaySince`.
4. **Expiry happens on the session's alarm.** A session expires 24 hours after its last change, or 1 hour after it ended. On expiry, the Durable Object closes its sockets, frees its code in the registry, and deletes all of its storage, credentials included. After that, any resume credential is refused and a join gets the existing "not available" answer (Scenarios 10, 12 and 13).
   - Sessions stored before this change start their 24 hours at their next change. Sessions nobody opens again stay in storage. That is a few kilobytes each, at no cost, so I'll leave them.
5. **The banner covers the last screen, which becomes inert.** The screen gets the HTML `inert` attribute, so every button, the menu and any open dialog stop responding. Screen readers then skip the screen and read the banner (Scenarios 17 and 24).
   - After the 8 automatic attempts fail, the banner shows "Unable to reconnect." with Retry and Return home (Scenarios 19 and 20).
   - Retry starts a fresh set of attempts. The client also retries straight away when the phone comes back to the page or regains its network, because a locked phone is the usual cause.
6. **A rejected credential goes to the landing screen.** The browser forgets the credential, and the landing screen shows "This session has ended or expired. Start or join a new session." (Scenarios 21 and 22). This replaces the "This session isn't available" page for a stored credential. Opening a link with no credential to an unavailable session still shows that page (ticket 04).

## Changes

- `src/game/session.ts`:
  - `Player.awaySince`, set by `disconnect` and cleared by `connect`. `ownerAwaySince` is removed, and `settleOwnership` reads the owner's `awaySince`.
  - `PERMANENT_DISCONNECT_MS` = 120000, and `settleDisconnections(state, now)`, which voids the round or closes voting as in decision 1.
  - `lastActivityAt`, `endedAt` and `expiresAt(state)`.
  - `nextDeadline` gains the 2-minute deadlines during a round, and the expiry time.
- `src/game/round.ts` and `src/shared/protocol.ts`: `voided.by` and `voidedBy` gain `'disconnection'`.
- `src/worker/session.ts`:
  - The alarm runs `settleDisconnections`, and expires the session once `expiresAt` has passed.
  - `update` stamps `lastActivityAt`.
  - `load()` migrates `ownerAwaySince` and fills in the new fields.
- Client:
  - `ConnectionBanner.tsx` (new): the two banner states, with `role="alert"`.
  - `LobbyPage.tsx` wraps the screen in an `inert` container while the connection is down.
  - `useSessionSocket` gains `retry()` and the immediate retry on `visibilitychange` and `online`. Requests still waiting for a reply fail when the socket drops, so their buttons don't stay pending (Scenario 18).
  - The rejected credential navigates to the landing screen with the notice. `navigate` gains an optional history state to carry it.
  - `reveal-text.ts` gains the lost-connection void text.

## Verification

- `game`, written first:
  - A guesser away for 2 minutes voids the round; one away for less doesn't (Scenarios 5 and 8).
  - Voting closes when the only unconfirmed insider is gone, with their vote missing; a confirmed vote from a player who is gone still counts (Scenarios 6 and 7).
  - `expiresAt` for a session in play and for an ended session, and `nextDeadline` picking the earliest time.
- `worker`:
  - The alarm voids a round when the guesser's socket closes and stays closed (Scenario 8).
  - An expired session refuses the old credential, refuses joins, and frees its code for a new session (Scenarios 10, 12 and 13).
  - A session whose sockets all close keeps its state for reconnects (Scenario 11).
- `client`:
  - The banner wording and its announcement, and the inert screen (Scenarios 17 and 24).
  - The failed state with Retry and Return home (Scenarios 19 and 20).
  - A rejected credential leads to the landing screen with the notice (Scenarios 21 and 22).
- `npm run check`, then the dev server and the preview with three players, stopping and restarting the dev server to check the banner and the recovery.
