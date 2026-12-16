# TL;DR
_Summary only — the sections below are the specification._
- A generated handle avoids any adjective or animal already used in the session, including by players who have left and by renamed players' icons.
- In testing, two players in one session got the same animal.
- To verify, have several players join one session and check that no adjective or animal repeats among the generated handles.
- Easy to miss: players may still choose words already in use, and words repeat only when none are left.

# Title
Avoid reusing adjectives and animals in generated player handles

# User Story Statement
**As a** player,
**I want** my generated handle to use an adjective and an animal that no other player in the session already has,
**So that** I can tell players apart easily within the session.

# Design References
- Desktop | Small Desktop | Tablet | Mobile

# Design Specifications
- 

# Acceptance Criteria
**Scenario 1 - Generated handle uses an adjective not already in use**
**Given** a session has players whose handles already use some adjectives
**When** a handle is generated for a player who joins the session
**Then** the adjective in the generated handle must not match the adjective in any existing handle in the session

**Scenario 2 - Generated handle uses an animal not already in use**
**Given** a session has players whose handles already use some animals
**When** a handle is generated for a player who joins the session
**Then** the animal in the generated handle must not match the animal in any existing handle in the session

**Scenario 3 - Words of players who have left remain in use**
**Given** a player whose handle uses a particular adjective and animal has left the session
**When** a handle is generated for a player who joins the session
**Then** the generated handle must not use that adjective or that animal

**Scenario 4 - Animal of a renamed player's icon remains in use**
**Given** a player has renamed themselves and their icon still shows the animal from their generated handle
**When** a handle is generated for a player who joins the session
**Then** the generated handle must not use the animal visible in that player's icon

**Scenario 5 - Generated handle reuses a word only when none is unused**
**Given** every adjective or every animal is already in use in the session
**When** a handle is generated for a player who joins the session
**Then** a handle must still be generated
**And** only the word type with no unused words left may repeat a word already in use

**Scenario 6 - Player can choose an adjective or animal already in use**
**Given** a session has a player whose handle uses a particular adjective and animal
**When** another player saves a handle they have chosen that uses the same adjective or the same animal
**Then** the chosen handle must be accepted

# Gap Analysis

No gaps identified.
