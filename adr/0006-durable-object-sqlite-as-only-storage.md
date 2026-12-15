# 6. Use Durable Object SQLite as the only storage

Date: 2026-12-15

## Status

Accepted

## Context

All game state belongs to a single session: players, rounds, votes, scores and history. The design document puts persistent player profiles and leaderboards across sessions out of scope. The item bank (`data/items.csv`, 199 sets) is curated in advance and changes rarely.

We rejected **D1 and KV**. Nothing needs to be queried across sessions, and each extra binding adds configuration and another set of free-plan limits.

## Decision

- Each session's Durable Object stores its state in its own SQLite storage. The registry (ADR 5) stores code mappings in its own SQLite storage.
- The build converts `data/items.csv` into a module that is bundled into the Worker.
- When a session expires, its Durable Object deletes all of its storage.

## Consequences

- Storage has the same lifetime as the session. Deleting the session's storage at expiry leaves nothing behind to bill or clean up.
- Changing the item bank needs a deploy, which is acceptable for a curated list.
- If we ever want history across sessions, such as statistics, we would need a new ADR and probably D1.
