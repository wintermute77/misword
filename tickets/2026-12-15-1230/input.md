## Input 1
We're starting a new project. All the available input is in the local `docs` folder:
- `docs/Design-Document.md`: describes the thing we want to build.
- `docs/misword-wireframes.pdf` and `docs/misword-wireframes.svg`: a set of UI wireframes (the same visuals, just in separate file formats for ease of access) that were created from the design document's specification.
- `docs/misword-ui-state-spec.md`: a UI specification document that accompanies the wireframes.
Attachments: docs/Design-Document.md, docs/misword-wireframes.pdf, docs/misword-wireframes.svg, docs/misword-ui-state-spec.md

## Input 2
I'd like to add a hosting / tech stack note: I'd like to host this on Cloudflare Workers. I believe a websocket integration will be required to deliver several of the core features, and I believe Cloudflare's websocket integration for Workers is a good solution here.
Attachments: none

## Decision reply 1 (Phase 3)
User stories split looks good. Let's use your suggested three Epics for ticket grouping. Start with story one, the hosting and real-time connection.

## Refinement input 1 (ticket 01)
For gap 2.1, only connected players count towards the minimum. Waiting players would be automatically added to the lobby (they're only excluded from an in-progress round) so any new player arriving would be added to the lobby and count towards the minimum.
For 2.2, let's follow the UI spec and prevent the session owner from removing players.

## Refinement input 1 (ticket 02)
Make the WebSocket integration mandatory and leave connection loss out of scope. Session state updates should appear within a second (use your suggestion), and apply your suggested A/C for screen readers.

## Refinement input 1 (ticket 03)
Ok: treat 44px as a guide only; add your scenarios for error message on session creation failure; include the how-to-play view, and ignore the no-session-code-available issue, it's out of scope.

## Refinement input 1 (ticket 04)
Entering a code is mandatory on the enter-a-code screen. A player who joins during a round sees the late-joiner screen, and use your suggested scenario for gap 3.3.

## Refinement input 1 (ticket 05)
 Share link copies the URL when native sharing is not supported. Use your suggested wording for a disabled Start Game button. Tapping the Start Game button starts the countdown.

## Refinement input 1 (ticket 06)
Your proposed purpose amend is good. Choose icon is optional. Handle max length is 20 chars.

## Refinement input 1 (ticket 08)
Use your suggested purpose statement. All item sets become available again once every set has been used. Item set from a round voided before reveal becomes available again. The product owner supplies the curated item-set collection before development starts.

## Refinement input 1 (ticket 09)
No modifier applies after a voided round.

## Refinement input 1 (ticket 10)
Countdown lasts three seconds. Use your suggested purpose wording. Countdown shows the round number and a prompt.

## Refinement input 1 (ticket 11)
Screen reader reads the role and target item only on request. Use the wireframe wording, and add the scenarios accordingly.

## Refinement input 1 (ticket 12)
Confirmed players see how many players have confirmed.  Use the wireframe wording, and add the corresponding scenarios.

## Refinement input 1 (ticket 13)
A voided round hides the round's secrets. Use the wireframe wording, and add the corresponding scenarios.

## Refinement input 1 (ticket 14)
Tied players are listed alphabetically. Use your purpose statement wording. For inter-round headings and links, use the wireframe wording, and add the corresponding scenarios. Waiting status names the session owner. Next round is disabled with fewer than three connected players.

## Refinement input 1 (ticket 15)
Former waiting player sees only the leaderboard. Use your User Story Statement wording. Use the wireframe wording, and add the corresponding scenarios.

We're hitting this "Wireframes cannot be the only source for Acceptance Criteria" blocker frequently. Can we resolve all future instances with "Use the wireframe wording, and add the corresponding scenarios"?

## Refinement input 1 (ticket 16)
Use your User Story Statement wording.

## Refinement input 1 (ticket 17)
Dialog updates when the session state changes. Use your wording for the User Story Statement. Confirm buttons use the menu option names.  Focus moves into the dialog and returns afterwards.

## Refinement input 1 (ticket 18)
Add your scenarios for gap 3.1

## Refinement input 1 (ticket 19)
Use your wording for the User Story Statement. An empty chooser explains why no player can be chosen. The session owner is told the chosen player disconnected. The first player to reconnect becomes the session owner.

## Refinement input 1 (ticket 20)
Round count excludes voided rounds. Use your wording for the User Story Statement. Tied winners are named together. No winner when no round was scored.

## Refinement input 1 (ticket 21)
Use your wording for the User Story Statement. Failed reconnection uses the agreed wording. Add your rejected-credential-explanation-wording scenario.

