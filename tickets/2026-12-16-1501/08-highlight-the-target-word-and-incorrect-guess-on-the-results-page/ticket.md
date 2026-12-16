# TL;DR
_Summary only — the sections below are the specification._
- On the results page, the target word is highlighted in green, and an incorrect choice by the guesser is styled in red.
- The change comes from testing feedback on the results page.
- To verify, finish rounds with a wrong guess, a correct guess and no guess, and check the colours and badges.
- Easy to miss: an incorrect choice also carries a "Guess" badge, so colour is not the only marker.

# Title
Highlight the target word and incorrect guess on the results page

# User Story Statement
**As a** player,
**I want** the results page to highlight the target word in green and to style the guesser's incorrect choice in red,
**So that** I can see at a glance which word was the target and whether the guesser chose it.

# Design References
- Desktop | Small Desktop | Tablet | Mobile

# Design Specifications
- Results page
  - Target word
    - Colours
      - Text and marker: #587260 (sage)
      - Background wash: #E7EDE9 (sage tint)
  - Incorrect choice
    - Colours
      - Text and marker: #6E1E1B (oxblood)
      - Background wash: #F4E6E5 (oxblood tint)

# Acceptance Criteria
**Scenario 1 - Target word is highlighted in green on the results page**
**Given** a round has finished
**When** the results page opens
**Then** the target word must be highlighted in the green defined in Design Specifications

**Scenario 2 - Guesser's incorrect choice is styled in red**
**Given** a round has finished
**And** the guesser chose a word that is not the target word
**When** the results page opens
**Then** the word the guesser chose must be styled in the red defined in Design Specifications
**And** the target word must be highlighted in the green defined in Design Specifications

**Scenario 3 - Incorrect choice carries a Guess badge**
**Given** a round has finished
**And** the guesser chose a word that is not the target word
**When** the results page opens
**Then** the word the guesser chose must carry a "Guess" badge
**And** a screen reader must announce the badge with the word
**And** the contrast of both highlighted words against their backgrounds must meet applicable accessibility guidelines

**Scenario 4 - Correct guess shows only the green target word**
**Given** a round has finished
**And** the guesser chose the target word
**When** the results page opens
**Then** the target word must be highlighted in the green defined in Design Specifications
**And** the red styling must not be used for any word

**Scenario 5 - No guess shows only the green target word**
**Given** a round has finished
**And** the guesser did not choose a word
**When** the results page opens
**Then** the target word must be highlighted in the green defined in Design Specifications
**And** the red styling must not be used for any word

# Gap Analysis

No gaps identified.

# Observations

- **Terminology:** the item that insiders know and the guesser must find — wording used: "target word". Consider whether a dictionary entry should be added.
- **Terminology:** the screen that shows the outcome of a round — wording used: "results page". Consider whether a dictionary entry should be added.
