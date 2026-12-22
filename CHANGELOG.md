# Changelog

## v1.5.0 — unreleased

- **Check rain now** button: runs the on-demand *Live rain* workflow in `lawn-watering-data`, which reads today's rain so far at Shepparton Airport (BOM), then folds it in. Today's rain = measured so far + chance-weighted forecast for the remaining hours. The tank's "% full" includes rain measured so far today.
- Forecast request now includes hourly rain amounts (used for the rest of today).
- Requires the token to have **Actions: Read and write** on `lawn-watering-data` in addition to Contents.

## v1.4.0 — unreleased

- **Fix:** when the advice says to wait for rain, the fallback watering day is now the morning *after* the expected rain, sized for no rain. It used to name the earlier refill-point day ("wait for Wednesday's rain, else water Tuesday").
- **Soil check** log entry (soaked / moist / drying / stressed): sets the root zone to what you found at the start of that day. It replaces "Soil is full today"; old reset entries still count.
- **Rain gauge** log entry: your reading replaces modelled or observed rain for that day, for all zones. A 0 mm reading counts.
- **Observed past weather:** past days use SILO observed rain and FAO-56 ET₀ from `obs.json` in `lawn-watering-data` when a device is connected, falling back to model data. The chart readout shows each day's rain source.
- The daily notification gives the corrected fallback ("if it doesn't come, water Thu…").

## v1.3.1 — unreleased

- Daily notification now arrives at about 7 am (was 5:40 am); page text updated to match the schedule in `lawn-watering-data`.

## v1.3.0 — unreleased

- Daily notification: "Turn on daily notifications" in the home-screen app subscribes the device to web push. The subscription is stored in `data.json` (synced), and a scheduled job in `lawn-watering-data` sends a short status each morning.
- `sw.js` service worker shows pushed notifications and opens the app when one is tapped.
- The watering model moved into `model.js`, shared by the page and the daily job, so both always give the same advice.
- "Show today's status now" previews the notification on the device.

## v1.2.0 — unreleased

- Installable as a home-screen app: app icon, web app manifest, iOS standalone mode (opens full-screen without Safari's bars) and safe-area padding under the iPhone status bar.

## v1.1.1 — unreleased

- Fix: the root-zone tank's "% full" now includes watering logged for today (previously it showed the start of the day, so a log for today seemed to do nothing until tomorrow).

## v1.1.0 — unreleased

- Sync zone settings and the watering log across devices by committing `data.json` to the private repo `mattcreaney/lawn-watering-data` with a per-device fine-grained token.
- Each change is its own commit with a descriptive message; concurrent edits from two devices are merged (log entries are unioned, deletions are tracked).
- The sync status shows in the header; the page re-syncs when brought back to the front.
- Log entry ids include a random suffix so entries from different devices can't collide.

## v1.0.0 — 2026-12-04

- Watering advisor for Toolamba: per-zone FAO-56 soil water balance from Open-Meteo forecast (14 days) and recent weather (60 days).
- Recommends the day, start time (4–9 am, finishing by 10 am), mm to apply and run minutes; holds off when good rain is likely.
- 10-year comparison of recent rain and evaporative demand, plus a typical watering interval for the coming fortnight.
- Zones (kikuyu share, soil, root depth, sprinkler rate, efficiency, lawn standard) and a watering log, stored in the browser.
