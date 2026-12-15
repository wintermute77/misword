# TL;DR
_Summary only — the sections below are the specification._
- Between rounds, players switch between the round results and a leaderboard showing each player's rank, round change and session total.
- Tied players share a rank (1, 1, 3) and are listed alphabetically; departed players stay on the leaderboard, labelled.
- Only the session owner can start the next round or return everyone to the session lobby; other players wait.
- Next round is disabled below three connected players, and returning to the session lobby keeps all scores.

# Title
Show the leaderboard and inter-round controls between rounds

# User Story Statement
**As a** player,
**I want** to see the round results and the updated leaderboard between rounds,
**So that** I can see how I am doing in the session before the next round starts.

# Design References
- Desktop | Small Desktop | Tablet | Mobile

# Design Specifications
- 

# Acceptance Criteria

## Back-End Outcomes

**Scenario 1 - Leaderboard ranks players by session total**
**Given** a round has been scored or voided
**When** the leaderboard is sent to the players
**Then** it must list every player in the session in descending order of session total
**And** each entry must contain the player's round change and session total

**Scenario 2 - Tied players share a rank**
**Given** two players have the highest session total of 8 points
**And** the next player has a session total of 7 points
**When** the leaderboard is produced
**Then** both tied players must have rank 1
**And** the next player must have rank 3

**Scenario 3 - Tied players are listed alphabetically**
**Given** two or more players share a rank
**When** the leaderboard is produced
**Then** the tied players must be listed in alphabetical order of handle

**Scenario 4 - Departed players stay on the leaderboard**
**Given** a player has left the session
**When** the leaderboard is produced
**Then** the departed player must remain on the leaderboard with their session total
**And** the departed player must be identified as departed

**Scenario 5 - Voided round gives no round change**
**Given** the latest round was voided
**When** the leaderboard is produced
**Then** every player's round change must be zero

**Scenario 6 - Next round from the session owner starts a countdown**
**Given** the session is in the inter-round phase
**When** a request to start the next round is received from the session owner
**Then** the next round's countdown must start

**Scenario 7 - Next round from another player is rejected**
**Given** the session is in the inter-round phase
**When** a request to start the next round is received from a player who is not the session owner
**Then** the request must be rejected

**Scenario 8 - Back to lobby keeps scores and history**
**Given** the session is in the inter-round phase
**When** a request to return to the session lobby is received from the session owner
**Then** the session must move to the session lobby
**And** every player's session total must be kept
**And** every player's selection history must be kept

**Scenario 9 - Back to lobby from another player is rejected**
**Given** the session is in the inter-round phase
**When** a request to return to the session lobby is received from a player who is not the session owner
**Then** the request must be rejected

**Scenario 10 - Back to lobby is rejected during a round**
**Given** a round is in progress
**When** a request to return to the session lobby is received from the session owner
**Then** the request must be rejected

## Front-End Outcomes

**Scenario 11 - Inter-round screen opens on the round results**
**Given** a round has been scored or voided
**When** the inter-round screen becomes visible
**Then** the round results must be visible

**Scenario 12 - Player switches to the leaderboard**
**Given** the round results are visible on the inter-round screen
**When** the player selects the leaderboard link
**Then** the leaderboard must be visible

**Scenario 13 - Player switches back to the round results**
**Given** the leaderboard is visible on the inter-round screen
**When** the player selects the round results link
**Then** the round results must be visible

**Scenario 14 - Round results use the agreed wording**
**Given** the round results are visible on the inter-round screen
**When** the player reads the screen
**Then** the title "Round <number> results" must be visible
**And** a link with the text "View leaderboard" must be visible

**Scenario 15 - Leaderboard uses the agreed wording**
**Given** the leaderboard is visible on the inter-round screen
**When** the player reads the screen
**Then** the title "After round <number>" must be visible
**And** the text "Leaderboard" must be visible
**And** a link with the text "View round results" must be visible

**Scenario 16 - Leaderboard shows rank, round change and session total**
**Given** the leaderboard is visible
**When** the player reads a leaderboard entry
**Then** the player's rank, handle, round change and session total must be visible
**And** the round change and the session total must be visibly distinct

**Scenario 17 - Round change shows its sign**
**Given** a player's round change is not zero
**When** the leaderboard is visible
**Then** a positive round change must be visible with a plus sign
**And** a negative round change must be visible with a minus sign

**Scenario 18 - Player's own entry is identified**
**Given** the leaderboard is visible
**When** the player finds their own entry
**Then** the text "(you)" must be visible after their handle

**Scenario 19 - Tied players are visible with the same rank**
**Given** two or more players have the same session total
**When** the leaderboard is visible
**Then** the tied players must be visible with the same rank number

**Scenario 20 - Departed players are labelled**
**Given** a player has left the session
**When** the leaderboard is visible
**Then** the departed player's entry must be visible with a label identifying them as departed

**Scenario 21 - Only the session owner sees Next round**
**Given** the inter-round screen is visible
**When** either the round results or the leaderboard is visible
**Then** the Next round button must be visible to the session owner
**And** the Next round button must not be visible to any other player

**Scenario 22 - Next round is disabled with fewer than three connected players**
**Given** fewer than three players are connected
**When** the session owner is on the inter-round screen
**Then** the Next round button must be disabled
**And** the text "At least three players are needed to start." must be visible

**Scenario 23 - Other players see a waiting status**
**Given** a player who is not the session owner is on the inter-round screen
**When** the inter-round screen is visible
**Then** a waiting status must be visible in the footer

**Scenario 24 - Waiting status names the session owner**
**Given** a player who is not the session owner is on the inter-round screen
**When** the inter-round screen is visible
**Then** the text "Waiting for <session owner's handle>..." must be visible in the footer

**Scenario 25 - Back to lobby is available to the session owner**
**Given** the session owner is on the inter-round screen
**When** the session owner opens the overflow menu
**Then** a Back to lobby option must be visible

**Scenario 26 - Back to lobby needs no confirmation**
**Given** the session owner has opened the overflow menu on the inter-round screen
**When** the session owner selects Back to lobby
**Then** no confirmation dialog must be visible
**And** the session lobby must be visible on every player's screen
**And** each player's session total must be visible in the session lobby

**Scenario 27 - Inter-round screen can be used with a keyboard**
**Given** the inter-round screen is visible
**When** the player moves between the screen's controls using a keyboard
**Then** each control must show a visible focus indicator
**And** each control must be operable using the keyboard

# Gap Analysis
No gaps identified.
