# 11. Refuse unknown sessions with a close code, and expire by deleting storage

Date: 2026-12-16

## Status

Accepted

## Context

A browser can't read the HTTP status of a refused WebSocket upgrade. A 404 for a missing session therefore looks the same as a network failure, and the client keeps reconnecting instead of telling the player that the session has gone (ticket 21, Scenario 21).

Sessions must expire 24 hours after their last change, or 1 hour after they end (agreed defaults). After that, their codes must be free for reuse, and no resume credential may work.

## Decision

- **Expiry deletes the whole session.** When the alarm finds that a session has expired, the Durable Object closes its sockets with code `4401`, releases its code in the registry (ADR 5), and deletes all of its storage, credential hashes included.
- **Every socket upgrade to a session path is accepted**, even when the session doesn't exist:
  - When the ID is valid, the session's Durable Object accepts the socket. Its `hello` then finds no state or no matching credential, and closes the socket with `4401` (ADR 9).
  - When the ID can't belong to any session, the Worker accepts the socket and closes it with `4401` straight away.
- **The client treats `4401` as final.** It forgets the stored credential and shows the landing screen with "This session has ended or expired. Start or join a new session."

## Consequences

- An expired session needs no list of revoked credentials. With its storage gone, no credential can match.
- Opening a socket to an unknown ID briefly creates a Durable Object in memory. It stores nothing, so there's no running cost.
- Only a real network failure leads to the reconnecting banner and Retry. A missing session never does.
- A session stored before this change gets its first expiry time on its next change. Sessions nobody opens again stay in storage. They are a few kilobytes each.
