import { applyAction, BUFFER, clockLabel, getMatches, getSite, HANDLING, initialState, MAGHRIB, plan, siteBalance, SITES, STAGES, START } from './pilot-model.mjs';
import { getTrip } from './pilot-routes.mjs';

const root = document.getElementById('v-pilot');
const $ = id => root.querySelector(`#${id}`);
const storeKey = 'iftar-pilot-v1';
const roles = { dispatch: 'Dispatch', kitchen: 'Kitchen', requests: 'Requests', driver: 'Driver', receiving: 'Receiving' };
const stageRoles = { offered: 'driver', accepted: 'kitchen', picked: 'receiving', delivered: 'receiving' };
const scriptApi = 'https://api.quran.com/api/v4/quran/verses/uthmani?verse_key=7:31';
const safe = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const toTime = mins => `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`;
const parseTime = value => value ? value.split(':').reduce((hours, mins) => 60 * Number(hours) + Number(mins)) : '';
const primary = (label, attr = '') => `<button class="button" ${attr}>${label}</button>`;
const secondary = (label, attr = '') => `<button class="button secondary" ${attr}>${label}</button>`;
const jump = (label, role, style = primary) => style(label, `type="button" data-role="${role}"`);
const point = (record, fallback) => record?.point || fallback;

let state = initialState();
const shared = document.querySelector('meta[name="iftar-storage"]')?.content === 'shared';
let pending = false;
let hasServerState = !shared;
let refreshRequest;
let role = 'dispatch';
let showKitchenReport = false;
let kitchenSite = 'faisal';
let requestSite = 'f83';
let activeJobId = null;
let chosenMatch = '';
let verseText;
let verseRequest;

function readLocal() {
  try { return JSON.parse(localStorage.getItem(storeKey)) || initialState(); }
  catch { return initialState(); }
}

function feedback(text = '', tone = '') {
  $('feedback').textContent = text;
  $('feedback').className = `feedback ${tone}`;
}

function selectRole(next, report = false) {
  role = next;
  showKitchenReport = report;
  feedback();
  render();
  $('roles').querySelector(`[data-role="${role}"]`)?.focus({ preventScroll: true });
}

function numberField(label, name, value, min = 0, max = 5000) {
  return `<label class="field">${label}<input name="${name}" type="number" min="${min}" max="${max}" value="${safe(value)}" required></label>`;
}

function textField(label, name, value, max) {
  return `<label class="field">${label}<input name="${name}" value="${safe(value)}" maxlength="${max}" required></label>`;
}

function timeField(label, name, value, min, max) {
  return `<label class="field">${label}<input name="${name}" type="time" min="${toTime(min)}" max="${toTime(max)}" value="${toTime(value)}" required></label>`;
}

function siteSelect(selected, purpose) {
  return `<label class="field">Location landmark<select name="site" data-site-select="${purpose}">${SITES.map(site => `<option value="${site.id}" ${site.id === selected ? 'selected' : ''}>${site.name}</option>`).join('')}</select></label>`;
}

function renderReports(kitchen) {
  const site = kitchen ? kitchenSite : requestSite;
  const existing = kitchen ? state.kitchens[site] : state.requests[site];
  if (kitchen) {
    const packed = existing?.packed ?? 68;
    const keep = existing?.keep ?? 50;
    const committed = siteBalance(state, site).reservedOut;
    return `<h3>Report spare food</h3><p>Count the packed boxes first. Reserve what you need for your own guests.</p>
      <form class="form" data-action="postKitchen">
        <div class="field-grid">
          ${siteSelect(site, 'kitchen')}
          ${textField('Organizing group', 'host', existing?.host ?? 'Community kitchen', 48)}
          ${numberField('Boxes packed', 'packed', packed)}
          ${numberField('Keep for local guests', 'keep', keep)}
          ${timeField('Ready to collect', 'ready', existing?.ready ?? 1060, START, MAGHRIB)}
          ${textField('Meet at', 'point', existing?.point ?? 'Main parking entrance', 64)}
        </div>
        <div class="actions">${primary('Post surplus')}<output class="form-summary" id="spare-preview">${Math.max(0, packed - keep - committed)} boxes available</output></div>
      </form>`;
  }
  return `<h3>Request a top-up</h3><p>Post the gap after counting guests and the food already on hand.</p>
    <form class="form" data-action="postRequest">
      <div class="field-grid">
        ${siteSelect(site, 'requests')}
        ${textField('Organizing group', 'host', existing?.host ?? 'F‑8 community iftar', 48)}
        ${numberField('Extra boxes needed', 'meals', existing?.meals ?? 18)}
        ${timeField('Receive by', 'by', existing?.by ?? 1077, START + 1, MAGHRIB)}
        <div class="wide">${textField('Receiving point', 'point', existing?.point ?? 'Ismail Zabeeh Road entrance', 64)}</div>
      </div>
      <div class="actions">${primary('Post request')}</div>
    </form>`;
}

function endpoints(from, to) {
  const kitchen = state.kitchens[from];
  const request = state.requests[to];
  return `<div class="route-summary">
    <div class="waypoint"><small>Pickup · ${safe(kitchen?.host)}</small><b>${getSite(from).name}</b><span>${safe(point(kitchen, 'Pickup point to confirm'))}</span></div>
    <span aria-hidden="true" class="route-arrow">→</span>
    <div class="waypoint"><small>Drop-off · ${safe(request?.host)}</small><b>${getSite(to).name}</b><span>${safe(point(request, 'Receiving point to confirm'))}</span></div>
  </div>`;
}

function timingChips(timing, trip) {
  return `<div class="timing"><span title="OSRM road estimate; excludes live traffic">${trip.km} km · ${trip.minutes} min drive</span>
    <span>ETA ${clockLabel(timing.arrives)}</span><span>Due ${clockLabel(timing.cutoff)}</span>
    <span class="${timing.spareMinutes < BUFFER ? 'warning' : ''}">${timing.spareMinutes >= 0 ? `${timing.spareMinutes} min buffer` : `${-timing.spareMinutes} min late`}</span></div>`;
}

function renderDispatch(matches, match) {
  if (!match) {
    const postedSupply = SITES.some(site => siteBalance(state, site.id).spare > 0);
    const postedDemand = SITES.some(site => siteBalance(state, site.id).need > 0);
    let title = 'Start with meal counts';
    let message = 'The kitchen posts how many boxes it can spare. The receiving team posts how many it needs and when.';
    if (postedSupply && postedDemand) {
      title = 'Choose two separate locations';
      message = 'A handoff needs spare boxes and a request at a different pilot location.';
    } else if (postedSupply) {
      title = 'Waiting for a request';
      message = 'Spare boxes are ready to match when another location reports a shortfall.';
    } else if (postedDemand) {
      title = 'Waiting for a kitchen';
      message = 'A nearby kitchen can post extra boxes to cover the current requests.';
    }
    return `<div class="board-note"><h3>${title}</h3><p>${message}</p><div class="actions">
      ${jump('Report spare food', 'kitchen', postedSupply ? secondary : primary)}
      ${jump('Request meals', 'requests', postedSupply ? primary : secondary)}</div></div>`;
  }

  const canOffer = match.spareMinutes >= BUFFER;
  const options = matches.length > 1 ? `<select class="select match-select" id="match-picker" aria-label="Meal match">${matches.map(entry => {
    const value = `${entry.from}:${entry.to}`;
    return `<option value="${value}" ${match === entry ? 'selected' : ''}>${getSite(entry.to).name} · ${entry.meals} boxes</option>`;
  }).join('')}</select>` : '';
  return `<div class="match-head"><h3>Suggested handoff</h3>${options}<span class="match-badge ${canOffer ? '' : 'warning'}">${canOffer ? 'Fits delivery window' : 'Too close to cutoff'}</span></div>
    ${endpoints(match.from, match.to)}
    ${timingChips(match, getTrip(match.from, match.to))}
    <p>ETA includes five minutes to reach pickup, kitchen readiness and four minutes for loading and receiving.</p>
    <form class="form inline-form" data-action="offer">
      <input type="hidden" name="from" value="${match.from}"><input type="hidden" name="to" value="${match.to}">
      <div class="quantity-field">${numberField('Boxes to offer', 'meals', match.meals, 1, match.meals)}</div>
      ${primary('Offer to nearby drivers', canOffer ? '' : 'disabled')}
    </form>`;
}

function renderJob(job) {
  const info = STAGES.find(stage => stage.id === job.stage);
  const sharedFields = `<input type="hidden" name="id" value="${job.id}">`;
  const remove = (label, type) => `<button class="button text" type="button" data-job-action="${type}" data-id="${job.id}">${label}</button>`;
  let content;
  if (job.stage === 'offered') {
    const preview = plan(state, job.from, job.to, job.trip);
    content = `<h3>Claim the delivery</h3><p>A nearby volunteer confirms their pickup time and vehicle capacity.</p>
      ${endpoints(job.from, job.to)}
      ${timingChips(preview, job.trip)}
      <form class="form" data-action="accept">${sharedFields}
        <div class="field-grid three">
          ${textField('Volunteer name', 'name', 'Amina', 35)}
          ${numberField('Minutes to pickup', 'pickupMinutes', 5, 0, 20)}
          ${numberField('Box capacity', 'capacity', 24, 1)}
        </div>
        <div class="actions">${primary(`Accept ${job.meals} boxes`)}${remove('Withdraw offer', 'withdraw')}</div>
      </form>`;
  } else if (job.stage === 'accepted') {
    content = `<h3>Kitchen confirms pickup</h3><p>Confirm the box count as you hand it to <strong>${safe(job.driver.name)}</strong>.</p>
      ${endpoints(job.from, job.to)}
      ${timingChips(job.timing, job.trip)}
      <form class="form inline-form" data-action="pickup">${sharedFields}
        <div class="quantity-field">${numberField('Boxes loaded', 'count', job.meals, 1, 5000)}</div>
        ${primary('Confirm pickup')}${remove('Release driver', 'release')}
        ${secondary('Post a count', 'type="button" data-role="kitchen"')}
      </form>`;
  } else if (job.stage === 'picked') {
    const mapUrl = `https://www.openstreetmap.org/directions?engine=fossgis_osrm_car&route=${getSite(job.from).lat}%2C${getSite(job.from).lng}%3B${getSite(job.to).lat}%2C${getSite(job.to).lng}`;
    const arrives = job.events.picked + job.trip.minutes + HANDLING;
    content = `<h3>Receiving desk checks delivery</h3><p><strong>${safe(job.driver.name)}</strong> is on the road with ${job.meals} boxes. Enter the number that actually arrives.</p>
      ${endpoints(job.from, job.to)}
      ${timingChips({ ...job.timing, arrives, spareMinutes: job.timing.cutoff - arrives }, job.trip)}
      <form class="form inline-form" data-action="deliver">${sharedFields}
        <div class="quantity-field">${numberField('Boxes received', 'count', job.meals, 0, job.meals)}</div>
        ${primary('Confirm delivery')}<a class="button text" href="${mapUrl}" target="_blank" rel="noopener">Open directions ↗</a>
      </form>`;
  } else {
    const remaining = siteBalance(state, job.to).need;
    const amount = job.received;
    const status = remaining ? `${remaining} still needed at this location` : 'Request covered';
    content = `<div class="receipt"><span aria-hidden="true">✓</span><div><h3>${amount} ${amount === 1 ? 'box' : 'boxes'} received</h3>
      <p>${getSite(job.to).name} · ${clockLabel(job.events.delivered)} · ${status}</p></div></div>
      ${endpoints(job.from, job.to)}
      <details class="verse" id="verse"><summary>Why share spare food?</summary>
        <p class="arabic" id="verse-arabic" dir="rtl" lang="ar">${safe(verseText)}</p>
        <p>“Eat and drink, but do not waste.” <a href="https://quran.com/7/31" target="_blank" rel="noopener">Qur’an 7:31 · Quran.com / Quran Foundation ↗</a></p>
      </details>`;
  }
  const timeline = STAGES.filter(stage => job.events[stage.id] !== undefined).map(stage =>
    `<li><strong>${stage.label}</strong>${clockLabel(job.events[stage.id])}</li>`).join('');
  return { content: `${content}<ol aria-label="Handoff history" class="stage-list">${timeline}</ol>`, stage: info.label };
}

function renderMetrics() {
  const balances = SITES.map(site => siteBalance(state, site.id));
  const totals = [
    ['Available to share', balances.reduce((sum, item) => sum + item.spare, 0)],
    ['Still to match', balances.reduce((sum, item) => sum + item.need, 0)],
    ['Boxes committed', state.jobs.filter(job => job.stage !== 'delivered').reduce((sum, job) => sum + job.meals, 0)],
    ['Boxes delivered', state.jobs.reduce((sum, job) => sum + (job.received ?? 0), 0)],
  ];
  $('metrics').innerHTML = totals.map(([label, value]) => `<div class="metric"><strong>${value}</strong><span>${label}</span></div>`).join('');
}

function renderLocations() {
  $('locations').innerHTML = SITES.map((site, index) => {
    const { spare, need, kitchen, request } = siteBalance(state, site.id);
    const status = spare && need ? `${spare} spare · ${need} needed` : spare ? `${spare} spare` : need ? `${need} needed` :
      kitchen || request ? 'Count posted' : 'Awaiting count';
    return `<button type="button" class="site-row" data-map-site="${site.id}"><span class="site-index">${index + 1}</span>
      <span class="site-name">${site.name}<span class="site-area">${site.area}</span></span><span class="site-status ${need ? 'need' : spare ? 'spare' : ''}">${status}</span></button>`;
  }).join('');
}

function renderBoard() {
  $('job-total').textContent = `${state.jobs.length} ${state.jobs.length === 1 ? 'handoff' : 'handoffs'}`;
  $('board').innerHTML = STAGES.map(stage => {
    const jobs = state.jobs.filter(job => job.stage === stage.id);
    return `<div class="column ${stage.id}"><h3 class="column-title">${stage.label}<span>${jobs.length}</span></h3>
      ${jobs.length ? jobs.map(job => `<button type="button" class="job-card" aria-pressed="${job.id === activeJobId}" data-select-job="${job.id}">
      <b>${job.received ?? job.meals} boxes · ${job.id}</b>
      <span>${getSite(job.from).name} → ${getSite(job.to).name}</span>
      <span>${safe(job.driver?.name ?? stage.hint)}${job.events[stage.id] === undefined ? '' : ` · ${clockLabel(job.events[stage.id])}`}</span></button>`).join('') :
      `<p class="column-hint">${stage.hint}</p>`}</div>`;
  }).join('');
}

function renderMap(focus) {
  const sites = SITES.map(site => {
    const { spare, need, kitchen, request } = siteBalance(state, site.id);
    return { ...site, spare, need, posted: Boolean(kitchen || request) };
  });
  const route = focus ? { from: focus.from, to: focus.to, trip: getTrip(focus.from, focus.to), live: Boolean(focus.driver) } : null;
  document.dispatchEvent(new CustomEvent('iftar:pilot-map', { detail: { sites, focus: route } }));
}

function render() {
  const matches = getMatches(state, getTrip);
  const match = matches.find(entry => `${entry.from}:${entry.to}` === chosenMatch) ?? matches[0];
  const selected = state.jobs.find(job => job.id === activeJobId);
  const job = selected && stageRoles[selected.stage] === role ? selected :
    state.jobs.find(entry => stageRoles[entry.stage] === role && entry.stage !== 'delivered') ??
    (role === 'receiving' ? state.jobs.findLast(entry => entry.stage === 'delivered') : null);
  if (job && ['driver', 'kitchen', 'receiving'].includes(role)) activeJobId = job.id;
  const showJob = job && !showKitchenReport && ['driver', 'kitchen', 'receiving'].includes(role) ? renderJob(job) : null;

  $('roles').innerHTML = Object.entries(roles).map(([id, label]) =>
    `<button class="role" data-role="${id}" type="button" aria-pressed="${role === id}">${label}</button>`).join('');
  $('step-tag').hidden = !showJob;
  $('step-tag').textContent = showJob?.stage ?? '';
  if (showJob) $('operation-body').innerHTML = showJob.content;
  else if (role === 'dispatch') $('operation-body').innerHTML = renderDispatch(matches, match);
  else if (role === 'kitchen' || role === 'requests') $('operation-body').innerHTML = renderReports(role === 'kitchen');
  else $('operation-body').innerHTML = `<div class="board-note"><h3>No ${role === 'driver' ? 'open delivery runs' : 'incoming deliveries'}</h3><p>${role === 'driver' ? 'Offered handoffs appear when dispatch has matched a request.' : 'A handoff appears here after the kitchen confirms pickup.'}</p><div class="actions">${jump('Back to dispatch', 'dispatch', secondary)}</div></div>`;
  $('demo-clock').textContent = clockLabel(state.clock);
  $('maghrib').textContent = clockLabel(MAGHRIB);
  renderMetrics();
  renderLocations();
  renderBoard();
  renderMap(showJob ? job : match ?? selected);
  $('verse')?.addEventListener('toggle', loadVerse);
}

async function loadVerse(event) {
  if (!event.target.open || verseText) return;
  try {
    verseRequest ??= fetch(scriptApi, { signal: AbortSignal.timeout(6500) }).then(async response => {
      if (!response.ok) throw new Error('Quran.com is unavailable.');
      const data = await response.json();
      const verse = data.verses?.find(item => item.verse_key === '7:31')?.text_uthmani;
      if (!verse) throw new Error('Verse unavailable.');
      return verse;
    });
    verseText = await verseRequest;
    const node = $('verse-arabic');
    if (node) node.textContent = verseText;
  } catch { verseRequest = null; }
}

function advanceUI(action) {
  const transition = {
    postKitchen: ['requests', 'Surplus posted. The receiving team can report its shortfall.'],
    postRequest: ['dispatch', 'Request posted. Dispatch can see both counts.'],
    offer: ['driver', 'Offer posted. The boxes are reserved while a driver claims the run.'],
    accept: ['kitchen', 'Driver assigned. Confirm the box count at pickup.'],
    pickup: ['receiving', 'Pickup confirmed. The receiving team can see the incoming run.'],
    deliver: ['receiving', 'Delivery confirmed. Meal totals are updated.'],
    release: ['driver', 'Driver released. The run is open to another volunteer.'],
    withdraw: ['dispatch', 'Offer withdrawn. Its boxes are available again.'],
    reset: ['dispatch', 'New demo session. The meal counts are clear.'],
  }[action.type];
  role = transition[0];
  showKitchenReport = false;
  if (action.type === 'postKitchen') kitchenSite = action.site;
  if (action.type === 'postRequest') requestSite = action.site;
  if (action.type === 'offer') activeJobId = state.jobs.at(-1)?.id;
  if (action.type === 'reset') {
    activeJobId = null;
    kitchenSite = 'faisal';
    requestSite = 'f83';
    chosenMatch = '';
  }
  render();
  feedback(transition[1], 'success');
}

async function submit(action) {
  if (pending) return;
  if (!hasServerState) await refreshShared(true);
  if (!hasServerState) { feedback('Connecting to the shared board. Try again in a moment.', 'error'); return; }
  if (pending) return;
  pending = true;
  try {
    action.revision = state.revision;
    if (shared) {
      const response = await fetch('api/state', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(action),
        signal: AbortSignal.timeout(5000),
      });
      const result = await response.json();
      if (!response.ok) {
        if (result.state && result.state.revision !== state.revision) { state = result.state; render(); }
        throw new Error(result.error || 'Unable to update the board.');
      }
      state = result.state;
    } else {
      const current = readLocal();
      if (current.revision !== state.revision) {
        state = current;
        render();
        throw new Error('The board changed in another tab. Review the new counts and try again.');
      }
      state = applyAction(state, action, getTrip);
      localStorage.setItem(storeKey, JSON.stringify(state));
    }
    advanceUI(action);
  } catch (error) {
    feedback(error.message, 'error');
  } finally {
    pending = false;
  }
}

root.addEventListener('submit', event => {
  const form = event.target.closest('form[data-action]');
  if (!form) return;
  event.preventDefault();
  const action = { type: form.dataset.action, ...Object.fromEntries(new FormData(form)) };
  if ('ready' in action) action.ready = parseTime(action.ready);
  if ('by' in action) action.by = parseTime(action.by);
  submit(action);
});

root.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;
  if (button.dataset.role) {
    const report = button.dataset.role === 'kitchen' && !button.closest('#roles');
    selectRole(button.dataset.role, report);
  } else if (button.dataset.selectJob) {
    const job = state.jobs.find(item => item.id === button.dataset.selectJob);
    activeJobId = job.id;
    selectRole(stageRoles[job.stage]);
    $('operations').scrollIntoView({ block: 'nearest' });
  } else if (button.dataset.jobAction) {
    submit({ type: button.dataset.jobAction, id: button.dataset.id });
  } else if (button.dataset.mapSite) {
    focusLocation(button.dataset.mapSite);
  } else if (button.id === 'reset' && (!state.revision || confirm('Reset the shared demo board and start again?'))) {
    submit({ type: 'reset' });
  }
});

function focusLocation(id) {
  document.dispatchEvent(new CustomEvent('iftar:pilot-focus', { detail: id }));
  if (role === 'kitchen' && (showKitchenReport || !state.jobs.some(job => job.stage === 'accepted'))) { kitchenSite = id; render(); }
  if (role === 'requests') { requestSite = id; render(); }
}

document.addEventListener('iftar:pilot-site', event => focusLocation(event.detail));

root.addEventListener('change', event => {
  const field = event.target;
  if (field.id === 'match-picker') { chosenMatch = field.value; render(); }
  if (field.dataset.siteSelect === 'kitchen') { kitchenSite = field.value; render(); }
  if (field.dataset.siteSelect === 'requests') { requestSite = field.value; render(); }
});

root.addEventListener('input', event => {
  const form = event.target.closest('form[data-action="postKitchen"]');
  if (!form) return;
  const values = new FormData(form);
  const spare = Math.max(0, Number(values.get('packed')) - Number(values.get('keep')) - siteBalance(state, kitchenSite).reservedOut);
  $('spare-preview').textContent = `${spare} boxes available`;
});

window.addEventListener('storage', event => {
  if (!shared && event.key === storeKey) { state = readLocal(); render(); }
});

async function connect() {
  if (!shared) state = readLocal();
  $('session').textContent = shared ? 'Shared demo session' : 'Browser demo session';
  render();
  await refreshShared();
}

async function refreshShared(force = false) {
  if (!shared || pending || (!force && document.activeElement?.closest('form'))) return;
  if (refreshRequest) return refreshRequest;
  refreshRequest = (async () => {
    try {
      const response = await fetch('api/state', { cache: 'no-store', signal: AbortSignal.timeout(6500) });
      if (!response.ok) return;
      const result = await response.json();
      hasServerState = true;
      if (!pending && result.state.revision > state.revision) { state = result.state; render(); }
    } catch { /* The next refresh retries. */ }
  })();
  try { await refreshRequest; }
  finally { refreshRequest = null; }
}

connect();
setInterval(() => refreshShared(), 1800);
