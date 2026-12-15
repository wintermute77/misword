# Step 3: ticket 05, the session lobby with players, invite links and round start

Ticket: `tickets/2026-12-15-1230/05-show-the-session-lobby-with-players-invite-links-and-round-start/ticket.md`. Screens: WF-03A (session owner) and WF-03B (other players).

## Context

The lobby from tickets 03 and 04 shows the session code, a read-only link and the player list. Ticket 05 makes it the real WF-03 lobby:
- Copy link and Share link.
- A player list with icons, scores, "(you)", the owner marker and disconnected status.
- Start game for the session owner, enabled once three connected players are present.
- A waiting message for everyone else.

It also adds the first player intent after `hello`: starting a round.

## Decisions for you to review

1. **How far Start game goes before tickets 08–10.** Scenario 16 says Start game starts the countdown, but ticket 10 owns the round start and countdown in detail. It covers freezing the participants, the server deadline, the move to clues and WF-05, and the round needs the item set from ticket 08 and the guesser from ticket 09. I recommend this split:
   - **Ticket 05:** the `startRound` intent with all its checks (Scenarios 2–5), and an idempotent move to the `countdown` phase with a three-second deadline stored on the server. Every connected player sees a minimal countdown over the lobby, worked out from that deadline (3, 2, 1, "Get ready!").
   - **Ticket 10:** freezing the participants, the alarm at the deadline, the move to clues and the full WF-05 screen.
   - **The catch:** until ticket 10, a started session stays at "Get ready!" for good. Nobody outside us uses the game yet, so I think that is acceptable.
   - **The alternative:** leave Scenario 16 to ticket 10, so Start game is visible and enabled correctly in ticket 05 but does nothing yet. That avoids the dead end but leaves a button that doesn't work.
2. **Intents carry the revision they were based on.** The client sends `{ type: 'startRound', expectedRevision }`. The server refuses the intent if the revision is stale, the phase isn't lobby or inter-round, the sender isn't the session owner, or fewer than three players are connected. A double tap sends the same revision twice, so only the first can succeed. On a refusal the server sends that player `{ type: 'rejected', intent, reason }` followed by a fresh snapshot. The client shows no message for a refusal, because the snapshot already corrects the screen. Later intents (votes, guesses, End clues) will follow the same pattern.
3. **One rule for counting players who can start a round.** A player counts if they are connected and haven't departed, whether they are active or waiting (Scenarios 4 and 5). The rule is a pure function in `src/game`. The server uses it to check `startRound`, and the client imports the same function to enable or disable the button, so the two can't disagree.
4. **Departed players leave the lobby list now.** I'll add `departed` to the membership type, as UI spec §3 already defines it, and leave departed players out of the lobby list (Scenario 1). Nothing can make a player depart until ticket 19, so for now only the game-rules tests cover this.
5. **Player icons get accessible names.** Each icon is read as its animal's name, such as "Panda", using `role="img"` and an `aria-label` looked up from the animal list (Scenario 22).
6. **The link field appears only when copying fails.** The wireframes show the code and the two buttons but no link field, so the link field I added in ticket 03 goes. It comes back as selectable text when Copy link fails (Scenario 18).
7. **Proposed wording.** Where the wireframes give text, I've used it. Please approve or change the rest:

| Case | Text |
|---|---|
| Copy succeeded (Scenarios 17 and 20) | "Link copied" (announced politely) |
| Copy failed (Scenario 18) | "Couldn't copy the link. Select it below to copy it yourself.", followed by the link |
| Start game disabled (Scenario 14) | "At least three players are needed to start." (from the ticket) |
| Waiting player's footer (Scenario 13) | "Waiting for {owner's handle} to start the game…" (wireframe: "Waiting for Sam...") |
| Owner marker (Scenario 9) | An "Owner" tag on the owner's row, and "{handle} is owner" in the footer, as in the wireframe |
| Disconnected player (Scenario 11) | "Disconnected", shown in muted text on the player's row |
| Countdown | The round number, the count from 3 to 1, and "Get ready!" (wireframe WF-05) |

## Changes

- **Game rules (`src/game`), written test-first:**
  - `departed` membership.
  - `eligiblePlayers(state)`.
  - `startRound(state, { playerId, expectedRevision }, now)`, which returns the new state or a refusal reason. It sets `phase: 'countdown'`, `roundNumber` and `countdownEndsAt = now + 3000`.
  - The projection leaves departed players out and includes `roundNumber` and `countdownEndsAt`.
- **Protocol (`src/shared/protocol.ts`):** the `startRound` client message, the `rejected` server message, and the new view fields.
- **Worker (`src/worker/session.ts`):** handles `startRound` after `hello`, inside a single storage update, and broadcasts the result.
- **Client:**
  - The lobby is rebuilt to match WF-03A and WF-03B: a top bar, the code, Copy link and Share link, and the player list with its "Score" heading.
  - A sticky footer holds Start game and its explanation for the session owner, or the waiting message for everyone else.
  - A `CountdownOverlay` works out the remaining seconds from `countdownEndsAt`, with the clock offset estimated from each snapshot's server time.
  - `useSessionSocket` gains a `send` function for intents.
  - Share link uses `navigator.share`. When the device can't share, it falls back to copying. Cancelling a share (`AbortError`) is silent (Scenario 21).

## Verification

| Scenario | Test |
|---|---|
| 1, 4, 5 | Game tests: the projection leaves departed players out; `eligiblePlayers` counts connected waiting players and leaves out disconnected ones |
| 2, 3 | Game tests and worker tests: refusal with fewer than three connected players, or from a player who isn't the owner; no phase change |
| Double tap | Worker test: two `startRound` messages with the same revision give one countdown and one `rejected` |
| 6–9, 11–14 | Client tests on rendered snapshots (code, buttons, rows, "(you)", owner marker, disconnected text, no edit controls on other rows, waiting footer, disabled Start game with its text) |
| 10, 15 | Worker test: the owner receives a snapshot with the new player within 1 s. Client test: Start game becomes enabled when a third connected player arrives in a snapshot |
| 16 | Worker test: after `startRound`, every connected socket receives the `countdown` phase. Client test: the overlay shows 3, 2, 1 against a faked clock |
| 17, 18, 20, 21 | Client tests with a stubbed clipboard and `navigator.share`: success, a rejected clipboard, no share support, and `AbortError` |
| 19, 22, 23 | Client test for icon names. Manual checks on the preview: the native share sheet on a phone, and moving through the lobby by keyboard |

Then run `npm run check` and a local run with three browsers, and check the preview on a phone.
