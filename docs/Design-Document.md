# Misword — Game Design Document

## Overview

Misword is a quickfire word-association and deduction game for groups, played via a web browser on mobile phones. Players are assumed to be physically present together and able to communicate verbally.

The game is played in rounds. In each round, players are presented with a set of five related items. One player is randomly and secretly selected by the game engine to be the **guesser**. All other players are referred to as **insiders**.

For insiders, one of the five items is highlighted as the target. The guesser sees the same five items, but does not know which is the target.

Each player must verbally give a single-word clue associated with the target item, or the item they believe to be the target.

Insiders secretly vote for the player they believe to be the guesser. The guesser secretly selects the item they believe to be the target.

At the end of each round, the target item, the identity of the guesser, the players' selections and the points awarded are revealed.

### Objectives

The objectives of the guesser are:

- To deduce the target item from the clues given by the other players.
- To blend in by giving a convincing clue and avoid being identified as the guesser.

The objectives of the insiders are:

- To correctly identify the guesser.
- To prevent the guesser from deducing the target item, by giving clues that are relevant but sufficiently ambiguous.

The game should be quickfire, lightweight and sociable. Interaction with mobile devices should facilitate the game rather than dominate it.

## Item Sets

The game engine maintains a collection of predefined item sets. Each set contains five distinct items with overlapping associations.

An item may be a single word, a phrase, a proper noun, a title or another textual representation of a concept.

Examples of item-set categories include:

- Everyday objects
- Animals and plants
- Places
- Films, books and songs
- Famous people and fictional characters
- Historical events
- Occupations and activities
- Situations and occasions
- Emotions and abstract concepts
- Brands and inventions
- Idioms and expressions
- Mixed-category sets

Items within a set do not necessarily belong to the same category. Their relationships may be physical, functional, cultural, linguistic, historical, metaphorical or experiential.

An item set can be conceptually understood as a deconstructed Venn diagram, in which the items have overlapping but distinct associations.

A well-designed item set should:

- Allow each item to be distinguished from the others through sufficiently specific clues.
- Provide multiple opportunities for clues that relate to more than one item.
- Avoid items that are so dissimilar that the target is immediately obvious from a single clue.
- Avoid items that are so similar that meaningful deduction becomes impractical.
- Work reasonably well regardless of which item is selected as the target.

Item sets will be generated and curated in advance, potentially using an LLM. No runtime LLM integration is required.

At the beginning of each round, the game engine randomly selects an item set and randomly nominates one of its five items as the target.

Item sets should not be repeated within a session until the available collection has been exhausted.

The initial item-set collection should prioritise broadly accessible concepts that do not require specialist knowledge. Themed item packs may be introduced in a subsequent phase of development.

## Starting and Joining the Game

Individual players will start or join a game session by visiting the game URL on their mobile device.

The landing page will offer two options:

- Start a session
- Join a session

Starting a session will nominate the player as the session owner.

The start-a-session interface will present the owner with a shareable, unique session URL and a four-digit numeric session code that may alternatively be used to invite players.

Opting to join a session will prompt the player to enter a four-digit session code. Entering a valid code will join the player into the corresponding session.

Following the sharing link will similarly join the player into the session without requiring the session code.

Session codes must be unique among active sessions. Each session must also have a separate, unguessable internal identifier.

No account creation or authentication is required.

Upon joining a session, each player will automatically be assigned:

- A randomly generated handle.
- A randomly selected player icon.
- An initial score of zero.
- A unique internal player identifier.

The player may optionally edit their handle and select an alternative icon. Completing these customisations is not a prerequisite for participation.

Player handles must be unique within a session.

## Session Lobby

Upon starting or joining a session, players will be shown the session lobby screen, unless a round is already in progress.

The session lobby will display:

- The session code and sharing URL.
- A live-updating list of players in the session.
- Each player's handle, icon and current total score.
- An indication of which player is the session owner.
- A waiting-for-game-to-start message.

Players may edit their handle and icon whilst in the lobby.

Only the session owner can start a round.

A minimum of three players is required to start a round. An initial recommended group size is four to eight players, subject to playtesting.

When the session owner starts a round, all participating players see a brief countdown from three to zero.

The countdown is displayed on the lobby or inter-round screen. When the countdown completes, players are presented with the game-round screen.

No secret round information is revealed to players before the countdown completes.

## Guesser Selection

The guesser is selected using weighted random selection.

The selection algorithm should distribute the role reasonably evenly across the session, whilst maintaining uncertainty about the identity of the next guesser.

The probability of a player being selected as the guesser decreases as the number of times that player has previously been the guesser increases.

Additionally, a player who incorrectly identified the guesser in the immediately preceding round receives a small increase in their selection probability.

The initial proposed weighting formula is:

    weight = 0.5 ^ guesserCount × votingModifier

Where:

- guesserCount is the number of completed, non-voided rounds in which the player has been the guesser.
- votingModifier is 1.25 if the player incorrectly identified the guesser in the immediately preceding completed round, or 1 otherwise.

Players who did not participate in the preceding round, did not submit a valid vote, or were themselves the guesser receive no voting modifier.

The game engine selects a player randomly, with each player's probability proportional to their weight relative to the sum of all eligible players' weights.

The weighting constants should be configurable internally to facilitate playtesting.

All eligible players must retain a non-zero probability of selection. Consecutive selection of the same player is permitted.

No selection probabilities or internal weighting data are presented to players during gameplay.

## Game Rounds

Each round consists of the following phases:

1. Countdown
2. Clues
3. Voting
4. Reveal
5. Inter-round

The game engine is responsible for assigning the item set, target item, guesser and speaking order.

The participating players are determined when the round begins. Players subsequently joining the session must wait until the next round before participating.

### Countdown

All participating players see a brief countdown on the lobby or inter-round screen.

When the countdown completes, players are presented with the game-round screen.

### Clues

The game-round screen lists the five selected items for the round.

For insiders, the target item is highlighted. For the guesser, no item is highlighted.

All players are shown the randomly generated speaking order for the round.

Each player, in turn, must verbally give a single-word clue associated with the target item, or the item they believe to be the target.

Insiders are also presented with a list of other participating players. They may tap a player's name to provisionally select that player as the suspected guesser.

The guesser may tap one of the five items to provisionally select it as the suspected target.

Players may change their provisional selections throughout the clue phase.

The visual presentation and required interactions should be broadly similar for insiders and the guesser, to minimise the possibility of identifying the guesser through observation of their device usage.

The session owner sees an End Clues button, which they press once all players have given their clue.

This advances the round to the voting phase.

There is no dedicated discussion phase.

### Voting

Insiders are invited to confirm their vote for the player they believe to be the guesser.

The guesser is invited to confirm their selection of the item they believe to be the target.

Any provisional selections made during the clue phase are retained.

Players may change their selections until they confirm them. Confirmed selections are final.

Insiders may not vote for themselves.

All selections remain secret until the reveal phase.

The round automatically advances to the reveal phase when all participating players have confirmed their selections.

The session owner may also manually close voting if necessary. Only confirmed selections are considered valid; unconfirmed selections are treated as missing.

### Reveal

When voting closes, the game engine calculates the points awarded to each player.

All participating players are presented with:

- The five items for the round, with the target highlighted.
- The identity of the guesser.
- The item selected by the guesser.
- The player voted for by each insider, or an indication that no vote was cast.
- The number of insiders who correctly identified the guesser.
- The points awarded to each player for the round.
- The updated leaderboard.

The reveal phase also provides an opportunity for informal discussion, including explanations of clues and disputes about their validity.

### Inter-round

The reveal screen also serves as the inter-round screen.

The session owner may:

- Start the next round.
- Return to the session lobby.
- End the session.

Starting the next round initiates a new countdown.

Players who joined during the preceding round become eligible to participate in the next round.

## Clue Rules

Each player must give exactly one verbal, single-word clue during the clue phase.

Players must not:

- Say any of the five displayed items as their clue.
- Use a constituent word, obvious grammatical derivative or meaningful constituent part of any displayed item.
- Repeat a clue already given by another player during the same round.
- Provide additional clues through verbal explanations, gestures, spelling or deliberate emphasis.
- Use prearranged signals, codes or other forms of collusion.
- Deliberately disclose their secret role or the target item.

The validity of a clue is subject to the interpretation of the participating players.

Clue validation will not be enforced programmatically. Disagreements should be resolved socially, with the session owner having the final say if an agreement cannot be reached.

The session owner may void a round if a significant rule violation has occurred.

## Scoring

Points accumulate throughout the session.

### Insider Scoring

Each insider receives:

- One point for correctly identifying the guesser.
- One additional point if the guesser fails to identify the target item.

An insider may therefore receive zero, one or two points per round.

An insider who does not submit a valid vote is ineligible for any points in that round.

### Guesser Scoring

The guesser receives:

- Two points for correctly identifying the target item.
- One point for each valid insider vote that incorrectly identifies another player as the guesser.
- Minus one point for each valid insider vote that correctly identifies the guesser.

The guesser's score for a round is therefore:

    score = incorrectVotes - correctVotes + targetBonus

Where targetBonus is two if the guesser correctly identifies the target item, or zero otherwise.

Missing or invalid insider votes do not contribute positively or negatively to the guesser's score.

Negative round scores are permitted, and a player's cumulative session score may also become negative.

If the guesser fails to submit a valid item selection, their selection is treated as incorrect.

### Scoring Examples

In a six-player round, there are five insiders.

If three insiders correctly identify the guesser, two incorrectly identify the guesser, and the guesser correctly identifies the target:

- The guesser receives one point: 2 - 3 + 2.
- Each insider who correctly identified the guesser receives one point.
- Each insider who incorrectly identified the guesser receives zero points.

If two insiders correctly identify the guesser, three incorrectly identify the guesser, and the guesser fails to identify the target:

- The guesser receives one point: 3 - 2 + 0.
- Each insider who correctly identified the guesser receives two points.
- Each insider who incorrectly identified the guesser receives one point.

### Voided Rounds

A round is automatically voided if fewer than two valid insider votes have been submitted when voting closes.

The session owner may also manually void a round in the event of a technical issue, player disconnection, rule violation or other interruption.

Voided rounds award no points and do not contribute to guesser selection history.

The session owner may void a round before or after the reveal. If points have already been awarded, voiding the round must reverse those awards and associated selection-history updates.

Item sets that have been revealed to players in a voided round are still considered used and should not be immediately reused.

## Session Completion

Sessions consist of an indefinite number of rounds.

There is no predetermined target score, number of rounds or other automatic winning condition.

The session owner may end the session at their discretion from the lobby or inter-round screen.

When the session ends, all players are presented with a final leaderboard.

Players with equal scores share the same finishing position.

Players may leave the session and return to the game landing page.

A formal competitive mode, fixed-length games and alternative winning conditions are outside the scope of the initial prototype.

## Player Lifecycle and Session Management

### Joining an Active Session

Players may join a session at any time.

If a round is already in progress, the newly joined player is placed into a waiting state and becomes eligible to participate in the next round.

Waiting players may customise their handle and icon, but must not receive secret information relating to the active round.

New players start with a score of zero and an empty guesser selection history.

### Refreshing and Reconnecting

A player who refreshes their browser or temporarily loses their connection should retain their player identity, handle, icon, score and current round state.

The game should persist sufficient information in the browser to allow a player to resume their existing session where possible.

In the event of a connection issue, players may verbally notify the session owner.

The session owner may void and restart a round if a technical issue prevents its completion.

A dedicated readiness-acknowledgement phase is not required.

### Disconnected Players

A temporarily disconnected player remains part of the current round and may reconnect.

If an insider is unable to reconnect, the round may continue, with their vote treated as missing.

If the guesser permanently disconnects during a round, the round should be voided.

The session owner may remove inactive players between rounds.

If the number of eligible players falls below the minimum required to play, a new round cannot begin until sufficient players are available.

### Session Ownership

The session owner is responsible for:

- Starting rounds.
- Advancing from the clue phase to the voting phase.
- Manually closing voting when necessary.
- Resolving rule disputes.
- Voiding interrupted or invalid rounds.
- Removing inactive players.
- Ending the session.

If the session owner permanently disconnects, ownership should transfer to another connected player, after allowing a reasonable opportunity for reconnection.

The new session owner receives the same controls as the previous owner.

### Session Expiry

Abandoned and completed sessions should expire after a suitable retention period.

Expired session codes may be reused.

The precise expiry and disconnection timeout durations are implementation decisions.

## Game State and Privacy

The server is authoritative for:

- Session membership and player identity.
- Session ownership.
- Round state and phase transitions.
- Item-set and target selection.
- Guesser selection.
- Speaking order.
- Player votes and item selections.
- Score calculation.
- Round and session history.

Clients must receive only the information that their role and the current game phase permit them to access.

In particular:

- The target item must not be transmitted to the guesser's client before the reveal phase.
- The identity of the guesser must not be transmitted to insiders' clients before the reveal phase.
- Votes and item selections must remain private until voting has closed.
- Session ownership does not grant access to otherwise secret information.
- Waiting players must not receive secret information relating to an active round.

Server-side validation must prevent invalid votes, self-voting, unauthorised phase transitions and duplicate scoring.

Round transitions and score calculation should be atomic and idempotent.

## Prototype Scope

The initial prototype should prioritise:

- Frictionless session creation and joining.
- Automatically generated, editable player identities.
- Live session and round-state synchronisation.
- Curated item sets.
- Weighted random guesser selection.
- Randomised speaking order.
- Verbal clue giving.
- Secret voting and target selection.
- Automatic scoring and results.
- An indefinite, owner-controlled session lifecycle.
- Basic reconnection, ownership transfer and round cancellation.

The following are not required for the initial prototype:

- User accounts or authentication.
- Remote multiplayer and integrated voice communication.
- Runtime AI integration.
- Automated clue validation.
- A dedicated discussion phase.
- Explicit player readiness acknowledgements.
- Competitive game modes.
- Configurable themed item packs.
- Persistent cross-session player profiles or leaderboards.
- Sophisticated anti-abuse mechanisms, including rate-limited session-code entry.
- Physical or proximity-based device interactions.

## Playtesting Considerations

The following aspects of the game should be evaluated through playtesting:

- The quality and accessibility of the item sets.
- The balance between overlapping and distinctive associations.
- The impact of speaking position on the guesser's performance.
- The impact of group size on deduction, bluffing and round duration.
- Whether the scoring system sufficiently incentivises both objectives of each role.
- Whether negative scores and large scoring swings are enjoyable.
- Whether weighted guesser selection distributes the role acceptably.
- Whether the incorrect-vote weighting modifier has any undesirable effects.
- Whether provisional selections during the clue phase distract from verbal gameplay.
- Whether the game maintains its momentum over multiple rounds.

The scoring system, selection weighting constants and recommended group size should be treated as initial design hypotheses and may be refined following playtesting.