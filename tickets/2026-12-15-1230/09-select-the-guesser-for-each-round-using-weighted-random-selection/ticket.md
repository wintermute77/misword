# TL;DR
_Summary only — the sections below are the specification._
- Chooses each round's guesser by weighted random selection, so the role is shared fairly but stays unpredictable.
- A player's chance halves for each round they have been the guesser, and rises slightly if they voted for the wrong player in the previous round.
- Voided rounds do not count, every participating player keeps some chance, and the same player may be chosen twice in a row.
- No player ever sees the weights or probabilities.

# Title
Select the guesser for each round using weighted random selection

# User Story Statement
**As a** player,
**I want** the guesser to be chosen at random in a way that shares the role reasonably evenly across the session,
**So that** everyone gets a fair turn as the guesser while nobody can predict who the next guesser will be.

# Design References
- Desktop | Small Desktop | Tablet | Mobile

# Design Specifications
- 

# Developer Notes
- The weighting constants, currently 0.5 and 1.25, must be configurable internally so that they can be adjusted during playtesting.

# Acceptance Criteria

## Back-End Outcomes

**Scenario 1 - New player starts with a guesser count of zero**
**Given** a player has just joined a session
**When** the player's selection history is checked
**Then** the player's guesser count must be zero

**Scenario 2 - Guesser count increases after a completed round as guesser**
**Given** a player was the guesser in a round
**When** that round is completed without being voided
**Then** the player's guesser count must increase by one

**Scenario 3 - Voided round does not increase the guesser count**
**Given** a player was the guesser in a round
**When** that round is voided
**Then** the player's guesser count must not change

**Scenario 4 - Selection weight halves for each round as guesser**
**Given** a participating player has a guesser count of 2
**And** the player's voting modifier is 1
**When** the guesser for a new round is selected
**Then** the player's selection weight must be 0.25

**Scenario 5 - Incorrect vote in the preceding round increases the selection weight**
**Given** a participating player has a guesser count of 1
**And** the player, as an insider, voted for the wrong player in the immediately preceding round
**And** that round was completed without being voided
**When** the guesser for a new round is selected
**Then** the player's voting modifier must be 1.25
**And** the player's selection weight must be 0.625

**Scenario 6 - Correct vote in the preceding round gives no modifier**
**Given** a participating player, as an insider, voted for the guesser in the immediately preceding round
**When** the guesser for a new round is selected
**Then** the player's voting modifier must be 1

**Scenario 7 - Missing vote in the preceding round gives no modifier**
**Given** a participating player, as an insider, did not submit a valid vote in the immediately preceding round
**When** the guesser for a new round is selected
**Then** the player's voting modifier must be 1

**Scenario 8 - Player who was the guesser in the preceding round gets no modifier**
**Given** a participating player was the guesser in the immediately preceding round
**When** the guesser for a new round is selected
**Then** the player's voting modifier must be 1

**Scenario 9 - Player who did not take part in the preceding round gets no modifier**
**Given** a participating player did not take part in the immediately preceding round
**When** the guesser for a new round is selected
**Then** the player's voting modifier must be 1

**Scenario 10 - No modifier applies after a voided round**
**Given** a participating player, as an insider, voted for the wrong player in a completed, non-voided round
**And** the round after it was voided
**When** the guesser for a new round is selected
**Then** the player's voting modifier must be 1

**Scenario 11 - Chance of selection is proportional to selection weight**
**Given** three participating players have selection weights of 1, 1 and 0.5
**When** the guesser for a new round is selected
**Then** the chance of selection must be 40%, 40% and 20% respectively

**Scenario 12 - Only participating players can be selected**
**Given** a session has participating players and waiting players
**When** the guesser for a new round is selected
**Then** only a participating player must be selected

**Scenario 13 - Every participating player keeps a chance of selection**
**Given** a participating player has been the guesser in many rounds
**When** the guesser for a new round is selected
**Then** the player's chance of selection must be greater than zero

**Scenario 14 - Same player may be selected in consecutive rounds**
**Given** a participating player was the guesser in the preceding round
**When** the guesser for a new round is selected
**Then** the player must remain eligible for selection

**Scenario 15 - Weighting data is not sent to players**
**Given** a round is being set up
**When** the round information is sent to the participating players
**Then** it must not contain any selection weights, voting modifiers, guesser counts or chances of selection

## Front-End Outcomes

**Scenario 16 - Weighting data is not visible to players**
**Given** a player is in a session
**When** any screen of the session is visible
**Then** no selection weights, voting modifiers, guesser counts or chances of selection must be visible

# Gap Analysis
No gaps identified.
