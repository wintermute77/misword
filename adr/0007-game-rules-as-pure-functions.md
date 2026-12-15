# 7. Write the game rules as pure functions

Date: 2026-12-15

## Status

Accepted

## Context

The riskiest parts of Misword are its rules, not its transport:

- Each player must receive only the information that their role and the phase allow (AC-05, AC-06).
- Scoring must follow the rules in the design document.
- Weighted guesser selection must work as specified.
- Voiding a round after the reveal must reverse its scores exactly once (AC-19).

If these rules are mixed into the Durable Object's socket handling, we can only test them through WebSockets.

## Decision

- The game rules live in a module with no Cloudflare dependencies, written as pure functions. Each function takes the state and an intent, and returns the new state, the per-player projections and any timers to set.
- Randomness (selecting the item set, target, guesser and speaking order) is passed in as a parameter, so tests are deterministic.
- The Durable Object (ADR 4) is thin plumbing. It loads state, calls the rules, saves state, sends projections and sets alarms.
- We use TypeScript throughout, and we test with Vitest. The rules are tested as plain units, and the Durable Object is tested with the Workers test pool for Vitest.

## Consequences

- We can test privacy at the payload level by checking that a projection contains no secrets. These tests are fast and need no sockets.
- The client and server share the TypeScript types for the message protocol.
- The rules don't depend on Cloudflare, which limits the platform lock-in that ADR 2 accepts.
- We need discipline to keep the two layers separate: for example, no `Date.now()` or `Math.random()` calls inside the rules.
