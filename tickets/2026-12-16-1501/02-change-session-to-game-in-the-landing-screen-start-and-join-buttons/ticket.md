# TL;DR
_Summary only — the sections below are the specification._
- The landing screen Start and Join button labels use "Game" instead of "Session".
- It comes from testing feedback, to make the landing screen more friendly.
- To verify, check that the labels read "Start a game" and "Join a game", that screen readers announce the same labels, and that the screen the Join button opens has the Title "Join a game".
- Easy to miss: "session owner" wording elsewhere in the application stays as it is.

# Title
Change Session to Game in the landing screen Start and Join buttons

# User Story Statement
**As a** player,
**I want** the Start and Join buttons on the landing screen to say "Game" instead of "Session",
**So that** the landing screen feels more friendly.

# Design References
- Desktop | Small Desktop | Tablet | Mobile

# Design Specifications
- 

# Out of Scope
- Changing the "session owner" wording used elsewhere in the application.

# Acceptance Criteria
**Scenario 1 - Start button label reads "Start a game"**
**Given** the player has the address of the application
**When** the player opens the landing screen
**Then** the Start button label must read "Start a game"

**Scenario 2 - Join button label reads "Join a game"**
**Given** the player has the address of the application
**When** the player opens the landing screen
**Then** the Join button label must read "Join a game"

**Scenario 3 - Screen reader announces the new Start button label**
**Given** the player uses a screen reader
**When** the player moves to the Start button
**Then** the screen reader must announce the same button label that is visible on the Start button

**Scenario 4 - Screen reader announces the new Join button label**
**Given** the player uses a screen reader
**When** the player moves to the Join button
**Then** the screen reader must announce the same button label that is visible on the Join button

**Scenario 5 - Join screen Title reads "Join a game"**
**Given** the player is on the landing screen
**When** the player selects the Join button
**Then** the Title of the screen that opens must read "Join a game"

# Gap Analysis

No gaps identified.
