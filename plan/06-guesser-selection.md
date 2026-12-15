# Step 6: ticket 09, select the guesser for each round using weighted random selection

Ticket: `tickets/2026-12-15-1230/09-select-the-guesser-for-each-round-using-weighted-random-selection/ticket.md`. Rules: design document, "Guesser Selection"; UI spec §8.

## Context

Ticket 08 sets up each round's item set, target item and speaking order when the round starts. This ticket adds the guesser, chosen by weighted random selection:

    weight = 0.5 ^ guesserCount × votingModifier

The voting modifier is 1.25 for a player who voted for the wrong player in the immediately preceding completed round, and 1 otherwise. A player's guesser count rises only when a round completes, which is ticket 13. Voids come with ticket 18. So this ticket builds the history and the functions that update it, and tickets 13 and 18 call them. As with ticket 08, nothing changes on screen.

## Decisions for you to review

1. **Where the selection history lives.**
   - Each player record gains `guesserCount`, which starts at 0 (Scenario 1). It is kept for as long as the player belongs to the session, including after they depart.
   - The session holds `boostedPlayerIds`: the insiders who made a valid vote for the wrong player in the immediately preceding completed round.

   Two pure functions update the history. `recordCompletedRound` adds 1 to the guesser's count and replaces the boosted list with that round's wrong voters. `recordVoidedRound` empties the boosted list and leaves the counts alone. This covers Scenarios 2, 3 and 6–10 without the selection code needing to know about past rounds:
   - Players who voted correctly, didn't vote, were the guesser, or didn't take part are never in the list.
   - After a voided round, nobody is in the list.

   Ticket 13 calls the first function when a round is scored, and ticket 18 calls the second when a round is voided.
2. **A conflict between the UI spec and the ticket, resolved in the ticket's favour.** UI spec §8 says rolling back the latest round restores "prior valid voting modifiers". The ticket's Scenario 10, a Product Owner decision, says no modifier applies after a voided round. Ticket acceptance criteria win, so a void always clears the modifiers. Ticket 18 still undoes the guesser count for a voided round that had already been scored.
3. **The weighting constants are internal settings.** The decay (0.5) and the wrong-vote modifier (1.25) are one exported object in `src/game`. They're passed into the weighting function, so playtesting changes are a one-line edit, and tests can try other values. There's no admin screen or environment variable.
4. **Exact maths, rather than statistics, proves the chances.**
   - `selectionChances(weights)` returns each player's exact probability. Scenario 11 is tested exactly: weights of 1, 1 and 0.5 give 40%, 40% and 20%.
   - `pickWeighted(weights, random)` maps one random draw onto the cumulative weights. Its tests pass in chosen draws, for example 0.39 → the first player and 0.81 → the third.

   Tests built this way can't fail by chance. For Scenario 13, a test checks that the chance stays above zero after 100 rounds as guesser. Far more rounds than that would be needed before 0.5^n rounds down to zero.
5. **The guesser takes its own secure random draw,** separate from the item set, the target and the speaking order, so none of them can hint at the guesser. Only the round's participants can be chosen (Scenario 12), and last round's guesser can be chosen again (Scenario 14).
6. **Privacy.** The guesser's ID, the guesser counts and the boosted list stay on the server. The payload tests from ticket 08 are extended: no view contains them, or any weight or chance (Scenarios 15 and 16). Nothing on screen shows them, because no view carries them. From ticket 11, the projection will tell only the guesser that they are the guesser.

## Changes

- **`src/game/guesser.ts`, written test-first:**
  - `GUESSER_WEIGHTING`, the two constants.
  - `selectionWeight(player, boosted, weighting)`.
  - `selectionChances`.
  - `pickWeighted`.
  - `chooseGuesser(participants, players, boosted, random)`.
  - `recordCompletedRound` and `recordVoidedRound`.
- **`src/game/session.ts`:**
  - Each player gains `guesserCount: 0`, and the session gains `boostedPlayerIds: []`.
  - `setUpRound` adds `guesserId` from its own draw.
- **`src/worker/session.ts`:** older stored sessions get defaults for the new fields when loaded, as in tickets 05 and 08.
- **Projection:** unchanged. The payload tests are extended.

## Verification

| Scenario | Test |
|---|---|
| 1 | Game test: a created owner and an added player have `guesserCount` 0 |
| 2, 3 | `recordCompletedRound` adds 1 to the guesser's count only; `recordVoidedRound` changes no count |
| 4, 5 | `selectionWeight`: count 2 without a modifier gives 0.25; count 1 with the modifier gives 0.625 |
| 6–9 | `recordCompletedRound` puts only wrong valid insider votes in the boosted list: never a correct vote, a missing vote, the guesser, or a non-participant |
| 10 | A completed round with a wrong vote, then `recordVoidedRound`, gives everyone a modifier of 1 |
| 11 | `selectionChances` gives exactly 0.4, 0.4 and 0.2, and `pickWeighted` maps chosen draws onto the right players |
| 12 | `chooseGuesser` over many seeds only returns participants, and `startRound` never picks a waiting player who isn't connected |
| 13 | The chance stays above 0 after 100 rounds as guesser |
| 14 | Last round's guesser still has a chance above 0 |
| 15, 16 | Game and worker payload tests: no view contains the guesser's ID as a guesser field, any count, the boosted list, any weight or any chance |

Then run `npm run check`, and a local run in which three players start a round, with the guesser checked in storage.
