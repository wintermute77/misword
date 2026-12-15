# 9. Authenticate sockets with a resume credential in the first message

Date: 2026-12-15

## Status

Accepted

## Context

There are no accounts (design document). The server still has to know which player each socket belongs to, so it can send the right projection and accept that player's actions. UI spec §3 calls for a server-issued, unguessable resume credential for each player in each session, stored on the device. The public player ID must never authorise anything.

Browsers can't set headers on a WebSocket. We rejected these other ways to send the credential:

- **In the URL query string.** URLs end up in request logs and observability traces, so the credential would leak into them.
- **In the `Sec-WebSocket-Protocol` header.** This works, but it misuses a header meant for subprotocol negotiation, and it is easy to get wrong.
- **In a cookie.** A cookie would be shared across every session on the device, but each credential is scoped to one session. It would also bring cookie rules into a game that otherwise needs none.

## Decision

- When a player joins a session, the server issues a credential of 256 random bits, encoded as base64url. The client stores it in `localStorage` under `misword:session:<sessionId>`.
- The server stores only the credential's SHA-256 hash, mapped to the player ID. The mapping is kept outside the game state, so `projectFor` can never include it.
- The first message on every socket is `{ type: 'hello', credential }`. Until a valid hello arrives, the server sends nothing to that socket. If the credential is invalid, the server closes the socket with code `4401`, and the client stops reconnecting.
- A credential is valid only in its own session's Durable Object. The share URL contains only the session ID.

## Consequences

- If someone reads a session's storage, they can't recover a working credential from it.
- Every reconnect re-authenticates, so a dropped socket never stays bound to a player.
- Someone who clears their browser storage loses their place in the session. Rejoining creates a new player, and the old score stays with the old player. This matches the UI spec's rule never to merge players by handle.
- Session creation keeps the owner's plaintext credential briefly, so that a repeated create request returns the same result. It is deleted on the owner's first successful hello.
