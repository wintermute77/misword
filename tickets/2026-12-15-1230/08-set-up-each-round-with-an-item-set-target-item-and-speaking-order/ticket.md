# TL;DR
_Summary only — the sections below are the specification._
- Adds the curated collection of five-item sets, and sets up each round with a random item set, target item and speaking order.
- No item set repeats until every set has been used; a voided round uses up its set only if the items were revealed.
- Verify by playing several rounds and checking that sets do not repeat and every player sees the same item and speaking order.

# Title
Set up each round with an item set, target item and speaking order

# User Story Statement
**As a** player,
**I want** each round to present a set of five related items that has not been used yet in the session, with a randomly chosen target item and a random speaking order,
**So that** every round feels fresh and no player can predict the target item or the order of play.

# Design References
- Desktop | Small Desktop | Tablet | Mobile

# Design Specifications
- 

# Developer Notes
- Item sets are generated and curated in advance, potentially using an LLM, and no LLM is used while the game is running.
- The Product Owner supplies the curated item-set collection before development starts.
- An item may be a single word, a phrase, a proper noun, a title or another textual representation of a concept.
- Items within a set do not need to belong to the same category, and their relationships may be physical, functional, cultural, linguistic, historical, metaphorical or experiential.
- The initial item-set collection should prioritise broadly accessible concepts that do not require specialist knowledge.
- A well-designed item set allows each item to be distinguished from the others through sufficiently specific clues.
- A well-designed item set provides several opportunities for clues that relate to more than one item.
- A well-designed item set avoids items so dissimilar that a single clue makes the target item obvious, and items so similar that deduction becomes impractical.
- A well-designed item set works reasonably well whichever item is selected as the target item.

# Out of Scope
- Runtime AI integration
- Configurable themed item packs

# Open Questions
- What size will the item-set collection be, and what prompt will be used to generate it?

# Acceptance Criteria

## Back-End Outcomes

**Scenario 1 - Every item set contains five distinct items**
**Given** the item-set collection is available
**When** any item set in the collection is checked
**Then** the item set must contain exactly five items
**And** no two items in the item set must be the same

**Scenario 2 - Round uses a randomly selected unused item set**
**Given** a session has item sets that have not yet been used in it
**When** the session owner starts a round
**Then** one item set must be selected at random from the item sets not yet used in the session

**Scenario 3 - Round has a randomly selected target item**
**Given** an item set has been selected for a round
**When** the round is set up
**Then** one of the item set's five items must be selected at random as the target item

**Scenario 4 - Round has a random speaking order**
**Given** the participating players for a round have been fixed
**When** the round is set up
**Then** a speaking order of all participating players must be generated at random
**And** the speaking order must be generated independently of the target item and the guesser

**Scenario 5 - Used item set is not repeated in the session**
**Given** an item set has been used in a session
**And** other item sets in the collection have not yet been used in that session
**When** the session owner starts another round
**Then** the used item set must not be selected

**Scenario 6 - All item sets become available again once every set has been used**
**Given** every item set in the collection has been used in a session
**When** the session owner starts another round
**Then** every item set must become available again
**And** the item set used in the previous round must not be selected

**Scenario 7 - Item set revealed in a voided round stays used**
**Given** an item set was revealed to players in a round
**When** that round is voided
**Then** the item set must still count as used in the session

**Scenario 8 - Item set from a round voided before reveal becomes available again**
**Given** an item set was selected for a round
**And** the item set has not been revealed to players
**When** that round is voided
**Then** the item set must not count as used in the session

**Scenario 9 - Item and speaking order are fixed for the round**
**Given** a round has been set up
**When** the round's items and speaking order are sent to the participating players
**Then** every participating player must receive the items in the same order
**And** every participating player must receive the same speaking order

## Front-End Outcomes

**Scenario 10 - Every player sees the items in the same order**
**Given** a round is in progress
**When** the items are visible on the participating players' screens
**Then** the five items must appear in the same order on every participating player's screen

**Scenario 11 - Every player sees the same speaking order**
**Given** a round is in progress
**When** the speaking order is visible on the participating players' screens
**Then** the players must appear in the same speaking order on every participating player's screen

# Gap Analysis
No gaps identified.
