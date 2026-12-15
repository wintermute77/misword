# TL;DR
_Summary only — the sections below are the specification._
- The session owner can close voting early, counting only confirmed responses; fewer than two valid insider votes voids the round.
- The session owner can void a round during the countdown, clue phase or voting, or void the latest result after the reveal.
- A void awards no points; voiding a revealed result reverses its scores and selection history exactly once.
- Easy to miss: an item set from a round voided before the reveal becomes available again.

# Title
Close voting early and void rounds in progress or just revealed

# User Story Statement
**As a** session owner,
**I want** to close voting early and to void a round that cannot be completed properly,
**So that** I can recover the session when a technical issue or an absent player prevents a round from finishing.

# Design References
- Desktop | Small Desktop | Tablet | Mobile

# Design Specifications
- 

# Acceptance Criteria

## Back-End Outcomes

**Scenario 1 - Closing voting early counts only confirmed responses**
**Given** a round is in the voting phase
**And** at least one participating player has not confirmed
**When** a confirmed request to close voting early is received from the session owner
**Then** voting must close
**And** only confirmed votes and guesses must count
**And** every unconfirmed provisional selection must be treated as missing

**Scenario 2 - Early close with at least two valid insider votes is scored**
**Given** voting has been closed early
**And** at least two valid insider votes were confirmed
**When** the round is resolved
**Then** the round must be scored
**And** a missing guess must be treated as incorrect

**Scenario 3 - Early close with fewer than two valid insider votes voids the round**
**Given** voting has been closed early
**And** fewer than two valid insider votes were confirmed
**When** the round is resolved
**Then** the round must be voided

**Scenario 4 - Voiding a round in progress awards no points**
**Given** a round is in the countdown, clue phase or voting phase
**When** a confirmed request to void the round is received from the session owner
**Then** the round must be voided
**And** no player must receive any points for the round
**And** every pending provisional and confirmed choice must be cleared
**And** the session must move to the inter-round phase

**Scenario 5 - Voided round does not count towards selection history**
**Given** a round has been voided before the reveal
**When** the guesser selection history is updated
**Then** the voided round must not count towards any player's selection history

**Scenario 6 - Item set from a round voided before the reveal becomes available again**
**Given** a round has been voided before the reveal
**When** the next round's item set is chosen
**Then** the voided round's item set must be available for selection

**Scenario 7 - Voiding the latest result reverses its scores**
**Given** the session is in the inter-round phase
**And** no later round has been started
**When** a confirmed request to void the latest round is received from the session owner
**Then** the points awarded for that round must be removed from every player's session total
**And** the round must be marked as voided

**Scenario 8 - Voiding the latest result restores selection history**
**Given** the latest round has been revealed
**When** the latest round is voided
**Then** the guesser selection history must be restored to how it was before that round
**And** any voting modifier that applied before that round must be restored

**Scenario 9 - Revealed item set stays used after a void**
**Given** the latest round has been revealed
**When** the latest round is voided
**Then** the round's item set must remain marked as used

**Scenario 10 - Latest result is reversed only once**
**Given** the latest round has been voided after the reveal
**When** another request to void the same round is received
**Then** the scores and selection history must not be reversed a second time

**Scenario 11 - Earlier results cannot be voided**
**Given** a later round has been started after a round was revealed
**When** a request to void the earlier round is received from the session owner
**Then** the request must be rejected

## Front-End Outcomes

**Scenario 12 - Every player moves on when voting is closed early**
**Given** the session owner has confirmed Close voting early
**When** the round is resolved
**Then** the inter-round screen must be visible on every participating player's screen

**Scenario 13 - Round voided before the reveal shows no secrets**
**Given** the session owner has voided a round before the reveal
**When** the inter-round screen is visible
**Then** an indication that the round was voided must be visible
**And** the round's items, target item, guesser, votes and guesses must not be visible
**And** zero points must be visible for every participating player

**Scenario 14 - Void indication wording before the reveal**
**Given** the session owner has voided a round before the reveal
**When** the inter-round screen is visible
**Then** the text "The session owner voided this round. No points were awarded." must be visible

**Scenario 15 - Round voided after the reveal keeps its results visible**
**Given** the session owner has voided the latest round after the reveal
**When** the inter-round screen is visible
**Then** the round results must remain visible
**And** an indication that the round was voided must be visible
**And** the leaderboard must show session totals without the voided round's points

**Scenario 16 - Void indication wording after the reveal**
**Given** the session owner has voided the latest round after the reveal
**When** the inter-round screen is visible
**Then** the text "The session owner voided this round. Its points have been removed." must be visible

**Scenario 17 - Session owner can start the next round after a void**
**Given** a round has been voided
**When** the session owner is on the inter-round screen
**Then** the Next round button must be visible to the session owner

# Gap Analysis
No gaps identified.
