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
const pickupAt = d => d.pickup == null ? at(d) - 50 * MIN : d.day + d.pickup * MIN;
// run fn as if another city were selected (for the city picker's per-city times)
function withCity(c, fn) { const o = CITY; setCityVars(c); try { return fn(); } finally { setCityVars(o); } }

/* Hijri calendar (Umm al-Qura) */
const HF = {};
const hfmt = o => { const k = JSON.stringify(o); try { return HF[k] || (HF[k] = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { ...o, timeZone: 'UTC' })); } catch (e) { return null; } };
const hijri = ms => { const f = hfmt({ day: 'numeric', month: 'long', year: 'numeric' }); return f ? f.format(noonOf(ms)).replace(/\s*AH$/, ' AH') : ''; };
const hPart = (ms, k) => { const f = hfmt({ [k]: 'numeric' }); return f ? +f.format(noonOf(ms)).replace(/\D+/g, '') : 0; };
let ramCache = null;
function ramadanInfo(t) {
  const key = ymd(t) + CITY.id; if (ramCache && ramCache.k === key) return ramCache.v;
  let v = null;
  if (hPart(t, 'month') === 9) v = { now: true, day: hPart(t, 'day') };
  else for (let i = 1; i < 390; i++) if (hPart(t + i * DAY, 'month') === 9) { v = { now: false, days: i, year: hPart(t + i * DAY, 'year') }; break; }
  ramCache = { k: key, v }; return v;
}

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
const KEY = 'iftarmap.v2';
const CKEY = id => 'iftarmap.city.' + id;
const sub = s => typeof s === 'string' ? s.replace(/\{city\}/g, CITY.name) : s;
const T = k => { const v = I18N.en[k]; return typeof v === 'function' ? (...a) => sub(v(...a)) : sub(v); };

// [prepared, expected, share, seats, vol, note, minutes-since-update, day offset, received]
const TPL = [
  [80, 130, 0, 0, { driver: 0, serving: 2, setup: 1 }, 'Community iftar at the neighbourhood hall. Volunteers check in at the entrance.', 25, 0],
  [200, 140, 60, 0, { driver: 2, serving: 0, setup: 0 }, 'Packed boxes (rice, dates, water) ready an hour before iftar. Drivers collect from the back gate.', 50, 0],
  [120, 120, 0, 5, { driver: 0, serving: 1, setup: 0 }, 'Come on your own or with a friend. The welcome table opens 20 minutes before iftar.', 95, 0],
  [60, null, 0, 0, { driver: 0, serving: 2, setup: 2 }, 'Roadside iftar for commuters, drivers and workers. Head count is posted around asr.', 180, 0],
  [150, 110, 40, 10, { driver: 1, serving: 0, setup: 1 }, 'Mats laid out in the courtyard. Families welcome — separate seating available.', 40, 0],
  [90, 120, 0, 8, { driver: 0, serving: 2, setup: 0 }, 'Iftar in the mosque courtyard, with a separate area for women.', 70, 0],
  [70, 110, 0, 4, { driver: 1, serving: 2, setup: 0 }, 'Long tables along the market lane. Many shopkeepers and labourers join here.', 35, 0],
  [180, 150, 30, 0, { driver: 1, serving: 0, setup: 0 }, 'Restaurant partners cook extra every evening. Food is boxed and ready to go.', 60, 0],
  [100, 100, 0, 12, { driver: 0, serving: 0, setup: 2 }, 'Hosted by the residents’ association. Students and travellers very welcome.', 120, 0],
  [70, 90, 0, 6, { driver: 0, serving: 3, setup: 2 }, 'Stalls close an hour before maghrib; iftar is served at the main gate.', 30, 1],
  [140, 140, 0, 0, { driver: 0, serving: 0, setup: 0 }, 'Thank you to everyone who helped — 40 meals arrived just in time.', 1500, -1, 40]
];
function seedFrom(spots) {
  const t = Date.now(), today = dayStart(t), base = t > maghrib(today) + 60 * MIN ? today + DAY : today;
  return { drives: spots.slice(0, TPL.length).map((s, i) => { const [prepared, expected, share, seats, vol, note, upd, o, received = 0] = TPL[i];
    return { id: s.id || 'd' + i, name: s.name, sector: s.sector, place: s.place, lat: s.lat, lng: s.lng, day: base + o * DAY, time: null, pickup: null,
      prepared, expected, share, seats, vol: { ...vol }, note: s.note || note, updated: t - upd * MIN, received, host: '' }; }), hand: [], claims: [], resv: [] };
}
const ISB = [
  ['g7', 'G-7 Neighbourhood Iftar', 'G-7', 'Sitara Market, G-7 Markaz', 33.7046, 73.0701, 'Community iftar at the neighbourhood hall above the bakery. Volunteers check in at the entrance.'],
  ['f7', 'F-7 Community Kitchen', 'F-7', 'Jinnah Super, F-7 Markaz', 33.7206, 73.0568, 'Packed boxes (biryani, dates, water) ready from 4:15 pm. Drivers collect from the back gate.'],
  ['f8', 'F-8 Community Table', 'F-8', 'F-8 Markaz, park side', 33.7108, 73.0380],
  ['g8', 'G-8 Street Iftar', 'G-8', 'G-8 Markaz, main road', 33.6946, 73.0510],
  ['g9', 'Karachi Company Dastarkhwan', 'G-9', 'Karachi Company, G-9 Markaz', 33.6883, 73.0338, 'Mats laid out in the plaza. Families welcome — separate seating available.'],
  ['i8', 'I-8 Masjid Iftar', 'I-8', 'I-8 Markaz mosque courtyard', 33.6676, 73.0769],
  ['g6', 'Aabpara Market Iftar', 'G-6', 'Aabpara Market, G-6', 33.7080, 73.0878],
  ['f10', 'F-10 Markaz Kitchen', 'F-10', 'F-10 Markaz, near the fountain', 33.6952, 73.0127],
  ['g11', 'G-11 Community Iftar', 'G-11', 'G-11 Markaz', 33.6676, 72.9978, 'Hosted by the residents’ welfare association. Students from nearby hostels very welcome.'],
  ['h9', 'H-9 Itwar Bazaar Iftar', 'H-9', 'H-9 weekly bazaar, main gate', 33.6770, 73.0520],
  ['f6', 'F-6 Supermarket Iftar', 'F-6', 'Kohsar Market side, F-6', 33.7268, 73.0774, 'Thank you to everyone who helped — 40 meals arrived from F-7 just in time.']
].map(([id, name, sector, place, lat, lng, note]) => ({ id, name, sector, place, lat, lng, note }));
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

let st = { lang: 'en', filter: 'all', when: 'up', sort: 'time', q: '', sel: null, layer: 'dark', mob: 'map', rf: 'all', me: null, city: CITIES[0], cities: [] };
try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && Array.isArray(s.drives)) Object.assign(st, s); } catch (e) { /* ignore */ }
st.lang = 'en';
if (!st.city || st.city.lat == null) st.city = CITIES[0];
setCityVars(st.city);
if (!st.drives) Object.assign(st, seed());
if (!['all', 'need', 'share', 'seats', 'cov', 'unk'].includes(st.filter)) st.filter = 'all';
st.sel = null; st.q = '';
const save = () => { try { const { sel, q, ...rest } = st; localStorage.setItem(KEY, JSON.stringify(rest)); localStorage.setItem(CKEY(CITY.id), JSON.stringify({ drives: st.drives, hand: st.hand, claims: st.claims, resv: st.resv })); } catch (e) { /* ignore */ } };
const loadCity = id => { try { const s = JSON.parse(localStorage.getItem(CKEY(id))); return s && Array.isArray(s.drives) && s.drives.length ? s : null; } catch (e) { return null; } };

/* ================= derived ================= */
const byId = id => st.drives.find(d => d.id === id);
const now = () => Date.now();
const ended = d => now() > at(d) + 45 * MIN;
const pendIn = id => st.hand.filter(h => h.to === id && h.step < 3).reduce((a, h) => a + h.meals, 0);
const pendOut = id => st.hand.filter(h => h.from === id && h.step < 3).reduce((a, h) => a + h.meals, 0);
const need = d => d.expected == null ? 0 : Math.max(0, d.expected - d.prepared);
const status = d => ended(d) ? 'past' : need(d) > 0 ? 'need' : d.share > 0 ? 'share' : d.expected == null ? 'unk' : 'cov';
const COL = { need: '#ff7a85', share: '#5eb0ff', cov: '#34d399', unk: '#b4a0ff', past: '#5b6684' };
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
function whenBadge(d) {
  if (ended(d)) return `<span class="when-b">${esc(T('ended'))}</span>`;
  const diff = at(d) - now();
  if (diff > 0 && diff < 6 * 36e5) return `<span class="when-b soon">${esc(T('inT')(hmStr(diff)))}</span>`;
  return `<span class="when-b">${esc(dayLabel(d.day))}</span>`;
}

function matches() {
  const ups = upcoming(), rem = {};
  ups.forEach(d => rem[d.id] = Math.max(0, d.share - pendOut(d.id)));
  const needs = ups.map(d => ({ d, n: need(d) - pendIn(d.id) })).filter(x => x.n > 0).sort((a, b) => b.n - a.n);
  const out = [];
  for (const { d, n } of needs) {
    const c = ups.filter(s => s.id !== d.id && rem[s.id] > 0 && sameDay(s, d))
      .map(s => ({ s, give: Math.min(rem[s.id], n), km: hav(s, d) }))
      .sort((a, b) => ((b.give >= n) - (a.give >= n)) || a.km - b.km)[0];
    if (!c) continue;
    out.push({ from: c.s, to: d, send: c.give, spare: rem[c.s.id], short: n, km: c.km });
    rem[c.s.id] -= c.give;
  }
  return out;
}

/* ================= routing (OSRM) ================= */
const routes = {};
try { Object.assign(routes, JSON.parse(localStorage.getItem('iftarmap.routes') || '{}')); } catch (e) { /* ignore */ }
const rkey = (a, b) => `${a.lat.toFixed(4)},${a.lng.toFixed(4)};${b.lat.toFixed(4)},${b.lng.toFixed(4)}`;
const pending = {};
function getRoute(a, b) {
  const k = rkey(a, b);
  if (routes[k]) return routes[k];
  if (!pending[k]) {
    pending[k] = fetch(`https://router.project-osrm.org/route/v1/driving/${a.lng},${a.lat};${b.lng},${b.lat}?overview=full&geometries=geojson`)
      .then(r => r.ok ? r.json() : Promise.reject())
      .then(j => { const r = j.routes[0]; routes[k] = { c: r.geometry.coordinates.map(([x, y]) => [+y.toFixed(5), +x.toFixed(5)]), km: r.distance / 1000, min: r.duration / 60, real: true }; })
      .catch(() => { const km = hav(a, b) * 1.35; routes[k] = { c: [[a.lat, a.lng], [b.lat, b.lng]], km, min: km / 28 * 60, real: false }; })
      .finally(() => { try { localStorage.setItem('iftarmap.routes', JSON.stringify(routes)); } catch (e) { /* ignore */ } routeUpdated(); });
  }
  return null;
}
let routeTimer = 0;
function routeUpdated() { clearTimeout(routeTimer); routeTimer = setTimeout(() => { drawRoutes(); if (view() === 'explore') renderMatches(); if (view() === 'handoffs') renderHandoffs(); }, 60); }
const routeLabel = (a, b) => { const r = getRoute(a, b); return r ? T('route')(r.km.toFixed(1), Math.max(1, Math.round(r.min))) : T('routeLoading'); };

/* ================= toasts & modal ================= */
function toast(msg, o = {}) {
  const el = document.createElement('div'); el.className = 'toast';
  el.innerHTML = `<span class="ic" style="--c:${o.c || '#34d399'}">${icon(o.i || 'check')}</span><span>${esc(msg)}</span>${o.undo ? `<button type="button">${esc(T('undo'))}</button>` : ''}`;
  $('#toasts').append(el);
  const kill = () => { el.classList.add('out'); setTimeout(() => el.remove(), 260); };
  if (o.undo) $('button', el).onclick = () => { o.undo(); kill(); };
  setTimeout(kill, o.undo ? 5000 : 2800);
}
let onModalClose = null, lastFocus = null;
function openModal(html, o = {}) {
  lastFocus = document.activeElement;
  const card = $('#modalCard'); card.className = 'modal-card' + (o.wide ? ' wide' : ''); card.innerHTML = html;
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
const driveSummary = d => `<div class="summary"><span class="ic" style="--c:${COL[status(d)]}">${icon(ICON[status(d)])}</span><div><b>${esc(d.name)}</b><small>${esc(d.place)} · ${esc(dayLabel(d.day))} · ${esc(fmtT(at(d)))}</small></div></div>`;

/* ================= map (MapLibre GL · OpenFreeMap vector tiles, custom styled) ================= */
const ESRI = 'https://server.arcgisonline.com/ArcGIS/rest/services/';
const OMT = 'https://tiles.openfreemap.org/planet';
const GLYPHS = 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf';
const NAME = ['coalesce', ['get', 'name:en'], ['get', 'name:latin'], ['get', 'name_int']];
const PAL = {
  dark: { bg: '#0a1122', res: '#0d1629', com: '#111c35', green: '#0b1f2b', park: '#0d2532', water: '#0a2447', waterway: '#1a4b82', minor: '#1a2745', mid: '#2b3d68', major: '#5a74b8', glow: .28,
    b1: '#1c2c55', b2: '#2b4580', b3: '#4f72c4', bflat: '#16223f', road: '#9fb0d6', halo: '#0a1122', sub: '#c7d3f0', city: '#f4c46a', mosque: '#f4c46a',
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
      { id: 'l-road', type: 'symbol', source: S, 'source-layer': 'transportation_name', minzoom: 13, filter: inList('class', ['primary', 'secondary', 'tertiary', 'trunk', 'motorway']),
        layout: { 'symbol-placement': 'line', 'text-field': NAME, 'text-font': ['Noto Sans Regular'], 'text-size': 11.5, 'text-letter-spacing': .04 }, paint: { 'text-color': p.road, 'text-halo-color': p.halo, 'text-halo-width': 1.6 } },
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
function applyTerrain() {
  if (!map || !styleReady) return;
  try { map.setTerrain(tiltOn() ? { source: 'dem', exaggeration: 1.5 } : null); } catch (e) { /* style without dem */ }
  const p = PAL[st.layer] || PAL.dark;
  try { if (map.setSky) map.setSky({ 'sky-color': p.sky, 'horizon-color': p.horizon, 'fog-color': p.fog, 'sky-horizon-blend': .6, 'horizon-fog-blend': .7, 'fog-ground-blend': .35, 'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 1, 12, 0] }); } catch (e) { /* older engine */ }
}

let map, markers = [], routeMarks = [], meMarker, popup, popupFor = null, suppressClose = false, styleReady = false, dashTimer = 0;
const DASH = [[0, 4, 3], [.5, 4, 2.5], [1, 4, 2], [1.5, 4, 1.5], [2, 4, 1], [2.5, 4, .5], [3, 4, 0], [0, .5, 3, 3.5], [0, 1, 3, 3], [0, 1.5, 3, 2.5], [0, 2, 3, 2], [0, 2.5, 3, 1.5], [0, 3, 3, 1], [0, 3.5, 3, .5]];
const cityBounds = () => [[CITY.lng - .9, CITY.lat - .65], [CITY.lng + .9, CITY.lat + .65]];
function addOverlays() {
  if (map.getSource('routes')) return;
  // service-area rings (draped on terrain, under the 3D buildings)
  map.addSource('rings', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  const below = map.getLayer('b-3d') ? 'b-3d' : undefined;
  map.addLayer({ id: 'ring-fill', type: 'fill', source: 'rings', paint: { 'fill-color': ['get', 'c'], 'fill-opacity': ['case', ['get', 'on'], .11, .06] } }, below);
  map.addLayer({ id: 'ring-glow', type: 'line', source: 'rings', filter: ['get', 'on'], paint: { 'line-color': ['get', 'c'], 'line-width': 10, 'line-blur': 8, 'line-opacity': .5 } }, below);
  map.addLayer({ id: 'ring-line', type: 'line', source: 'rings', paint: { 'line-color': ['get', 'c'], 'line-width': ['case', ['get', 'on'], 2.6, 1.3], 'line-opacity': ['case', ['get', 'on'], 1, .6], 'line-dasharray': [2, 1.6] } }, below);
  map.addSource('routes', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  map.addLayer({ id: 'route-glow', type: 'line', source: 'routes', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': ['get', 'c'], 'line-width': 18, 'line-blur': 9, 'line-opacity': .45 } });
  map.addLayer({ id: 'route-base', type: 'line', source: 'routes', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#060914', 'line-width': 8, 'line-opacity': .85 } });
  map.addLayer({ id: 'route-line', type: 'line', source: 'routes', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': ['get', 'c'], 'line-width': 5, 'line-dasharray': DASH[0] } });
}
function animateDash() {
  if (matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  let i = 0; clearInterval(dashTimer);
  dashTimer = setInterval(() => { if (styleReady && map.getLayer('route-line') && ['explore', 'pilot'].includes(view())) { i = (i + 1) % DASH.length; map.setPaintProperty('route-line', 'line-dasharray', DASH[i]); } }, 70);
}
function initMap() {
  map = new maplibregl.Map({ container: 'map', style: styleFor(st.layer), center: [CITY.lng, CITY.lat], zoom: 12.6, pitch: tiltOn() ? 55 : 0, bearing: tiltOn() ? -18 : 0, maxPitch: 75,
    maxBounds: cityBounds(), attributionControl: false, dragRotate: true, cooperativeGestures: false, fadeDuration: 150 });
  map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'bottom-right');
  map.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-right');
  map.on('style.load', () => { styleReady = true; addOverlays(); applyTerrain(); drawRoutes(); drawRings(); });
  const shut = () => $$('.maplibregl-ctrl-attrib').forEach(e => { e.classList.remove('maplibregl-compact-show'); e.removeAttribute('open'); });
  map.on('load', shut); map.on('resize', () => setTimeout(shut, 0)); map.once('idle', shut);
  // credits stay folded until the user taps the (i) button themselves
  map.getContainer().addEventListener('click', e => { const b = e.target.closest('.maplibregl-ctrl-attrib-button'); if (b) b.parentElement.toggleAttribute('data-user'); });
  popup = new maplibregl.Popup({ className: 'pp', offset: { bottom: [0, -58], top: [0, 6], left: [14, -30], right: [-14, -30] }, maxWidth: '320px', closeButton: true, focusAfterOpen: false });
  popup.on('close', () => { if (suppressClose) return; if (popupFor && st.sel === popupFor) { st.sel = null; popupFor = null; renderMarkers(); renderList(); } });
  const zc = () => { const c = map.getContainer().classList, z = map.getZoom(), narrow = map.getContainer().clientWidth < 560; c.toggle('narrow', narrow); c.toggle('lowzoom', z < 14); c.toggle('z12', z < 13 && narrow); };
  map.on('zoom', zc); map.on('resize', zc); zc();
  animateDash();
  if (st.me) drawMe();
}
function setLayer(k) {
  if (k === st.layer) return;
  st.layer = k; save(); renderLayers(); styleReady = false;
  map.setStyle(styleFor(k));
}
function setTilt() {
  st.tilt = st.tilt === false; save(); renderLayers(); applyTerrain();
  if (st.tilt) map.easeTo({ pitch: 60, bearing: -20, zoom: Math.max(map.getZoom(), 15.4), duration: 1400 });
  else map.easeTo({ pitch: 0, bearing: 0, duration: 900 });
}
// how much of the map the floating panel covers (desktop only)
const panelPad = () => { const pn = document.getElementById('panel'); return pn && getComputedStyle(pn).position === 'absolute' ? pn.offsetWidth + 16 : 0; };
// zoom that frames a drive's whole service area
const ringZoom = d => { const h = map.getContainer().clientHeight || 700, mpp = 2 * radiusOf(d) * 1000 / (h * .62); return clamp(Math.log2(156543.03 * Math.cos(d.lat * Math.PI / 180) / mpp) - (tiltOn() ? .6 : 0), 13.4, 15.8); };
const panelOffset = () => { const w = panelPad() / 2; return document.documentElement.dir === 'rtl' ? -w : w; };
function markerHTML(d) {
  const s = status(d), on = st.sel === d.id;
  return `<div class="mk ${s}${on ? ' on' : ''}${s === 'past' ? ' past' : ''}" style="--c:${COL[s]}"><div class="mk-b"><span class="mi">${icon(ICON[s])}</span><span class="mk-t"><b>${esc(on ? trunc(d.name, 26) : d.sector)}</b><small>${esc(pinStat(d))}</small></span></div><div class="mk-tail"></div><div class="mk-dot"></div></div>`;
}
function renderMarkers() {
  if (!map) return;
  if (view() === 'pilot') { drawPilotPins(); return; }
  markers.forEach(m => m.remove()); markers = [];
  for (const d of visible()) {
    const el = document.createElement('button');
    el.type = 'button'; el.className = 'mkw'; el.innerHTML = markerHTML(d);
    el.setAttribute('aria-label', `${d.name} — ${pinStat(d)}`); el.title = `${d.name} — ${pinStat(d)}`;
    el.style.zIndex = st.sel === d.id ? 30 : status(d) === 'need' ? 20 : 10;
    el.addEventListener('click', e => { e.stopPropagation(); select(d.id, 'map'); });
    markers.push(new maplibregl.Marker({ element: el, anchor: 'bottom', opacityWhenCovered: '1' }).setLngLat([d.lng, d.lat]).addTo(map));
  }
  drawRings();
}
let ringLbl = null;
function drawRings() {
  if (!map) return;
  if (view() === 'pilot') {
    if (styleReady) map.getSource('rings')?.setData({ type: 'FeatureCollection', features: [] });
    ringLbl?.remove();
    ringLbl = null;
    return;
  }
  const v = visible().filter(d => !ended(d));
  const feats = v.map(d => ({ type: 'Feature', properties: { c: COL[status(d)], on: st.sel === d.id }, geometry: { type: 'Polygon', coordinates: [circle(d.lat, d.lng, radiusOf(d))] } }));
  feats.sort((a, b) => a.properties.on - b.properties.on);
  if (styleReady && map.getSource('rings')) map.getSource('rings').setData({ type: 'FeatureCollection', features: feats });
  if (ringLbl) { ringLbl.remove(); ringLbl = null; }
  const d = st.sel && byId(st.sel);
  if (d && !ended(d)) {
    const el = document.createElement('div'); el.className = 'rlbl'; el.style.setProperty('--c', COL[status(d)]);
    el.innerHTML = `${icon('radius')}<span>Serves ${radiusOf(d)} km around</span>`;
    ringLbl = new maplibregl.Marker({ element: el, anchor: 'top', opacityWhenCovered: '1' }).setLngLat([d.lng, d.lat - radiusOf(d) / 110.574]).addTo(map);
  }
}
function drawRoutes() {
  if (!map) return;
  if (view() === 'pilot') { drawPilotRoute(); return; }
  routeMarks.forEach(m => m.remove()); routeMarks = [];
  const ids = new Set(visible().map(d => d.id));
  const list = st.when === 'past' ? [] : matches().filter(m => ids.has(m.from.id) && ids.has(m.to.id)).map(m => ({ a: m.from, b: m.to, n: m.send, live: false }))
    .concat(st.hand.filter(h => h.step < 3).map(h => ({ a: byId(h.from), b: byId(h.to), n: h.meals, live: true })).filter(x => x.a && x.b && ids.has(x.a.id) && ids.has(x.b.id)));
  const feats = [];
  for (const x of list) {
    const r = getRoute(x.a, x.b), coords = r ? r.c : [[x.a.lat, x.a.lng], [x.b.lat, x.b.lng]];
    feats.push({ type: 'Feature', properties: { c: x.live ? '#34d399' : '#f4c46a' }, geometry: { type: 'LineString', coordinates: coords.map(([la, ln]) => [ln, la]) } });
    const mid = coords[Math.floor(coords.length / 2)], el = document.createElement('div');
    el.className = 'rt' + (x.live ? ' live' : ''); el.innerHTML = `${icon(x.live ? 'truck' : 'box')}${esc(T('meals')(x.n))}${r ? ` · ${r.km.toFixed(1)} km` : ''}`;
    routeMarks.push(new maplibregl.Marker({ element: el, anchor: 'center', opacityWhenCovered: '1' }).setLngLat([mid[1], mid[0]]).addTo(map));
  }
  if (styleReady && map.getSource('routes')) map.getSource('routes').setData({ type: 'FeatureCollection', features: feats });
}
function popupHTML(d) {
  const s = status(d), sl = seatsLeft(d), hp = helpers(d), past = s === 'past';
  return `<div class="pop"><div class="pop-h"><span class="ic" style="--c:${COL[s]}">${icon(ICON[s])}</span><div><h4>${esc(d.name)}</h4><div class="sub">${esc(d.place)}</div></div></div>
  <div class="pop-when">${icon('cal')}${esc(dayLabel(d.day))} · ${esc(fmtT(at(d)))} ${whenBadge(d)}</div>
  ${coverage(d)}${tagsHTML(d)}
  <div class="acts"><a class="btn sm glass" href="https://www.google.com/maps/dir/?api=1&destination=${d.lat},${d.lng}" target="_blank" rel="noopener">${icon('nav')}${esc(T('directions'))}</a>
  ${!past && sl > 0 ? `<button class="btn sm gold" data-act="seat" data-id="${esc(d.id)}">${icon('seat')}${esc(T('seatBtn'))}</button>` : ''}
  ${!past && hp > 0 && !(sl > 0) ? `<button class="btn sm gold" data-act="vol" data-id="${esc(d.id)}">${icon('hand')}${esc(T('helpBtn'))}</button>` : ''}
  ${!past && d.share - pendOut(d.id) > 0 && !(sl > 0) && !(hp > 0) ? `<button class="btn sm gold" data-act="offer" data-id="${esc(d.id)}">${icon('box')}${esc(T('offer'))}</button>` : ''}</div></div>`;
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
  if (view() === 'pilot') { fitPilot(animate); return; }
  const v = visible(); if (!v.length) return;
  map.resize();
  const b = new maplibregl.LngLatBounds(); v.forEach(d => b.extend([d.lng, d.lat]));
  const small = map.getContainer().clientWidth < 560;
  const pp = panelPad(), rtl = document.documentElement.dir === 'rtl';
  const pad = small ? { top: 110, bottom: 50, left: 30, right: 30 } : { top: 140, bottom: 100, left: 110 + (rtl ? 0 : pp), right: 110 + (rtl ? pp : 0) };
  map.fitBounds(b, { padding: pad, maxZoom: 15, pitch: tiltOn() ? 50 : 0, bearing: tiltOn() ? -18 : 0, duration: animate ? 1400 : 0 });
}
function drawMe() {
  if (!map || !st.me) return;
  if (meMarker) meMarker.remove();
  const el = document.createElement('div'); el.className = 'me-dot';
  meMarker = new maplibregl.Marker({ element: el }).setLngLat([st.me.lng, st.me.lat]).addTo(map);
}
function locate(then) {
  const b = $('[data-act=locate]'); b && b.classList.add('busy');
  if (!navigator.geolocation) { b && b.classList.remove('busy'); toast(T('locErr'), { c: '#ff7a85', i: 'info' }); return; }
  navigator.geolocation.getCurrentPosition(p => {
    b && b.classList.remove('busy');
    st.me = { lat: p.coords.latitude, lng: p.coords.longitude }; save(); drawMe();
    if (map) map.flyTo({ center: [st.me.lng, st.me.lat], zoom: 14.5, duration: 1200 });
    then && then();
  }, () => { b && b.classList.remove('busy'); toast(T('locErr'), { c: '#ff7a85', i: 'info' }); if (st.sort === 'near') { st.sort = 'time'; renderPanel(); } }, { enableHighAccuracy: true, timeout: 10000 });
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
function coverage(d) {
  if (d.expected == null) return `<div class="cov"><div class="cov-bar"><i style="width:100%;background:repeating-linear-gradient(45deg,rgba(180,160,255,.35) 0 6px,rgba(180,160,255,.12) 6px 12px)"></i></div><div class="cov-l"><span>${esc(T('covL')(d.prepared, null))}</span></div></div>`;
  const pct = d.expected ? Math.min(100, Math.round(d.prepared / d.expected * 100)) : 100;
  const way = d.expected ? Math.min(100 - pct, Math.round(pendIn(d.id) / d.expected * 100)) : 0;
  const c = pct >= 100 ? COL.cov : COL[status(d)] === COL.past ? COL.past : pct >= 75 ? '#f4c46a' : COL.need;
  return `<div class="cov"><div class="cov-bar"><i style="width:${pct}%;background:${c}"></i>${way ? `<i style="width:${way}%;background:repeating-linear-gradient(45deg,#34d399 0 5px,rgba(52,211,153,.35) 5px 10px)"></i>` : ''}</div><div class="cov-l"><span>${esc(T('covL')(d.prepared, d.expected))}</span><span>${esc(T('covPct')(pct))}</span></div></div>`;
}
function tagsHTML(d) {
  const s = status(d), past = s === 'past', t = [];
  if (s === 'need') t.push(`<span class="tag" style="--c:${COL.need}">${esc(T('tShort')(need(d)))}</span>`);
  if (s === 'share') t.push(`<span class="tag" style="--c:${COL.share}">${icon('box')}${esc(T('tSpare')(d.share))}</span>`);
  if (s === 'cov') t.push(`<span class="tag" style="--c:${COL.cov}">${icon('check')}${esc(T('tCov'))}</span>`);
  if (s === 'unk') t.push(`<span class="tag" style="--c:${COL.unk}">${esc(T('tUnk'))}</span>`);
  const w = pendIn(d.id);
  if (w && !past) t.push(`<span class="tag" style="--c:${COL.cov}">${icon('truck')}${esc(T('tWay')(w))}</span>`);
  const sl = seatsLeft(d); if (sl > 0 && !past) t.push(`<span class="tag" style="--c:#f4c46a">${icon('seat')}${esc(T('tSeats')(sl))}</span>`);
  const hp = helpers(d); if (hp > 0 && !past) t.push(`<span class="tag" style="--c:#b4a0ff">${icon('hand')}${esc(T('tHelp')(hp))}</span>`);
  return t.length ? `<div class="tags">${t.join('')}</div>` : '';
}
function driveHTML(d) {
  const s = status(d), on = st.sel === d.id, past = s === 'past', sl = seatsLeft(d), hp = helpers(d), spare = d.share - pendOut(d.id);
  const dist = st.me ? ` · ${hav(st.me, d).toFixed(1)} km` : '';
  return `<article class="drive${on ? ' on' : ''}${past ? ' past' : ''}" id="d-${esc(d.id)}">
  <button class="dh" data-act="sel" data-id="${esc(d.id)}" aria-expanded="${on}">
    <span class="ic" style="--c:${COL[s]}">${icon(ICON[s])}</span>
    <span class="dt"><span class="drow"><strong>${esc(d.name)}</strong>${whenBadge(d)}</span><small><span>${icon('pin')}${esc(d.place)}${esc(dist)}</span><span>${icon('clock')}${esc(fmtT(at(d)))}</span></small></span>
    <span class="dfull">${coverage(d)}${tagsHTML(d)}</span>
  </button>
  ${on ? `<div class="dd">
    <div class="dgrid"><div><small>${esc(T('onSite'))}</small><b>${d.prepared}</b></div><div><small>${esc(T('expected'))}</small><b>${d.expected ?? esc(T('unknownN'))}</b></div><div><small>${esc(T('toShare'))}</small><b>${d.share}</b></div></div>
    ${d.note ? `<p class="note">${esc(d.note)}</p>` : ''}
    <div class="meta"><span>${icon('cal')}${esc(dayLabel(d.day))} · ${esc(fmtT(at(d)))}</span><span>${icon('truck')}${esc(T('pickup')(fmtT(pickupAt(d))))}</span><span>${icon('radius')}Serves ${radiusOf(d)} km around</span><span>${icon('reset')}${esc(T('updated')(ago(d.updated)))}</span></div>
    <div class="acts">
      <a class="btn sm glass" href="https://www.google.com/maps/dir/?api=1&destination=${d.lat},${d.lng}" target="_blank" rel="noopener">${icon('nav')}${esc(T('directions'))}</a>
      ${past ? '' : `<button class="btn sm glass" data-act="edit" data-id="${esc(d.id)}">${icon('edit')}${esc(T('edit'))}</button>
      ${hp > 0 ? `<button class="btn sm glass" data-act="vol" data-id="${esc(d.id)}">${icon('hand')}${esc(T('helpBtn'))}</button>` : ''}
      ${spare > 0 ? `<button class="btn sm gold" data-act="offer" data-id="${esc(d.id)}">${icon('box')}${esc(T('offer'))}</button>` : ''}
      ${sl > 0 ? `<button class="btn sm gold" data-act="seat" data-id="${esc(d.id)}">${icon('seat')}${esc(T('seatBtn'))}</button>` : ''}`}
    </div></div>` : ''}
  </article>`;
}
function matchHTML(m, big) {
  const arrow = `<span class="marrow">${icon('arrow')}${esc(T('meals')(m.send))}</span>`;
  return `<div class="match"><div class="match-h">${icon('route')}<span>${esc(T('matchH'))}</span><span>${icon('car')}${esc(routeLabel(m.from, m.to))}</span></div>
  <div class="match-flow"><div class="mnode s"><small>${esc(T('from'))}</small><b>${esc(m.from.name)}</b></div>${arrow}<div class="mnode n"><small>${esc(T('to'))}</small><b>${esc(m.to.name)}</b></div></div>
  <p>${esc(T('matchP')(m.from.sector, m.to.sector, m.spare, m.short, m.send))}</p>
  <div class="acts">${big ? `<button class="btn sm glass" data-act="showmap" data-id="${esc(m.to.id)}">${icon('map')}${esc(T('view'))}</button>` : ''}<button class="btn sm gold" data-act="hand" data-f="${esc(m.from.id)}" data-t="${esc(m.to.id)}" data-n="${m.send}">${icon('truck')}${esc(T('start'))}</button></div></div>`;
}
function renderChips() {
  const ups = upcoming();
  const n = { all: ups.length, need: ups.filter(d => status(d) === 'need').length, share: ups.filter(d => status(d) === 'share').length, cov: ups.filter(d => status(d) === 'cov').length, unk: ups.filter(d => status(d) === 'unk').length, seats: ups.filter(d => seatsLeft(d) > 0).length, help: ups.filter(d => helpers(d) > 0).length };
  const F = [['all', 'All', ''], ['need', 'Need meals', COL.need], ['share', 'Spare', COL.share], ['seats', 'Seats', '#f4c46a']];
  $('#chips').innerHTML = F.map(([k, l, c]) => `<button class="seg" style="--c:${c || 'var(--ink)'}" aria-pressed="${st.filter === k}" data-act="filter" data-k="${k}"><span>${c ? '<i></i>' : ''}${esc(l)}</span><b>${n[k]}</b></button>`).join('');
  const W = [['up', 'wUp'], ['today', 'wToday'], ['tom', 'wTom'], ['past', 'wPast'], ['all', 'wAll']];
  $('#when').innerHTML = W.map(([k, l]) => `<option value="${k}"${st.when === k ? ' selected' : ''}>${esc(T(l))}</option>`).join('');
  const S = [['time', 'sTime'], ['near', 'sNear'], ['need', 'sNeedS']];
  $('#sort').innerHTML = S.map(([k, l]) => `<option value="${k}"${st.sort === k ? ' selected' : ''}>${esc(T(l))}</option>`).join('');
}
function renderMatches() {
  const show = st.when !== 'past' && ['all', 'need', 'share'].includes(st.filter) && !st.q;
  const ms = show ? matches() : [];
  $('#matches').innerHTML = ms.length ? `<div class="mbox"><div class="mbox-h">${icon('route')}<span>${esc(T('smartM'))}</span><small>${esc(T('smartS')(ms.length))}</small></div>${ms.map(m => `<div class="mrow"><div><div class="mrow-t"><span class="s">${esc(m.from.sector)}</span>${icon('arrow')}<span class="n">${esc(m.to.sector)}</span></div><small><b>${esc(T('meals')(m.send))}</b>· ${esc(routeLabel(m.from, m.to))}</small></div><button class="btn xs gold" data-act="hand" data-f="${esc(m.from.id)}" data-t="${esc(m.to.id)}" data-n="${m.send}" title="${esc(T('matchP')(m.from.sector, m.to.sector, m.spare, m.short, m.send))}">${icon('truck')}${esc(T('startS'))}</button></div>`).join('')}</div>` : '';
}
function renderList() {
  const v = visible();
  $('#count').textContent = switching ? 'Loading…' : T('count')(v.length);
  if (switching) { $('#list').innerHTML = Array.from({ length: 4 }, () => `<div class="skel"><i></i><div><b></b><span></span><em></em></div></div>`).join(''); return; }
  $('#list').innerHTML = v.length ?v.map(driveHTML).join('') :
    `<div class="empty"><span class="ic" style="--c:#b4a0ff">${icon('search')}</span><b>${esc(T('none'))}</b><button class="btn sm glass" data-act="clear">${esc(T('noneB'))}</button></div>`;
}
function renderLayers() {
  const L3 = [['dark', 'layDark', 'linear-gradient(135deg,#2a2266,#130f31 60%,#e0a842)'], ['street', 'layStreet', 'linear-gradient(135deg,#f3efe6,#c3e2bb 60%,#f3b94c)'], ['sat', 'laySat', 'linear-gradient(135deg,#4d5b3a,#2c3a2a 60%,#8a7a5a)']];
  $('#layers').innerHTML = L3.map(([k, l, c]) => `<button data-act="layer" data-k="${k}" aria-pressed="${st.layer === k}"><i class="sw" style="background:${c}"></i><span>${esc(T(l))}</span></button>`).join('') +
    `<span class="lsep"></span><button data-act="tilt" aria-pressed="${st.tilt !== false}" title="3D">${icon('cube')}<span>3D</span></button>`;
  $('#legend').innerHTML = [['need', 'lgNeed'], ['share', 'lgShare'], ['cov', 'lgCov'], ['unk', 'lgUnk']].map(([k, l]) => `<button style="--c:${COL[k]}" data-act="lgf" data-k="${k}" aria-pressed="${st.filter === k}" title="Show only these"><i></i>${esc(T(l))}</button>`).join('') +
    `<span class="lg-ring">${icon('radius')}Service area</span>`;
  $('#mobswitch').innerHTML = `<button data-act="mob" data-k="map" aria-pressed="${st.mob === 'map'}">${icon('map')}${esc(T('vMap') || 'Map')}</button><button data-act="mob" data-k="list" aria-pressed="${st.mob === 'list'}">${icon('list')}${esc(T('vList') || 'List')}</button>`;
  $('#shell').dataset.mob = st.mob;
}
function renderPanel() { renderChips(); renderMatches(); renderList(); renderMarkers(); drawRoutes(); }
function select(id, src) {
  const d = byId(id);
  if (src === 'list' && st.sel === id) { st.sel = null; renderList(); renderMarkers(); closePopup(); return; }
  st.sel = id; renderList(); renderMarkers();
  if (!map || !d) return;
  if (src === 'map') {
    const el = document.getElementById('d-' + id), sc = $('#pscroll');
    if (el && sc && getComputedStyle(sc).overflowY === 'auto') sc.scrollTo({ top: el.offsetTop - 12, behavior: 'smooth' });
    map.flyTo({ center: [d.lng, d.lat], zoom: ringZoom(d), offset: [panelOffset(), 30], pitch: tiltOn() ? 55 : 0, duration: 1500, essential: true });
  } else {
    if (matchMedia('(max-width:760px)').matches && st.mob === 'list') { st.mob = 'map'; renderLayers(); setTimeout(() => map.resize(), 50); }
    map.flyTo({ center: [d.lng, d.lat], zoom: ringZoom(d), offset: [panelOffset(), 30], pitch: tiltOn() ? 55 : 0, duration: 1500, essential: true });
  }
  openPopup(d);
}

/* ================= header / hero ================= */
let shown = {};
function countTo(el, to) {
  const from = shown[el.dataset.k] ?? 0; shown[el.dataset.k] = to;
  if (from === to || matchMedia('(prefers-reduced-motion:reduce)').matches) { el.textContent = to; return; }
  const t0 = performance.now(), dur = 900;
  const step = t => { const p = Math.min(1, (t - t0) / dur), e = 1 - (1 - p) ** 3; el.textContent = Math.round(from + (to - from) * e); if (p < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
function renderStats() {
  const ups = upcoming(), delivered = st.drives.reduce((a, d) => a + (d.received || 0), 0);
  const S4 = [['drives', 'sDrives', ups.length, '#b4a0ff', 'map'], ['need', 'sNeed', ups.reduce((a, d) => a + need(d), 0), COL.need, 'fork'], ['done', 'sDone', delivered, COL.cov, 'truck'], ['seats', 'sSeats', ups.reduce((a, d) => a + Math.max(0, seatsLeft(d)), 0), '#f4c46a', 'seat']];
  const box = $('#stats');
  if (!box.children.length) {
    box.innerHTML = S4.map(([k, l, , c, ic]) => `<button class="stat" style="--c:${c}" data-act="stat" data-k="${k}"><span class="ic">${icon(ic)}</span><span class="stat-t"><strong data-k="${k}">${shown[k] ?? 0}</strong><span>${esc(T(l))}</span></span>${icon('arrow', 'i go')}</button>`).join('');
  }
  S4.forEach(([k, , n]) => countTo($(`strong[data-k="${k}"]`, box), n));
}
function renderClock() {
  const t = now(), m = maghrib(t), f = fajr(t);
  let label, sub, frac;
  if (t < m) { label = T('left') + ' ' + hmStr(m - t); sub = `${T('iftar')} · ${fmtT(m)}`; frac = t < f ? 0 : (t - f) / (m - f); label = T('iftar') + ' ' + T('inT')(hmStr(m - t)); }
  else if (t < m + 30 * MIN) { label = T('fastDone'); sub = `${T('iftar')} · ${fmtT(m)}`; frac = 1; }
  else { const m2 = maghrib(t + DAY); label = `${T('iftar')} · ${fmtT(m2)}`; sub = T('tomorrow'); frac = 0; }
  const C = 2 * Math.PI * 12;
  $('#clock').innerHTML = `<svg class="ring" viewBox="0 0 32 32"><circle cx="16" cy="16" r="12" fill="none" stroke="rgba(255,255,255,.12)" stroke-width="3.5"/><circle cx="16" cy="16" r="12" fill="none" stroke="#f4c46a" stroke-width="3.5" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - frac)}"/></svg><span class="ct"><b>${icon('pin')}${esc(CITY.name)}</b><small>${esc(label)}</small></span>${icon('chev', 'i chev')}`;
  $('#clock').title = `${CITY.name}, ${CITY.country || ''} — ${sub}. Change city`;
  // hero: Hijri date + Ramadan countdown
  const rm = ramadanInfo(t), hj = hijri(t);
  $('#hijri').innerHTML = `${icon('moon')}<span>${esc(hj)}</span>${rm ? `<b>${esc(rm.now ? `Ramadan · day ${rm.day}` : rm.days === 1 ? 'Ramadan begins tomorrow' : `Ramadan ${rm.year} in ${rm.days} days`)}</b>` : ''}`;
  $('#hijri').hidden = !hj;
  // hero countdown card
  const nm = t > m + 30 * MIN ? maghrib(t + DAY) : m, sf = nm === m ? f : fajr(t + DAY);
  const next = upcoming().slice().sort((a, b) => at(a) - at(b)).slice(0, 3);
  const wx = st.wx && st.wx.city === CITY.id && Math.abs(st.wx.at - nm) < 2 * 36e5 ? st.wx : null;
  $('#cd').innerHTML = `<div class="cd-top"><span class="cd-k">${icon('moon')}<span id="cdLbl"></span></span><button class="chip-d" data-act="city" title="Change city">${icon('pin')}${esc(CITY.name)} · ${esc(dayLabel(nm))}</button></div>
   <div id="cdBody"></div>
   <div class="arc"><svg viewBox="0 0 300 128" aria-hidden="true"><defs><linearGradient id="arcG" x1="0" x2="1"><stop offset="0" stop-color="#7fb2ff"/><stop offset=".55" stop-color="#ffe3a6"/><stop offset="1" stop-color="#f08a4b"/></linearGradient><radialGradient id="sunG"><stop offset="0" stop-color="#fff4d0"/><stop offset=".45" stop-color="#f4c46a"/><stop offset="1" stop-color="#f4c46a" stop-opacity="0"/></radialGradient></defs>
     <line x1="4" y1="116" x2="296" y2="116" stroke="rgba(148,170,220,.22)" stroke-width="1" stroke-dasharray="3 4"/>
     <path d="M20 116 A130 100 0 0 1 280 116" fill="none" stroke="rgba(148,170,220,.14)" stroke-width="3" stroke-linecap="round"/>
     <path id="cdProg" d="M20 116 A130 100 0 0 1 280 116" fill="none" stroke="url(#arcG)" stroke-width="3.5" stroke-linecap="round" pathLength="100" stroke-dasharray="100" stroke-dashoffset="100"/>
     <circle cx="20" cy="116" r="4" fill="#7fb2ff"/><circle cx="280" cy="116" r="4" fill="#f08a4b"/>
     <g id="cdSun"><circle r="16" fill="url(#sunG)"/><circle r="6" fill="#fff4d0"/></g></svg>
     <div class="arc-mid"><b id="cdPct"></b><span>${esc(T('fastDone2'))}</span></div></div>
   <div class="arc-l"><div><small>${esc(T('sehri'))}</small><b>${esc(fmtT(sf))}</b></div>${wx ? `<div class="wx" title="Forecast at iftar">${icon(wxIcon(wx.code))}<b>${Math.round(wx.t)}°</b><small>${esc(wxText(wx.code))}</small></div>` : ''}<div class="r"><small>${esc(T('iftar'))}</small><b>${esc(fmtT(nm))}</b></div></div>
   <div class="cd-acts"><button class="btn sm glass" data-act="remind" aria-pressed="${!!st.remind}">${icon('bell')}<span>${esc(T(st.remind ? 'remindOn' : 'remind'))}</span></button><button class="btn sm glass" data-act="nearme">${icon('locate')}<span>${esc(T('nearMe'))}</span></button></div>
   ${next.length ? `<div class="cd-next"><h4>${esc(T('upNext'))}</h4>${next.map(d => `<button class="cd-row" data-act="goto" data-id="${esc(d.id)}" style="--c:${COL[status(d)]}"><span class="ic">${icon(ICON[status(d)])}</span><span class="cd-rt"><b>${esc(d.name)}</b><small>${esc(d.sector)} · ${esc(fmtT(at(d)))}</small></span><span class="tag" style="--c:${COL[status(d)]}">${esc(pinStat(d))}</span></button>`).join('')}</div>` : ''}`;
  tickCountdown(true);
}
let notified = 0;
function tickCountdown(force) {
  const body = $('#cdBody'); if (!body) return;
  const t = now(), m = maghrib(t), f = fajr(t), done = t >= m && t < m + 30 * MIN;
  const target = t < m ? m : maghrib(t + DAY), ms = Math.max(0, target - t), sec = Math.floor(ms / 1000);
  const hh = Math.floor(sec / 3600), mm = Math.floor(sec / 60) % 60, ss = sec % 60, p2 = n => String(n).padStart(2, '0');
  const frac = t < m ? (t < f ? 0 : (t - f) / (m - f)) : done ? 1 : 0;
  $('#cdLbl').textContent = done ? T('cdNow') : t < m ? T('left') : T('cdNext');
  if (done) { if (force || !body.firstElementChild?.classList.contains('cd-done')) body.innerHTML = `<div class="cd-done">${icon('moon')}<b>${esc(T('cdNow'))}</b></div>`; }
  else {
    if (force || !$('#dH')) body.innerHTML = `<div class="cd-digits"><div class="cd-dig"><b id="dH"></b><small>${esc(T('hrs'))}</small></div><div class="cd-dig"><b id="dM"></b><small>${esc(T('mins'))}</small></div><div class="cd-dig s"><b id="dS"></b><small>${esc(T('secs'))}</small></div></div>`;
    $('#dH').textContent = p2(hh); $('#dM').textContent = p2(mm); $('#dS').textContent = p2(ss);
  }
  $('#cdPct').textContent = Math.round(frac * 100) + '%';
  $('#cdProg').setAttribute('stroke-dashoffset', 100 * (1 - frac));
  const a = Math.PI * frac; $('#cdSun').setAttribute('transform', `translate(${(150 - 130 * Math.cos(a)).toFixed(1)} ${(116 - 100 * Math.sin(a)).toFixed(1)})`);
  // reminder 10 minutes before iftar
  if (st.remind && t < m && m - t <= 10 * MIN && notified !== m) {
    notified = m; const msg = T('remindMsg')(fmtT(m));
    try { if (window.Notification && Notification.permission === 'granted') new Notification('Iftar Map', { body: msg }); } catch (e) { /* ignore */ }
    toast(msg, { i: 'bell', c: '#f4c46a' });
  }
}
async function toggleRemind() {
  if (!st.remind && window.Notification && Notification.permission === 'default') { try { await Notification.requestPermission(); } catch (e) { /* ignore */ } }
  st.remind = !st.remind; save(); renderClock();
  toast(T(st.remind ? 'remindSet' : 'remindOff'), { i: 'bell', c: '#f4c46a' });
}
function renderTabs() {
  const v = view(), pend = st.hand.filter(h => h.step < 3).length;
  const I = { explore: 'map', handoffs: 'truck', volunteer: 'hand', seats: 'seat', pilot: 'nav' };
  $('#tabs').innerHTML = VIEWS.map(k => `<a href="#${k}"${v === k ? ' aria-current="page"' : ''}>${icon(I[k])}<span>${k === 'pilot' ? 'Islamabad pilot' : esc(T(k))}</span>${k === 'handoffs' && pend ? `<span class="badge">${pend}</span>` : ''}</a>`).join('');
}
function applyI18n() {
  document.documentElement.lang = 'en'; document.documentElement.dir = 'ltr';
  $$('[data-t]').forEach(e => { const v = T(e.dataset.t); if (typeof v === 'string') e.textContent = v; });
  $$('[data-tp]').forEach(e => e.placeholder = T(e.dataset.tp));
  $$('[data-ta]').forEach(e => { e.setAttribute('aria-label', T(e.dataset.ta)); e.title = T(e.dataset.ta); });
  document.title = `Iftar Map · Community iftars in ${CITY.name}`;
}

/* ================= shared view header ================= */
const vhero = (ic, kicker, title, sub, kpis) => `<header class="vhero"><div class="vh-copy"><span class="kicker">${icon(ic)}${esc(kicker)}</span><h2>${esc(title)}</h2><p class="vsub">${esc(sub)}</p></div>
  <div class="kpis">${kpis.map(([n, l, c, i]) => `<div class="kpi" style="--c:${c}"><span class="ic">${icon(i)}</span><div><b>${n}</b><small>${esc(l)}</small></div></div>`).join('')}</div></header>`;
const emptyBox = (ic, c, title, p) => `<div class="empty"><span class="ic" style="--c:${c}">${icon(ic)}</span><b>${esc(title)}</b>${p ? `<span>${esc(p)}</span>` : ''}</div>`;
const ampm = ms => { const s = fmtT(ms); return [s.slice(0, -3), s.slice(-2)]; };
const distTxt = d => st.me ? `${hav(st.me, d).toFixed(1)} km away` : '';

/* ================= handoffs ================= */
function routeViz(m) {
  return `<svg class="rv" viewBox="0 0 400 120" aria-hidden="true">
    <defs><linearGradient id="rvg" x1="0" x2="1"><stop offset="0" stop-color="#5eb0ff"/><stop offset=".5" stop-color="#f4c46a"/><stop offset="1" stop-color="#ff7a85"/></linearGradient></defs>
    <g class="rv-grid">${Array.from({ length: 9 }, (_, i) => `<path d="M${i * 50} 0v120"/>`).join('')}${Array.from({ length: 4 }, (_, i) => `<path d="M0 ${i * 40}h400"/>`).join('')}</g>
    <path d="M44 86 C150 86 230 30 356 34" fill="none" stroke="rgba(6,9,20,.9)" stroke-width="12" stroke-linecap="round"/>
    <path d="M44 86 C150 86 230 30 356 34" fill="none" stroke="url(#rvg)" stroke-width="4" stroke-linecap="round" opacity=".35"/>
    <path class="flow" d="M44 86 C150 86 230 30 356 34" fill="none" stroke="url(#rvg)" stroke-width="4" stroke-linecap="round" stroke-dasharray="10 12"/>
    <circle cx="44" cy="86" r="16" fill="#5eb0ff" opacity=".18"/><circle cx="44" cy="86" r="8" fill="#5eb0ff" stroke="#fff" stroke-width="2.5"/>
    <circle cx="356" cy="34" r="16" fill="#ff7a85" opacity=".18"/><circle cx="356" cy="34" r="8" fill="#ff7a85" stroke="#fff" stroke-width="2.5"/>
    <g transform="translate(200 58)"><circle r="19" fill="#0d1324" stroke="#f4c46a" stroke-width="2"/><use href="#i-truck" x="-10" y="-10" width="20" height="20" style="color:#f4c46a"/></g>
    <text x="66" y="91" text-anchor="start">${esc(trunc(m.from.sector, 18))}</text><text x="334" y="39" text-anchor="end">${esc(trunc(m.to.sector, 18))}</text></svg>`;
}
function rcard(m) {
  return `<article class="rcard"><div class="rviz">${routeViz(m)}</div>
   <div class="rbody"><div class="rnodes"><div class="rn s"><small>${esc(T('from'))} · ${m.spare} spare</small><b>${esc(m.from.name)}</b></div><div class="rn n"><small>${esc(T('to'))} · ${m.short} short</small><b>${esc(m.to.name)}</b></div></div>
   <div class="rfoot"><div class="rmeals"><b>${m.send}</b><small>meals</small></div><div class="rinfo">${icon('car')}<span>${esc(routeLabel(m.from, m.to))}</span></div>
   <button class="btn sm glass" data-act="showmap" data-id="${esc(m.to.id)}" title="${esc(T('view'))}" aria-label="${esc(T('view'))}">${icon('map')}</button>
   <button class="btn sm gold" data-act="hand" data-f="${esc(m.from.id)}" data-t="${esc(m.to.id)}" data-n="${m.send}">${icon('truck')}${esc(T('start'))}</button></div></div></article>`;
}
function bcard(h) {
  const f = byId(h.from), t = byId(h.to); if (!f || !t) return '';
  const r = getRoute(f, t);
  return `<div class="bcard${h.step === 3 ? ' done' : ''}"><div class="bc-top"><b>${esc(T('meals')(h.meals))}</b><small>${r ? `${r.km.toFixed(1)} km · ${Math.max(1, Math.round(r.min))} min` : ''}</small></div>
   <div class="bc-r"><i class="s"></i><span>${esc(f.name)}</span></div><div class="bc-r"><i class="n"></i><span>${esc(t.name)}</span></div>
   <div class="bc-steps">${[0, 1, 2, 3].map(k => `<i class="${k <= h.step ? 'f' : ''}"></i>`).join('')}</div>
   <div class="bc-foot"><small>${icon('clock')}${esc(fmtT((h.t && h.t[h.step]) || now()))}</small>${h.step < 3 ? `<button class="btn xs ghost" data-act="hcancel" data-id="${esc(h.id)}" title="${esc(T('cancel'))}" aria-label="${esc(T('cancel'))}">${icon('x')}</button><button class="btn xs gold" data-act="adv" data-id="${esc(h.id)}">${esc(T('next')[h.step])}</button>` : `<span class="tag" style="--c:${COL.cov}">${icon('check')}${esc(T('done'))}</span>`}</div></div>`;
}
function renderHandoffs() {
  const L4 = T('steps'), P = T('stepsP'), SI = ['box', 'check', 'car', 'users'], BC = ['#f4c46a', '#b4a0ff', '#5eb0ff', '#34d399'], ms = matches();
  const transit = st.hand.filter(h => h.step < 3).reduce((a, h) => a + h.meals, 0), delivered = st.drives.reduce((a, d) => a + (d.received || 0), 0);
  const short = upcoming().reduce((a, d) => a + Math.max(0, need(d) - pendIn(d.id)), 0);
  $('#v-handoffs').innerHTML = vhero('truck', T('handoffs'), T('hTitle'), T('hSub'), [[transit, 'meals on the move', COL.cov, 'truck'], [delivered, 'meals delivered', COL.share, 'check'], [short, 'meals still short', COL.need, 'fork']]) +
   `<div class="sec-h"><h3>${esc(T('suggested'))}</h3><span class="count">${ms.length}</span><span class="sec-s">Paired by distance and need — one tap starts the handoff.</span></div>
   ${ms.length ? `<div class="rgrid">${ms.map(rcard).join('')}</div>` : emptyBox('box', COL.share, T('noMatch'))}
   <div class="sec-h" style="margin-top:44px"><h3>Live board</h3><span class="count">${st.hand.length}</span><span class="sec-s">Every handoff moves left to right until the meals arrive.</span></div>
   <div class="board">${[0, 1, 2, 3].map(i => { const items = st.hand.filter(h => h.step === i).slice().reverse();
     return `<section class="bcol" style="--c:${BC[i]}"><div class="bcol-h"><span class="bn">${icon(SI[i])}</span><div><b>${esc(L4[i])}</b><small>${esc(P[i])}</small></div><span class="count">${items.length}</span></div>
      <div class="bcol-b">${items.length ? items.map(bcard).join('') : `<div class="bempty">${i === 0 ? 'Start a suggested match above' : 'Nothing here yet'}</div>`}</div></section>`; }).join('')}</div>`;
}

/* ================= volunteer ================= */
function renderVolunteer() {
  const R = T('roles'), RP = T('rolesP');
  const all = upcoming().filter(d => helpers(d) > 0);
  const openR = r => all.reduce((a, d) => a + Math.max(0, volLeft(d, r)), 0), totalOpen = ROLES.reduce((a, r) => a + openR(r), 0);
  const mine = st.claims.map(c => ({ c, d: byId(c.d) })).filter(x => x.d && !ended(x.d)).sort((a, b) => at(a.d) - at(b.d));
  const ups = all.filter(d => st.rf === 'all' || volLeft(d, st.rf) > 0).sort((a, b) => at(a) - at(b));
  const groups = []; ups.forEach(d => { const k = dayStart(d.day); let g = groups.find(x => x.k === k); if (!g) groups.push(g = { k, items: [] }); g.items.push(d); });
  const roleC = k => `<button class="rolec" aria-pressed="${st.rf === k}" data-act="rf" data-k="${k}"><span class="ic" style="--c:${k === 'all' ? '#f4c46a' : '#b4a0ff'}">${icon(k === 'all' ? 'users' : ROLE_IC[k])}</span><span class="rc-t"><b>${esc(k === 'all' ? 'All roles' : R[k])}</b><small>${esc(k === 'all' ? 'Anything that needs a hand' : RP[k])}</small></span><span class="rc-n">${k === 'all' ? totalOpen : openR(k)}<small>open</small></span></button>`;
  const shift = d => { const [tt, ap] = ampm(at(d)), roles = ROLES.filter(r => d.vol[r] > 0 && (st.rf === 'all' || st.rf === r));
    return `<article class="shift"><div class="sh-time"><b>${esc(tt)}</b><small>${ap} · ${esc(T('iftar'))}</small></div>
     <div class="sh-main"><div class="sh-h"><div><strong>${esc(d.name)}</strong><small>${icon('pin')}${esc(d.place)}${st.me ? ' · ' + esc(distTxt(d)) : ''}</small></div><span class="tag" style="--c:${COL[status(d)]}">${esc(pinStat(d))}</span></div>
     <div class="sh-roles">${roles.map(r => { const left = Math.max(0, volLeft(d, r)), tot = d.vol[r];
       return `<div class="rp${left ? '' : ' full'}"><span class="ic" style="--c:#b4a0ff">${icon(ROLE_IC[r])}</span><div class="rp-t"><b>${esc(R[r])}</b><small>${esc(r === 'driver' ? 'Pickup ' + fmtT(pickupAt(d)) : 'Arrive ' + fmtT(at(d) - 40 * MIN))}</small>
        <span class="slots">${Array.from({ length: tot }, (_, i) => `<i class="${i < tot - left ? 'f' : ''}"></i>`).join('')}<em>${tot - left}/${tot}</em></span></div>
        ${left > 0 ? `<button class="btn xs gold" data-act="claim" data-id="${esc(d.id)}" data-r="${r}">${esc(T('claim'))}</button>` : `<span class="tag" style="--c:${COL.cov}">${icon('check')}Full</span>`}</div>`; }).join('')}</div></div></article>`; };
  $('#v-volunteer').innerHTML = vhero('hand', T('volunteer'), T('vTitle'), T('vSub'), [[totalOpen, 'open spots', '#b4a0ff', 'hand'], [all.length, 'drives need help', '#f4c46a', 'map'], [mine.length, 'your shifts', COL.cov, 'check']]) +
   `<div class="roles4">${['all', ...ROLES].map(roleC).join('')}</div>
   <div class="twocol"><div class="agenda">${groups.length ? groups.map(g => `<div class="day-h"><b>${esc(dayLabel(g.k))}</b><span>${esc(new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(noonOf(g.k)))} · ${esc(hijri(g.k))}</span></div>${g.items.map(shift).join('')}`).join('') : emptyBox('check', COL.cov, T('vNone'))}</div>
   <aside class="side-card"><h3>${icon('hand')}${esc(T('yourShifts'))}</h3>${mine.length ? `<ol class="tl">${mine.map(({ c, d }) => `<li><span class="tl-dot"></span><div><small>${esc(dayLabel(d.day))} · ${esc(fmtT(c.r === 'driver' ? pickupAt(d) : at(d) - 40 * MIN))}</small><b>${esc(R[c.r])} · ${esc(d.name)}</b><span>${esc(c.name)}</span></div><button data-act="unclaim" data-id="${esc(c.id)}" aria-label="${esc(T('remove'))}" title="${esc(T('remove'))}">${icon('x')}</button></li>`).join('')}</ol>` : `<div class="side-empty"><span class="ic" style="--c:#b4a0ff">${icon('hand')}</span><p>${esc(T('noShifts'))}</p></div>`}
    <div class="impact">${icon('users')}<div><b>Every hand counts</b><small>A community iftar needs about 4 helpers for every 100 guests.</small></div></div></aside></div>`;
}

/* ================= seats ================= */
function tableSVG(total, open) {
  const n = Math.max(1, total), top = Math.ceil(n / 2), bot = n - top, taken = n - open, pos = [];
  for (let i = 0; i < top; i++) pos.push([46 + 228 * (i + .5) / top, 24, 54]);
  for (let i = 0; i < bot; i++) pos.push([46 + 228 * (i + .5) / bot, 100, 70]);
  return `<svg class="tbl" viewBox="0 0 320 124" aria-hidden="true">
   <rect x="34" y="42" width="252" height="40" rx="12" class="tb"/><rect x="34" y="42" width="252" height="40" rx="12" class="tb2"/>
   ${[110, 160, 210].map(x => `<ellipse cx="${x}" cy="62" rx="5" ry="3.2" class="date"/><ellipse cx="${x + 9}" cy="64" rx="5" ry="3.2" class="date"/>`).join('')}
   ${pos.map(([x, y, py], i) => `<circle cx="${x}" cy="${py}" r="6" class="plate"/><circle cx="${x}" cy="${y}" r="10" class="${i < taken ? 'st' : 'so'}"/>`).join('')}</svg>`;
}
function qrMini(id) {
  let h = 0; for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const cells = []; for (let y = 0; y < 9; y++) for (let x = 0; x < 9; x++) { const corner = (x < 3 && y < 3) || (x > 5 && y < 3) || (x < 3 && y > 5);
    h = (h * 1103515245 + 12345) >>> 0; if (corner ? !(x % 2 === 1 && y % 2 === 1 && !(x === 1 && y === 1) && !(x === 7 && y === 1) && !(x === 1 && y === 7)) : (h >> 16) & 1) cells.push(`<rect x="${x}" y="${y}" width="1" height="1"/>`); }
  return `<svg class="qrm" viewBox="-1 -1 11 11" aria-hidden="true">${cells.join('')}</svg>`;
}
function renderSeats() {
  const ups = upcoming().filter(d => seatsLeft(d) > 0).sort((a, b) => st.me ? hav(st.me, a) - hav(st.me, b) : at(a) - at(b));
  const mine = st.resv.map(r => ({ r, d: byId(r.d) })).filter(x => x.d && !ended(x.d));
  const open = ups.reduce((a, d) => a + seatsLeft(d), 0);
  $('#v-seats').innerHTML = vhero('seat', T('seats'), T('gTitle'), T('gSub'), [[open, 'seats open', '#f4c46a', 'seat'], [ups.length, 'iftars welcoming guests', COL.share, 'map'], [mine.reduce((a, x) => a + x.r.n, 0), 'seats you reserved', COL.cov, 'ticket']]) +
   `<div class="twocol"><div class="sgrid">${ups.length ? ups.map(d => { const left = seatsLeft(d);
    return `<article class="scard"><div class="sviz">${tableSVG(d.seats, left)}<span class="sv-b"><b>${left}</b> of ${d.seats} seats open</span></div>
     <div class="sbody"><div class="s-h"><strong>${esc(d.name)}</strong>${whenBadge(d)}</div>
     <div class="s-meta"><span>${icon('pin')}${esc(d.place)}</span><span>${icon('clock')}${esc(dayLabel(d.day))} · ${esc(fmtT(at(d)))}</span>${st.me ? `<span>${icon('nav')}${esc(distTxt(d))}</span>` : ''}</div>
     ${d.note ? `<p>${esc(d.note)}</p>` : ''}
     <div class="s-foot"><a class="btn sm glass" href="https://www.google.com/maps/dir/?api=1&destination=${d.lat},${d.lng}" target="_blank" rel="noopener">${icon('nav')}${esc(T('directions'))}</a><button class="btn sm gold" data-act="seat" data-id="${esc(d.id)}">${icon('ticket')}${esc(T('seatBtn'))}</button></div></div></article>`; }).join('') : emptyBox('seat', '#f4c46a', T('gNone'))}</div>
   <aside class="side-card"><h3>${icon('ticket')}${esc(T('yourSeats'))}</h3>${mine.length ? `<div class="passes">${mine.map(({ r, d }) => { const [tt, ap] = ampm(at(d));
     return `<div class="pass"><div class="pass-l"><small>${esc(dayLabel(d.day))}</small><b>${esc(tt)}</b><small>${ap} · ${esc(T('iftar'))}</small></div>
      <div class="pass-r"><div class="pass-h"><b>${esc(d.name)}</b><button data-act="unseat" data-id="${esc(r.id)}" aria-label="${esc(T('remove'))}" title="${esc(T('remove'))}">${icon('x')}</button></div><small>${esc(d.place)}</small>
      <div class="pass-m"><span><small>Guest</small><b>${esc(r.name)}</b></span><span><small>Party</small><b>${r.n}</b></span><span><small>Code</small><b>${esc(r.id.slice(0, 5).toUpperCase())}</b></span>${qrMini(r.id)}</div></div></div>`; }).join('')}</div><p class="hint">${esc(T('arrive'))}</p>` : `<div class="side-empty"><span class="ic" style="--c:#f4c46a">${icon('ticket')}</span><p>${esc(T('noSeats'))}</p></div>`}
    <div class="impact">${icon('moon')}<div><b>Everyone is welcome</b><small>Come alone, with friends or with family. No need to bring anything.</small></div></div></aside></div>`;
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
  const info = withCity(c, () => { const t = now(), m = maghrib(t), nm = t > m ? maghrib(t + DAY) : m; return { local: fmtT(t), iftar: fmtT(nm), tom: t > m }; });
  const on = c.id === CITY.id;
  return `<button class="ccard${on ? ' on' : ''}" data-act="pickcity" data-id="${esc(c.id)}"><span class="cc-top"><b>${esc(c.name)}</b>${on ? icon('check') : ''}</span><small>${esc(c.country || '')}</small>
    <span class="cc-row"><span>${icon('clock')}${esc(info.local)}</span><span class="cc-if">${icon('moon')}${esc(T('iftar'))} ${esc(info.iftar)}${info.tom ? ' · tmrw' : ''}</span></span></button>`;
}
function cityDlg() {
  const extra = (st.cities || []).filter(c => !CITIES.some(x => x.id === c.id));
  const card = openModal(`${mhead('Choose your city', 'Iftar & sehri times, the map and the drives all switch to the city you pick.')}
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
  if (!navigator.geolocation) { toast(T('locErr'), { c: '#ff7a85', i: 'info' }); return; }
  b && b.classList.add('busy');
  navigator.geolocation.getCurrentPosition(async p => {
    const lat = p.coords.latitude, lng = p.coords.longitude; st.me = { lat, lng };
    let name = 'My area', country = '';
    try { const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=10&accept-language=en&lat=${lat.toFixed(3)}&lon=${lng.toFixed(3)}`); const j = await r.json(), a = j.address || {};
      name = a.city || a.town || a.village || a.county || a.state || name; country = a.country || ''; } catch (e) { /* keep defaults */ }
    b && b.classList.remove('busy');
    addCity({ id: 'c' + lat.toFixed(2) + '_' + lng.toFixed(2), name, country, lat, lng });
  }, () => { b && b.classList.remove('busy'); toast(T('locErr'), { c: '#ff7a85', i: 'info' }); }, { timeout: 10000 });
}
let switching = false;
async function switchCity(c) {
  if (switching) return; if (c.id === CITY.id) { fitAll(); return; }
  switching = true; save();               // keep the current city's drives
  closePopup(); st.sel = null; st.q = ''; $('#q').value = ''; st.filter = 'all'; st.when = 'up';
  if (st.me && hav(st.me, c) > 60) { st.me = null; if (meMarker) { meMarker.remove(); meMarker = null; } if (st.sort === 'near') st.sort = 'time'; }
  setCityVars(c); st.city = c; st.wx = null;
  const cached = loadCity(c.id);
  if (!cached) Object.assign(st, { drives: [], hand: [], claims: [], resv: [] });
  applyI18n(); shown = {}; refresh();
  $('#shell').classList.add('loading'); $('#mapload').innerHTML = `<div class="ml-in"><span class="spin"></span><b>Flying to ${esc(c.name)}…</b><small>Finding mosques and community spaces nearby</small></div>`;
  if (map) { map.setMaxBounds(null); markers.forEach(m => m.remove()); markers = []; routeMarks.forEach(m => m.remove()); routeMarks = []; if (ringLbl) { ringLbl.remove(); ringLbl = null; }
    if (styleReady && map.getSource('rings')) { map.getSource('rings').setData({ type: 'FeatureCollection', features: [] }); map.getSource('routes').setData({ type: 'FeatureCollection', features: [] }); }
    map.flyTo({ center: [c.lng, c.lat], zoom: 12.2, pitch: tiltOn() ? 50 : 0, bearing: tiltOn() ? -18 : 0, duration: 3200, curve: 1.7, essential: true }); }
  if (view() !== 'explore') location.hash = 'explore';
  $('#v-explore').scrollIntoView({ behavior: 'smooth' });
  const data = cached || await seedCity(c);
  if (!c.iana && c.tz == null) { const j = await fetchMeta(c); if (j) c.iana = j.timezone; }
  Object.assign(st, data); save(); switching = false;
  $('#shell').classList.remove('loading');
  applyI18n(); shown = {}; refresh(); loadWeather();
  if (map) { map.once('moveend', () => { map.setMaxBounds(cityBounds()); fitAll(); }); if (!map.isMoving()) { map.setMaxBounds(cityBounds()); fitAll(); } }
  $('#v-explore').scrollIntoView({ behavior: 'smooth' });
  toast(`Now showing ${c.name}`, { i: 'pin', c: '#f4c46a' });
}

/* ================= little celebrations ================= */
function confetti(x = innerWidth / 2, y = innerHeight / 2) {
  if (matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  const C = ['#f4c46a', '#ffe3a6', '#34d399', '#5eb0ff', '#ff7a85', '#b4a0ff'], box = document.createElement('div'); box.className = 'confetti';
  for (let i = 0; i < 70; i++) {
    const s = document.createElement('i'), a = Math.random() * Math.PI * 2, v = 120 + Math.random() * 260;
    s.style.cssText = `left:${x}px;top:${y}px;background:${C[i % C.length]};${i % 3 ? '' : 'border-radius:50%;'}`;
    box.append(s);
    s.animate([{ transform: 'translate(0,0) rotate(0)', opacity: 1 }, { transform: `translate(${Math.cos(a) * v}px,${Math.sin(a) * v - 120}px) rotate(${Math.random() * 720}deg)`, opacity: 1, offset: .55 },
      { transform: `translate(${Math.cos(a) * v * 1.2}px,${Math.sin(a) * v + 160}px) rotate(${Math.random() * 1080}deg)`, opacity: 0 }], { duration: 1400 + Math.random() * 600, easing: 'cubic-bezier(.2,.7,.4,1)', fill: 'forwards' });
  }
  document.body.append(box); setTimeout(() => box.remove(), 2200);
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
    const r = { id: uid(), d: d.id, n, name: nm, phone: f.p.value.trim() }; st.resv.push(r); save(); closeModal(); refresh(); confetti();
    toast(T('toastSeat'), { i: 'ticket', c: '#f4c46a', undo: () => { st.resv = st.resv.filter(x => x.id !== r.id); save(); refresh(); } }); };
}
function offerDlg(d) {
  const avail = d.share - pendOut(d.id); if (avail < 1) return;
  const targets = upcoming().filter(t => t.id !== d.id && need(t) - pendIn(t.id) > 0 && sameDay(t, d)).sort((a, b) => hav(a, d) - hav(b, d));
  const card = openModal(`${mhead(T('offer'), d.name)}<form class="mb" id="f">
   ${targets.length ? `<div class="fld">${esc(T('to'))}<div class="rolepick">${targets.map((t, i) => `<label><input type="radio" name="t" value="${esc(t.id)}"${i === 0 ? ' checked' : ''}><span style="display:grid"><span>${esc(t.name)}</span><small style="margin:0;font-weight:500">${esc(T('tShort')(need(t) - pendIn(t.id)))} · ${hav(t, d).toFixed(1)} km</small></span></label>`).join('')}</div></div>
   <label class="fld">${esc(T('meals')('').trim() || 'Meals')}<div class="stepper"><button type="button" data-s="-5">−</button><input name="n" type="number" min="1" max="${avail}" value="${Math.min(avail, need(targets[0]) - pendIn(targets[0].id))}"><button type="button" data-s="5">+</button></div><small>${esc(T('tSpare')(avail))}</small></label>` : `<div class="empty">${esc(T('noMatch'))}</div>`}
   </form><div class="mf"><p class="err" id="err"></p><button class="btn ghost" data-close type="button">${esc(T('close'))}</button>${targets.length ? `<button class="btn gold" form="f" type="submit">${icon('truck')}${esc(T('start'))}</button>` : ''}</div>`);
  const f = $('#f', card); if (!targets.length) return;
  $$('[data-s]', card).forEach(b => b.onclick = () => { f.n.value = clamp((+f.n.value || 0) + +b.dataset.s, 1, avail); });
  $$('input[name=t]', card).forEach(r => r.onchange = () => { const t = byId(r.value); f.n.value = Math.min(avail, need(t) - pendIn(t.id)); });
  f.onsubmit = e => { e.preventDefault(); const n = clamp(Math.round(+f.n.value || 0), 1, avail); startHandoff(d.id, f.t.value, n); closeModal(); };
}
function startHandoff(from, to, n) {
  const h = { id: uid(), from, to, meals: n, step: 0, t: [now()] };
  st.hand.push(h); save(); refresh();
  toast(T('toastHand'), { i: 'truck', c: '#f4c46a', undo: () => { st.hand = st.hand.filter(x => x.id !== h.id); save(); refresh(); } });
}
function shareDlg() {
  const ups = upcoming(), url = location.href.split('#')[0];
  const txt = T('waText')(ups.length, ups.reduce((a, d) => a + need(d), 0)) + ' ' + url;
  const card = openModal(`${mhead(T('shareTitle'), T('shareSub'))}<div class="mb"><div class="share-box"><div class="qr" id="qr"></div>
   <div style="display:grid;gap:12px;width:100%"><div class="copy"><input readonly value="${esc(url)}" aria-label="Link"><button class="btn glass" type="button" id="cp">${icon('copy')}${esc(T('copy'))}</button></div>
   <a class="btn gold" style="background:linear-gradient(180deg,#4be27f,#22b358);border-color:#4be27f;color:#062812;box-shadow:0 8px 24px -8px rgba(37,211,102,.6)" href="https://wa.me/?text=${encodeURIComponent(txt)}" target="_blank" rel="noopener">${icon('wa')}${esc(T('wa'))}</a></div></div></div>`);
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
   <div class="fs"><div class="fs-h">${icon('radius')}Service area <small style="font-weight:500;color:var(--mute)">How far you deliver meals or welcome guests from</small></div>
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
  const rv = () => { $('#radv', card).textContent = (+f.radius.value).toFixed(1) + ' km'; f.radius.style.setProperty('--p', ((f.radius.value - .3) / 5.7 * 100) + '%'); drawPickRing(); };
  f.radius.oninput = rv;
  // map picker
  pickMap = new maplibregl.Map({ container: $('#pickmap', card), style: styleFor(st.layer), center: pick ? [pick.lng, pick.lat] : [CITY.lng, CITY.lat], zoom: pick ? 15.5 : 12, attributionControl: false, dragRotate: false });
  pickMap.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-left');
  let pm = null;
  const info = () => { const s = pick && (nearestSector(pick) || bearingWord(pick) + ' ' + CITY.name); $('#pinfo', card).innerHTML = pick ? `${icon('check')}<span><b>${esc(T('placed')(s))}</b> · ${pick.lat.toFixed(5)}, ${pick.lng.toFixed(5)}</span>` : `${icon('info')}<span>${esc(T('notPlaced'))}</span>`; };
  const setPick = (lat, lng, fly) => { pick = { lat, lng };
    if (!pm) { const el = document.createElement('div'); el.className = 'mkw'; el.innerHTML = `<div class="mk share" style="--c:#f4c46a"><div class="mk-b" style="padding:4px"><span class="mi">${icon('pin')}</span></div><div class="mk-tail"></div><div class="mk-dot"></div></div>`;
      pm = new maplibregl.Marker({ element: el, anchor: 'bottom', draggable: true }).setLngLat([lng, lat]).addTo(pickMap);
      pm.on('dragend', () => { const p = pm.getLngLat(); pick = { lat: p.lat, lng: p.lng }; info(); drawPickRing(); }); } else pm.setLngLat([lng, lat]);
    if (fly) pickMap.flyTo({ center: [lng, lat], zoom: 14.6, duration: 900 }); info(); drawPickRing(); };
  function drawPickRing() {
    if (!pickMap || !pick || !pickMap.isStyleLoaded()) return;
    const data = { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [circle(pick.lat, pick.lng, +f.radius.value || 1)] } };
    if (pickMap.getSource('pr')) pickMap.getSource('pr').setData(data);
    else { pickMap.addSource('pr', { type: 'geojson', data }); pickMap.addLayer({ id: 'pr-f', type: 'fill', source: 'pr', paint: { 'fill-color': '#f4c46a', 'fill-opacity': .14 } }); pickMap.addLayer({ id: 'pr-l', type: 'line', source: 'pr', paint: { 'line-color': '#f4c46a', 'line-width': 2, 'line-dasharray': [2, 1.6] } }); }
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
    if (share > prepared) { err.textContent = T('errShare'); f.share.classList.add('bad'); return; }
    if (expected != null && seats > expected) { err.textContent = T('errSeats'); f.seats.classList.add('bad'); return; }
    const [y, m, dd] = f.date.value.split('-').map(Number), day = localDay(y, m - 1, dd);
    const tm = s => { const [h, mi] = s.split(':').map(Number); return h * 60 + mi; };
    const rec = { name, place, day, time: timeEdited ? tm(f.time.value) : null, pickup: tm(f.pickup.value), prepared, expected, share, seats,
      vol: { driver: N('v_driver'), serving: N('v_serving'), setup: N('v_setup') }, note: f.note.value.trim(), updated: now(), lat: pick.lat, lng: pick.lng, sector: shortLabel(name, pick), radius: clamp(+f.radius.value || 1, .3, 8) };
    let id;
    if (d) { Object.assign(d, rec); id = d.id; } else { id = uid(); st.drives.push({ id, received: 0, host: '', ...rec }); }
    save(); closeModal(); st.when = ended(byId(id)) ? 'all' : 'up'; st.filter = 'all'; st.q = ''; $('#q').value = '';
    if (view() !== 'explore') location.hash = 'explore';
    refresh(); setTimeout(() => select(id, 'list'), 80); toast(T('toastSaved'));
  };
}

/* ================= routing between views ================= */
const VIEWS = ['explore', 'handoffs', 'volunteer', 'seats', 'pilot'];
const view = () => { const h = location.hash.slice(1); return VIEWS.includes(h) ? h : 'explore'; };
const mapWrap = $('.mapwrap', $('#shell'));
const pilotSlot = $('#pilot-map-slot');
let explorerCamera;
let pilotMap = { sites: [], focus: null };
let focusedPilotSite;

function fitPilot(animate = false) {
  if (!map || !pilotMap.sites.length) return;
  const bounds = new maplibregl.LngLatBounds();
  pilotMap.sites.forEach(site => bounds.extend([site.lng, site.lat]));
  map.resize();
  map.fitBounds(bounds, { padding: { top: 103, bottom: 40, left: 72, right: 102 }, maxZoom: 15.4, duration: animate ? 700 : 0,
    pitch: tiltOn() ? 43 : 0, bearing: tiltOn() ? -18 : 0 });
}

function drawPilotPins() {
  markers.forEach(marker => marker.remove());
  markers = [];
  const visibleSite = focusedPilotSite || pilotMap.focus?.to;
  for (const site of pilotMap.sites) {
    const kind = site.need ? 'need' : site.spare ? 'share' : site.posted ? 'cov' : 'unk';
    const label = site.need ? `${site.need} needed` : site.spare ? `${site.spare} spare` : site.posted ? 'Count posted' : 'Awaiting count';
    const compact = site.id === 'abbasia' && visibleSite !== 'abbasia' || site.id === 'f83' && visibleSite === 'abbasia';
    const el = document.createElement('button');
    el.type = 'button';
    el.className = `mkw pilot-pin${compact ? ' compact-pin' : ''}`;
    el.dataset.site = site.id;
    el.setAttribute('aria-label', `${site.name} · ${label}`);
    el.title = `${site.name} · ${label}`;
    el.innerHTML = `<div class="mk ${kind}" style="--c:${COL[kind]}"><div class="mk-b"><span class="mi">${icon(ICON[kind])}</span><span class="mk-t"><b>${esc(site.name)}</b><small>${esc(label)}</small></span></div><div class="mk-tail"></div><div class="mk-dot"></div></div>`;
    el.onclick = event => {
      event.stopPropagation();
      document.dispatchEvent(new CustomEvent('iftar:pilot-site', { detail: site.id }));
    };
    markers.push(new maplibregl.Marker({ element: el, anchor: 'bottom', opacityWhenCovered: '1' })
      .setLngLat([site.lng, site.lat]).addTo(map));
  }
  drawRings();
}

function drawPilotRoute() {
  routeMarks.forEach(marker => marker.remove());
  routeMarks = [];
  const { focus } = pilotMap;
  const features = [];
  if (focus) {
    features.push({ type: 'Feature', properties: { c: focus.live ? '#34d399' : '#f4c46a' },
      geometry: { type: 'LineString', coordinates: focus.trip.coordinates } });
  }
  if (styleReady) map.getSource('routes')?.setData({ type: 'FeatureCollection', features });
}

document.addEventListener('iftar:pilot-map', event => {
  const first = !pilotMap.sites.length;
  pilotMap = event.detail;
  if (!map || view() !== 'pilot') return;
  drawPilotPins();
  drawPilotRoute();
  if (first) fitPilot();
});
document.addEventListener('iftar:pilot-focus', event => {
  const site = pilotMap.sites.find(entry => entry.id === event.detail);
  if (!site || !map || view() !== 'pilot') return;
  focusedPilotSite = site.id;
  drawPilotPins();
});

function showView() {
  const v = view();
  const isPilot = v === 'pilot';
  $('#hero').hidden = isPilot;
  VIEWS.forEach(k => $('#v-' + k).hidden = k !== v);
  if (isPilot && mapWrap.parentElement !== pilotSlot) {
    if (map) {
      explorerCamera = { center: map.getCenter(), zoom: map.getZoom(), pitch: map.getPitch(), bearing: map.getBearing() };
      closePopup();
      map.setMaxBounds(null);
    }
    pilotSlot.append(mapWrap);
    if (map) { fitPilot(); drawPilotPins(); drawPilotRoute(); }
  } else if (!isPilot && mapWrap.parentElement === pilotSlot) {
    $('#shell').prepend(mapWrap);
    if (map) {
      map.setMaxBounds(cityBounds());
      if (explorerCamera) map.jumpTo(explorerCamera);
      renderPanel();
    }
  }
  renderTabs();
  if (v === 'explore') { renderPanel(); setTimeout(() => map && map.resize(), 30); }
  if (v === 'handoffs') renderHandoffs();
  if (v === 'volunteer') renderVolunteer();
  if (v === 'seats') renderSeats();
}
function refresh() { renderStats(); renderClock(); showView(); renderLayers(); }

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
    case 'reset': { const keep = { lang: 'en', layer: st.layer, me: st.me, tilt: st.tilt, city: st.city, cities: st.cities, remind: st.remind };
      seedCity(CITY).then(data => { st = { filter: 'all', when: 'up', sort: 'time', q: '', sel: null, mob: 'map', rf: 'all', ...keep, ...data }; save(); $('#q').value = ''; closePopup(); refresh(); fitAll(); toast(T('resetQ'), { i: 'reset' }); }); break; }
    case 'stat': { const k = b.dataset.k; if (k === 'done') { location.hash = 'handoffs'; break; } if (k === 'seats') { location.hash = 'seats'; break; }
      st.filter = k === 'need' ? 'need' : 'all'; st.when = 'up'; save(); if (view() !== 'explore') location.hash = 'explore'; else renderPanel(); $('#v-explore').scrollIntoView({ behavior: 'smooth' }); setTimeout(fitAll, 400); break; }
    case 'ctaShare': e.preventDefault(); st.filter = 'need'; st.when = 'up'; save(); if (view() !== 'explore') location.hash = 'explore'; else renderPanel(); $('#v-explore').scrollIntoView({ behavior: 'smooth' }); setTimeout(fitAll, 400); break;
    case 'filter': st.filter = b.dataset.k; save(); renderPanel(); renderLayers(); fitAll(); break;
    case 'clear': st.filter = 'all'; st.when = 'up'; st.q = ''; $('#q').value = ''; save(); renderPanel(); fitAll(); break;
    case 'layer': setLayer(b.dataset.k); break;
    case 'mob': st.mob = b.dataset.k; save(); renderLayers(); if (st.mob === 'map') setTimeout(() => { map.resize(); }, 50); break;
    case 'tilt': setTilt(); break;
    case 'remind': toggleRemind(); break;
    case 'nearme': { if (view() !== 'explore') location.hash = 'explore'; $('#v-explore').scrollIntoView({ behavior: 'smooth' }); st.sort = 'near'; locate(() => renderPanel()); break; }
    case 'sel': select(id, 'list'); break;
    case 'fit': fitAll(); break;
    case 'goto': { const id = b.dataset.id; if (view() !== 'explore') location.hash = 'explore'; $('#v-explore').scrollIntoView({ behavior: 'smooth' }); setTimeout(() => select(id, 'list'), 450); break; }
    case 'locate': locate(); break;
    case 'vol': claimDlg(d); break;
    case 'claim': claimDlg(d, b.dataset.r); break;
    case 'unclaim': { const c = st.claims.find(x => x.id === id); st.claims = st.claims.filter(x => x.id !== id); save(); refresh(); toast(T('toastRemoved'), { i: 'x', c: '#ff7a85', undo: () => { st.claims.push(c); save(); refresh(); } }); break; }
    case 'seat': seatDlg(d); break;
    case 'unseat': { const r = st.resv.find(x => x.id === id); st.resv = st.resv.filter(x => x.id !== id); save(); refresh(); toast(T('toastRemoved'), { i: 'x', c: '#ff7a85', undo: () => { st.resv.push(r); save(); refresh(); } }); break; }
    case 'offer': offerDlg(d); break;
    case 'hand': startHandoff(b.dataset.f, b.dataset.t, +b.dataset.n); break;
    case 'showmap': { location.hash = 'explore'; setTimeout(() => { $('#v-explore').scrollIntoView({ behavior: 'smooth' }); select(id, 'list'); }, 120); break; }
    case 'adv': { const h = st.hand.find(x => x.id === id); if (!h || h.step >= 3) break; h.step++; (h.t = h.t || [])[h.step] = now();
      if (h.step === 3) { const f = byId(h.from), t = byId(h.to); f.share = Math.max(0, f.share - h.meals); f.prepared = Math.max(0, f.prepared - h.meals); f.updated = now(); t.prepared += h.meals; t.received = (t.received || 0) + h.meals; t.updated = now(); toast(T('toastDel'), { i: 'truck' }); const r = b.getBoundingClientRect(); confetti(r.left + r.width / 2, r.top); }
      else toast(T('toastStep'), { i: 'check' });
      save(); refresh(); break; }
    case 'hcancel': { const h = st.hand.find(x => x.id === id); st.hand = st.hand.filter(x => x.id !== id); save(); refresh(); toast(T('toastRemoved'), { i: 'x', c: '#ff7a85', undo: () => { st.hand.push(h); save(); refresh(); } }); break; }
    case 'rf': st.rf = b.dataset.k; save(); renderVolunteer(); break;
  }
}
document.addEventListener('click', handleAct);
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#modal').hidden) closeModal(); });
addEventListener('hashchange', () => { showView(); if (view() !== 'explore') window.scrollTo({ top: $('#main').offsetTop - 80, behavior: 'smooth' }); });
$('#when').onchange = e => { st.when = e.target.value; save(); renderPanel(); fitAll(); };
$('#sort').onchange = e => { st.sort = e.target.value; save(); if (st.sort === 'near' && !st.me) locate(() => renderPanel()); else renderPanel(); };
let qt = 0;
$('#q').oninput = e => { clearTimeout(qt); qt = setTimeout(() => { st.q = e.target.value; renderPanel(); if (st.q) fitAll(); }, 150); };

/* ================= boot ================= */
applyI18n();
try { initMap(); } catch (err) { console.error(err); $('#map').innerHTML = '<div class="empty" style="margin:20px">Map failed to load. Check your internet connection.</div>'; }
refresh();
if (map) map.once('load', () => setTimeout(() => { if (!st.sel) fitAll(true); }, 200));
loadWeather();
$('#pscroll').addEventListener('scroll', e => $('#panel').classList.toggle('scrolled', e.target.scrollTop > 4), { passive: true });
setInterval(() => { renderClock(); }, 60000);
setInterval(tickCountdown, 1000);
setInterval(() => { if ($('#modal').hidden) { renderStats(); showView(); } }, 120000);
})();
