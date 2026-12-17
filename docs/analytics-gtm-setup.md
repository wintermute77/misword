# Analytics: GTM and GA4 setup

The app pushes events to `dataLayer`. A GTM container turns them into GA4 events. ADR 12 records why it works this way. The IDs in use are the GTM container in the `VITE_GTM_ID` build variable and the GA4 measurement ID `G-Q6DBQ24R0B`.

## Settings that must stay

These keep session IDs out of Google Analytics. The app changes the URL to `/s/<sessionId>` without reloading the page, so GA must use only the rewritten path that the app sends.

1. **In GA4:** go to Admin, then Data streams, then Misword, then the cog next to Enhanced measurement. Under Page views, click Show advanced settings. Untick "Page changes based on browser history events". (You can't turn off the Page views toggle itself. Setting 2 controls that.)
2. **In GTM, on the Google Tag:** under Configuration settings, set `send_page_view` to `false`.
3. **In GTM, on the Google Tag and on the page view tag:** set `page_location` to `{{DLV - page_location}}`. A tag without this parameter reads the real URL.
4. **In GTM:** add no trigger of type History Change.

## GTM container

**Variables** (User-Defined, type Data Layer Variable, named `DLV - <name>`):
- `page_location`
- One for each game event parameter you want in GA: `method`, `joined_as`, `reason`, `round_number`, `player_count`, `correct_votes`, `incorrect_votes`, `target_found`, `rounds_scored`, `trigger`, `source`, `outcome`, `after`

**Tags:**
- **Google Tag:** the tag ID is `G-Q6DBQ24R0B`, with the Initialization - All Pages trigger and the configuration settings above.
- **Page views:** type GA4 Event, measurement ID `G-Q6DBQ24R0B`, event name `page_view`. It has one event parameter: `page_location` = `{{DLV - page_location}}`. Its trigger is the Custom Event `virtual_page_view`.
- **Game events:** type GA4 Event, measurement ID `G-Q6DBQ24R0B`, event name `{{Event}}`. Each parameter is added as an event parameter whose value is its DLV. Its trigger is a Custom Event that uses the regex `^(session_start|session_join|join_failed|round_start|round_complete|round_void|session_end|ownership_transfer|how_to_play_open|invite_share|reconnect)$`.

Changes go live only when you click **Submit** to publish the container.

## GA4 reports

A parameter appears in GA4 reports only from the time you register it. To register one, go to Admin, then Property settings, then Data display, then Custom definitions. Standard reports don't show custom dimensions, so view them in Explore, using Free form.

**Custom dimensions** (scope: Event). Register the counts here too, so you can group by them. GA4 can only add up metrics, which makes a count like `player_count` misleading as a metric.

| Dimension name | Event parameter | Description |
|---|---|---|
| Join method | `method` | Code or link (joins); copy or share (invites) |
| Joined as | `joined_as` | Active or waiting player |
| Reason | `reason` | Why a join failed or a round was voided |
| Transfer trigger | `trigger` | Manual or automatic ownership transfer |
| Help source | `source` | How to play opened from landing or menu |
| Share outcome | `outcome` | Copied, shared, cancelled or copy failed |
| Reconnect after | `after` | Brief drop or full connection failure |
| Target found | `target_found` | Whether the guesser found the target |
| Round number | `round_number` | Round within the session |
| Player count | `player_count` | Players in the round or session |
| Rounds scored | `rounds_scored` | Scored rounds when the session ended |

**Custom metrics** (unit: Standard)

| Metric name | Event parameter | Description |
|---|---|---|
| Correct votes | `correct_votes` | Insiders who spotted the guesser |
| Incorrect votes | `incorrect_votes` | Insiders who voted for someone else |

`method` is used by two events: `session_join` and `join_failed` send code or link, while `invite_share` sends copy or share. Filter on the event name to separate them.

## Turning it on and testing

- `VITE_GTM_ID` is a **build** variable, set in Workers Builds under Settings → Build → Variables and secrets, for **Production** only. Vite writes it into the client bundle at build time, so a runtime variable or `vars` in `wrangler.jsonc` has no effect. A change takes effect at the next build.
- To test on a preview, add the variable to Previews Base, push a commit, accept the banner, and use GTM Preview mode, which also feeds GA4 DebugView. Remove the variable afterwards.
