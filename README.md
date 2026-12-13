# Iftar Map

Iftar Map shows which kitchens have meals to spare, which iftars are running short, and which deliveries volunteers can make before Maghrib. It was built for the [BuildGood Social Good track](https://build.launchgood.com/tracks#social-good).

[Open the live demo](https://iftar-map.vercel.app/)

## Try a delivery

1. Open **Deliveries** in the sample evening. Choose a suggested match and select **Send meals** to request a driver.
2. Select **Driver in new tab**, enter a driver name and how many boxes you can carry, then select **Accept delivery**. Follow the simulated route to pickup and confirm the number of boxes loaded.
3. Follow the route to drop-off. Return to **Deliveries** and select **Confirm received** to record how many boxes arrived.

The sample evening starts an hour before Maghrib and speeds up travel. It starts with Islamabad, and the demo highlights places and routes with sample counts. Keep both tabs in the same browser so they share the same delivery state. Use **Restart sample evening** in the footer for a fresh run, or switch to real time on the first screen. The demo is available without an account.

## What else you can do

- Use **Explore** to see nearby iftar drives, service areas and road routes on the 3D map. Switch between Night, Streets and Satellite or choose a different city.
- Use **Guest seats** to reserve a place at iftar and get a confirmation code.
- Use **Volunteer** to claim a driving, serving or setup shift. Shifts are grouped by day, with Hijri dates.
- Scroll down in **Deliveries** to browse live food campaigns on LaunchGood. Campaign listings are independent of the sample iftars, and donation links open on LaunchGood.
- Open the driver's completed delivery to read or listen to [Qur’an 76:8 on Quran.com](https://quran.com/76/8), with the translation credited to M. A. S. Abdel Haleem.

## How deliveries are matched

Available meals are the packed count minus the kitchen’s expected guests, its reserve and boxes already committed. The delivery estimate includes time to reach the kitchen, load the boxes, drive to the destination and hand them over. It applies an iftar traffic allowance to estimated road times. Runs are offered when the estimated arrival is at least 10 minutes before Maghrib. **Too late tonight** explains why other pairings could miss the cutoff.

Drive counts, reservations, shift claims and delivery progress are saved in the current browser. The organizer and driver views stay in sync across its tabs. Cross-device dispatch would require a shared backend and a way for both roles to access the same job.

## Run locally or deploy

Start a static server from the project folder. The frontend has no build step.

```sh
python -m http.server 5178
```

Open [localhost:5178](http://localhost:5178/). Browser location access requires localhost or HTTPS. The map and demo workflow work with static hosting. Live LaunchGood listings are available on deployments serving `/api/campaigns`.

The public demo runs on Vercel. To enable the campaign function on another Vercel deployment, create a [LaunchGood developer app](https://developers.launchgood.com/docs/create-an-app) with the `campaigns:read` scope and set `LG_CLIENT_ID` and `LG_CLIENT_SECRET` as [server-side environment variables](https://vercel.com/docs/environment-variables). The function keeps the credentials off the page. The campaign section stays hidden when the endpoint is unavailable.

## Source and credits

| File | Purpose |
| --- | --- |
| `index.html`, `style.css`, `i18n.js` | Page layout, desktop and phone styles, and interface text |
| `app.js` | City and prayer times, maps, meal matching, delivery and volunteer flows |
| `routes-isb.js` | Bundled OSRM road routes for the Islamabad sample |
| `api/campaigns.js` | Vercel function for live LaunchGood food campaigns |
| `img/` | Day and dusk artwork for the opening view |

The map uses MapLibre GL JS, OpenStreetMap data through OpenFreeMap, Esri satellite imagery, and Mapzen terrain. OSRM provides road routing, Nominatim handles place search, and Open-Meteo supplies weather and time zone data. Share links use qrcode.js. The interface uses DM Sans, Barlow Condensed and Amiri Quran. Claude assisted with implementation, and Codex helped draft the build brief.
