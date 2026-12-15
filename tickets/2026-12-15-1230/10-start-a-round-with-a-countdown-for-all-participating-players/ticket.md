# TL;DR
_Summary only — the sections below are the specification._
- When the session owner starts a round, the participating players are fixed and each sees a three-second countdown from three to zero.
- The server controls the countdown, so it ends at the same moment for everyone.
- Verify that no items, target item or roles reach any player before the countdown ends.
- Easy to miss: a repeated start must create only one round, and disconnected players are left out of the round.

# Title
Start a round with a countdown for all participating players

# User Story Statement
**As a** session owner,
**I want** to start a round and have every participating player see a countdown from three to zero before the round begins,
**So that** every player is ready and the round begins for everyone at the same moment.

# Design References
- Desktop | Small Desktop | Tablet | Mobile

# Design Specifications
- 

# Acceptance Criteria

## Back-End Outcomes

**Scenario 1 - Starting a round fixes the participating players**
**Given** at least three connected players are in the session lobby
**And** no round is in progress
**When** a request to start a round is received from the session owner
**Then** a round must be created
**And** every connected player in the session must become a participating player for that round
**And** the participating players must not change for the rest of the round

**Scenario 2 - Disconnected players are left out of the round**
**Given** a player in the session is disconnected
**When** the session owner starts a round
**Then** the disconnected player must not be a participating player for that round

**Scenario 3 - Connected waiting players take part in the next round**
**Given** a waiting player is connected
**When** the session owner starts the next round
**Then** the waiting player must become a participating player for that round

**Scenario 4 - Round is set up on the server when it starts**
**Given** the session owner has started a round
**When** the round is created
**Then** the item set, target item, guesser and speaking order must be assigned on the server

**Scenario 5 - Repeated start requests create only one round**
**Given** a request to start a round has been received from the session owner
**When** a repeated request to start a round is received from the session owner
**Then** only one round must be created

**Scenario 6 - Start request is rejected while a round is in progress**
**Given** a round is in progress
**When** a request to start a round is received from the session owner
**Then** the request must be rejected
**And** no new round must be created

**Scenario 7 - No secret round information is sent during the countdown**
**Given** a round's countdown is running
**When** session information is sent to any player
**Then** it must not contain the round's items
**And** it must not contain the target item
**And** it must not contain any player's role

**Scenario 8 - Countdown ends at the server's deadline**
**Given** a round's countdown is running
**When** the server's countdown deadline is reached
**Then** the round must move to the clue phase
**And** each participating player must be sent the round information that their role permits

## Front-End Outcomes

**Scenario 9 - Countdown appears over the session lobby**
**Given** the participating players are in the session lobby
**When** the session owner starts a round
**Then** a countdown from three to zero must be visible over the session lobby on every participating player's screen

**Scenario 10 - Countdown appears over the inter-round screen**
**Given** the participating players are on the inter-round screen
**When** the session owner starts the next round
**Then** a countdown from three to zero must be visible over the inter-round screen on every participating player's screen

**Scenario 11 - Countdown shows the round number and a prompt**
**Given** the session owner has started a round
**When** the countdown is visible
**Then** the round number must be visible
**And** the text "Get ready!" must be visible

**Scenario 12 - Countdown lasts three seconds**
**Given** the session owner has started a round
**When** the countdown starts
**Then** each number must be visible for one second
**And** the round screen must be visible three seconds after the countdown starts

**Scenario 13 - Round screen appears when the countdown ends**
**Given** a round's countdown is visible
**When** the countdown reaches zero
**Then** the round screen must be visible on every participating player's screen

**Scenario 14 - Countdown ends at the same time for every player**
**Given** a round's countdown is visible on several players' screens
**When** the server's countdown deadline is reached
**Then** the countdown must end at the same moment on every participating player's screen

**Scenario 15 - Start game ignores repeated taps**
**Given** the session owner has selected Start game
**And** the request to start the round is still pending
**When** the session owner selects Start game again
**Then** the Start game button must not accept the repeated selection

**Scenario 16 - Countdown is announced to screen readers**
**Given** a participating player is using a screen reader
**When** the countdown starts
**Then** the screen reader must announce that the round is starting

# Gap Analysis
No gaps identified.
