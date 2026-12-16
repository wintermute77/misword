# TL;DR
_Summary only — the sections below are the specification._
- The landing screen shows the Misword logo instead of its current Title and strapline.
- It comes from testing feedback, so players recognise the brand on opening the application.
- To verify, open the landing screen and check that the logo is visible and that the Title and strapline are hidden.
- Easy to miss: screen readers must announce the logo as "Misword", and the text "Misword" must be visible if the logo cannot load.

# Title
Replace the landing screen Title and strapline with the Misword logo

# User Story Statement
**As a** player,
**I want** to see the Misword logo on the landing screen in place of the current Title and strapline,
**So that** I recognise the Misword brand as soon as I open the application.

# Design References
- Desktop | Small Desktop | Tablet | Mobile

# Design Specifications
- Landing screen
  - Logo
    - Dimensions
      - Width: 100% of the container width
    - Spacing
      - Above: 0 px
      - Below: 0 px

# Acceptance Criteria
**Scenario 1 - Logo is visible in place of the Title and strapline**
**Given** the player has the address of the application
**When** the player opens the landing screen
**Then** the logo supplied in design/misword-logo.png must be visible
**And** the current Title must be hidden
**And** the current strapline must be hidden
**And** the logo's width and its spacing above and below must match Design Specifications for the current breakpoint

**Scenario 2 - Screen reader announces the logo by name**
**Given** the player uses a screen reader
**When** the player opens the landing screen
**Then** the screen reader must announce the logo as "Misword"

**Scenario 3 - Application name is visible when the logo cannot load**
**Given** the logo image cannot be loaded
**When** the player opens the landing screen
**Then** the text "Misword" must be visible in place of the logo

# Gap Analysis

No gaps identified.

# Observations

- **Terminology:** a short line of text that accompanies the application name on the landing screen — wording used: "strapline". Consider whether a dictionary entry should be added.
