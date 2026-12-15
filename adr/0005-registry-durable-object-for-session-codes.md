# 5. Map session codes to sessions with a registry Durable Object

Date: 2026-12-15

## Status

Accepted

## Context

Players join with a four-digit session code. Codes must be unique among active sessions, and expired codes can be reused. Each session also has a separate, unguessable ID, which the share URL carries. Something global has to map a code to a session ID and guarantee that two new sessions never get the same code.

We rejected **Workers KV**. It is eventually consistent, so two sessions created at about the same time could both claim the same code. The Free plan also allows only 1,000 KV writes a day.

## Decision

A single registry Durable Object, reached by a fixed name, maps codes to session IDs.

- Creating a session asks the registry for a free random code and records the code against the new session ID.
- Joining by code asks the registry for the session ID, and the Worker then routes to that session's Durable Object.
- When a session expires, its Durable Object tells the registry to release the code.

## Consequences

- The registry processes one request at a time, so codes are guaranteed unique.
- Every create and every join by code passes through one object. That is a bottleneck in theory, but it is fine at our scale.
- There are 10,000 possible codes, which is plenty for a private game. The codes can be guessed, so they are not a security boundary, and access rests on the session ID and each player's resume credential. If the game is ever shared publicly, we will revisit abuse protection, for example with Cloudflare Turnstile.
