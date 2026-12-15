# Misword — Typography & Component Specifications

## 1. Visual Direction & Core Constraints

* **Aesthetic ("Late Night Broadsheet"):** Tactile evening newspaper crossword / literary broadsheet played around a table. Warm newsprint surfaces, deep espresso ink, and muted editorial accents (oxblood, verdigris sage, brass ochre).
* **Anti-Screen-Glance / Role Parity:** Insiders and the Guesser sit together physically. During the **Clues** and **Voting** phases, both roles **must** render identical DOM geometry, card heights, and visual density so glancing at another player's phone does not reveal their role.

---

## 2. Typography Scale & Usage Rules

Load Google Fonts `Fraunces` (`600`, `700`), `Plus Jakarta Sans` (`500`, `600`, `700`), and `JetBrains Mono` (`600`). Apply `font-variant-numeric: tabular-nums` on all timers, scores, speaking orders, and session codes to prevent layout jitter.

| Token | Font Family | Size / Line-Height | Weight & Tracking | Usage |
| :--- | :--- | :--- | :--- | :--- |
| `type-masthead` | `--font-display` | `32px` / `1.05` | `700`, `-0.02em` | Landing title (`MISWORD`), final leaderboard header |
| `type-countdown` | `--font-display` | `72px` / `1.0` | `700`, tabular | Full-screen `3… 2… 1` pre-round countdown |
| `type-heading` | `--font-display` | `22px` / `1.2` | `600`, `-0.01em` | Screen/section headers (`Clues`, `Voting`, `The Target Was…`) |
| `type-item` | `--font-display` | `20px` / `1.25` | `600`, `0` | The 5 round word/concept cards |
| `type-body` | `--font-sans` | `15px` / `1.4` | `500`, `0` | Player handles, instructions, rule notes |
| `type-button` | `--font-sans` | `15px` / `1.0` | `600`, `+0.02em` | Primary and secondary button labels |
| `type-kicker` | `--font-sans` | `11px` / `1.2` | `700`, uppercase, `+0.08em` | Phase pills (`CLUES`, `VOTING`, `REVEAL`), `TARGET` tag, section labels |
| `type-code` | `--font-mono` | `24px` / `1.1` | `600`, `+0.16em` | 4-digit session code display & PIN input cells |
| `type-score` | `--font-mono` | `14px` / `1.2` | `600`, tabular | Score deltas (`+2`, `-1`), cumulative totals, speaking order (`01`) |

---

## 3. Component & State Specifications

### A. Global Layout & Broadsheet Rules
* **Viewport:** Mobile-first single-column layout (`max-width: 480px` centered on desktop viewports), `--color-paper-canvas` background, `16px` horizontal screen padding.
* **Section Dividers:** Separate major screen zones (Top Status Bar, 5-Item Word Deck, Player/Voting List, Sticky Action Footer) using `1px solid --color-border-hairline` horizontal rules rather than heavy drop-shadow boxes.
* **Touch Targets:** Minimum `48px` height on all interactive rows, player chips, and buttons.

### B. Top Status Bar
* **Layout:** Single horizontal bar with bottom `1px solid --color-border-hairline`.
* **Contents:**
  * **Left:** Phase pill (`type-kicker` in `--color-paper-sunken`, `border-radius: var(--radius-pill)`).
  * **Right:** Session code (`#4829` in `--font-mono`, `--color-ink-secondary`).
* **Privacy Rule:** Never display explicit role text (`YOU ARE THE GUESSER` / `INSIDER`) in the top bar where bystanders can easily read it; communicate role implicitly via whether one of the 5 items carries the `TARGET` treatment.

### C. Five-Item Word Cards & Selection Lists
Both the **5-Item Word List** (where the Guesser selects the suspected target) and the **Other Players List** (where Insiders select the suspected guesser) must follow these exact state tokens:

1. **Resting / Unselected**
   * **Background:** `--color-paper-card`
   * **Border:** `1px solid --color-border-hairline`, `border-radius: var(--radius-md)`
   * **Text:** `--color-ink-primary`
2. **Secret Target Item** *(Insiders only during Clues & Voting; All players during Reveal)*
   * **Background:** `--color-accent-oxblood-tint`
   * **Border:** `1px solid --color-border-hairline` with a `3px solid --color-accent-oxblood` left accent border
   * **Badge:** Right-aligned `TARGET` pill (`type-kicker`, `--color-accent-oxblood` text)
   * *Note:* Keep tint subtle so it does not visually beacon across a table.
3. **Provisional Selection** *(Clues Phase — tap to toggle/change freely)*
   * **Background:** `--color-accent-brass-tint`
   * **Border:** `1.5px dashed --color-accent-brass`
   * **Indicator:** `8px` filled circle in `--color-accent-brass` on the trailing edge
4. **Confirmed Selection** *(Voting Phase — locked upon pressing Confirm)*
   * **Background:** `--color-accent-sage`
   * **Border:** `1px solid --color-accent-sage`
   * **Text & Indicator:** `--color-ink-inverse` text with a trailing checkmark icon
   * **Sibling Rows:** Transition to `--color-paper-sunken` background and `--color-ink-secondary` text (`pointer-events: none`).

### D. Buttons & Inputs
* **Primary Button (`.btn-primary`):**
  * **Fill:** `--color-ink-primary` (or `--color-accent-sage` specifically for final vote/selection confirmation)
  * **Text:** `--color-ink-inverse`, `type-button`, height `50px`, `border-radius: var(--radius-md)`
  * **Elevation:** `box-shadow: var(--shadow-press)`; on `:active`, `transform: translateY(2px)` and `box-shadow: none`.
* **Secondary / Ghost Button (`.btn-secondary`):**
  * **Fill:** `--color-paper-card`, `1px solid --color-border-strong`, `--color-ink-primary` text.
* **Destructive / Owner Override Button (`.btn-danger`):**
  * Outlined in `--color-accent-crimson` with `--color-accent-crimson` text (used for `Void Round` / `End Session`).
* **4-Digit Session Code Input:**
  * Four individual `52px × 60px` cells (`--color-paper-card`, `radius-sm`, `1px solid --color-border-hairline` with a `2px solid --color-ink-primary` bottom border, `type-code` centered).

### E. Score Deltas & Badges (Reveal & Leaderboard)
* **Positive Score (`+1`, `+2`):** `--color-accent-sage-tint` pill with `--color-accent-sage` `type-score` text.
* **Zero Score (`0`):** `--color-paper-sunken` pill with `--color-ink-secondary` `type-score` text.
* **Negative Score (`-1` or lower):** `--color-accent-oxblood-tint` pill with `--color-accent-crimson` `type-score` text.
* **Session Owner Indicator:** Compact `OWNER` tag in `--color-accent-brass-tint` with `--color-accent-brass` `type-kicker` text.