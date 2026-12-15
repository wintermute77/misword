# TL;DR
_Summary only — the sections below are the specification._
- Adds the overflow menu, whose actions depend on the current phase and on whether the player is the session owner.
- Leave, end, transfer, close voting early and void ask for confirmation first; cancelling changes nothing, and open dialogs update when the session changes.
- The server rejects owner-only, out-of-phase, stale and duplicate requests.
- Check each phase as session owner and as another player against the expected menu contents.

# Title
Show a phase-aware overflow menu and confirm irreversible actions

# User Story Statement
**As a** player,
**I want** a menu that offers only the actions that suit the current phase and my role, and asks me to confirm any action that cannot be undone,
**So that** I cannot carry out an action by mistake or at the wrong time.

# Design References
- Desktop | Small Desktop | Tablet | Mobile

# Design Specifications
- 

# Out of Scope
- A Manage players menu entry or any other administrative screen

# Acceptance Criteria

## Back-End Outcomes

**Scenario 1 - Owner-only action from another player is rejected**
**Given** a player is not the session owner
**When** a request to transfer ownership, end the session, return to the session lobby, close voting early or void a round is received from that player
**Then** the request must be rejected

**Scenario 2 - Action outside its phase is rejected**
**Given** the session is in a phase in which an action is not available
**When** a request for that action is received from the session owner
**Then** the request must be rejected

**Scenario 3 - Request based on an earlier session state is rejected**
**Given** the session state has changed since a player's screen was last updated
**When** a request based on the earlier session state is received from that player
**Then** the request must be rejected
**And** the player must be sent the current session state

**Scenario 4 - Repeated request is applied once**
**Given** a request for an action has been received and applied
**When** the same request is received again
**Then** the action must not be applied a second time

## Front-End Outcomes

**Scenario 5 - Overflow menu opens in any phase before the session ends**
**Given** the session has not ended
**When** the player selects the overflow menu button
**Then** the overflow menu must be visible

**Scenario 6 - Overflow menu is not available after the session ends**
**Given** the session has ended
**When** the final leaderboard is visible
**Then** the overflow menu button must not be visible

**Scenario 7 - Other players see How to play and Leave session**
**Given** a player is not the session owner
**When** the player opens the overflow menu in any phase
**Then** the options How to play and Leave session must be visible
**And** no other option must be visible

**Scenario 8 - Session owner's menu in the session lobby**
**Given** the session owner is in the session lobby
**When** the session owner opens the overflow menu
**Then** the options How to play, Transfer ownership, Leave session and End session must be visible in that order
**And** no other option must be visible

**Scenario 9 - Session owner's menu during the countdown and clue phase**
**Given** the session owner is in the countdown or the clue phase
**When** the session owner opens the overflow menu
**Then** the options How to play, Leave session and Void round must be visible
**And** no other option must be visible

**Scenario 10 - Session owner's menu during voting**
**Given** the session owner is in the voting phase
**When** the session owner opens the overflow menu
**Then** the options How to play, Leave session, Close voting early and Void round must be visible
**And** no other option must be visible

**Scenario 11 - Session owner's menu on the inter-round screen**
**Given** the session owner is on the inter-round screen
**And** no later round has been started
**When** the session owner opens the overflow menu
**Then** the options How to play, Transfer ownership, Leave session, End session, Back to lobby and Void round must be visible
**And** no other option must be visible

**Scenario 12 - How to play shows no secret round information**
**Given** a round is in progress
**When** the player selects How to play from the overflow menu
**Then** the How to play screen must be visible
**And** no items, roles, votes or guesses must be visible on it

**Scenario 13 - Irreversible actions ask for confirmation**
**Given** the overflow menu is visible
**When** the player selects Leave session, Transfer ownership, End session, Close voting early or Void round
**Then** a confirmation dialog for that action must be visible
**And** the action must not be carried out until the player confirms it

**Scenario 14 - Back to lobby, Start game and Next round need no confirmation**
**Given** the session owner can return to the session lobby, start a round or start the next round
**When** the session owner selects Back to lobby, Start game or Next round
**Then** no confirmation dialog must be visible

**Scenario 15 - Cancel closes the dialog without any change**
**Given** a confirmation dialog is visible
**When** the player selects Cancel
**Then** the confirmation dialog must no longer be visible
**And** no change must be made to the session

**Scenario 16 - Dialog updates when the session state changes**
**Given** a confirmation dialog is visible
**When** the session state changes
**Then** the dialog must be updated to reflect the current session state
**And** the confirm button must be disabled if the action is no longer available

**Scenario 17 - Leave dialog wording for other players**
**Given** a player who is not the session owner has selected Leave session
**When** the confirmation dialog is visible
**Then** the text "Leave this session? You will no longer take part. Your score stays on the leaderboard." must be visible

**Scenario 18 - Leave dialog wording for the session owner**
**Given** the session owner has selected Leave session
**When** the confirmation dialog is visible
**Then** the text "Leave this session? Another player will become the owner if one is available. Your score stays on the leaderboard." must be visible

**Scenario 19 - End session dialog wording**
**Given** the session owner has selected End session
**When** the confirmation dialog is visible
**Then** the text "End the session for everyone? The final leaderboard will be displayed." must be visible

**Scenario 20 - Close voting early dialog wording**
**Given** the session owner has selected Close voting early
**When** the confirmation dialog is visible
**Then** the text "Close voting early? Unconfirmed responses will not count. Fewer than two valid insider votes voids the round." must be visible
**And** the number of missing responses for each role must not be visible
**And** a Close voting button and a Cancel button must be visible

**Scenario 21 - Void round dialog wording**
**Given** the session owner has selected Void round
**When** the confirmation dialog is visible
**Then** the text "Void this round? No points will be awarded; any points already awarded for this round will be reversed." must be visible

**Scenario 22 - Transfer ownership dialog wording**
**Given** the session owner has chosen a player to become the session owner
**When** the confirmation dialog is visible
**Then** the text "Make <handle> the session owner? You will remain a player." must be visible with the chosen player's handle

**Scenario 23 - Confirm buttons use the menu option names**
**Given** a Leave session, End session, Void round or Transfer ownership confirmation dialog is visible
**When** the player reads the dialog
**Then** a confirm button with the same label as the selected menu option must be visible
**And** a Cancel button must be visible

**Scenario 24 - Overflow menu can be used with a keyboard**
**Given** the overflow menu button is visible
**When** the player opens the overflow menu and moves between its options using a keyboard
**Then** each option must show a visible focus indicator
**And** each option must be operable using the keyboard

**Scenario 25 - Focus moves into the dialog and returns afterwards**
**Given** the player has selected an action that needs confirmation
**When** the confirmation dialog opens
**Then** keyboard focus must move into the dialog
**And** keyboard focus must stay within the dialog while it is visible
**And** keyboard focus must return to the overflow menu button when the dialog closes

# Gap Analysis
No gaps identified.
