# Step 8: ticket 11, the clue phase with role-specific screens and provisional choices

Ticket: `tickets/2026-12-15-1230/11-show-the-clue-phase-with-role-specific-screens-and-provisional-choices/ticket.md`. Screens: WF-06A (insider) and WF-06B (guesser).

## Context

Ticket 10 sends each participant the round's items, the speaking order, their role and, for insiders only, the target's index. At the moment participants see a holding screen. This ticket replaces it with the clue screens:
- Insiders see the target marked and can tap another player as their provisional suspect.
- The guesser sees no target and can tap an item as their provisional guess.
- The session owner ends the clue phase, and the round moves to voting with every choice kept.

Ticket 12 adds confirming a vote or a guess.

## Decisions for you to review

1. **Two choice intents, each tied to the round, with no revision.**
   - Insiders send `{ type: 'chooseSuspect', round, playerId }`, and the guesser sends `{ type: 'chooseItem', round, index }`.
   - Neither carries a revision: other players' taps change the revision all the time, so a revision check would refuse good taps. The round number stops a tap from the previous round landing in a new one.
   - The server refuses a choice when:
     - the choice is the wrong kind for the sender's role (Scenarios 7 and 8)
     - an insider names themselves (Scenario 6)
     - the named player isn't a participant
     - the item index is out of range
     - the phase isn't clues or voting
   - Ticket 12 will also refuse a choice that has been confirmed.
2. **Choices show at once, and the server's snapshot is the truth.** A tap marks the row straight away, and the next snapshot confirms it. If the server refuses the tap, the next snapshot puts the old choice back. Waiting for the server before marking the row would make every tap feel slow on a phone.
3. **Choices work like radio buttons: a tap changes the choice, and nothing clears it.** The ticket asks for changing a choice, not for removing one, and a vote has to name someone in the end. This also gives the "group of options" that Scenario 32 asks for, using native radio semantics.
4. **Each player sees only their own choice.** The round view gains `selectedPlayerId` and `selectedItemIndex`, the player's own choice, with null in the field their role doesn't use. Both roles therefore get a payload of the same shape. No view contains anyone else's choice (Scenario 9), and the session owner gets nothing extra (Scenario 3). The server keeps every insider's suspect, plus the guesser's item.
5. **End clues.**
   - The session owner sends `{ type: 'endClues', round }`. The server accepts it only from the session owner, only in the clue phase, and only for the current round. A repeated tap therefore finds the phase already moved on and is refused.
   - The button has no confirmation dialog. Ticket 17 lists which actions need one, and End clues isn't among them.
   - Edge case: a session owner who was disconnected when the round started isn't taking part, so they see the late-joiner screen and no End clues button. The session waits until ticket 19 adds transferring ownership. I'd leave that until then.
6. **Role parity, built into the structure.** Both roles render one component with identical structure:
   - the top bar: "Round N / Clues"
   - the role text: two lines
   - an "Items" heading, with a guidance line underneath
   - five full-width item rows
   - a "Speaking order" heading, with a guidance line underneath
   - numbered player rows
   - the sticky footer

   Every row keeps a slot at its trailing edge, whether or not that row can be selected. A guidance line with no text keeps its height. That way, tapping or changing a choice doesn't move anything (Scenario 27), and the two roles' screens have the same shape. A test renders an insider and a guesser and compares the element structure and classes, ignoring the text.
7. **Wording comes from the ticket and the wireframes,** which are agreed copy:
   - "You are an insider" and "Conceal the target"
   - "You are the guesser" and "Find the target. Blend in."
   - "Target marked" above the insider's items, and "Tap to select target" above the guesser's items
   - "Tap to select suspect" above the insider's speaking order
   - a "Target" badge on the target item, and "Selected" on the provisional choice, so neither relies on colour alone
   - "Waiting for clues to finish" in the footer for everyone but the session owner, who gets an "End clues" button
   - the player's own row reads "{handle} (you)", with their position such as "3rd"
8. **Screen readers never announce the role or the target by themselves (Scenario 31).** The phase change is still announced ("Phase: Clues"). The role text and the "Target" badge are ordinary text, which a player reaches by moving to them. The game uses no sounds or vibration at all (Scenario 30).
9. **The voting phase reuses this screen.** After End clues, every participant sees the same screen with "Voting" in the top bar, and their choice is still marked and can still be changed. Until ticket 12 adds Confirm, the voting footer is empty and the round waits there. That is the same kind of temporary dead end as before, one step further on.

## Changes

- **`src/game`, written test-first:**
  - The round gains `suspects` (insider ID to player ID) and `guess` (an item index or null).
  - `chooseSuspect`, `chooseItem` and `endClues`, each returning the new state or a reason for refusing.
  - The projection adds the player's own choice.
- **`src/shared/protocol.ts`:** the three intents, and the two new round view fields.
- **`src/worker/session.ts`:** handles the three intents, with a `rejected` reply and a fresh snapshot on refusal.
- **Client:**
  - `RoundScreen.tsx` replaces the holding screen. It contains `ItemList` and `SpeakingOrder`, each either a radio group or a read-only list, chosen by role, with identical row geometry.
  - The footer holds End clues or the waiting message.
  - Styles for the target marker, the provisional choice and the row slots, following the visual spec §3C.

## Verification

| Scenario | Test |
|---|---|
| 1–3 | Payload tests (game and worker): an insider gets the items and target index and no guesser; the guesser gets no target; the session owner's view matches their role and nothing more |
| 4–8 | Game tests: a choice is recorded and replaced; refusals for choosing yourself, the wrong kind of choice, a non-participant, a bad index and the wrong phase |
| 9 | Payload test after several players have chosen: each view holds only the viewer's own choice |
| 10, 11 | Game and worker tests: the session owner's End clues moves the round to voting with every choice kept; End clues from anyone else, or a repeated one, is refused |
| 12–17, 24, 25 | Client tests: wording for each role, the target badge, the guidance placement, numbered order with your position, End clues for the session owner only, and the waiting message |
| 16, 27 | Client test: insider and guesser screens have the same element structure and classes; making a choice adds no elements |
| 18–23 | Client tests: tap to choose and change; your own row can't be chosen; the guesser's speaking order has no options |
| 26 | Worker test: after End clues, every participant's view is in voting with their own choice kept. Client test: the voting screen still marks it |
| 28, 29 | Manual check on the preview with a 24-character item and six players on a phone. A client test checks that the footer is outside the list |
| 30 | Client test: rendering either role calls no `navigator.vibrate` and creates no audio |
| 31 | Client test: no `role="status"`, `role="alert"` or `aria-live` region contains the role or the target |
| 32 | Client tests: the selectable lists are radio groups operable by keyboard. The focus style is the global `:focus-visible` rule |

Then run `npm run check`, a local run with three browsers through the clue phase to voting, and a check of both roles on phones using the preview.
