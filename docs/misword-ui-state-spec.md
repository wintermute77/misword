# Misword — UI state specification

Version 0.1 · Prototype handover · 15 December 2026

Companion: `misword-wireframes.svg` (continuous board) or `misword-wireframes.pdf` (four sheets). The agreed game design document governs gameplay; this specification defines interface behaviour. Where this document makes an additional prototype decision, it is identified below. Wireframes are illustrative, not pixel-perfect requirements.

## 1. Scope and principles

Mobile-first browser game for physically co-located players. No accounts, dedicated player management screen, discussion phase, readiness gate, electronic turn advancement, runtime AI or competitive mode. All players, including the owner, play normally. The server is authoritative; client UI controls are not security boundaries. A session is the scoring lifetime.

## 2. Screen inventory

| ID | Screen/state | Entry | Primary action |
|---|---|---|---|
| WF-01 | Landing | No active session / return home | Start a session / Join a session |
| WF-02 | Join | Join selected | Submit four-digit code |
| WF-03A | Owner lobby | Create, join as owner, return to lobby | Start game (if eligible) |
| WF-03B | Member lobby | Join, return to lobby | Wait for owner |
| WF-04 | Edit identity sheet | Own player row or late-join edit | Save / cancel |
| WF-05 | Countdown | Owner starts round | None |
| WF-06A | Insider clues | Countdown completes | Provisional suspect selection; owner End clues |
| WF-06B | Guesser clues | Countdown completes | Provisional item selection; owner End clues |
| WF-07A | Insider voting | End clues | Confirm vote |
| WF-07B | Guesser voting | End clues | Confirm guess |
| WF-07C | Confirmed response | Server accepts confirmation | Wait |
| WF-08A | Round reveal / inter-round | Voting closes or round voided | Owner Next round |
| WF-08B | Leaderboard tab | Inter-round tab/link | Owner Next round |
| WF-09 | Late joiner | Join during countdown, clues or voting | Wait / edit identity |
| WF-10 | Session complete | Owner ends session | Return home |
| WF-11 | Overflow menu | Menu button | Contextual actions |
| WF-12 | Confirmation / ownership chooser | Action requiring confirmation | Confirm / cancel |
| WF-13 | Connection recovery | Connection interrupted | Automatic reconnect / retry |

Help is a lightweight dismissible view (not a separate gameplay state). Loading, error and voided variants use existing screens rather than new routes. WF-03B is illustrated under the identity sheet; its normal view matches WF-03A except owner controls. WF-07C applies equally to both roles. WF-12 and WF-13 are illustrated as separate conceptual overlays on one panel, not simultaneous UI.

## 3. State model

Use these conceptual identifiers; implementation names and transport are not mandated.

```ts
type SessionPhase = 'lobby' | 'countdown' | 'clues' | 'voting' | 'interRound' | 'ended';
type Membership = 'active' | 'waiting' | 'departed';
type RoundRole = 'insider' | 'guesser';
type Connection = 'connecting' | 'connected' | 'reconnecting' | 'failed';
type ResponseState = 'none' | 'provisional' | 'confirmed';
type RoundOutcome = 'scored' | 'voided';
```

Session state includes ID, invite code, phase, owner ID, revision, roster, score history and current round reference. Round state includes round ID/number, frozen participant IDs, item set, target, guesser, speaking order, countdown deadline, responses and outcome. The full round state exists on the server only. The client receives a personalised projection with its own role/response and permitted public fields. Owner status is independent of role and membership. Connection state and local overlays are orthogonal to the authoritative session phase.

Identity is a server-issued, unguessable resume credential scoped to the session, stored locally; public player ID alone does not authorise actions. No user account required. Refresh or reopening with a valid credential restores the same participant; an invite without such a credential creates a new participant. Do not merge players by handle.

### Screen resolution precedence

1. No membership: landing or join; expired/invalid session shows recoverable error.
2. Ended session: final leaderboard for authorised members.
3. Waiting membership during an active round: late-join screen, regardless of owner status (owner recovery rule below).
4. Lobby/inter-round: shared lobby or results, with role-dependent controls.
5. Countdown: overlay on prior public screen; no new round secrets.
6. Clues/voting: role-specific projection for current frozen participant. Confirmed response overrides editable response controls during voting.
7. Connection loss: overlay/banner over last permitted view; disable mutations until resynchronised. Do not display a stale round after authoritative state changes.

## 4. Transitions

| Current phase | Event / actor | Preconditions | Next phase / effect |
|---|---|---|---|
| None | Create / visitor | Request succeeds | Lobby; creator owner; generated identity |
| Any non-ended | Join / visitor | Valid invite | Lobby or inter-round: active; countdown/clues/voting: waiting |
| Lobby/inter-round | Start round / owner | At least 3 connected eligible members; no active round | Countdown; freeze participant roster; assign round server-side |
| Countdown | Deadline / server | Current round still valid | Clues; deliver personalised projection |
| Clues | End clues / owner | Current round | Voting; retain provisional choices |
| Clues/voting | Select / participant | Correct role, valid option, not confirmed | Same phase; update own provisional response |
| Voting | Confirm / participant | Valid choice, not confirmed | Same phase; lock response; if all frozen participants confirmed, close voting |
| Voting | All confirmed / server | Current round | Inter-round; score or void atomically |
| Voting | Close early / owner | Confirmed warning | Inter-round; only confirmed responses count |
| Countdown/clues/voting | Void / owner or server | Current round | Inter-round; no scores; clear pending choices |
| Inter-round | Void latest / owner | No subsequent round started | Inter-round; reverse scores/history once |
| Inter-round | Back to lobby / owner | No active round | Lobby; preserve score and history |
| Lobby/inter-round | End session / owner | Confirmed warning | Ended; final leaderboard |
| Any non-ended | Leave / member | Confirmed warning | Remove from future eligibility; handle current-round consequences (§8) |
| Lobby/inter-round | Transfer / owner | Connected eligible recipient | Owner changes; phase unchanged |
| Any | Reconnect / member | Valid resume credential | Restore authoritative projection, not stale local state |

A transition request must carry expected session/round identity (and revision or equivalent concurrency control). Reject stale, duplicate or unauthorised requests; show updated state. Score application and phase advancement must be atomic and idempotent. A repeated start tap must not create multiple rounds. Countdown is driven by a server deadline, not individual client timers. Waiting players become active at the inter-round/lobby boundary and are included at the next roster freeze if connected.

## 5. Visibility and interaction matrix

| Element/action | Lobby | Countdown | Insider clues | Guesser clues | Insider voting | Guesser voting | Inter-round | Ended |
|---|---|---|---|---|---|---|---|---|
| Invite code/copy/share | All | Prior view only | — | — | — | — | Via lobby | — |
| Active roster/score | All | Prior view | Speaking order | Speaking order | Speaking order | Speaking order | Results/leaderboard | Final scores |
| Own role | — | — | Insider | Guesser | Insider | Guesser | Public reveal | — |
| Five items | — | — | Yes | Yes | Yes | Yes | Yes if revealed | — |
| Target marker | — | — | Yes | Never | Yes | Never | Yes if revealed | — |
| Select player | — | — | Yes, not self | No | Yes until confirmed | No | Read-only votes | — |
| Select item | — | — | No | Yes | No | Yes until confirmed | Read-only guess | — |
| Confirm response | — | — | No | No | Own valid vote | Own valid guess | — | — |
| Other responses/roles | — | — | Never | Never | Never | Never | Public if scored/revealed | — |
| Owner start/next | Owner | — | — | — | — | — | Owner | — |
| Owner End clues | — | — | Owner | Owner | — | — | — | — |
| Owner close early | — | — | — | — | Menu | Menu | — | — |
| Owner void | — | Menu | Menu | Menu | Menu | Menu | Latest round only | — |
| Owner end session | Menu | — | — | — | — | — | Menu | — |
| Edit own identity | Yes | No | No | No | No | No | Via lobby | No |

Waiting members see WF-09 only, with identity editing, leave and public session label; no round data or completion counts. Owner does not gain access to otherwise secret fields. An aggregate confirmed count may be displayed, never named confirmation statuses. Hide or disable selection indicators after lock while retaining the chosen value visibly.

## 6. Component behaviour

### Entry, invites, lobby (WF-01–04)

Start creates session immediately, disables repeated submission while pending, and navigates to lobby after success. Failure stays on landing with retry. Join accepts exactly four ASCII digits (preserve leading zeroes); mobile numeric keyboard, paste supported; invalid/expired/ended code gives inline error and allows retry. Direct invitation link skips code entry. If already a member of that session, resume rather than duplicate. No secret token in share URL beyond the unguessable session invitation identifier; never share player resume credential.

Lobby displays code prominently and Copy link/Share link to all members. Copy reports success only after clipboard operation succeeds; provide selectable URL fallback on failure. Share invokes native share when supported, otherwise copies or exposes URL; cancelling native share is not an error. Handles and icons generated at join, unique handle within session, initial score zero. Own row (identity portion plus pencil) opens WF-04; no separate edit link. Other rows are not editable. Save validates trimmed nonempty unique handle and supported icon; failure retains input; cancel discards changes. Handle uniqueness is case-insensitive for prototype. Owner marked explicitly; start disabled with explanatory text below three eligible players. Show disconnected status in lobby, not in voting progress. Lobby roster contains active/waiting members, not departed players.

### Round screen (WF-05–07)

One shared layout: header/phase/overflow, role text, five full-width item rows of equal visual weight, speaking-order heading, numbered player list, sticky footer. Item selection guidance above items for guesser; suspect guidance above player list for insider. Use explicit target marker (not colour alone), visually distinct from provisional selection. Show own speaking position and disable self-voting. No speaking-completion button per player, no electronic current-speaker tracking. Owner advances when everyone has verbally spoken. No dedicated discussion phase.

Provisional choices may be replaced in clues or voting; the same selection is retained on phase transition. Confirm button disabled until valid choice; confirmation sends choice and locks only after server acknowledgement. During pending confirmation prevent duplicate actions; on failure show retry and reconcile server state. Confirmed choice cannot be changed. Owner confirms their personal choice like everyone else; early close is separate in overflow. If owner closes early, provisional/unconfirmed choices are missing, even if visible on the client. If all confirmed, automatic reveal; no extra owner action.

### Results and session completion (WF-08–10)

Reveal shows target, guesser, guessed item (or no selection), correctness, each insider vote (or missing), round score and count of correct/incorrect votes. Leaderboard shows cumulative score, round delta and shared ranks for ties (competition ranking: 1, 1, 3). Departed players remain in history and leaderboard, labelled as departed. Results/leaderboard are views of the same inter-round screen; next-round action available in both to owner only. Non-owner sees waiting status. Returning to lobby preserves scores. Voided result shows reason if available, zero awards and owner Next round; if secrets were already revealed, do not pretend they can be hidden again. If voided before reveal, display no secret content unnecessarily. Ended screen shows final ranks and winner(s); no further join/start actions. Return home does not alter final results.

### Overflow and confirmation (WF-11–12)

No Manage players entry or dedicated administrative interface. Contextual menu:

| Action | Non-owner | Owner | Available phases |
|---|---|---|---|
| How to play | Yes | Yes | All non-ended; no secret content |
| Leave session | Yes | Yes | All non-ended |
| Transfer ownership | No | Yes | Lobby/inter-round; connected active recipients only |
| End session | No | Yes | Lobby/inter-round |
| Back to lobby | No | Yes | Inter-round |
| Close voting early | No | Yes | Voting |
| Void round | No | Yes | Countdown/clues/voting; latest inter-round result |

Transfer opens chooser of connected active members other than owner, then confirmation. If recipient disconnects before acceptance, reject and refresh chooser. Explicit transfer limited to safe boundaries for prototype; automatic transfer can occur mid-round. Leave, end, transfer, close early and void require confirmation; start/next and back to lobby do not. Cancel makes no mutation. If state changes while a dialog is open, dismiss or refresh and validate again before submitting.

Suggested dialog copy:
- Member leave: “Leave this session? You will no longer take part. Your score stays on the leaderboard.”
- Owner leave: “Leave this session? Another player will become the owner if one is available. Your score stays on the leaderboard.”
- End: “End the session for everyone? The final leaderboard will be displayed.”
- Early close: “Close voting early? Unconfirmed responses will not count. Fewer than two valid insider votes voids the round.” (Do not expose role-specific missing counts.)
- Void: “Void this round? No points will be awarded; any points already awarded for this round will be reversed.”
- Transfer: “Make [handle] the session owner? You will remain a player.”

## 7. Gameplay contract relevant to the UI

Five curated items; one random target; independently random speaking order; no item-set repeats until bank exhausted. Selection weight = `0.5 ** guesserCount * modifier`, where modifier is 1.25 for incorrect insider vote in immediately preceding completed non-void round, otherwise 1. All eligible players retain nonzero probability; no deterministic rotation or hard exclusion. No weighting data exposed. Counts and scores persist for session membership. No runtime AI.

Insider with valid confirmed vote gets +1 for correct suspect and +1 if guesser fails to identify target; missing insider gets zero. Guesser gets +2 for correct target, +1 per incorrect valid insider vote, −1 per correct valid insider vote. Missing votes ignored; missing guess treated incorrect unless round voided for guesser departure/disconnection. Negative round and cumulative scores allowed. Fewer than two valid insider votes voids round. Voided rounds do not count toward score or selection history; revealed item sets remain used. Latest-round rollback restores selection history including prior valid voting modifiers. Use scores from server, never recompute authoritative totals in client.

Clues are single spoken words, in displayed order, without repeating clues, using displayed items or obvious constituents/derivatives, gestures, spelling hints or collusion. Owner resolves disputes and can void; no automated clue validation. Exact semantics remain governed by game design document.

## 8. Membership, ownership and recovery

Explicit leave differs from browser close/refresh. Leave removes future eligibility and preserves historical scores. During countdown a departing frozen participant voids the pending round (prototype decision: avoid a silently altered speaking order). During clues/voting an insider departure with unconfirmed response is missing; an already confirmed valid response remains valid. Guesser departure before round resolution voids the round. Automatic completion still requires all frozen participants to confirm, or owner closes early. No automatic end based on partial responses. An owner leaving triggers transfer to another connected active player; choose earliest-joined eligible connected member as deterministic fallback. If none active but a waiting member is connected, void active round before promoting that member and transferring ownership. If nobody is connected, keep session recoverable until expiry unless all members explicitly departed; last explicit departure closes session. No administrative screen; disconnected members excluded from next roster freeze until reconnected.

Temporary connection loss retains membership, role, score and confirmed/provisional server-acknowledged response. WF-13 indicates reconnecting, disables mutations and automatically retries; if exhausted, show Retry and return-home option. On recovery, fetch full personalised current snapshot, resolve current phase, discard stale overlays/requests. If credential invalid/expired, return to entry with clear explanation. Owner disconnection allows grace period then automatic transfer as above; original owner reconnects as ordinary member if transfer already occurred. Guesser permanent disconnect (defined by timeout or explicit departure) voids unresolved round. Insider permanent disconnect is missing unless already confirmed. Timeout durations are implementation settings, not UI commitments.

## 9. Responsive and accessibility requirements

- Mobile portrait first; desktop remains usable. Use dynamic viewport units and safe-area insets; single page-level vertical scrolling region with sticky action area. Do not implement nested scrolling, pagination or tiny touch targets to force all players above fold.
- Aim for approximately 44 CSS px touch height for interactive rows/buttons; maintain readable text and adequate spacing. Wireframes use schematic proportions, not measured CSS sizes. Five full-width item rows, equal treatment except target/selection state. Wrap longer labels; do not truncate critical target text. Allow larger font settings and short viewports to scroll. Footer must never cover last row (reserve bottom space).
- Native semantic controls, visible focus, keyboard operability, accessible names for icons and role-appropriate option groups. Announce phase transitions and errors without reading private role/target aloud by default. Do not rely on colour alone; text/border/marker convey state. No role-specific sound or haptic tell. Modal focus management; restore focus on dismiss.
- Keep item and player lists in same order across clients; avoid layout shifts when a response is selected. Long names wrap or use a safe accessible display policy. No physical positioning assumptions or enforced device orientation.

## 10. Acceptance criteria (agent implementation checklist)

| ID | Scenario | Expected result |
|---|---|---|
| AC-01 | Start tapped twice while pending | One session; owner lobby with invite controls and editable generated identity |
| AC-02 | Join via 0042 or share URL | Leading zeros preserved; same valid session; no extra code for URL |
| AC-03 | Invalid code / duplicate handle / network failure | Recoverable inline error; input retained; no phantom membership |
| AC-04 | Two eligible players | Start disabled; third connected player enables owner start |
| AC-05 | Start round; inspect payload before deadline | No secret round data before zero; same frozen order after deadline |
| AC-06 | Compare insider and guesser projections | Insider sees target but not guesser; guesser sees items but no target ID/marker; owner no extra secrets |
| AC-07 | Tap provisional choice in clues; advance to voting | Choice retained; guesser guidance above items, insider guidance above players; no self-vote |
| AC-08 | Confirm with invalid/no choice; retry successful confirmation | Invalid rejected; success locks once; duplicate request has no extra effect |
| AC-09 | Owner votes/guesses | Same personal confirm action; early-close separate in menu |
| AC-10 | All confirmed simultaneously | One reveal, exactly one score application |
| AC-11 | Early close with one valid insider vote | Void; no score/history increments |
| AC-12 | 3 wrong and 2 correct insider votes; wrong target | Guesser +1; correct insiders +2 each; incorrect insiders +1 each |
| AC-13 | All five insiders correct; target wrong | Guesser −5; negative total displayed correctly |
| AC-14 | Missing insider and missing guess on early close | Missing insider zero; valid votes count; missing guess incorrect unless void condition applies |
| AC-15 | Late join mid-countdown or active round | Waiting screen; no secrets; eligible next round |
| AC-16 | Refresh during voting after confirming | Same identity/role, selection locked; no duplicate membership |
| AC-17 | Explicit owner transfer / owner leave | Recipient owner, former owner's controls removed; scores retained |
| AC-18 | Guesser departs; insider disconnects | Guesser departure voids; insider missing or previously confirmed vote retained |
| AC-19 | Void latest result twice | Score/history reversed only once; used revealed set not immediately reused |
| AC-20 | End session with tied and departed players | Final shared ranks; departed scores retained; next round unavailable |
| AC-21 | Small viewport, long item labels, larger text | Single scroll region, readable full item labels, sticky footer accessible; no obscured rows |
| AC-22 | Stale owner action or request from non-owner | Server rejects; client resyncs; no state mutation |
| AC-23 | Share unsupported / clipboard denied | Graceful fallback; no false success message |
| AC-24 | Disconnect while modal open / phase changes | Resync closes stale dialog; no stale action applied |

## 11. Deliberate prototype decisions and open parameters

The user approved direct lobby invitations, inline identity editing, one item per row, explicit ownership transfer, departed score retention, single page scroll with sticky footer and removing Manage players. To remove ambiguity for implementation, this spec additionally chooses: transfer only at lobby/inter-round (automatic transfer any phase); deterministic fallback owner by join order; void on departure during countdown; retain already confirmed responses on insider departure; latest-only post-reveal void; case-insensitive handle uniqueness; competition ranking; waiting membership promoted at safe boundary. These are proposed defaults, not separately user-approved game rules. No removal UI for inactive players; offline players simply do not join future rounds until connected. Rejoin after explicit leave with a new identity is possible in the prototype; no anti-abuse guarantee. Four-digit code rate limiting is deferred as agreed; do not treat short codes as authentication. Before public deployment revisit join abuse and session security.

Open: maximum group size, exact viewport breakpoints, timeout/expiry settings, item-bank size and generation prompt, actual icon set and generated handle vocabulary, framework/transport/persistence, final visual design. No fixed round timer or automatic winning threshold. Validate scoring volatility and guesser weighting during playtesting. No live implementation or usability testing has been performed; wireframes are static examples.
