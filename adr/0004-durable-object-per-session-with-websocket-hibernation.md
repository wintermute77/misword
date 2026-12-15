# 4. Run one Durable Object per session, using WebSocket Hibernation

Date: 2026-12-15

## Status

Accepted

## Context

The server is authoritative for everything in a session: membership, ownership, phases, guesser selection, votes and scores. It must send each player their own view of the state. For example, the guesser must never receive the target item before the reveal.

Several transitions must happen exactly once, even when requests arrive at the same moment: starting a round, closing voting, scoring and voiding. The countdown runs to a server deadline. Disconnect grace periods, ownership transfer and session expiry all need timers that keep running when nobody is connected.

We rejected **PartyServer**, a thin library over Durable Objects for rooms and broadcasting. It would save about 100 lines of plumbing, but it adds a dependency, and we want to understand the platform and own this layer.

## Decision

Each session is one Durable Object, written directly against the Durable Objects WebSocket Hibernation API.

- The object holds every player's socket. After each change, it sends each player that player's own projection of the state.
- The object processes one event at a time, so it applies each transition atomically. Requests carry the expected round and revision, and the object rejects stale or duplicate ones.
- Durable Object alarms drive the countdown deadline, disconnect and owner-transfer grace periods, and session expiry.

## Consequences

- We get atomic transitions without locks, and an idle session costs nothing while it hibernates.
- **Memory is empty after hibernation.** Anything that must survive goes into Durable Object SQLite (ADR 6) or into the socket's attachment. In-memory state is only a cache.
- **Every deploy restarts Durable Objects and drops all sockets.** Clients must reconnect and resync from a full snapshot. So the basic reconnection from ticket 21 is needed early, even though ticket 02 puts connection loss out of scope.
- An object has one alarm at a time, so we need a small scheduler that keeps the earliest pending deadline set.
