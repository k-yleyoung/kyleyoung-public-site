// Online save: the game's progress is copied to the site's save server (/golf/api/save) under a private key
// that only this browser knows. Phone › Settings › Private key shows the key, loads a save from another browser
// by its key, or starts a new account. Saves are found by private key only, never by internet address.
// main.js starts the upload loop once the game is running. Without the `golf-save` meta tag it stays off.
import { validLook, validStyle } from './appearance.js';
import { readHomes } from './home-store.js';
import { readProperty } from './property.js';
import { CODE_KEY, GENERATION, JOURNAL, PREPARING, RECEIPT, TRANSACTION, GARAGE_PENDING, assignFirstCode, browserProgress as browserStorage,
  canSwitch, detachMismatchedCode, drainProgress, generation, keyFingerprint, progressLocks, progressStatus, receiptFor,
  preparePaymentRecovery, recoverTransaction, settledProgressStatus } from './progress-session.js';

const meta = globalThis.document?.querySelector?.('meta[name="golf-save"]')?.content;
export const SAVE_API = (meta || '').replace(/\/$/, '');
export { CODE_KEY, GENERATION, JOURNAL, PREPARING, RECEIPT, TRANSACTION };
const WALLET = 'cta.wallet.v1', HOMES = 'cta.homes.v1', BANK = 'cta.bank.v1';

/** The player's progress (money, homes, cars, looks, phone, stocks, Brett's guns, unlocks and records). */
export const CLOUD_KEYS = Object.freeze([
  WALLET, HOMES, 'cta.vehicles.v1', 'cta.appearance.v1', 'cta.wardrobe.v1', 'cta.first-tee-favor.v1',
  'cta.phone.v1', 'cta.portfolio.v1', 'cta.arsenal.v1', 'cta.shop-hangers.v1', 'cta.pawn-paint.v1', 'cta.localFavorites.v1',
  'cta.park-lane-circuit.v1', 'cta.polk-street-loop.v1', 'cta.lakeview-grand-prix.v1',
  'cta.square-after-dark.v1', 'cta.harvester-loop.v1', 'cta.thirty-six-loop.v1', 'cta.north-county-gravel.v1', 'cta.river-bottom-run.v1', 'cta.driftBest',
]);
/** Progress kept one key per item: postcards found, sparring wins per level, boat-trip records. */
export const CLOUD_PREFIXES = Object.freeze(['cta.postcard.v1.', 'cta.sparring.wins.v1.', 'cta.boat.']);
/** Reject an oversized upload instead of dropping any of the server's 64 supported entries. */
export const CLOUD_MAX_KEYS = 64;
/** Keys of systems that were removed (Brett's bank, radio library and realty name, the address lookup). */
export const RETIRED_KEYS = Object.freeze(['cta.bank.v1', 'cta.stations.v1', 'cta.name', 'cta.save.fresh']);
const CODE = /^[a-z0-9_-]{8,64}$/;

export const isCloudKey = (key) => typeof key === 'string' && (CLOUD_KEYS.includes(key)
  || CLOUD_PREFIXES.some((prefix) => key.startsWith(prefix) && key.length > prefix.length && !key.endsWith('.replay')));

/** Every key in a Storage (or a test double with getItem/key/length, or a plain object of strings). */
export function storageKeys(storage) {
  if (!storage) return [];
  if (typeof storage.key === 'function' && Number.isInteger(storage.length)) {
    const out = [];
    for (let i = 0; i < storage.length; i++) { const k = storage.key(i); if (k != null) out.push(k); }
    return out;
  }
  return Object.keys(storage);
}

const progressKey = key => isCloudKey(key) || RETIRED_KEYS.includes(key);

// Comparisons cover even values beyond the upload limit and pending legacy migrations.
function localProgress(storage) {
  const out = {};
  for (const k of storageKeys(storage).filter(progressKey).sort()) {
    const v = storage.getItem(k);
    if (typeof v !== 'string') throw new Error('Incomplete local save');
    out[k] = v;
  }
  return out;
}

/** Uncapped portable progress. A transaction in progress is never a usable snapshot. */
export function snapshot(storage) {
  try {
    if (!storage || pending(storage) || progressStatus(storage) !== 'ready') return {};
    const before = source(storage);
    if (!unchanged(storage, before) || pending(storage) || progressStatus(storage) !== 'ready') return {};
    const out = {};
    for (const [key, text] of Object.entries(before.progress)) {
      if (!isCloudKey(key)) continue;
      const value = portableText(key, text, false);
      if (value === null) return {};
      out[key] = value;
    }
    return out;
  } catch { return {}; }
}

const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const forbidden = new Set([CODE_KEY, JOURNAL, PREPARING, GENERATION, RECEIPT, TRANSACTION, ...GARAGE_PENDING, 'cta.armory.v1', 'cta.armory.scope.v1',
  'cta.mute', 'cta.night', 'cta.paint', 'cta.comfort.v1',
  'cta.phone.photos.v1', 'cta.starter-look.v1', 'cta.chop.v1', 'cta.footsteps']);

// Older records omit optional fields. If a field is present, require its reader to
// retain it instead of silently replacing it with a default during the next boot.
const optional = (data, key, valid) => !Object.hasOwn(data, key) || valid(data[key]);
const bool = v => typeof v === 'boolean';
const integer = (v, max) => Number.isInteger(v) && v >= 0 && v <= max;
const matches = (input, kept) => record(input) && record(kept)
  && Object.keys(kept).every(k => !(k in input) || input[k] === kept[k]);

function validHomes(data) {
  if (!record(data) || !Array.isArray(data.owned) || data.owned.length > 32) return false;
  const kept = readHomes(data);
  if (data.owned.length !== kept.owned.length || !optional(data, 'spawn', id => id === kept.spawn)
    || !optional(data, 'slept', Number.isFinite) || !optional(data, 'migrated', bool)) return false;
  for (const key of ['stash', 'door', 'decor', 'biz']) {
    if (!(key in data)) continue;
    if (!record(data[key])) return false;
    for (const [id, value] of Object.entries(data[key])) {
      if (key !== 'biz' && !kept.owned.includes(id)) return false;
      if (key === 'stash') {
        // An empty safe is valid, but every recorded weapon and round count must survive.
        if (!record(value) || !Object.keys(value).every(gun => Object.hasOwn(kept.stash[id] ?? {}, gun))) return false;
      } else if (!Object.hasOwn(kept[key], id)) return false;
      else if (key === 'door' ? value !== kept.door[id] : !matches(value, kept[key][id])) return false;
    }
  }
  return true;
}

// Match owned-vehicles.js readRecord without loading the driving simulation at startup.
// A discontinued kind still owns its licence. It need not be in today's dealer catalogue.
const licence = id => typeof id === 'string' && /^dealer:[a-z0-9-]{6,48}$/.test(id);
const kind = name => typeof name === 'string' && /^[a-z-]{2,24}$/.test(name);
const position = (v, size) => v === null || (Array.isArray(v) && v.length === size && v.every(Number.isFinite));
function validVehicles(data) {
  if (!record(data) || !Array.isArray(data.cars) || data.cars.length > 40 || !optional(data, 'migrated', bool)) return false;
  const ids = new Set();
  for (const car of data.cars) {
    if (!record(car) || !licence(car.id) || ids.has(car.id) || !kind(car.kind)) return false;
    ids.add(car.id);
    if (!optional(car, 'model', kind) || !optional(car, 'colour', v => integer(v, 0xffffff))
      || !optional(car, 'plate', v => typeof v === 'string' && /^[A-Z0-9 ·-]{3,10}$/.test(v))
      || !optional(car, 'condition', v => integer(v, 100)) || !optional(car, 'price', v => integer(v, 999999))
      || !optional(car, 'status', v => ['garage', 'street', 'driving', 'shop', 'delivering', 'destroyed', 'impounded'].includes(v))
      || !optional(car, 'parts', v => record(v) && ['tune', 'brakes', 'tires'].every(k => optional(v, k, bool)))
      || !optional(car, 'damage', v => v === null || (record(v) && ['front', 'rear', 'left', 'right'].every(k =>
        optional(v, k, n => Number.isFinite(n) && n >= 0 && n <= 1))))
      || !optional(car, 'home', v => v === null || (typeof v === 'string' && /^home:\d{1,12}$/.test(v)))
      || !optional(car, 'bay', v => v === null || integer(v, 31)) || !optional(car, 'slot', v => v === null || integer(v, 3))
      || !optional(car, 'pos', v => position(v, 2)) || !optional(car, 'drop', v => position(v, 3))
      || !optional(car, 'via', v => [null, 'curb', 'mechanic', 'garage'].includes(v))
      || !optional(car, 'heading', Number.isFinite) || !optional(car, 'purchased', Number.isFinite)
      || !['eta', 'y'].every(k => optional(car, k, v => v === null || Number.isFinite(v)))) return false;
  }
  return data.personal == null || ids.has(data.personal);
}

// Unlike the dealer collection, the four older shop bays only retain ROAD_CARS
// (town-progress.js). A null bay is an intentional vacancy.
const bayKinds = new Set(['car', 'suv', 'pickup', 'truck', 'coupe', 'rally', 'roadster',
  'cruiser', 'dirtbike', 'sportbike', 'standard', 'mountainbike', 'bicycle']);

function validTown(town) {
  if (!record(town)) return false;
  if ('property' in town) {
    const p = town.property;
    if (!record(p) || !optional(p, 'land', bool)) return false;
    const kept = readProperty(p);
    if (!optional(p, 'homes', ids => Array.isArray(ids) && ids.length === kept.homes.length)
      || (p.plan != null && (!kept.plan || p.plan.length !== kept.plan.length))) return false;
  }
  if (!('bays' in town)) return true;
  if (!Array.isArray(town.bays) || town.bays.length > 4) return false;
  const ids = new Set();
  for (const car of town.bays) {
    if (car === null) continue;
    if (!record(car) || !bayKinds.has(car.kind) || typeof car.id !== 'string' || ids.has(car.id)) return false;
    if (!licence(car.id) && !/^(park|traffic):\d{1,9}$/.test(car.id)) return false;
    if (!optional(car, 'colour', v => integer(v, 0xffffff)) || !optional(car, 'condition', v => integer(v, 100))
      || !['tune', 'brakes', 'tires'].every(key => optional(car, key, bool))) return false;
    ids.add(car.id);
  }
  return true;
}

function validPhone(data) {
  const list = (key, size, valid) => optional(data, key, a => Array.isArray(a) && a.length <= size
    && a.every(entry => record(entry) && valid(entry)));
  return record(data) && data.v === 1 && optional(data, 'prefs', record)
    && list('messages', 60, m => typeof m.text === 'string' && optional(m, 'from', name => typeof name === 'string'))
    && list('ledger', 40, entry => Number.isFinite(entry.delta))
    // Missed calls can accumulate past the twelve entries shown after a reload.
    && optional(data, 'recents', calls => Array.isArray(calls) && calls.every(call => record(call) && typeof call.name === 'string'));
}

function validPortfolio(data) {
  if (!record(data)) return false;
  const symbols = Object.keys(data);
  return symbols.length <= 40 && new Set(symbols.map(s => s.toUpperCase())).size === symbols.length
    && symbols.every(s => /^[A-Za-z0-9.^=-]{1,15}$/.test(s) && record(data[s])
      && Number.isFinite(data[s].shares) && data[s].shares > 0
      && optional(data[s], 'cost', n => Number.isFinite(n) && n >= 0));
}

// Mirror the reader catalogues here so checking a save doesn't load the shop,
// weapon models or street simulation. Local guns and pawn finishes use different IDs.
const arsenalMagazines = new Map([
  ['glock', 15], ['deagle', 7], ['magnum', 6], ['mp5', 30], ['p90', 50], ['spas', 8],
  ['ak', 30], ['goldak', 40], ['ar', 30], ['barrett', 10], ['minigun', 500],
]);
const pawnWeapons = new Set(['pistol', 'shotgun', 'rifle', 'revolver', 'rimfire', 'doublebarrel', 'hunting', 'sniper']);
const favoriteStops = new Set(['coffee', 'drivein', 'welcomeCenter', 'gallery', 'dealer', 'careers',
  'resale', 'ymca', 'library', 'lanes', 'cinema', 'pizza']);

function validInventoryIds(ids, catalogue) {
  return Array.isArray(ids) && ids.length <= catalogue.size && ids.every(id => catalogue.has(id))
    && new Set(ids).size === ids.length;
}

function validArsenal(data) {
  if (!record(data) || !Object.keys(data).every(k => ['owned', 'gun', 'rounds', 'stash'].includes(k))) return false;
  const { owned = [], stash = 0 } = data;
  if (!validInventoryIds(owned, arsenalMagazines) || !integer(stash, Number.MAX_SAFE_INTEGER)) return false;
  // Only a fresh inventory gets the starter magazine. Check legacy defaults
  // against the player's own list without filling in fields in the saved text.
  const guns = owned.length ? owned : ['glock'];
  const { gun = guns[0], rounds = owned.length ? {} : { glock: 15 } } = data;
  return guns.includes(gun) && record(rounds) && Object.entries(rounds).every(([id, count]) =>
    guns.includes(id) && integer(count, arsenalMagazines.get(id)));
}

function validPawnPaint(data) {
  // Collection fills in missing selections with edition zero.
  return record(data) && Object.entries(data).every(([id, edition]) => pawnWeapons.has(id) && integer(edition, 5));
}

function validHangers(slots) {
  // As in retail.js tryGarments, only the outfit, colours and pack travel.
  return Array.isArray(slots) && slots.length <= 3 && slots.every(clothes => {
    if (clothes === null) return true;
    if (!Array.isArray(clothes) || clothes.length !== 4) return false;
    const [outfit, top, bottom, pack] = clothes;
    return validLook([0, top, bottom, 0]) && validStyle({ face: 0, outfit, pack });
  });
}

function validWallet(value) {
  return record(value) && Number.isFinite(value.cash) && value.cash >= 0
    && (value.town == null || validTown(value.town))
    && (value.readyAt == null || (Number.isSafeInteger(value.readyAt) && value.readyAt >= 0));
}

// Checkout and safe transfers pair these IDs with a particular tab's session.
// Strip only from parsed copies. Comparisons and undo need the exact local bytes.
function portableText(key, text, validateProgress = true) {
  if (key !== WALLET && key !== HOMES) return (!validateProgress || validValue(key, text)) ? text : null;
  // Snapshots keep legacy text such as "007" verbatim. Only objects can hold IDs.
  if (!validateProgress && !/^\s*\{/.test(text)) return text;
  const value = JSON.parse(text);
  const field = key === WALLET ? 'receipts' : 'safeMoves';
  const hasIds = record(value) && Object.hasOwn(value, field);
  if (hasIds) {
    const ids = value[field];
    // Only the counter limits outstanding payments. Home moves have no such cap.
    if (!Array.isArray(ids) || (key === WALLET && ids.length > 64)
      || !ids.every(id => typeof id === 'string' && /^[a-f0-9]{32}$/.test(id))) return null;
    delete value[field];
  }
  if (validateProgress && !(key === WALLET ? validWallet(value) : validHomes(value))) return null;
  return hasIds ? JSON.stringify(value) : text;
}

function validValue(key, text) {
  if (key.startsWith('cta.postcard.v1.')) {
    const card = JSON.parse(text);
    return Number.isInteger(card?.score) && card.score > 0 && card.score <= 100
      && typeof card.photo === 'string' && card.photo.startsWith('data:image/jpeg;base64,');
  }
  if (key.startsWith('cta.sparring.wins.v1.') || key.startsWith('cta.boat.') || key === 'cta.driftBest'
    || CLOUD_KEYS.indexOf(key) >= CLOUD_KEYS.indexOf('cta.park-lane-circuit.v1')) {
    return text.trim() !== '' && Number.isFinite(Number(text)) && Number(text) >= 0;
  }
  const value = JSON.parse(text);
  if (key === 'cta.appearance.v1') return validLook(value);
  if (key === 'cta.wardrobe.v1') return validStyle(value);
  if (key === 'cta.phone.v1') return validPhone(value);
  if (key === 'cta.vehicles.v1') return validVehicles(value);
  if (key === 'cta.portfolio.v1') return validPortfolio(value);
  if (key === 'cta.arsenal.v1') return validArsenal(value);
  if (key === 'cta.pawn-paint.v1') return validPawnPaint(value);
  if (key === 'cta.shop-hangers.v1') return validHangers(value);
  if (key === 'cta.localFavorites.v1') return validInventoryIds(value, favoriteStops);
  if (key === 'cta.first-tee-favor.v1') return record(value) && optional(value, 'unlocked', bool)
    && (value.bestSeconds == null || (Number.isFinite(value.bestSeconds) && value.bestSeconds > 0));
  return false;
}

// Validate the entire envelope before touching storage. Unknown historical fields can accompany
// usable progress, but cannot authorize clearing it. Only an explicitly empty map means empty.
function saveValues(data, local = false) {
  if (!record(data) || ![Object.prototype, null].includes(Object.getPrototypeOf(data))) return null;
  const entries = Object.entries(data);
  if (!local && entries.length > CLOUD_MAX_KEYS) return null;
  const values = new Map();
  try {
    for (let [key, text] of entries) {
      if (typeof text !== 'string' || forbidden.has(key) || key.endsWith('.replay')) return null;
      if (!isCloudKey(key)) continue;
      // A local dollar-only value can be upgraded on export. Never import a bare number:
      // LocalWallet.refresh reads an object and would silently reset the balance.
      if (local && key === WALLET && /^\d+$/.test(text)) text = JSON.stringify({ cash: Number(text) });
      text = portableText(key, text);
      if (text === null) return null;
      values.set(key, text);
    }
    // Fold the old bank into the wallet as one transaction, as closeLegacyBank does.
    // Never install both the credited wallet and a payable bank record.
    if (Object.hasOwn(data, BANK)) {
      const bank = JSON.parse(data[BANK]);
      if (!record(bank) || !['savings', 'owed'].every(k => !(k in bank) || Number.isFinite(bank[k]))) return null;
      const net = Math.floor(Math.max(0, bank.savings ?? 0)) - Math.ceil(Math.max(0, bank.owed ?? 0));
      if (net > 0) {
        const wallet = values.has(WALLET) ? JSON.parse(values.get(WALLET)) : { cash: 100 };
        wallet.cash = Math.min(999_999, Math.floor(wallet.cash) + net);
        values.set(WALLET, JSON.stringify(wallet));
      }
    }
  } catch { return null; }
  if (values.size > CLOUD_MAX_KEYS || (!local && entries.length && !values.size)) return null;
  return values;
}

function writeValue(storage, key, value) {
  if (value === null) storage.removeItem(key);
  else storage.setItem(key, value);
}

const pending = storage => storage.getItem(PREPARING) != null || storage.getItem(JOURNAL) != null
  || storage.getItem(TRANSACTION) != null;
// Reserve room for the first generation and receipt alongside the journal.
const legacyPreparing = 'draining-v2'.padEnd(80);
const preparing = legacyPreparing.padEnd(208);

function source(storage) {
  return { code: storage.getItem(CODE_KEY), generation: storage.getItem(GENERATION),
    receipt: storage.getItem(RECEIPT), progress: localProgress(storage) };
}

function unchanged(storage, before) {
  return storage.getItem(CODE_KEY) === before.code && storage.getItem(GENERATION) === before.generation
    && storage.getItem(RECEIPT) === before.receipt
    && JSON.stringify(localProgress(storage)) === JSON.stringify(before.progress);
}

function marker(previous, repair) {
  const { revision, account } = generation(previous);
  if (!Number.isSafeInteger(revision + 1)) throw new Error('Invalid save generation');
  return JSON.stringify({ revision: revision + 1, account: repair ? account : revision + 1 });
}

// Order for cooperating pages: save (including network), then wallet, then
// exclusive gameplay. Never wait for the network while holding the wallet.
function withWallet(storage, work) {
  const locks = progressLocks(storage);
  return locks ? locks.request(WALLET, { signal: AbortSignal.timeout(5000) }, work) : work();
}

/** A typed key as the server spells it, or null: spaces dropped, lower case. */
export function normaliseCode(text) {
  const code = String(text ?? '').replace(/\s+/g, '').toLowerCase();
  return CODE.test(code) ? code : null;
}

async function send(code, body, fetcher = globalThis.fetch) {
  const url = `${SAVE_API}/save${code ? '?code=' + encodeURIComponent(code) : ''}`;
  const init = body ? { method: 'PUT', body, keepalive: body.length < 60_000 } : {};
  const res = await fetcher(url, { ...init, signal: AbortSignal.timeout?.(10_000) });
  if (!res.ok) throw new Error('save server ' + res.status);
  return res.json();
}

// One client per document. Tests inject the acknowledgement boundary, never
// a replacement Storage implementation or transport into the browser globals.
export function createCloud({ online = !!SAVE_API, fetcher, request = (code, body) => send(code, body, fetcher) } = {}) {
  let last = null;
  let busy = null;
  let stopped = false;
  let warned = false;
  let started = false;
  let accountAction = 0;
  let uploadCount = 0;

  function exclusive(storage, work) {
    const locks = progressLocks(storage) ?? globalThis.navigator?.locks;
    return locks?.request ? locks.request('cta.save.v1', { signal: AbortSignal.timeout(5000) }, work) : work();
  }

  // A single Storage write publishes the complete before-image. Removing it is the commit
  // point. Until then every cooperating tab must treat the live values as untrusted.
  function install(storage, values, code, journal, next, identity) {
    if (storage.getItem(JOURNAL) !== journal) throw new Error('Save interrupted');
    const receipt = identity == null ? null : receiptFor(next, identity);
    if (storage.getItem(GENERATION) !== next) storage.setItem(GENERATION, next);
    if (storage.getItem(GENERATION) !== next) throw new Error('Save interrupted');
    if (receipt !== null && storage.getItem(RECEIPT) !== receipt) {
      if (storage.getItem(JOURNAL) !== journal) throw new Error('Save interrupted');
      storage.setItem(RECEIPT, receipt);
      if (storage.getItem(RECEIPT) !== receipt) throw new Error('Save interrupted');
    }
    const current = localProgress(storage);
    const changes = new Map(Object.keys(current).map(key => [key, null]));
    for (const [key, value] of values) changes.set(key, value);
    // Shrink before growing so the original state still fits alongside its undo record.
    const size = (key, value) => value == null ? 0 : key.length + value.length;
    const delta = ([key, value]) => size(key, value) - size(key, current[key]);
    const writes = [...changes].sort((a, b) => delta(a) - delta(b));
    writes.push([CODE_KEY, code]);
    for (const [key, value] of writes) {
      if (storage.getItem(key) === value) continue;
      if (storage.getItem(JOURNAL) !== journal) throw new Error('Save interrupted');
      writeValue(storage, key, value);
    }
    const result = localProgress(storage);
    if (Object.keys(result).length !== values.size || [...values].some(([key, value]) => result[key] !== value)
      || storage.getItem(CODE_KEY) !== code || storage.getItem(GENERATION) !== next
      || storage.getItem(RECEIPT) !== receipt || storage.getItem(TRANSACTION) != null
      || storage.getItem(JOURNAL) !== journal) throw new Error('Incomplete save');
    try { storage.removeItem(JOURNAL); } catch { /* a provider can throw after the removal */ }
    let pending;
    try { pending = storage.getItem(JOURNAL); }
    catch {
      // The record may already be gone. This page still holds the pre-switch game in memory.
      stopped = true;
      throw new Error('Restart required');
    }
    if (pending !== null) throw new Error('Save still pending');
  }

  function rollbackPlan(storage, journal, identity, dispute = null) {
    try {
      if (storage.getItem(JOURNAL) !== journal || storage.getItem(TRANSACTION) != null) return false;
      const prior = JSON.parse(journal);
      // An explicitly confirmed erase can undo a damaged key byte for byte,
      // but no import or reset can ever install such a key.
      const erase = prior?.version === 2 && prior.erase === true && prior.target === null
        && typeof prior.code === 'string' && !CODE.test(prior.code);
      if (![1, 2].includes(prior?.version) || !record(prior.progress)
        || (!erase && ![prior.code, prior.target].every(k => k === null || (typeof k === 'string' && CODE.test(k))))
        || (!dispute && ![prior.code, prior.target].includes(storage.getItem(CODE_KEY)))
        || !Object.entries(prior.progress).every(([k, v]) => progressKey(k) && typeof v === 'string')) return false;
      const current = storage.getItem(GENERATION);
      const previous = prior.version === 1 ? null : prior.generation;
      if (previous !== null && typeof previous !== 'string') return false;
      const undo = marker(previous, true);
      // A legacy journal predates generation-aware switches. Only the original
      // unversioned store or an interruption of its own repair is admissible.
      if (prior.version === 1 && current !== null && current !== undo) return false;
      if (!optional(prior, 'account', value => value === generation(previous).account)
        || ![previous, marker(previous, false), undo].includes(current)) return false;
      if (prior.receipt != null && (!identity || prior.receipt !== receiptFor(previous, identity))) return false;
      if (!identity && storage.getItem(RECEIPT) != null) return false;
      if (dispute) {
        const { before, targetIdentity } = dispute;
        if (prior.version !== 2 || erase || !prior.receipt
          || [prior.code, prior.target].includes(before.code)) return false;
        // install publishes generation, then receipt, then progress. Undo
        // can itself have stopped between these writes. Accept only receipts
        // explained by this exact journal at the observed generation.
        const next = marker(previous, false);
        if (before.receipt === prior.receipt) {
          const entries = Object.entries(prior.progress);
          if (entries.length !== Object.keys(before.progress).length
            || entries.some(([k, v]) => before.progress[k] !== v)) return false;
        } else if (current === previous || storage.getItem(PREPARING) !== null
          || (before.receipt !== receiptFor(next, targetIdentity)
            && !(current === undo && before.receipt === receiptFor(undo, identity)))) return false;
      }
      return () => {
        if (storage.getItem(PREPARING) != null) cancelPreparation(storage);
        install(storage, new Map(Object.entries(prior.progress)), prior.code, journal, undo, identity);
        last = null;
        return true;
      };
    } catch { return false; }
  }

  function repairProgress(storage, journal, identity) {
    const restore = rollbackPlan(storage, journal, identity);
    return !!restore && restore();
  }

  function cancelPreparation(storage) {
    if (![preparing, legacyPreparing].includes(storage.getItem(PREPARING))) throw new Error('Unknown save transaction');
    storage.removeItem(PREPARING);
    if (storage.getItem(PREPARING) != null) throw new Error('Save still pending');
  }

  function commit(storage, values, target, before, current, identity, undoIdentity) {
    let journal;
    try {
      if (storage.getItem(PREPARING) !== preparing || storage.getItem(JOURNAL) != null || storage.getItem(TRANSACTION) != null
        || !current() || !unchanged(storage, before)) return 'conflict';
      // Only now is the source a valid before-image. This also covers a final
      // local write that raced the acknowledged reset PUT or a same-key GET.
      const next = marker(before.generation, false);
      journal = JSON.stringify({ version: 2, ...before, target, erase: target === null && before.code !== null && !CODE.test(before.code) });
      storage.setItem(JOURNAL, journal);
      if (storage.getItem(JOURNAL) !== journal) return 'storage';
      cancelPreparation(storage);
      install(storage, values, target, journal, next, identity);
    } catch {
      try {
        const active = storage.getItem(JOURNAL);
        if (active != null && (active !== journal || !repairProgress(storage, active, undoIdentity))) return 'recovery';
      } catch { return 'recovery'; }
      return 'storage';
    }
  }

  async function replaceProgress(storage, values, target, before, current) {
    if (!values) return 'malformed';
    if (target !== null && before.code !== null && !CODE.test(before.code)) return 'identity';
    // Prepare both outcomes under the save lock only. No await inside commit
    // or undo. Standalone adapters have no admission protocol or device metadata.
    let identity, undoIdentity;
    if (progressLocks(storage)) {
      undoIdentity = before.code === null ? 'guest' : await keyFingerprint(before.code);
      identity = target === before.code ? undoIdentity : target === null ? 'guest' : await keyFingerprint(target);
    }
    return withWallet(storage, async () => {
      if (!current() || stopped || !canSwitch(storage) || progressStatus(storage) !== 'ready'
        || pending(storage) || !unchanged(storage, before)) return 'conflict';
      let failure;
      try {
        storage.setItem(PREPARING, preparing);
        if (storage.getItem(PREPARING) !== preparing) return 'storage';
        failure = await drainProgress(storage, () => commit(storage, values, target, before, current, identity, undoIdentity));
      } catch { failure = 'storage'; }
      // Timeout, conflict or quota failure before publication: never replay
      // anything. If even cleanup fails, a future admission can cancel it.
      try {
        if (storage.getItem(PREPARING) === preparing) cancelPreparation(storage);
        if (pending(storage)) return 'recovery';
      } catch { return 'recovery'; }
      last = null;
      return failure;
    });
  }

  function storageStatus(storage) {
    try {
      if (!storage) return 'storage';
      const status = progressStatus(storage);
      if (pending(storage)) return 'recovery';
      if (status !== 'ready') return status;
      if (stopped) return 'restart';
      if (!canSwitch(storage)) return 'unsupported';
      const code = storage.getItem(CODE_KEY);
      if (code !== null && !CODE.test(code)) return 'identity';
      if (storageKeys(storage).filter(isCloudKey).length > CLOUD_MAX_KEYS) return 'full';
      return 'ready';
    } catch { return 'storage'; }
  }

  // Account screens report the same structural failures that block a PUT. The I/O guards
  // don't need to parse every value on each side of an await, and a player with damaged
  // local progress can still explicitly load a valid copy using their key.
  function saveStatus(storage = browserStorage()) {
    const status = storageStatus(storage);
    if (status !== 'ready') return status;
    try { return saveValues(localProgress(storage), true) ? 'ready' : 'malformed'; }
    catch { return 'storage'; }
  }

  /** Undo an interrupted payment or switch without contacting the server. */
  async function repairSave(storage = browserStorage(), reload = () => globalThis.location?.reload()) {
    try {
      if (!storage) return false;
      const journal = storage.getItem(JOURNAL);
      const transaction = storage.getItem(TRANSACTION);
      const preparing = storage.getItem(PREPARING);
      if (journal == null && transaction == null && preparing == null) return false;
      let identity;
      if (journal != null && progressLocks(storage)) {
        const prior = JSON.parse(journal);
        if (![prior.code, prior.target].includes(storage.getItem(CODE_KEY))) return false;
        // Old journals reserved only enough space for the generation. A new
        // journal with an explicitly null receipt still protects its undo.
        if (Object.hasOwn(prior, 'receipt')) identity = prior.code === null ? 'guest' : await keyFingerprint(prior.code);
      }
      const restore = () => {
        if (journal !== storage.getItem(JOURNAL) || transaction !== storage.getItem(TRANSACTION)
          || preparing !== storage.getItem(PREPARING)) return false;
        if (transaction !== null) return journal === null && recoverTransaction(storage, transaction);
        if (journal === null) {
          cancelPreparation(storage);
          return true;
        }
        return drainProgress(storage, () => storage.getItem(PREPARING) === preparing
          && repairProgress(storage, journal, identity));
      };
      const restored = canSwitch(storage) ? await exclusive(storage, () => withWallet(storage, restore))
        : transaction != null && journal == null && preparing == null && await recoverTransaction(storage, transaction);
      if (!restored) return false;
      last = null;
      stopped = true;
    } catch { return false; }
    reload();
    return true;
  }

  // No key or journal bytes leave this closure. Merely offering recovery
  // never changes storage. Only the loading screen's explicit action runs it.
  async function prepareAccountRecovery(storage = browserStorage()) {
    try {
      if (!progressLocks(storage) || progressStatus(storage) !== 'recovery') return null;
      const transaction = storage.getItem(TRANSACTION), journal = storage.getItem(JOURNAL);
      if ((transaction === null) === (journal === null)) return null;
      let restore;
      if (transaction !== null) {
        restore = await preparePaymentRecovery(storage, transaction);
      } else {
        const prior = JSON.parse(journal);
        const prep = storage.getItem(PREPARING);
        if (prior.version !== 2 || !prior.receipt
          || ![prior.code, prior.target].every(k => k === null || (typeof k === 'string' && CODE.test(k)))
          || (prep !== null && prep !== preparing)) return null;
        const before = source(storage);
        if (!before.code || !CODE.test(before.code) || [prior.code, prior.target].includes(before.code)
          || (prep !== null && before.generation !== prior.generation)) return null;
        const identity = prior.code === null ? 'guest' : await keyFingerprint(prior.code);
        const targetIdentity = prior.target === null ? 'guest' : await keyFingerprint(prior.target);
        const current = () => unchanged(storage, before) && storage.getItem(PREPARING) === prep
          && storage.getItem(JOURNAL) === journal && storage.getItem(TRANSACTION) === null;
        if (!current()) return null;
        const undo = rollbackPlan(storage, journal, identity, { before, targetIdentity });
        if (undo) restore = () => current() && undo();
      }
      if (!restore) return null;
      return { kind: transaction === null ? 'switch' : 'payment', async recover(reload = () => globalThis.location?.reload()) {
        try {
          if (!await exclusive(storage, () => withWallet(storage, () => drainProgress(storage, restore)))) return false;
          stopped = true;
          last = null;
        } catch { return false; }
        reload();
        return true;
      } };
    } catch { return null; }
  }

  // Never auto-repair a disputed identity. Once other tabs are closed, the
  // player can keep this local game as a guest without a GET, PUT or import.
  async function keepLocalGame(storage = browserStorage(), reload = () => globalThis.location?.reload()) {
    try {
      if (!canSwitch(storage) || progressStatus(storage) !== 'mismatch') return false;
      const kept = await exclusive(storage, () => withWallet(storage, () =>
        drainProgress(storage, () => detachMismatchedCode(storage))));
      if (!kept) return false;
      stopped = true;
      last = null;
    } catch { return false; }
    reload();
    return true;
  }

  async function localReplace(storage, values, forget, shown) {
    if (!values) return 'malformed';
    try {
      const status = storageStatus(storage);
      if (status !== 'ready' && status !== 'full' && !(forget && status === 'identity')) return status;
      const before = source(storage);
      if (shown !== undefined && shown !== before.code) return 'conflict';
      const action = ++accountAction;
      return await exclusive(storage, () => replaceProgress(storage, values, forget ? null : before.code,
        before, () => accountAction === action));
    } catch { return 'storage'; }
  }

  // Both helpers must be awaited. Undefined means committed, a status string
  // means failure. Only explicit clear with forget may discard a damaged key.
  const applySave = (storage, data) => localReplace(storage, saveValues(data), false);
  const clearProgress = (storage, { forget = false } = {}) => localReplace(storage, new Map(), forget);

  function unavailable() {
    // A fetch error can include the private query string.
    if (!warned) { warned = true; console.warn('Online save unavailable; progress stays on this browser.'); }
    return null;
  }

  // Return the exact save acknowledged by the server. A queued call may follow our own first
  // key assignment, but must not follow a switch to a different account in another tab.
  async function upload(storage, force, resetAction = null) {
    if (!online || storageStatus(storage) !== 'ready') return null;
    try {
      let code = storage.getItem(CODE_KEY);
      const revision = storage.getItem(GENERATION);
      if (code !== null && !CODE.test(code)) return null;
      while (busy) {
        const prior = await busy;
        if (!code && prior?.storage === storage) code = prior.code;
        if (storageStatus(storage) !== 'ready' || storage.getItem(CODE_KEY) !== code || storage.getItem(GENERATION) !== revision) return null;
      }
      const stale = () => storageStatus(storage) !== 'ready' || storage.getItem(CODE_KEY) !== code
        || storage.getItem(GENERATION) !== revision || (resetAction !== null && resetAction !== accountAction);
      busy = exclusive(storage, async () => {
        if (stale()) return null;
        // Do not export a purchase or legacy bank migration halfway through.
        const before = progressLocks(storage) ? await withWallet(storage, () => source(storage)) : source(storage);
        if (stale()) return null;
        const values = saveValues(before.progress, true);
        if (!values || (!force && !values.size)) return null;
        const body = JSON.stringify(Object.fromEntries(values));
        if (!force && last?.storage === storage && last.code === code && last.revision === revision && last.body === body) return last;
        // A lost response doesn't prove the previous copy is still on the server.
        last = null;
        uploadCount++;
        const res = await request(code, body);
        if (stale() || !record(res) || 'error' in res || res.ok === false || res.success === false) return null;
        if (code) {
          if (Object.keys(res).length && res.code !== code) return null;
        } else {
          const issued = res.code;
          if (typeof issued !== 'string' || !CODE.test(issued)) return null;
          const identity = progressLocks(storage) ? await keyFingerprint(issued) : null;
          if (!await withWallet(storage, () => !stale() && assignFirstCode(storage, issued, identity))) return null;
          code = issued;
          if (stale()) return null;
        }
        warned = false;
        const saved = last = { storage, code, body, revision };
        if (resetAction !== null) {
          if (await replaceProgress(storage, new Map(), null, before, () => resetAction === accountAction)) return null;
          stopped = true;
        }
        return saved;
      }).catch(unavailable).finally(() => { busy = null; });
      return busy;
    } catch { return unavailable(); }
  }

  /**
   * Upload this browser's progress when it changed. True when the upload was acknowledged.
   * `force` uploads even an empty save (to make a key for a brand-new player). Never throws.
   */
  async function push(storage = browserStorage(), { force = false } = {}) {
    const saved = await upload(storage, force);
    try { return !!saved && storageStatus(storage) === 'ready' && storage.getItem(GENERATION) === saved.revision
      && saveCode(storage) === saved.code; } catch { return false; }
  }

  function saveCode(storage = browserStorage()) {
    try {
      if (!storage || progressStatus(storage) !== 'ready' || pending(storage)) return null;
      const code = storage.getItem(CODE_KEY);
      return progressStatus(storage) === 'ready' && CODE.test(code ?? '') ? code : null;
    } catch { return null; }
  }

  /** This browser's private key, uploading first so the key opens the current progress. Null if unreachable. */
  async function makeKey(storage = browserStorage()) {
    const saved = await upload(storage, true);
    return saved && !stopped && saveCode(storage) === saved.code ? saved.code : null;
  }

  /**
   * A fresh account on this browser: the current one is uploaded and stays online under its key, then the same
   * keys the cloud syncs are cleared and the game reloads. On failure or conflict, keep the local progress.
   */
  async function newAccount(storage = browserStorage(), reload = () => globalThis.location?.reload(), shown = saveCode(storage)) {
    if (saveStatus(storage) !== 'ready') return false;
    if (online) {
      // A key created here would disappear before the player could record it.
      if (!shown || !CODE.test(shown) || shown !== saveCode(storage)) return false;
      if (!await upload(storage, true, ++accountAction)) return false;
    } else {
      if (await localReplace(storage, new Map(), true, shown)) return false;
      stopped = true;
    }
    reload();
    return true;
  }

  /** Load the save that belongs to a private key, replacing this browser's progress. {ok, status}. */
  async function loadCode(text, storage = browserStorage(), reload = () => globalThis.location?.reload(), shown = saveCode(storage)) {
    const code = normaliseCode(text);
    if (!code) return { ok: false, status: 'invalid' };
    if (!online) return { ok: false, status: 'offline' };
    const status = storageStatus(storage);
    if (status !== 'ready') return { ok: false, status };
    const conflict = { ok: false, status: 'conflict' };
    const action = ++accountAction;
    try {
      const before = source(storage);
      if (shown !== before.code) return conflict;
      const changed = () => action !== accountAction || storageStatus(storage) !== 'ready' || !unchanged(storage, before);
      // Reading our own key must not race a PUT. Wait for existing writes and discard a GET
      // overtaken by a later write, even if that write has already finished.
      while (code === before.code && busy) {
        if (!(await busy) || changed()) return conflict;
      }
      const error = await exclusive(storage, async () => {
        if (changed()) return 'conflict';
        const writes = uploadCount;
        let saved;
        try { saved = await request(code); }
        catch { return 'unreachable'; }
        if (changed() || (code === before.code && writes !== uploadCount)) return 'conflict';
        if (saved?.data == null) return 'missing';
        if (!record(saved) || 'error' in saved || saved.ok === false || saved.success === false
          || (saved.code != null && saved.code !== code)) return 'malformed';
        const failure = await replaceProgress(storage, saveValues(saved.data), code, before,
          () => action === accountAction && (code !== before.code || writes === uploadCount));
        if (failure) return failure;
        stopped = true;
      });
      if (error) return { ok: false, status: error };
    } catch { return { ok: false, status: 'storage' }; }
    reload();
    return { ok: true, status: 'loaded' };
  }

  /** Start uploading changes every ten seconds and when the tab is hidden. Safe to call more than once. */
  function startCloud() {
    if (started || !online) return false;
    const storage = browserStorage();
    if (!canSwitch(storage)) return false;
    const status = storageStatus(storage);
    if (status === 'mismatch' || status === 'restart') return false;
    started = true;
    globalThis.addEventListener?.('storage', event => {
      if (event.storageArea && event.storageArea !== browserStorage()) return;
      if (event.key == null || [PREPARING, JOURNAL, GENERATION, RECEIPT, CODE_KEY].includes(event.key)) {
        const status = progressStatus(browserStorage());
        if (status !== 'ready' && status !== 'recovery') stopped = true;
        last = null;
      } else if (isCloudKey(event.key)) last = null;
    });
    function startUploads() {
      push();
      setInterval(() => { push(); }, 10_000);
      globalThis.document?.addEventListener?.('visibilitychange', () => { if (document.visibilityState === 'hidden') push(); });
    }
    // Direct callers may observe an ordinary payment before it commits.
    if (status === 'recovery') {
      settledProgressStatus(storage).then(async status => {
        if (status === 'mismatch' || status === 'restart' || status === 'storage') return;
        // Standalone adapters have no bound page to report a switch marker.
        if (status === 'recovery' || storage.getItem(JOURNAL) != null || storage.getItem(PREPARING) != null) {
          if (await repairSave(storage) || storageStatus(storage) !== 'ready') return;
        }
        if (!stopped) startUploads();
      }).catch(() => {}); // The phone offers manual recovery/restart.
    } else startUploads();
    return true;
  }

  return { saveStatus, saveCode, makeKey, loadCode, newAccount, push, repairSave, prepareAccountRecovery, keepLocalGame, applySave, clearProgress, startCloud };
}

export const { saveStatus, saveCode, makeKey, loadCode, newAccount, push, repairSave, prepareAccountRecovery, keepLocalGame,
  applySave, clearProgress, startCloud } = createCloud();
