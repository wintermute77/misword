# 2. Host on the Cloudflare Workers Free plan

Date: 2026-12-15

## Status

Accepted

## Context

Misword is a personal side project, played with friends and family and not publicly announced. Running costs should stay as close to zero as possible. The game needs live updates over WebSockets and an authoritative server that holds state for each session.

We want a well-architected system, but we will not do any work aimed at high traffic. If the game is ever shared widely, we will revisit that then.

The Workers Free plan limits for Durable Objects, checked on 2026-12-15, are:

| Resource | Free allowance |
|---|---|
| Durable Object requests | 100,000 a day. With WebSocket Hibernation, 20 incoming messages count as one request. |
| Durable Object duration | 13,000 GB-s a day (about 28 hours of one 128 MB object) |
| Durable Object SQLite | 5 GB stored; 5 million rows read and 100,000 rows written a day |

A game night with a few rounds uses a tiny fraction of these limits.

## Decision

We host Misword on Cloudflare Workers, using Durable Objects, on the Workers Free plan of the personal Cloudflare account. The target running cost is £0.

Anyone proposing a service or plan that adds a running cost must flag it before adopting it. That applies especially to anything that could reach about £20 a month.

## Consequences

- On the Free plan, going over a daily limit makes requests fail instead of creating a bill. If traffic ever grows, the game breaks instead of costing money.
- The optional costs are a custom domain (about £10 a year) and the Workers Paid plan ($5 a month). Neither is needed now. The game is served on a `workers.dev` subdomain.
- We are tied to Cloudflare-specific APIs (Durable Objects and Workers bindings). That is acceptable for a side project, and ADR 7 keeps the game rules independent of the platform.
