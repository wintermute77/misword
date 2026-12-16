# Step 13: ticket 17, phase-aware overflow menu and confirmation dialogs

## Context

Ticket 17 opens Epic 16 (session control and recovery). It builds the overflow menu (WF-11) for every phase and every player, the confirmation dialog (WF-12), and How to play from the menu. It also sets the server rules that every menu action follows: owner-only, phase, stale and duplicate requests are rejected (Scenarios 1–4).

Most of the actions behind the menu belong to later tickets: close voting early and void (18), owner leave and transfer (19), end session (20). Ticket 17 makes the menu and dialogs that those tickets plug into. Today only Back to lobby (owner) and Leave session (other players) have server support.

## Decisions for you to review

1. **One rules table decides which actions a player may take.** A pure function `availableActions(state, playerId)` in `src/game/actions.ts` holds the table from UI spec §6 (WF-11). The server checks every menu intent against it, and the projection sends each player their list as `view.actions`. The menu shows exactly that list, in a fixed order. The menu and the server therefore can't disagree, and Scenarios 1, 2 and 7–11 are tested once, on the table.

2. **Actions that later tickets build stay hidden until then (recommended).** The table is complete and fully tested now. The projection leaves out the actions that have no server handler yet: transfer, end, close voting early, void, and Leave for the session owner. Each of tickets 18–20 adds its action to the projection with its handler. So production never shows a menu entry whose confirm button does nothing. The cost is that Scenarios 8–11 are complete on the menu screen only once ticket 20 is merged; the PR will show them as covered by the rules-table tests now. The dialog wording for all six actions (Scenarios 17–22) is written and tested now.
   The alternative is to show every entry now and have the server reject the unbuilt ones, which shows players an error in production for a few days.

3. **The dialog uses the native `<dialog>` element with `showModal()`.** The browser then makes the page behind it inert, keeps focus inside, and closes it on Escape (Scenario 25). Supported on current iOS Safari and Android Chrome. jsdom lacks `showModal`, so the client test setup adds a small stand-in. Focus returns to the menu button when the dialog closes.

4. **Every menu intent carries `expectedRevision`, and the client sends the revision of the view showing at the moment of confirming.** A changed session makes an old request stale (Scenario 3). A repeated request is stale too, because the first one raised the revision (Scenario 4). `leaveSession` gains `expectedRevision` for this.

5. **The dialog follows the live session (Scenario 16).** Its text comes from the current view. If the action leaves `view.actions`, the confirm button is disabled and the dialog says "This action is no longer available." If the player stops being the session owner, the Leave wording switches to the member wording.

6. **The waiting screen's Leave session button (ticket 15) opens the same confirmation dialog,** because Scenario 13 requires confirmation for every Leave.

## Changes

- `src/game/actions.ts` (new): `MenuAction` type, `MENU_ORDER`, `availableActions(state, playerId)`, and `actionRefusal(state, playerId, action, expectedRevision)`, which returns `stale`, `not-owner`, `wrong-phase` or null. `returnToLobby` and `leaveSession` in `session.ts` use it.
- `src/game/projection.ts`: `actions` in every view; empty after the session ends.
- `src/shared/protocol.ts`: `SessionView.actions`; `leaveSession` gains `expectedRevision`.
- `src/client/OverflowMenu.tsx`: rebuilt as `SessionMenu`. It takes `view`, opens How to play, runs Back to lobby at once (Scenario 14) and opens the dialog for the rest. Arrow keys move between options; each option has a visible focus style (Scenario 24).
- `src/client/ConfirmDialog.tsx` (new) and `src/client/dialog-text.ts` (new): wording from Scenarios 17–22, and confirm labels from Scenario 23 ("Close voting" for early close).
- Placement: the menu button sits at the right of the status bar on the lobby, countdown, clue, voting, inter-round and waiting screens. The countdown overlay gets a status bar for it.
- `src/client/styles.css`: dialog and focus styles from the design system.

## Verification

- `game`: table tests for each phase × owner/other player (Scenarios 7–11); refusals for a non-owner, the wrong phase, a stale revision and a repeat (Scenarios 1–4).
- `worker`: a non-owner's `returnToLobby`, an out-of-phase request and a stale `leaveSession` are rejected and followed by a snapshot; a repeated Back to lobby is applied once.
- `client`: the menu lists `view.actions` in order and isn't shown after the session ends; each dialog's wording and buttons; Cancel sends nothing; a view update that removes the action disables confirm; focus moves into the dialog and back to the menu button; arrow keys and Escape work in the menu; How to play shows no round content.
- `npm run check`, then a dev run with three browser players and the preview, checking the menu in each phase as session owner and as another player.
