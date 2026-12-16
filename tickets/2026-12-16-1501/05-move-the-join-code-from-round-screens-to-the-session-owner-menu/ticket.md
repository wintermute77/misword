# TL;DR
_Summary only — the sections below are the specification._
- The join code no longer appears on any screen during a round, and the session owner can find it through a "Show join code" item in the menu instead.
- Testing feedback found the join code unnecessary on the clue screen.
- To verify, play a round as the session owner and as another player, checking each round screen and the menu.
- Easy to miss: focus moves to the join code, which screen readers announce digit by digit.

# Title
Move the join code from round screens to the session owner menu

# User Story Statement
**As a** session owner,
**I want** the join code to be removed from the screens of a round and to be available to me as a menu item,
**So that** the round screens show only what players need during the round, and I can still find the join code when someone wants to join.

# Design References
- Desktop | Small Desktop | Tablet | Mobile

# Design Specifications
- 

# Acceptance Criteria
**Scenario 1 - Join code is hidden on the clue screen**
**Given** a round is in the clue phase
**When** the clue screen opens
**Then** the join code must be hidden

**Scenario 2 - Join code is hidden on all screens during a round**
**Given** a round has started
**When** any screen of the round opens, from the clue screen to the round results screen
**Then** the join code must be hidden

**Scenario 3 - Session owner sees the join code menu item**
**Given** a round has started
**And** the player is the session owner
**When** the player opens the menu on any screen of the round
**Then** a menu item labelled "Show join code" must be visible

**Scenario 4 - Selecting the menu item shows the join code**
**Given** the session owner has opened the menu during a round
**When** the session owner selects "Show join code"
**Then** the four-digit join code must be visible, including any leading zeros
**And** an option to close it and return to the round must be visible

**Scenario 5 - Other players do not see the join code menu item**
**Given** a round has started
**And** the player is not the session owner
**When** the player opens the menu on any screen of the round
**Then** the menu item for the join code must be hidden

**Scenario 6 - Screen reader announces the join code**
**Given** the session owner uses a screen reader
**When** the session owner selects "Show join code"
**Then** focus must move to the join code
**And** the screen reader must announce the join code digit by digit

**Scenario 7 - Focus returns to the menu when the join code closes**
**Given** the join code is visible to the session owner
**When** the session owner closes it
**Then** focus must return to the control that opened the menu

# Gap Analysis

No gaps identified.

# Observations

- **Terminology:** the four-digit code that players enter to join a session — wording used: "join code". Consider whether a dictionary entry should be added.
