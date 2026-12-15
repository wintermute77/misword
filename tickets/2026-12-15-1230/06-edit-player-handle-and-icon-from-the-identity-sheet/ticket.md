# TL;DR
_Summary only — the sections below are the specification._
- Lets a player change their generated handle and player icon from an identity sheet.
- It opens from the player's own entry in the session lobby, or from Edit identity while waiting for the next round.
- Verify by saving a new handle and icon and checking every player sees the change.
- Easy to miss: handles must be unique ignoring case and at most 20 characters, and a failed save keeps what was typed.

# Title
Edit player handle and icon from the identity sheet

# User Story Statement
**As a** player,
**I want** to change my generated handle and choose a different player icon,
**So that** the other players can recognise me during the session.

# Design References
- Desktop | Small Desktop | Tablet | Mobile

# Design Specifications
- 

# Form Fields
| Field Name | Field Type | Mandatory / Optional | Default Value | Validation Rules |
|---|---|---|---|---|
| Handle | Text | Mandatory | The player's current handle | Must not be empty once spaces at the start and end are removed; must be unique within the session, ignoring upper and lower case; must be no longer than 20 characters |
| Choose icon | Icon selection | Optional | The player's current player icon | Must be one of the supported player icons |

# Out of Scope
- Persistent cross-session player profiles

# Open Questions
- What icon set and generated handle vocabulary will be used?

# Acceptance Criteria

## Back-End Outcomes

**Scenario 1 - Saved handle and icon replace the player's identity**
**Given** a player is in the session lobby
**When** a valid identity change for that player is received
**Then** the player's handle must be updated
**And** the player's player icon must be updated

**Scenario 2 - Handle submission without a value is rejected**
**Given** Handle is mandatory
**When** a submission without a value for Handle is received
**Then** the submission must be rejected
**And** the rejection must indicate that the field is required

**Scenario 3 - Handle containing only spaces is rejected**
**Given** Handle must not be empty once spaces at the start and end are removed
**When** a submission with a Handle value containing only spaces is received
**Then** the submission must be rejected

**Scenario 4 - Handle submission exceeding the maximum length is rejected**
**Given** Handle has a maximum length of 20 characters
**When** a submission with a Handle value longer than 20 characters is received
**Then** the submission must be rejected
**And** the rejection must indicate that the maximum of 20 characters has been exceeded

**Scenario 5 - Handle already used in the session is rejected, ignoring case**
**Given** another player in the session has the handle "Sam"
**When** a submission with the Handle value "sam" is received
**Then** the submission must be rejected

**Scenario 6 - Unsupported player icon is rejected**
**Given** a set of supported player icons exists
**When** a submission with a Choose icon value that is not a supported player icon is received
**Then** the submission must be rejected

**Scenario 7 - Identity change from a player in the current round is rejected**
**Given** a round is in the countdown, clues or voting phase
**When** an identity change is received from a player taking part in that round
**Then** the change must be rejected

**Scenario 8 - Waiting player can change their identity during a round**
**Given** a round is in the countdown, clues or voting phase
**When** a valid identity change is received from a waiting player
**Then** the waiting player's handle and player icon must be updated

**Scenario 9 - Change to another player's identity is rejected**
**Given** a session has several players
**When** a request to change another player's identity is received
**Then** the request must be rejected

## Front-End Outcomes

**Scenario 10 - Own entry in the session lobby opens the identity sheet**
**Given** a player is in the session lobby
**When** the player selects their own entry in the list
**Then** the identity sheet must be visible
**And** the Handle field must contain the player's current handle
**And** the player's current player icon must be selected under Choose icon

**Scenario 11 - Edit identity opens the identity sheet for a waiting player**
**Given** a waiting player is on the late-joiner screen
**When** the player selects Edit identity
**Then** the identity sheet must be visible

**Scenario 12 - Saving updates the player's identity for everyone**
**Given** the identity sheet is visible
**When** the player enters a valid new handle
**And** the player selects Save
**Then** the identity sheet must close
**And** the new handle and player icon must be visible in the list for every player in the session lobby

**Scenario 13 - Closing the identity sheet discards changes**
**Given** the player has changed the Handle field or Choose icon on the identity sheet
**When** the player closes the identity sheet without saving
**Then** the identity sheet must close
**And** the player's handle and player icon must be unchanged

**Scenario 14 - Duplicate handle shows an inline error**
**Given** the identity sheet is visible
**When** the player saves a handle that matches another player's handle, ignoring case
**Then** an inline error message must be visible indicating that the handle is already in use
**And** the entered handle must remain in the Handle field

**Scenario 15 - Failed save keeps the player's input**
**Given** the identity sheet is visible
**When** the player selects Save
**And** the change cannot be saved
**Then** an inline error message must be visible
**And** the entered handle and selected player icon must remain on the identity sheet

**Scenario 16 - Handle must be provided**
**Given** Handle is mandatory
**When** the player attempts to submit without providing a value
**Then** the player must not be able to submit
**And** an error message must be visible indicating that the field is required

**Scenario 17 - Handle containing only spaces cannot be saved**
**Given** the identity sheet is visible
**When** the player attempts to save a handle containing only spaces
**Then** the player must not be able to save
**And** an error message must be visible indicating that the field is required

**Scenario 18 - Handle must not exceed maximum length**
**Given** Handle has a maximum length of 20 characters
**When** the player enters a value exceeding the allowed length
**Then** the player must not be able to enter additional characters
**And** an error message must be visible indicating that the maximum of 20 characters has been reached

**Scenario 19 - Identity cannot be edited during the player's round**
**Given** the player is taking part in a round in the countdown, clues or voting phase
**When** the round screen is visible
**Then** no control for editing the player's identity must be visible

**Scenario 20 - Long handles wrap**
**Given** a player has a long handle
**When** the handle is visible in the session lobby
**Then** the full handle must be readable without being cut off

**Scenario 21 - Focus moves into and out of the identity sheet**
**Given** a player is using a keyboard in the session lobby
**When** the player opens the identity sheet
**Then** keyboard focus must move into the identity sheet
**And** keyboard focus must return to the player's own entry when the identity sheet closes

**Scenario 22 - Player icons on the identity sheet have accessible names**
**Given** a player is using a screen reader on the identity sheet
**When** the screen reader reads the Choose icon options
**Then** each player icon must have an accessible name

**Scenario 23 - Identity sheet errors are announced to screen readers**
**Given** a player is using a screen reader on the identity sheet
**When** an error message becomes visible on the identity sheet
**Then** the screen reader must announce the error message

# Gap Analysis
No gaps identified.
