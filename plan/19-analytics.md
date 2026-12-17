# 19. Google Analytics via GTM

## Decisions
- **Consent.** GA4 sets cookies, so UK PECR needs opt-in consent first. GTM loads only after the player accepts our own banner. The banner is shown once per device, on the landing and join pages only. The choice is stored in `localStorage`. If the player declines, nothing loads and nothing is sent. There is no third-party CMP and no Consent Mode.
- **Session IDs.** The share URL `/s/<sessionId>` is the only thing guarding a session. Every page view sends a rewritten `page_location` (e.g. `/s/:session`) and never the real path. GTM's automatic history page views are turned off in the container.
- **Where events fire.** Events fire when a server snapshot confirms a change, not on button taps. That way rejected or retried intents are never counted.
- **Who sends round events.** Only the session owner's client sends round and session events, so each game counts once. Join is sent by each joining player.

## Loading
- Inject the GTM snippet at runtime, and only after consent, on the production hostname. Previews, `npm run dev` and tests never load it.
- Add a way to change the choice later: a "Privacy" link on the landing page reopens the banner. Revoking consent stops events and clears the `_ga` cookies.
- Read the container ID from a Vite env var (`VITE_GTM_ID`), so it isn't hard-coded.
- Add `src/client/analytics.ts` with one `track(event, params)` that pushes to `dataLayer`. It does nothing when GTM isn't loaded or consent was refused.
- Map the event names to GA4 tags in the GTM container. You do this in the GTM UI; I'll list the triggers.

## Events (no handles, player IDs, roles, items or votes)
- `session_start`: the owner created a session.
- `session_join`: joined by `code` or `link`, and joined as `active` or `waiting`.
- `join_failed`: the reason (unknown code, full, expired), to show friction.
- `round_start`: the round number and player count.
- `round_complete`: an aggregate outcome only (guesser caught yes/no, target found yes/no), sent after reveal.
- `round_void`: the reason (owner, votes, departure, disconnection).
- `session_end`: the rounds scored and the final player count. (No duration: the client does not know when the session started.)

## Also captured (all four agreed)
- `how_to_play_open`, with where it was opened from (landing or menu), to see whether the rules are needed.
- `invite_share`: whether players use link sharing or read out the code.
- `reconnect`: socket drops and resyncs. This is useful real-device reliability data.
- `ownership_transfer`, manual or after the grace period.

## Not tracked
- Votes, guesses and clues, as you said. Anything role-specific is left out too, so analytics can't become a side channel.

## Build and verify
- Branch `ticket/19-analytics`. Unit tests cover `track` (no-op without GTM or consent), the path rewriting, and the banner (GTM is injected on accept, never on decline or before a choice).
- Client tests assert the event sequence for one full round, and assert that no payload contains a session ID, handle or item.
- Check events in GTM Preview mode and GA4 DebugView with three players on the preview, with `VITE_GTM_ID` added to the preview build for the test (see `docs/analytics-gtm-setup.md`). No debug flag in code.
- Write ADR 12 (third-party analytics through GTM, consent and redaction). Cost stays £0.
