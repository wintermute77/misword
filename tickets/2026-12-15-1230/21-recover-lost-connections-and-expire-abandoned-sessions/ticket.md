# TL;DR
_Summary only — the sections below are the specification._
- A player who refreshes or briefly loses their connection returns as the same player, with their role, score and acknowledged choices.
- While disconnected, a banner appears, actions are disabled and the game retries automatically; a manual Retry follows if that fails.
- A guesser who stays disconnected voids the round; an insider who stays disconnected counts as a missing vote.
- Abandoned and completed sessions expire, and their session codes can be reused.

# Title
Recover lost connections and expire abandoned sessions

# User Story Statement
**As a** player,
**I want** to return to my session as the same player after a refresh or a lost connection,
**So that** a refresh or a brief loss of signal does not cost me my place, role or score.

# Design References
- Desktop | Small Desktop | Tablet | Mobile

# Design Specifications
- 

# Developer Notes
- The time allowed before a disconnection counts as permanent, the number of automatic reconnection attempts and the retention period before a session expires are implementation decisions.
- The resume credential must never be included in a shared session URL.

# Acceptance Criteria

## Back-End Outcomes

**Scenario 1 - Joining player receives a resume credential**
**Given** a player is joining a session
**When** the player is added to the session
**Then** the player must be issued a resume credential that cannot be guessed
**And** the credential must be valid for that session only

**Scenario 2 - Valid resume credential restores the same player**
**Given** a player holds a valid resume credential for a session
**When** the player reconnects to the session with that credential
**Then** the player must be restored with the same identity, handle, icon and session total
**And** the player's role and server-acknowledged choices in the current round must be kept
**And** no duplicate player must be created

**Scenario 3 - Joining without a resume credential creates a new player**
**Given** a person opens a session URL without a resume credential for that session
**When** the person joins the session
**Then** a new player must be created
**And** the new player must not be merged with an existing player who has the same handle

**Scenario 4 - Reconnecting player receives the current session state**
**Given** a player has reconnected with a valid resume credential
**When** the session state is sent to the player
**Then** it must contain the current session state that the player's role permits
**And** it must not contain any secret round information that the player's role does not permit

**Scenario 5 - Temporarily disconnected player stays in the round**
**Given** a participating player has disconnected during a round
**When** the round continues
**Then** the player must remain a participating player in that round

**Scenario 6 - Insider who stays disconnected counts as a missing vote**
**Given** an insider has not confirmed a vote
**When** the insider's disconnection becomes permanent
**Then** the insider's vote must be treated as missing

**Scenario 7 - Insider's confirmed vote stays valid after disconnecting**
**Given** an insider has confirmed a valid vote
**When** the insider's disconnection becomes permanent
**Then** the insider's confirmed vote must remain valid

**Scenario 8 - Guesser who stays disconnected voids the round**
**Given** a round has not been resolved
**When** the guesser's disconnection becomes permanent
**Then** the round must be voided

**Scenario 9 - Former session owner returns as an ordinary player**
**Given** ownership passed to another player while the session owner was disconnected
**When** the former session owner reconnects
**Then** the former session owner must be restored as an ordinary player

**Scenario 10 - Invalid or expired resume credential is rejected**
**Given** a player holds a resume credential that is invalid or belongs to an expired session
**When** the player tries to reconnect with that credential
**Then** the request must be rejected

**Scenario 11 - Session with nobody connected stays recoverable**
**Given** every player in a session is disconnected
**And** not every player has left the session
**When** players reconnect before the session expires
**Then** the session must be restored with its current state

**Scenario 12 - Abandoned and completed sessions expire**
**Given** a session has been abandoned or has ended
**When** its retention period has passed
**Then** the session must expire

**Scenario 13 - Expired session codes can be reused**
**Given** a session has expired
**When** a new session is created
**Then** the expired session's session code must be available for the new session

## Front-End Outcomes

**Scenario 14 - Resume credential is stored in the browser**
**Given** a player has joined a session
**When** the resume credential is issued
**Then** the credential must be stored in the player's browser

**Scenario 15 - Refreshing the page restores the player's screen**
**Given** a player has a stored resume credential for a session
**When** the player refreshes the browser
**Then** the screen for the player's current phase and role must be visible

**Scenario 16 - Refresh after confirming a vote keeps it locked**
**Given** a player has confirmed their choice in the voting phase
**When** the player refreshes the browser
**Then** the player's role must be unchanged
**And** the confirmed choice must be visible as confirmed
**And** the options must not be selectable

**Scenario 17 - Connection loss shows a reconnecting banner**
**Given** a player is in a session
**When** the player's connection is lost
**Then** the text "Connection lost. Reconnecting..." must be visible in a banner over the last screen the player was permitted to see
**And** every control that changes the session must be disabled

**Scenario 18 - Reconnection removes the banner and updates the screen**
**Given** the reconnecting banner is visible
**When** the connection is restored
**Then** the banner must no longer be visible
**And** the screen must be updated to the current session state
**And** any dialog or pending action that no longer applies must be closed

**Scenario 19 - Manual retry is offered when automatic reconnection fails**
**Given** the reconnecting banner is visible
**When** the automatic reconnection attempts have all failed
**Then** a Retry button must be visible
**And** an option to return to the landing screen must be visible

**Scenario 20 - Failed reconnection uses the agreed wording**
**Given** the automatic reconnection attempts have all failed
**When** the banner is visible
**Then** the text "Unable to reconnect." must be visible
**And** a button with the label "Retry" must be visible
**And** a button with the label "Return home" must be visible

**Scenario 21 - Invalid or expired credential returns the player to the landing screen**
**Given** a player's resume credential has been rejected
**When** the rejection is received
**Then** the landing screen must be visible
**And** an explanation that the session cannot be resumed must be visible

**Scenario 22 - Rejected credential explanation wording**
**Given** a player's resume credential has been rejected
**When** the landing screen is visible
**Then** the text "This session has ended or expired. Start or join a new session." must be visible

**Scenario 23 - Disconnected status is visible in the session lobby**
**Given** a player in the session is disconnected
**When** the session lobby is visible
**Then** that player's entry must be visible with a disconnected status

**Scenario 24 - Connection loss is announced to screen readers**
**Given** a player is using a screen reader
**When** the reconnecting banner becomes visible
**Then** the screen reader must announce that the connection was lost

# Gap Analysis
No gaps identified.
