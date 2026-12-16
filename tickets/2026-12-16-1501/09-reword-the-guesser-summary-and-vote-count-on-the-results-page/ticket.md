# TL;DR
_Summary only — the sections below are the specification._
- Below the "<name> was the guesser" Title on the results page, a correct guess reads "They correctly guessed <word>", and the votes line counts correct votes instead of incorrect ones.
- The change comes from testing feedback that the summary could be clearer.
- To verify, finish rounds with a correct guess, an incorrect guess and no guess, and read both summary lines.
- Easy to miss: with one vote, the votes line reads "vote was", not "votes were".

# Title
Reword the guesser summary and vote count on the results page

# User Story Statement
**As a** player,
**I want** the summary below the guesser's name on the results page to describe the guess in a full sentence and to count correct votes,
**So that** the outcome of the round is clearer.

# Design References
- Desktop | Small Desktop | Tablet | Mobile

# Design Specifications
- 

# Acceptance Criteria
**Scenario 1 - Correct guess is described in a full sentence**
**Given** a round has finished
**And** the guesser chose the target word
**When** the results page opens
**Then** the line below the "<name> was the guesser" Title must read "They correctly guessed <word>", where <word> is the target word

**Scenario 2 - Incorrect guess is described in a full sentence**
**Given** a round has finished
**And** the guesser chose a word that is not the target word
**When** the results page opens
**Then** the line below the "<name> was the guesser" Title must read "They incorrectly guessed <word>", where <word> is the word the guesser chose

**Scenario 3 - Missing guess is described in a full sentence**
**Given** a round has finished
**And** the guesser did not choose a word
**When** the results page opens
**Then** the line below the "<name> was the guesser" Title must read "They did not make a guess"

**Scenario 4 - Votes line counts correct votes**
**Given** a round has finished
**And** more than one vote was cast
**When** the results page opens
**Then** the votes line below the guess line must read "<correct> of <total> votes were correct", where <correct> is the number of correct votes and <total> is the number of votes cast

**Scenario 5 - Votes line reads correctly for a single vote**
**Given** a round has finished
**And** one vote was cast
**When** the results page opens
**Then** the votes line must read "<correct> of 1 vote was correct", where <correct> is 0 or 1

# Gap Analysis

No gaps identified.

# Observations

- **Terminology:** the item that insiders know and the guesser must find — wording used: "target word". Consider whether a dictionary entry should be added.
- **Terminology:** the screen that shows the outcome of a round — wording used: "results page". Consider whether a dictionary entry should be added.
