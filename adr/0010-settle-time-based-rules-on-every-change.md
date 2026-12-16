# 10. Settle every time-based rule on each change and on the alarm

Date: 2026-12-16

## Status

Accepted

## Context

Several rules depend on the clock or on who is connected:

- the countdown before a round (ticket 10)
- the 60-second grace period before ownership passes on (ticket 19)
- the 2-minute rule for players away during a round (ticket 21)
- session expiry (ticket 21)

A Durable Object has one alarm (ADR 4). At first, each event handler called the rules it knew about, and the alarm called a different set. That made it easy for a new rule to be missed on one path. A deadline that had already passed but changed nothing could also be scheduled again, and the alarm would then fire in a loop.

## Decision

- `settle(state, now)` in `src/game/session.ts` applies every rule that depends on time or connections. Today it applies the ownership rule and then the 2-minute rule. A new rule of this kind is added to `settle`, and nowhere else.
- The Durable Object's `update()` is the only way to save a change. It runs `endCountdown` and `settle`, stamps the activity time with `touch`, saves the state, sets the alarm, and broadcasts. The alarm runs the same steps.
- `nextDeadline(state, now)` returns the earliest deadline that is still in the future. Any deadline that has passed was already acted on by `settle`. The countdown deadline is the exception: it is always kept, because ending the countdown always changes the state.

## Consequences

- Each rule runs after every event, whichever event comes first. For example, voting closes on the confirmation that leaves only players who are gone, without waiting for the alarm.
- An alarm that fires early, late or twice changes nothing it shouldn't.
- Every session always has an alarm pending, at least for its expiry.
- Event handlers apply only their own intent. They must not call the time-based rules themselves.
