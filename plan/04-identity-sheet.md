# Step 4: ticket 06, edit player handle and icon from the identity sheet

Ticket: `tickets/2026-12-15-1230/06-edit-player-handle-and-icon-from-the-identity-sheet/ticket.md`. Screen: WF-04, the identity sheet.

## Context

Players get a generated handle and an animal icon when they join (tickets 03 and 04). This ticket lets a player change both from a bottom sheet:
- In the lobby, the sheet opens from the player's own row.
- On the late-joiner screen, it opens from an "Edit identity" button.

The server checks every change. Only the player themselves can change their identity, and not while they are playing in a round.

## Decisions for you to review

1. **The icon set is the 42 animal emojis the handles already use.** "Choose icon" shows all 42 as a grid of radio buttons, seven rows of six on a phone, and each is read out by its animal's name (Scenario 22). Choosing an icon doesn't change the handle, and renaming yourself doesn't change the icon, as agreed. Two players may share an icon, because the ticket only asks for unique handles. This also answers the ticket's open question about the icon set and the handle vocabulary.
2. **The identity change is an intent on the socket, and gets its own reply.** The client sends `{ type: 'updateIdentity', requestId, handle, icon }`. The server answers that request with `accepted` or `rejected`, so the sheet knows when to close and which error to show.
   - Unlike Start game, this intent doesn't carry a revision. Someone else joining while you type would make the revision stale and fail your save for no reason. The server checks the change against the current state instead, so a clash with another player's handle is still caught.
   - If no reply arrives within 5 seconds, the sheet shows the connection error and keeps your input (Scenario 15).
3. **One set of identity checks, shared by the server and the client.** A pure function in `src/game` checks a requested change:
   - The handle is trimmed, then must not be empty.
   - The handle must be at most 20 characters, counted the way the browser counts them for the field's maximum length.
   - The handle must not match another player's handle, ignoring case. Your own handle with different capitals is allowed.
   - The icon must be one of the 42 animals.
   - The player may make the change only in the lobby or between rounds, or at any time while they are a waiting player. A player in the current round is refused (Scenarios 7 and 8), as is any change once the session has ended.

   The client runs the same checks before sending, so most errors show at once. The server stays the authority. Until ticket 10 freezes the round's participants, "playing in the round" means an active player.
4. **Only the player themselves can be changed.** The intent names no player. The server applies the change to whoever the socket belongs to, so a request to change another player's identity can't be expressed (Scenario 9). A worker test checks that a request naming another player doesn't change that player.
5. **The sheet uses the same modal pattern as How to play.** Focus moves into the sheet when it opens. Escape and the close button discard changes (Scenario 13), and focus returns to the player's own row (Scenario 21). The player's own row becomes one button, made of the icon, the handle and the word "Edit" (wireframe WF-03A). Other players' rows stay plain text.
6. **Proposed wording.** The wireframe gives "Your identity", "Handle", "Choose icon" and "Save". Please approve or change the rest:

| Case | Text |
|---|---|
| Own row button | Accessible name "Edit your identity, {handle}" |
| Late-joiner screen button (Scenario 11) | "Edit identity" |
| Close button | "×", with the accessible name "Close" |
| Empty or only spaces (Scenarios 2, 3, 16 and 17) | "Enter a handle." |
| 20 characters reached (Scenarios 4 and 18) | "Handles can be up to 20 characters." This shows while the field is full, and typing stops at 20 |
| Handle in use (Scenarios 5 and 14) | "Another player is already using that handle." |
| Icon not supported (Scenario 6; only reachable by a modified client) | "Choose one of the icons shown." |
| In a round (Scenario 7; only reachable if a round starts while the sheet is open) | "You can't change your identity during a round you're playing in." |
| No reply or no connection (Scenario 15) | "Couldn't save. Check your connection and try again." |

Errors show inline in `role="alert"` (Scenario 23), and the field links to its error with `aria-describedby`.

## Changes

- **Game rules (`src/game`), written test-first:**
  - `checkIdentity(state, playerId, { handle, icon })`, which returns the cleaned identity or a reason.
  - `updateIdentity`, which applies a checked change and bumps the revision.
  - `isSupportedIcon` and `animalName`, moved from the lobby into `identity.ts`.
- **Protocol (`src/shared/protocol.ts`):**
  - The `updateIdentity` client message.
  - The server messages `accepted { requestId }` and `rejected`, which gains an optional `requestId`.
- **Worker (`src/worker/session.ts`):** handles `updateIdentity` for the socket's own player, replies to the sender, and broadcasts the change.
- **Client:**
  - `IdentitySheet.tsx`, holding the handle field, the icon grid, Save and the close button.
  - The own-row button in the lobby, and the Edit identity button on the late-joiner screen.
  - `useSessionSocket` gains a `request()` that sends an intent and resolves with the reply, or with a timeout.
  - Styles for the sheet and the icon grid. Long handles already wrap (Scenario 20); a test makes sure of it.

## Verification

| Scenario | Test |
|---|---|
| 1–8 | Game tests for `checkIdentity` and `updateIdentity`: each rule above, including "sam" against "Sam", your own handle with different capitals, and waiting versus active players in each round phase |
| 1, 9, 12 | Worker tests: a valid change is accepted and every connected player sees it; a request naming another player changes only the sender; each refusal reaches the sender with its `requestId` |
| 10, 11, 13, 21, 22 | Client tests: the own row opens the sheet with the current handle and icon selected; the late-joiner button opens it; closing discards the change; focus moves in and back to the row; icons have names |
| 14–18, 23 | Client tests: inline `role="alert"` errors for each case; the input stays after a refusal and after a timeout; the field stops at 20 characters |
| 19 | Client test: no edit control on the countdown screen. Screens for later round phases come with tickets 10–12, which will carry the same check |
| 20 | Client test: a 20-character handle with no spaces is shown in full |

Then run `npm run check` and a local run with three browsers, and check the sheet on a phone using the preview.
