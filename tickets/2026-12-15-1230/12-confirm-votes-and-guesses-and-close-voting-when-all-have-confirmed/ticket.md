# TL;DR
_Summary only — the sections below are the specification._
- In the voting phase, insiders confirm a vote for the suspected guesser and the guesser confirms a guess at the target item.
- A confirmed choice is locked and cannot be changed; voting closes by itself once every participating player has confirmed.
- Verify that confirming twice has no extra effect and that simultaneous final confirmations close voting only once.
- Before the reveal, players see only how many have confirmed, never who or what they chose.

# Title
Confirm votes and guesses and close voting when all have confirmed

# User Story Statement
**As a** player,
**I want** to confirm my vote or guess once I am happy with it,
**So that** my final choice is locked in and the round moves to the reveal as soon as everyone has confirmed.

# Design References
- Desktop | Small Desktop | Tablet | Mobile

# Design Specifications
- 

# Acceptance Criteria

## Back-End Outcomes

**Scenario 1 - Insider's confirmed vote is locked**
**Given** a round is in the voting phase
**And** an insider has selected another participating player
**When** the insider's confirmation of that vote is received
**Then** the vote must be recorded as the insider's confirmed vote
**And** the vote must be locked

**Scenario 2 - Guesser's confirmed guess is locked**
**Given** a round is in the voting phase
**And** the guesser has selected one of the five items
**When** the guesser's confirmation of that guess is received
**Then** the guess must be recorded as the guesser's confirmed guess
**And** the guess must be locked

**Scenario 3 - Provisional choice can be changed before confirmation**
**Given** a round is in the voting phase
**And** a player has not confirmed their choice
**When** a new provisional selection is received from that player
**Then** it must replace the player's earlier provisional selection

**Scenario 4 - Confirmation without a choice is rejected**
**Given** a round is in the voting phase
**And** a player has no provisional selection
**When** a confirmation is received from that player
**Then** the confirmation must be rejected

**Scenario 5 - Insider's vote for themselves is rejected**
**Given** a round is in the voting phase
**When** an insider's confirmation of a vote for themselves is received
**Then** the confirmation must be rejected

**Scenario 6 - Confirmed choice cannot be changed**
**Given** a player has confirmed their choice
**When** a new selection is received from that player
**Then** the selection must be rejected
**And** the confirmed choice must remain unchanged

**Scenario 7 - Repeated confirmation has no extra effect**
**Given** a player's confirmation has been received
**When** the same confirmation is received again
**Then** the player's confirmed choice must be recorded only once

**Scenario 8 - Session owner confirms like any other player**
**Given** the session owner is a participating player in the voting phase
**When** the session owner's confirmation of their own choice is received
**Then** it must be recorded in the same way as any other player's confirmation

**Scenario 9 - Voting closes when every participating player has confirmed**
**Given** a round is in the voting phase
**When** the last participating player's confirmation is received
**Then** voting must close
**And** the round must move to the reveal

**Scenario 10 - Simultaneous final confirmations close voting once**
**Given** a round is in the voting phase
**And** only two participating players have not confirmed
**When** both players' confirmations are received at the same time
**Then** voting must close only once
**And** the round must move to the reveal only once

**Scenario 11 - Voting stays open while any participating player has not confirmed**
**Given** a round is in the voting phase
**And** at least one participating player, connected or not, has not confirmed
**When** another player's confirmation is received
**Then** voting must remain open

**Scenario 12 - Choices stay private until voting closes**
**Given** a round is in the voting phase
**When** round information is sent to any player
**Then** it must not contain any other player's provisional or confirmed choice
**And** it must not identify which players have or have not confirmed

**Scenario 13 - Number of confirmed players is shared without names**
**Given** a round is in the voting phase
**When** a participating player's confirmation is received
**Then** the number of players who have confirmed must be sent to every participating player who has confirmed
**And** it must not identify which players have confirmed

## Front-End Outcomes

**Scenario 14 - Confirm is disabled until a valid choice is made**
**Given** a player's round screen is in the voting phase
**And** the player has no valid selection
**When** the round screen is visible
**Then** the confirm button must be disabled

**Scenario 15 - Player can change their choice before confirming**
**Given** a player's round screen is in the voting phase
**And** the player has a provisional selection
**When** the player taps a different valid option
**Then** the different option must be marked as the provisional selection

**Scenario 16 - Insider's confirm button names the selected player**
**Given** an insider has selected a player in the voting phase
**When** the round screen is visible
**Then** the confirm button must read "Confirm vote: " followed by the selected player's handle

**Scenario 17 - Guesser's confirm button names the selected item**
**Given** the guesser has selected an item in the voting phase
**When** the round screen is visible
**Then** the confirm button must read "Confirm guess: " followed by the selected item

**Scenario 18 - Choice locks only after the server accepts it**
**Given** a player has a valid selection in the voting phase
**When** the player selects the confirm button
**And** the server accepts the confirmation
**Then** the player's choice must be visible as confirmed
**And** the chosen option must remain visible
**And** the options must no longer be selectable

**Scenario 19 - Repeated taps while confirming are ignored**
**Given** the player has selected the confirm button
**And** the confirmation is still pending
**When** the player selects the confirm button again
**Then** the repeated selection must not be accepted

**Scenario 20 - Failed confirmation offers a retry**
**Given** the player has selected the confirm button
**When** the confirmation fails
**Then** an error message must be visible
**And** the player must be able to retry the confirmation
**And** the player's choice must not be visible as confirmed

**Scenario 21 - Confirmed player waits without seeing who is still voting**
**Given** a player has confirmed their choice
**When** the round screen is visible
**Then** a waiting state must be visible
**And** no other player's confirmation status must be visible by name

**Scenario 22 - Waiting state wording after confirmation**
**Given** a player has confirmed their choice
**When** the round screen is visible
**Then** the text "Confirmed / waiting..." must be visible in the footer

**Scenario 23 - Confirmed players see how many players have confirmed**
**Given** a player has confirmed their choice
**When** another participating player confirms
**Then** the number of players who have confirmed, out of the number of participating players, must be visible

**Scenario 24 - Session owner uses the same confirm button**
**Given** the session owner's round screen is in the voting phase
**When** the round screen is visible
**Then** the session owner must confirm their own choice with the same confirm button as other players
**And** no control to close voting early must be visible in the footer

**Scenario 25 - Every player moves to the reveal when voting closes**
**Given** a round is in the voting phase
**When** the last participating player confirms
**Then** the reveal must be visible on every participating player's screen without any action from the session owner

**Scenario 26 - Confirmation errors are announced to screen readers**
**Given** a player is using a screen reader in the voting phase
**When** an error message becomes visible
**Then** the screen reader must announce the error message

**Scenario 27 - Voting can be completed with a keyboard**
**Given** a player's round screen is in the voting phase
**When** the player moves between the options and the confirm button using a keyboard
**Then** each control must show a visible focus indicator
**And** each control must be operable using the keyboard

# Gap Analysis
No gaps identified.
