/* Iftar Map — app */
(() => {
'use strict';

/* ================= helpers ================= */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icon = (id, cls = 'i') => `<svg class="${cls}" aria-hidden="true"><use href="#i-${id}"/></svg>`;
const uid = () => Math.random().toString(36).slice(2, 9);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const trunc = (s, n) => s.length > n ? s.slice(0, n - 1) + '…' : s;

/* ================= place & time (any city on Earth) ================= */
const MIN = 6e4, DAY = 864e5;
const CITIES = [
  { id: 'isb', name: 'Islamabad', country: 'Pakistan', lat: 33.6995, lng: 73.045, iana: 'Asia/Karachi' },
  { id: 'lhr', name: 'Lahore', country: 'Pakistan', lat: 31.5497, lng: 74.3436, iana: 'Asia/Karachi' },
  { id: 'khi', name: 'Karachi', country: 'Pakistan', lat: 24.8607, lng: 67.0011, iana: 'Asia/Karachi' },
  { id: 'dxb', name: 'Dubai', country: 'United Arab Emirates', lat: 25.2048, lng: 55.2708, iana: 'Asia/Dubai' },
  { id: 'ruh', name: 'Riyadh', country: 'Saudi Arabia', lat: 24.7136, lng: 46.6753, iana: 'Asia/Riyadh' },
  { id: 'ist', name: 'Istanbul', country: 'Türkiye', lat: 41.0082, lng: 28.9784, iana: 'Europe/Istanbul' },
  { id: 'cai', name: 'Cairo', country: 'Egypt', lat: 30.0444, lng: 31.2357, iana: 'Africa/Cairo' },
  { id: 'lon', name: 'London', country: 'United Kingdom', lat: 51.5145, lng: -0.0726, iana: 'Europe/London' },
  { id: 'nyc', name: 'New York', country: 'United States', lat: 40.7128, lng: -74.006, iana: 'America/New_York' },
  { id: 'tor', name: 'Toronto', country: 'Canada', lat: 43.6532, lng: -79.3832, iana: 'America/Toronto' },
  { id: 'jkt', name: 'Jakarta', country: 'Indonesia', lat: -6.2088, lng: 106.8456, iana: 'Asia/Jakarta' },
  { id: 'kul', name: 'Kuala Lumpur', country: 'Malaysia', lat: 3.139, lng: 101.6869, iana: 'Asia/Kuala_Lumpur' },
  { id: 'dhk', name: 'Dhaka', country: 'Bangladesh', lat: 23.8103, lng: 90.4125, iana: 'Asia/Dhaka' },
  { id: 'syd', name: 'Sydney', country: 'Australia', lat: -33.8688, lng: 151.2093, iana: 'Australia/Sydney' }
];
let CITY = CITIES[0], LAT = CITY.lat, LNG = CITY.lng;
const setCityVars = c => { CITY = c; LAT = c.lat; LNG = c.lng; };
// UTC offset (ms) of the current city at instant ms — DST-aware via the IANA zone
const dtfs = {}, offs = {};
function tzOff(ms) {
  const z = CITY.iana; if (!z) return (CITY.tz || 0) * MIN;
  const k = z + '|' + Math.floor(ms / 36e5); if (offs[k] != null) return offs[k];
  try {
    const f = dtfs[z] || (dtfs[z] = new Intl.DateTimeFormat('en-US', { timeZone: z, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }));
    const p = {}; f.formatToParts(new Date(ms)).forEach(x => p[x.type] = x.value);
    return offs[k] = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute) - Math.floor(ms / MIN) * MIN;
  } catch (e) { return offs[k] = (CITY.tz || 0) * MIN; }
}
const pk = ms => { const d = new Date(ms + tzOff(ms)); return { y: d.getUTCFullYear(), m: d.getUTCMonth(), d: d.getUTCDate(), h: d.getUTCHours(), mi: d.getUTCMinutes() }; };
const localDay = (y, m, d) => { const u = Date.UTC(y, m, d); return u - tzOff(u); };
const dayStart = ms => { const p = pk(ms); return localDay(p.y, p.m, p.d); };
const noonOf = ms => { const p = pk(ms); return new Date(Date.UTC(p.y, p.m, p.d, 12)); };
// NOAA-style solar time; returns minutes after local midnight in the current city
function sunMin(day, zenith, rising) {
  const p = pk(day), N = Math.round((Date.UTC(p.y, p.m, p.d) - Date.UTC(p.y, 0, 0)) / DAY);
  const r = Math.PI / 180, lh = LNG / 15, t = N + ((rising ? 6 : 18) - lh) / 24, M = 0.9856 * t - 3.289;
  let L = (M + 1.916 * Math.sin(M * r) + 0.02 * Math.sin(2 * M * r) + 282.634) % 360; if (L < 0) L += 360;
  let RA = (Math.atan(0.91764 * Math.tan(L * r)) / r + 360) % 360;
  RA = (RA + Math.floor(L / 90) * 90 - Math.floor(RA / 90) * 90) / 15;
  const sd = 0.39782 * Math.sin(L * r), cd = Math.cos(Math.asin(sd));
  const cosH = (Math.cos(zenith * r) - sd * Math.sin(LAT * r)) / (cd * Math.cos(LAT * r));
  let H = Math.acos(clamp(cosH, -1, 1)) / r; if (rising) H = 360 - H; H /= 15;
  let UT = (H + RA - 0.06571 * t - 6.622 - lh) % 24; if (UT < 0) UT += 24;
  return ((Math.round((UT + tzOff(day + 12 * 36e5) / 36e5) * 60) % 1440) + 1440) % 1440;
}
const fajr = day => dayStart(day) + sunMin(day, 108, true) * MIN;          // Fajr at 18°
const maghrib = day => dayStart(day) + (sunMin(day, 90.833, false) + 2) * MIN;
const fmtT = ms => { const p = pk(ms), h = p.h % 12 || 12; return `${h}:${String(p.mi).padStart(2, '0')} ${p.h < 12 ? 'am' : 'pm'}`; };
const hhmm = ms => { const p = pk(ms); return `${String(p.h).padStart(2, '0')}:${String(p.mi).padStart(2, '0')}`; };
const ymd = ms => { const p = pk(ms); return `${p.y}-${String(p.m + 1).padStart(2, '0')}-${String(p.d).padStart(2, '0')}`; };
const at = d => d.time == null ? maghrib(d.day) : d.day + d.time * MIN;
const pickupAt = d => d.ready != null ? at(d) - d.ready * MIN : d.pickup == null ? at(d) - 50 * MIN : d.day + d.pickup * MIN;
/* The sample evening: a simulated clock that starts an hour before maghrib. It lives in localStorage,
   so an organizer tab and a driver tab always agree on the time. A "warp" plays a stretch of minutes
   in a few seconds while a delivery is driving. */
const CLK = 'iftarmap.clock', SIM_LEAD = 60;
let clk = null;
const readClock = () => { try { clk = JSON.parse(localStorage.getItem(CLK)); } catch (e) { clk = null; } };
const saveClock = () => { try { localStorage.setItem(CLK, JSON.stringify(clk)); } catch (e) { /* ignore */ } };
const simOn = () => !!(clk && clk.on);
function now() {
  const r = Date.now(); if (!simOn()) return r;
  const w = clk.warp; if (!w) return r + clk.off;
  const dt = r - w.t0; return dt < w.dur ? w.from + (w.to - w.from) * Math.max(0, dt) / w.dur : w.to + dt - w.dur;
}
function startEvening() { const r = Date.now(); clk = { on: true, set: r, off: maghrib(r) - SIM_LEAD * MIN - r, warp: null }; saveClock(); }
function warpTo(to, dur) { const f = now(); clk = { ...clk, warp: { t0: Date.now(), dur, from: f, to: Math.max(f, to) } }; saveClock(); }
// run fn as if another city were selected (for the city picker's per-city times)
function withCity(c, fn) { const o = CITY; setCityVars(c); try { return fn(); } finally { setCityVars(o); } }

/* Hijri calendar (Umm al-Qura) */
const HF = {};
const hfmt = o => { const k = JSON.stringify(o); try { return HF[k] || (HF[k] = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { ...o, timeZone: 'UTC' })); } catch (e) { return null; } };
const hijri = ms => { const f = hfmt({ day: 'numeric', month: 'long', year: 'numeric' }); return f ? f.format(noonOf(ms)).replace(/\s*AH$/, ' AH') : ''; };
const hPart = (ms, k) => { const f = hfmt({ [k]: 'numeric' }); return f ? +f.format(noonOf(ms)).replace(/\D+/g, '') : 0; };

/* ================= geography ================= */
const ROWS = ['E', 'F', 'G', 'H', 'I'];
const HAS = { E: [7, 8, 9, 11], F: [5, 6, 7, 8, 9, 10, 11], G: [5, 6, 7, 8, 9, 10, 11], H: [8, 9, 10, 11], I: [8, 9, 10, 11] };
const SECTORS = [];
ROWS.forEach((L, ri) => HAS[L].forEach(n => {
  const r = ri - 1, c = n - 7; // Islamabad sector grid (F-7 Markaz origin), tilted like the real city
  SECTORS.push({ name: `${L}-${n}`, lat: 33.7206 - 0.0090 * c - 0.0150 * r, lng: 73.0568 - 0.0185 * c + 0.0120 * r });
}));
const hav = (a, b) => { const r = Math.PI / 180, dLa = (b.lat - a.lat) * r, dLo = (b.lng - a.lng) * r;
  const x = Math.sin(dLa / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLo / 2) ** 2; return 12742 * Math.asin(Math.sqrt(x)); };
const nearestSector = p => { if (CITY.id !== 'isb') return null; let best = null, bd = 9; for (const s of SECTORS) { const d = hav(p, s); if (d < bd) { bd = d; best = s; } } return bd < 2.2 ? best.name : null; };
const COMPASS = ['North', 'Northeast', 'East', 'Southeast', 'South', 'Southwest', 'West', 'Northwest'];
const bearingWord = p => COMPASS[Math.round(((Math.atan2((p.lng - CITY.lng) * Math.cos(CITY.lat * Math.PI / 180), p.lat - CITY.lat) * 180 / Math.PI + 360) % 360) / 45) % 8];
const shortLabel = (name, p) => nearestSector(p) || trunc(name.replace(/\b(community|iftar|kitchen|table|the)\b/gi, '').replace(/\s+/g, ' ').trim() || name, 16);
// service radius (km) — how far a drive serves meals / welcomes guests
const radiusOf = d => d.radius ?? clamp(Math.round((0.4 + (d.expected ?? d.prepared) / 250) * 10) / 10, 0.5, 2);
const circle = (lat, lng, km, n = 72) => { const dLa = km / 110.574, dLo = km / (111.32 * Math.cos(lat * Math.PI / 180)), p = [];
  for (let i = 0; i <= n; i++) { const a = i / n * 2 * Math.PI; p.push([+(lng + dLo * Math.cos(a)).toFixed(6), +(lat + dLa * Math.sin(a)).toFixed(6)]); } return p; };
/* ================= state ================= */
const KEY = 'iftarmap.v7';
const CKEY = id => KEY + '.city.' + id;
const sub = s => typeof s === 'string' ? s.replace(/\{city\}/g, CITY.name) : s;
const T = k => { const v = I18N.en[k]; return typeof v === 'function' ? (...a) => sub(v(...a)) : sub(v); };

// [packed, own guests, extra, seats, volunteers, note, minutes since the count, day offset, received]
// Extra is always what is left once a kitchen has covered its own guests and held a few back.
const TPL = [
  [80, 130, 0, 0, { driver: 0, serving: 2, setup: 1 }, 'Community iftar at the neighbourhood hall. Volunteers check in at the entrance.', 25, 0],
  [200, 130, 60, 0, { driver: 2, serving: 0, setup: 0 }, 'Packed boxes of rice, dates and water. Drivers collect from the back gate.', 30, 0],
  [120, 120, 0, 5, { driver: 0, serving: 1, setup: 0 }, 'Come on your own or with a friend. The welcome table opens 20 minutes before iftar.', 45, 0],
  [60, null, 0, 0, { driver: 0, serving: 2, setup: 2 }, 'Roadside iftar for commuters, drivers and workers. Guests are counted after asr.', 80, 0],
  [150, 100, 40, 10, { driver: 1, serving: 0, setup: 1 }, 'Mats laid out in the courtyard. Families welcome, with separate seating.', 20, 0],
  [90, 120, 0, 8, { driver: 0, serving: 2, setup: 0 }, 'Iftar in the mosque courtyard, with a separate area for women.', 35, 0],
  [70, 110, 0, 4, { driver: 1, serving: 2, setup: 0 }, 'Long tables along the market lane. Many shopkeepers and labourers join here.', 35, 0],
  [180, 140, 30, 0, { driver: 1, serving: 0, setup: 0 }, 'Restaurant partners cook extra every evening. Food is boxed and ready to go.', 25, 0],
  [100, 100, 0, 12, { driver: 0, serving: 0, setup: 2 }, 'Hosted by the residents’ association. Students and travellers very welcome.', 60, 0],
  [70, 90, 0, 6, { driver: 0, serving: 3, setup: 2 }, 'Stalls close an hour before maghrib; iftar is served at the main gate.', 30, 1],
  [140, 140, 0, 0, { driver: 0, serving: 0, setup: 0 }, 'Thank you to everyone who helped. 40 meals arrived just in time.', 1500, -1, 40]
];
const HOSTS = ['Hamza', 'Ayesha', 'Usman', 'Nadia', 'Tariq', 'Maryam', 'Imran', 'Zainab', 'Saad', 'Hira', 'Faisal', 'Bilal'];
const baseDay = t => { const today = dayStart(t); return t > maghrib(today) + 60 * MIN ? today + DAY : today; };
function seedFrom(spots) {
  const t = now(), base = baseDay(t);
  return { drives: spots.filter((s, i) => s.t || TPL[i]).map((s, i) => { const [prepared, expected, share, seats, vol, note, upd, o, received = 0] = s.t || TPL[i];
    return { id: s.id || 'd' + i, name: s.name, sector: s.sector, place: s.place, lat: s.lat, lng: s.lng, day: base + o * DAY, time: null, pickup: null,
      prepared, expected, share, seats, ready: s.ready, vol: { ...vol }, note: s.note || note, updated: t - upd * MIN, received, host: s.host || HOSTS[i % HOSTS.length] }; }), hand: [], claims: [], resv: [] };
}
// bring an older copy of a city's sample data forward to tonight
function freshen(data) {
  const t = now(), days = data.drives.map(d => dayStart(d.day)).sort((a, b) => a - b), k = Math.round((baseDay(t) - days[days.length >> 1]) / DAY);
  data.drives.forEach((d, i) => { d.day = dayStart(d.day + k * DAY + 12 * 36e5); d.updated = t - (20 + i * 7 % 40) * MIN; });
  return { ...data, hand: [], claims: [], resv: [] };
}
// Islamabad. Real landmarks, sample counts.
const ISB = [
  ['g7', 'G-7 Neighbourhood Iftar', 'G-7', 'Sitara Market, G-7 Markaz', 33.7046, 73.0701, 'Community iftar at the neighbourhood hall above the bakery. Volunteers check in at the entrance.'],
  ['f7', 'F-7 Community Kitchen', 'F-7', 'Jinnah Super, back gate', 33.7206, 73.0568, 'Packed boxes of biryani, dates and water. Drivers collect from the back gate.'],
  ['f83', 'F-8/3 Community Iftar', 'F-8/3', 'Masjid F-8/3, Ismail Zabeeh Road', 33.71607, 73.04792, 'Neighbours, guards and delivery riders from the sector eat together here.', [42, 60, 0, 0, { driver: 0, serving: 2, setup: 1 }, '', 14, 0], 'Sana'],
  ['g8', 'G-8 Street Iftar', 'G-8', 'G-8 Markaz, main road', 33.6946, 73.0510],
  ['g9', 'Karachi Company Dastarkhwan', 'G-9', 'Karachi Company, G-9 Markaz', 33.6883, 73.0338, 'Mats laid out in the plaza. Families welcome, with separate seating.'],
  ['i8', 'I-8 Masjid Iftar', 'I-8', 'I-8 Markaz mosque courtyard', 33.6676, 73.0769],
  ['g6', 'Aabpara Market Iftar', 'G-6', 'Aabpara Market, G-6', 33.7080, 73.0878],
  ['f10', 'F-10 Markaz Kitchen', 'F-10', 'F-10 Markaz, near the fountain', 33.6952, 73.0127, 'Restaurant partners cook extra every evening. Tonight’s food is boxed 22 minutes before maghrib.', null, null, 22],
  ['g11', 'G-11 Community Iftar', 'G-11', 'G-11 Markaz', 33.6676, 72.9978, 'Hosted by the residents’ welfare association. Students from nearby hostels very welcome.'],
  ['h9', 'H-9 Itwar Bazaar Iftar', 'H-9', 'H-9 weekly bazaar, main gate', 33.6770, 73.0520],
  ['f6', 'F-6 Supermarket Iftar', 'F-6', 'Kohsar Market side, F-6', 33.7268, 73.0774, 'Thank you to everyone who helped. 40 meals arrived from F-7 just in time.'],
  ['faisal', 'Faisal Masjid Kitchen', 'Faisal Masjid', 'Faisal Masjid, main car park', 33.72972, 73.03722, 'A volunteer kitchen that cooks for visitors. Boxes are stacked by the car park entrance.', [72, 50, 18, 0, { driver: 1, serving: 0, setup: 0 }, '', 12, 0], 'Bilal']
].map(([id, name, sector, place, lat, lng, note, t, host, ready]) => ({ id, name, sector, place, lat, lng, note, t, host, ready }));
const seed = () => seedFrom(ISB);

// Real places for any other city: mosques & community centres from OpenStreetMap (Overpass API)
const KINDS = ['Neighbourhood Iftar', 'Community Kitchen', 'Community Table', 'Street Iftar', 'Dastarkhwan', 'Masjid Iftar', 'Market Iftar', 'Iftar Kitchen', 'Community Iftar', 'Bazaar Iftar', 'Family Iftar'];
const latin = s => s && !/[^\u0000-ɏ‘-”–—\s]/.test(s);
const wait = ms => new Promise(r => setTimeout(r, ms));
async function nomi(c, q, box) {
  const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 8000);
  try {
    const r = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=40&bounded=1&addressdetails=1&namedetails=1&accept-language=en&viewbox=${c.lng - box * 1.2},${c.lat + box},${c.lng + box * 1.2},${c.lat - box}&q=${encodeURIComponent(q)}`, { signal: ctl.signal });
    return r.ok ? await r.json() : [];
  } catch (e) { return []; } finally { clearTimeout(to); }
}
async function fetchSpots(c) {
  const cand = [];
  // a few polite, sequential searches (Nominatim asks for ≤1 request/second)
  for (const q of ['mosque', 'masjid', 'islamic centre', 'community centre']) {
    (await nomi(c, q, .085)).forEach(x => {
      const p = { lat: +x.lat, lng: +x.lon }; if (cand.some(s => hav(s, p) < .25)) return;
      const nd = x.namedetails || {}, a = x.address || {};
      cand.push({ ...p, km: hav(c, p), nm: [nd['name:en'], x.name, nd.name].find(latin) || '', area: [a.neighbourhood, a.suburb, a.quarter, a.city_district, a.road].find(latin) || '' });
    });
    if (cand.length >= 16) break;
    await wait(1100);
  }
  // greedy spread: nearest first, then the candidate farthest from those already chosen (named ones preferred)
  const pool = cand.filter(x => x.km < 9.5).sort((a, b) => a.km - b.km), out = [];
  while (out.length < TPL.length && pool.length) {
    let best = -1, bs = -1e9;
    pool.forEach((x, i) => { const md = out.length ? Math.min(...out.map(o => hav(o, x))) : 5; if (md < .7) return; const s = Math.min(md, 3.5) - x.km * .18 + (x.nm ? .6 : 0); if (s > bs) { bs = s; best = i; } });
    if (best < 0) break; out.push(pool.splice(best, 1)[0]);
  }
  if (out.length < 5) return null;
  return out.map((x, i) => {
    const base = x.nm.replace(/\b(grand|masjid|masjed|mosque|mosquée|moschee|camii|cami|jami'?a?|jame|jamia|musalla|mosjid|islamic|centre|center)\b/gi, '').replace(/[-–,]+\s*$/, '').replace(/\s+/g, ' ').trim();
    const short = base && base.length <= 22 ? base : x.area && x.area.length <= 22 ? x.area : bearingWord(x);
    return { id: 'd' + i, name: `${short} ${KINDS[i]}`, sector: trunc(short, 15), place: [x.nm || 'Community centre', x.area && x.area !== short ? x.area : ''].filter(Boolean).join(', '), lat: x.lat, lng: x.lng };
  });
}
function syntheticSpots(c) {
  const ring = [[.7, 20], [2.2, 75], [1.6, 140], [2.8, 200], [1.2, 250], [3.1, 300], [2.4, 340], [3.6, 115], [4.2, 30], [3.9, 230], [1.9, 285]];
  return ring.map(([km, b], i) => { const r = b * Math.PI / 180, lat = c.lat + km * Math.cos(r) / 110.574, lng = c.lng + km * Math.sin(r) / (111.32 * Math.cos(c.lat * Math.PI / 180));
    const w = bearingWord({ lat, lng }); return { id: 'd' + i, name: `${w} ${KINDS[i]}`, sector: w, place: `${w} ${c.name}`, lat, lng }; });
}
async function seedCity(c) { if (c.id === 'isb') return seed(); return seedFrom((await fetchSpots(c)) || syntheticSpots(c)); }

let st = { lang: 'en', filter: 'all', when: 'up', sort: 'time', q: '', sel: null, layer: 'dark', rf: 'all', me: null, city: CITIES[0], cities: [] };
try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && Array.isArray(s.drives)) Object.assign(st, s); } catch (e) { /* ignore */ }
st.lang = 'en';
if (!st.city || st.city.lat == null) st.city = CITIES[0];
setCityVars(st.city);
readClock();
// Open on a fresh sample evening when there is none, it has run its course, or it is from an earlier visit.
if (!clk || (simOn() && (Date.now() - clk.set > 3 * 36e5 || now() > maghrib(now()) - 12 * MIN
  || (/^#?(explore)?$/.test(location.hash) && !(st.hand || []).some(h => h.step < 3) && now() > clk.set + clk.off + 4 * MIN)))) {
  startEvening();
  Object.assign(st, CITY.id === 'isb' || !st.drives ? seed() : freshen(st));
}
if (!st.drives) Object.assign(st, seed());
else if (!st.drives.some(d => now() < at(d) + 45 * MIN)) Object.assign(st, freshen(st));
if (!['all', 'need', 'share', 'seats', 'cov', 'unk'].includes(st.filter)) st.filter = 'all';
st.sel = null; st.q = '';
const save = () => { try { const { sel, q, ...rest } = st; rest.sel = null; localStorage.setItem(KEY, JSON.stringify(rest)); localStorage.setItem(CKEY(CITY.id), JSON.stringify({ drives: st.drives, hand: st.hand, claims: st.claims, resv: st.resv })); } catch (e) { /* ignore */ } };
const loadCity = id => { try { const s = JSON.parse(localStorage.getItem(CKEY(id))); return s && Array.isArray(s.drives) && s.drives.length ? s : null; } catch (e) { return null; } };

/* ================= derived ================= */
const byId = id => st.drives.find(d => d.id === id);
const ended = d => now() > at(d) + 45 * MIN;
const pendIn = id => st.hand.filter(h => h.to === id && h.step < 3).reduce((a, h) => a + h.meals, 0);
const pendOut = id => st.hand.filter(h => h.from === id && h.step < 3).reduce((a, h) => a + h.meals, 0);
const need = d => d.expected == null ? 0 : Math.max(0, d.expected - d.prepared);
const status = d => ended(d) ? 'past' : need(d) > 0 ? 'need' : d.share > 0 ? 'share' : d.expected == null ? 'unk' : 'cov';
const COL = { need: '#ee8a6d', share: '#8db8e2', cov: '#85c2a0', unk: '#b9aed6', past: '#6f7686' }, SUN = '#f3b562';
const ICON = { need: 'fork', share: 'box', cov: 'check', unk: 'users', past: 'clock' };
const seatsLeft = d => d.seats - st.resv.filter(r => r.d === d.id).reduce((a, r) => a + r.n, 0);
const volLeft = (d, r) => d.vol[r] - st.claims.filter(c => c.d === d.id && c.r === r).length;
const ROLES = ['driver', 'serving', 'setup'];
const ROLE_IC = { driver: 'car', serving: 'fork', setup: 'box' };
const helpers = d => ROLES.reduce((a, r) => a + Math.max(0, volLeft(d, r)), 0);
const upcoming = () => st.drives.filter(d => !ended(d));
const sameDay = (a, b) => dayStart(a.day) === dayStart(b.day);
const pinStat = d => { const s = status(d); return s === 'need' ? T('short')(need(d)) : s === 'share' ? T('spare')(d.share) : s === 'cov' ? T('covered') : s === 'unk' ? T('unknown') : T('ended'); };

function dayLabel(ms) {
  const dd = Math.round((dayStart(ms) - dayStart(now())) / DAY);
  if (dd === 0) return T('today'); if (dd === 1) return T('tomorrow'); if (dd === -1) return T('yest');
  return new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(noonOf(ms));
}
const hmStr = ms => { const t = Math.max(0, Math.round(ms / MIN)); return T('hm')(Math.floor(t / 60), t % 60); };
function ago(ms) { const m = Math.round((now() - ms) / MIN), a = T('ago'); if (m < 2) return a.now; if (m < 60) return a.m(m); if (m < 1440) return a.h(Math.round(m / 60)); return a.d(Math.round(m / 1440)); }

/* Will it arrive in time? Every figure the app shows comes from these allowances (minutes).
   Road time is the router's free-flow estimate with 30% added for pre-iftar traffic. */
const REACH = 8, LOAD = 3, HANDOVER = 3, TRAFFIC = 1.3, BUFFER = 10;
const trip = (a, b) => { const r = routes[rkey(a, b)]; if (r) return r; const km = hav(a, b) * 1.35; return { km, min: km / 28 * 60 }; };
const driveMin = (a, b) => Math.max(2, Math.ceil(trip(a, b).min * TRAFFIC));
function planRun(f, t, reach = REACH, from = now()) {
  const set = Math.max(from, pickupAt(f) - reach * MIN), pick = set + reach * MIN, leave = pick + LOAD * MIN, arr = leave + driveMin(f, t) * MIN, by = at(t);
  const early = Math.floor((by - arr) / MIN), spare = Math.floor((by - arr) / MIN) - HANDOVER;
  return { set, pick, leave, arr, by, early, ok: spare >= BUFFER, latest: by - (BUFFER + HANDOVER + driveMin(f, t) + LOAD + reach) * MIN };
}
const heldBack = d => d.expected == null ? 0 : Math.max(0, d.prepared - d.expected - d.share);
const openShare = d => Math.max(0, d.share - pendOut(d.id));
const openNeed = d => Math.max(0, need(d) - pendIn(d.id));

// Pair kitchens with iftars that are short: nearest good fit first, and only if the food arrives in time.
const fit = (s, d, has, n) => hav(s, d) + Math.abs(has - n) * .05;
const WORTH = 12; // fewer boxes than this aren't worth a volunteer's trip
function matches() {
  const ups = upcoming(), rem = {}, want = {}, pairs = [], out = [];
  ups.forEach(d => { rem[d.id] = openShare(d); want[d.id] = openNeed(d); });
  for (const s of ups) if (rem[s.id] > 0) for (const d of ups) if (d.id !== s.id && want[d.id] > 0 && sameDay(s, d)) { const plan = planRun(s, d); if (plan.ok) pairs.push({ s, d, plan, c: fit(s, d, rem[s.id], want[d.id]) }); }
  pairs.sort((a, b) => a.c - b.c);
  for (const { s, d, plan } of pairs) {
    const n = Math.min(rem[s.id], want[d.id]); if (n < Math.min(WORTH, openNeed(d))) continue;
    out.push({ from: s, to: d, send: n, spare: rem[s.id], short: want[d.id], plan }); rem[s.id] -= n; want[d.id] -= n;
  }
  return out;
}
// Extra food that can't get anywhere in time tonight. Shown, never offered.
function tooLate(ms = matches()) {
  const ups = upcoming(), out = [];
  for (const s of ups) {
    const has = openShare(s); if (!has || ms.some(m => m.from.id === s.id)) continue;
    const c = ups.filter(d => d.id !== s.id && openNeed(d) > 0 && sameDay(s, d)).sort((a, b) => (ms.some(m => m.to.id === a.id) - ms.some(m => m.to.id === b.id)) || fit(s, a, has, openNeed(a)) - fit(s, b, has, openNeed(b)));
    if (!c.length || c.some(d => planRun(s, d).ok)) continue;
    out.push({ from: s, to: c[0], has, short: openNeed(c[0]), plan: planRun(s, c[0]) });
  }
  return out;
}
const lateWhy = x => `Food is ready at ${fmtT(x.plan.pick)} and would arrive at ${fmtT(x.plan.arr)}, ${x.plan.early > 0 ? `${x.plan.early} min before maghrib` : 'after maghrib'}.`;

/* the two pictures that answer "is it really extra?" and "will it get there?" */
function countBar(d, bare) {
  const short = need(d), held = heldBack(d), by = `Counted ${ago(d.updated)}${d.host ? ' by ' + d.host : ''}`;
  const P = short ? [[d.prepared, 'ready', ''], [short, 'short', 'gap']]
    : [[d.expected ?? d.prepared, 'for their own guests', ''], ...(held ? [[held, 'held back', 'hold']] : []), ...(d.share ? [[d.share, 'extra', 'ex']] : [])];
  return `<div class="count"><div class="count-b">${P.map(([n, , c]) => `<i class="${c}" style="flex:${n} 0 0"></i>`).join('')}</div>
    <div class="count-l">${P.map(([n, l, c]) => `<span class="${c}" style="flex:${n} 0 0"><b>${n}</b>${esc(l)}</span>`).join('')}</div>
    ${bare ? '' : `<div class="count-w">${esc(by)}</div>`}</div>`;
}
function timeBar(p, wide) {
  const a = p.set, span = Math.max(1, p.by - a), pct = t => (clamp((t - a) / span, 0, 1) * 100).toFixed(1), seg = (f, t, c, l) => `<i class="${c}" style="flex:${Math.max(.1, (t - f) / MIN)} 0 0">${l || ''}</i>`;
  // keep the time labels apart when the stops are close together
  const pk = Math.max(wide ? 20 : 8, +pct(p.pick)), ar = wide ? Math.max(pk + 15, +pct(p.arr)) : pk + Math.max(19, pct(p.arr) - pct(p.pick));
  return `<div class="tline"><div class="tl-b">${seg(a, p.pick, '', wide ? 'To kitchen' : '')}${seg(p.pick, p.leave, '')}${seg(p.leave, p.arr, 'go', wide ? 'Drive' : '')}${seg(p.arr, p.by, 'free', `${p.early} min to spare`)}</div>
    <div class="tl-l">${wide ? `<span class="st"><b>${fmtT(a)}</b>${a > now() + MIN ? 'Leave' : 'Now'}</span>` : ''}<span style="left:${pk}%"><b>${fmtT(p.pick)}</b>Pickup</span><span style="left:${ar}%"><b>${fmtT(p.arr)}</b>Arrives</span><span class="en"><b>${fmtT(p.by)}</b>Maghrib</span></div></div>`;
}

/* ================= routing (OSRM) ================= */
const routes = {};
try { Object.assign(routes, JSON.parse(localStorage.getItem('iftarmap.routes2') || '{}')); } catch (e) { /* ignore */ }
Object.assign(routes, window.ROUTES_ISB || {});
const rkey = (a, b) => `${a.lat.toFixed(4)},${a.lng.toFixed(4)};${b.lat.toFixed(4)},${b.lng.toFixed(4)}`;
const pending = {};
const stepsOf = r => { let d = 0; return r.legs[0].steps.map(x => { const o = [Math.round(d), x.maneuver.type, x.maneuver.modifier || '', x.name || x.ref || '']; d += x.distance; return o; }); };
function getRoute(a, b) {
  const k = rkey(a, b);
  if (routes[k]) return routes[k];
  if (!pending[k]) {
    pending[k] = fetch(`https://router.project-osrm.org/route/v1/driving/${a.lng},${a.lat};${b.lng},${b.lat}?overview=full&geometries=geojson&steps=true`)
      .then(r => r.ok ? r.json() : Promise.reject())
      .then(j => { const r = j.routes[0]; routes[k] = { c: r.geometry.coordinates.map(([x, y]) => [+y.toFixed(5), +x.toFixed(5)]), km: r.distance / 1000, min: r.duration / 60, real: true, s: stepsOf(r) }; })
      .catch(() => { const km = hav(a, b) * 1.35; routes[k] = { c: [[a.lat, a.lng], [b.lat, b.lng]], km, min: km / 28 * 60, real: false }; })
      .finally(() => { try { const own = { ...routes }; Object.keys(window.ROUTES_ISB || {}).forEach(x => delete own[x]); localStorage.setItem('iftarmap.routes2', JSON.stringify(own)); } catch (e) { /* ignore */ } routeUpdated(); });
  }
  return null;
}
let routeTimer = 0;
function routeUpdated() { clearTimeout(routeTimer); routeTimer = setTimeout(() => { drawRoutes(); const v = view(); if (v === 'explore') { renderMatches(); renderLanding(); } if (v === 'handoffs') renderHandoffs(); if (v === 'drive') renderDrive(); }, 60); }
const legLabel = (a, b) => { getRoute(a, b); return `${trip(a, b).km.toFixed(1)} km, ${driveMin(a, b)} min drive`; };

/* ================= toasts & modal ================= */
function toast(msg, o = {}) {
  const el = document.createElement('div'); el.className = 'toast';
  el.innerHTML = `<span>${esc(msg)}</span>${o.undo ? `<button type="button">${esc(T('undo'))}</button>` : ''}`;
  $('#toasts').append(el);
  const kill = () => { el.classList.add('out'); setTimeout(() => el.remove(), 220); };
  if (o.undo) $('button', el).onclick = () => { o.undo(); kill(); };
  setTimeout(kill, o.undo ? 5000 : 3200);
}
let onModalClose = null, lastFocus = null;
function openModal(html, o = {}) {
  lastFocus = document.activeElement;
  const card = $('#modalCard'); card.className = 'modal-card' + (o.wide ? ' wide' : o.mid ? ' mid' : ''); card.innerHTML = html;
  $('#modal').hidden = false; document.body.style.overflow = 'hidden';
  onModalClose = o.onClose || null;
  setTimeout(() => { const f = $('input:not([type=hidden]),select,textarea,button.btn', card); f && f.focus({ preventScroll: true }); }, 40);
  return card;
}
function closeModal() {
  if ($('#modal').hidden) return;
  $('#modal').hidden = true; document.body.style.overflow = '';
  if (onModalClose) { const f = onModalClose; onModalClose = null; f(); }
  lastFocus && lastFocus.focus && lastFocus.focus({ preventScroll: true });
}
const mhead = (title, sub) => `<div class="mh"><div><h2>${esc(title)}</h2>${sub ? `<p>${esc(sub)}</p>` : ''}</div><button class="mx" type="button" data-close aria-label="${esc(T('close'))}">${icon('x')}</button></div>`;
const driveSummary = d => `<div class="summary"><b>${esc(d.name)}</b><small>${esc(d.place)}. ${esc(dayLabel(d.day))} at ${esc(fmtT(at(d)))}</small></div>`;

/* ================= map (MapLibre GL · OpenFreeMap vector tiles, custom styled) ================= */
const ESRI = 'https://server.arcgisonline.com/ArcGIS/rest/services/';
const OMT = 'https://tiles.openfreemap.org/planet';
const GLYPHS = 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf';
const NAME = ['coalesce', ['get', 'name:en'], ['get', 'name:latin'], ['get', 'name_int']];
const PAL = {
  dark: { bg: '#0a1122', res: '#0d1629', com: '#111c35', green: '#0b1f2b', park: '#0d2532', water: '#0a2447', waterway: '#1a4b82', minor: '#1a2745', mid: '#2b3d68', major: '#5a74b8', glow: .28,
    b1: '#1c2c55', b2: '#2b4580', b3: '#4f72c4', bflat: '#16223f', road: '#9fb0d6', halo: '#0a1122', sub: '#c7d3f0', city: SUN, mosque: SUN,
    hs: { s: '#02050d', h: '#2c3e6b', a: '#0b1730' }, light: '#d6e2ff', sky: '#0b1838', horizon: '#3a4b76', fog: '#0a1122' },
  street: { bg: '#f4f1ea', res: '#efebe2', com: '#f3e6d6', green: '#d7ead0', park: '#c6e4bd', water: '#a6d3f2', waterway: '#8cc2e8', minor: '#ffffff', mid: '#fff4d8', major: '#c7d2f2', glow: 0,
    b1: '#e6dfd1', b2: '#d8ccb8', b3: '#c3b398', bflat: '#e5ddcf', road: '#4b5878', halo: '#ffffff', sub: '#5b6b93', city: '#1e2a4a', mosque: '#a86f10',
    hs: { s: '#5f6b7a', h: '#ffffff', a: '#c9d3c0' }, light: '#ffffff', sky: '#a9c8ef', horizon: '#eaf1fb', fog: '#f4f1ea' }
};
const inList = (k, arr) => ['in', ['get', k], ['literal', arr]];
const W = (a, b, c) => ['interpolate', ['exponential', 1.5], ['zoom'], 11, a, 16, b, 19, c];
const TERRARIUM = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png';
const demSrc = () => ({ type: 'raster-dem', tiles: [TERRARIUM], encoding: 'terrarium', tileSize: 256, maxzoom: 14, attribution: 'Terrain: Mapzen / AWS Open Data' });
// Most buildings in Islamabad carry no height tag, so give untagged ones a believable 2–5 storey spread.
const BH = ['max', ['*', ['coalesce', ['get', 'render_height'], 0], 1.3], ['+', 7, ['*', 1.7, ['%', ['to-number', ['coalesce', ['id'], 0], 0], 9]]]];
function vecStyle(p) {
  const S = 'omt';
  return { version: 8, glyphs: GLYPHS,
    light: { anchor: 'viewport', color: p.light, intensity: .28, position: [1.4, 210, 35] },
    sources: { omt: { type: 'vector', url: OMT, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> · <a href="https://openfreemap.org">OpenFreeMap</a>' }, dem: demSrc(), demh: demSrc() },
    layers: [
      { id: 'bg', type: 'background', paint: { 'background-color': p.bg } },
      { id: 'res', type: 'fill', source: S, 'source-layer': 'landuse', filter: inList('class', ['residential', 'suburb', 'neighbourhood']), paint: { 'fill-color': p.res } },
      { id: 'com', type: 'fill', source: S, 'source-layer': 'landuse', filter: inList('class', ['commercial', 'retail', 'industrial']), paint: { 'fill-color': p.com } },
      { id: 'green', type: 'fill', source: S, 'source-layer': 'landcover', filter: inList('class', ['wood', 'grass', 'farmland', 'scrub', 'forest']), paint: { 'fill-color': p.green, 'fill-opacity': .9 } },
      { id: 'park', type: 'fill', source: S, 'source-layer': 'park', paint: { 'fill-color': p.park, 'fill-opacity': .85 } },
      { id: 'hills', type: 'hillshade', source: 'demh', paint: { 'hillshade-shadow-color': p.hs.s, 'hillshade-highlight-color': p.hs.h, 'hillshade-accent-color': p.hs.a, 'hillshade-exaggeration': .55, 'hillshade-illumination-direction': 315 } },
      { id: 'water', type: 'fill', source: S, 'source-layer': 'water', paint: { 'fill-color': p.water } },
      { id: 'waterway', type: 'line', source: S, 'source-layer': 'waterway', paint: { 'line-color': p.waterway, 'line-width': 1.2 } },
      { id: 'b-flat', type: 'fill', source: S, 'source-layer': 'building', minzoom: 13, maxzoom: 13.6, paint: { 'fill-color': p.bflat, 'fill-opacity': .85 } },
      { id: 'r-minor', type: 'line', source: S, 'source-layer': 'transportation', minzoom: 12, filter: inList('class', ['minor', 'service', 'track']), layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': p.minor, 'line-width': W(.4, 3.5, 14) } },
      { id: 'r-mid', type: 'line', source: S, 'source-layer': 'transportation', filter: inList('class', ['secondary', 'tertiary']), layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': p.mid, 'line-width': W(.8, 6, 20) } },
      { id: 'r-glow', type: 'line', source: S, 'source-layer': 'transportation', filter: inList('class', ['primary', 'trunk', 'motorway']), layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': p.major, 'line-width': W(5, 20, 44), 'line-blur': 8, 'line-opacity': p.glow } },
      { id: 'r-major', type: 'line', source: S, 'source-layer': 'transportation', filter: inList('class', ['primary', 'trunk', 'motorway']), layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': p.major, 'line-width': W(1.2, 7.5, 24), 'line-opacity': .92 } },
      { id: 'b-3d', type: 'fill-extrusion', source: S, 'source-layer': 'building', minzoom: 13.6, paint: {
        'fill-extrusion-color': ['interpolate', ['linear'], BH, 6, p.b1, 16, p.b2, 40, p.b3],
        'fill-extrusion-height': ['interpolate', ['linear'], ['zoom'], 13.6, 0, 14.3, BH],
        'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0], 'fill-extrusion-opacity': .92, 'fill-extrusion-vertical-gradient': true } },
      { id: 'l-road', type: 'symbol', source: S, 'source-layer': 'transportation_name', minzoom: 13.4, filter: inList('class', ['primary', 'secondary', 'trunk', 'motorway']),
        layout: { 'symbol-placement': 'line', 'symbol-spacing': 420, 'text-field': NAME, 'text-font': ['Noto Sans Regular'], 'text-size': 11.5, 'text-letter-spacing': .04 }, paint: { 'text-color': p.road, 'text-halo-color': p.halo, 'text-halo-width': 1.6 } },
      { id: 'l-mosque', type: 'symbol', source: S, 'source-layer': 'poi', minzoom: 15, filter: ['==', ['get', 'subclass'], 'mosque'],
        layout: { 'text-field': NAME, 'text-font': ['Noto Sans Bold'], 'text-size': 11, 'text-max-width': 8 }, paint: { 'text-color': p.mosque, 'text-halo-color': p.halo, 'text-halo-width': 1.6 } },
      { id: 'l-sub', type: 'symbol', source: S, 'source-layer': 'place', minzoom: 11.5, filter: inList('class', ['suburb', 'neighbourhood', 'quarter']),
        layout: { 'text-field': NAME, 'text-font': ['Noto Sans Bold'], 'text-size': ['interpolate', ['linear'], ['zoom'], 12, 11, 16, 15], 'text-transform': 'uppercase', 'text-letter-spacing': .18, 'text-max-width': 7 },
        paint: { 'text-color': p.sub, 'text-opacity': .8, 'text-halo-color': p.halo, 'text-halo-width': 1.6 } },
      { id: 'l-city', type: 'symbol', source: S, 'source-layer': 'place', maxzoom: 13, filter: ['==', ['get', 'class'], 'city'],
        layout: { 'text-field': NAME, 'text-font': ['Noto Sans Bold'], 'text-size': 20, 'text-transform': 'uppercase', 'text-letter-spacing': .35 }, paint: { 'text-color': p.city, 'text-halo-color': p.halo, 'text-halo-width': 2 } }
    ] };
}
function satStyle() {
  const r = (p, o = {}) => ({ type: 'raster', tiles: [`${ESRI}${p}/MapServer/tile/{z}/{y}/{x}`], tileSize: 256, maxzoom: 19, ...o });
  return { version: 8, glyphs: GLYPHS,
    sources: { sat: r('World_Imagery', { attribution: 'Imagery © Esri, Maxar, Earthstar Geographics' }), rd: r('Reference/World_Transportation'), lb: r('Reference/World_Boundaries_and_Places'), dem: demSrc() },
    layers: [{ id: 'sat', type: 'raster', source: 'sat', paint: { 'raster-saturation': -.1, 'raster-contrast': .08 } }, { id: 'rd', type: 'raster', source: 'rd', paint: { 'raster-opacity': .6 } }, { id: 'lb', type: 'raster', source: 'lb' }] };
}
const styleFor = k => k === 'sat' ? satStyle() : vecStyle(PAL[k] || PAL.dark);
const tiltOn = () => st.tilt !== false;
// The engine stops drawing for good if terrain changes halfway through a camera move,
// so moves wait for the style, and a terrain change always ends the current move first.
let camWait = null;
function moveCam(fn) { if (!map) return; if (styleReady) fn(); else camWait = fn; }
/* Frame-time tuning for the pinned engine version (MapLibre 4.7.1). On 3D terrain it looks up the same elevation tile
   hundreds of times per frame, and rebuilds the tile list on every frame of a camera move.
   Here a lookup is remembered within one frame, and the list is rebuilt every other frame while moving. */
function tuneEngine() {
  const t = map.terrain, sty = map.style; let turn = 0;
  if (sty && sty._updateSources && !sty._tuned) {
    sty._tuned = true; const run = sty._updateSources;
    sty._updateSources = function (tr) { turn ^= 1; if (turn && map.terrain && map.isMoving()) { map._sourcesDirty = true; return; } return run.call(this, tr); };
  }
  if (t && t.getTerrainData && t.sourceCache && t.sourceCache.update && !t._tuned) {
    t._tuned = true; const memo = new Map(), get = t.getTerrainData, upd = t.sourceCache.update;
    t.getTerrainData = function (id) { let r = memo.get(id.key); if (!r) memo.set(id.key, r = get.call(this, id)); return r; };
    t.sourceCache.update = function (...a) { memo.clear(); const r = upd.apply(this, a); memo.clear(); return r; };
  }
}
function applyTerrain() {
  if (!map || !styleReady) return;
  map.stop();
  flat = view() === 'drive'; // street view: flat ground, buildings up
  try { map.setTerrain(tiltOn() && !flat ? { source: 'dem', exaggeration: 1.5 } : null); } catch (e) { /* style without dem */ }
  tuneEngine();
  const p = PAL[st.layer] || PAL.dark;
  try { if (map.setSky) map.setSky({ 'sky-color': p.sky, 'horizon-color': p.horizon, 'fog-color': p.fog, 'sky-horizon-blend': .6, 'horizon-fog-blend': .7, 'fog-ground-blend': .35, 'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 1, 12, 0] }); } catch (e) { /* older engine */ }
}

let map, markers = new Map(), carMark = null, routeMarks = [], flow = [], meMarker, popup, popupFor = null, suppressClose = false, styleReady = false;
const cityBounds = () => [[CITY.lng - .9, CITY.lat - .65], [CITY.lng + .9, CITY.lat + .65]];
function addOverlays() {
  if (map.getSource('routes')) return;
  map._solid = undefined;
  // service-area rings (draped on terrain, under the 3D buildings)
  map.addSource('rings', { type: 'geojson', maxzoom: 12, data: { type: 'FeatureCollection', features: [] } });
  const first = map.getStyle().layers.find(l => l.type === 'fill-extrusion' || l.type === 'symbol'), below = first && first.id;
  map.addLayer({ id: 'ring-fill', type: 'fill', source: 'rings', paint: { 'fill-color': ['get', 'c'], 'fill-opacity': ['case', ['get', 'on'], .11, .06] } }, below);
  map.addLayer({ id: 'ring-glow', type: 'line', source: 'rings', filter: ['get', 'on'], paint: { 'line-color': ['get', 'c'], 'line-width': 10, 'line-blur': 8, 'line-opacity': .5 } }, below);
  map.addLayer({ id: 'ring-line', type: 'line', source: 'rings', paint: { 'line-color': ['get', 'c'], 'line-width': ['case', ['get', 'on'], 2.6, 1.3], 'line-opacity': ['case', ['get', 'on'], 1, .6], 'line-dasharray': [2, 1.6] } }, below);
  map.addSource('routes', { type: 'geojson', maxzoom: 13, data: { type: 'FeatureCollection', features: [] } });
  map.addLayer({ id: 'route-glow', type: 'line', source: 'routes', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': ['get', 'c'], 'line-width': 14, 'line-blur': 8, 'line-opacity': ['*', .28, ['coalesce', ['get', 'o'], 1]] } }, below);
  map.addLayer({ id: 'route-base', type: 'line', source: 'routes', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#060914', 'line-width': 8, 'line-opacity': ['*', .85, ['coalesce', ['get', 'o'], 1]] } }, below);
  map.addLayer({ id: 'route-line', type: 'line', source: 'routes', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': ['get', 'c'], 'line-width': 5, 'line-opacity': ['coalesce', ['get', 'o'], 1], 'line-dasharray': [1, 1.7] } }, below);
}
// A dot travels each suggested route to show which way the meals go. It moves as its own small layer,
// so the 3D map underneath never has to redraw for it.
let mapSeen = false;
function runFlow() {
  if (matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  const f = t => {
    if (mapSeen && flow.length && !document.hidden) for (const x of flow) {
      const p = ((t - x.t0) % 4200) / 3400, e = p < .5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2;
      x.dot.style.opacity = p < 1 ? Math.min(1, p * 12, (1 - p) * 12) : 0;
      if (p < 1) x.m.setLngLat(along(x.a, x.b, e));
    }
    requestAnimationFrame(f);
  };
  requestAnimationFrame(f);
}
// Pins never hide behind hills here, so skip the engine's per-pin depth read-back: it stalls the GPU while panning.
function pin(el, anchor, o = {}) {
  const m = new maplibregl.Marker({ element: el, anchor, opacityWhenCovered: '1', ...o });
  if (m._updateOpacity) m._updateOpacity = () => {};
  return m;
}
function initMap() {
  map = new maplibregl.Map({ container: 'map', style: styleFor(st.layer), center: [CITY.lng, CITY.lat], zoom: 12.6, pitch: tiltOn() ? 55 : 0, bearing: tiltOn() ? -18 : 0, maxPitch: 75,
    maxBounds: cityBounds(), attributionControl: false, dragRotate: true, cooperativeGestures: phone(), fadeDuration: 200, trackResize: false, pixelRatio: Math.min(devicePixelRatio || 1, phone() ? 2 : 1), maxTileCacheSize: 400 });
  map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'bottom-right');
  map.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-right');
  map.on('style.load', () => { styleReady = true; addOverlays(); applyTerrain(); drawRoutes(); drawRings(); if (camWait) { const f = camWait; camWait = null; f(); } });
  const shut = () => $$('.maplibregl-ctrl-attrib').forEach(e => { e.classList.remove('maplibregl-compact-show'); e.removeAttribute('open'); });
  map.on('load', shut); map.on('resize', () => setTimeout(shut, 0)); map.once('idle', shut);
  // credits stay folded until the user taps the (i) button themselves
  map.getContainer().addEventListener('click', e => { const b = e.target.closest('.maplibregl-ctrl-attrib-button'); if (b) b.parentElement.toggleAttribute('data-user'); });
  popup = new maplibregl.Popup({ className: 'pp', offset: { bottom: [0, -58], top: [0, 6], left: [14, -30], right: [-14, -30] }, maxWidth: '320px', closeButton: true, focusAfterOpen: false });
  popup.on('close', () => { if (suppressClose) return; if (popupFor && st.sel === popupFor) { st.sel = null; popupFor = null; renderMarkers(); renderList(); } });
  let low = null; const zc = () => { const l = map.getZoom() < 14; if (l !== low) { low = l; map.getContainer().classList.toggle('lowzoom', l); } };
  map.on('zoom', zc); zc();
  ['dragstart', 'rotatestart', 'wheel', 'zoomstart'].forEach(k => map.on(k, e => { if (e.originalEvent && driving() && follow) { follow = false; renderNav(); } }));
  new IntersectionObserver(e => { mapSeen = e[0].isIntersecting; }, { threshold: .15 }).observe($('#shell'));
  runFlow();
  if (st.me) drawMe();
}
// The map keeps its drawing buffer while another tab is open; only a real size change rebuilds it.
let mapSize = '';
function fitMapBox() { if (!map) return; const c = map.getContainer(), k = c.clientWidth + 'x' + c.clientHeight; if (c.clientWidth && k !== mapSize) { mapSize = k; map.resize(); } }
addEventListener('resize', () => requestAnimationFrame(fitMapBox));
function setLayer(k) {
  if (k === st.layer) return;
  st.layer = k; save(); renderLayers(); styleReady = false; map.stop();
  map.setStyle(styleFor(k));
}
function setTilt() {
  st.tilt = st.tilt === false; save(); renderLayers(); applyTerrain();
  moveCam(() => map.easeTo(st.tilt ? { pitch: 55, bearing: -18, duration: 1200, essential: true } : { pitch: 0, bearing: 0, duration: 900, essential: true }));
}
// how much of the map the floating panel covers (desktop only)
const phone = () => matchMedia('(max-width:820px)').matches;
const panelPad = () => { const pn = document.getElementById(view() === 'drive' ? 'dpanel' : 'panel'); return pn && getComputedStyle(pn).position === 'absolute' ? pn.offsetWidth : 0; };
// zoom that frames a drive's whole service area
const ringZoom = d => { const h = map.getContainer().clientHeight || 700, mpp = 2 * radiusOf(d) * 1000 / (h * .62); return clamp(Math.log2(156543.03 * Math.cos(d.lat * Math.PI / 180) / mpp) - (tiltOn() ? .6 : 0), 13.4, 15.8); };
const panelOffset = () => { const w = panelPad() / 2; return document.documentElement.dir === 'rtl' ? -w : w; };
function markerHTML(d, o = {}) {
  const s = o.s || status(d), on = !o.s && st.sel === d.id;
  return `<div class="mk ${s}${on ? ' on' : ''}${o.lean || ''}" style="--c:${COL[s]}"><div class="mk-b"><span class="mi">${icon(ICON[s])}</span><span class="mk-t"><b>${esc(on ? trunc(d.name, 26) : d.sector)}</b><small>${esc(o.sub || pinStat(d))}</small></span></div><div class="mk-tail"></div><div class="mk-dot"></div></div>`;
}
function renderMarkers() {
  if (!map) return;
  const j = view() === 'drive' ? job() : null, want = new Map();
  if (view() === 'drive') { if (j) { want.set(j.f.id, { d: j.f, o: { s: 'share', sub: `Pick up ${j.h.meals}` } }); want.set(j.t.id, { d: j.t, o: { s: 'need', sub: `Drop off ${j.h.meals}` } }); } }
  else { const v = visible(); v.forEach(d => { const n = v.find(x => x !== d && hav(x, d) < 1.3); want.set(d.id, { d, o: { lean: n && st.sel !== d.id ? (d.lng < n.lng ? ' l' : ' r') : '' } }); }); }
  markers.forEach((m, id) => { if (!want.has(id)) { m.remove(); markers.delete(id); } });
  want.forEach(({ d, o }, id) => {
    const html = markerHTML(d, o); let m = markers.get(id);
    if (!m) {
      const el = document.createElement('button'); el.type = 'button'; el.className = 'mkw';
      el.addEventListener('click', e => { e.stopPropagation(); if (view() !== 'drive') select(id, 'map'); });
      m = pin(el, 'bottom').setLngLat([d.lng, d.lat]).addTo(map); markers.set(id, m);
    }
    const el = m.getElement();
    if (m._html !== html) { m._html = html; el.innerHTML = html; el.setAttribute('aria-label', `${d.name}, ${o.sub || pinStat(d)}`); }
    el.style.zIndex = st.sel === id ? 30 : status(d) === 'need' ? 20 : 10;
    const ll = m.getLngLat(); if (ll.lng !== d.lng || ll.lat !== d.lat) m.setLngLat([d.lng, d.lat]);
  });
  drawRings();
}
let ringLbl = null;
function drawRings() {
  if (!map) return;
  const v = view() === 'drive' ? [] : visible().filter(d => !ended(d));
  const feats = v.map(d => ({ type: 'Feature', properties: { c: COL[status(d)], on: st.sel === d.id }, geometry: { type: 'Polygon', coordinates: [circle(d.lat, d.lng, radiusOf(d))] } }));
  feats.sort((a, b) => a.properties.on - b.properties.on);
  if (styleReady && map.getSource('rings')) map.getSource('rings').setData({ type: 'FeatureCollection', features: feats });
  if (ringLbl) { ringLbl.remove(); ringLbl = null; }
  const d = view() !== 'drive' && st.sel && byId(st.sel);
  if (d && !ended(d)) {
    const el = document.createElement('div'); el.className = 'rlbl'; el.style.setProperty('--c', COL[status(d)]);
    el.textContent = `Serves ${radiusOf(d)} km around`;
    ringLbl = pin(el, 'top').setLngLat([d.lng, d.lat - radiusOf(d) / 110.574]).addTo(map);
  }
}
function drawRoutes() {
  if (!map) return;
  routeMarks.forEach(m => m.remove()); routeMarks = []; flow.forEach(x => x.m.remove()); flow = [];
  const feats = [], line = (coords, c, o = 1) => feats.push({ type: 'Feature', properties: { c, o }, geometry: { type: 'LineString', coordinates: coords.map(([la, ln]) => [ln, la]) } });
  const path = (a, b) => { const r = getRoute(a, b); return r ? r.c : [[a.lat, a.lng], [b.lat, b.lng]]; };
  if (view() === 'drive') {
    const j = job();
    if (j) { const second = j.h.step >= 2; const one = j.h.step === 0; if (j.h.step !== 1) line(path(j.f, j.t), SUN); else line(path(j.f, j.t), SUN, .35); if (one || j.h.step === 1) line(path(j.s, j.f), COL.share); }
  } else {
    const ids = new Set(visible().map(d => d.id));
    const list = st.when === 'past' ? [] : matches().filter(m => ids.has(m.from.id) && ids.has(m.to.id)).map(m => ({ a: m.from, b: m.to, n: m.send, live: false }))
      .concat(st.hand.filter(h => h.step < 3).map(h => ({ a: byId(h.from), b: byId(h.to), n: h.meals, live: true })).filter(x => x.a && x.b && ids.has(x.a.id) && ids.has(x.b.id)));
    for (const x of list) {
      const coords = path(x.a, x.b), mid = coords[Math.floor(coords.length / 2)], el = document.createElement('div');
      line(coords, x.live ? COL.cov : SUN);
      el.className = 'rt' + (x.live ? ' live' : ''); el.textContent = `${x.n} meals, ${trip(x.a, x.b).km.toFixed(1)} km`;
      routeMarks.push(pin(el, 'center').setLngLat([mid[1], mid[0]]).addTo(map));
      const box = document.createElement('div'), dot = document.createElement('i'); box.className = 'flow' + (x.live ? ' live' : ''); dot.style.opacity = 0; box.append(dot);
      flow.push({ a: x.a, b: x.b, dot, t0: performance.now() - flow.length * 900, m: pin(box, 'center').setLngLat([x.a.lng, x.a.lat]).addTo(map) });
    }
  }
  if (styleReady && map.getSource('routes')) { const dr = view() === 'drive'; if (map._solid !== dr) { map._solid = dr; map.setPaintProperty('route-line', 'line-dasharray', dr ? null : [1, 1.7]); map.setPaintProperty('route-line', 'line-width', dr ? 8 : 5); map.setPaintProperty('route-base', 'line-width', dr ? 13 : 8);
      if (st.layer === 'dark') { map.setPaintProperty('r-minor', 'line-color', dr ? '#2c3c66' : PAL.dark.minor); map.setPaintProperty('r-mid', 'line-color', dr ? '#3c5290' : PAL.dark.mid); } }
    map.getSource('routes').setData({ type: 'FeatureCollection', features: feats }); }
}
function popupHTML(d) {
  const past = ended(d), ex = openShare(d), sl = seatsLeft(d), hp = helpers(d);
  return `<div class="pop"><div><h4>${esc(d.name)}</h4><p>${esc(d.place)}. ${esc(dayLabel(d.day))} at ${esc(fmtT(at(d)))}</p></div>
  ${d.expected == null ? `<p>${d.prepared} meals ready. Guests not counted yet.</p>` : countBar(d)}
  <div class="acts"><a class="btn sm" href="https://www.google.com/maps/dir/?api=1&destination=${d.lat},${d.lng}" target="_blank" rel="noopener">${esc(T('directions'))}</a>
  ${past ? '' : ex > 0 ? `<button class="btn sm gold" data-act="offer" data-id="${esc(d.id)}">Send ${ex} meals</button>`
    : sl > 0 ? `<button class="btn sm gold" data-act="seat" data-id="${esc(d.id)}">${esc(T('seatBtn'))}</button>`
    : hp > 0 ? `<button class="btn sm gold" data-act="vol" data-id="${esc(d.id)}">${esc(T('helpBtn'))}</button>` : ''}</div></div>`;
}
function openPopup(d) {
  suppressClose = true;
  popup.setLngLat([d.lng, d.lat]).setHTML(popupHTML(d));
  if (!popup.isOpen()) popup.addTo(map);
  popupFor = d.id; suppressClose = false;
  const el = popup.getElement();
  if (el && !el._wired) { el._wired = true; el.addEventListener('click', e => { if (e.target.closest('[data-act]')) { e.__done = true; handleAct(e); } }); }
}
function closePopup() { suppressClose = true; popup && popup.remove(); popupFor = null; suppressClose = false; }
function fitAll(animate = true) {
  if (!map) return;
  if (!styleReady) return moveCam(() => fitAll(animate));
  if (view() === 'drive' && job()) return driving() ? followCar() : fitJob();
  const v = visible(); if (!v.length) return;
  fitMapBox();
  const b = new maplibregl.LngLatBounds(); v.forEach(d => b.extend([d.lng, d.lat]));
  const pitch = tiltOn() ? 50 : 0, bearing = tiltOn() ? -18 : 0, pad = { top: 90, bottom: 40, left: 50 + panelPad(), right: 80 };
  const cam = map.cameraForBounds(b, { padding: pad, maxZoom: 15, bearing }); if (!cam) return;
  // a tilted view leaves slack around the pins, so step in a little
  map.easeTo({ center: b.getCenter(), zoom: cam.zoom + (tiltOn() ? .35 : 0), pitch, bearing, offset: [(pad.left - pad.right) / 2, 30], duration: animate ? 1400 : 0, essential: true });
}
function fitJob() {
  if (map && !styleReady) return moveCam(fitJob);
  const j = job(); if (!map || !j) return; fitMapBox();
  const b = new maplibregl.LngLatBounds();
  [[j.s, j.f], [j.f, j.t]].forEach(([x, y]) => { const r = getRoute(x, y); (r ? r.c : [[x.lat, x.lng], [y.lat, y.lng]]).forEach(([la, ln]) => b.extend([ln, la])); });
  const c = map.cameraForBounds(b, { padding: { top: 120, bottom: 50, left: panelPad() + 90, right: 110 }, maxZoom: 15.2 }); if (!c) return;
  map.easeTo({ center: c.center, zoom: c.zoom - (tiltOn() ? .4 : 0), offset: [0, tiltOn() ? 50 : 0], pitch: tiltOn() ? 42 : 0, bearing: 0, duration: 1300, essential: true });
}
function drawMe() {
  if (!map || !st.me) return;
  if (meMarker) meMarker.remove();
  const el = document.createElement('div'); el.className = 'me-dot';
  meMarker = new maplibregl.Marker({ element: el }).setLngLat([st.me.lng, st.me.lat]).addTo(map);
}
function locate(then) {
  const b = $('[data-act=locate]'); b && b.classList.add('busy');
  if (!navigator.geolocation) { b && b.classList.remove('busy'); toast(T('locErr'), {}); return; }
  navigator.geolocation.getCurrentPosition(p => {
    b && b.classList.remove('busy');
    st.me = { lat: p.coords.latitude, lng: p.coords.longitude }; save(); drawMe();
    moveCam(() => map.flyTo({ center: [st.me.lng, st.me.lat], zoom: 14.5, duration: 1200, essential: true }));
    then && then();
  }, () => { b && b.classList.remove('busy'); toast(T('locErr'), {}); if (st.sort === 'near') { st.sort = 'time'; renderPanel(); } }, { enableHighAccuracy: true, timeout: 10000 });
}

/* ================= explore ================= */
function visible() {
  const today = dayStart(now()), q = st.q.trim().toLowerCase();
  let v = st.drives.filter(d => st.when === 'all' || (st.when === 'up' && !ended(d)) || (st.when === 'past' && ended(d)) ||
    (st.when === 'today' && dayStart(d.day) === today) || (st.when === 'tom' && dayStart(d.day) === today + DAY));
  const f = st.filter;
  if (f === 'seats') v = v.filter(d => !ended(d) && seatsLeft(d) > 0);
  else if (f === 'help') v = v.filter(d => !ended(d) && helpers(d) > 0);
  else if (f !== 'all') v = v.filter(d => status(d) === f);
  if (q) v = v.filter(d => (d.name + ' ' + d.place + ' ' + d.sector).toLowerCase().includes(q));
  if (st.sort === 'near' && st.me) v.sort((a, b) => hav(st.me, a) - hav(st.me, b));
  else if (st.sort === 'need') v.sort((a, b) => (ended(a) - ended(b)) || need(b) - need(a));
  else v.sort((a, b) => (ended(a) - ended(b)) || at(a) - at(b) || need(b) - need(a));
  return v;
}
function statHTML(d) {
  const s = status(d), c = `style="--c:${COL[s]}"`;
  if (s === 'need') return `<span class="d-s" ${c}><b>${openNeed(d) || need(d)}</b>${openNeed(d) ? 'short' : 'on the way'}</span>`;
  if (s === 'share') return `<span class="d-s" ${c}><b>${openShare(d)}</b>extra</span>`;
  return `<span class="d-s" ${c}>${esc(pinStat(d))}</span>`;
}
function covBar(d) {
  if (d.expected == null) return '';
  const tot = Math.max(d.expected, d.prepared), way = Math.min(need(d), pendIn(d.id));
  return `<span class="cvb"><i style="flex:${Math.min(d.prepared, d.expected)};background:#69728a"></i>${way ? `<i style="flex:${way};background:${SUN}"></i>` : ''}${d.share ? `<i style="flex:${d.share};background:${COL.share}"></i>` : ''}<i style="flex:${Math.max(0, tot - Math.min(d.prepared, d.expected) - way - d.share)}"></i></span>`;
}
function driveHTML(d) {
  const on = st.sel === d.id, past = ended(d), sl = seatsLeft(d), hp = helpers(d), ex = openShare(d);
  const line = d.expected == null ? `${d.prepared} meals ready` : `${d.prepared} packed, ${d.expected} guests`;
  return `<article class="drive${on ? ' on' : ''}${past ? ' past' : ''}" id="d-${esc(d.id)}">
  <button class="dh" data-act="sel" data-id="${esc(d.id)}" aria-expanded="${on}">
    <span><strong>${esc(d.name)}</strong><small>${esc(line)}${dayStart(d.day) !== dayStart(now()) ? `, ${esc(dayLabel(d.day).toLowerCase())}` : ''}${st.me ? `, ${hav(st.me, d).toFixed(1)} km away` : ''}</small></span>${statHTML(d)}${covBar(d)}
  </button>
  ${on ? `<div class="dd">${d.note ? `<p class="note">${esc(d.note)}</p>` : ''}
    <p class="meta">${esc(d.place)}. Iftar at ${esc(fmtT(at(d)))}. Counted ${esc(ago(d.updated))}${d.host ? ` by ${esc(d.host)}` : ''}.${sl > 0 ? ` ${sl} guest seats open.` : ''}${hp > 0 ? ` ${hp} helpers needed.` : ''}</p>
    <div class="acts">${past ? '' : `${ex > 0 ? `<button class="btn sm gold" data-act="offer" data-id="${esc(d.id)}">Send ${ex} meals</button>` : ''}
      ${sl > 0 ? `<button class="btn sm${ex > 0 ? '' : ' gold'}" data-act="seat" data-id="${esc(d.id)}">${esc(T('seatBtn'))}</button>` : ''}
      ${hp > 0 ? `<button class="btn sm" data-act="vol" data-id="${esc(d.id)}">${esc(T('helpBtn'))}</button>` : ''}
      <button class="btn sm" data-act="edit" data-id="${esc(d.id)}">${esc(T('edit'))}</button>`}
      <a class="btn sm" href="https://www.google.com/maps/dir/?api=1&destination=${d.lat},${d.lng}" target="_blank" rel="noopener">${esc(T('directions'))}</a></div></div>` : ''}
  </article>`;
}
// only touch the page when the markup really changed
const setHTML = (el, html) => { if (el && el._h !== html) { el._h = html; el.innerHTML = html; return true; } return false; };
function renderChips() {
  const ups = upcoming(), cnt = k => ups.filter(d => k === 'seats' ? seatsLeft(d) > 0 : status(d) === k).length;
  const short = ups.reduce((a, d) => a + openNeed(d), 0), extra = ups.reduce((a, d) => a + openShare(d), 0);
  $('#pTitle').textContent = `Tonight in ${CITY.name}`;
  $('#pSum').textContent = switching ? 'Finding mosques and community spaces…' : `${short} meals short, ${extra} extra nearby.`;
  setHTML($('#chips'), [['all', 'All', ups.length], ['need', 'Short', cnt('need')], ['share', 'Extra', cnt('share')], ['seats', 'Seats', cnt('seats')]]
    .map(([k, l, n]) => `<button class="seg" aria-pressed="${st.filter === k}" data-act="filter" data-k="${k}">${l} <b>${n}</b></button>`).join(''));
  setHTML($('#when'), [['up', 'wUp'], ['today', 'wToday'], ['tom', 'wTom'], ['past', 'wPast'], ['all', 'wAll']].map(([k, l]) => `<option value="${k}"${st.when === k ? ' selected' : ''}>${esc(T(l))}</option>`).join(''));
  setHTML($('#sort'), [['time', 'sTime'], ['near', 'sNear'], ['need', 'sNeedS']].map(([k, l]) => `<option value="${k}"${st.sort === k ? ' selected' : ''}>${esc(T(l))}</option>`).join(''));
}
function renderMatches() {
  const show = !switching && st.when !== 'past' && ['all', 'need', 'share'].includes(st.filter) && !st.q, ms = show ? matches() : [];
  setHTML($('#matches'), ms.length ? `<div class="mbox"><h3>Ready to send</h3><p>Every one of these arrives before maghrib.</p>${ms.map(m => `<div class="mrow"><b>${m.send}</b><div><strong>${esc(m.from.name)}</strong><strong>to ${esc(m.to.name)}</strong><small>${esc(legLabel(m.from, m.to))}. Arrives ${esc(fmtT(m.plan.arr))}.</small></div><button class="btn xs" data-act="hand" data-f="${esc(m.from.id)}" data-t="${esc(m.to.id)}" data-n="${m.send}" aria-label="Send ${m.send} meals from ${esc(m.from.name)} to ${esc(m.to.name)}">Send</button></div>`).join('')}${tooLate(ms).map(x => `<div class="mrow late"><b>${x.has}</b><div><strong>${esc(x.from.name)}</strong><small>${esc(lateWhy(x))}</small></div><span>Too late</span></div>`).join('')}</div>` : '');
}
function renderList() {
  const v = visible();
  setHTML($('#list'), switching ? '<div class="skel"><i></i><i></i></div>'.repeat(5)
    : v.length ? v.map(driveHTML).join('') : `<div class="empty"><b>${esc(T('none'))}</b><button class="btn sm" data-act="clear">${esc(T('noneB'))}</button></div>`);
}
function renderLayers() {
  const L3 = [['dark', 'layDark', '#2d3f6e'], ['street', 'layStreet', '#dfe6cf'], ['sat', 'laySat', '#5a6347']];
  setHTML($('#layers'), L3.map(([k, l, c]) => `<button data-act="layer" data-k="${k}" aria-pressed="${st.layer === k}"><i class="sw" style="background:${c}"></i><span>${esc(T(l))}</span></button>`).join('') +
    `<span class="lsep"></span><button data-act="tilt" aria-pressed="${st.tilt !== false}" title="3D">${icon('cube')}<span>3D</span></button>`);
  setHTML($('#legend'), [['need', 'lgNeed'], ['share', 'lgShare'], ['cov', 'lgCov'], ['unk', 'lgUnk']].map(([k, l]) => `<button style="--c:${COL[k]}" data-act="lgf" data-k="${k}" aria-pressed="${st.filter === k}"><i></i>${esc(T(l))}</button>`).join(''));
}
function renderPanel() { renderChips(); renderMatches(); renderList(); renderMarkers(); drawRoutes(); }
function select(id, src) {
  const d = byId(id);
  if (src === 'list' && st.sel === id) { st.sel = null; renderList(); renderMarkers(); closePopup(); return; }
  st.sel = id; renderList(); renderMarkers();
  if (!map || !d) return;
  if (src === 'list' && phone()) $('#shell').scrollIntoView({ behavior: 'smooth' }); // the map sits above the list on a phone
  if (src === 'map' && !phone()) { const el = document.getElementById('d-' + id); if (el) $('#pscroll').scrollTo({ top: el.offsetTop - 8, behavior: 'smooth' }); }
  moveCam(() => map.flyTo({ center: [d.lng, d.lat], zoom: ringZoom(d), offset: [panelOffset(), 30], pitch: tiltOn() ? 55 : 0, duration: 1500, essential: true }));
  openPopup(d);
}

/* ================= header and landing ================= */
function renderClock() {
  const t = now(), m = maghrib(t);
  setHTML($('#clock'), `<b>${esc(CITY.name)}</b><span>${esc(fmtT(t))}</span>`);
  $('#clock').title = `${simOn() ? 'Simulated time' : 'Local time'} in ${CITY.name}. Change city`;
  // the sun meets the ridge at maghrib
  const left = (m - t) / MIN; $('#sun').style.setProperty('--sy', (left < 0 ? 66 : clamp(60.5 - left * .08, 12, 60.5)) + '%');
  const wx = st.wx && st.wx.city === CITY.id ? `, ${Math.round(st.wx.t)}° and ${wxText(st.wx.code).toLowerCase()}` : '';
  if (!$('#cdN')) $('#cd').innerHTML = '<p id="cdL"></p><div class="cd-n" id="cdN"></div><p id="cdS"></p><button class="linkb" data-act="sim" id="cdM"></button>';
  const nm = t > m + 30 * MIN ? maghrib(t + DAY) : m;
  $('#cdS').textContent = `Sunset ${fmtT(nm)} in ${CITY.name}${wx}`;
  $('#cdM').textContent = simOn() ? 'Simulated evening. Use real time' : 'Real time. Show a sample evening';
  tick();
}
let introT0 = 0, notified = 0; const INTRO = 3400;
const p2 = n => String(n).padStart(2, '0');
function tick() {
  const el = $('#cdN'); if (!el) return;
  const t = now(), m = maghrib(t), done = t >= m && t < m + 30 * MIN;
  let ms = (t < m ? m : maghrib(t + DAY)) - t;
  if (introT0) { const q = clamp((performance.now() - introT0) / INTRO, 0, 1), e = q < .5 ? 4 * q * q * q : 1 - (-2 * q + 2) ** 3 / 2; ms = (m - fajr(t)) * (1 - e) + ms * e; if (q >= 1) introT0 = 0; }
  const sec = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(sec / 3600), mi = Math.floor(sec / 60) % 60;
  el.classList.toggle('word', done);
  $('#cdL').textContent = done ? 'It’s time' : 'Maghrib in';
  el.textContent = done ? 'Break your fast' : h ? `${h}:${p2(mi)}:${p2(sec % 60)}` : `${mi}:${p2(sec % 60)}`;
  // reminder 10 minutes before iftar
  if (st.remind && !simOn() && t < m && m - t <= 10 * MIN && notified !== m) { notified = m; toast(T('remindMsg')(fmtT(m))); }
}
// Opening shot: the day passes, the sun comes down to the ridge and the clock lands on tonight.
function playIntro() {
  const hero = $('#hero');
  if (view() !== 'explore' || scrollY > 40 || document.hidden || matchMedia('(prefers-reduced-motion:reduce)').matches) return 0;
  hero.classList.add('play'); introT0 = performance.now();
  const f = () => { tick(); if (introT0) requestAnimationFrame(f); else { hero.classList.remove('play'); $$('.s-day,.l-day', hero).forEach(i => i.remove()); } };
  requestAnimationFrame(f);
  return INTRO;
}
function renderLanding() {
  const m = switching ? null : matches()[0];
  setHTML($('#strip'), !m ? `<div class="strip-in"><div class="side s"><strong>${switching ? 'Finding iftars nearby…' : 'Every iftar that can be reached tonight is covered.'}</strong></div>${simOn() && !switching ? '<button class="btn gold" data-act="reset">Restart sample evening</button>' : ''}</div>` : `<div class="strip-in">
    <div class="side s"><b>${m.spare}</b><div><strong>extra at ${esc(m.from.name)}</strong><small>${m.from.prepared} packed, ${m.from.expected} for their own guests</small></div></div>
    <div class="road"><div class="road-l"><span class="road-t">${icon('truck')}</span></div><span>${esc(legLabel(m.from, m.to))}<b>Arrives ${esc(fmtT(m.plan.arr))}, ${m.plan.early} min early</b></span></div>
    <div class="side n"><b>${m.short}</b><div><strong>short at ${esc(m.to.name)}</strong><small>${m.to.expected} guests, ${m.to.prepared} meals ready</small></div></div>
    <button class="btn gold lg" data-act="offer" data-id="${esc(m.from.id)}" data-t="${esc(m.to.id)}">Send ${m.send} meals</button></div>`);
  const how = $('#how'), late = m && tooLate()[0]; how.hidden = !m;
  if (m) setHTML(how, `<div><h2>How do you know it’s extra?</h2><p>The people on site count it. Boxes packed, minus their own guests, minus a few held back for latecomers. Only what’s left can be sent, and every count shows who made it and when.</p>${countBar(m.from)}</div>
    <div><h2>Will it get there before maghrib?</h2><p>Only nearby iftars are paired. We add up the trip to the kitchen, loading, the drive in iftar traffic and the handover. If that leaves less than ${BUFFER} minutes, the run is never offered.</p>${timeBar(m.plan, true)}${late ? `<p class="nope"><b>Turned down tonight:</b> ${late.has} extra at ${esc(late.from.name)}. ${esc(lateWhy(late))}</p>` : ''}</div>`);
}
function renderTabs() {
  const v = view(), pend = st.hand.filter(h => h.step < 3).length;
  setHTML($('#tabs'), ['explore', 'handoffs', 'volunteer', 'seats'].map(k => `<a href="#${k}"${v === k || (v === 'drive' && k === 'handoffs') ? ' aria-current="page"' : ''}>${esc(T(k))}${k === 'handoffs' && pend ? `<span class="badge">${pend}</span>` : ''}</a>`).join(''));
}
function applyI18n() {
  document.documentElement.lang = 'en'; document.documentElement.dir = 'ltr';
  $$('[data-t]').forEach(e => { const v = T(e.dataset.t); if (typeof v === 'string') e.textContent = v; });
  $$('[data-tp]').forEach(e => e.placeholder = T(e.dataset.tp));
  $$('[data-ta]').forEach(e => { e.setAttribute('aria-label', T(e.dataset.ta)); e.title = T(e.dataset.ta); });
  document.title = `Iftar Map, ${CITY.name}`;
}

/* ================= shared page head ================= */
const figs = a => `<dl class="figs">${a.map(([n, l, c]) => `<div><dt>${esc(l)}</dt><dd${c ? ` style="color:${c}"` : ''}>${n}</dd></div>`).join('')}</dl>`;
const vhead = (title, text, side) => `<header class="vhead"><div><h2>${esc(title)}</h2><p>${esc(text)}</p></div>${side}</header>`;
const emptyBox = (title, text) => `<div class="empty" style="padding-left:0"><b>${esc(title)}</b>${text ? `<span>${esc(text)}</span>` : ''}</div>`;
const roleSwitch = () => `<nav class="roles" aria-label="Who are you?"><a href="#handoffs"${view() === 'handoffs' ? ' aria-current="page"' : ''}>Organizer</a><a href="#drive"${view() === 'drive' ? ' aria-current="page"' : ''}>Driver${view() !== 'drive' && st.hand.some(h => h.step === 0) ? `<span class="badge">${st.hand.filter(h => h.step === 0).length}</span>` : ''}</a></nav>`;

/* ================= deliveries: one shared job, two roles =================
   step 0 driver requested, 1 accepted, 2 picked up, 3 received.
   Every change reads the latest copy first, then saves; other open tabs hear about it through the storage event. */
const DATA = ['drives', 'hand', 'claims', 'resv'];
const pull = () => { const d = loadCity(CITY.id); if (d) DATA.forEach(k => { if (d[k]) st[k] = d[k]; }); };
const findRun = id => { pull(); return st.hand.find(h => h.id === id); };
let me; try { me = JSON.parse(sessionStorage.getItem('iftarmap.me')); } catch (e) { /* ignore */ }
if (!me) me = { id: uid(), name: 'Amina', cap: 60, seen: [] };
const saveMe = () => { try { sessionStorage.setItem('iftarmap.me', JSON.stringify(me)); } catch (e) { /* ignore */ } };
saveMe();

const legP = h => h.leg ? clamp((Date.now() - h.leg.t0) / h.leg.dur, 0, 1) : 0;
const legOn = h => !!h.leg && h.step > 0 && h.step < 3 && legP(h) < 1;
const atKitchen = h => h.step === 1 && !legOn(h), atDoor = h => h.step === 2 && (h.arrived || (h.leg && h.leg.k === 2 && !legOn(h)));
const driverName = h => h.driver ? h.driver.name : 'The driver';

function startHandoff(from, to, n) {
  pull(); const f = byId(from), t = byId(to); if (!f || !t) return;
  n = Math.min(n, openShare(f), openNeed(t)); if (n < 1) { toast('Those meals are already on their way.'); refresh(); return; }
  const h = { id: uid(), from, to, meals: n, step: 0, t: [now()] };
  st.hand.push(h); save(); closePopup(); st.sel = null;
  if (view() !== 'handoffs') go('handoffs'); else refresh();
  scrollTo({ top: 0, behavior: 'smooth' });
  toast(`Driver requested for ${n} meals`, { undo: () => { const x = findRun(h.id); if (x && x.step === 0) { st.hand = st.hand.filter(y => y.id !== h.id); save(); refresh(); } } });
}
const LEG1 = 13000, LEG2 = 15000; // how long the sample drives take on screen
function acceptRun(id) {
  const h = findRun(id), name = ($('#dName') ? $('#dName').value : me.name).trim(), cap = Math.round(+($('#dCap') ? $('#dCap').value : me.cap)) || 0;
  if (!h || h.step !== 0) { toast('Another driver already took this delivery.'); refresh(); return; }
  if (!name) { $('#dErr').textContent = 'Add your name so the kitchen knows who to expect.'; $('#dName').focus(); return; }
  if (cap < h.meals) { $('#dErr').textContent = `This delivery needs room for ${h.meals} boxes.`; return; }
  me.name = name; me.cap = cap; saveMe();
  const f = byId(h.from), t = byId(h.to), s = startPoint(f, t), pl = planRun(f, t, driveMin(s, f));
  if (!pl.ok) { $('#dErr').textContent = 'This would arrive too close to maghrib from where you are.'; return; }
  h.driver = { id: me.id, name, start: s }; h.step = 1; h.t[1] = now(); h.plan = { pick: pl.pick, arr: pl.arr, by: pl.by };
  if (simOn()) { h.leg = { k: 1, t0: Date.now(), dur: LEG1 }; warpTo(pl.pick, LEG1); }
  follow = true; camRig = null; save(); refresh(); pump();
}
function pickRun(id) {
  const h = findRun(id); if (!h || h.step !== 1) return refresh();
  h.step = 2; h.t[2] = now(); const arr = now() + (LOAD + driveMin(byId(h.from), byId(h.to))) * MIN; h.plan.arr = arr;
  if (simOn()) { h.leg = { k: 2, t0: Date.now(), dur: LEG2 }; warpTo(arr, LEG2); } else h.leg = null;
  follow = true; camRig = null; save(); refresh(); pump();
}
function arriveRun(id) { const h = findRun(id); if (!h || h.step !== 2) return refresh(); h.arrived = now(); save(); refresh(); }
function dropRun(id) { const h = findRun(id); if (!h || h.step !== 1) return refresh(); h.step = 0; h.t.length = 1; h.driver = h.leg = h.plan = null; if (simOn() && clk.warp) warpTo(now(), 1); save(); refresh(); toast('Delivery is open to other drivers again'); }
function receiveRun(id, n) {
  const h = findRun(id); if (!h || h.step !== 2) return refresh();
  n = clamp(Math.round(n), 0, h.meals); const f = byId(h.from), t = byId(h.to);
  h.step = 3; h.got = n; h.t[3] = now();
  f.share = Math.max(0, f.share - h.meals); f.prepared = Math.max(0, f.prepared - h.meals); f.updated = now();
  t.prepared += n; t.received = (t.received || 0) + n; t.updated = now();
  save(); refresh();
}

// While a leg is being driven, both tabs read progress from the clock and move by transform only.
let pumping = false;
function pump() {
  if (pumping || !st.hand.some(legOn)) return; pumping = true; let last = 0;
  const f = t => {
    const mv = st.hand.filter(legOn);
    mv.forEach(h => $$(`[data-leg="${h.id}"]`).forEach(e => e.style.setProperty('--p', legP(h).toFixed(4))));
    placeCar(t);
    if (t - last > 120) { last = t; const c = $('#clock span'), v = fmtT(now()); if (c && c.textContent !== v) c.textContent = v; const e = $('#dEta'); if (e) e.textContent = etaText(); }
    if (mv.length) requestAnimationFrame(f); else { pumping = false; camRig = null; renderClock(); if (view() === 'drive') renderDrive(); if (view() === 'handoffs') renderHandoffs(); }
  };
  requestAnimationFrame(f);
}

/* organizer */
function runStatus(h, f, t) {
  const w = driverName(h), left = ms => Math.max(0, Math.floor((at(t) - ms) / MIN));
  if (h.step === 0) { const p = planRun(f, t); return p.ok ? `Waiting for a driver. There’s time until ${fmtT(p.latest)}.` : 'No driver can reach them before maghrib now. Cancel and use a closer kitchen.'; }
  if (h.step === 1) return legOn(h) ? `${w} is driving to ${f.name}. Pickup at ${fmtT(h.plan.pick)}.` : `${w} is at the kitchen, counting ${h.meals} boxes.`;
  if (h.step === 2) return atDoor(h) ? `${w} is at ${t.place}. Count the boxes and confirm.` : `${w} has the boxes. Arriving ${fmtT(h.plan.arr)}, ${left(h.plan.arr)} min before maghrib.`;
  return `${h.got} boxes received, ${left(h.t[3])} minutes before maghrib. ${h.got < h.meals ? `${h.meals - h.got} did not arrive, so ${need(t)} are still needed.` : need(t) ? `${need(t)} still needed.` : `${t.name} is covered.`}`;
}
function runHTML(h) {
  const f = byId(h.from), t = byId(h.to); if (!f || !t) return '';
  const pl = h.plan || planRun(f, t), time = (i, est) => h.step >= i ? fmtT(h.t[i]) : est ? `about ${fmtT(est)}` : '';
  const S = [['Requested', time(0)], [h.driver ? `${h.driver.name} accepted` : 'Driver accepts', time(1)], ['Picked up', time(2, pl.pick)], ['Received', time(3, pl.arr)]];
  const seg = i => i === 2 && h.step === 2 ? (legOn(h) ? `data-leg="${h.id}" style="--p:${legP(h)}"` : 'style="--p:1"') : i === 1 && h.step === 1 ? (legOn(h) ? `data-leg="${h.id}" style="--p:${legP(h)}"` : 'style="--p:1"') : `style="--p:${h.step > i ? 1 : 0}"`;
  const act = h.step === 0 ? `<button class="btn" data-act="hcancel" data-id="${esc(h.id)}">Cancel</button><a class="btn" href="#drive" target="_blank">Driver in new tab</a><a class="btn gold" href="#drive">Switch to driver</a>`
    : atDoor(h) ? `<div class="stepper"><button type="button" data-act="bump" data-n="-1" aria-label="One less">−</button><input id="got-${esc(h.id)}" type="number" min="0" max="${h.meals}" value="${h.meals}" aria-label="Boxes received"><button type="button" data-act="bump" data-n="1" aria-label="One more">+</button></div><button class="btn gold" data-act="receive" data-id="${esc(h.id)}">Confirm received</button>` : '';
  return `<article class="run s${h.step}"><div class="run-t"><div class="run-n">${h.step === 3 ? h.got : h.meals}</div><div><h3>${esc(f.name)} to ${esc(t.name)}</h3><p>${esc(runStatus(h, f, t))}</p></div><div class="run-a">${act}</div></div>
    <ol class="stops">${S.map(([l, x], i) => `<li class="${h.step >= i ? 'done' : ''}">${i < 3 ? `<i ${seg(i)}></i>` : ''}<b>${esc(l)}</b>${esc(x)}</li>`).join('')}</ol></article>`;
}
/* ---------- giving: live food campaigns from LaunchGood, through api/campaigns.js ---------- */
const CC = { Pakistan: 'PK', 'United Arab Emirates': 'AE', 'Saudi Arabia': 'SA', 'Türkiye': 'TR', Egypt: 'EG', 'United Kingdom': 'GB', 'United States': 'US', Canada: 'CA', Indonesia: 'ID', Malaysia: 'MY', Bangladesh: 'BD', Australia: 'AU', India: 'IN' };
const giving = {};
function loadGiving() {
  const k = CC[CITY.country] || ''; if (giving[k]) return giving[k].list; giving[k] = { list: [] };
  fetch(`api/campaigns?country=${k}`).then(r => r.ok ? r.json() : Promise.reject(new Error(r.status)))
    .then(({ campaigns }) => { giving[k].list = campaigns.filter(c => /^https:\/\/([\w-]+\.)*launchgood\.com\//.test(c.url)); if (view() === 'handoffs') renderHandoffs(); })
    .catch(() => { /* no server or no key: the section stays hidden */ });
  return giving[k].list;
}
const money = m => { try { const f = new Intl.NumberFormat('en', { style: 'currency', currency: m.currency, maximumFractionDigits: 0 }), d = new Intl.NumberFormat('en', { style: 'currency', currency: m.currency }).resolvedOptions().maximumFractionDigits; return f.format(m.amountMinor / 10 ** d); } catch (e) { return ''; } };
function givingHTML(ms, ups) {
  const list = loadGiving(); if (!list.length) return '';
  const left = ups.reduce((a, d) => a + openNeed(d), 0) - ms.reduce((a, m) => a + m.send, 0);
  return `<div class="sec" id="giving"><h3>When food can’t get there, you can still give</h3><p>${left > 0 ? `${left} meals are still short tonight with no kitchen close enough. ` : ''}These are live food campaigns on LaunchGood. They aren’t linked to the sample iftars above.</p></div>`
    + list.map(c => { const img = /^https:\/\//.test(c.image || '') ? c.image : '', pc = clamp(c.percent || 0, 0, 100); return `<article class="give">${img ? `<img src="${esc(img)}" alt="" width="148" height="88" loading="lazy" referrerpolicy="no-referrer">` : '<span></span>'}
      <div><h4>${esc(c.name)}</h4><p>${[c.by && `By ${esc(c.by)}`, c.zakatVerified && 'zakat verified'].filter(Boolean).join(', ')}</p></div>
      <div><p><b>${esc(money(c.raised))}</b> raised${c.goal ? ` of ${esc(money(c.goal))}` : ''}</p>${c.goal ? `<div class="bar"><i style="--p:${pc / 100}"></i></div>` : ''}</div>
      <a class="btn gold" href="${esc(c.url)}" target="_blank" rel="noopener">Give on LaunchGood</a></article>`; }).join('');
}
function renderHandoffs() {
  const ms = matches(), late = tooLate(ms), runs = st.hand.slice().reverse().sort((a, b) => (a.step === 3) - (b.step === 3)), ups = upcoming();
  const html = vhead('Deliveries', 'Extra meals go to the closest iftar that’s short, as long as they arrive before maghrib.', roleSwitch())
    + runs.map(runHTML).join('')
    + `<div class="sec"${runs.length ? '' : ' style="margin-top:0"'}><h3>Ready to send</h3><p>${ms.length ? `${ms.reduce((a, m) => a + m.send, 0)} extra meals can still reach ${ms.length === 1 ? 'one iftar' : ms.length + ' iftars'} tonight.` : ''}</p></div>`
    + (ms.length ? `<div>${ms.map(m => `<article class="pair"><div><h4>${esc(m.from.name)}</h4>${countBar(m.from)}</div>
      <div><p class="pair-d"><b>${m.send} meals</b>, ${esc(legLabel(m.from, m.to))}</p>${timeBar(m.plan)}</div>
      <div><h4>${esc(m.to.name)}</h4>${countBar(m.to)}</div>
      <button class="btn gold" data-act="hand" data-f="${esc(m.from.id)}" data-t="${esc(m.to.id)}" data-n="${m.send}">Send ${m.send} meals</button></article>`).join('')}</div>`
      : emptyBox(ups.some(d => openNeed(d) > 0) ? 'No extra meals can reach a short iftar in time right now.' : 'Every iftar is covered.', 'When a kitchen counts extra meals, the match shows up here.') + (simOn() && !runs.some(h => h.step < 3) ? '<button class="btn" data-act="reset">Restart sample evening</button>' : ''))
    + (late.length ? `<div class="sec"><h3>Too late tonight</h3><p>We only send a driver when the food lands at least ${BUFFER} minutes before maghrib.</p></div>${late.map(x => `<article class="pair late"><div><h4>${esc(x.from.name)}</h4>${countBar(x.from)}</div><div><p class="pair-d"><b>Not offered.</b> ${esc(lateWhy(x))}</p></div><div><h4>${esc(x.to.name)}</h4>${countBar(x.to)}</div><span></span></article>`).join('')}` : '')
    + givingHTML(ms, ups);
  setHTML($('#v-handoffs'), html);
}

/* driver */
function startPoint(f, t) {
  if (st.me && hav(st.me, f) < 25) return { lat: st.me.lat, lng: st.me.lng, label: 'Your location' };
  if (f.id === 'faisal' && CITY.id === 'isb') return { lat: 33.72165, lng: 73.05255, label: 'Faisal Avenue, sample start' };
  const o = st.drives.filter(d => d.id !== f.id && d.id !== t.id).sort((a, b) => hav(a, f) - hav(b, f))[0] || f;
  return { lat: o.lat + .0012, lng: o.lng + .0012, label: `Near ${o.sector}, sample start` };
}
const mine = h => h.driver && h.driver.id === me.id;
function job() {
  const open = st.hand.filter(x => x.step === 0), done = st.hand.filter(h => h.step === 3 && mine(h) && !me.seen.includes(h.id)).pop();
  // a live run first, then a request newer than the last thank-you screen, then that screen, then any open request
  const h = st.hand.find(x => mine(x) && x.step < 3) || open.find(x => x.id === me.pick) || (done && open.find(x => x.t[0] > done.t[3])) || done || open[0]; if (!h) return null;
  const f = byId(h.from), t = byId(h.to); if (!f || !t) return null;
  const s0 = (h.driver && h.driver.start) || startPoint(f, t); return { h, f, t, s: s0 };
}
function etaText() { const j = job(); if (!j || !j.h.plan) return ''; const to = j.h.step === 1 ? j.h.plan.pick : j.h.plan.arr, m = Math.max(0, Math.ceil((to - now()) / MIN)); return m ? `${m} min` : 'Here'; }
let jobKey = '';
/* ================= the verse shown once the food is received ================= */
// Qur’an 76:8, its translation, recitation and word timings all come live from Quran.com. If it can't be reached, the screen works without it.
const VERSE = { key: '76:8', url: 'https://quran.com/76/8', translation: 85, reciter: 7 };
let verse = null, verseAsked = false, recital = null;
function loadVerse() {
  if (verseAsked) return; verseAsked = true;
  fetch(`https://api.quran.com/api/v4/verses/by_key/${VERSE.key}?fields=text_uthmani&translations=${VERSE.translation}&audio=${VERSE.reciter}`)
    .then(r => r.ok ? r.json() : Promise.reject(new Error(r.status))).then(({ verse: v }) => {
      const words = v.text_uthmani.trim().split(/\s+/), seg = (v.audio && v.audio.segments) || [];
      verse = { words, text: v.translations[0].text.replace(/<sup[\s\S]*?<\/sup>/g, '').replace(/<[^>]+>/g, '').trim(), seg: seg.length === words.length ? seg : [], audio: v.audio ? new URL(v.audio.url, 'https://verses.quran.com/').href : '' };
      if (document.fonts) document.fonts.load('32px "Amiri Quran"', v.text_uthmani).catch(() => {});
      if (view() === 'drive') renderDrive();
    }).catch(() => { setTimeout(() => { verseAsked = false; }, 15000); });
}
const reciting = () => !!recital && !recital.paused && !recital.ended;
function verseHTML() {
  return `<figure class="verse" id="verse"><p lang="ar" dir="rtl">${verse.words.map(w => `<span>${esc(w)}</span>`).join(' ')}</p><blockquote>${esc(verse.text)}</blockquote>
    <figcaption>${verse.audio ? `<button class="btn sm" data-act="recite">${reciting() ? 'Pause' : 'Listen'}</button>` : ''}<span>Qur’an 76:8 from <a href="${VERSE.url}" target="_blank" rel="noopener">Quran.com</a><br>Translation by M.A.S. Abdel Haleem</span></figcaption></figure>`;
}
function stopRecital() { if (recital) { recital.pause(); recital = null; } }
// each word lights up as it is recited
function followRecital() {
  const t = recital ? recital.currentTime * 1000 : -1, on = reciting();
  document.querySelectorAll('#verse p span').forEach((w, i) => { const g = verse.seg[i]; w.classList.toggle('on', on && !!g && t >= g[2] && t < (verse.seg[i + 1] ? verse.seg[i + 1][2] : g[3])); });
  if (on) requestAnimationFrame(followRecital);
}
function recite() {
  if (reciting()) { recital.pause(); return; }
  if (!recital) { recital = new Audio(verse.audio); ['playing', 'pause', 'ended'].forEach(k => recital.addEventListener(k, () => { if (view() === 'drive') renderDrive(); followRecital(); })); }
  recital.play().catch(() => { stopRecital(); toast('The recitation couldn’t play. Check your connection.'); renderDrive(); });
}
function renderDrive() {
  const j = job(), box = $('#dpanel'); if (!box) return;
  if (!j) {
    const ms = matches().slice(0, 3);
    setHTML(box, `<div class="dp">${roleSwitch()}<div><h2>${ms.length ? 'Ready when you are' : 'No deliveries waiting'}</h2><p>${ms.length ? 'Requests from organizers appear here right away. You can also offer to drive one of these.' : 'A new one appears here the moment an organizer asks for a driver. Keep this page open.'}</p></div>
      ${ms.length ? `<div class="offers">${ms.map(m => `<div class="mrow"><b>${m.send}</b><div><strong>${esc(m.from.name)}</strong><strong>to ${esc(m.to.name)}</strong><small>${esc(legLabel(m.from, m.to))}. Arrives ${esc(fmtT(m.plan.arr))}.</small></div><button class="btn xs" data-act="volrun" data-f="${esc(m.from.id)}" data-t="${esc(m.to.id)}" data-n="${m.send}">Drive this</button></div>`).join('')}</div>` : simOn() ? '<button class="btn" data-act="reset">Restart sample evening</button>' : ''}</div>`);
  }
  else {
    const { h, f, t, s } = j, r1 = driveMin(s, f), pl = h.plan ? { ...planRun(f, t, r1), ...h.plan } : planRun(f, t, r1), early = Math.max(0, Math.floor((at(t) - pl.arr) / MIN));
    const stop = (c, off, name, place, t, sub) => `<li class="${off ? 'off' : ''}" style="--c:${c}"><span><strong>${esc(name)}</strong><small>${esc(place)}</small></span><em>${t ? `<b>${esc(fmtT(t))}</b>` : ''}${esc(sub)}</em></li>`;
    const legs = k => `<ol class="legs">${stop('#fff', k > 1, k ? driverName(h) : 'You', s.label, 0, '')}${stop(COL.share, k > 1, f.name, f.place, pl.pick, `${r1} min drive`)}${stop(COL.need, false, t.name, t.place, pl.arr, `${driveMin(f, t)} min drive`)}</ol>`;
    const nav = d => `<a class="btn block" href="https://www.google.com/maps/dir/?api=1&destination=${d.lat},${d.lng}" target="_blank" rel="noopener">Open in Google Maps</a>`;
    const eta = l => `<div class="eta"><b id="dEta">${etaText()}</b><span>${esc(l)}</span></div><div class="bar"><i data-leg="${h.id}" style="--p:${legP(h)}"></i></div>${simOn() ? '<small class="sped">Sample drive, sped up</small>' : ''}`;
    let body;
    if (h.step === 0) {
      getRoute(s, f); const more = st.hand.filter(x => x.step === 0).length - 1;
      body = `<div><h2>${h.meals} meals need a driver</h2><p>${pl.ok ? `Accept now and they arrive ${esc(fmtT(pl.arr))}, ${early} minutes before maghrib.` : 'From your start point this would arrive too close to maghrib.'}</p></div>
        ${legs(0)}
        <div class="dp-b"><div class="dp-f"><label class="fld">Your name<input id="dName" value="${esc(me.name)}" maxlength="30" autocomplete="off"></label><div class="fld">Room for boxes<div class="stepper"><button type="button" data-act="bump" data-n="-5" aria-label="Five fewer">−</button><input id="dCap" type="number" min="1" value="${me.cap}" aria-label="Room for boxes"><button type="button" data-act="bump" data-n="5" aria-label="Five more">+</button></div></div></div>
        <p class="err" id="dErr"></p><button class="btn gold lg block" data-act="accept" data-id="${esc(h.id)}"${pl.ok ? '' : ' disabled'}>Accept delivery</button>${more > 0 ? `<button class="btn ghost block" data-act="nextoffer" data-id="${esc(h.id)}">See the next one (${more} more)</button>` : ''}</div>`;
    } else if (h.step === 1) {
      const here = simOn() && atKitchen(h);
      body = `<div><h2>${here ? `Collect ${h.meals} boxes` : `Drive to ${esc(f.sector)}`}</h2><p>${here ? `${esc(f.host || 'The kitchen')} is expecting you at ${esc(f.place)}. Count them together.` : `Meet ${esc(f.host || 'the kitchen')} at ${esc(f.place)}.`}</p></div>
        ${here ? '' : eta(`to pickup at ${fmtT(pl.pick)}`)}${legs(1)}
        <div class="dp-b">${here || !simOn() ? `<button class="btn gold lg block" data-act="picked" data-id="${esc(h.id)}">Confirm ${h.meals} boxes loaded</button>` : ''}${here ? '' : nav(f)}<button class="btn ghost block" data-act="drop" data-id="${esc(h.id)}">I can’t make it</button></div>`;
    } else if (h.step === 2) {
      const here = atDoor(h);
      body = `<div><h2>${here ? 'Hand over the boxes' : `Take ${h.meals} meals to ${esc(t.sector)}`}</h2><p>${here ? `${esc(t.host || 'The host')} is counting them now. The delivery closes when they confirm.` : `Meet ${esc(t.host || 'the host')} at ${esc(t.place)}.`}</p></div>
        ${here ? `<div class="eta"><b>${Math.max(0, Math.floor((at(t) - now()) / MIN))} min</b><span>still to go until maghrib</span></div><div class="bar"><i style="--p:1"></i></div>` : eta(`to arrival at ${fmtT(pl.arr)}`)}${legs(2)}
        <div class="dp-b">${here ? '<button class="btn lg block" disabled>Waiting for the host to confirm</button>' : `${simOn() ? '' : `<button class="btn gold lg block" data-act="arrived" data-id="${esc(h.id)}">I’ve arrived</button>`}${nav(t)}`}</div>`;
    } else body = `<div><h2>${h.got} meals delivered</h2><p>${esc(t.host || 'The host')} confirmed them at ${esc(fmtT(h.t[3]))}, ${Math.max(0, Math.floor((at(t) - h.t[3]) / MIN))} minutes before maghrib. May Allah reward you.</p></div>${verse ? verseHTML() : legs(2)}
        <div class="dp-b"><button class="btn gold lg block" data-act="rundone" data-id="${esc(h.id)}">Ready for another</button></div>`;
    if (h.step > 0) loadVerse();
    setHTML(box, `<div class="dp">${roleSwitch()}${body}</div>`);
  }
  const k = j ? j.h.id + (j.h.step === 0 ? 'a' : j.h.step === 3 ? 'c' : 'b') : 'none'; renderMarkers(); drawRoutes(); placeCar();
  if (k !== jobKey) { jobKey = k; if (!driving()) setTimeout(() => j ? fitJob() : fitAll(), 60); }
  renderNav();
}
// position along the real road route, by distance
const lens = {};
function along(a, b, p) {
  const r = getRoute(a, b), c = r ? r.c : [[a.lat, a.lng], [b.lat, b.lng]], k = rkey(a, b) + c.length;
  const L = lens[k] || (lens[k] = c.reduce((o, x, i) => { o.push(i ? o[i - 1] + Math.hypot(x[0] - c[i - 1][0], (x[1] - c[i - 1][1]) * .83) : 0); return o; }, []));
  const d = p * L[L.length - 1]; let i = 1; while (i < L.length - 1 && L[i] < d) i++;
  const q = L[i] > L[i - 1] ? (d - L[i - 1]) / (L[i] - L[i - 1]) : 0; return [c[i - 1][1] + (c[i][1] - c[i - 1][1]) * q, c[i - 1][0] + (c[i][0] - c[i - 1][0]) * q];
}
// Steady speed with a short pull-away and stop, so the drive looks driven.
const RAMP = .07, cruise = x => { const v = 1 / (1 - RAMP); return x < RAMP ? v * x * x / (2 * RAMP) : x > 1 - RAMP ? 1 - v * (1 - x) ** 2 / (2 * RAMP) : v * (x - RAMP / 2); };
const heading = (a, b) => (Math.atan2((b[0] - a[0]) * Math.cos(a[1] * Math.PI / 180), b[1] - a[1]) * 180 / Math.PI + 360) % 360;
const turnBy = (a, b) => ((b - a + 540) % 360) - 180;
// where the driver is now: which leg, how far along it, and which way they face
function whereabouts(j) {
  const h = j.h, two = h.step >= 2, a = two ? j.f : j.s, b = two ? j.t : j.f;
  const p = h.step === 0 ? 0 : h.step === 3 || (two && h.arrived) ? 1 : h.leg && h.leg.k === (two ? 2 : 1) ? cruise(legP(h)) : 0;
  const km = Math.max(.05, trip(a, b).km), ahead = Math.min(1, p + .05 / km), ll = along(a, b, p);
  return { a, b, p, km, ll, hd: ahead - p > .002 ? heading(ll, along(a, b, ahead)) : heading(along(a, b, Math.max(0, p - .05 / km)), ll) };
}
const driving = () => { const j = view() === 'drive' ? job() : null; return j && mine(j.h) && legOn(j.h) ? j : null; };
let follow = true, flat = false, camRig = null, carHd = null, carAt = 0;
function followCar() { follow = true; camRig = null; renderNav(); }
function placeCar(t = performance.now()) {
  const v = view(), j = !map ? null : v === 'drive' ? job() : v === 'explore' ? (h => h && byId(h.from) && byId(h.to) && { h, f: byId(h.from), t: byId(h.to), s: h.driver.start })(st.hand.find(h => h.driver && h.step > 0 && h.step < 3)) : null;
  if (!j) { if (carMark) { carMark.remove(); carMark = null; } camRig = null; return; }
  const w = whereabouts(j), dt = Math.min(100, t - carAt); carAt = t;
  carHd = carHd == null || dt > 99 ? w.hd : (carHd + turnBy(carHd, w.hd) * (1 - Math.exp(-dt / 220)) + 360) % 360;
  if (!carMark) {
    const el = document.createElement('div'); el.className = 'car';
    el.innerHTML = '<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="21"/><path d="M24 9.500 35 36l-11-6.200L13 36z"/></svg>';
    carMark = pin(el, 'center', { rotationAlignment: 'map', pitchAlignment: 'map', subpixelPositioning: true }).setLngLat(w.ll).addTo(map); el.style.zIndex = 40;
  }
  carMark.setRotation(carHd); carMark.setLngLat(w.ll);
  if (v === 'drive' && driving() && styleReady) { if (follow) chase(w, t); renderNav(w); } else camRig = null;
}
// The camera sits behind the car and looks down the road. It glides in over the first second and a half.
function chase(w, t) {
  if (!camRig) { map.stop(); const c = map.getCenter(); camRig = { t0: t, t, c: [c.lng, c.lat], z: map.getZoom(), p: map.getPitch(), b: map.getBearing(), hd: carHd }; }
  const g = camRig, q = clamp((t - g.t0) / 1500, 0, 1), e = q < .5 ? 4 * q * q * q : 1 - (-2 * q + 2) ** 3 / 2, mix = (a, b) => a + (b - a) * e, dt = Math.min(100, t - g.t); g.t = t;
  g.hd = (g.hd + turnBy(g.hd, carHd) * (1 - Math.exp(-dt / 420)) + 360) % 360;
  const H = map.getContainer().clientHeight;
  map.easeTo({ center: [mix(g.c[0], w.ll[0]), mix(g.c[1], w.ll[1])], zoom: mix(g.z, 16), pitch: mix(g.p, tiltOn() ? 58 : 0), bearing: g.b + turnBy(g.b, g.hd) * e, offset: [panelPad() / 2 * e, H * .2 * e], duration: 0, essential: true });
}
const TURN = { left: 'Turn left', right: 'Turn right', 'slight left': 'Keep left', 'slight right': 'Keep right', 'sharp left': 'Turn sharp left', 'sharp right': 'Turn sharp right', uturn: 'Make a U-turn', straight: 'Continue straight' };
const signIcon = m => { const L = /left/.test(m), P = m === 'arrive' ? '<path d="M12 21s-7-6.200-7-11.500a7 7 0 0 1 14 0C19 14.800 12 21 12 21z"/><circle cx="12" cy="9.500" r="2.500"/>' : m === 'uturn' ? '<path d="M17 21V9a5 5 0 0 0-10 0v8M3 13l4 4 4-4"/>' : /slight/.test(m) ? '<path d="M8 21v-7l8-8M9.500 6H16v6.500"/>' : /left|right/.test(m) ? '<path d="M7 21v-8a4 4 0 0 1 4-4h8M14.500 4.500 19 9l-4.500 4.500"/>' : '<path d="M12 21V4M5.500 10.500 12 4l6.500 6.500"/>';
  return `<svg viewBox="0 0 24 24" aria-hidden="true"${L ? ' style="transform:scaleX(-1)"' : ''}><g fill="none" stroke="currentColor" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round">${P}</g></svg>`; };
const far = m => m >= 950 ? `${(m / 1000).toFixed(1)} km` : m >= 100 ? `${Math.round(m / 50) * 50} m` : m > 25 ? `${Math.max(20, Math.round(m / 10) * 10)} m` : 'Now';
function nextTurn(w, place) {
  const r = getRoute(w.a, w.b), d = w.p * w.km * 1000, S = ((r && r.s) || []).filter(x => x[1] !== 'depart' && x[1] !== 'arrive' && x[2] && !(x[2] === 'straight' || x[1] === 'new name' || x[1] === 'notification' || /^exit/.test(x[1])));
  const i = S.findIndex(x => x[0] > d - 12), end = { m: 'arrive', t: `Arrive at ${place.sector}`, road: place.place, d: w.km * 1000 - d };
  if (i < 0) return end;
  const x = S[i], say = x[1] === 'merge' ? 'Merge' : /ramp/.test(x[1]) ? 'Take the ramp' : /roundabout|rotary/.test(x[1]) ? 'Take the roundabout' : TURN[x[2]] || 'Continue', then = S[i + 1] ? (TURN[S[i + 1][2]] || '').toLowerCase() : '';
  return { m: x[2], t: say, road: x[3] ? `onto ${x[3]}` : '', d: x[0] - d, then: S[i + 1] && S[i + 1][0] - x[0] < 130 ? then : '' };
}
// road sign over the map: the next turn while driving, where to stop once there
function renderNav(w) {
  const el = $('#nav'); if (!el) return; const j = view() === 'drive' ? job() : null, h = j && j.h;
  if (!j || !mine(h) || h.step === 3 || !simOn()) { el.hidden = true; return; }
  const on = legOn(h), place = h.step === 1 ? j.f : j.t; w = w || whereabouts(j);
  const n = on ? nextTurn(w, place) : { m: 'arrive', t: h.step === 1 ? 'You’re at the kitchen' : 'You’ve arrived', road: place.place, d: 0 };
  el.hidden = false;
  setHTML(el, `<div class="sign${on ? '' : ' there'}">${signIcon(n.m)}<div>${on ? `<b>${far(n.d)}</b>` : ''}<strong>${esc(n.t)}</strong>${n.road ? `<span dir="auto">${esc(n.road)}</span>` : ''}</div>${n.then ? `<small>Then ${esc(n.then)}</small>` : ''}</div>${on ? `<button class="btn sm" data-act="follow">${follow ? 'Whole route' : 'Back to driver'}</button>` : ''}`);
}

// another tab changed something
addEventListener('storage', e => {
  if (e.key === CLK) { readClock(); renderClock(); return; }
  if (e.key !== CKEY(CITY.id) || !e.newValue) return;
  const old = new Map(st.hand.map(h => [h.id, h.step])); pull(); refresh(); pump();
  st.hand.forEach(h => { const was = old.get(h.id), v = view();
    if (was == null) { if (v === 'drive') toast(`New delivery: ${h.meals} meals from ${byId(h.from).name}`); return; }
    if (h.step === was) return;
    if (v !== 'drive') { if (h.step === 1) toast(`${h.driver.name} accepted the delivery`); if (h.step === 2) toast(`${h.driver.name} picked up ${h.meals} boxes`); if (h.step === 0) toast('The driver can’t make it. Looking for another.'); }
    else if (h.step === 3 && h.driver && h.driver.id === me.id) toast(`${h.got} boxes confirmed`); });
});

/* ================= volunteer ================= */
function renderVolunteer() {
  const R = T('roles'), all = upcoming().filter(d => helpers(d) > 0);
  const openR = r => all.reduce((a, d) => a + Math.max(0, volLeft(d, r)), 0), total = ROLES.reduce((a, r) => a + openR(r), 0);
  const mine = st.claims.map(c => ({ c, d: byId(c.d) })).filter(x => x.d && !ended(x.d)).sort((a, b) => at(a.d) - at(b.d));
  const ups = all.filter(d => st.rf === 'all' || volLeft(d, st.rf) > 0).sort((a, b) => at(a) - at(b));
  const groups = []; ups.forEach(d => { const k = dayStart(d.day); let g = groups.find(x => x.k === k); if (!g) groups.push(g = { k, items: [] }); g.items.push(d); });
  const shift = d => `<article class="shift"><div><strong>${esc(d.name)}</strong><small>${esc(d.place)}. Iftar at ${esc(fmtT(at(d)))}${st.me ? `, ${hav(st.me, d).toFixed(1)} km away` : ''}</small></div>
    <div class="sh-roles">${ROLES.filter(r => volLeft(d, r) > 0 && (st.rf === 'all' || st.rf === r)).map(r => `<button class="btn sm" data-act="claim" data-id="${esc(d.id)}" data-r="${r}">${esc(R[r])}, ${volLeft(d, r)} open</button>`).join('')}</div></article>`;
  setHTML($('#v-volunteer'), vhead(T('vTitle'), T('vSub'), figs([[total, 'open spots'], [all.length, 'iftars need help']])) +
   `<div class="rtabs">${['all', ...ROLES].map(k => `<button class="seg" aria-pressed="${st.rf === k}" data-act="rf" data-k="${k}">${esc(k === 'all' ? 'All roles' : R[k])} <b>${k === 'all' ? total : openR(k)}</b></button>`).join('')}</div>
   <div class="twocol"><div>${groups.length ? groups.map(g => `<div class="day-h"><b>${esc(dayLabel(g.k))}</b><span>${/ramad/i.test(hijri(g.k)) ? esc(hijri(g.k)) : ''}</span></div>${g.items.map(shift).join('')}`).join('') : emptyBox(T('vNone'))}</div>
   <aside class="side-card"><h3>${esc(T('yourShifts'))}</h3>${mine.length ? `<ul class="mine">${mine.map(({ c, d }) => `<li><div><b>${esc(R[c.r])} at ${esc(d.name)}</b><small>${esc(dayLabel(d.day))}, ${c.r === 'driver' ? 'pickup' : 'arrive'} ${esc(fmtT(c.r === 'driver' ? pickupAt(d) : at(d) - 40 * MIN))}</small></div><button data-act="unclaim" data-id="${esc(c.id)}" aria-label="${esc(T('remove'))}">${icon('x')}</button></li>`).join('')}</ul>` : `<p>${esc(T('noShifts'))}</p>`}</aside></div>`);
}

/* ================= seats ================= */
function tableSVG(total, open) {
  const n = Math.max(1, total), top = Math.ceil(n / 2), bot = n - top, taken = n - open, pos = [];
  for (let i = 0; i < top; i++) pos.push([46 + 228 * (i + .5) / top, 20, 48]);
  for (let i = 0; i < bot; i++) pos.push([46 + 228 * (i + .5) / bot, 96, 68]);
  return `<svg class="tbl" viewBox="0 0 320 116" aria-hidden="true"><rect x="34" y="38" width="252" height="40" rx="8" class="tb"/>${pos.map(([x, y, py], i) => `<circle cx="${x}" cy="${py}" r="5.5" class="plate"/><circle cx="${x}" cy="${y}" r="9.5" class="${i < taken ? 'st' : 'so'}"/>`).join('')}</svg>`;
}
function qrMini(id) {
  let h = 0; for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const cells = []; for (let y = 0; y < 9; y++) for (let x = 0; x < 9; x++) { const corner = (x < 3 && y < 3) || (x > 5 && y < 3) || (x < 3 && y > 5);
    h = (h * 1103515245 + 12345) >>> 0; if (corner ? !(x % 2 === 1 && y % 2 === 1 && !(x === 1 && y === 1) && !(x === 7 && y === 1) && !(x === 1 && y === 7)) : (h >> 16) & 1) cells.push(`<rect x="${x}" y="${y}" width="1" height="1"/>`); }
  return `<svg class="qrm" viewBox="-1 -1 11 11" aria-hidden="true">${cells.join('')}</svg>`;
}
function renderSeats() {
  const ups = upcoming().filter(d => seatsLeft(d) > 0).sort((a, b) => st.me ? hav(st.me, a) - hav(st.me, b) : at(a) - at(b));
  const mine = st.resv.map(r => ({ r, d: byId(r.d) })).filter(x => x.d && !ended(x.d)), open = ups.reduce((a, d) => a + seatsLeft(d), 0);
  setHTML($('#v-seats'), vhead(T('gTitle'), T('gSub'), figs([[open, 'seats open'], [ups.length, 'iftars with space']])) +
   `<div class="twocol"><div class="sgrid">${ups.length ? ups.map(d => `<article class="scard">${tableSVG(d.seats, seatsLeft(d))}<div><strong>${esc(d.name)}</strong><small>${esc(d.place)}. ${esc(dayLabel(d.day))} at ${esc(fmtT(at(d)))}${st.me ? `, ${hav(st.me, d).toFixed(1)} km away` : ''}</small>${d.note ? `<p>${esc(d.note)}</p>` : ''}</div>
     <button class="btn" data-act="seat" data-id="${esc(d.id)}">Reserve, ${seatsLeft(d)} open</button></article>`).join('') : emptyBox(T('gNone'))}</div>
   <aside class="side-card"><h3>${esc(T('yourSeats'))}</h3>${mine.length ? mine.map(({ r, d }) => `<div class="pass"><div class="pass-h"><b>${esc(d.name)}</b><button data-act="unseat" data-id="${esc(r.id)}" aria-label="${esc(T('remove'))}">${icon('x')}</button></div>
      <div class="pass-m"><span><b>${esc(fmtT(at(d)))}</b>${esc(dayLabel(d.day))}</span><span><b>${r.n}</b>${r.n === 1 ? 'guest' : 'guests'}</span><span><b>${esc(r.id.slice(0, 5).toUpperCase())}</b>${esc(r.name)}</span>${qrMini(r.id)}</div></div>`).join('') + `<p style="margin-top:12px">${esc(T('arrive'))}</p>` : `<p>${esc(T('noSeats'))}</p>`}</aside></div>`);
}

/* ================= cities: picker, switching, weather ================= */
const WX = [[0, 'Clear', 'moon'], [3, 'Partly cloudy', 'cloud'], [48, 'Foggy', 'cloud'], [57, 'Drizzle', 'drop'], [67, 'Rain', 'drop'], [77, 'Snow', 'snow'], [82, 'Showers', 'drop'], [99, 'Thunderstorms', 'bolt']];
const wxRow = c => WX.find(([m]) => c <= m) || WX[WX.length - 1];
const wxText = c => c === 1 ? 'Mostly clear' : wxRow(c)[1];
const wxIcon = c => wxRow(c)[2];
async function fetchMeta(c) {
  // time zone (IANA) + forecast for iftar, from Open-Meteo (free, no key)
  try {
    const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${c.lat.toFixed(3)}&longitude=${c.lng.toFixed(3)}&hourly=temperature_2m,weather_code&timezone=auto&forecast_days=3`);
    if (!r.ok) return null; return await r.json();
  } catch (e) { return null; }
}
async function loadWeather() {
  const c = CITY, j = await fetchMeta(c); if (!j || c !== CITY) return;
  if (!c.iana && j.timezone) { c.iana = j.timezone; save(); }
  const t = now(), m = t < maghrib(t) + 30 * MIN ? maghrib(t) : maghrib(t + DAY);
  const key = `${ymd(m)}T${String(pk(m + 30 * MIN).h).padStart(2, '0')}:00`, i = j.hourly.time.indexOf(key);
  if (i < 0) return;
  st.wx = { city: c.id, at: m, t: j.hourly.temperature_2m[i], code: j.hourly.weather_code[i] }; save(); renderClock();
}
function cityCard(c) {
  const nm = withCity(c, () => { const t = simOn() ? Date.now() : now(), m = maghrib(t); return fmtT(t > m ? maghrib(t + DAY) : m); });
  return `<button class="ccard${c.id === CITY.id ? ' on' : ''}" data-act="pickcity" data-id="${esc(c.id)}"><span><b>${esc(c.name)}</b><br><small>${esc(c.country || '')}</small></span><em>${esc(nm)}<br><small>maghrib</small></em></button>`;
}
function cityDlg() {
  const extra = (st.cities || []).filter(c => !CITIES.some(x => x.id === c.id));
  const card = openModal(`${mhead('Choose your city', 'The map, the iftars and maghrib time all switch with it.')}
   <div class="mb">
    <div class="cbar"><div class="geo fld"><svg class="i"><use href="#i-search"/></svg><input id="cq" type="search" placeholder="Search any city in the world…" autocomplete="off"><div class="geo-res" id="cres" hidden></div></div>
    <button class="btn glass" type="button" data-act="cityloc">${icon('locate')}Use my location</button></div>
    ${extra.length ? `<div class="csec">Your cities</div><div class="cgrid">${extra.map(cityCard).join('')}</div>` : ''}
    <div class="csec">Popular cities</div><div class="cgrid">${CITIES.map(cityCard).join('')}</div>
   </div>`, { wide: true });
  const q = $('#cq', card), res = $('#cres', card); let tm = 0, last = '';
  const go = async () => { const s = q.value.trim(); if (s.length < 2 || s === last) return; last = s;
    try { const r = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=7&featuretype=settlement&addressdetails=1&accept-language=en&q=${encodeURIComponent(s)}`); const j = await r.json();
      res.hidden = false;
      res.innerHTML = j.length ? j.map((x, i) => `<button type="button" data-i="${i}">${icon('pin')}<span><b>${esc(x.name)}</b> <small>${esc(x.display_name.split(',').slice(1).join(',').trim())}</small></span></button>`).join('') : `<button type="button" disabled>No cities found.</button>`;
      $$('button[data-i]', res).forEach(b => b.onclick = () => { const x = j[+b.dataset.i], a = x.address || {};
        addCity({ id: 'c' + (+x.lat).toFixed(2) + '_' + (+x.lon).toFixed(2), name: x.name || x.display_name.split(',')[0], country: a.country || x.display_name.split(',').pop().trim(), lat: +x.lat, lng: +x.lon }); });
    } catch (e) { res.hidden = false; res.innerHTML = `<button type="button" disabled>${esc(T('geoErr'))}</button>`; } };
  q.oninput = () => { clearTimeout(tm); tm = setTimeout(go, 500); };
  q.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); clearTimeout(tm); go(); } if (e.key === 'Escape') { e.stopPropagation(); res.hidden = true; } };
}
async function addCity(c) {
  const known = [...CITIES, ...(st.cities || [])].find(x => hav(x, c) < 15);
  if (known) { closeModal(); switchCity(known); return; }
  const j = await fetchMeta(c); c.iana = j && j.timezone || null; if (!c.iana && j) c.tz = Math.round(j.utc_offset_seconds / 60);
  st.cities = [...(st.cities || []).filter(x => x.id !== c.id), c].slice(-6);
  closeModal(); switchCity(c);
}
function cityFromLocation(b) {
  if (!navigator.geolocation) { toast(T('locErr'), {}); return; }
  b && b.classList.add('busy');
  navigator.geolocation.getCurrentPosition(async p => {
    const lat = p.coords.latitude, lng = p.coords.longitude; st.me = { lat, lng };
    let name = 'My area', country = '';
    try { const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=10&accept-language=en&lat=${lat.toFixed(3)}&lon=${lng.toFixed(3)}`); const j = await r.json(), a = j.address || {};
      name = a.city || a.town || a.village || a.county || a.state || name; country = a.country || ''; } catch (e) { /* keep defaults */ }
    b && b.classList.remove('busy');
    addCity({ id: 'c' + lat.toFixed(2) + '_' + lng.toFixed(2), name, country, lat, lng });
  }, () => { b && b.classList.remove('busy'); toast(T('locErr'), {}); }, { timeout: 10000 });
}
let switching = false;
async function switchCity(c) {
  if (switching) return; if (c.id === CITY.id) { fitAll(); return; }
  switching = true; save();               // keep the current city's drives
  closePopup(); st.sel = null; st.q = ''; $('#q').value = ''; st.filter = 'all'; st.when = 'up';
  if (st.me && hav(st.me, c) > 60) { st.me = null; if (meMarker) { meMarker.remove(); meMarker = null; } if (st.sort === 'near') st.sort = 'time'; }
  setCityVars(c); st.city = c; st.wx = null; if (simOn()) startEvening();
  let cached = loadCity(c.id); if (cached && !cached.drives.some(d => now() < at(d) + 45 * MIN)) cached = freshen(cached);
  if (!cached) Object.assign(st, { drives: [], hand: [], claims: [], resv: [] });
  applyI18n(); refresh();
  $('#shell').classList.add('loading'); $('#mapload').innerHTML = `<div class="ml-in"><b>Going to ${esc(c.name)}</b><small>Finding mosques and community spaces nearby</small></div>`;
  if (map) { map.setMaxBounds(null); markers.forEach(m => m.remove()); markers.clear(); routeMarks.forEach(m => m.remove()); routeMarks = []; if (ringLbl) { ringLbl.remove(); ringLbl = null; }
    if (styleReady && map.getSource('rings')) { map.getSource('rings').setData({ type: 'FeatureCollection', features: [] }); map.getSource('routes').setData({ type: 'FeatureCollection', features: [] }); }
    map.flyTo({ center: [c.lng, c.lat], zoom: 12.2, pitch: tiltOn() ? 50 : 0, bearing: tiltOn() ? -18 : 0, duration: 3200, curve: 1.7, essential: true }); }
  toMap();
  const data = cached || await seedCity(c);
  if (!c.iana && c.tz == null) { const j = await fetchMeta(c); if (j) c.iana = j.timezone; }
  Object.assign(st, data); save(); switching = false;
  $('#shell').classList.remove('loading');
  applyI18n(); refresh(); loadWeather();
  if (map) { map.once('moveend', () => { map.setMaxBounds(cityBounds()); fitAll(); }); if (!map.isMoving()) { map.setMaxBounds(cityBounds()); fitAll(); } }
  toast(`Now showing ${c.name}`);
}

/* ================= dialogs ================= */
function claimDlg(d, role) {
  const R = T('roles'), open = ROLES.filter(r => volLeft(d, r) > 0);
  if (!open.length) return;
  const sel = role && open.includes(role) ? role : open[0];
  const card = openModal(`${mhead(T('helpBtn'), d.name)}<form class="mb" id="f">${driveSummary(d)}
   <div class="fld">${esc(T('role'))}<div class="rolepick">${open.map(r => `<label><input type="radio" name="r" value="${r}"${r === sel ? ' checked' : ''}>${icon(ROLE_IC[r])}${esc(R[r])}<small>${esc(T('open')(volLeft(d, r)))}</small></label>`).join('')}</div></div>
   <div class="fg"><label class="fld">${esc(T('name'))}<input name="n" autocomplete="name" required></label><label class="fld">${esc(T('phone'))}<input name="p" type="tel" autocomplete="tel" inputmode="tel"></label></div></form>
   <div class="mf"><p class="err" id="err"></p><button class="btn ghost" data-close type="button">${esc(T('close'))}</button><button class="btn gold" form="f" type="submit">${icon('check')}${esc(T('confirm'))}</button></div>`);
  $('#f', card).onsubmit = e => { e.preventDefault(); const f = e.target, n = f.n.value.trim();
    if (!n) { f.n.classList.add('bad'); $('#err').textContent = T('name'); return; }
    const c = { id: uid(), d: d.id, r: f.r.value, name: n, phone: f.p.value.trim() }; st.claims.push(c); save(); closeModal(); refresh();
    toast(T('toastClaim'), { undo: () => { st.claims = st.claims.filter(x => x.id !== c.id); save(); refresh(); } }); };
}
function seatDlg(d) {
  const max = Math.min(6, seatsLeft(d)); if (max < 1) return; let n = 1;
  const card = openModal(`${mhead(T('seatBtn'), T('arrive'))}<form class="mb" id="f">${driveSummary(d)}
   <div class="fld">${esc(T('party'))}<div class="party">${Array.from({ length: max }, (_, i) => `<button type="button" data-n="${i + 1}" aria-pressed="${i === 0}">${i + 1}</button>`).join('')}</div></div>
   <div class="fg"><label class="fld">${esc(T('name'))}<input name="n" autocomplete="name" required></label><label class="fld">${esc(T('phone'))}<input name="p" type="tel" autocomplete="tel" inputmode="tel"></label></div></form>
   <div class="mf"><p class="err" id="err"></p><button class="btn ghost" data-close type="button">${esc(T('close'))}</button><button class="btn gold" form="f" type="submit">${icon('ticket')}${esc(T('reserve'))}</button></div>`);
  $$('.party button', card).forEach(b => b.onclick = () => { n = +b.dataset.n; $$('.party button', card).forEach(x => x.setAttribute('aria-pressed', x === b)); });
  $('#f', card).onsubmit = e => { e.preventDefault(); const f = e.target, nm = f.n.value.trim();
    if (!nm) { f.n.classList.add('bad'); $('#err').textContent = T('name'); return; }
    const r = { id: uid(), d: d.id, n, name: nm, phone: f.p.value.trim() }; st.resv.push(r); save(); closeModal(); refresh();
    toast(T('toastSeat'), { undo: () => { st.resv = st.resv.filter(x => x.id !== r.id); save(); refresh(); } }); };
}
/* Count what's extra and ask for a driver, in one place. */
function countDlg(d, toId) {
  const opts = upcoming().filter(x => x.expected != null && sameDay(x, { day: now() })).sort((a, b) => openShare(b) - openShare(a));
  let cur = d || (matches()[0] || {}).from || opts[0]; if (!cur) return;
  if (!opts.includes(cur)) opts.unshift(cur);
  const num = (name, label) => `<label class="fld">${label}<div class="stepper"><button type="button" data-s="-1" data-for="${name}" aria-label="Less">−</button><input name="${name}" type="number" min="0" inputmode="numeric"><button type="button" data-s="1" data-for="${name}" aria-label="More">+</button></div></label>`;
  const card = openModal(`${mhead('Send extra meals', 'What’s left after your own guests can go to an iftar that’s short.')}
   <form class="mb" id="f" novalidate><div class="fg"><label class="fld">Your iftar<select name="d">${opts.map(o => `<option value="${esc(o.id)}"${o === cur ? ' selected' : ''}>${esc(o.name)}</option>`).join('')}</select></label>
   <label class="fld">Send to<select id="cto"></select></label></div>
   <div class="fg3">${num('a', 'Boxes packed')}${num('b', 'Your own guests')}${num('c', 'Held back for latecomers')}</div>
   <div id="cb"></div><div id="ct"></div></form>
   <div class="mf"><p class="err" id="err"></p><button class="btn ghost" data-close type="button">Cancel</button><button class="btn gold" form="f" type="submit" id="cs"></button></div>`, { mid: true });
  const f = $('#f', card), N = k => Math.max(0, Math.round(+f[k].value || 0)); let pick = null;
  const fill = () => { f.a.value = cur.prepared; f.b.value = cur.expected; f.c.value = heldBack(cur); };
  const draw = () => {
    const a = N('a'), b = N('b'), c = N('c'), out = pendOut(cur.id), ex = a - b - c, free = Math.max(0, ex - out);
    $('#err', card).textContent = ex < 0 ? 'That’s more guests than boxes, so nothing is extra.' : '';
    const ghost = { ...cur, prepared: a, expected: b, share: Math.max(0, ex), updated: now() };
    $('#cb', card).innerHTML = countBar(ghost, true); const sel = $('#cto', card);
    const to = free ? upcoming().filter(t => t.id !== cur.id && openNeed(t) > 0 && sameDay(t, cur) && planRun(cur, t).ok).sort((x, y) => hav(x, cur) - hav(y, cur)) : [];
    const t = to.find(x => x.id === (pick || toId)) || to[0]; pick = t ? t.id : null;
    sel.disabled = !t;
    sel.innerHTML = t ? to.map(x => `<option value="${esc(x.id)}"${x === t ? ' selected' : ''}>${esc(x.name)}, ${openNeed(x)} short</option>`).join('') : '<option>Nobody yet</option>';
    const no = !t && free && upcoming().filter(x => x.id !== cur.id && openNeed(x) > 0 && sameDay(x, cur)).sort((x, y) => fit(cur, x, free, openNeed(x)) - fit(cur, y, free, openNeed(y)))[0], np = no && planRun(cur, no);
    if (!t) { $('#ct', card).innerHTML = `<div class="goes">${free ? (no ? `<b>We can’t send this one.</b> ${esc(no.name)} is ${openNeed(no)} short, but the food is ready at ${esc(fmtT(np.pick))} and would arrive at ${esc(fmtT(np.arr))}, ${np.early > 0 ? `only ${np.early} minutes before maghrib` : 'after maghrib'}.` : 'Nobody in reach is short right now. Save the count and it shows on the map for others.') : 'Nothing to send yet.'}</div>`; $('#cs', card).textContent = 'Save count'; f.n_ = 0; return; }
    const n = Math.min(free, openNeed(t)), p = planRun(cur, t); f.n_ = n;
    $('#ct', card).innerHTML = `<div class="goes">${trip(cur, t).km.toFixed(1)} km away. <b>${n} meals</b> arrive at <b>${esc(fmtT(p.arr))}</b>, ${p.early} minutes before maghrib.${n >= openNeed(t) ? ` That covers everyone at ${esc(t.name)}.` : ` ${openNeed(t) - n} more would still be needed.`}</div>`;
    $('#cs', card).textContent = `Request a driver for ${n} meals`;
    getRoute(cur, t);
  };
  fill(); draw();
  $('#cto', card).onchange = e => { pick = e.target.value; draw(); };
  f.d.onchange = () => { cur = byId(f.d.value); pick = null; fill(); draw(); };
  ['a', 'b', 'c'].forEach(k => f[k].oninput = draw);
  $$('[data-s]', card).forEach(b => b.onclick = () => { const i = f[b.dataset.for]; i.value = Math.max(0, (+i.value || 0) + +b.dataset.s); draw(); });
  f.onsubmit = e => { e.preventDefault(); const a = N('a'), b = N('b'), c = N('c'); if (a - b - c < 0) return;
    pull(); const x = byId(cur.id); Object.assign(x, { prepared: a, expected: b, share: a - b - c, updated: now() }); save(); closeModal();
    if (pick && f.n_) startHandoff(x.id, pick, f.n_); else { refresh(); toast('Count saved'); } };
}
function shareDlg() {
  const ups = upcoming(), url = location.origin + location.pathname;
  const txt = T('waText')(ups.length, ups.reduce((a, d) => a + need(d), 0)) + ' ' + url;
  const card = openModal(`${mhead(T('shareTitle'), T('shareSub'))}<div class="mb"><div class="share-box"><div class="qr" id="qr"></div>
   <div style="display:grid;gap:12px;width:100%"><div class="copy"><input readonly value="${esc(url)}" aria-label="Link"><button class="btn glass" type="button" id="cp">${icon('copy')}${esc(T('copy'))}</button></div>
   <a class="btn gold" href="https://wa.me/?text=${encodeURIComponent(txt)}" target="_blank" rel="noopener">${icon('wa')}${esc(T('wa'))}</a></div></div></div>`);
  try { if (window.QRCode) new QRCode($('#qr', card), { text: url, width: 128, height: 128, colorDark: '#15122d', colorLight: '#ffffff', correctLevel: QRCode.CorrectLevel.M }); else $('#qr', card).remove(); } catch (e) { $('#qr', card).remove(); }
  $('#cp', card).onclick = async () => { const i = $('.copy input', card); try { await navigator.clipboard.writeText(i.value); $('#cp', card).innerHTML = icon('check') + esc(T('copied')); } catch (e) { i.select(); } };
}

let pickMap = null;
function driveDlg(d) {
  const edit = !!d, t = now(), base = d ? d.day : (t > maghrib(t) ? dayStart(t) + DAY : dayStart(t));
  let pick = d ? { lat: d.lat, lng: d.lng } : null, timeEdited = !!(d && d.time != null);
  const v = k => d ? esc(d[k] ?? '') : '';
  const num = (name, label, val, hint) => `<label class="fld">${esc(label)}<div class="stepper"><button type="button" data-s="-1" data-for="${name}">−</button><input name="${name}" type="number" min="0" inputmode="numeric" value="${val ?? ''}" placeholder="${esc(hint || '0')}"><button type="button" data-s="1" data-for="${name}">+</button></div></label>`;
  const card = openModal(`${mhead(edit ? T('dEdit') : T('dAdd'), T('dSub'))}
  <form class="mb" id="f" novalidate><div class="form2"><div style="display:grid;gap:14px">
   <div class="fs"><div class="fs-h">${icon('info')}${esc(T('fBasics'))}</div>
    <label class="fld">${esc(T('fName'))}<input name="name" value="${v('name')}" placeholder="Community Iftar" maxlength="60"></label>
    <label class="fld">${esc(T('fPlace'))}<input name="place" value="${v('place')}" placeholder="G-7 Markaz, community hall" maxlength="80"></label>
    <div class="fg3"><label class="fld">${esc(T('fDate'))}<input type="date" name="date" value="${ymd(base)}"></label>
    <label class="fld">${esc(T('fTime'))}<input type="time" name="time" value="${hhmm(d ? at(d) : maghrib(base))}"></label>
    <label class="fld">${esc(T('fPickup'))}<input type="time" name="pickup" value="${hhmm(d ? pickupAt(d) : maghrib(base) - 50 * MIN)}"></label></div>
    <small class="fld" id="mh" style="margin-top:-6px"></small></div>
   <div class="fs"><div class="fs-h">${icon('fork')}${esc(T('fCounts'))}</div><div class="fg">
    ${num('prepared', T('fPrep'), d?.prepared)}${num('expected', T('fExp'), d?.expected, T('fExpHint'))}${num('share', T('fShareM'), d?.share)}${num('seats', T('fSeatsM'), d?.seats)}</div></div>
   <div class="fs"><div class="fs-h">${icon('hand')}${esc(T('fVol'))}</div><div class="fg3">${ROLES.map(r => num('v_' + r, T('roles')[r], d?.vol[r])).join('')}</div></div>
   <div class="fs"><div class="fs-h">${icon('radius')}How far you deliver</div>
    <div class="range"><input type="range" name="radius" min="0.3" max="6" step="0.1" value="${d ? radiusOf(d) : 1.2}"><b id="radv"></b></div></div>
   <label class="fld">${esc(T('fNote'))}<textarea name="note" placeholder="${esc(T('fNotePh'))}" maxlength="280">${v('note')}</textarea></label>
  </div>
  <div class="pick"><div class="fs-h">${icon('pin')}${esc(T('fLoc'))} <small style="font-weight:500;color:var(--mute)">${esc(T('fLocHint'))}</small></div>
   <div class="geo fld"><svg class="i"><use href="#i-search"/></svg><input id="geoq" type="search" placeholder="${esc(T('geoPh'))}" autocomplete="off"><div class="geo-res" id="geores" hidden></div></div>
   <div class="pick-map"><div id="pickmap" dir="ltr"></div></div>
   <div class="pick-info" id="pinfo"></div></div></div></form>
  <div class="mf"><p class="err" id="err"></p><button class="btn ghost" data-close type="button">${esc(T('close'))}</button><button class="btn gold" form="f" type="submit">${icon('check')}${esc(T('save'))}</button></div>`,
  { wide: true, onClose: () => { if (pickMap) { pickMap.remove(); pickMap = null; } } });
  const f = $('#f', card);
  $$('[data-s]', card).forEach(b => b.onclick = () => { const i = f[b.dataset.for]; i.value = Math.max(0, (+i.value || 0) + +b.dataset.s); });
  const mh = () => { const [y, m, dd] = f.date.value.split('-').map(Number); if (!y) return; const day = localDay(y, m - 1, dd);
    $('#mh', card).textContent = T('fTimeHint')(fmtT(maghrib(day))); if (!timeEdited) { f.time.value = hhmm(maghrib(day)); f.pickup.value = hhmm(maghrib(day) - 50 * MIN); } };
  f.date.onchange = mh; f.time.oninput = () => timeEdited = true; mh();
  const rv = () => { $('#radv', card).textContent = (+f.radius.value).toFixed(1) + ' km'; drawPickRing(); };
  f.radius.oninput = rv;
  // map picker
  pickMap = new maplibregl.Map({ container: $('#pickmap', card), style: styleFor(st.layer), center: pick ? [pick.lng, pick.lat] : [CITY.lng, CITY.lat], zoom: pick ? 15.5 : 12, attributionControl: false, dragRotate: false });
  pickMap.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-left');
  let pm = null;
  const info = () => { const s = pick && (nearestSector(pick) || bearingWord(pick) + ' ' + CITY.name); $('#pinfo', card).innerHTML = pick ? `${icon('check')}<span><b>${esc(T('placed')(s))}</b> · ${pick.lat.toFixed(5)}, ${pick.lng.toFixed(5)}</span>` : `${icon('info')}<span>${esc(T('notPlaced'))}</span>`; };
  const setPick = (lat, lng, fly) => { pick = { lat, lng };
    if (!pm) { const el = document.createElement('div'); el.className = 'mkw'; el.innerHTML = `<div class="mk share" style="--c:#f3b562"><div class="mk-b" style="padding:4px"><span class="mi">${icon('pin')}</span></div><div class="mk-tail"></div><div class="mk-dot"></div></div>`;
      pm = new maplibregl.Marker({ element: el, anchor: 'bottom', draggable: true }).setLngLat([lng, lat]).addTo(pickMap);
      pm.on('dragend', () => { const p = pm.getLngLat(); pick = { lat: p.lat, lng: p.lng }; info(); drawPickRing(); }); } else pm.setLngLat([lng, lat]);
    if (fly) pickMap.flyTo({ center: [lng, lat], zoom: 14.6, duration: 900 }); info(); drawPickRing(); };
  function drawPickRing() {
    if (!pickMap || !pick || !pickMap.isStyleLoaded()) return;
    const data = { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [circle(pick.lat, pick.lng, +f.radius.value || 1)] } };
    if (pickMap.getSource('pr')) pickMap.getSource('pr').setData(data);
    else { pickMap.addSource('pr', { type: 'geojson', data }); pickMap.addLayer({ id: 'pr-f', type: 'fill', source: 'pr', paint: { 'fill-color': SUN, 'fill-opacity': .14 } }); pickMap.addLayer({ id: 'pr-l', type: 'line', source: 'pr', paint: { 'line-color': SUN, 'line-width': 2, 'line-dasharray': [2, 1.6] } }); }
  }
  pickMap.on('load', drawPickRing);
  if (pick) setPick(pick.lat, pick.lng, false);
  pickMap.on('click', e => setPick(e.lngLat.lat, e.lngLat.lng, false));
  setTimeout(() => pickMap && pickMap.resize(), 60); info(); rv();
  // geocoding (OpenStreetMap Nominatim, bounded to Islamabad)
  let gt = 0, lastQ = '';
  const gq = $('#geoq', card), gr = $('#geores', card);
  const search = async () => { const q = gq.value.trim(); if (q.length < 3 || q === lastQ) return; lastQ = q;
    try { const r = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&bounded=1&viewbox=${CITY.lng - .45},${CITY.lat + .32},${CITY.lng + .45},${CITY.lat - .32}&accept-language=en&q=${encodeURIComponent(q)}`);
      const j = await r.json(); gr.hidden = false;
      gr.innerHTML = j.length ? j.map((x, i) => `<button type="button" data-i="${i}">${icon('pin')}<span>${esc(x.display_name)}</span></button>`).join('') : `<button type="button" disabled>${esc(T('geoNone'))}</button>`;
      $$('button[data-i]', gr).forEach(b => b.onclick = () => { const x = j[+b.dataset.i]; setPick(+x.lat, +x.lon, true); gr.hidden = true; gq.value = x.name || x.display_name.split(',')[0];
        if (!f.place.value.trim()) f.place.value = x.display_name.split(',').slice(0, 2).join(',').trim(); });
    } catch (e) { gr.hidden = false; gr.innerHTML = `<button type="button" disabled>${esc(T('geoErr'))}</button>`; } };
  gq.oninput = () => { clearTimeout(gt); gt = setTimeout(search, 700); };
  gq.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); clearTimeout(gt); search(); } if (e.key === 'Escape') { e.stopPropagation(); gr.hidden = true; } };
  f.onsubmit = e => { e.preventDefault();
    const N = k => f[k].value === '' ? 0 : Math.max(0, Math.round(+f[k].value));
    const name = f.name.value.trim(), place = f.place.value.trim(), err = $('#err');
    f.name.classList.toggle('bad', !name); f.place.classList.toggle('bad', !place);
    if (!name || !place || !pick) { err.textContent = T('errReq'); return; }
    const prepared = N('prepared'), share = N('share'), seats = N('seats'), expected = f.expected.value === '' ? null : N('expected');
    if (share > Math.max(0, prepared - (expected || 0))) { err.textContent = T('errShare'); f.share.classList.add('bad'); return; }
    if (expected != null && seats > expected) { err.textContent = T('errSeats'); f.seats.classList.add('bad'); return; }
    const [y, m, dd] = f.date.value.split('-').map(Number), day = localDay(y, m - 1, dd);
    const tm = s => { const [h, mi] = s.split(':').map(Number); return h * 60 + mi; };
    const rec = { name, place, day, time: timeEdited ? tm(f.time.value) : null, pickup: tm(f.pickup.value), ready: null, prepared, expected, share, seats,
      vol: { driver: N('v_driver'), serving: N('v_serving'), setup: N('v_setup') }, note: f.note.value.trim(), updated: now(), lat: pick.lat, lng: pick.lng, sector: shortLabel(name, pick), radius: clamp(+f.radius.value || 1, .3, 8) };
    let id;
    if (d) { id = d.id; Object.assign(byId(id) || d, rec); } else { id = uid(); st.drives.push({ id, received: 0, host: '', ...rec }); }
    save(); closeModal(); st.when = ended(byId(id)) ? 'all' : 'up'; st.filter = 'all'; st.q = ''; $('#q').value = '';
    toMap(); refresh(); setTimeout(() => select(id, 'list'), 400); toast(T('toastSaved'));
  };
}

/* ================= routing between views ================= */
const VIEWS = ['explore', 'handoffs', 'drive', 'volunteer', 'seats'];
const view = () => { const h = location.hash.slice(1); return VIEWS.includes(h) ? h : 'explore'; };
let lastView = '';
function showView() {
  const v = view(), onMap = v === 'explore' || v === 'drive', changed = v !== lastView; lastView = v;
  $('#hero').hidden = v !== 'explore'; $('.foot').hidden = v === 'drive';
  ['handoffs', 'volunteer', 'seats'].forEach(k => $('#v-' + k).hidden = k !== v);
  $('#v-explore').hidden = !onMap; $('#shell').dataset.mode = v === 'drive' ? 'drive' : 'explore';
  if (v !== 'explore') $('#how').hidden = true;
  renderTabs(); overHero(); renderNav(); if (v !== 'drive') stopRecital();
  if (onMap) { startMap(); fitMapBox(); if (map && styleReady && flat !== (v === 'drive')) applyTerrain(); }
  if (v === 'explore') { renderLanding(); renderPanel(); placeCar(); if (changed) { jobKey = ''; fitAll(false); } }
  if (v === 'drive') { if (changed) { closePopup(); st.sel = null; jobKey = ''; } renderDrive(); }
  if (v === 'handoffs') renderHandoffs();
  if (v === 'volunteer') renderVolunteer();
  if (v === 'seats') renderSeats();
}
// change view now rather than on the next hashchange, so scrolling lands in the right place
function go(v) { if (view() !== v) history.pushState(null, '', '#' + v); showView(); }
function toMap() { go('explore'); $('#v-explore').scrollIntoView({ behavior: 'smooth' }); }
function refresh() { renderClock(); showView(); renderLayers(); }
const overHero = () => $('#top').classList.toggle('over', view() === 'explore' && scrollY < innerHeight * .62);
addEventListener('scroll', overHero, { passive: true });

/* ================= events ================= */
function handleAct(e) {
  if (e.__handled) return; e.__handled = true;
  if (e.target.closest('[data-close]')) { closeModal(); return; }
  const b = e.target.closest('[data-act]'); if (!b) return;
  const a = b.dataset.act, id = b.dataset.id, d = id && byId(id);
  switch (a) {
    case 'city': cityDlg(); break;
    case 'pickcity': { const c = [...CITIES, ...(st.cities || [])].find(x => x.id === id); if (c) { closeModal(); switchCity(c); } break; }
    case 'cityloc': cityFromLocation(b); break;
    case 'lgf': st.filter = st.filter === b.dataset.k ? 'all' : b.dataset.k; save(); renderPanel(); renderLayers(); fitAll(); break;
    case 'share': shareDlg(); break;
    case 'add': driveDlg(null); break;
    case 'edit': driveDlg(d); break;
    case 'reset': { startEvening(); const keep = { lang: 'en', layer: st.layer, me: st.me, tilt: st.tilt, city: st.city, cities: st.cities, wx: st.wx };
      const data = CITY.id === 'isb' ? seed() : freshen({ drives: st.drives }); me.seen = []; me.pick = null; saveMe();
      st = { filter: 'all', when: 'up', sort: 'time', q: '', sel: null, rf: 'all', ...keep, ...data }; save(); history.replaceState(null, '', '#explore'); location.reload(); break; }
    case 'sim': { if (simOn()) { clk = { on: false, set: Date.now() }; saveClock(); } else startEvening();
      Object.assign(st, CITY.id === 'isb' ? seed() : freshen({ drives: st.drives })); save(); refresh(); break; }
    case 'count': countDlg(null); break;
    case 'motion': try { localStorage.setItem('iftarmap.motion', matchMedia('(prefers-reduced-motion:reduce)').matches ? 'on' : 'off'); } catch (e) { /* ignore */ } scrollTo(0, 0); location.reload(); break;
    case 'accept': acceptRun(id); break;
    case 'picked': pickRun(id); break;
    case 'arrived': arriveRun(id); break;
    case 'drop': dropRun(id); break;
    case 'follow': if (follow) { follow = false; camRig = null; renderNav(); fitJob(); } else followCar(); break;
    case 'volrun': { pull(); const f = byId(b.dataset.f), t = byId(b.dataset.t), n = Math.min(+b.dataset.n, openShare(f), openNeed(t)); if (n < 1) { refresh(); break; }
      const h = { id: uid(), from: f.id, to: t.id, meals: n, step: 0, t: [now()] }; st.hand.push(h); me.pick = h.id; saveMe(); save(); refresh(); break; }
    case 'recite': recite(); break;
    case 'rundone': stopRecital(); me.seen.push(id); saveMe(); jobKey = ''; refresh(); break;
    case 'nextoffer': { const o = st.hand.filter(h => h.step === 0), i = o.findIndex(h => h.id === id); me.pick = o[(i + 1) % o.length].id; saveMe(); renderDrive(); break; }
    case 'receive': receiveRun(id, +$('#got-' + id).value); break;
    case 'bump': { const i = $('input', b.parentElement); i.value = clamp((+i.value || 0) + +b.dataset.n, +(i.min || 0), +(i.max || 999)); if (i.id === 'dCap') { me.cap = +i.value; saveMe(); } break; }
    case 'filter': st.filter = b.dataset.k; save(); renderPanel(); renderLayers(); fitAll(); break;
    case 'clear': st.filter = 'all'; st.when = 'up'; st.q = ''; $('#q').value = ''; save(); renderPanel(); fitAll(); break;
    case 'layer': setLayer(b.dataset.k); break;
    case 'tilt': setTilt(); break;
    case 'sel': select(id, 'list'); break;
    case 'fit': fitAll(); break;
    case 'locate': locate(); break;
    case 'vol': claimDlg(d); break;
    case 'claim': claimDlg(d, b.dataset.r); break;
    case 'unclaim': { const c = st.claims.find(x => x.id === id); st.claims = st.claims.filter(x => x.id !== id); save(); refresh(); toast(T('toastRemoved'), { undo: () => { st.claims.push(c); save(); refresh(); } }); break; }
    case 'seat': seatDlg(d); break;
    case 'unseat': { const r = st.resv.find(x => x.id === id); st.resv = st.resv.filter(x => x.id !== id); save(); refresh(); toast(T('toastRemoved'), { undo: () => { st.resv.push(r); save(); refresh(); } }); break; }
    case 'offer': countDlg(d, b.dataset.t); break;
    case 'hand': startHandoff(b.dataset.f, b.dataset.t, +b.dataset.n); break;
    case 'hcancel': { const h = findRun(id); if (!h || h.step !== 0) { toast('A driver has already accepted this one.'); refresh(); break; } st.hand = st.hand.filter(x => x.id !== id); save(); refresh(); toast('Request cancelled', { undo: () => { pull(); st.hand.push(h); save(); refresh(); } }); break; }
    case 'rf': st.rf = b.dataset.k; save(); renderVolunteer(); break;
  }
}
document.addEventListener('click', handleAct);
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#modal').hidden) closeModal(); });
addEventListener('hashchange', () => { showView(); scrollTo({ top: 0, behavior: 'instant' }); });
addEventListener('popstate', () => showView());
$('#when').onchange = e => { st.when = e.target.value; save(); renderPanel(); fitAll(); };
$('#sort').onchange = e => { st.sort = e.target.value; save(); if (st.sort === 'near' && !st.me) locate(() => renderPanel()); else renderPanel(); };
let qt = 0;
$('#q').oninput = e => { clearTimeout(qt); qt = setTimeout(() => { st.q = e.target.value; renderPanel(); if (st.q) fitAll(); }, 150); };

/* ================= boot ================= */
let mapStarted = false;
function startMap() {
  if (mapStarted || introT0) return; mapStarted = true;
  try { initMap(); fitMapBox(); renderMarkers(); } catch (err) { console.error(err); $('#map').innerHTML = '<div class="empty" style="margin:20px 20px 20px 440px">The map didn’t load. Check your connection and refresh.</div>'; return; }
  if (!st.sel) fitAll(false);
}
history.scrollRestoration = 'manual'; // a reload always opens on the landing view
applyI18n(); save();
if (window.systemCalm) { const b = $('#motion'); b.hidden = false; b.textContent = matchMedia('(prefers-reduced-motion:reduce)').matches ? 'Turn on motion' : 'Turn off motion'; }
const introMs = playIntro();
refresh();
// the map starts once the opening shot has finished, so neither steals frames from the other
setTimeout(() => { introT0 = 0; startMap(); }, introMs ? introMs + 80 : 0);
addEventListener('wheel', () => { if (introT0) { introT0 = 0; startMap(); } }, { passive: true, once: true });
loadWeather(); pump();
setInterval(tick, 1000);
let minute = '';
setInterval(() => { const k = fmtT(now()); if (k === minute) return; minute = k; renderClock(); if (!$('#modal').hidden || pumping) return; const v = view();
  if (v === 'explore') { renderLanding(); renderMatches(); } if (v === 'handoffs' && !st.hand.some(atDoor)) renderHandoffs(); }, 5000);
})();
