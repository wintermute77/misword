# TL;DR
_Summary only — the sections below are the specification._
- The clue screen loses the "Items" list Title and its Subtitle, and the Subtitle under the "You are" Title becomes a short instruction for the player's role.
- Testing feedback found the screen busy and its wording too strategic.
- To verify, play a round as an insider and as the guesser, and check the Titles and Subtitles above the items list.
- Easy to miss: a screen reader must not read the role instruction aloud automatically.

# Title
Simplify the clue screen header with role-specific play instructions

# User Story Statement
**As a** player,
**I want** the clue screen to show fewer lines above the items list and to tell me in plain words what to do,
**So that** I understand what I need to do next in the round.

# Design References
- Desktop | Small Desktop | Tablet | Mobile

# Design Specifications
- 

# Acceptance Criteria
**Scenario 1 - Items list Title and Subtitle are hidden**
**Given** a round is in the clue phase
**When** the clue screen opens
**Then** the "Items" list Title must be hidden
**And** the Subtitle that introduces the items list must be hidden
**And** the "You are" Title must be visible above the items list
**And** the Subtitle below the "You are" Title must be visible

**Scenario 2 - Insider sees how to play as an insider**
**Given** a round is in the clue phase
**And** the player is an insider
**When** the clue screen opens
**Then** the Subtitle below the "You are" Title must read "Think of a word that links to the highlighted target word"

**Scenario 3 - Guesser sees how to play as the guesser**
**Given** a round is in the clue phase
**And** the player is the guesser
**When** the clue screen opens
**Then** the Subtitle below the "You are" Title must read "Guess the target word"

**Scenario 4 - Screen reader does not read the role instruction aloud automatically**
**Given** the player uses a screen reader
**When** the clue screen opens
**Then** the screen reader must not announce the Subtitle below the "You are" Title automatically
**And** the Subtitle must be announced when the player moves to it

# Gap Analysis

No gaps identified.

# Observations

- **Terminology:** the item that insiders know and the guesser must find — wording used: "target word". Consider whether a dictionary entry should be added.
- **Terminology:** the list of words shown to all players during a round — wording used: "items list". Consider whether a dictionary entry should be added.
