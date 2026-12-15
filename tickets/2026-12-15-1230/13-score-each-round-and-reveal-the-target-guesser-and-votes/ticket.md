# TL;DR
_Summary only — the sections below are the specification._
- When voting closes, the server scores the round and all players see the target item, guesser, guess, votes and points.
- Insiders score for spotting the guesser and when the guesser misses the target; the guesser scores for the target and for each wrong vote, and loses a point for each correct vote.
- Verify with the worked examples, including a negative score.
- A round with under two valid insider votes is voided, scores nothing and stays secret.

# Title
Score each round and reveal the target, guesser and votes

# User Story Statement
**As a** player,
**I want** the round to be scored and the target item, the guesser and every player's choice to be revealed when voting closes,
**So that** everyone knows the outcome of the round and can talk through the clues together.

# Design References
- Desktop | Small Desktop | Tablet | Mobile

# Design Specifications
- 

# Developer Notes
- Players' screens must display the scores sent by the server and must never recalculate authoritative totals themselves.

# Acceptance Criteria

## Back-End Outcomes

**Scenario 1 - Insider scores a point for identifying the guesser**
**Given** voting has closed with at least two valid insider votes
**When** the round is scored
**Then** each insider whose valid vote identified the guesser must receive one point

**Scenario 2 - Insider scores a point when the guesser misses the target item**
**Given** voting has closed with at least two valid insider votes
**And** the guesser did not identify the target item
**When** the round is scored
**Then** each insider with a valid vote must receive one additional point

**Scenario 3 - Insider without a valid vote scores nothing**
**Given** voting has closed with at least two valid insider votes
**And** an insider did not submit a valid vote
**When** the round is scored
**Then** that insider must receive zero points for the round

**Scenario 4 - Guesser scores two points for the target item**
**Given** voting has closed with at least two valid insider votes
**And** the guesser identified the target item
**When** the round is scored
**Then** the guesser must receive two points for the target item

**Scenario 5 - Guesser scores for each incorrect insider vote**
**Given** voting has closed with at least two valid insider votes
**When** the round is scored
**Then** the guesser must receive one point for each valid insider vote that identified another player

**Scenario 6 - Guesser loses a point for each correct insider vote**
**Given** voting has closed with at least two valid insider votes
**When** the round is scored
**Then** the guesser must lose one point for each valid insider vote that identified the guesser

**Scenario 7 - Missing insider votes do not affect the guesser's score**
**Given** voting has closed with at least two valid insider votes
**And** one or more insiders did not submit a valid vote
**When** the round is scored
**Then** the missing votes must neither add to nor take from the guesser's score

**Scenario 8 - Missing guess counts as incorrect**
**Given** voting has closed with at least two valid insider votes
**And** the guesser did not submit a valid item selection
**When** the round is scored
**Then** the guesser's selection must be treated as incorrect

**Scenario 9 - Worked example with a correct guess**
**Given** a six-player round has five insiders
**And** three insiders identified the guesser and two identified another player
**And** the guesser identified the target item
**When** the round is scored
**Then** the guesser must receive one point
**And** each insider who identified the guesser must receive one point
**And** each insider who identified another player must receive zero points

**Scenario 10 - Worked example with an incorrect guess**
**Given** a six-player round has five insiders
**And** two insiders identified the guesser and three identified another player
**And** the guesser did not identify the target item
**When** the round is scored
**Then** the guesser must receive one point
**And** each insider who identified the guesser must receive two points
**And** each insider who identified another player must receive one point

**Scenario 11 - Guesser's round score can be negative**
**Given** a six-player round has five insiders
**And** all five insiders identified the guesser
**And** the guesser did not identify the target item
**When** the round is scored
**Then** the guesser must receive minus five points

**Scenario 12 - Round points are added to session totals**
**Given** a round has been scored
**When** the session totals are updated
**Then** each participating player's round points must be added to their session total
**And** a session total below zero must be allowed

**Scenario 13 - Round with fewer than two valid insider votes is voided**
**Given** a round is in the voting phase
**When** voting closes with fewer than two valid insider votes
**Then** the round must be voided
**And** no player must receive any points for the round
**And** the round must not count towards any player's selection history

**Scenario 14 - Round is scored exactly once**
**Given** voting has closed
**When** the round's scoring is triggered more than once
**Then** points must be applied to the session totals only once

**Scenario 15 - Reveal information is sent only after voting closes**
**Given** a round is in the voting phase
**When** voting closes with at least two valid insider votes
**Then** the target item, the guesser, the guesser's selection, every insider's vote and every player's round points must be sent to every participating player

**Scenario 16 - Voided round's secrets are not sent**
**Given** a round is in the voting phase
**When** voting closes with fewer than two valid insider votes
**Then** the target item must not be sent to the guesser
**And** the guesser's identity must not be sent to any player
**And** no player's vote or item selection must be sent to any other player

## Front-End Outcomes

**Scenario 17 - Reveal shows the target item**
**Given** voting has closed and the round has been scored
**When** the reveal is visible
**Then** the five items must be visible
**And** the target item must be marked with a text label, not by colour alone

**Scenario 18 - Reveal shows the guesser and their guess**
**Given** voting has closed and the round has been scored
**When** the reveal is visible
**Then** the guesser's handle must be visible
**And** the item the guesser selected must be visible with whether it was correct

**Scenario 19 - Reveal shows when the guesser made no selection**
**Given** voting has closed and the round has been scored
**And** the guesser did not submit a valid item selection
**When** the reveal is visible
**Then** an indication that the guesser made no selection must be visible

**Scenario 20 - Reveal shows every insider's vote**
**Given** voting has closed and the round has been scored
**When** the reveal is visible
**Then** the player each insider voted for must be visible
**And** an indication must be visible for each insider who did not vote

**Scenario 21 - Reveal shows the number of correct and incorrect votes**
**Given** voting has closed and the round has been scored
**When** the reveal is visible
**Then** the number of insiders who identified the guesser must be visible
**And** the number of insiders who identified another player must be visible

**Scenario 22 - Reveal shows each player's points for the round**
**Given** voting has closed and the round has been scored
**When** the reveal is visible
**Then** each participating player's points for the round must be visible
**And** negative points must be visible with a minus sign

**Scenario 23 - Reveal uses the agreed wording**
**Given** voting has closed and the round has been scored
**When** the reveal is visible
**Then** the text "The target was" must be visible above the target item
**And** the text "<handle> was the guesser" must be visible with the guesser's handle
**And** the text "Guessed <item> / correct" or "Guessed <item> / incorrect" must be visible with the guesser's selected item
**And** the text "<number> of <total> votes were incorrect" must be visible

**Scenario 24 - Voided round shows zero points**
**Given** a round has been voided because fewer than two valid insider votes were submitted
**When** the reveal is visible
**Then** an indication that the round was voided must be visible
**And** zero points must be visible for every participating player

**Scenario 25 - Voided round hides the round's secrets**
**Given** a round has been voided because fewer than two valid insider votes were submitted
**When** the reveal is visible
**Then** the target item and the guesser must not be visible
**And** the text "Fewer than two valid votes were cast, so this round has been voided." must be visible

**Scenario 26 - Reveal is announced to screen readers**
**Given** a participating player is using a screen reader
**When** the reveal becomes visible
**Then** the screen reader must announce that the round results are available

**Scenario 27 - Reveal can be used with a keyboard**
**Given** the reveal is visible
**When** the player moves between the reveal's controls using a keyboard
**Then** each control must show a visible focus indicator
**And** each control must be operable using the keyboard

# Gap Analysis
No gaps identified.
