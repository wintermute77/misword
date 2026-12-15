# TL;DR
_Summary only — the sections below are the specification._
- Adds the session lobby: session code, Copy link, Share link and a live list of players with icons and scores.
- The session owner is marked and is the only player who can start a round, once three connected players are present.
- Verify with two players, then a third: Start game must become available to the session owner only.
- Easy to miss: a failed copy must never report success, and cancelling a share is not an error.

# Title
Show the session lobby with players, invite links and round start

# User Story Statement
**As a** player,
**I want** to see who is in my session, invite others with the session code or link, and know when the game is ready to start,
**So that** the group can gather in one place and the session owner can start a round once enough players are present.

# Design References
- Desktop | Small Desktop | Tablet | Mobile

# Design Specifications
- 

# Out of Scope
- A dedicated player management screen
- Removal of inactive players by the session owner

# Open Questions
- What is the maximum group size?

# Acceptance Criteria

## Back-End Outcomes

**Scenario 1 - Session lobby lists active and waiting players only**
**Given** a session has active, waiting and departed players
**When** the session lobby's list of players is sent to a player
**Then** the list must include every active player
**And** the list must include every waiting player
**And** the list must not include any departed player

**Scenario 2 - Start request with fewer than three connected players is rejected**
**Given** fewer than three connected players are in the session lobby
**When** a request to start a round is received from the session owner
**Then** the request must be rejected
**And** no round must start

**Scenario 3 - Start request from a player who is not the session owner is rejected**
**Given** at least three connected players are in the session lobby
**When** a request to start a round is received from a player who is not the session owner
**Then** the request must be rejected
**And** no round must start

**Scenario 4 - Waiting players count towards the minimum once connected**
**Given** a player who joined during a round has been added to the session lobby
**And** the player is connected
**When** the number of players available to start a round is counted
**Then** the player must be included in the count

**Scenario 5 - Disconnected players do not count towards the minimum**
**Given** a player in the session lobby is disconnected
**When** the number of players available to start a round is counted
**Then** the player must not be included in the count

## Front-End Outcomes

**Scenario 6 - Session lobby shows the session code and sharing controls**
**Given** a player is in the session lobby
**When** the session lobby is visible
**Then** the session code must be visible prominently
**And** a Copy link button must be visible
**And** a Share link button must be visible

**Scenario 7 - Session lobby lists every player with handle, icon and score**
**Given** a player is in the session lobby
**When** the session lobby is visible
**Then** every player in the list must be visible with their handle
**And** every player in the list must be visible with their player icon
**And** every player in the list must be visible with their current total score

**Scenario 8 - Player's own entry is identified**
**Given** a player is in the session lobby
**When** the session lobby is visible
**Then** the player's own entry in the list must be marked as theirs

**Scenario 9 - Session owner is identified**
**Given** a player is in the session lobby
**When** the session lobby is visible
**Then** the session owner must be clearly marked as the session owner

**Scenario 10 - New player appears without a refresh**
**Given** a player is in the session lobby
**When** another player joins the session
**Then** the new player must appear in the list
**And** the player must not need to refresh the page

**Scenario 11 - Disconnected player is marked in the list**
**Given** a player is in the session lobby
**When** another player in the session disconnects
**Then** that player must be marked as disconnected in the list

**Scenario 12 - Other players' entries are not editable**
**Given** a player is in the session lobby
**When** the player selects another player's entry in the list
**Then** the other player's handle and player icon must not be editable

**Scenario 13 - Player who is not the session owner waits for the session owner**
**Given** a player who is not the session owner is in the session lobby
**When** the session lobby is visible
**Then** a message must be visible indicating that the player is waiting for the session owner to start the game
**And** the Start game button must not be visible

**Scenario 14 - Start game is disabled below three connected players**
**Given** the session owner is in the session lobby
**And** fewer than three connected players are in the session lobby
**When** the session lobby is visible
**Then** the Start game button must be disabled
**And** the text "At least three players are needed to start." must be visible

**Scenario 15 - Start game is enabled when a third connected player arrives**
**Given** the session owner is in the session lobby
**And** two connected players are in the session lobby
**When** a third connected player joins the session lobby
**Then** the Start game button must be enabled

**Scenario 16 - Selecting Start game starts the countdown**
**Given** the Start game button is enabled
**When** the session owner selects Start game
**Then** the countdown must be visible to every connected player in the session lobby

**Scenario 17 - Copy link reports success only after copying succeeds**
**Given** a player is in the session lobby
**When** the player selects Copy link
**And** the session URL is copied successfully
**Then** a message must be visible confirming that the link has been copied
**And** the copied session URL must not contain the player's resume credential

**Scenario 18 - Failed copy offers a selectable URL**
**Given** a player is in the session lobby
**When** the player selects Copy link
**And** the session URL cannot be copied
**Then** no copy success message must be visible
**And** the session URL must be visible as selectable text

**Scenario 19 - Share link opens the device's share options**
**Given** a player is in the session lobby
**And** the player's device supports native sharing
**When** the player selects Share link
**Then** the device's native share options must be visible with the session URL

**Scenario 20 - Share link copies the URL when native sharing is not supported**
**Given** a player is in the session lobby
**And** the player's device does not support native sharing
**When** the player selects Share link
**Then** the session URL must be copied
**And** a message must be visible confirming that the link has been copied

**Scenario 21 - Cancelling a share is not an error**
**Given** the device's native share options are visible
**When** the player cancels sharing
**Then** no error message must be visible
**And** the session lobby must remain visible

**Scenario 22 - Player icons have accessible names**
**Given** a player is using a screen reader in the session lobby
**When** the screen reader reads a player's entry in the list
**Then** the player icon must have an accessible name

**Scenario 23 - Session lobby can be used with a keyboard**
**Given** a player is in the session lobby
**When** the player moves between the session lobby's controls using a keyboard
**Then** each control must show a visible focus indicator
**And** each control must be operable using the keyboard

# Gap Analysis
No gaps identified.
