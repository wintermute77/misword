# Ticket framework project overrides

<!-- Maintained by the Product Owner or Business Analyst. Every section below is optional and
currently empty: this file, as created, changes nothing. For the entry formats and two complete
worked examples, see the ticket-setup skill's references/examples.md (ask the assistant to show
them). Validate after editing:
  node <plugin>/skills/ticket-verify/scripts/validate-overrides.mjs -->

## Terminology

### Core Actors

#### player
- Context: Person taking part in a session, whatever their role in the current round
- Input Variations: user, customer, visitor, participant, gamer
- Output: Always use "player"

#### session owner
- Context: Player who started the session, or to whom ownership transferred; controls rounds and the session lifecycle
- Input Variations: owner, host, session host, game host, admin, administrator
- Output: Always use "session owner"

#### guesser
- Context: Player secretly selected to deduce the target item in a round
- Input Variations: imposter, impostor, spy, odd one out
- Output: Always use "guesser"

#### insider
- Context: Participating player in a round who is not the guesser and can see the target item
- Input Variations: non-guesser
- Output: Always use "insider"

#### waiting player
- Context: Player who joined while a round was in progress and takes part from the next round
- Input Variations: late joiner, spectator, observer
- Output: Always use "waiting player"

## Remove

- application user
- content editor
- administrator
- analyst

## Scenario Patterns

<!-- Project additions to the Scenario Pattern Library - see the examples file. -->

## Breakpoints

<!-- The project's breakpoints, one per bullet, in order - see the examples file. -->

## Environments

<!-- Environment names for Defect tickets, one per bullet - see the examples file. -->

## Accessibility

<!-- The project's named accessibility standard - see the examples file. -->
