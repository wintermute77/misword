# Step 18: user feedback tickets 01–09

## Context

The nine tickets in `tickets/2026-12-16-1501/` are small changes from user testing. Eight of them change only the client. Ticket 06 changes a game rule, and ticket 05 adds one menu action to the shared protocol.

## Decisions for you to review

1. **Four PRs, grouped by screen.** One PR per ticket would mean nine reviews of a few lines each. Each PR still maps every scenario to its test.

   | PR | Branch | Tickets |
   |---|---|---|
   | A | `feedback/landing` | 01 logo, 02 "game" labels |
   | B | `feedback/round-screen` | 03 instructions, 04 player order, 05 join code, 07 green target |
   | C | `feedback/results` | 08 highlighting, 09 summary wording |
   | D | `feedback/handles` | 06 unique generated words |

2. **The ticket 07 green fails its own contrast check.** The "Target" badge is 11 px bold text. In sage (#587260) on the sage tint (#E7EDE9), it reaches 4.43:1, below the 4.5:1 that WCAG AA needs for small text (Scenario 2). The item name itself stays in ink, so it isn't affected.
   - My recommendation: keep #587260 for the left marker and the tint for the wash, as the ticket says. Use a darker sage, #4F6756 (5.19:1), for the badge text only. It looks the same at a glance.
   - The same problem already affects the "Confirmed" badge from ticket 12. I'll switch that badge to the darker sage too, because it's a one-line change in the same rule.

3. **The insider sees green in voting as well.** The clue screen and the voting screen are the same component. The target stays green in both phases, so the colour doesn't change halfway through a round.

4. **The join code stays on the waiting screen and in the lobby.** Ticket 05 covers the screens of a round, from the countdown to the results and leaderboard. A waiting player isn't in the round, and the code is the main content of the lobby's invite panel.

5. **"Show join code" opens a small dialog.** It shows the code in the large code style, with a Close button. On opening, focus moves to the code, which has the label "1 2 3 4" so that screen readers read each digit (Scenario 6). On closing, focus returns to the menu button through the menu's existing focus handling (Scenario 7).
   - The menu shows the item to the session owner only, in the countdown, clues, voting and between rounds. The server never receives it, like How to play.

6. **"In use" for ticket 06.** A word is in use if any player in the session has it, departed players included:
   - an adjective or animal name appearing as a word in their handle, ignoring case;
   - the animal of their icon, so a renamed player keeps theirs (Scenario 4).

   The generator picks a random unused adjective and a random unused animal. When one list has no unused words left, that list alone falls back to all its words (Scenario 5). The existing check that no two handles are the same still runs last. Chosen handles aren't affected (Scenario 6).

7. **The logo fallback is explicit.** If the image fails to load, the page swaps it for the current "Misword" masthead text (Scenario 3). Browsers differ in how they show `alt` text for a broken image, so relying on `alt` alone wouldn't meet the scenario reliably. The image keeps `alt="Misword"` inside the `<h1>`, so screen readers announce the name (Scenario 2).

## Changes

- **PR A**
  - `design/misword-logo.png` copied to `src/client/assets/`, and imported through Vite. If the file is large, I'll compress it, since it's 1510 × 662 for a phone screen.
  - `LandingPage.tsx`: the logo, full container width with no margin, in place of the masthead and strapline, with the fallback. "Start a game" and "Join a game".
  - `JoinPage.tsx`: the title "Join a game".
- **PR B**
  - `RoundScreen.tsx`:
    - The new role subtitles. The items section loses its heading and guidance line for both roles, so role parity holds. The guesser's radio group gets `aria-label="Items"` in place of the removed heading.
    - "Player order" for the list title, in both phases.
    - The code is removed from the status bar.
  - `RevealScreen.tsx`: the code is removed from the status bar.
  - `HowToPlay.tsx`: "In the player order shown, …".
  - `protocol.ts` and `game/actions.ts`: `showJoinCode`, owner only, in the round phases and between rounds.
  - `SessionMenu.tsx` and a new `JoinCodeDialog.tsx`: the menu item label and the dialog.
  - `styles.css`: `.is-target` in sage, with the darker badge text from decision 2.
- **PR C**
  - `RevealScreen.tsx`:
    - The guesser's wrong item gets `is-wrong-guess`, in oxblood, with a "Guess" badge.
    - The summary lines: "They correctly guessed X", "They incorrectly guessed X" or "They did not make a guess". The votes line counts correct votes, with "vote was" when there was one vote.
  - `styles.css`: the `.is-wrong-guess` rule. The target is already green from PR B, so this PR is based on PR B.
- **PR D**
  - `game/identity.ts`: `generateIdentity` takes the players' handles and icons, and works out the words in use.
  - `worker/session.ts`: passes the players' handles and icons.

## Verification

- `game`, written first (PR D): every scenario of ticket 06, including a departed player's words, a renamed player's icon, one exhausted list, and both lists exhausted.
- `game` (PR B): `showJoinCode` is available to the session owner in each round phase, and not to other players or in the lobby.
- `client`:
  - PR A: the logo and its alt text, the fallback after an image error, and the new button and title labels.
  - PR B: the subtitle for each role; no items heading; the "Player order" title in both phases; no code in either status bar; the dialog's focus, its digit label and the focus return.
  - PR C: the wrong, correct and missing guess cases for colours, badges and wording; the vote line for one vote and for several.
  - A contrast test for the new badge and marker colours, alongside the existing colour checks, if there are any. Otherwise I'll record the ratios in the PR.
- `npm run check`, then the dev server with three players, and the preview URL for PRs A, B and C.
- Close out: update `tickets/2026-12-16-1501/session.md` after each PR. No ADR, because none of this is architectural.
