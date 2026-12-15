# TL;DR
_Summary only — the sections below are the specification._
- The session owner can end the session from the session lobby or between rounds, after confirming.
- Every player then sees the final leaderboard, with the winner or winners, shared ranks for ties and players who have left.
- After the session ends, nobody can join it or start another round, and returning home does not change the results.
- Check a session with tied and departed players, a voided round, and one with no scored rounds.

# Title
End the session and show the final leaderboard

# User Story Statement
**As a** session owner,
**I want** to end the session when the group has finished playing, and every player to see the final leaderboard,
**So that** the group can finish together and see who won.

# Design References
- Desktop | Small Desktop | Tablet | Mobile

# Design Specifications
- 

# Out of Scope
- A predetermined target score, number of rounds or other automatic winning condition

# Acceptance Criteria

## Back-End Outcomes

**Scenario 1 - Session owner ends the session**
**Given** the session is in the session lobby or the inter-round phase
**When** a confirmed request to end the session is received from the session owner
**Then** the session must be marked as ended
**And** the final leaderboard must be sent to every player in the session

**Scenario 2 - End session during a round is rejected**
**Given** a round is in the countdown, clue phase or voting phase
**When** a request to end the session is received from the session owner
**Then** the request must be rejected

**Scenario 3 - Final leaderboard includes departed players**
**Given** a player left the session before it ended
**When** the final leaderboard is produced
**Then** the departed player must be on the final leaderboard with their session total

**Scenario 4 - Tied players share a final rank**
**Given** two players have the same session total
**When** the final leaderboard is produced
**Then** both players must have the same rank
**And** the next player must have the rank that follows the number of players above them
**And** the tied players must be listed in alphabetical order of handle

**Scenario 5 - Every player with the highest total is a winner**
**Given** the session has ended after at least one scored round
**When** the final leaderboard is produced
**Then** every player with the highest session total must be identified as a winner

**Scenario 6 - No winner is identified when no round was scored**
**Given** no round was scored during the session
**When** the final leaderboard is produced
**Then** no player must be identified as a winner

**Scenario 7 - Nobody can join after the session ends**
**Given** the session has ended
**When** a request to join the session is received
**Then** the request must be rejected

**Scenario 8 - No round can start after the session ends**
**Given** the session has ended
**When** a request to start a round is received
**Then** the request must be rejected

**Scenario 9 - Final results cannot change**
**Given** the session has ended
**When** a player returns home
**Then** the final leaderboard must not change

**Scenario 10 - Only players of the session can see its final leaderboard**
**Given** the session has ended
**When** a request for the final leaderboard is received from someone who was not a player in the session
**Then** the request must be rejected

## Front-End Outcomes

**Scenario 11 - Every player sees the session complete screen**
**Given** the session owner has confirmed End session
**When** the session ends
**Then** the session complete screen must be visible on every connected player's screen

**Scenario 12 - Session complete screen uses the agreed wording**
**Given** the session complete screen is visible
**When** the player reads the screen
**Then** the title "Session complete" must be visible
**And** the text "<handle> wins!" must be visible with the winner's handle
**And** the text "<points> points / <rounds> rounds" must be visible with the winner's session total and the number of rounds

**Scenario 13 - Round count excludes voided rounds**
**Given** a session had four scored rounds and one voided round
**When** the session complete screen is visible
**Then** the number of rounds must be visible as 4

**Scenario 14 - Tied winners are named together**
**Given** two or more players share the highest session total
**When** the session complete screen is visible
**Then** the text "<handle>, <handle> and <handle> win!" must be visible, listing every winner in alphabetical order of handle

**Scenario 15 - No winner when no round was scored**
**Given** no round was scored during the session
**When** the session complete screen is visible
**Then** no winner must be named
**And** the text "No rounds were played." must be visible

**Scenario 16 - Final leaderboard shows rank, handle and total**
**Given** the session complete screen is visible
**When** the player reads the final leaderboard
**Then** each player's rank, handle and session total must be visible
**And** tied players must be visible with the same rank number

**Scenario 17 - Departed players are labelled on the final leaderboard**
**Given** a player left before the session ended
**When** the final leaderboard is visible
**Then** the departed player's entry must be visible with a label identifying them as departed

**Scenario 18 - No further session actions are available**
**Given** the session complete screen is visible
**When** the player reads the screen
**Then** no Start game, Next round or invitation controls must be visible

**Scenario 19 - Return home goes to the landing screen**
**Given** the session complete screen is visible
**When** the player selects Return home
**Then** the landing screen must be visible

**Scenario 20 - Session complete is announced to screen readers**
**Given** a player is using a screen reader
**When** the session complete screen becomes visible
**Then** the screen reader must announce that the session is complete

# Gap Analysis
No gaps identified.
