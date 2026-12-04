# Changelog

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
