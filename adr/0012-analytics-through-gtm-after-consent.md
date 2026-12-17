# 12. Send analytics to Google Analytics through GTM, only after consent

Date: 2026-12-17

## Status

Accepted

## Context

We want to see how Misword is played on real devices: how sessions start and are joined, how many rounds are played, and where players drop out. The game's privacy rules (Design Document, "Game State and Privacy") must still hold, and the share URL carries the session ID, which is the only thing that guards a session (ADR 9).

GA4 sets cookies, so UK PECR requires opt-in consent before it loads. The hosting target is £0 (ADR 2).

## Decision

- **Google Analytics 4 through Google Tag Manager**, loaded from the client. Both are free.
- **GTM loads only after the player accepts our own consent banner.** The choice is stored per device in `localStorage`. We use no third-party consent platform and no Consent Mode. Declining loads nothing. Withdrawing consent later deletes the `_ga` cookies and reloads the page.
- **Only builds that set `VITE_GTM_ID` can load GTM.** It is set in the Workers Builds production settings only, so previews and local development send nothing.
- **Game events come from server snapshots**, never from button taps, so rejected or retried intents aren't counted. Round and session events are sent by the session owner's client only, so each game counts once.
- **No event carries** a session ID, session code, player ID, handle, role, item, clue, vote or guess. Page views use a rewritten path (`/s/:session`), and the GTM container must not send its own page views (see `docs/analytics-gtm-setup.md`).

## Consequences

- Players who decline, block trackers, or join only by a shared link without visiting the landing or join screen are not counted. The numbers are a sample, not a census.
- A client that was disconnected when a change happened reports nothing for it, so round counts can run slightly low.
- The GTM container is configured outside this repository. A change there can break the redaction of page paths, so the setup notes list the settings that must stay.
- Server-side tracking (the GA4 Measurement Protocol from the Worker) would count every game, but it needs a secret and a consent signal from the client. It can be added later in a new ADR.
