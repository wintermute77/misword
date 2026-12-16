# TL;DR
_Summary only — the sections below are the specification._
- The list of players headed "Speaking order" is renamed "Player order" in the clue and voting phases, and the How to play instructions use the same wording.
- The change comes from testing feedback.
- To verify, play a round and check the list's Title in both phases, then open How to play and read the step about giving clues.

# Title
Rename Speaking order to Player order in rounds and How to play

# User Story Statement
**As a** player,
**I want** the list of players in a round to be titled "Player order" instead of "Speaking order", and the How to play instructions to use the same wording,
**So that** I understand that the list shows the players in the order in which they take their turns.

# Design References
- Desktop | Small Desktop | Tablet | Mobile

# Design Specifications
- 

# Acceptance Criteria
**Scenario 1 - Player order Title is visible on the clue screen**
**Given** a round is in the clue phase
**When** the clue screen opens
**Then** the Title of the list of players must read "Player order"
**And** the Title "Speaking order" must be hidden

**Scenario 2 - Player order Title is visible in the voting phase**
**Given** a round is in the voting phase
**When** the voting screen opens
**Then** the Title of the list of players must read "Player order"

**Scenario 3 - How to play instructions refer to the player order**
**Given** the player has opened the How to play instructions
**When** the player reads the step that describes giving clues
**Then** the step must refer to "the player order shown" in place of "the speaking order shown"

# Gap Analysis

No gaps identified.
