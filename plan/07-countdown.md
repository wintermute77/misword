# Step 7: ticket 10, start a round with a countdown for all participating players

Ticket: `tickets/2026-12-15-1230/10-start-a-round-with-a-countdown-for-all-participating-players/ticket.md`. Screen: WF-05, the countdown.

## Context

Tickets 05, 08 and 09 already cover most of this ticket's back end:
- the start request and its checks
- a double tap starting only one round
- the participants fixed at the start, with connected waiting players included
- the item set, target item, guesser and speaking order set up on the server
- nothing secret sent during the countdown

What's missing is the end of the countdown. At the moment a started session stays on "Get ready!" for good. This ticket ends the countdown at the server's deadline, moves the round to the clue phase, and sends each participant the round information their role allows.

## Decisions for you to review

1. **A Durable Object alarm ends the countdown.** `startRound` stores the deadline and sets the object's alarm for that moment. The alarm handler then:
   - moves the phase to `clues`
   - marks the item set as revealed (ticket 08)
   - sends every player their new view

   Running the handler twice changes nothing: it acts only if the phase is still `countdown` and the deadline has passed. An object can hold only one alarm at a time (ADR 4), so a pure function `nextDeadline(state)` will choose which deadline to set. For now its only deadline is the countdown. Later tickets add the 60-second grace period for ownership transfer, the 2-minute disconnection limit and session expiry to the same function.
2. **The round information each role is allowed, built now in the projection.** From the clue phase on, a participant's view gains `round: { number, items, speakingOrder, role, targetIndex }`:
   - **Insiders** get `role: 'insider'` and the target's index.
   - **The guesser** gets `role: 'guesser'` and `targetIndex: null`.
   - **Nobody** gets the guesser's identity, other players' roles, or the selection history.
   - **Waiting players** and players who aren't taking part get `round: null`.

   This is the privacy core of the game, so it is built and tested at the payload level now (AC-05 and AC-06). Ticket 11 then only has to draw it.
3. **A plain holding screen until ticket 11.** Scenario 13 needs the round screen to appear when the countdown ends, but ticket 11 builds the clue screens. Until then, every participant sees the same plain screen: "Round N", the phase label "Clues", and the speaking order. It shows nothing about the player's role, and it is identical for insiders and the guesser. The session stays in the clue phase until tickets 11–13 add a way forward. That is the same kind of temporary dead end as before, one step further on.
4. **"Taking part" now means being one of the round's participants.** This changes the ticket 06 rule for editing your identity: a player can edit unless they're a participant in the current round. Before, the rule looked at whether the player was active. The difference matters for an active player who was disconnected when the round started: they aren't taking part, so they see the late-joiner screen and can edit their identity. The view gains `inRound: boolean`, telling the player whether they're taking part. It reveals nothing about anyone's role.
5. **How the countdown looks and ends (Scenarios 9, 11, 12 and 14).**
   - It shows "Round N", then 3, 2 and 1 for a second each, with "Get ready!", worked out from the server's deadline and the clock offset.
   - The round screen replaces it when the server's clue-phase snapshot arrives, at the same moment for everyone, give or take network delay.
   - I read the ticket's "from three to zero" as zero being the moment the round screen appears, so no "0" is shown.
6. **Start game ignores repeated taps (Scenario 15).** After a tap, the button stays disabled until a newer snapshot arrives, or for at most 5 seconds if the server refuses the start. The server's own check stays as well.
7. **Screen readers hear "Round N is starting. Get ready!" (Scenario 16).** The counting digits are not read out.
8. **The countdown over the inter-round screen (Scenario 10) waits for ticket 14.** Starting from the inter-round phase is already allowed, and the overlay is the same component. Ticket 14 builds the inter-round screen and tests the countdown over it.

## Changes

- **`src/game`, written test-first:**
  - `endCountdown(state, now)` moves to clues and marks the item set as revealed.
  - `nextDeadline(state)`.
  - The projection adds `round` and `inRound`.
  - `canEditIdentity` checks participation instead of membership.
- **`src/shared/protocol.ts`:** `RoundView` and the new view fields.
- **`src/worker/session.ts`:**
  - Sets the alarm after every update, from `nextDeadline`.
  - `alarm()` ends the countdown.
- **Client:**
  - `RoundHoldingScreen`.
  - Routing in `LobbyPage`: in a round phase, a participant sees the round screen, and anyone else sees the late-joiner screen.
  - Start game ignores repeated taps.
  - The countdown's announcement.

## Verification

| Scenario | Test |
|---|---|
| 1–3 | Game and worker tests: connected players, including connected waiting players, become the participants; a disconnected player doesn't; a player who joins during the countdown waits and isn't added |
| 4 | Existing tests from tickets 08 and 09 |
| 5, 6 | Existing tests from ticket 05, plus a start request refused during the clue phase |
| 7 | Payload tests: no items, target or role in any view during the countdown |
| 8 | Worker test using `runDurableObjectAlarm`: phase becomes clues; insiders get the target index, the guesser gets null; no view names the guesser; a waiting player gets `round: null`. Game test: `endCountdown` before the deadline or outside the countdown does nothing |
| 9, 11, 12, 14 | Client tests with a faked clock: Round N, 3, 2, 1 at one-second steps; the round screen replaces the countdown when the clue-phase snapshot arrives |
| 10 | Ticket 14 |
| 13 | Client test: the holding screen shows the round number and speaking order, and is identical for an insider's view and the guesser's |
| 15 | Client test: a second tap while pending sends nothing |
| 16 | Client test: the status region contains "Round 1 is starting. Get ready!" |

Then run `npm run check`, a local run with three browsers through the countdown into the clue phase, and the same on the preview.
