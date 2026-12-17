# Architecture Decision Records

This folder records Misword's architectural decisions, with the reasons for each and the options we rejected. The format and rules are in ADR 1.

To add an ADR, copy the shape of an existing one and take the next number. Then add a row to this table. To change a decision, write a new ADR and mark the old one `Superseded by NNNN`.

| # | Decision | Status | Date |
|---|---|---|---|
| 1 | [Record architecture decisions](0001-record-architecture-decisions.md) | Accepted | 2026-12-15 |
| 2 | [Host on the Cloudflare Workers Free plan](0002-host-on-cloudflare-workers-free-plan.md) | Accepted | 2026-12-15 |
| 3 | [Build the frontend as a Vite + React SPA instead of Next.js](0003-vite-react-spa-instead-of-nextjs.md) | Accepted | 2026-12-15 |
| 4 | [Run one Durable Object per session, using WebSocket Hibernation](0004-durable-object-per-session-with-websocket-hibernation.md) | Accepted | 2026-12-15 |
| 5 | [Map session codes to sessions with a registry Durable Object](0005-registry-durable-object-for-session-codes.md) | Accepted | 2026-12-15 |
| 6 | [Use Durable Object SQLite as the only storage](0006-durable-object-sqlite-as-only-storage.md) | Accepted | 2026-12-15 |
| 7 | [Write the game rules as pure functions](0007-game-rules-as-pure-functions.md) | Accepted | 2026-12-15 |
| 8 | [Deploy with Workers Builds](0008-deploy-with-workers-builds.md) | Accepted | 2026-12-15 |
| 9 | [Authenticate sockets with a resume credential in the first message](0009-authenticate-sockets-with-a-resume-credential.md) | Accepted | 2026-12-15 |
| 10 | [Settle every time-based rule on each change and on the alarm](0010-settle-time-based-rules-on-every-change.md) | Accepted | 2026-12-16 |
| 11 | [Refuse unknown sessions with a close code, and expire by deleting storage](0011-refuse-unknown-sessions-with-a-close-code.md) | Accepted | 2026-12-16 |
| 12 | [Send analytics to Google Analytics through GTM, only after consent](0012-analytics-through-gtm-after-consent.md) | Accepted | 2026-12-17 |
