# Step 10: ticket 13, score each round and reveal the target, guesser and votes

Ticket: `tickets/2026-12-15-1230/13-score-each-round-and-reveal-the-target-guesser-and-votes/ticket.md`. Screen: WF-08A (round results).

## Context

After ticket 12, the last confirmation closes voting and moves everyone to `interRound`, where the lobby screen stands in. This ticket scores the round, updates the selection history, and shows the reveal. Ticket 14 adds the leaderboard (WF-08B) and Back to lobby.

## Decisions for you to review

1. **Scoring happens in the same state change that closes voting.** That change already happens exactly once (ticket 12), so points are applied once (Scenario 14) with no extra flag.
   - The same change calls `recordCompletedRound` (ticket 09) for a scored round, or `recordVoidedRound` for a voided one (Scenario 13).
2. **Only confirmed votes and guesses count** (Design Document: "Only confirmed selections are considered valid"). Provisional choices left from the clue phase count as missing.
   - **An automatic void can't happen yet.** Voting currently closes only when every participant has confirmed, and a round has at least two insiders, so there are always at least two valid votes.
   - Voids become reachable with the session owner's early close (ticket 18) and departures (ticket 19). The scoring rule and the voided reveal are built and tested now, so those tickets only need to close voting.
3. **The result is stored on the session until the next round starts.** It holds the round number, whether it was voided, each player's round points, and, for a scored round, the target, the guesser, the guess and every vote. Ticket 14 can use the round points as the leaderboard's round change.
4. **Who receives the reveal.** Once voting has closed, nothing in a scored round is secret any more.
   - **Recommended:** everyone in the session gets the result in `interRound`. That includes waiting players, who become active at this point (UI spec §5), and anyone who joins during the reveal. The whole table then sees the same screen.
   - **The alternative:** only the round's participants get the result, and everyone else sees the lobby screen. That follows the ticket's "every participating player" to the letter.
   - A voided result never holds the target, the guesser, the guess or any vote, for anyone (Scenarios 16 and 25).
5. **The reveal screen follows WF-08A, from top to bottom:**
   - **Top bar:** "Round 4 / Results".
   - **Target:** "The target was", then the five items, with the target marked by a "Target" badge as on the clue screen. Scenario 17 asks for all five items, which the wireframe leaves out.
   - **Guesser:** "Alex was the guesser", then "Guessed Fortress / incorrect" or "Guessed Castle / correct".
   - **Votes:** "3 of 5 votes were incorrect", where 5 is the number of valid votes. The correct count is the remainder, which covers Scenario 21.
   - **Table:** a Player / Voted for / Pts table, sorted by points, with ties in speaking order. The guesser's "Voted for" cell is "–". Points read "+2", "0" or "−5", using a real minus sign.
6. **Proposed wording that the ticket and the wireframe don't give.** Please approve or change these:
   - when the guesser made no guess: "No guess made" (Scenario 19)
   - in the table, for an insider who didn't vote: "No vote" (Scenario 20)
   - for a voided round, the ticket's sentence "Fewer than two valid votes were cast, so this round has been voided.", then the table with Player and Pts only, at 0 for everyone (Scenarios 24 and 25)
   - the screen-reader announcement when the reveal appears: "Round 4 results are available" (Scenario 26)
   - in the footer, everyone but the session owner sees "Waiting for the next round"
7. **The session owner's Next round button is added now.** Without it, the reveal would be a dead end until ticket 14.
   - It reuses `startRound`, which `interRound` already allows, with the same pending behaviour as Start game.
   - Ticket 14 adds View leaderboard and Back to lobby next to it.

## Changes

- **`src/game`, written test-first:**
  - `scoreRound(round)`: a pure function returning the round points, the vote counts, and whether the round is voided.
  - `confirmChoice` applies the scores and the selection history on close, and stores `state.result`.
  - `startRound` clears `state.result`.
  - The projection adds a `result` view in `interRound`.
- **`src/shared/protocol.ts`:** `ResultView`, and `SessionView.result`.
- **`src/worker/session.ts`:** defaults in `load()` only. No new intents.
- **Client:**
  - A `RevealScreen`, with its styles.
  - `LobbyPage` routes to the reveal screen in `interRound` when there is a result, and changes the announcement.

## Verification

| Scenario | Test |
|---|---|
| 1–11 | `scoreRound` game tests: each rule, the design document's two worked examples, a score of −5, and missing votes and a missing guess |
| 12, 13 | Game tests: totals are added, and may go below zero; a void gives no points, doesn't change guesser counts, and clears the boost list. Unconfirmed choices count as missing |
| 14 | Game test: a repeat confirmation after the close is refused, and the totals don't change |
| 15, 16 | Payload tests: a scored result holds the target, the guesser, the guess, every vote and every player's points. A voided result holds none of the secrets, and holds the zero points |
| 17–25 | Client tests: the wording in decisions 5 and 6, the target badge, correct and incorrect, no guess, no vote, minus signs, and the voided layout |
| 26 | Client test: the announcement text |
| 27 | Client test: Next round is a native button, for the session owner only. The focus style is the global `:focus-visible` rule |

Then run `npm run check`, a three-player run through two rounds with the totals checked, and a check on the preview with phones.
