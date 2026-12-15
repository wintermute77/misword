# TL;DR
_Summary only — the sections below are the specification._
- A player who joins during a countdown, clue phase or voting becomes a waiting player and sees the late-joiner screen.
- Waiting players can edit their handle and icon, but receive no items, roles, votes or confirmation counts from the current round.
- When the round ends, waiting players become active, see only the leaderboard, and take part in the next round if connected.
- Verify by joining mid-round and checking nothing from the round reaches the new player.

# Title
Let players who join during a round wait for the next round

# User Story Statement
**As a** waiting player,
**I want** to join a session while a round is in progress and take part from the next round,
**So that** I can join at any time without disrupting the round in progress.

# Design References
- Desktop | Small Desktop | Tablet | Mobile

# Design Specifications
- 

# Acceptance Criteria

## Back-End Outcomes

**Scenario 1 - Player joining during a round becomes a waiting player**
**Given** a session is in the countdown, clue phase or voting phase
**When** a new player joins the session
**Then** the new player must be added to the session as a waiting player
**And** the new player must not become a participating player in the current round

**Scenario 2 - Player joining between rounds is not a waiting player**
**Given** a session is in the session lobby or the inter-round phase
**When** a new player joins the session
**Then** the new player must be added to the session as an active player

**Scenario 3 - New player starts with no score or history**
**Given** a new player has joined the session
**When** the player is added
**Then** the player's session total must be zero
**And** the player's selection history must be empty

**Scenario 4 - Waiting player receives no secret round information**
**Given** a waiting player is in the session
**When** session information is sent to the waiting player
**Then** it must not contain the current round's items or target item
**And** it must not contain any player's role
**And** it must not contain any player's provisional or confirmed choice
**And** it must not contain the number of players who have confirmed

**Scenario 5 - Waiting player can change their identity**
**Given** a waiting player is in the session
**When** a valid handle and icon change is received from the waiting player
**Then** the waiting player's handle and icon must be updated

**Scenario 6 - Waiting players become active when the round ends**
**Given** a waiting player is in the session
**When** the current round ends, whether scored or voided
**Then** the waiting player must become an active player

**Scenario 7 - Disconnected player is left out of the next round**
**Given** a former waiting player has become an active player
**And** the player is disconnected
**When** the session owner starts the next round
**Then** the player must not be a participating player in that round

## Front-End Outcomes

**Scenario 8 - Late-joiner screen appears when joining during a round**
**Given** a round is in the countdown, clue phase or voting phase
**When** a player joins the session
**Then** the late-joiner screen must be visible
**And** the session code must be visible

**Scenario 9 - Late-joiner screen tells the player when they will take part**
**Given** the late-joiner screen is visible
**When** the player reads the screen
**Then** the player's handle and icon must be visible
**And** the number of the round in progress must be visible
**And** text telling the player that they will join when the next round begins must be visible

**Scenario 10 - Late-joiner screen uses the agreed wording**
**Given** the late-joiner screen is visible
**When** the player reads the screen
**Then** the text "You're in!" must be visible
**And** the text "Round <number> is in progress" must be visible
**And** the text "You join when the next round begins." must be visible
**And** an Edit identity button and a Leave session button must be visible

**Scenario 11 - Late-joiner screen shows no round information**
**Given** the late-joiner screen is visible
**When** the round in progress changes phase
**Then** no items, roles, votes, guesses or confirmation counts must be visible

**Scenario 12 - Waiting player opens the identity sheet**
**Given** the late-joiner screen is visible
**When** the waiting player selects Edit identity
**Then** the identity sheet must be visible

**Scenario 13 - Leave session is available to the waiting player**
**Given** the late-joiner screen is visible
**When** the waiting player reads the screen
**Then** a Leave session control must be visible

**Scenario 14 - Session owner who is waiting sees the late-joiner screen**
**Given** the session owner is a waiting player
**And** a round is in progress
**When** the session owner's screen loads
**Then** the late-joiner screen must be visible to the session owner
**And** no secret round information must be visible to the session owner

**Scenario 15 - Waiting player moves on when the round ends**
**Given** the late-joiner screen is visible
**When** the round in progress ends, whether scored or voided
**Then** the late-joiner screen must no longer be visible
**And** the inter-round screen must be visible

**Scenario 16 - Former waiting player sees only the leaderboard**
**Given** a waiting player has become active at the end of a round
**When** the inter-round screen is visible
**Then** the leaderboard must be visible to that player
**And** the round results must not be visible to that player

**Scenario 17 - Waiting player sees the next countdown**
**Given** a former waiting player is connected
**When** the session owner starts the next round
**Then** the countdown must be visible on that player's screen

**Scenario 18 - Late-joiner screen can be used with a keyboard**
**Given** the late-joiner screen is visible
**When** the player moves between the screen's controls using a keyboard
**Then** each control must show a visible focus indicator
**And** each control must be operable using the keyboard

# Gap Analysis
No gaps identified.
