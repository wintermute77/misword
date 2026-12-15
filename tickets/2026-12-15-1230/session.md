# Session 2026-12-15-1230

Phase: 5 Refinement

## Tickets
| # | Folder | Type | Epic | Approved scope | Status | Jira |
|---|---|---|---|---|---|---|
| 01 | 01-session-joining-and-lobby | Epic |  | Joining and lobby (working name): groups tickets 02–06 | in refinement | |
| 02 | 02-host-the-application-on-cloudflare-workers-with-live-updates | User Story | 01 | Hosting and real-time connection: deploy the application on Cloudflare Workers; WebSocket connection that the live features depend on | in refinement | |
| 03 | 03-create-a-session-from-the-landing-screen | User Story | 01 | Start a session: landing screen (WF-01); creating a session makes that player the session owner; session code, shareable URL and generated identity; repeated taps must not create duplicate sessions | in refinement | |
| 04 | 04-join-a-session-by-session-code-or-session-url | User Story | 01 | Join a session: by four-digit code (WF-02) or invitation link; inline errors for invalid, expired or ended codes; resume instead of joining twice | in refinement | |
| 05 | 05-show-the-session-lobby-with-players-invite-links-and-round-start | User Story | 01 | Session lobby: live player list, Copy link and Share link, session owner marker (WF-03A, WF-03B); start enabled only with at least three eligible players | in refinement | |
| 06 | 06-edit-player-handle-and-icon-from-the-identity-sheet | User Story | 01 | Edit player identity: identity sheet for handle and icon; case-insensitive handle uniqueness (WF-04) | in refinement | |
| 07 | 07-round-gameplay | Epic |  | Round gameplay (working name): groups tickets 08–15 | created | |
| 08 | 08-set-up-each-round-with-an-item-set-target-item-and-speaking-order | User Story | 07 | Item sets and round set-up: curated item-set collection, no repeats until all used; random target; random speaking order | in refinement | |
| 09 | 09-select-the-guesser-for-each-round-using-weighted-random-selection | User Story | 07 | Weighted guesser selection: weighting formula, voting modifier, selection history | in refinement | |
| 10 | 10-start-a-round-with-a-countdown-for-all-participating-players | User Story | 07 | Start a round and countdown: session owner starts round, participating players frozen; server-deadline countdown; no round secrets before it ends (WF-05) | in refinement | |
| 11 | 11-show-the-clue-phase-with-role-specific-screens-and-provisional-choices | User Story | 07 | Clue phase: insider and guesser views, target marker, provisional selections, session owner End clues (WF-06A, WF-06B) | in refinement | |
| 12 | 12-confirm-votes-and-guesses-and-close-voting-when-all-have-confirmed | User Story | 07 | Voting and confirmation: confirm and lock vote or guess; voting closes automatically when all confirmed (WF-07A, WF-07B, WF-07C) | in refinement | |
| 13 | 13-score-each-round-and-reveal-the-target-guesser-and-votes | User Story | 07 | Scoring and round reveal: scoring rules, automatic void with fewer than two valid insider votes, reveal screen (WF-08A) | in refinement | |
| 14 | 14-show-the-leaderboard-and-inter-round-controls-between-rounds | User Story | 07 | Leaderboard and inter-round controls: round change and running total, shared ranks; session owner next round or back to lobby (WF-08B) | in refinement | |
| 15 | 15-let-players-who-join-during-a-round-wait-for-the-next-round | User Story | 07 | Waiting players: late-join screen, no secrets, take part from next round (WF-09) | in refinement | |
| 16 | 16-session-control-and-recovery | Epic |  | Session control and recovery (working name): groups tickets 17–21 | in refinement | |
| 17 | 17-show-a-phase-aware-overflow-menu-and-confirm-irreversible-actions | User Story | 16 | Overflow menu and confirmation dialogs: phase- and ownership-dependent menu, confirmation pattern, How to play view (WF-11, WF-12) | in refinement | |
| 18 | 18-close-voting-early-and-void-rounds-in-progress-or-just-revealed | User Story | 16 | Close voting early and void a round: post-reveal void reverses scores and selection history exactly once | in refinement | |
| 19 | 19-leave-a-session-and-transfer-session-ownership | User Story | 16 | Leave session and ownership transfer: leaving, explicit transfer, automatic transfer when owner leaves or disconnects | in refinement | |
| 20 | 20-end-the-session-and-show-the-final-leaderboard | User Story | 16 | End session: final leaderboard with shared ranks and players who have left (WF-10) | in refinement | |
| 21 | 21-recover-lost-connections-and-expire-abandoned-sessions | User Story | 16 | Connection recovery and session expiry: restore from stored credential, reconnect banner (WF-13), retry, expiry of abandoned sessions | in refinement | |

## Product Owner decisions
- 2026-12-15 12:38 Intake closed by the Product Owner ("That's all the input.")
- 2026-12-15 Confirmed split into 18 User Stories (Phase 3 proposal)
- 2026-12-15 Accepted three Epics: Joining and lobby (01), Round gameplay (07), Session control and recovery (16)
- 2026-12-15 Chose first ticket: Hosting and real-time connection (02)
- 2026-12-15 Triggered ticket 02 (Hosting and real-time connection)
- 2026-12-15 Triggered ticket 03 (Start a session)
- 2026-12-15 Triggered ticket 04 (Join a session)
- 2026-12-15 Triggered ticket 05 (Session lobby)
- 2026-12-15 Triggered ticket 06 (Edit player identity)
- 2026-12-15 Triggered ticket 07 (Round gameplay Epic)
- 2026-12-15 Triggered ticket 08 (Item sets and round set-up)
- 2026-12-15 Triggered ticket 09 (Weighted guesser selection)
- 2026-12-15 Triggered ticket 10 (Start a round and countdown)
- 2026-12-15 Triggered ticket 11 (Clue phase)
- 2026-12-15 Triggered ticket 12 (Voting and confirmation)
- 2026-12-15 Triggered ticket 13 (Scoring and round reveal)
- 2026-12-15 Triggered ticket 14 (Leaderboard and inter-round controls)
- 2026-12-15 Triggered ticket 15 (Waiting players)
- 2026-12-15 Standing decision (PO): for all future tickets, wording that appears only in the wireframes is accepted as the agreed wording and written into Acceptance Criteria directly; no "wording not defined" gap is raised for it.
- 2026-12-15 Triggered ticket 16 (Session control and recovery Epic)
- 2026-12-15 Triggered ticket 17 (Overflow menu and confirmation dialogs)
- 2026-12-15 Triggered ticket 18 (Close voting early and void a round)
- 2026-12-15 Triggered ticket 19 (Leave session and ownership transfer)
- 2026-12-15 Triggered ticket 20 (End session)
- 2026-12-15 Triggered ticket 21 (Connection recovery and session expiry)
