# TL;DR
_Summary only — the sections below are the specification._
- Adds the landing screen and Start a session, which creates a session owned by that player.
- The session gets a unique four-digit session code, a session URL and a generated identity for its creator.
- Verify by starting a session and checking the player goes straight to the session lobby as session owner.
- Easy to miss: a double tap must create only one session, and a failed start must show an error and allow a retry.

# Title
Create a session from the landing screen

# User Story Statement
**As a** player,
**I want** to start a new session from the landing screen and receive a session code and session URL to share,
**So that** I can invite the other players in my group to join quickly, without anyone creating an account.

# Design References
- Desktop | Small Desktop | Tablet | Mobile

# Design Specifications
- 

# Developer Notes
- The server is authoritative, and controls in the player's interface are not security boundaries.
- Session codes belonging to expired sessions may be reused.

# Out of Scope
- Account creation and authentication
- Behaviour when no session code is available

# Open Questions
- What icon set and generated handle vocabulary will be used?

# Acceptance Criteria

## Back-End Outcomes

**Scenario 1 - Starting a session creates a session owned by the player**
**Given** a player is not a member of a session
**When** the player's request to start a session is received
**Then** a new session must be created
**And** the player must be the session owner

**Scenario 2 - New session receives a unique four-digit session code**
**Given** a player is not a member of a session
**When** the player's request to start a session is received
**Then** the new session must be given a four-digit numeric session code
**And** the session code must be unique among active sessions

**Scenario 3 - New session receives an unguessable identifier and a session URL**
**Given** a player is not a member of a session
**When** the player's request to start a session is received
**Then** the new session must be given a separate, unguessable internal identifier
**And** the new session must be given a unique, shareable session URL
**And** the session URL must not contain the player's resume credential

**Scenario 4 - Session owner receives a generated identity**
**Given** a player is not a member of a session
**When** the player's request to start a session is received
**Then** the player must be assigned a randomly generated handle
**And** the player must be assigned a randomly selected player icon
**And** the player must be assigned a score of zero
**And** the player must be assigned a unique internal player identifier

**Scenario 5 - Session owner receives a resume credential**
**Given** a player is not a member of a session
**When** the player's request to start a session is received
**Then** the server must issue the player an unguessable resume credential that applies only to that session

**Scenario 6 - Repeated start requests create only one session**
**Given** a request to start a session from a player's device is still pending
**When** a repeated request to start a session is received from the same device
**Then** only one session must be created

## Front-End Outcomes

**Scenario 7 - Landing screen offers both session options**
**Given** a player is not a member of a session
**When** the player visits the game URL
**Then** the landing screen must be visible
**And** a Start a session button must be visible
**And** a Join a session button must be visible
**And** a How to play link must be visible

**Scenario 8 - Join a session opens code entry**
**Given** the landing screen is visible
**When** the player selects Join a session
**Then** the screen for entering a four-digit session code must be visible

**Scenario 9 - How to play opens the help screen**
**Given** the landing screen is visible
**When** the player selects How to play
**Then** the How to play screen must be visible
**And** the player must be able to dismiss it and return to the landing screen

**Scenario 10 - Starting a session opens the session lobby directly**
**Given** the landing screen is visible
**When** the player selects Start a session
**And** the session is created successfully
**Then** the session lobby must be visible without any intermediate screen
**And** the session code must be visible to the session owner
**And** the session URL must be available to the session owner to share

**Scenario 11 - Resume credential is stored on the player's device**
**Given** the landing screen is visible
**When** the player selects Start a session
**And** the session is created successfully
**Then** the player's resume credential must be stored on the player's device

**Scenario 12 - Start a session button ignores repeated taps**
**Given** the player has selected Start a session
**And** the request to start the session is still pending
**When** the player selects Start a session again
**Then** the Start a session button must not accept the repeated selection

**Scenario 13 - Failed session start allows a retry**
**Given** the landing screen is visible
**When** the player selects Start a session
**And** the session cannot be created
**Then** the landing screen must remain visible
**And** the player must be able to select Start a session again

**Scenario 14 - Error message visible when a session cannot be created**
**Given** the landing screen is visible
**When** the player selects Start a session
**And** the session cannot be created
**Then** an error message must be visible indicating that the session could not be started

**Scenario 15 - Session start error is announced to screen readers**
**Given** a player is using a screen reader on the landing screen
**When** the error message for a failed session start becomes visible
**Then** the screen reader must announce the error message

**Scenario 16 - Landing screen buttons can be used with a keyboard**
**Given** the landing screen is visible
**When** the player moves between the buttons using a keyboard
**Then** each button must show a visible focus indicator
**And** each button must be operable using the keyboard

# Gap Analysis
No gaps identified.
