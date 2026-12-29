// The player's own cars: catalogue, records and the browser-local store. Pure: no DOM, no three.js;
// storage, clock and random tokens are passed in. The running game (home-life.js) spawns, parks,
// delivers and recovers the cars; the phone reads them through roam.homes (see the homes NOTES.md).
//
// Ids use the dealer licence form ('dealer:<token>', 'dealer:vesper-<token>', 'dealer:crawler-<token>'),
// so vehicle.js picks the right trim and Prenger's four service bays accept the same car.
import { VEHICLES, VESPER, PIONEER } from './vehicle.js';
import { PERFORMANCE_PARTS } from './vehicle-parts.js';
import { realCarName } from './car-models.js';
import { browserProgress, commitProgress, progressLocks, progressStatus } from './progress-session.js';
import { WALLET_KEY } from './roam-economy.js';
import { readTown } from './town-progress.js';

export const VEHICLES_KEY = 'cta.vehicles.v1';
export const VEHICLES_VERSION = 1;
/** Cars at or under this price can be dropped at the curb by a flatbed. */
export const CURB_DELIVERY_MAX = 300;
export const MAX_OWNED = 40;
export const STATUSES = Object.freeze(['garage', 'street', 'driving', 'shop', 'delivering', 'destroyed', 'impounded']);
/** Tune is Prenger's engine tune ($65); the rest are the workshop's performance parts. */
export const PART_PRICES = Object.freeze({ tune: 65, ...Object.fromEntries(Object.entries(PERFORMANCE_PARTS).map(([id, p]) => [id, p.price])) });
export const PART_NAMES = Object.freeze({ tune: 'Engine tune', ...Object.fromEntries(Object.entries(PERFORMANCE_PARTS).map(([id, p]) => [id, p.name])) });
export const IMPOUND_FEE = 45;
const BAY_LENGTH = 6.2;

// Known showroom prices (game dollars; 1 game $ ~ US$100). New body types fall back to a
// performance formula fitted to these, so a kind added to vehicle.js appears with a sensible price.
const PRICES = { car: 140, suv: 190, pickup: 175, truck: 260, roadster: 240, coupe: 285, rally: 215,
  cruiser: 120, dirtbike: 55, sportbike: 85, standard: 30, mountainbike: 8, bicycle: 3 };
const CLASSES = {
  car: 'Sedan', suv: 'SUV', pickup: 'Pickup', truck: 'Box truck', roadster: 'Roadster', coupe: 'Sports coupe',
  rally: 'Rally hatch', vesper: 'Grand tourer', crawler: 'Expedition crawler',
  cruiser: 'Cruiser', dirtbike: 'Dirt bike', sportbike: 'Sport bike', standard: 'Classic motorcycle', mountainbike: 'Mountain bike', bicycle: 'Bicycle',
};
const NAMES = {
  car: realCarName('compact', 'Honda Civic LX'), suv: realCarName('midsuv', 'Ford Explorer XLT'),
  pickup: realCarName('crewcab', 'Ford F-150 Lariat'), truck: realCarName('box', 'Isuzu NPR-HD'),
};
const NOT_FOR_SALE = new Set(['heli', 'cart', 'police']);
const TRIMS = [
  { model: 'vesper', trim: VESPER, price: 425 },
  { model: 'crawler', trim: PIONEER, price: 345 },
];
export const COLOURS = Object.freeze([
  ['Lake blue', 0x367998], ['Persimmon', 0xcc583e], ['Pine green', 0x3a7260], ['Sunflower', 0xe0b143],
  ['Pearl', 0xe7e4d6], ['Midnight', 0x303848], ['Graphite', 0x4a4d52], ['Silver', 0xb9bdc0],
  ['Cherry red', 0x9c1f24], ['Gloss black', 0x18191b],
].map(([name, value]) => Object.freeze({ name, value })));

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const round5 = (v) => Math.round(v / 5) * 5;
const finite = (v) => typeof v === 'number' && Number.isFinite(v);
const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;

function formulaPrice(spec) {
  return round5(clamp(30 * (spec.accel ?? 4) + 2.2 * (spec.topSpeed ?? 40) + (spec.mass ?? 1400) / 25 - 90, 110, 520));
}

/** Every road car you can buy, read from vehicle.js each call so new body types appear automatically. */
export function vehicleCatalogue(vehicles = VEHICLES) {
  const out = [];
  const entry = (model, kind, spec, name, price, factory) => {
    const colours = [{ name: 'Factory', value: factory }, ...COLOURS.filter((c) => c.value !== factory)];
    out.push({
      model, kind, name, price, class: CLASSES[model] ?? CLASSES[kind] ?? 'Car',
      seats: spec.seats ?? 4, topSpeedMph: Math.round((spec.topSpeed ?? 40) * 2.23694 * (spec.bike ? 1.32 : 1.4)),
      length: spec.length, width: spec.width,
      colours,
      parts: Object.keys(PART_PRICES).filter((id) => id !== 'tune' || !spec.pedals).map((id) => ({ id, name: PART_NAMES[id], price: PART_PRICES[id] })),
      curbDelivery: price <= CURB_DELIVERY_MAX,
      fitsGarage: (spec.length ?? 5) <= BAY_LENGTH,
    });
  };
  for (const [kind, spec] of Object.entries(vehicles)) {
    if (NOT_FOR_SALE.has(kind) || spec.cart) continue;
    const price = PRICES[kind] ?? formulaPrice(spec);
    entry(kind, kind, spec, spec.name ?? NAMES[kind] ?? kind[0].toUpperCase() + kind.slice(1), price, defaultColour(kind));
  }
  for (const { model, trim, price } of TRIMS) {
    if (!vehicles[trim.kind]) continue;
    entry(model, trim.kind, { ...vehicles[trim.kind], ...trim.handling }, trim.name, price, trim.colour);
  }
  return out.sort((a, b) => a.price - b.price || a.name.localeCompare(b.name));
}

function defaultColour(kind) {
  return { car: 0x6f7c86, suv: 0x597887, pickup: 0xa24133, truck: 0xe9e6dc, roadster: 0x439991, coupe: 0xbc5133, rally: 0x456e9b,
    cruiser: 0x7a1220, dirtbike: 0xc8201c, sportbike: 0x2350a8, standard: 0x2f6b4a, mountainbike: 0x2b2f33, bicycle: 0xa8242a }[kind]
    ?? 0x8a8f94;
}

export function catalogueModel(model, vehicles = VEHICLES) {
  return vehicleCatalogue(vehicles).find((m) => m.model === model) ?? null;
}

/** The model name a stored car was bought as, from its kind and licence. */
export function modelOf(kind, id) {
  if (typeof id === 'string') {
    if (kind === PIONEER.kind && id.startsWith('dealer:crawler-')) return 'crawler';
    if (kind === VESPER.kind && id.startsWith('dealer:vesper-')) return 'vesper';
  }
  return kind;
}

export function licence(model, token) {
  const clean = String(token).toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 36) || 'car000';
  return model === 'vesper' || model === 'crawler' ? `dealer:${model}-${clean}` : `dealer:${clean}`;
}

/** Missouri-style plate from the licence: three letters, a digit, and three characters. Deterministic. */
export function plateFor(id) {
  let h = 2166136261;
  for (const c of String(id)) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  const L = 'ABCDEFGHJKLMNPRSTUVWXYZ', D = '0123456789';
  const pick = (s) => { const c = s[h % s.length]; h = Math.imul(h ^ (h >>> 13), 0x5bd1e995) >>> 0; return c; };
  return pick(L) + pick(L) + pick(D) + ' ' + pick(L) + pick(D) + pick(L);
}

export function validLicence(id) {
  return typeof id === 'string' && /^dealer:[a-z0-9-]{6,48}$/.test(id);
}

const DAMAGE_SIDES = ['front', 'rear', 'left', 'right'];
function readDamage(d) {
  if (!d || typeof d !== 'object') return null;
  const out = {};
  let any = false;
  for (const side of DAMAGE_SIDES) {
    const v = d[side];
    out[side] = finite(v) ? clamp(v, 0, 1) : 0;
    if (out[side] > 0) any = true;
  }
  return any ? out : null;
}

/** A validated record, or null. Unknown kinds (a body type removed from vehicle.js) are kept but not spawned. */
export function readRecord(r) {
  if (!r || typeof r !== 'object' || !validLicence(r.id) || typeof r.kind !== 'string' || !/^[a-z-]{2,24}$/.test(r.kind)) return null;
  const status = STATUSES.includes(r.status) ? r.status : 'garage';
  const pos = Array.isArray(r.pos) && r.pos.length === 2 && r.pos.every(finite) ? [r.pos[0], r.pos[1]] : null;
  return {
    id: r.id,
    kind: r.kind,
    model: typeof r.model === 'string' && /^[a-z-]{2,24}$/.test(r.model) ? r.model : modelOf(r.kind, r.id),
    colour: int(r.colour, 0, 0xffffff) ? r.colour : 0x8a8f94,
    plate: typeof r.plate === 'string' && /^[A-Z0-9 ·-]{3,10}$/.test(r.plate) ? r.plate : plateFor(r.id),
    parts: { tune: r.parts?.tune === true, brakes: r.parts?.brakes === true, tires: r.parts?.tires === true },
    condition: int(r.condition, 0, 100) ? r.condition : 100,
    damage: readDamage(r.damage),
    status,
    home: typeof r.home === 'string' && /^home:\d{1,12}$/.test(r.home) ? r.home : null,
    bay: int(r.bay, 0, 31) ? r.bay : null,
    slot: int(r.slot, 0, 3) ? r.slot : null,
    pos,
    heading: finite(r.heading) ? r.heading : 0,
    y: finite(r.y) ? r.y : null,
    price: int(r.price, 0, 999999) ? r.price : 0,
    purchased: finite(r.purchased) ? r.purchased : 0,
    eta: finite(r.eta) ? r.eta : null,
    drop: Array.isArray(r.drop) && r.drop.length === 3 && r.drop.every(finite) ? r.drop.slice() : null,
    via: r.via === 'curb' || r.via === 'mechanic' || r.via === 'garage' ? r.via : null,
  };
}

export function emptyVehicles() {
  return { version: VEHICLES_VERSION, cars: [], personal: null, migrated: false };
}

export function readVehicles(raw) {
  const out = emptyVehicles();
  if (!raw || typeof raw !== 'object') return out;
  const seen = new Set();
  for (const r of Array.isArray(raw.cars) ? raw.cars : []) {
    const car = readRecord(r);
    if (!car || seen.has(car.id) || out.cars.length >= MAX_OWNED) continue;
    seen.add(car.id);
    out.cars.push(car);
  }
  out.personal = seen.has(raw.personal) ? raw.personal : out.cars[0]?.id ?? null;
  out.migrated = raw.migrated === true;
  return out;
}

/** Fee to get a car back: insurance deductible when destroyed, impound release when towed. */
export function recoveryFee(car) {
  if (car?.status === 'impounded') return IMPOUND_FEE;
  if (car?.status === 'destroyed') return round5(25 + 0.12 * (car.price || 200));
  return 0;
}

/** Price, colour and parts for an order, or a reason it cannot be made. */
export function quote(model, { colour, parts = [] } = {}, vehicles = VEHICLES) {
  const m = catalogueModel(model, vehicles);
  if (!m) return { ok: false, status: 'missing', message: 'That model is not sold here.' };
  const chosen = int(colour, 0, 0xffffff) && m.colours.some((c) => c.value === colour) ? colour : m.colours[0].value;
  const fitted = { tune: false, brakes: false, tires: false };
  let total = m.price;
  for (const id of Array.isArray(parts) ? parts : []) {
    if (!Object.hasOwn(PART_PRICES, id) || fitted[id]) continue;
    fitted[id] = true;
    total += PART_PRICES[id];
  }
  return { ok: true, model: m, colour: chosen, parts: fitted, total };
}

export function newRecord(m, { colour, parts, token, now = 0 }) {
  const id = licence(m.model, token);
  return readRecord({
    id, kind: m.kind, model: m.model, colour, parts, condition: 100, status: 'garage', price: m.price,
    purchased: now, plate: plateFor(id),
  });
}

/**
 * Cars checked in at Prenger's (town bays) become owned cars located at the shop. Paint, parts and
 * repairs done there flow back into the record. `outside` holds ids currently driven or parked in the
 * world (a checked-out bay car keeps its bay record while it is out).
 */
export function importBays(state, bays, outside = new Set()) {
  let changed = false;
  (bays ?? []).forEach((bay, slot) => {
    if (!bay || !validLicence(bay.id)) return;
    let car = state.cars.find((c) => c.id === bay.id);
    if (!car) {
      if (state.cars.length >= MAX_OWNED) return;
      car = readRecord({ id: bay.id, kind: bay.kind, colour: bay.colour, status: 'shop', price: 0, purchased: 0 });
      if (!car) return;
      state.cars.push(car);
      changed = true;
    }
    const parts = { tune: bay.tune === true, brakes: bay.brakes === true, tires: bay.tires === true };
    const condition = int(bay.condition, 0, 100) ? bay.condition : car.condition;
    const out = outside.has(car.id);
    if ((!out && (car.status !== 'shop' || car.slot !== slot)) || car.colour !== bay.colour
      || (!out && car.condition !== condition) || Object.keys(parts).some((k) => parts[k] !== car.parts[k])) {
      Object.assign(car, { colour: bay.colour, parts });
      if (!out) Object.assign(car, { status: 'shop', slot, home: null, bay: null, condition });
      if (car.condition === 100) car.damage = null;
      changed = true;
    }
  });
  // Releasing a bay at Prenger's gives the car up, so it leaves your list too.
  const kept = state.cars.filter((car) => car.status !== 'shop' || (bays ?? []).some((b) => b?.id === car.id));
  if (kept.length !== state.cars.length) {
    state.cars = kept;
    if (!kept.some((c) => c.id === state.personal)) state.personal = null;
    changed = true;
  }
  if (!state.personal && state.cars.length) state.personal = state.cars[0].id;
  return changed;
}

// readProgress also returns null for an interrupted read. A replacement needs
// proof of absence from getItem itself, with both session checks succeeding.
export function verifiedRaw(storage, key) {
  if (progressStatus(storage) !== 'ready') throw new Error('Save interrupted');
  const raw = storage.getItem(key);
  if ((raw !== null && typeof raw !== 'string') || progressStatus(storage) !== 'ready') throw new Error('Save interrupted');
  return raw;
}

const object = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
// Optional legacy fields may be absent. A present field may not be
// silently clamped, defaulted or discarded by the forgiving display reader.
function retained(input, kept) {
  return object(input) && Object.keys(kept).every(key => {
    if (!Object.hasOwn(input, key)) return true;
    const value = input[key];
    if (key === 'damage' && kept.damage === null && object(value)) {
      return DAMAGE_SIDES.every(side => !(side in value) || value[side] === 0);
    }
    return object(kept[key]) ? retained(value, kept[key]) : same(value, kept[key]);
  });
}

function decodeFleet(raw) {
  if (raw === null) return emptyVehicles();
  const input = JSON.parse(raw), state = readVehicles(input);
  if (!Array.isArray(input?.cars) || input.cars.length !== state.cars.length
    || ('version' in input && input.version !== VEHICLES_VERSION)
    || ('migrated' in input && input.migrated !== state.migrated)
    || (input.personal != null && input.personal !== state.personal)
    || !input.cars.every((car, i) => retained(car, state.cars[i]))) throw new Error('Invalid vehicle record');
  return state;
}

// Preserve untouched cars exactly as supplied, including optional and
// discontinued fields. A read-only dependency keeps even its original bytes.
function encodeFleet(expected, state) {
  const source = expected === null ? null : JSON.parse(expected);
  const original = readVehicles(source);
  if (same(original, state)) return expected;
  const cars = state.cars.map(car => {
    const index = original.cars.findIndex(c => c.id === car.id);
    if (index < 0) return car;
    const before = source.cars[index];
    return same(car, original.cars[index]) ? before : { ...before, ...car };
  });
  const text = JSON.stringify({ ...source, ...state, cars });
  decodeFleet(text);
  return text;
}

// The wallet reader tolerates broken records for display. Do not interpret a
// malformed wallet or a discarded bay as a workshop release.
export function garageWallet(storage) {
  const raw = verifiedRaw(storage, WALLET_KEY);
  const saved = raw === null || /^\d+$/.test(raw) ? { cash: 0 } : JSON.parse(raw);
  if (!object(saved) || !finite(saved.cash) || saved.cash < 0 || (saved.town != null && !object(saved.town)))
    throw new Error('Invalid wallet');
  const input = saved.town && 'bays' in saved.town ? saved.town.bays : [];
  const bays = readTown(saved.town).bays;
  const ids = new Set();
  if (!Array.isArray(input) || input.length > bays.length || !input.every((car, i) => {
    if (car === null) return true;
    if (!bays[i] || ids.has(car.id) || !retained(car, bays[i])) return false;
    ids.add(car.id);
    return true;
  })) throw new Error('Invalid workshop bays');
  return { raw, bays };
}

/** Persistent edits run synchronously inside the wallet lock. Only the lock
 * request can be asynchronous. Memory drafts never request another lock. */
export class OwnedVehicles {
  constructor(storage = browserProgress(), now = () => Date.now(), lock) {
    this.storage = storage;
    this.memoryOnly = !storage?.setItem;
    this.lock = lock;
    this.now = now;
    this.state = emptyVehicles();
    this.refresh();
  }
  refresh() {
    if (this.memoryOnly) return this.state;
    try {
      const raw = verifiedRaw(this.storage, VEHICLES_KEY);
      this.state = decodeFleet(raw);
      this.raw = raw;
      return this.state;
    } catch {
      this.raw = undefined;
      // A retired page may not expose another generation's collection.
      return progressStatus(this.storage) === 'restart' ? emptyVehicles() : false;
    }
  }
  stage() {
    const expected = this.memoryOnly ? null : verifiedRaw(this.storage, VEHICLES_KEY);
    const draft = new OwnedVehicles(null, this.now);
    draft.state = this.memoryOnly ? readVehicles(this.state) : decodeFleet(expected);
    return {
      draft, expected,
      encode: () => encodeFleet(expected, draft.state),
      publish: raw => { this.raw = raw; this.state = draft.state; },
    };
  }
  #write(work) {
    if (progressStatus(this.storage) !== 'ready') return false;
    try {
      if (this.memoryOnly) return work();
      const locks = progressLocks(this.storage);
      const run = () => {
        try { return work(); } catch { return false; }
      };
      const result = this.lock ? this.lock(run) : locks ? locks.request(WALLET_KEY, run) : run();
      return result?.then ? result.then(ok => progressStatus(this.storage) === 'ready' && ok, () => false) : result;
    } catch { return false; }
  }
  save(next = this.state) {
    if (this.memoryOnly) { this.state = next; return true; }
    const expected = this.raw;
    if (expected === undefined) return false;
    let snapshot;
    try { snapshot = decodeFleet(JSON.stringify(next)); } catch { return false; }
    return this.#write(() => {
      const staged = this.stage();
      if (staged.expected !== expected) return false;
      staged.draft.state = snapshot;
      const raw = staged.encode();
      if (!commitProgress(this.storage, [[VEHICLES_KEY, expected, raw]]) || progressStatus(this.storage) !== 'ready') return false;
      staged.publish(raw);
      return true;
    });
  }
  // A successful no-op is distinct from a refused edit for frame retries.
  edit(prepare, published) {
    return this.#write(() => {
      const staged = this.stage(), checks = [];
      if (prepare(staged.draft, checks) !== true) return false;
      const next = staged.encode();
      if (!this.memoryOnly) {
        const changes = [[VEHICLES_KEY, staged.expected, next], ...checks];
        if (next === staged.expected) {
          if (!changes.every(([key, raw]) => verifiedRaw(this.storage, key) === raw)) return false;
        } else if (!commitProgress(this.storage, changes) || progressStatus(this.storage) !== 'ready') return false;
      }
      staged.publish(next);
      // Update the world observation from this exact draft, before a
      // subsequent lock holder can publish a different fleet.
      published?.(staged.draft);
      return true;
    });
  }
  /** Apply `fn(state)` to a fresh copy and save it when it returns true. */
  change(fn) {
    return this.memoryOnly ? fn(this.state) : this.edit(draft => fn(draft.state));
  }
  list() { return this.state.cars; }
  get(id) { return this.state.cars.find((c) => c.id === id) ?? null; }
  get personal() { return this.get(this.state.personal); }
  update(id, patch, available = () => true) {
    const before = this.get(id);
    return this.change((s) => {
      const car = s.cars.find((c) => c.id === id);
      if (!car || !same(before, car) || !available(car)) return false;
      const next = readRecord({ ...car, ...patch });
      if (!next || next.id !== id) return false;
      Object.assign(car, next);
      return true;
    });
  }
  add(record) {
    return this.change((s) => {
      const car = readRecord(record);
      if (!car || s.cars.length >= MAX_OWNED || s.cars.some((c) => c.id === car.id)) return false;
      s.cars.push(car);
      s.personal ??= car.id;
      return true;
    });
  }
  remove(id) {
    return this.change((s) => {
      const n = s.cars.length;
      s.cars = s.cars.filter((c) => c.id !== id);
      if (s.personal === id) s.personal = s.cars[0]?.id ?? null;
      return s.cars.length !== n;
    });
  }
  setPersonal(id) {
    return this.change((s) => {
      if (!s.cars.some((c) => c.id === id) || s.personal === id) return false;
      s.personal = id;
      return true;
    });
  }
  /** One-time import of the old save (Prenger's bays) plus the ongoing shop sync. */
  syncBays(bays, outside, verified) {
    let changed = false, walletRaw;
    const result = this.edit((draft, checks) => {
      if (!this.memoryOnly && (this.lock || progressLocks(this.storage) !== undefined || this.storage.removeItem)) {
        const current = garageWallet(this.storage);
        if (current.raw !== null || this.lock || progressLocks(this.storage) !== undefined) {
          bays = current.bays;
          walletRaw = current.raw;
          checks.push([WALLET_KEY, current.raw, current.raw]);
        }
      }
      if (typeof outside === 'function') outside = outside(bays, walletRaw);
      changed = importBays(draft.state, bays, outside) || !draft.state.migrated;
      draft.state.migrated = true;
      return true;
    });
    const done = ok => {
      if (ok) verified?.(bays, outside, changed, walletRaw);
      return ok && changed;
    };
    return result?.then ? result.then(done) : done(result);
  }
}
