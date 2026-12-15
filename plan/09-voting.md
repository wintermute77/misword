# Step 9: ticket 12, confirm votes and guesses, and close voting when all have confirmed

Ticket: `tickets/2026-12-15-1230/12-confirm-votes-and-guesses-and-close-voting-when-all-have-confirmed/ticket.md`. Screens: WF-07A (insider voting), WF-07B (guesser voting) and WF-07C (response confirmed).

## Context

After ticket 11, End clues moves the round to voting on the same screen, and the round then waits there. This ticket adds:
- a confirm button for each player
- locking a confirmed choice
- closing voting once every participant has confirmed

Scoring and the reveal are ticket 13.

## Decisions for you to review

1. **A confirmation names the choice it confirms.** The client sends `{ type: 'confirmChoice', requestId, round, playerId | index }`. The server checks the choice with the same rules as a tap, then records it and locks it in one step.
   - Without this, a tap still on its way could change what gets confirmed. Naming the choice means the player confirms exactly what their button showed.
   - The reply is `accepted` or `rejected` with the `requestId`, as for identity changes (ticket 06). The choice therefore shows as locked only once the server accepts it (Scenario 18), and a failed or unanswered confirmation shows an error and allows a retry (Scenario 20).
   - A repeat of the same confirmation is accepted and changes nothing (Scenario 7). A different choice after confirming is refused, as is any tap (Scenario 6). A confirmation with no valid choice, or a vote for yourself, is refused as well (Scenarios 4 and 5).
2. **Voting closes in the same step as the last confirmation.** The round keeps a `confirmed` list of player IDs. When it covers every participant, connected or not (Scenario 11), the same state change closes voting.
   - The Durable Object handles one message at a time, and each change is a single storage write. Two final confirmations arriving together are therefore applied one after the other, and voting closes exactly once (Scenario 10).
   - A worker test sends both final confirmations at the same moment and checks for one close.
3. **What closing voting does before ticket 13.** The phase becomes `interRound`, which the UI spec uses for both the results and the leaderboard. Scoring, the reveal and the selection-history update (`recordCompletedRound`, ticket 09) arrive with ticket 13. I see two options:
   - **Recommended:** until ticket 13, `interRound` shows the existing lobby screen, with Start game for the session owner. That gives a complete loop of rounds to test now. Rounds stay unscored, and guesser counts don't change yet. Ticket 13 then puts the reveal in front of it.
   - **The alternative:** a plain "Voting has closed" holding screen. That is the same kind of temporary dead end as tickets 10 and 11 had.
4. **The confirmed count goes only to players who have confirmed (Scenarios 12, 13 and 23).**
   - The round view gains `confirmed` (whether you have confirmed) and `confirmedCount`. The count is a number for players who have confirmed and null for everyone else. Both fields are always present, so both roles receive the same shape.
   - When someone confirms, only players who have already confirmed receive an update. A player still voting receives nothing, so the timing of updates can't hint at who has confirmed.
5. **The footer (Scenarios 14, 16, 17, 22–24).**
   - Before confirming, the footer holds one button. It reads "Confirm vote: {handle}" or "Confirm guess: {item}", taken from the wireframe. With no choice it reads "Confirm vote" or "Confirm guess" and is disabled.
   - While a confirmation is pending, the button is disabled (Scenario 19).
   - After confirming, the footer shows "Confirmed / waiting..." and "{n} of {total} confirmed".
   - The session owner gets the same button, and nothing in the footer can close voting early. That control goes in the overflow menu in ticket 18.
6. **A confirmed choice, following the visual spec §3C.**
   - The chosen row turns sage, with "Confirmed" and a tick. The other rows turn sunken and stop responding to taps, and the radio inputs are disabled.
   - The insider's target marker stays as it is.
   - The row layout doesn't change, so nothing moves.
7. **Proposed wording for the one new message.** If a confirmation fails or gets no reply, the footer shows an inline `role="alert"`: "Couldn't confirm. Check your connection and try again." The button then reads as before, so the player can retry (Scenarios 20 and 26). Please approve or change this.

## Changes

- **`src/game`, written test-first:**
  - The round gains `confirmed: string[]`.
  - `confirmChoice` checks, records and locks the choice, and closes voting when the last participant confirms.
  - `chooseSuspect` and `chooseItem` refuse a confirmed player with the reason `'confirmed'`.
  - The projection adds `confirmed` and `confirmedCount`.
- **`src/shared/protocol.ts`:** the `confirmChoice` intent, and the two round view fields.
- **`src/worker/session.ts`:** handles `confirmChoice` with a reply, and sends updates only to confirmed players, or to everyone when voting closes.
- **Client:**
  - The round screen's footer: the confirm button, the pending state, the error and retry, and the waiting state with the count.
  - Styles for confirmed rows.
  - The routing from `interRound` to the lobby screen, if you choose the recommended option in decision 3.

## Verification

| Scenario | Test |
|---|---|
| 1–8 | Game tests: lock, change before confirming, refusals for no choice, a self-vote and a change after confirming; a repeat changes nothing; the session owner is treated like anyone else |
| 9, 11 | Game test: voting closes on the last participant's confirmation, and stays open while anyone hasn't confirmed, including a disconnected participant |
| 10 | Worker test: two final confirmations sent at the same moment give one close and one revision for it |
| 12, 13 | Payload tests: no view contains anyone else's choice or confirmation; the count goes only to confirmed players. Worker test: an unconfirmed player receives no update when someone else confirms |
| 14–17, 24 | Client tests: the button is disabled with no choice, names the choice, and is the same for the session owner, with no early-close control |
| 18–20, 26 | Client tests: locked only after `accepted`; a second tap while pending sends nothing; a refusal or timeout shows the alert, allows a retry, and doesn't lock |
| 21–23 | Client tests: "Confirmed / waiting...", "2 of 4 confirmed", and no names |
| 25 | Worker test: every participant's view moves to `interRound` when the last confirmation arrives, with no action from the session owner. Ticket 13 adds the reveal screen |
| 27 | Client test: the options and the confirm button are native controls, so they work by keyboard. The focus style is the global `:focus-visible` rule |

Then run `npm run check`, a local run with three browsers through voting, and a check on the preview with phones.
