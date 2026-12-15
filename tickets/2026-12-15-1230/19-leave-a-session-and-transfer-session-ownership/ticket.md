# TL;DR
_Summary only — the sections below are the specification._
- Players can leave a session; their scores stay on the leaderboard, and the effect on a round in progress depends on their role and phase.
- The session owner can hand ownership to another connected player in the session lobby or between rounds.
- If the session owner leaves or disconnects for good, ownership passes automatically to the earliest-joined connected player.
- Easy to miss: a guesser who leaves, or anyone leaving during the countdown, voids the round.

# Title
Leave a session and transfer session ownership

# User Story Statement
**As a** player,
**I want** to leave a session when I need to, and the session to always have a session owner when ownership changes hands,
**So that** the session can carry on for everyone else when a player or the session owner leaves.

# Design References
- Desktop | Small Desktop | Tablet | Mobile

# Design Specifications
- 

# Developer Notes
- The time allowed for a disconnected session owner to reconnect before ownership passes automatically is an implementation decision.

# Acceptance Criteria

## Back-End Outcomes

**Scenario 1 - Leaving player becomes departed**
**Given** a player is in a session that has not ended
**When** a confirmed request to leave is received from that player
**Then** the player must be marked as departed
**And** the player must not take part in any later round
**And** the player's session total must be kept on the leaderboard

**Scenario 2 - Departed players are removed from the session lobby roster**
**Given** a player has left the session
**When** the session lobby roster is sent to the players
**Then** the departed player must not be in the roster

**Scenario 3 - Participant leaving during the countdown voids the round**
**Given** a round is in the countdown
**When** a participating player leaves the session
**Then** the round must be voided

**Scenario 4 - Guesser leaving before the round is resolved voids the round**
**Given** a round is in the clue phase or voting phase
**When** the guesser leaves the session
**Then** the round must be voided

**Scenario 5 - Insider leaving without a confirmed vote counts as missing**
**Given** a round is in the clue phase or voting phase
**And** an insider has not confirmed a vote
**When** the insider leaves the session
**Then** the insider's vote must be treated as missing
**And** the round must continue

**Scenario 6 - Insider's confirmed vote stays valid after leaving**
**Given** an insider has confirmed a valid vote
**When** the insider leaves the session
**Then** the insider's confirmed vote must remain valid

**Scenario 7 - Voting does not close automatically after an insider leaves**
**Given** an insider left the session without confirming a vote
**When** every remaining participating player has confirmed
**Then** voting must remain open until the session owner closes voting early

**Scenario 8 - Last departure closes the session**
**Given** every other player has left the session
**When** the last remaining player leaves
**Then** the session must be closed

**Scenario 9 - Departed player can join again as a new player**
**Given** a player has left a session
**When** that person joins the same session again
**Then** they must be added as a new player with a new identity
**And** their session total must be zero

**Scenario 10 - Session owner transfers ownership**
**Given** the session is in the session lobby or the inter-round phase
**When** a confirmed request to transfer ownership to a connected active player is received from the session owner
**Then** the chosen player must become the session owner
**And** the previous session owner must remain a player
**And** the session's phase must not change

**Scenario 11 - Transfer to an unavailable player is rejected**
**Given** a player is disconnected, waiting, departed or the session owner
**When** a request to transfer ownership to that player is received from the session owner
**Then** the request must be rejected

**Scenario 12 - Ownership passes when the session owner leaves**
**Given** at least one other active player is connected
**When** the session owner leaves the session
**Then** ownership must pass to the connected active player who joined the session earliest

**Scenario 13 - Ownership passes when the session owner stays disconnected**
**Given** the session owner has disconnected
**And** at least one other active player is connected
**When** the time allowed for the session owner to reconnect has passed
**Then** ownership must pass to the connected active player who joined the session earliest

**Scenario 14 - Ownership passes to a waiting player when the session owner leaves**
**Given** a round is in progress
**And** no other active player is connected
**And** a waiting player is connected
**When** the session owner leaves the session
**Then** the round in progress must be voided
**And** the waiting player must become an active player
**And** ownership must pass to that player

**Scenario 15 - Ownership passes to a waiting player when the session owner stays disconnected**
**Given** a round is in progress
**And** no other active player is connected
**And** a waiting player is connected
**When** the time allowed for the session owner to reconnect has passed
**Then** the round in progress must be voided
**And** the waiting player must become an active player
**And** ownership must pass to that player

**Scenario 16 - First player to reconnect becomes the session owner**
**Given** the session owner left while every other player was disconnected
**When** a player reconnects to the session
**Then** ownership must pass to that player

**Scenario 17 - New session owner has the same controls**
**Given** ownership has passed to another player
**When** the new session owner's screen is updated
**Then** the new session owner must be able to use every control that the previous session owner could use

## Front-End Outcomes

**Scenario 18 - Leaving player returns to the landing screen**
**Given** a player has confirmed Leave session
**When** the request succeeds
**Then** the landing screen must be visible to that player

**Scenario 19 - Transfer ownership opens a chooser of eligible players**
**Given** the session owner has opened the overflow menu in the session lobby or on the inter-round screen
**When** the session owner selects Transfer ownership
**Then** a list of connected active players other than the session owner must be visible

**Scenario 20 - Empty chooser explains why no player can be chosen**
**Given** no other active player is connected
**When** the session owner selects Transfer ownership
**Then** the text "No other connected players are available." must be visible
**And** no player must be selectable

**Scenario 21 - Chooser refreshes when the chosen player disconnects**
**Given** the session owner has chosen a player in the transfer ownership chooser
**When** the chosen player disconnects before the transfer is confirmed
**Then** the transfer must not be carried out
**And** the chooser must be visible with the updated list of connected active players

**Scenario 22 - Session owner is told the chosen player disconnected**
**Given** the chosen player disconnected before the transfer was confirmed
**When** the chooser is refreshed
**Then** the text "That player is no longer connected. Choose another player." must be visible

**Scenario 23 - Session owner is named in the session lobby**
**Given** ownership has changed
**When** the session lobby is visible
**Then** the text "<handle> is owner" must be visible with the new session owner's handle

**Scenario 24 - New session owner sees the owner controls**
**Given** a player has just become the session owner
**When** the player's screen is updated
**Then** the controls reserved for the session owner in the current phase must be visible to that player
**And** those controls must no longer be visible to the previous session owner

**Scenario 25 - Transfer chooser can be used with a keyboard**
**Given** the transfer ownership chooser is visible
**When** the session owner moves between the players using a keyboard
**Then** each player must show a visible focus indicator
**And** each player must be selectable using the keyboard

# Gap Analysis
No gaps identified.
