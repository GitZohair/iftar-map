# Iftar Map · Islamabad pilot

The **Islamabad pilot** tab coordinates an iftar meal handoff between a kitchen and a masjid, community group or organization running a drive. It uses the original Iftar Map and its visual controls. Faisal Masjid, Masjid F‑8/3 and Jamia Masjid Abbasia are real location landmarks. Organizers, box counts, meetup points and the demo clock are sample data.

## Run the recording demo

On Windows, extract the project and open **Start Demo.cmd**, or use Node.js 20 or later from the project directory.

```sh
node pilot-server.mjs
```

Open [the Islamabad pilot](http://127.0.0.1:5178/#pilot) on desktop. You can open a second browser window to see the shared board update. The local server saves the board to `.iftar-demo/state.json`. When served on GitHub Pages, the pilot uses browser storage. **Explore** opens the original city map.

### Record one run

1. Open **Report spare food**. The community kitchen at Faisal Masjid counts 68 packed boxes and keeps 50 for its own guests. Post the 18 spare boxes.
2. The F‑8 community iftar reports that it needs 18 more boxes by 5:57 PM. Post the request. Show the map, five-minute road estimate, 5:49 PM arrival and eight-minute buffer.
3. Offer the handoff. Amina can reach the kitchen in five minutes and has space for 24 boxes. Accept the run, confirm the 18 boxes at pickup, then show the receiving desk confirming the count. Hold on **18 boxes delivered**.
4. Open **Why share spare food?** on the receipt if you want to show the Quran.com integration. The Arabic of Qur’an 7:31 loads from Quran.com, a Quran Foundation project. [Qur’an 7:31](https://quran.com/7/31)

**Opening.** “Maghrib is half an hour away. One kitchen in Islamabad has 18 boxes to spare. A community iftar nearby is 18 short. Can one driver get the food there in time?”

**Closing.** “The Prophet ﷺ taught that feeding someone who is breaking their fast earns a reward like theirs. This is how 18 spare boxes can become 18 meals for neighbours waiting for iftar.” [Jamiʿ at-Tirmidhi 807](https://sunnah.com/tirmidhi:807)

The delivery check includes travel to pickup, kitchen readiness, loading, the estimated road trip, receiving time and a five-minute minimum buffer. Reserving boxes prevents duplicate allocations. Each volunteer can hold one active run, and the pilot map highlights one route at a time. The pilot uses recorded OSRM road estimates. The demo clock advances on pickup and delivery. Separate stations share state through the demo server. An open driver desk sees offers as the board updates. A real rollout would need organizer accounts, driver alerts and confirmation of local pickup and drop-off arrangements.

## Original city explorer

A live map of community iftar drives in any city: find a seat at iftar, share extra meals, volunteer for a shift, and track meal handoffs from kitchen to table.

**Live site:** https://m-oiz.github.io/iftar-map/

## Features

- **Explore**: a 3D map (night, streets and satellite styles) of every drive, each with its service-area ring, real road routes and drive times, and smart matches from kitchens with spare meals to drives that are short.
- **Handoffs**: suggested matches and a live board that moves each handoff through Offered → Accepted → Picked up → Delivered.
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
| `index.html` | Page structure, hero artwork, icons |
| `style.css` | All styling and the responsive layout |
| `app.js` | Map, prayer times, city support, every view and its logic |
| `i18n.js` | Interface text |

## Backend

There is no server of its own: the app runs entirely in the browser and talks to free public services.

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

The public OSRM and Nominatim servers are for light use. If the site gets real traffic, host your own or switch to a paid provider.

## Data

Sample drives are seeded per city on first visit. Everything a visitor changes is saved in **their own browser** (localStorage), so sign-ups, seats and handoffs are not shared between visitors yet. To share them, connect a database such as Supabase or Firebase and replace `save()` and the `st.drives / st.hand / st.claims / st.resv` arrays in `app.js`.

## Deploy

The live site is served by GitHub Pages from the `main` branch. Any static host also works (Netlify, Vercel, Cloudflare Pages).
