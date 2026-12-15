# TL;DR
_Summary only — the sections below are the specification._
- Lets a player join an existing session by entering its four-digit session code or by following its session URL.
- A joining player gets a generated identity and goes to the session lobby, or waits if a round is in progress.
- Verify with a code starting with zeros, and check that a returning player is restored, not added twice.
- Invalid, expired or ended codes and connection failures show an inline error and allow a retry.

# Title
Join a session by session code or session URL

# User Story Statement
**As a** player,
**I want** to join my group's session by entering its four-digit session code or by following its session URL,
**So that** I can take part in the game on my own mobile phone without creating an account.

# Design References
- Desktop | Small Desktop | Tablet | Mobile

# Design Specifications
- 

# Form Fields
| Field Name | Field Type | Mandatory / Optional | Validation Rules |
|---|---|---|---|
| Enter your four-digit code | Numeric code, four digit boxes | Mandatory | Exactly four digits from 0 to 9; leading zeros are kept |

# Developer Notes
- The four-digit session code must not be treated as authentication.

# Out of Scope
- Account creation and authentication
- Rate limiting of session code entry

# Open Questions
- What is the maximum group size?

# Acceptance Criteria

## Back-End Outcomes

**Scenario 1 - Valid session code adds the player to the session**
**Given** a session is active
**And** no round is in progress in that session
**When** a request to join with that session's code is received from a player who is not a member
**Then** the player must be added to the session as an active player

**Scenario 2 - Session URL adds the player without a session code**
**Given** a session is active
**And** no round is in progress in that session
**When** a request to join through that session's URL is received from a player who is not a member
**Then** the player must be added to the session as an active player
**And** no session code must be required

**Scenario 3 - Session codes with leading zeros find the right session**
**Given** an active session has the session code 0042
**When** a request to join with the session code 0042 is received
**Then** the player must be added to the session with the session code 0042

**Scenario 4 - Joining player receives a generated identity**
**Given** a session is active
**When** a player joins the session
**Then** the player must be assigned a randomly generated handle that is unique within the session
**And** the player must be assigned a randomly selected player icon
**And** the player must be assigned a score of zero
**And** the player must be assigned a unique internal player identifier

**Scenario 5 - Joining player receives a resume credential**
**Given** a session is active
**When** a player joins the session
**Then** the server must issue the player an unguessable resume credential that applies only to that session

**Scenario 6 - Player joining during a round becomes a waiting player**
**Given** a session is in the countdown, clues or voting phase of a round
**When** a player joins the session
**Then** the player must be added to the session as a waiting player
**And** the player must not be added to the round in progress

**Scenario 7 - Existing member is restored instead of joining twice**
**Given** a player is already a member of a session
**And** the player's device holds a valid resume credential for that session
**When** a request to join that session is received from the player's device
**Then** the player's existing membership must be restored
**And** no second membership must be created for the player

**Scenario 8 - Join without a resume credential creates a new player**
**Given** a session is active
**When** a request to join that session is received from a device without a resume credential for it
**Then** a new player must be added to the session
**And** the new player must not be merged with an existing player who has the same handle

**Scenario 9 - Invalid, expired or ended session code is rejected**
**Given** a session code does not belong to an active session
**When** a request to join with that session code is received
**Then** the request must be rejected
**And** no membership must be created

**Scenario 10 - Enter your four-digit code submission without a value is rejected**
**Given** Enter your four-digit code is mandatory
**When** a submission without a value for Enter your four-digit code is received
**Then** the submission must be rejected
**And** the rejection must indicate that the field is required

**Scenario 11 - Session code containing other characters is rejected**
**Given** Enter your four-digit code accepts only the digits 0 to 9
**When** a submission with an Enter your four-digit code value containing any other character is received
**Then** the submission must be rejected

**Scenario 12 - Enter your four-digit code submission shorter than the minimum length is rejected**
**Given** Enter your four-digit code has a minimum length of 4 characters
**When** a submission with a Enter your four-digit code value shorter than 4 characters is received
**Then** the submission must be rejected
**And** the rejection must indicate that the minimum of 4 characters is required

**Scenario 13 - Enter your four-digit code submission exceeding the maximum length is rejected**
**Given** Enter your four-digit code has a maximum length of 4 characters
**When** a submission with a Enter your four-digit code value longer than 4 characters is received
**Then** the submission must be rejected
**And** the rejection must indicate that the maximum of 4 characters has been exceeded

## Front-End Outcomes

**Scenario 14 - Join screen shows code entry**
**Given** the player has selected Join a session on the landing screen
**When** the join screen opens
**Then** the Enter your four-digit code field must be visible
**And** a Join button must be visible
**And** a Back button must be visible

**Scenario 15 - Numeric keyboard opens on a mobile phone**
**Given** the join screen is visible on a mobile phone
**When** the player selects the Enter your four-digit code field
**Then** the mobile phone's numeric keyboard must be visible

**Scenario 16 - Session code can be pasted**
**Given** the join screen is visible
**When** the player pastes a four-digit session code into the Enter your four-digit code field
**Then** all four digits must appear in the field

**Scenario 17 - Valid session code opens the session lobby**
**Given** the join screen is visible
**And** no round is in progress in the session
**When** the player submits a valid session code
**Then** the session lobby must be visible

**Scenario 18 - Session URL opens the session lobby without code entry**
**Given** a player is not a member of a session
**And** no round is in progress in that session
**When** the player follows that session's URL
**Then** the session lobby must be visible
**And** the join screen must not be visible

**Scenario 19 - Player joining during a round sees the late-joiner screen**
**Given** a session is in the countdown, clues or voting phase of a round
**When** the player joins the session
**Then** the late-joiner screen must be visible
**And** no information about the round in progress must be visible

**Scenario 20 - Resume credential is stored on the player's device**
**Given** a player is not a member of a session
**When** the player joins the session
**Then** the player's resume credential must be stored on the player's device

**Scenario 21 - Invalid, expired or ended session code shows an inline error**
**Given** the join screen is visible
**When** the player submits a session code that does not belong to an active session
**Then** an inline error message must be visible on the join screen
**And** the entered session code must remain in the field
**And** the player must be able to submit a session code again

**Scenario 22 - Connection failure while joining shows an inline error**
**Given** the join screen is visible
**When** the player submits a session code
**And** the request fails because of a network problem
**Then** an inline error message must be visible on the join screen
**And** the entered session code must remain in the field
**And** the player must be able to submit the session code again

**Scenario 23 - Expired or invalid session URL shows an error**
**Given** a session URL belongs to a session that has expired or does not exist
**When** the player follows that session URL
**Then** an error message must be visible indicating that the session is not available

**Scenario 24 - Player can return to the landing screen from a session URL error**
**Given** the error message for an unavailable session is visible
**When** the player selects the option to return to the landing screen
**Then** the landing screen must be visible

**Scenario 25 - Back returns to the landing screen**
**Given** the join screen is visible
**When** the player selects Back
**Then** the landing screen must be visible

**Scenario 26 - Characters other than digits are not accepted**
**Given** the join screen is visible
**When** the player types a character other than the digits 0 to 9 into the Enter your four-digit code field
**Then** the character must not appear in the field

**Scenario 27 - Enter your four-digit code must be provided**
**Given** Enter your four-digit code is mandatory
**When** the player attempts to submit without providing a value
**Then** the player must not be able to submit
**And** an error message must be visible indicating that the field is required

**Scenario 28 - Enter your four-digit code must meet minimum length requirement**
**Given** Enter your four-digit code has a minimum length of 4 characters
**When** the player attempts to submit with a value shorter than the required length
**Then** the player must not be able to submit
**And** an error message must be visible indicating that the minimum of 4 characters is required

**Scenario 29 - Enter your four-digit code must not exceed maximum length**
**Given** Enter your four-digit code has a maximum length of 4 characters
**When** the player enters a value exceeding the allowed length
**Then** the player must not be able to enter additional characters
**And** an error message must be visible indicating that the maximum of 4 characters has been reached

**Scenario 30 - Join errors are announced to screen readers**
**Given** a player is using a screen reader on the join screen
**When** an error message becomes visible on the join screen
**Then** the screen reader must announce the error message

**Scenario 31 - Join screen can be used with a keyboard**
**Given** the join screen is visible
**When** the player moves between the field and the buttons using a keyboard
**Then** each control must show a visible focus indicator
**And** each control must be operable using the keyboard

# Gap Analysis
No gaps identified.
