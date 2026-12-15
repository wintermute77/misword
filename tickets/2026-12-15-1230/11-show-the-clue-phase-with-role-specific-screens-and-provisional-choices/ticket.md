# TL;DR
_Summary only — the sections below are the specification._
- Adds the clue phase screen: five items, the player's secret role and the speaking order, in one layout for both roles.
- Insiders see the target item marked and can provisionally pick a suspect; the guesser sees no target and can provisionally pick an item.
- Only the session owner can end the clue phase, and provisional choices carry into voting.
- Verify that the guesser's device never receives the target item and insiders never receive the guesser's identity.

# Title
Show the clue phase with role-specific screens and provisional choices

# User Story Statement
**As a** player,
**I want** to see the round's items, my secret role and the speaking order, and to mark a provisional choice while the spoken clues are given,
**So that** I can follow the clues and work towards my role's objective without revealing my role through how I use my phone.

# Design References
- Desktop | Small Desktop | Tablet | Mobile

# Design Specifications
- 

# Out of Scope
- Automated clue validation
- A dedicated discussion phase
- Electronic turn advancement, including a per-player button to mark a clue as given and tracking of the current speaker

# Acceptance Criteria

## Back-End Outcomes

**Scenario 1 - Insider receives the items and the target item**
**Given** a round has entered the clue phase
**When** the round information is sent to an insider
**Then** it must contain the five items
**And** it must identify the target item
**And** it must not identify the guesser

**Scenario 2 - Guesser receives the items without the target item**
**Given** a round has entered the clue phase
**When** the round information is sent to the guesser
**Then** it must contain the five items
**And** it must not identify the target item

**Scenario 3 - Session owner receives no extra secret information**
**Given** the session owner is a participating player in a round in the clue phase
**When** the round information is sent to the session owner
**Then** it must contain only the information that the session owner's role permits

**Scenario 4 - Insider's provisional suspect is recorded**
**Given** a round is in the clue phase
**When** a provisional selection of another participating player is received from an insider
**Then** the selection must be recorded as that insider's provisional suspect
**And** it must replace any earlier provisional suspect from that insider

**Scenario 5 - Guesser's provisional item is recorded**
**Given** a round is in the clue phase
**When** a provisional selection of one of the five items is received from the guesser
**Then** the selection must be recorded as the guesser's provisional item
**And** it must replace any earlier provisional item from the guesser

**Scenario 6 - Insider cannot select themselves**
**Given** a round is in the clue phase
**When** an insider's provisional selection of themselves is received
**Then** the selection must be rejected

**Scenario 7 - Item selection from an insider is rejected**
**Given** a round is in the clue phase
**When** an item selection is received from an insider
**Then** the selection must be rejected

**Scenario 8 - Player selection from the guesser is rejected**
**Given** a round is in the clue phase
**When** a player selection is received from the guesser
**Then** the selection must be rejected

**Scenario 9 - Provisional selections stay private**
**Given** players have made provisional selections in the clue phase
**When** round information is sent to any player
**Then** it must not contain any other player's provisional selection

**Scenario 10 - End clues moves the round to voting**
**Given** a round is in the clue phase
**When** a request to end the clue phase is received from the session owner
**Then** the round must move to the voting phase
**And** every provisional selection must be kept

**Scenario 11 - End clues from another player is rejected**
**Given** a round is in the clue phase
**When** a request to end the clue phase is received from a player who is not the session owner
**Then** the request must be rejected

## Front-End Outcomes

**Scenario 12 - Insider sees their role and the target item**
**Given** an insider's round screen is in the clue phase
**When** the round screen is visible
**Then** text telling the player that they are an insider must be visible
**And** the target item must be marked with a text label, not by colour alone
**And** the target marker must look different from a provisional selection

**Scenario 13 - Insider sees the insider wording**
**Given** an insider's round screen is in the clue phase
**When** the round screen is visible
**Then** the text "You are an insider" must be visible
**And** the text "Conceal the target" must be visible
**And** the text "Tap to select suspect" must be visible above the speaking order list

**Scenario 14 - Guesser sees their role without a target item**
**Given** the guesser's round screen is in the clue phase
**When** the round screen is visible
**Then** text telling the player that they are the guesser must be visible
**And** no item must be marked as the target item

**Scenario 15 - Guesser sees the guesser wording**
**Given** the guesser's round screen is in the clue phase
**When** the round screen is visible
**Then** the text "You are the guesser" must be visible
**And** the text "Find the target. Blend in." must be visible
**And** the text "Tap to select target" must be visible above the items

**Scenario 16 - Both roles share the same layout**
**Given** a round is in the clue phase
**When** the round screen is visible to an insider and to the guesser
**Then** both must show the five items as full-width rows of equal visual weight
**And** both must show the speaking order as a numbered list
**And** both must show the player's own position in the speaking order

**Scenario 17 - Guidance appears above the list the player can select from**
**Given** a round is in the clue phase
**When** the round screen is visible
**Then** the insider's selection guidance must be visible above the speaking order list
**And** the guesser's selection guidance must be visible above the items

**Scenario 18 - Insider selects a suspect provisionally**
**Given** an insider's round screen is in the clue phase
**When** the insider taps another player in the speaking order list
**Then** that player must be marked as the insider's provisional suspect

**Scenario 19 - Insider changes their provisional suspect**
**Given** an insider has a provisional suspect
**When** the insider taps a different player in the speaking order list
**Then** the different player must be marked as the provisional suspect
**And** the previous player must no longer be marked

**Scenario 20 - Insider cannot select themselves on screen**
**Given** an insider's round screen is in the clue phase
**When** the insider taps their own entry in the speaking order list
**Then** their own entry must not become selected

**Scenario 21 - Guesser selects an item provisionally**
**Given** the guesser's round screen is in the clue phase
**When** the guesser taps an item
**Then** that item must be marked as the guesser's provisional item

**Scenario 22 - Guesser changes their provisional item**
**Given** the guesser has a provisional item
**When** the guesser taps a different item
**Then** the different item must be marked as the provisional item
**And** the previous item must no longer be marked

**Scenario 23 - Guesser's speaking order list is read-only**
**Given** the guesser's round screen is in the clue phase
**When** the guesser taps a player in the speaking order list
**Then** no player must become selected

**Scenario 24 - Only the session owner sees End clues**
**Given** a round is in the clue phase
**When** the round screen is visible
**Then** the End clues button must be visible to the session owner
**And** the End clues button must not be visible to any other player

**Scenario 25 - Players other than the session owner see a waiting message**
**Given** a player who is not the session owner is in the clue phase
**When** the round screen is visible
**Then** the text "Waiting for clues to finish" must be visible in the footer

**Scenario 26 - Voting screen keeps provisional choices**
**Given** players have provisional selections in the clue phase
**When** the session owner selects End clues
**Then** every participating player's screen must move to the voting phase
**And** each player's provisional selection must still be marked

**Scenario 27 - Selecting does not shift the layout**
**Given** a round is in the clue phase
**When** a player makes or changes a provisional selection
**Then** the position of the items and the speaking order list must not change

**Scenario 28 - Long item labels wrap in full**
**Given** an item has a long label
**When** the round screen is visible
**Then** the full item label must be readable without being cut off
**And** the target item's label must never be cut off

**Scenario 29 - Round screen scrolls as one page with a sticky footer**
**Given** the round screen does not fit on the player's screen
**When** the player scrolls
**Then** the whole round screen must scroll as a single page
**And** the footer must stay visible
**And** the footer must not cover the last row of the speaking order list

**Scenario 30 - No role-specific sound or vibration**
**Given** a round has entered the clue phase
**When** the round screen becomes visible
**Then** the player's device must not play a sound or vibrate in a way that differs between insiders and the guesser

**Scenario 31 - Screen reader reads the role and target item only on request**
**Given** a player is using a screen reader in the clue phase
**When** the round screen becomes visible
**Then** the screen reader must not read the player's role or the target item aloud automatically
**And** the player must be able to move to the role text and the target item to have them read

**Scenario 32 - Round screen can be used with a keyboard**
**Given** a round is in the clue phase
**When** the player moves between the round screen's controls using a keyboard
**Then** each control must show a visible focus indicator
**And** each control must be operable using the keyboard
**And** the items and the speaking order list must each be presented to assistive technology as a group of options

# Gap Analysis
No gaps identified.
