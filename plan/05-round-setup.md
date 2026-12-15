# Step 5: ticket 08, set up each round with an item set, target item and speaking order

Ticket: `tickets/2026-12-15-1230/08-set-up-each-round-with-an-item-set-target-item-and-speaking-order/ticket.md`. This is the first child ticket of Epic 07, Round gameplay.

## Context

Start game currently moves the session into the countdown (ticket 05), but the round has no content yet. This ticket gives each round its content when it starts:
- an item set from `data/items.csv`, bundled into the Worker (ADR 6)
- a target item
- a speaking order

All three stay on the server. Players first see them when the clue phase begins, which is tickets 10 and 11. So this ticket changes nothing on screen.

## Decisions for you to review

1. **Three item sets appear twice in `data/items.csv`.** Each pair has the same five items in a different order:
   - Celebrations: lines 31 and 183
   - Animals (Bat, Owl, Moth, Fox, Hedgehog): lines 37 and 186
   - Hot drinks: lines 64 and 125

   Duplicates would let a set come up twice in one session, which Scenario 5 forbids. I recommend deleting the later copy of each, leaving 196 sets, and adding a test that refuses duplicates. Line 125 also spells its category "Food & Drink", where the rest use "Food and Drink". The game ignores categories, but I'd fix that line's spelling while I'm there.
2. **The bank is parsed when the Worker loads.** `data/items.csv` is imported as text (Vite's `?raw`) and parsed by a small pure function in `src/game`. That means no build step and no generated file to keep in step. The parser handles quoted values. Tests check every set against Scenario 1: five items, none blank, no two the same ignoring case. They also check that no two sets are the same. If the file breaks those rules, the build fails its tests before it can deploy.
3. **Each item set has a stable ID made from its items:** the five items in lower case, sorted and joined. A session records the IDs of the sets it has used. If we later edit the CSV, existing sessions still recognise the sets they have used. Row numbers would shift and break that.
4. **An item set counts as used only once it is revealed.** The round holds its chosen set from the start. The set joins the session's used list only when the countdown ends and players see the items, which happens in ticket 10. This handles both kinds of void without any undo:
   - A round voided before the reveal never marked its set as used (Scenario 8).
   - A round voided after the reveal had already marked it (Scenario 7).

   The rule is a pure function, tested here. Ticket 10 calls it at the countdown deadline, and ticket 18's voids need no extra item-set logic.
5. **The round's participants are fixed here.** The speaking order needs the round's participants, so `startRound` fixes them now rather than in ticket 10. They are the players who count towards starting the round (ticket 05). Waiting players among them become active at that point (UI spec §5). Ticket 10 keeps the countdown, the deadline and the move to clues.
6. **Round secrets use the platform's secure random source.** The item set, the target item and the speaking order each come from a separate draw of `crypto.getRandomValues`, so the speaking order is independent of the target (Scenario 4). The guesser will get its own draw in ticket 09. The rules still take randomness as a parameter (ADR 7), so tests can pass in a fixed sequence.
7. **Scenarios 9–11 are proved when the items reach players.** Here, every participant's round record holds one list of items and one speaking order. The tests that each player receives the same order belong to ticket 11, where the projection first sends them. Until then, a payload test checks that no view in the countdown contains the items, the target or the speaking order.

## Changes

- **`data/items.csv`:** delete the three duplicate rows and fix one category's spelling (decision 1).
- **`src/game/items.ts`, written test-first:**
  - `parseItemBank(csv)`, which returns `ItemSet { id, category, items }[]`.
  - `chooseItemSet(bank, used, previousId, random)`. It picks from the sets not yet used. When every set has been used, all of them become available again, except the previous round's set (Scenarios 2, 5 and 6).
  - `markRevealed(used, id)`, which adds a set to the used list.
- **`src/game/round.ts`:** `setUpRound(participants, itemSet, random)` returns `{ itemSetId, items, targetIndex, speakingOrder }`, with a Fisher–Yates shuffle for the speaking order.
- **`src/game/session.ts`:**
  - The state gains `round` (server only) and `usedItemSetIds`.
  - `startRound` takes the bank and the random source, fixes the participants, promotes waiting participants and sets up the round.
- **`src/worker`:** loads the bank once per isolate and passes it, with the secure random source, to `startRound`.
- **`src/game/projection.ts`:** unchanged. A test makes sure no view in the countdown contains round data.

## Verification

| Scenario | Test |
|---|---|
| 1 | Item-bank test over the real `data/items.csv`: every set has five distinct, non-blank items, and no two sets are the same |
| 2, 5 | `chooseItemSet` with a seeded random source: it only picks unused sets; over many draws it reaches every unused set |
| 3 | `setUpRound`: the target index is 0–4, and every index is reached across seeds |
| 4 | `setUpRound`: the speaking order is a permutation of the participants, and changing the target draw doesn't change the order |
| 6 | `chooseItemSet` with every set used: all sets are available again except the previous one |
| 7, 8 | `markRevealed`, and a round's set that is not yet in the used list. Ticket 10 tests the reveal at the deadline, and ticket 18 tests the voids |
| 9 | Game test: the round record holds a single list of items and a single speaking order. The tests per player come with ticket 11 |
| 10, 11 | Front end: delivered and tested with the clue screens in ticket 11 |
| Privacy | Game and worker tests: views during the countdown contain no items, target or speaking order |

Then run `npm run check` and a local run in which three players start a round, and check that nothing changes on screen.
