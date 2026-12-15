# Title
Round gameplay

# Epic Statement
**As a** player,
**I want** to play rounds in which a secret guesser tries to deduce the target item from spoken clues while the insiders try to identify the guesser,
**So that** the group enjoys a quickfire, lightweight and sociable game of word association, deduction and bluffing.

# Business Context
Misword is played in rounds by a group of players who are physically together. In each round, the players see a set of five related items. One player is secretly selected as the guesser, and every other player is an insider. Insiders see which item is the target, and the guesser does not. Each player gives a spoken, single-word clue. Insiders then vote for the player they believe is the guesser, and the guesser selects the item they believe is the target. The round ends with a reveal of the target item, the guesser, every player's selection and the points awarded, and points accumulate throughout the session. The phones should support the game rather than dominate it. Item sets are prepared and curated in advance.

# Scope Summary
- Each round uses a curated set of five items and a randomly chosen target item, and no item set is repeated within a session until the collection has been used up.
- The guesser is chosen by weighted random selection, which spreads the role reasonably evenly across the session while keeping the next guesser uncertain.
- The session owner starts each round, and a countdown runs before any secret round information is revealed.
- During the clue phase, insiders see the target item and the guesser does not, every player sees the speaking order, and players can make provisional selections.
- During the voting phase, insiders confirm their vote and the guesser confirms their guess, and voting closes once every participating player has confirmed.
- Points are calculated and revealed with the target item, the guesser and every player's selection, and a round with fewer than two valid insider votes is voided.
- A leaderboard shows each player's points for the round and their total for the session, and the session owner can start the next round or return to the session lobby.
- Players who join during a round wait without seeing any secret round information, and take part from the next round.

# Child Tickets
1. Set up each round with an item set, target item and speaking order
2. Select the guesser for each round using weighted random selection
3. Start a round with a countdown for all participating players
4. Show the clue phase with role-specific screens and provisional choices
5. Confirm votes and guesses and close voting when all have confirmed
6. Score each round and reveal the target, guesser and votes
7. Show the leaderboard and inter-round controls between rounds
8. Let players who join during a round wait for the next round

# Design References
- Desktop | Small Desktop | Tablet | Mobile

# Out of Scope
- Runtime AI integration
- Automated clue validation
- A dedicated discussion phase
- Explicit player readiness acknowledgements
- Electronic turn advancement and tracking of the current speaker
- Competitive game modes, fixed-length games and alternative winning conditions
- Configurable themed item packs
- Remote multiplayer and integrated voice communication

# Open Questions
- What size will the item-set collection be, and what prompt will be used to generate it?

# Gap Analysis
No gaps identified.

# Observations

- **Terminology:** the five related items shown in a round — wording used: "item set". Consider whether a dictionary entry should be added.
- **Terminology:** the item that insiders must conceal and the guesser must find — wording used: "target item". Consider whether a dictionary entry should be added.
