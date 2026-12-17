# Analytics: GTM container setup

The app pushes events to `dataLayer`. The GTM container turns them into GA4 events. ADR 12 records why it works this way.

## Settings that must stay

These keep session IDs out of Google Analytics.

1. **Google tag (GA4 configuration):** set `send_page_view` to `false`.
2. **Google tag:** set the `page_location` parameter to a Data Layer Variable named `page_location`. If you leave it unset, GA reads the real URL, which contains the session ID.
3. **Built-in triggers:** don't add the "History Change" trigger or enhanced-measurement page views. In GA4, go to Admin, then Data streams, then Enhanced measurement, and turn off "Page changes based on browser history events".

## Tags to add

- **Page views:** a GA4 Event tag named `page_view`, fired by the Custom Event trigger `virtual_page_view`. Its parameters `page_location`, `page_path` and `page_title` come from Data Layer Variables of the same names.
- **Game events:** one GA4 Event tag with the event name `{{Event}}`, fired by a Custom Event trigger that uses the regex `^(session_start|session_join|join_failed|round_start|round_complete|round_void|session_end|ownership_transfer|how_to_play_open|invite_share|reconnect)$`. Add these parameters as Data Layer Variables: `method`, `joined_as`, `reason`, `round_number`, `player_count`, `correct_votes`, `incorrect_votes`, `target_found`, `rounds_scored`, `trigger`, `source`, `outcome`, `after`.
- In GA4, register the parameters you want to report on as custom dimensions or metrics.

## Turning it on

- In Workers Builds, add the build variable `VITE_GTM_ID` (for example `GTM-ABC1234`) to the **production** settings only.
- To test on a preview, add the variable to the preview settings, push, accept the banner, and use GTM Preview mode, which also feeds GA4 DebugView. Remove the variable afterwards.
