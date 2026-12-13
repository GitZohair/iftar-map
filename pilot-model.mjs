export const SITES = [
  { id: 'faisal', name: 'Faisal Masjid', area: 'Shah Faisal Avenue', lat: 33.72972, lng: 73.03722 },
  { id: 'f83', name: 'Masjid F‑8/3', area: 'Ismail Zabeeh Road', lat: 33.71607, lng: 73.04792 },
  { id: 'abbasia', name: 'Jamia Masjid Abbasia', area: 'Street 1, F‑8', lat: 33.71597, lng: 73.04262 },
];

export const STAGES = [
  { id: 'offered', label: 'Offered', hint: 'Waiting for a driver' },
  { id: 'accepted', label: 'Accepted', hint: 'Driver assigned' },
  { id: 'picked', label: 'Picked up', hint: 'On the road' },
  { id: 'delivered', label: 'Delivered', hint: 'Confirmed by receiving desk' },
];

export const START = 17 * 60 + 32;
export const MAGHRIB = 18 * 60 + 2;
export const HANDLING = 2;
export const BUFFER = 5;
export const MAX_PICKUP = 20;

export function initialState(revision = 0) {
  return { revision, clock: START, kitchens: {}, requests: {}, jobs: [] };
}

export function clockLabel(minutes) {
  const hour = Math.floor(minutes / 60);
  return `${hour % 12 || 12}:${String(minutes % 60).padStart(2, '0')} ${hour >= 12 ? 'PM' : 'AM'}`;
}

export const getSite = id => SITES.find(site => site.id === id);

export function siteBalance(state, id) {
  const incoming = state.jobs.filter(job => job.to === id);
  const reservedOut = state.jobs.filter(job => job.from === id).reduce((total, job) => total + job.meals, 0);
  const coveredIn = incoming.reduce((total, job) => total + (job.received ?? job.meals), 0);
  const kitchen = state.kitchens[id];
  const request = state.requests[id];
  return {
    spare: Math.max(0, (kitchen?.packed ?? 0) - (kitchen?.keep ?? 0) - reservedOut),
    need: Math.max(0, (request?.meals ?? 0) - coveredIn),
    reservedOut,
    coveredIn,
    kitchen,
    request,
  };
}

export function plan(state, from, to, trip, pickupMinutes = 5) {
  const source = siteBalance(state, from);
  const target = siteBalance(state, to);
  if (from === to || !source.kitchen || !target.request || !trip) return null;
  const pickupAt = Math.max(state.clock + pickupMinutes, source.kitchen.ready);
  const arrives = pickupAt + HANDLING + trip.minutes + HANDLING;
  const cutoff = Math.min(MAGHRIB, target.request.by);
  return { pickupAt, arrives, cutoff, spareMinutes: cutoff - arrives };
}

export function getMatches(state, getTrip) {
  return SITES.flatMap(from => SITES.flatMap(to => {
    const timing = plan(state, from.id, to.id, getTrip(from.id, to.id));
    const meals = Math.min(siteBalance(state, from.id).spare, siteBalance(state, to.id).need);
    if (!timing || meals < 1) return [];
    return [{ from: from.id, to: to.id, meals, ...timing }];
  })).sort((a, b) => Number(b.spareMinutes >= BUFFER) - Number(a.spareMinutes >= BUFFER) || b.meals - a.meals || a.arrives - b.arrives);
}

function requireValue(condition, message) {
  if (!condition) throw new Error(message);
}

function whole(value, min, max, label) {
  const number = Number(value);
  requireValue(value !== '' && Number.isInteger(number) && number >= min && number <= max, `${label} must be between ${min} and ${max}.`);
  return number;
}

function clean(value, limit, label) {
  const result = typeof value === 'string' ? value.trim() : '';
  requireValue(result.length > 0 && result.length <= limit, `Enter ${label.toLowerCase()} (up to ${limit} characters).`);
  return result;
}

export function applyAction(current, action, getTrip) {
  requireValue(action && action.revision === current.revision, 'The board changed. Review the latest counts and try again.');
  const revision = current.revision + 1;
  if (action.type === 'reset') return initialState(revision);

  const state = structuredClone(current);
  state.revision = revision;
  const site = getSite(action.site);
  const { id } = action;

  if (action.type === 'postKitchen') {
    requireValue(site, 'Choose a masjid.');
    const packed = whole(action.packed, 0, 5000, 'Packed meals');
    const keep = whole(action.keep, 0, packed, 'Meals to keep');
    requireValue(packed === keep || !state.requests[site.id]?.meals, 'This location already has a request for this iftar. Use a different pickup point or close the request first.');
    requireValue(packed - keep >= siteBalance(state, site.id).reservedOut, 'Keep enough meals for the handoffs already on the board.');
    const ready = whole(action.ready, START, MAGHRIB, 'Pickup time');
    if (state.jobs.some(job => job.from === site.id && ['offered', 'accepted'].includes(job.stage))) {
      requireValue(ready === state.kitchens[site.id]?.ready, 'Resolve the active handoff before changing its pickup time.');
    }
    state.kitchens[site.id] = { packed, keep, ready, host: clean(action.host, 48, 'Organizing group'), point: clean(action.point, 64, 'Pickup point'), postedAt: state.clock };
    return state;
  }

  if (action.type === 'postRequest') {
    requireValue(site, 'Choose a masjid.');
    const meals = whole(action.meals, 0, 5000, 'Meals needed');
    requireValue(!meals || !siteBalance(state, site.id).spare, 'This location already has a surplus for this iftar. Update that count or use a different receiving point.');
    requireValue(meals >= siteBalance(state, site.id).coveredIn, 'Keep enough places for the meals already committed.');
    const by = whole(action.by, START + 1, MAGHRIB, 'Receive by');
    if (state.jobs.some(job => job.to === site.id && job.stage !== 'delivered')) {
      requireValue(by === state.requests[site.id]?.by, 'Resolve the active handoff before changing its cutoff.');
    }
    state.requests[site.id] = { meals, by, host: clean(action.host, 48, 'Organizing group'), point: clean(action.point, 64, 'Receiving point'), postedAt: state.clock };
    return state;
  }

  if (action.type === 'offer') {
    requireValue(getSite(action.from) && getSite(action.to), 'Choose two masjids.');
    const trip = getTrip(action.from, action.to);
    const timing = plan(state, action.from, action.to, trip);
    const available = Math.min(siteBalance(state, action.from).spare, siteBalance(state, action.to).need);
    requireValue(timing && timing.spareMinutes >= BUFFER && available > 0, 'This run has no available meals or is too close to the deadline.');
    const meals = whole(action.meals, 1, available, 'Meals to send');
    state.jobs.push({ id: `IM-${revision}`, from: action.from, to: action.to, meals, stage: 'offered', trip,
      events: { offered: state.clock }, driver: null });
    return state;
  }

  const job = state.jobs.find(entry => entry.id === id);
  requireValue(job, 'This handoff is no longer available.');
  if (action.type === 'withdraw') {
    requireValue(job.stage === 'offered', 'Only an unclaimed handoff can be withdrawn.');
    state.jobs = state.jobs.filter(entry => entry !== job);
    return state;
  }

  if (action.type === 'accept') {
    requireValue(job.stage === 'offered', 'This run already has a driver.');
    const name = clean(action.name, 35, 'Driver name');
    requireValue(!state.jobs.some(entry => ['accepted', 'picked'].includes(entry.stage) && entry.driver.name.toLowerCase() === name.toLowerCase()), 'This driver already has an active delivery. Assign another volunteer.');
    const pickupMinutes = whole(action.pickupMinutes, 0, MAX_PICKUP, 'Minutes to pickup');
    const capacity = whole(action.capacity, 1, 5000, 'Vehicle capacity');
    requireValue(capacity >= job.meals, `This run needs space for ${job.meals} meal boxes.`);
    const timing = plan(state, job.from, job.to, job.trip, pickupMinutes);
    requireValue(timing && timing.spareMinutes >= BUFFER, 'This driver cannot make the delivery window with the required five-minute buffer.');
    job.driver = { name, pickupMinutes, capacity };
    job.timing = timing;
    job.stage = 'accepted';
  } else if (action.type === 'release') {
    requireValue(job.stage === 'accepted', 'A driver can release the run before pickup.');
    job.driver = null;
    delete job.timing;
    delete job.events.accepted;
    job.stage = 'offered';
  } else if (action.type === 'pickup') {
    requireValue(job.stage === 'accepted', 'Assign a driver before confirming pickup.');
    requireValue(whole(action.count, 1, 5000, 'Loaded boxes') === job.meals, `Confirm ${job.meals} packed boxes at pickup.`);
    state.clock = Math.max(state.clock, job.timing.pickupAt + HANDLING);
    job.stage = 'picked';
  } else if (action.type === 'deliver') {
    requireValue(job.stage === 'picked', 'The kitchen must confirm pickup first.');
    job.received = whole(action.count, 0, job.meals, 'Boxes received');
    state.clock = Math.max(state.clock, job.events.picked + job.trip.minutes + HANDLING);
    job.stage = 'delivered';
  } else {
    throw new Error('Unknown handoff action.');
  }
  job.events[job.stage] = state.clock;
  return state;
}
