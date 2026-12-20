// The player's smartphone: pure rules shared by the phone UI, apps and tests.
// No DOM, no three.js, no clock: time and positions are passed in.

/** Keyboard key that takes the phone out and puts it away (customisable later; N is free in free roam). */
export const PHONE_KEY = 'KeyN';
/** Hold the D-pad up this long to take the phone out (a tap still zooms the camera). */
export const PAD_HOLD = 0.32;
/** A driver can use the phone only when nearly stopped, in m/s (about 10 mph). */
export const DRIVING_LIMIT = 4.5;

/** The home screen, in grid order (four columns). Colours are icon tiles; glyph ids are drawn by phone-view.js. */
export const APPS = Object.freeze([
  { id: 'phone', name: 'Phone', tile: ['#5fd16f', '#2aa44a'], dock: true },
  { id: 'messages', name: 'Messages', tile: ['#6fe07a', '#22b84b'], dock: true },
  { id: 'browser', name: 'Internet', tile: ['#62b8ff', '#1c6fe0'], dock: true },
  { id: 'music', name: 'Radio', tile: ['#ff6d85', '#e02c4f'], dock: true },
  { id: 'maps', name: 'Maps', tile: ['#9ee38f', '#3fa36b'] },
  { id: 'camera', name: 'Camera', tile: ['#c9ced6', '#7d8590'] },
  { id: 'photos', name: 'Photos', tile: ['#7cc8ff', '#f59a3c'] },
  { id: 'autos', name: 'Autos', tile: ['#ffb45e', '#e86a1c'] },
  { id: 'homes', name: 'Homes', tile: ['#7fd6c7', '#228f86'] },
  { id: 'bank', name: 'Bank', tile: ['#3d4e7e', '#17223f'] },
  { id: 'stocks', name: 'Stocks', tile: ['#38d07f', '#10713f'] },
  { id: 'contacts', name: 'Contacts', tile: ['#d7d9dd', '#9da3ad'] },
  { id: 'clock', name: 'Clock', tile: ['#2a2d33', '#0b0c0f'] },
  { id: 'settings', name: 'Settings', tile: ['#a7adb6', '#5d646f'] },
]);

/** Shortcut apps open a page in the browser. */
export const SHORTCUTS = Object.freeze({ autos: 'autos', homes: 'homes', bank: 'bank' });

/** Fictional in-game websites (no real brands). */
export const SITES = Object.freeze({
  start: { host: 'finder.cta', title: 'Finder' },
  autos: { host: 'grandriverautos.cta', title: 'Grand River Autos' },
  homes: { host: 'hearthline.cta', title: 'Hearthline Realty' },
  bank: { host: 'bluestem.cta', title: 'Bluestem Savings' },
  news: { host: 'grandrivergazette.cta', title: 'Grand River Gazette' },
});

export const CONTACTS = Object.freeze([
  { id: '911', name: 'Emergency 911', number: '911', note: 'Police, ambulance and fire' },
  { id: 'mechanic', name: 'Mechanic · Dale', number: '660-555-0148', note: 'Brings your car, or one from the Dale Drive tower' },
  { id: 'taxi', name: 'Grand River Cab', number: '660-555-0193', note: 'Rides across town' },
  { id: 'dealer', name: 'Grand River Autos', number: '660-555-0120', note: 'Online dealer' },
  { id: 'realty', name: 'Hearthline Realty', number: '660-555-0177', note: 'Homes for sale' },
  { id: 'bank', name: 'Bluestem Savings', number: '660-555-0101', note: 'Account services' },
]);

export const EMERGENCY = Object.freeze({
  police: { name: 'Police', line: 'Chillicothe Police are on the way.', need: 'Police' },
  ambulance: { name: 'Ambulance', line: 'An ambulance is being sent.', need: 'Ambulance' },
  fire: { name: 'Fire', line: 'The fire department is responding.', need: 'Fire engine' },
});

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/**
 * Whether the phone can come out now.
 * @param {{mode: string, seat?: number, speed?: number, paused?: boolean, overlay?: boolean, golf?: boolean,
 *   swimming?: boolean, flying?: boolean}} s
 * @returns {{ok: boolean, reason: string}}
 */
export function phoneAllowed(s) {
  if (!s) return { ok: false, reason: '' };
  if (s.paused || s.overlay) return { ok: false, reason: '' };
  if (s.mode === 'golf') return { ok: false, reason: 'Finish your round first.' };
  if (s.mode === 'down') return { ok: false, reason: '' };
  if (s.flying) return { ok: false, reason: 'Keep your hands on the controls.' };
  if (s.mode === 'swim' || s.swimming) return { ok: false, reason: 'Your phone stays dry in your pocket.' };
  if (s.mode === 'vehicle' && !(s.seat > 0) && Math.abs(s.speed ?? 0) > DRIVING_LIMIT)
    return { ok: false, reason: 'Eyes on the road. Slow down or pull over to use your phone.' };
  return { ok: true, reason: '' };
}

/**
 * The phone's clock for the 960 s game day (noon at t = 0, dusk around 285 s, dawn around 619 s).
 * Sunset lands near 7:45 PM and sunrise near 6 AM. A fixed sky (night, dawn, dusk) shows a matching hour.
 */
const CLOCK = [[0, 12], [285, 19.75], [619, 30], [960, 36]];
/** A fixed sky (Settings › sky) holds its hour; the clock still creeps forward through a game day. */
const FIXED_SKY = { night: 23.25, dawn: 6.2, dusk: 19.6, clear: 14.2, rain: 13.4, snow: 12.6, funnel: 16.4 };
export function gameClock(seconds, sky = 'auto') {
  const t = ((Number.isFinite(seconds) ? seconds : 0) % 960 + 960) % 960;
  let hours;
  if (Object.hasOwn(FIXED_SKY, sky)) hours = FIXED_SKY[sky] + (t / 960) * 1.5;
  else {
    let k = 1;
    while (k < CLOCK.length - 1 && t > CLOCK[k][0]) k++;
    const [t0, h0] = CLOCK[k - 1], [t1, h1] = CLOCK[k];
    hours = h0 + (h1 - h0) * (t - t0) / (t1 - t0);
  }
  hours = ((hours % 24) + 24) % 24;
  const h = Math.floor(hours), m = Math.floor((hours - h) * 60);
  const h12 = h % 12 || 12;
  return { h, m, hours, text: h12 + ':' + String(m).padStart(2, '0'), suffix: h < 12 ? 'AM' : 'PM', day: Math.floor((seconds || 0) / 960) };
}

/** Signal bars 0-4: strongest downtown, weaker at the edge of town and indoors. */
export function signalBars(x, z, indoors = false) {
  const d = Math.hypot((x ?? 0) - 245, (z ?? 0) - 1645);
  let bars = d < 900 ? 4 : d < 1900 ? 3 : d < 3200 ? 2 : 1;
  if (indoors) bars -= 1;
  return clamp(bars, 1, 4);
}

/**
 * Battery percentage after dt seconds. Drains while the screen is on, slowly in standby,
 * and charges in a vehicle (a car charger) or indoors at home. Never fully dies: 3% keeps emergency calls.
 */
export function batteryStep(level, dt, { screen = false, charging = false } = {}) {
  const lv = Number.isFinite(level) ? level : 82;
  const rate = charging ? 0.45 : screen ? -0.11 : -0.012;
  return clamp(lv + rate * dt, 3, 100);
}

/** Move a focus index through a grid. dir: 'left'|'right'|'up'|'down'. */
export function gridMove(index, dir, cols, count) {
  if (!(count > 0)) return 0;
  const i = clamp(Number.isInteger(index) ? index : 0, 0, count - 1);
  if (dir === 'left') return i > 0 ? i - 1 : count - 1;
  if (dir === 'right') return i < count - 1 ? i + 1 : 0;
  if (dir === 'up') return i - cols >= 0 ? i - cols : i;
  if (dir === 'down') return i + cols < count ? i + cols : i;
  return i;
}

/**
 * With the phone in hand the player can still walk and look around, but not run, jump, fight, use or drive off.
 * Mutates and returns the given intent (a fresh object from roam-core intentFrom each frame).
 */
export function phoneIntent(i, { driving = false } = {}) {
  i.run = false; i.jump = false; i.jumpHeld = false; i.interact = false; i.pause = false;
  i.aim = false; i.fire = false; i.firePressed = false; i.reload = false; i.weaponNext = 0; i.weaponSlot = 0;
  i.driveAim = false; i.driveFire = false; i.driveFirePressed = false;
  i.horn = false; i.greet = false; i.camera = false; i.beams = false; i.anotherTip = false; i.signal = 0;
  i.zoom = 0;
  if (!driving) { i.forward *= 0.6; i.strafe *= 0.6; }
  return i;
}

export const money = (n) => (n < 0 ? '−$' : '$') + Math.abs(Math.round(n || 0)).toLocaleString('en-US');

/** The downloaded cars in the Dale Drive parking tower (roam vehicles 'exotic:<id>'), by their showroom names. */
export const EXOTIC_NAMES = Object.freeze({
  mclaren: 'McLaren 720S', bolide: 'Bugatti Bolide', divo: 'Bugatti Divo', corvette: 'Corvette Stingray', mustang: 'Mustang RTR',
  mache: 'Mustang Mach-E', rb22: 'Red Bull RB22', alphard: 'Toyota Alphard', supra: 'Supra MK4', gt3rs: 'Porsche GT3 RS', f1: 'McLaren F1',
  f40: 'Ferrari F40', huayra: 'Pagani Huayra', revuelto: 'Lamborghini Revuelto', laferrari: 'LaFerrari', countach: 'Countach',
  fordgt: 'Ford GT', amg: 'AMG GT3', jesko: 'Koenigsegg Jesko', attack: 'Jesko Attack', m600lt: 'McLaren 600LT', mp45: 'McLaren MP4/5',
  mp421: 'McLaren MP4-21', gt3: 'Mustang GT3', c8: 'Corvette C8', tesla: 'Tesla Roadster',
});
export const exoticName = (vehicleId) => {
  const id = String(vehicleId ?? '').replace(/^exotic:/, '');
  return EXOTIC_NAMES[id] ?? id.replace(/^\w/, (c) => c.toUpperCase());
};

/** Taxi fare in dollars for a straight-line distance in metres: flag fall plus distance, capped. */
export function taxiFare(metres) {
  const d = Math.max(0, Number.isFinite(metres) ? metres : 0);
  return Math.min(48, Math.round(4 + d * 0.011));
}

/** The camera roll kept on the device (localStorage): at most this many photos and characters of JPEG data URLs. */
export const PHOTO_LIMIT = Object.freeze({ count: 12, chars: 2_400_000, key: 'cta.phone.photos.v1' });

/**
 * Add a photo to the roll, newest last, dropping the oldest until it fits the limits. A photo too big on its
 * own is not kept. Returns the new array (the input is not changed).
 * @param {Array<{id: number, url: string}>} roll
 * @param {{id?: number, url: string, at?: string, place?: string}} photo
 */
export function keepPhoto(roll, photo, { count = PHOTO_LIMIT.count, chars = PHOTO_LIMIT.chars } = {}) {
  const list = (Array.isArray(roll) ? roll : []).filter((p) => p && typeof p.url === 'string');
  if (!photo || typeof photo.url !== 'string' || photo.url.length > chars) return list;
  const id = Number.isFinite(photo.id) ? photo.id : (list.reduce((m, p) => Math.max(m, p.id || 0), 0) + 1);
  const out = [...list, { ...photo, id }];
  let size = out.reduce((n, p) => n + p.url.length, 0);
  while (out.length > count || size > chars) size -= out.shift().url.length;
  return out;
}

/** Photos read back from storage: only well-formed JPEG/PNG data URLs, within the limits. */
export function photosFrom(text, limits = {}) {
  let saved;
  try { saved = JSON.parse(text ?? 'null'); } catch { return []; }
  if (!Array.isArray(saved)) return [];
  let out = [];
  for (const p of saved) {
    if (p && typeof p.url === 'string' && /^data:image\/(jpeg|png);base64,/.test(p.url)) out = keepPhoto(out, { id: p.id, url: p.url, at: String(p.at ?? ''), place: String(p.place ?? '') }, limits);
  }
  return out;
}

/** Format a short relative time stamp for a message given the game-clock hours. */
export function stamp(clock) {
  return clock.text + ' ' + clock.suffix;
}

/**
 * The message log. Phone-owned (texts, not ownership). Threads are keyed by contact name.
 * @param {Array} log
 * @param {{from: string, text: string, at?: string, action?: object}} msg
 * @param {number} [limit=60]
 */
export function pushMessage(log, msg, limit = 60) {
  const entry = { id: (log.at(-1)?.id ?? 0) + 1, from: String(msg.from ?? 'Unknown'), text: String(msg.text ?? ''),
    at: msg.at ?? '', read: false, action: msg.action ?? null, mine: !!msg.mine };
  log.push(entry);
  if (log.length > limit) log.splice(0, log.length - limit);
  return entry;
}

export function threads(log) {
  const map = new Map();
  for (const m of log) {
    const t = map.get(m.from) ?? { from: m.from, last: null, unread: 0, count: 0 };
    t.last = m; t.count++;
    if (!m.read && !m.mine) t.unread++;
    map.set(m.from, t);
  }
  return [...map.values()].sort((a, b) => b.last.id - a.last.id);
}

export const unreadCount = (log) => log.reduce((n, m) => n + (!m.read && !m.mine ? 1 : 0), 0);

/** Bank ledger entries the phone observed (wallet changes); phone-owned history, not ownership. */
export function ledgerEntry(ledger, delta, label, at, limit = 40) {
  if (!Number.isFinite(delta) || delta === 0) return null;
  const e = { delta: Math.round(delta), label: String(label || (delta > 0 ? 'Deposit' : 'Card payment')), at };
  ledger.unshift(e);
  if (ledger.length > limit) ledger.length = limit;
  return e;
}

/** Dealer price breakdown: base, paint, options, delivery and any sales tax the store charges (none in town today). */
export function carQuote(price, { paint = 0, options = [], delivery = 0, taxRate = 0 } = {}) {
  const extras = options.reduce((s, o) => s + (o?.price ?? 0), 0);
  const subtotal = Math.max(0, Math.round(price + paint + extras));
  const tax = Math.round(subtotal * taxRate);
  return { subtotal, tax, delivery, total: subtotal + tax + delivery };
}

/** Car classes for the dealer site, in browsing order. */
export const CAR_CLASSES = Object.freeze([
  ['sports', 'Sports'], ['coupe', 'Coupes'], ['sedan', 'Sedans'], ['suv', 'SUVs & off-road'], ['truck', 'Trucks & work'],
]);

export function classOf(kind, model) {
  if (model === 'vesper') return 'sports';
  if (model === 'crawler') return 'suv';
  if (kind === 'roadster' || kind === 'rally') return 'sports';
  if (kind === 'coupe') return 'coupe';
  if (kind === 'suv') return 'suv';
  if (kind === 'pickup' || kind === 'truck') return 'truck';
  return 'sedan';
}

/** Readable specs from a VEHICLES entry (m/s, kg, m). */
export function specSheet(spec, topMph = null) {
  if (!spec) return [];
  const mph = Number.isFinite(topMph) ? Math.round(topMph) : Math.round(spec.topSpeed * 2.23694 * 1.4);
  const zero60 = spec.accel > 0 ? Math.max(2.6, 26.8 / spec.accel * 1.18) : null;
  return [
    ['Top speed', mph + ' mph'],
    ['0–60 mph', zero60 ? zero60.toFixed(1) + ' s' : '—'],
    ['Weight', Math.round(spec.mass * 2.20462).toLocaleString('en-US') + ' lb'],
    ['Seats', String(spec.seats ?? 2)],
    ['Length', (spec.length * 3.28084).toFixed(1) + ' ft'],
    ['Drive', spec.tracked ? 'Tracked' : spec.offroad > 1.25 ? 'All-wheel' : 'Rear-wheel'],
  ];
}
