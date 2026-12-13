# Iftar Map

A live map of community iftar drives in any city: find a seat at iftar, share extra meals, volunteer for a shift, and follow each delivery from kitchen to table.

**Live site:** https://m-oiz.github.io/iftar-map/

## Features

- **Explore**: a 3D map (night, streets and satellite styles) of every drive, each with its service-area ring, real road routes and drive times, and smart matches from kitchens with spare meals to drives that are short.
- **Deliveries**: a kitchen's extra is what it packed minus its own guests and a few held back. Each pairing adds up the trip to the kitchen, loading, the drive in iftar traffic and the handover, and is only offered if the food lands at least 10 minutes before maghrib. Runs that would be late are shown as turned down.
- **Driver**: accept a request, follow turn-by-turn directions to the kitchen and the drop-off, then the host confirms the boxes. Organizer and driver tabs in the same browser stay in sync.
- **Sample evening**: the demo runs on sample iftars and a simulated clock that starts an hour before maghrib, with drives sped up. Switch to real time on the first screen, or use "Restart sample evening" in the footer.
- **Give**: when meals can't reach an iftar in time, Deliveries lists live food campaigns from the LaunchGood API.
- **Volunteer**: shifts grouped by day (with Hijri dates), with Driver, Serving and Set-up roles you can claim.
- **Guest seats**: reserve a seat and get a boarding-pass style reservation with a code.
- **Any city**: pick from 14 cities or search any city worldwide, or use your location. Iftar and sehri times follow the city's own time zone, and the map is seeded with real mosques and community centres from OpenStreetMap.
- **Extras**: a countdown to iftar, the weather at iftar time, a Ramadan countdown, and reminders.

## Run it locally

It's a static site with no build step. From this folder:

```
python -m http.server 5178
```

Then open http://localhost:5178. Location access needs `localhost` or `https`, so use a local server rather than opening the file directly.

## Project files

| File | What it holds |
|---|---|
| `index.html` | Page structure and icons |
| `style.css` | All styling and the responsive layout |
| `app.js` | Map, prayer times, city support, every view and its logic |
| `i18n.js` | Interface text |
| `routes-isb.js` | Road routes between the Islamabad sample iftars (OSRM, OpenStreetMap data) |
| `api/campaigns.js` | Server function that searches LaunchGood, so the key stays off the page |
| `img/` | Day and dusk artwork for the first screen |

## Backend

Almost everything runs in the browser and talks to free public services. The one exception is `api/campaigns.js`, a Vercel function that calls the LaunchGood API.

To turn it on, create an app in [LaunchGood's developer settings](https://developers.launchgood.com/docs/create-an-app) with the `campaigns:read` scope, then set `LG_CLIENT_ID` and `LG_CLIENT_SECRET` as environment variables on Vercel. Without them the giving section stays hidden and the rest of the app works as usual.

| Piece | Service | Key needed |
|---|---|---|
| Map engine (3D buildings, tilt, rotate) | MapLibre GL JS | No |
| Night and Streets map styles | OpenFreeMap vector tiles (OpenStreetMap data) | No |
| Satellite | Esri World Imagery | No |
| 3D terrain and hill shading | Mapzen terrain tiles on AWS Open Data | No |
| Road routes and drive times | OSRM public router | No |
| City search, place lookup, mosques for a new city | OpenStreetMap Nominatim | No |
| Time zone and weather at iftar | Open-Meteo | No |
| Iftar and sehri times | Calculated in the browser (sunset; Fajr at 18°) | — |
| QR code in Share | qrcode.js | — |
| Food campaigns on Deliveries | LaunchGood API | Yes, on the server |
| Verse and recitation after a delivery | Quran.com | No |

The public OSRM and Nominatim servers are for light use. If the site gets real traffic, host your own or switch to a paid provider.

## Data

Sample drives are seeded per city on first visit. Everything a visitor changes is saved in **their own browser** (localStorage), so sign-ups, seats and deliveries are not shared between visitors or devices yet. To share them, connect a database such as Supabase or Firebase and replace `save()` and the `st.drives / st.hand / st.claims / st.resv` arrays in `app.js`.

## Deploy

The live site is served by GitHub Pages from the `main` branch. Any static host also works (Netlify, Vercel, Cloudflare Pages).
