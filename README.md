# Toolamba lawn watering

A watering advisor for a kikuyu lawn (with some mixed species) at Toolamba, Victoria. It tells you which day and time to water, and how many mm to apply, based on current, forecast and historic weather.

Live site: https://mattcreaney.github.io/lawn-watering/

## How it decides

The page runs a daily FAO-56 soil water balance for each lawn zone:

- **Water out:** reference evapotranspiration (ET₀, from Open-Meteo) × a turf crop coefficient. Kikuyu uses about 0.6 and cool-season grasses about 0.8 (UC ANR turf coefficients). Kikuyu's coefficient is reduced when the daily mean temperature is below about 16 °C.
- **Water in:** rain (falls under 2 mm a day are ignored, 90% of the rest counts) plus logged irrigation × sprinkler efficiency. Forecast rain is weighted by its probability.
- **Past weather:** observed rain and ET₀ from [SILO](https://www.longpaddock.qld.gov.au/silo/) (CC BY 4.0) for the 5 km grid cell at Toolamba (−36.50, 145.35), fetched daily into `obs.json` in `lawn-watering-data`. Your own rain gauge entries override it, and soil checks reset the root zone to what you observed.
- **Tank:** the soil's available water capacity × root depth. The refill point is about 50% depleted for kikuyu, less for cool-season mixes.
- **Recommendation:** the first day the root zone is forecast to cross the refill point. It holds off if good rain is likely within two days. The start time is the calmest, driest hour between 4 and 9 am that still finishes by 10 am, as Victoria's Permanent Water Saving Rules allow sprinklers only from 6 pm to 10 am.

The location is fixed (−36.488, 145.336). Weather comes from the [Open-Meteo](https://open-meteo.com/) forecast and ERA5 archive APIs (CC BY 4.0) and is fetched in the browser; no key is needed.

## Data and sync

Zone settings and the watering log are saved in the browser. When a device is connected with a fine-grained GitHub token, they are also committed to the **private** repo `mattcreaney/lawn-watering-data` as `data.json`, one commit per change. Phone and PC share the same log, and every change has history there.

The token needs only **Contents: read and write** on `lawn-watering-data`. It is stored in that device's browser and never in this repo.

## Daily notification

In the home-screen app, **Turn on daily notifications** subscribes that device to web push. The subscription is saved to `data.json` with the rest of your data. A scheduled GitHub Action in `lawn-watering-data` sends a short status at about 7 am Melbourne time.

- `model.js`: the watering model, shared by the page and the daily job (the job downloads it from this site, so both always agree).
- `sw.js`: the service worker that shows the notification and opens the app when it is tapped.
- The VAPID public key is in `index.html` and `send.mjs`; the private key is the `VAPID_PRIVATE_KEY` Actions secret in `lawn-watering-data`.

## Development workflow

- `main` is what GitHub Pages serves. Don't commit directly to it.
- Make each change on a branch (`feature/...` or `fix/...`), open a pull request, review it, then merge.
- Tag releases on `main` as `vMAJOR.MINOR.PATCH` (see [CHANGELOG.md](CHANGELOG.md)).

### Rolling back

- **Undo one change:** open its merged pull request on GitHub and press **Revert**. That opens a revert PR; merge it, and Pages redeploys the previous behaviour.
- **Go back to a release:** `git checkout -b fix/rollback vX.Y.Z -- index.html`, commit, then open and merge a PR.
- **Restore your log:** open the commit history of `data.json` in `lawn-watering-data` and copy an earlier version back.
