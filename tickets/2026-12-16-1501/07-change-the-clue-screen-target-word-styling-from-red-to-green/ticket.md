# TL;DR
_Summary only — the sections below are the specification._
- On the clue screen, the target word that insiders see is styled in green instead of red.
- The change comes from testing feedback on the red styling.
- To verify, play a round as an insider and check the colour of the target word in the items list.
- Easy to miss: the background wash changes too, and the text must stay readable against it.

# Title
Change the clue screen target word styling from red to green

# User Story Statement
**As an** insider,
**I want** the target word on the clue screen to be styled in green instead of red,
**So that** the target word reads as a helpful highlight rather than a warning.

# Design References
- Desktop | Small Desktop | Tablet | Mobile

# Design Specifications
- Clue screen
  - Target word
    - Colours
      - Text and marker: #587260 (sage), replacing #6E1E1B (oxblood)
      - Background wash: #E7EDE9 (sage tint), replacing #F4E6E5 (oxblood tint)

# Acceptance Criteria
**Scenario 1 - Target word is styled in green on the clue screen**
**Given** a round is in the clue phase
**And** the player is an insider
**When** the clue screen opens
**Then** the target word must be styled in the green defined in Design Specifications
**And** the red styling must not be used for the target word

**Scenario 2 - Green target word meets colour contrast guidelines**
**Given** a round is in the clue phase
**And** the player is an insider
**When** the clue screen opens
**Then** the contrast between the target word and its background wash must meet applicable accessibility guidelines

# Gap Analysis

No gaps identified.

# Observations

- **Terminology:** the item that insiders know and the guesser must find — wording used: "target word". Consider whether a dictionary entry should be added.
- **Terminology:** the list of words shown to all players during a round — wording used: "items list". Consider whether a dictionary entry should be added.
