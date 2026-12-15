# TL;DR
_Summary only — the sections below are the specification._
- Sets up hosting for the game and the live connection between each player's device and the server.
- Changes on the server must appear on every connected player's screen within one second, without a refresh.
- Verify on a mobile phone and a desktop browser by timing how quickly a change reaches every player.
- Each player receives only what their role and game phase permit, and screen readers must not read the role or target aloud.

# Title
Host the application on Cloudflare Workers with live updates

# User Story Statement
**As a** player,
**I want** the game to load in the web browser on my mobile phone and to stay in step with the session as it changes,
**So that** every player in the group sees the current session and round state live, without refreshing.

# Design References
- Desktop | Small Desktop | Tablet | Mobile

# Design Specifications
- 

# Developer Notes
- The application is to be hosted on Cloudflare Workers.
- Live updates must use Cloudflare's WebSocket integration for Workers.
- The server is authoritative for session membership, session ownership, round state and phase transitions, item-set and target selection, guesser selection, speaking order, player votes and item selections, score calculation, and round and session history.

# Out of Scope
- Connection loss and reconnection behaviour

# Open Questions
- What framework and persistence will be used?

# Acceptance Criteria

## Back-End Outcomes

**Scenario 1 - Updated session state is sent to every connected player**
**Given** several players are connected to a session
**When** the session state changes on the server
**Then** the server must send the updated session state to every connected player in the session

**Scenario 2 - Each player receives only the information they are permitted to see**
**Given** a player is connected to a session
**When** the server sends the session state to that player
**Then** the session state sent must contain only the information that the player's role and the current game phase permit

## Front-End Outcomes

**Scenario 3 - Application loads on a mobile phone**
**Given** the application is hosted
**When** a player visits the game URL in a web browser on a mobile phone
**Then** the application must load

**Scenario 4 - Application loads on a desktop computer**
**Given** the application is hosted
**When** a player visits the game URL in a web browser on a desktop computer
**Then** the application must load

**Scenario 5 - Screen shows the updated session state without a refresh**
**Given** a player has the application open and is connected to a session
**When** the player's device receives an updated session state
**Then** the player's screen must show the updated session state
**And** the player must not need to refresh the page

**Scenario 6 - Updated session state appears within one second**
**Given** several players are connected to a session
**When** the session state changes on the server
**Then** every connected player's screen must show the updated session state within one second

**Scenario 7 - Screen reader announces a game phase change**
**Given** a player is using a screen reader and is connected to a session
**When** the player's screen shows a new game phase
**Then** the screen reader must announce the new game phase, in line with applicable accessibility guidelines

**Scenario 8 - Screen reader does not read private information aloud**
**Given** a player is using a screen reader and is connected to a session
**When** the player's screen shows their role or the target item
**Then** the screen reader must not read the role or the target item aloud by default

# Gap Analysis
No gaps identified.
