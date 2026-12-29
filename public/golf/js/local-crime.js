// Local-only: guns on the street, first-person banks, shops and the Grand River Outfitters gun store, holdups and loot.
import * as THREE from 'three';
import { GUNS, GUN, gunModel, hands } from './local-guns.js';
import { Fires } from './local-fire.js';
import { storefrontFor } from './storefronts.js';
import { arcadeTenant } from './retail.js';
import { selectWeapon } from './roam-combat.js';
import { canDamage } from './combat.js';
import { frontOf } from './houses.js';
import { browserProgress, commitProgress, progressLocks, progressStatus, readProgress, writeProgress } from './progress-session.js';

const KEY = 'cta.arsenal.v1';
const BANKS = ['Southern Bank', 'Investors Community Bank', 'Bank Midwest', 'BTC Bank', 'State Bank'];
const GUNSHOP = { name: 'Grand River Outfitters', at: [348, 1534] }; // 801 Elm Street
const WEED = { name: 'Locust Leaf Dispensary', at: [155, 1310] }; // 941 N Washington Street
const STRAINS = [['Gush Mints pre-roll', 12], ['Blue Dream eighth', 35], ['Wedding Cake eighth', 40], ['Sour Diesel eighth', 38], ['Gummies (10 pack)', 20]];
const SHOPPY = /dispensary|cannabis|codes|shop|store|market|super|mart|pharm|dollar|gas|fuel|restaurant|diner|grill|cafe|coffee|bakery|pizza|pawn|parts|salon|hardware|grocer|liquor|bank|dealer|florist|boutique|walmart|casey/i;
const money = n => '$' + Math.round(n).toLocaleString('en-US');
const pick = (a, b) => Math.round(a + Math.random() * (b - a));
const polyDist = (x, z, poly) => {
  let d = Infinity, inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, az] = poly[j], [bx, bz] = poly[i];
    if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) inside = !inside;
    const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    d = Math.min(d, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return inside ? 0 : d;
};
const nearestTo = (x, z, buildings) => {
  let best = null, least = Infinity;
  for (const b of buildings) {
    const d = b.poly ? polyDist(x, z, b.poly) : Infinity;
    if (d < least) { least = d; best = b; }
  }
  return best;
};
const std = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: .7, ...extra });
const block = (parent, w, h, d, material, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material); m.position.set(x, y, z); parent.add(m); return m; };
function sign(text, w, h, bg = '#14241d', fg = '#f4e7b0') {
  const c = document.createElement('canvas'); c.width = 1024; c.height = Math.round(1024 * h / w);
  const g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  let size = c.height * .6; do { g.font = `700 ${size}px system-ui`; size -= 4; } while (g.measureText(text).width > 980);
  g.fillText(text, 512, c.height / 2);
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map }));
}

/** A shop's name on two posts along the front edge of its roof, where it covers nothing painted on the wall. */
function nameBoard(name, b, ground) {
  const W = 6, H = .93, board = sign(name.toUpperCase(), W, H, '#254a38'), front = frontOf(b), out = [Math.sin(front), -Math.cos(front)];
  const reach = b.poly.map(([x, z]) => x * out[0] + z * out[1]), along = b.poly.map(([x, z]) => -x * out[1] + z * out[0]);
  const d = Math.max(...reach) - .5, s = (Math.min(...along) + Math.max(...along)) / 2;
  // The posts and the back are part of the same mesh, in the plain colour of the board's corner.
  const { attributes: { position, normal, uv }, index } = board.geometry;
  const at = [...position.array], n = [...normal.array], t = [...uv.array], idx = [...index.array];
  for (const [w, h, thick, x, y, z] of [[W, H, .1, 0, 0, -.06], [.12, 1.5, .12, -W * .36, -H / 2 - .6, -.06], [.12, 1.5, .12, W * .36, -H / 2 - .6, -.06]]) {
    const g = new THREE.BoxGeometry(w, h, thick).translate(x, y, z), first = at.length / 3;
    at.push(...g.attributes.position.array); n.push(...g.attributes.normal.array); idx.push(...[...g.index.array].map(i => i + first));
    for (let i = 0; i < g.attributes.position.count; i++) t.push(.004, .03);
    g.dispose();
  }
  board.geometry.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  board.geometry.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  board.geometry.setAttribute('uv', new THREE.Float32BufferAttribute(t, 2));
  board.geometry.setIndex(idx); board.geometry.computeBoundingSphere();
  board.position.set(out[0] * d - out[1] * s, 0, out[1] * d + out[0] * s);
  board.position.y = ground(board.position.x, board.position.z) + b.height + .45 + H / 2;
  board.rotation.y = Math.atan2(out[0], out[1]);
  board.name = `name board ${name}`;
  return board;
}

function person(shirt, pants = 0x26303c) {
  const g = new THREE.Group(), skin = std(0xc99476), top = std(shirt), leg = std(pants), arms = [];
  for (const s of [-1, 1]) {
    block(g, .17, .86, .19, leg, s * .11, .43, 0);
    const arm = new THREE.Group(); arm.position.set(s * .31, 1.43, 0); g.add(arm);
    block(arm, .12, .6, .13, top, 0, -.27, 0); block(arm, .09, .1, .1, skin, 0, -.62, 0); arms.push(arm);
  }
  block(g, .48, .62, .26, top, 0, 1.17, 0);
  const head = new THREE.Mesh(new THREE.SphereGeometry(.15, 20, 14), skin); head.position.y = 1.66; g.add(head);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(.158, 20, 10, 0, Math.PI * 2, 0, Math.PI * .45), std([0x2b1d12, 0x6b4a26, 0x111111, 0x8a8a8a][pick(0, 3)])); hair.position.y = 1.68; g.add(hair);
  for (const s of [-1, 1]) block(g, .03, .02, .01, std(0x1b1b1b), s * .055, 1.68, .145);
  g.userData.arms = arms;
  return g;
}

// The game opens its own interior in every building it can enter (roam.js canEnter, then
// interiors.js layoutFor). That room is the business's own when the building carries a venue
// (Walmart, grocery, general store, diner, salon, coffeehouse, shopping center), a service venue
// (CODES and the fast food), a photo venue (Kingdom Coffee, Boji Stone), a storefront (Waystop
// Fuel's register, Rogers Pawn & Gun), a nightclub, a golf club, a measured interior or an arcade
// tenant. Anywhere else it is a plain room for the building's kind (the banks are mapped as houses
// and offices), and only there may Brett's room stand in.
export const gameRoom = b => !!b && !!(b.venue || b.serviceVenue || b.photoVenue || b.nightclub || b.golfClub
  || b.fit?.interiorProfile || storefrontFor(b) || arcadeTenant(b));

// Brett's keys, clear of every game binding (roam-core.js intentFrom, roam.js, input.js and the
// controls in hud-roam.js): H greets, J asks for another tip and jabs, Tab is the scorecard and menu
// focus, E and F use, Q, R, 1-8 and the wheel pick and load the game's weapons.
export const KEYS = { draw: 'KeyU', fire: 'KeyI', smoke: 'Semicolon', stuff: 'Backquote', next: 'Period' };
const CAP = { KeyU: 'U', KeyI: 'I', Semicolon: ';', Backquote: '`', Period: '.' };

/**
 * What Brett's module does with a key, or null when the key is the game's. It takes a key only to act
 * on it; in his room (its own scene, with the player left standing at the door outside) the keyboard is his.
 * @param {string} code KeyboardEvent.code
 * @param {{repeat?, panel?, room?, foot?, mode?, armed?, guns?, reload?, game?}} s panel: one of his lists
 *   is open; foot: the player is on foot; guns: guns owned; reload: his gun can reload; game: the game
 *   has its own E target
 */
export function routeKey(code, s) {
  const once = !s.repeat;
  if (s.panel) {
    if (once && (code === 'Escape' || code === KEYS.stuff || (s.room && code === 'KeyE'))) return 'close';
    return s.room ? 'hold' : null;
  }
  if (once) {
    if (code === KEYS.stuff && s.mode !== 'golf') return 'stuff';
    if (code === KEYS.draw && (s.foot || s.mode === 'vehicle' || s.room)) return 'draw';
    if (code === KEYS.fire && s.foot && !s.room) return 'fire';
    if (code === KEYS.smoke) return 'smoke';
    if (code === KEYS.next && s.armed && s.guns > 1) return 'next';
    // In the city E is the game's whenever it has something to use (its door into one of his
    // places opens it through takeOver); his own E only fills in where the game's would do nothing.
    if (code === 'KeyE' && (s.room || (s.foot && !s.game))) return 'use';
  }
  if (code === 'KeyR' && s.armed && s.reload) return 'reload';
  if (!s.room) return null;
  if (once && s.armed && /^Digit\d$/.test(code)) return 'pick';
  return code === 'Escape' ? 'leave' : 'hold';
}

/** What Brett does with a mouse press on the city canvas: 'room' (his room owns the mouse), 'shoot', or null. */
export function routePointer(button, s) {
  if (s.room) return 'room';
  return s.armed && button === 0 && !s.panel && !s.wheel ? 'shoot' : null;
}

const DAMAGED_INVENTORY = 'Inventory data is damaged. Restore a valid save before making changes.';
const arsenalFields = new Set(['owned', 'gun', 'rounds', 'stash']);
const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const knownGun = id => typeof id === 'string' && Object.hasOwn(GUN, id);
const count = value => Number.isSafeInteger(value) && value >= 0;

// Older records can omit fields. Defaults apply only to missing data, never
// to a present value with the wrong type or an unknown catalogue entry.
function arsenal(saved) {
  if (!record(saved)) return null;
  let { owned = ['glock'] } = saved;
  if (!Array.isArray(owned) || owned.length > GUNS.length || !owned.every(knownGun)
    || new Set(owned).size !== owned.length) return null;
  if (!owned.length) owned = ['glock'];
  const starter = owned.includes('glock');
  const { gun = starter ? 'glock' : owned[0], rounds = starter ? { glock: GUN.glock.mag } : {}, stash = 0 } = saved;
  if (!owned.includes(gun) || !record(rounds) || !count(stash)) return null;
  for (const [id, n] of Object.entries(rounds)) {
    if (!owned.includes(id) || !count(n) || n > GUN[id].mag) return null;
  }
  return { owned, gun, rounds, stash };
}

function decodeArsenal(raw) {
  try {
    const saved = raw == null ? {} : JSON.parse(raw);
    // Only persisted records have a closed set of fields. The live shop also
    // carries rendering and input state used by storage-free guests.
    if (!record(saved) || Object.keys(saved).some(key => !arsenalFields.has(key))) return null;
    return arsenal(saved);
  } catch { return null; }
}

// Both expected values are read inside the locks. Only the session transaction
// may undo a durable write, including an uncertain read after the debit.
function settlePurchase(shop, wallet, storage, price, gun) {
  if (shop.roam.wallet !== wallet || wallet.storage !== storage || (shop.storage() ?? null) !== storage
    || wallet.refresh() === false) return 'unavailable';
  const prior = storage ? readProgress(storage, KEY) : null;
  if (progressStatus(storage) !== 'ready') return 'unavailable';
  const inventory = storage ? decodeArsenal(prior) : arsenal(shop);
  if (!inventory) {
    shop.inventoryInvalid = true;
    return 'invalid';
  }
  const { owned, rounds, stash, gun: current } = inventory;
  const have = gun && owned.includes(gun.id);
  const cost = have ? 0 : Math.round(price);
  if (!Number.isSafeInteger(cost) || cost < 0 || wallet.cash < cost) return 'unaffordable';
  const next = { owned, gun: current, rounds, stash };
  if (gun) {
    next.gun = gun.id;
    if (!have) {
      next.owned = [...owned, gun.id];
      next.rounds = { ...rounds, [gun.id]: gun.mag };
    }
  } else {
    if (stash === Number.MAX_SAFE_INTEGER) return 'full';
    next.stash = stash + 1;
  }
  if (!arsenal(next)) return 'unavailable';

  const staged = JSON.stringify(next);
  const cash = wallet.cash;
  wallet.cash -= cost;
  if (storage && (cost || prior !== staged)) {
    const changes = [[KEY, prior, staged]];
    let committed = false;
    try {
      committed = (cost ? wallet.commit(changes) : commitProgress(storage, changes)) === true;
    } finally {
      if (!committed) {
        wallet.cash = cash;
        if (wallet.refresh() !== false) shop.refreshInventory();
      }
    }
    if (!committed) return 'failed';
  }
  Object.assign(shop, next);
  shop.inventoryInvalid = false;
  shop.inventoryRaw = staged;
  return storage ? 'paid' : 'session';
}

export class Crime {
  constructor(roam, storage = browserProgress, locks) {
    this.roam = roam;
    this.storage = storage;
    this.locks = locks;
    this.inventoryInvalid = false;
    Object.assign(this, arsenal({}));
    this.refreshInventory();
    this.armed = false; this.room = null; this.look = { yaw: 0, pitch: 0 }; this.held = new Set();
    this.cool = 0; this.reloading = 0; this.kick = 0; this.trigger = false; this.drops = []; this.dead = new Set(); this.hp = new Map(); this.robbed = new Map(); this.tracers = [];
    this.mount();
  }

  mount() {
    this.fires = new Fires(this.roam);
    const ui = (css) => { const d = document.createElement('div'); d.style.cssText = 'position:fixed;z-index:1006;display:none;font:600 14px system-ui;color:#fff;text-shadow:0 1px 3px #000;' + css; document.body.append(d); return d; };
    this.cross = ui('left:50%;top:50%;width:6px;height:6px;margin:-3px;background:#fff;border-radius:50%;box-shadow:0 0 0 1px #000;pointer-events:none');
    this.ammo = ui('right:18px;bottom:64px;text-align:right;font-size:18px;pointer-events:none');
    this.prompt = ui('left:50%;top:60%;transform:translateX(-50%);background:#000a;padding:8px 14px;border-radius:8px;pointer-events:none;white-space:nowrap');
    this.say = ui('left:50%;top:22%;transform:translateX(-50%);background:#000c;padding:10px 18px;border-radius:14px;font-size:18px;pointer-events:none;white-space:nowrap');
    this.shop = ui('left:50%;top:50%;transform:translate(-50%,-50%);width:420px;max-height:80vh;overflow:auto;background:#10130ff5;border:2px solid #8a7b45;border-radius:14px;padding:16px;text-shadow:none');
    this.listen();
  }

  read(key) {
    try { return JSON.parse(readProgress(this.storage(), key)) ?? {}; }
    catch { return {}; }
  }
  refreshInventory({ forDisplay = false } = {}) {
    try {
      const storage = this.storage();
      if (!storage) return forDisplay && !this.inventoryInvalid && !!arsenal(this);
      const raw = readProgress(storage, KEY);
      if (progressStatus(storage) !== 'ready') return false;
      // Opening a panel must not undo a shot or reload still waiting for the wallet lock.
      if (forDisplay && !this.inventoryInvalid && raw === this.inventoryRaw && arsenal(this)) return true;
      const inventory = decodeArsenal(raw);
      this.inventoryInvalid = !inventory;
      // Keep the last usable state in memory. Never accept the damaged bytes
      // as the basis for a later whole-record save.
      if (!inventory) return false;
      Object.assign(this, inventory);
      this.inventoryRaw = raw;
      return true;
    } catch { return false; }
  }
  canOpenInventory() {
    if (this.refreshInventory({ forDisplay: true })) return true;
    this.roam.hud.toast(this.inventoryInvalid ? DAMAGED_INVENTORY : 'Inventory unavailable. Reload to continue.');
    return false;
  }
  save() {
    const storage = this.storage();
    if (!storage) return false; // Storage-free guests keep their equipment in memory.
    const { wallet, hud } = this.roam;
    const failed = () => {
      hud.toast('Inventory could not be saved. Reload to continue.');
      return false;
    };
    // Equipment, shots, reloads and consumption share the purchase lock.
    // Read the latest local state when admitted so queued shots coalesce.
    // Reject a stale whole-record edit instead of restoring old ammo or gear.
    const write = () => {
      if (this.storage() !== storage || this.roam.wallet !== wallet) return failed();
      if (this.inventoryInvalid) {
        hud.toast(DAMAGED_INVENTORY);
        return false;
      }
      const { owned, gun, rounds, stash } = this;
      const next = JSON.stringify({ owned, gun, rounds, stash });
      const raw = readProgress(storage, KEY);
      if (progressStatus(storage) !== 'ready') return failed();
      if (raw !== this.inventoryRaw) {
        if (!this.refreshInventory()) return failed();
        hud.toast('Inventory changed in another tab. Latest inventory loaded.');
        return false;
      }
      if (!decodeArsenal(next)) return failed();
      if (raw === next) return true;
      if (!writeProgress(storage, KEY, next)) return failed();
      // A silent refusal must leave the old baseline available for a retry.
      // Verify the exact bytes before releasing the wallet lock.
      let saved;
      try { saved = readProgress(storage, KEY); } catch { return failed(); }
      if (saved !== next || this.storage() !== storage || this.roam.wallet !== wallet
        || progressStatus(storage) !== 'ready') return failed();
      this.inventoryRaw = next;
      return true;
    };
    const result = wallet?.lock ? wallet.lock(write) : write();
    return result?.catch ? result.catch(failed) : result;
  }
  pay(n) { const w = this.roam.wallet; Promise.resolve(w.awardCash(n)).then(() => this.roam.hud.setCash(w.cash), () => {}); }
  async purchase(price, gun, show) {
    if (this.purchasePending) {
      this.roam.hud.toast('Purchase in progress.');
      return false;
    }
    const { wallet, hud } = this.roam;
    const panel = this.shop, content = panel?.firstChild, room = this.room;
    const current = () => !panel || (this.shop === panel && panel.style.display === 'block'
      && panel.firstChild === content && this.room === room);
    this.purchasePending = true;
    let result;
    try {
      const storage = this.storage() ?? null;
      // Same outer lock as cloud replacement, then the wallet lock exactly
      // once. spend() would acquire the wallet lock again and split the saves.
      const buy = () => wallet.lock(() => current() ? settlePurchase(this, wallet, storage, price, gun) : 'closed');
      const locks = storage && (this.locks === undefined ? progressLocks(storage) : this.locks);
      if (!locks?.request) result = await buy();
      else if (this.locks !== undefined) result = await locks.request('cta.save.v1', buy);
      else result = await locks.request('cta.save.v1', { signal: AbortSignal.timeout(5000) }, buy);
      if (progressStatus(storage) !== 'ready') result = 'interrupted';
    } catch { result = 'failed'; }
    finally { this.purchasePending = false; }
    if (result === 'closed') return false;
    hud.setCash(wallet.cash);
    if (result !== 'paid' && result !== 'session') {
      if (result === 'unaffordable') hud.toast('Not enough cash.');
      else if (result === 'invalid') hud.toast(DAMAGED_INVENTORY);
      else if (result === 'full') hud.toast('You cannot carry any more.');
      else if (result === 'interrupted') hud.toast('Purchase interrupted. Reload and check your inventory.');
      else if (result === 'unavailable') hud.toast('Purchase unavailable. Reload to continue.');
      else hud.toast('Could not verify purchase. Check your balance and inventory before retrying.');
      return false;
    }
    try {
      if (current()) show();
      else hud.toast('Purchase complete.');
      if (result === 'session') hud.toast('Purchase kept for this session only.');
    } catch {
      hud.toast('Purchase complete. Reopen the shop to see your inventory.');
    }
    return true;
  }
  talk(text, s = 2.5) { this.say.textContent = text; this.say.style.display = 'block'; this.sayFor = s; }

  listen() {
    const typing = () => /INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName);
    const eat = e => { e.preventDefault(); e.stopImmediatePropagation(); };
    addEventListener('keydown', e => {
      if (typing()) return;
      const c = e.code, onFoot = this.roam.player?.mode === 'foot';
      // Flying or parachuting: the keys belong to the aircraft (river-air.js, J bails out) or the canopy (parachute.js).
      const air = this.roam.flight;
      if (air?.active || air?.chute?.active) return;
      const g = GUN[this.gun], act = routeKey(c, { repeat: e.repeat, panel: this.shop.style.display === 'block', room: !!this.room,
        foot: onFoot, mode: this.roam.player?.mode, armed: this.armed, guns: this.owned.length, game: !!this.roam.target,
        reload: !!g && !this.reloading && (this.rounds[g.id] ?? 0) < g.mag });
      if (!act || (act === 'use' && !this.use() && !this.room)) return; // the game's key
      if (act === 'close') this.shop.style.display = 'none';
      else if (act === 'stuff') this.inventory();
      else if (act === 'draw') this.draw(!this.armed);
      else if (act === 'fire') this.fires.light();
      else if (act === 'smoke') this.smoke();
      else if (act === 'next') this.equip(this.owned[(this.owned.indexOf(this.gun) + 1) % this.owned.length]);
      else if (act === 'reload') this.reload();
      else if (act === 'pick') { const id = this.owned[(+c.slice(5) + 9) % 10]; if (id) this.equip(id); }
      else if (act === 'leave') this.leave();
      else if (act === 'hold') this.held.add(c);
      eat(e);
    }, true);
    addEventListener('keyup', e => this.held.delete(e.code), true);
    for (const type of ['pointerdown', 'mousedown']) addEventListener(type, e => {
      if (e.target.tagName !== 'CANVAS') return;
      const act = routePointer(e.button, { room: !!this.room, armed: this.armed, panel: this.shop.style.display === 'block', wheel: !!this.roam.arms?.wheel?.open });
      if (!act) return;
      e.stopImmediatePropagation();
      if (type === 'mousedown') { if (!document.pointerLockElement) e.target.requestPointerLock?.(); if (e.button === 0 && this.armed) { this.trigger = true; this.shoot(); } }
    }, true);
    addEventListener('mouseup', () => { this.trigger = false; });
    addEventListener('mousemove', e => {
      if (!(this.armed || this.room) || this.roam.arms?.wheel?.open || !(document.pointerLockElement || e.buttons)) return;
      this.look.yaw += e.movementX * .0022;
      this.look.pitch = Math.max(-1.2, Math.min(1.2, this.look.pitch - e.movementY * .0022));
    }, true);
    addEventListener('wheel', e => {
      // Outside his room the wheel zooms or switches the game's weapons.
      if (!this.room || !this.armed || this.shop.style.display === 'block' || !this.owned.length) return;
      e.stopImmediatePropagation();
      const i = this.owned.indexOf(this.gun);
      this.equip(this.owned[(i + Math.sign(e.deltaY) + this.owned.length) % this.owned.length]);
    }, { capture: true, passive: true });
    addEventListener('blur', () => { this.held.clear(); this.trigger = false; });
  }

  draw(on, alreadySaved = false) {
    if (on && !this.owned.length) return this.roam.hud.toast('You have no gun. Grand River Outfitters sells them.');
    this.armed = on; this.trigger = false; this.armedIn = this.roam.player.mode;
    const cam = this.roam.camera;
    if (on) {
      this.look = { yaw: this.room ? this.look.yaw : this.roam.cam.yaw, pitch: 0 };
      this.near ??= cam.near; this.equip(this.gun ?? this.owned[0], alreadySaved);
      this.holsterGame();
    } else {
      this.model?.removeFromParent(); this.model = null; this.ammo.style.display = 'none';
      this.roam.cam.hideAvatar = false; this.roam.cam.fresh = true;
      // Release only his own pointer lock: the game pauses when its lock is taken away.
      if (!this.room && !this.roam.wantLock && !this.gameDrawn()) document.exitPointerLock?.();
    }
    if (this.near != null) { cam.near = on ? .03 : this.near; cam.updateProjectionMatrix(); }
    this.cross.style.display = on || this.room ? 'block' : 'none';
  }

  // One gun at a time. Drawing Brett's puts the game's weapon (or fire kit item) away; any game
  // draw (the Q wheel, 1-8, the wheel, a pickup, a drive-by aim) puts his away in render().
  gameDrawn() { return (!!this.roam.loadout && this.roam.loadout.weapon !== 'fist') || !!this.roam.blaze?.kit?.item; }
  holsterGame() {
    const l = this.roam.loadout, kit = this.roam.blaze?.kit;
    if (kit?.item) kit.select(null);
    if (!l || l.weapon === 'fist') return;
    if (this.roam.arms) this.roam.arms.prev = l.weapon; // a quick tap of Q brings it back
    selectWeapon(l, 'fist');
  }

  equip(id, alreadySaved = false) {
    this.gun = id; this.reloading = 0;
    if (!alreadySaved) this.save();
    this.model?.removeFromParent();
    this.model = gunModel(id);
    this.model.add(hands(!['glock', 'deagle', 'magnum'].includes(id)));
    this.flash = new THREE.Mesh(new THREE.SphereGeometry(.035, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffd36a }));
    this.flash.scale.set(1, 1, 2.2); this.flash.position.set(0, .055, GUN[id].mag > 40 && id === 'minigun' ? -.65 : gunModel(id).userData.muzzle); this.flash.visible = false; this.model.add(this.flash);
    this.ammo.style.display = 'block';
  }

  reload() { const g = GUN[this.gun]; if (!this.reloading && (this.rounds[g.id] ?? 0) < g.mag) { this.reloading = g.reload; this.beep(180, .12, .15); } }

  /** A blip, or a burst of noise, through the game's mixer so that the Sound switch applies. */
  beep(freq, len, vol, noise) {
    const sound = this.roam.game?.sound;
    if (noise) sound?.noise?.(len, { type: 'lowpass', freq, gain: vol });
    else sound?.tone?.(freq, len, { gain: vol });
  }

  shoot() {
    if (!this.armed || this.cool > 0 || this.reloading || this.shop.style.display === 'block') return;
    const g = GUN[this.gun];
    if (!this.rounds[g.id]) return this.reload();
    this.rounds[g.id]--; this.cool = 1 / g.rate; this.kick = Math.min(.25, this.kick + g.kick);
    this.beep(g.damage > 60 ? 900 : 2200, g.damage > 60 ? .35 : .18, .5, true);
    const cam = this.room ? this.camera : this.roam.camera, from = cam.position.clone();
    const aim = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion);
    let hurt = false;
    for (let k = 0; k < g.pellets; k++) {
      const dir = aim.clone().add(new THREE.Vector3((Math.random() - .5) * 2 * g.spread, (Math.random() - .5) * 2 * g.spread, (Math.random() - .5) * 2 * g.spread)).normalize();
      let best = this.room ? 60 : Math.min(400, this.roam.solidAlong(from.toArray(), dir.toArray(), 300) || 400), target = null;
      // Never a child, indoors or out (rooms and pedestrians mark them `child`).
      const list = this.room ? this.room.people.filter(p => !p.dead && !p.child) : this.roam.systems.peds.peds.filter(p => p.state !== 'gone' && !p.child && !this.dead.has(p.id));
      for (const p of list) {
        const x = this.room ? p.mesh.position.x : p.x, z = this.room ? p.mesh.position.z : p.z, y = this.room ? 0 : this.roam.world.heightAt(x, z);
        const t = ((x - from.x) * dir.x + (z - from.z) * dir.z) / (dir.x * dir.x + dir.z * dir.z || 1);
        if (t < 0 || t > best) continue;
        const h = from.y + dir.y * t - y;
        if (h > 0 && h < 1.85 && Math.hypot(from.x + dir.x * t - x, from.z + dir.z * t - z) < .36) { best = t; target = { p, x, y, z, head: h > 1.5 }; }
      }
      const scene = this.room ? this.scene : this.roam.scene;
      if (k < 3) {
        const start = from.clone().add(new THREE.Vector3(.12, -.11, -.6).applyQuaternion(cam.quaternion)), end = from.clone().addScaledVector(dir, Math.min(best, 120));
        const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([start, end]), new THREE.LineBasicMaterial({ color: 0xffe9a0, transparent: true, opacity: .8 }));
        scene.add(line); this.tracers.push({ line, t: .06 });
      }
      if (target) { hurt = true; this.hit(target, g.damage * (target.head ? 4 : 1), from); }
    }
    if (hurt) { this.cross.style.background = '#ff3b30'; setTimeout(() => { this.cross.style.background = '#fff'; }, 120); }
    if (!this.room) {
      this.roam.addThreat?.(this.roam.player.x, this.roam.player.z, 35, 5);
      for (const p of this.roam.systems.peds.peds) if (!this.dead.has(p.id) && p.state !== 'gone' && Math.hypot(p.x - from.x, p.z - from.z) < 45) this.roam.systems.peds.witnessIncident?.(p, from.x, from.z);
    } else for (const p of this.room.people) if (!p.dead) p.scared = true;
    this.save();
  }

  hit({ p, x, y, z }, damage, from) {
    if (p?.child) return;
    if (this.room) {
      p.hp -= damage; p.flinch = .15;
      if (p.hp <= 0 && !p.dead) { p.dead = true; p.fall = 0; this.drop(x, 0, z + .5, pick(20, 140), this.scene); this.crime('kill'); }
      return;
    }
    // School grounds stay a no-combat zone for this gun too, as for the game's own weapons (combat.js).
    if (!canDamage(this.roam.world, { x, z }) || !canDamage(this.roam.world, { x: from.x, z: from.z })) return;
    const hp = (this.hp.get(p.id) ?? 100) - damage;
    this.hp.set(p.id, hp);
    this.roam.systems.peds.hit(p.id, { from: [from.x, from.z], force: hp <= 0 ? 2 : .6, stagger: hp > 50 });
    if (hp > 0) return this.crime('hitPed');
    this.dead.add(p.id); p._hard = true; p.downFor = 1e9;
    const away = Math.hypot(x - from.x, z - from.z) || 1;
    (this.roam.flung ??= new Map()).set(p.id, { t: this.roam.time, up: 2.6, vx: (x - from.x) / away * 2.5, vz: (z - from.z) / away * 2.5, at: this.roam.time });
    this.drop(p.x, y, p.z, pick(10, 120), this.roam.scene);
    this.crime('kill');
  }

  crime(kind) { const p = this.roam.player; this.roam.reportHeat(kind, [p.x, p.z]); }

  drop(x, y, z, cash, scene) {
    const stack = new THREE.Group();
    for (let i = 0; i < 4; i++) { const n = block(stack, .34, .035, .17, std(0x3f8f4f, { emissive: 0x1d5a2a }), (i % 2) * .05, .03 + i * .038, i * .012); n.rotation.y = i * .25; }
    block(stack, .09, .17, .19, std(0xf1e7c0), .02, .09, .01);
    stack.position.set(x, y, z); scene.add(stack);
    this.drops.push({ stack, cash, room: scene !== this.roam.scene });
  }

  // ---- places -------------------------------------------------------------
  sites() {
    if (this.places && this.count === this.roam.course.buildings.length) return this.places;
    const all = this.roam.course.buildings; this.count = all.length;
    const middle = poly => poly.reduce((m, [x, z]) => [m[0] + x / poly.length, m[1] + z / poly.length], [0, 0]);
    const list = [];
    for (const name of BANKS) {
      const b = all.find(q => q.name === name || q.venueName === name);
      if (b?.poly) list.push({ name, kind: 'bank', poly: b.poly, pos: middle(b.poly) });
    }
    const [gx, gz] = GUNSHOP.at;
    const home = nearestTo(gx, gz, all);
    const poly = home && polyDist(gx, gz, home.poly) < 60 ? home.poly : [[gx - 7, gz - 5], [gx + 7, gz - 5], [gx + 7, gz + 5], [gx - 7, gz + 5]];
    list.push({ name: GUNSHOP.name, kind: 'guns', poly, pos: middle(poly) });
    const [wx, wz] = WEED.at;
    const near = nearestTo(wx, wz, all);
    const lot = near && polyDist(wx, wz, near.poly) < 40 ? near.poly : [[wx - 7, wz - 5], [wx + 7, wz - 5], [wx + 7, wz + 5], [wx - 7, wz + 5]];
    list.push({ name: WEED.name, kind: 'weed', poly: lot, pos: middle(lot) });
    // Where the game has its own interior for the building, its door wins over the place.
    for (const s of list) s.gameRoom = all.some(b => b.poly === s.poly && gameRoom(b));
    // A named bank carries its lettering on its own wall (houses.js or its survey); a building without a name gets a board.
    for (const p of list) {
      const b = all.find(q => q.poly === p.poly);
      if (!b || b.name || b.venueName || this.signs?.has(p.name)) continue;
      this.roam.scene.add(nameBoard(p.name, b, (x, z) => this.roam.world.heightAt(x, z)));
      (this.signs ??= new Set()).add(p.name);
    }
    // Put them on the minimap and label them on the big map.
    globalThis.localMapMarks = list.map(s => ({ kind: 'place', pos: s.pos, colour: { guns: '#ff6b57', weed: '#6fdc6f', bank: '#f7cf78' }[s.kind], mark: { guns: 'G', weed: 'W', bank: '$' }[s.kind], priority: 2 }));
    for (const s of list) if (!this.roam.hud.mapLabels?.some(l => l.text === s.name)) this.roam.hud.mapLabels?.push({ pos: s.pos, text: s.name });
    return (this.places = list);
  }

  nearSite() {
    const p = this.roam.player;
    return p.mode === 'foot' && this.sites().find(s => !s.gameRoom && polyDist(p.x, p.z, s.poly) < 6);
  }

  // Called when the game is about to open one of its own interiors. True if we take it over:
  // only one of his places or a shop the game would give a plain room (see gameRoom).
  takeOver(b) {
    if (gameRoom(b)) return false;
    const site = this.sites().find(s => s.poly === b.poly);
    if (site) { this.enter(site); return true; }
    const name = b.venueName || b.name || '';
    if (!SHOPPY.test(`${name} ${b.venue ?? ''}`) || /ymca|clubhouse|golf|bowling|cinema|library|museum|skat|night/i.test(`${name} ${b.venue ?? ''}`)) return false;
    this.enter({ name: name || String(b.venue), kind: /dispensary|cannabis|codes/i.test(name) ? 'weed' : /bank/i.test(name) ? 'bank' : /pawn|armory|gun/i.test(name) ? 'guns' : 'store' });
    return true;
  }

  enter(site) {
    const scene = this.scene = new THREE.Scene(); scene.background = new THREE.Color(0x0b0d10);
    this.camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, .03, 80);
    const W = 14, D = 13, H = 3.6, bank = site.kind === 'bank', guns = site.kind === 'guns', weed = site.kind === 'weed';
    scene.add(new THREE.HemisphereLight(0xfff6e8, 0x54483a, 1.5));
    for (const x of [-4, 4]) for (const z of [-3, 3]) { const l = new THREE.PointLight(0xfff0d8, 14, 16); l.position.set(x, H - .4, z); scene.add(l); block(scene, 1.6, .05, .5, new THREE.MeshBasicMaterial({ color: 0xfff7e0 }), x, H - .03, z); }
    const floor = bank ? [0xd9d2c4, 0xbdb4a3] : guns ? [0x6b4a30, 0x5c3f28] : [0xc9c9c2, 0x9fa39c];
    for (let i = 0; i < W; i++) for (let j = 0; j < D; j++) block(scene, 1, .1, 1, std(floor[(guns ? i : i + j) % 2], { roughness: bank ? .25 : .7 }), i - W / 2 + .5, -.05, j - D / 2 + .5);
    const wall = std(bank ? 0xe8e0cf : guns ? 0x3d4a35 : 0xd8dde0), wood = std(bank ? 0x4a2c17 : guns ? 0x6e4523 : 0x8d6a45, { roughness: .45 });
    block(scene, W, H, .2, wall, 0, H / 2, -D / 2 - .1); block(scene, W, H, .2, wall, 0, H / 2, D / 2 + .1);
    for (const s of [-1, 1]) block(scene, .2, H, D, wall, s * (W / 2 + .1), H / 2, 0);
    block(scene, W, .1, D, std(0xf2f0ea), 0, H + .05, 0);
    const title = sign(site.name.toUpperCase(), 7, .7); title.position.set(0, 3.1, -D / 2 + .02); scene.add(title);
    const door = sign('EXIT  (E)', 1.6, .5, '#8c1d18', '#fff'); door.position.set(0, 2.7, D / 2 - .02); door.rotation.y = Math.PI; scene.add(door);
    block(scene, 1.7, 2.4, .05, std(0x223240, { metalness: .5, roughness: .2 }), 0, 1.2, D / 2 - .03);
    const solid = [[-5, -3.45, 5, -2.55]];
    block(scene, 10, 1.08, .9, wood, 0, .54, -3); block(scene, 10.1, .08, 1, std(0x2d2a27, { roughness: .2, metalness: .4 }), 0, 1.12, -3);
    const people = [];
    const add = (role, x, z, facing, shirt) => { const mesh = person(shirt); mesh.position.set(x, 0, z); mesh.rotation.y = facing; scene.add(mesh); people.push({ role, mesh, hp: 100, dead: false, scared: false }); };
    const register = x => { block(scene, .45, .22, .35, std(0x20242a), x, 1.27, -2.95); block(scene, .34, .2, .04, std(0x7fd0a0, { emissive: 0x23503a }), x, 1.48, -3.05); };
    if (bank) {
      const glass = std(0x9fd4e6, { transparent: true, opacity: .16, roughness: .05 }), brass = std(0xc9a44c, { metalness: .8, roughness: .25 });
      for (const x of [-3.2, 0, 3.2]) { block(scene, 2.2, .9, .04, glass, x, 1.95, -2.75); block(scene, .07, 1.3, .07, brass, x - 1.15, 1.75, -2.75); block(scene, .07, 1.3, .07, brass, x + 1.15, 1.75, -2.75); register(x + .7); add('clerk', x, -4, 0, 0x27496d); }
      const vault = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, .3, 40), std(0x9aa0a6, { metalness: .9, roughness: .25 })); vault.rotation.x = Math.PI / 2; vault.position.set(-5, 1.45, -D / 2 + .15); scene.add(vault);
      for (let i = 0; i < 4; i++) { const spoke = block(scene, 1.1, .09, .09, brass, -5, 1.45, -D / 2 + .34); spoke.rotation.z = i * Math.PI / 4; }
      for (let x = -3; x <= 3; x += 1.5) { block(scene, .06, 1, .06, brass, x, .5, .3); if (x < 3) block(scene, 1.5, .05, .05, std(0x8c1d2c), x + .75, .95, .3); }
      add('guard', 5.4, 1.5, -1.6, 0x1d2630);
    } else if (guns) {
      add('clerk', 0, -4, 0, 0x6b5b34); add('clerk', 3, -4.1, 0, 0x3f4a2c);
      const rack = (id, x, y, z, turn) => { const m = gunModel(id); m.scale.setScalar(1.7); m.position.set(x, y, z); m.rotation.y = turn; scene.add(m); };
      GUNS.forEach((g, i) => rack(g.id, -4.6 + (i % 4) * 3.1, 2.45 - Math.floor(i / 4) * .62, -D / 2 + .14, Math.PI / 2));
      for (const s of [-1, 1]) { block(scene, .08, 2, 7, wood, s * (W / 2 - .04), 1.6, 0); ['ar', 'ak', 'spas', 'barrett', 'mp5'].forEach((id, i) => rack(id, s * (W / 2 - .14), 1.0 + i * .34, -2.4 + (i % 3) * 2.2, 0)); }
      block(scene, 4, .9, .9, wood, -4, .45, 1.5); block(scene, 3.9, .06, .85, std(0xbfe6f2, { transparent: true, opacity: .3 }), -4, 1.08, 1.5); solid.push([-6, 1.05, -2, 1.95]);
      ['glock', 'deagle', 'magnum'].forEach((id, i) => { const m = gunModel(id); m.scale.setScalar(1.8); m.rotation.z = Math.PI / 2; m.rotation.y = Math.PI / 2; m.position.set(-5.2 + i * 1.2, .98, 1.5); scene.add(m); });
      for (let i = 0; i < 14; i++) block(scene, .34, .22, .24, std([0x9a7b2f, 0x7a2b22, 0x2f4a2f][i % 3]), 4 + (i % 5) * .4, .11 + Math.floor(i / 5) * .23, 1.5);
    } else if (weed) {
      add('clerk', -1, -4, 0, 0x2f7d46); add('clerk', 2.4, -4, 0, 0x222222); register(.6);
      const glass = std(0xcfeee0, { transparent: true, opacity: .35, roughness: .05 });
      for (let k = 0; k < 3; k++) { block(scene, 9, .05, .35, wood, 0, 1.45 + k * .5, -D / 2 + .25); for (let i = 0; i < 22; i++) { const x = -4.3 + i * .41; block(scene, .2, .26, .2, glass, x, 1.61 + k * .5, -D / 2 + .25); block(scene, .14, .14, .14, std([0x4f8a2c, 0x6da33a, 0x3f6b2a, 0x8a9a3a][(i + k) % 4]), x, 1.55 + k * .5, -D / 2 + .25); } }
      for (const x of [-4.2, 4.2]) { block(scene, 2.4, .9, .9, wood, x, .45, 1.4); block(scene, 2.3, .4, .8, glass, x, 1.1, 1.4); for (let i = 0; i < 8; i++) block(scene, .12, .12, .5, std(0xe8e2cf), x - .95 + i * .27, .97, 1.4); solid.push([x - 1.25, .9, x + 1.25, 1.9]); }
    } else {
      add('clerk', 0, -4, 0, 0xb23b2e); register(.8);
      for (const x of [-4.2, 4.2]) for (const z of [.2, 3]) {
        for (let k = 0; k < 3; k++) { block(scene, 2.6, .05, .7, std(0x8b9094, { metalness: .6 }), x, .35 + k * .55, z); for (let i = 0; i < 9; i++) block(scene, .2, pick(18, 36) / 100, .28, std(new THREE.Color().setHSL(Math.random(), .6, .5).getHex()), x - 1.15 + i * .29, .52 + k * .55, z); }
        for (const s of [-1.3, 1.3]) block(scene, .06, 1.6, .7, std(0x6d7276), x + s, .8, z);
        solid.push([x - 1.35, z - .4, x + 1.35, z + .4]);
      }
      for (let i = 0; i < 6; i++) block(scene, .8, 2.2, .5, std(0xbfe3f0, { emissive: 0x2a5560 }), -W / 2 + .4, 1.1, -5 + i * .9);
    }
    for (let i = 0; i < 2; i++) add('customer', pick(-20, 20) / 10, 1.5 + i * 2, Math.PI + i * .4, [0x7b4f9d, 0x2f7d5b, 0xc7862f][pick(0, 2)]);
    this.room = { site, W, D, solid, people, x: 0, z: D / 2 - 1.2, loot: 0, emptying: 0 };
    this.look = { yaw: 0, pitch: 0 };
    this.held.clear(); this.roam.input.keys?.clear();
    this.roam.wantLock = false;
    this.cross.style.display = 'block';
    this.talk(`${site.name} · ${CAP[KEYS.draw]} draws your gun · E talks / robs`, 4);
  }

  leave() {
    for (const d of this.drops) if (d.room) d.stack.removeFromParent();
    this.drops = this.drops.filter(d => !d.room);
    this.room = null; this.shop.style.display = 'none'; this.say.style.display = 'none'; this.prompt.style.display = 'none';
    this.held.clear();
    if (this.armed) this.look.yaw = this.roam.cam.yaw; else { this.cross.style.display = 'none'; document.exitPointerLock?.(); }
    this.model?.removeFromParent();
    this.roam.cam.fresh = true;
  }

  // What E would do right now.
  option() {
    if (!this.room) {
      const s = this.nearSite(), t = this.roam.target;
      if (!s) return null;
      // The game's own target takes E. When that is its door into this place, E opens it (takeOver).
      if (t) return t.kind === 'door' && t.allowed && t.target?.building?.poly === s.poly ? { text: `E · go into ${s.name}` } : null;
      return { text: `E · go into ${s.name}`, run: () => this.enter(s) };
    }
    const r = this.room;
    if (r.z > r.D / 2 - 1.6 && Math.abs(r.x) < 1.6) return { text: 'E · leave', run: () => this.leave() };
    const clerk = r.people.filter(p => p.role === 'clerk' && !p.dead).map(p => ({ p, d: Math.hypot(p.mesh.position.x - r.x, p.mesh.position.z - r.z) })).sort((a, b) => a.d - b.d)[0];
    if (!clerk || clerk.d > 3.6) return null;
    if (this.armed) {
      const wait = Math.ceil(((this.robbed.get(r.site.name) ?? 0) - Date.now()) / 1000);
      if (wait > 0) return { text: `Drawer is empty · restocks in ${wait} s`, run: () => {} };
      return { text: 'E · "Give me the money!"', run: () => this.rob() };
    }
    return r.site.kind === 'weed' ? { text: 'E · buy weed', run: () => this.showWeed() } : r.site.kind === 'guns' ? { text: 'E · buy guns', run: () => this.showShop() } : { text: `${CAP[KEYS.draw]} to draw your gun, then E to rob`, run: () => {} };
  }

  use() { const o = this.option(); if (!o?.run) return false; o.run(); return true; }

  rob() {
    const r = this.room, bank = r.site.kind === 'bank';
    r.loot = bank ? pick(1500, 4500) : r.site.kind === 'guns' ? pick(600, 1500) : pick(80, 420);
    r.emptying = bank ? 4 : 2.5; r.rate = r.loot / r.emptying;
    for (const p of r.people) p.scared = true;
    this.robbed.set(r.site.name, Date.now() + 150000);
    this.talk('"Okay! Okay! Take it, don\'t shoot!"', r.emptying);
    this.crime('register');
  }

  showShop() {
    if (!this.canOpenInventory()) return;
    const doc = this.shop.ownerDocument;
    doc.exitPointerLock?.();
    this.roam.wallet.refresh();
    const s = this.shop; s.textContent = ''; s.style.display = 'block';
    const line = (text, fn) => { const b = doc.createElement(fn ? 'button' : 'div'); b.textContent = text; b.style.cssText = 'display:block;width:100%;text-align:left;margin:0 0 6px;padding:9px 12px;border:0;border-radius:8px;color:#fff;font:600 14px system-ui;' + (fn ? 'background:#2c3324;cursor:pointer' : 'font-size:17px'); if (fn) { b.type = 'button'; b.onclick = () => { fn(); b.blur(); }; } s.append(b); };
    line(`Grand River Outfitters · cash ${money(this.roam.wallet.cash)}`);
    for (const g of GUNS) {
      const have = this.owned.includes(g.id);
      line(`${g.name} — ${have ? 'owned (equip)' : money(g.price)}   ·  ${g.damage}${g.pellets > 1 ? '×' + g.pellets : ''} dmg, ${g.mag} rds${g.auto ? ', full auto' : ''}`, () => this.buyGun(g));
    }
    line('Done (E)', () => { s.style.display = 'none'; });
  }

  showWeed() {
    if (!this.canOpenInventory()) return;
    document.exitPointerLock?.();
    this.roam.wallet.refresh();
    const s = this.shop; s.textContent = ''; s.style.display = 'block';
    const line = (text, fn) => { const b = document.createElement(fn ? 'button' : 'div'); b.textContent = text; b.style.cssText = 'display:block;width:100%;text-align:left;margin:0 0 6px;padding:9px 12px;border:0;border-radius:8px;color:#fff;font:600 14px system-ui;' + (fn ? 'background:#23402c;cursor:pointer' : 'font-size:17px'); if (fn) { b.type = 'button'; b.onclick = () => { fn(); b.blur(); }; } s.append(b); };
    line(`Locust Leaf · cash ${money(this.roam.wallet.cash)} · you have ${this.stash}`);
    for (const [name, price] of STRAINS) line(`${name} — ${money(price)}`, () => this.buyStash(name, price));
    line('Done (E)', () => { s.style.display = 'none'; });
  }

  buyGun(g) {
    return this.purchase(g.price, g, () => {
      this.draw(true, true); // Equipment was saved in the transaction.
      this.showShop();
    });
  }

  buyStash(name, price) {
    return this.purchase(price, null, () => {
      this.roam.hud.toast(`${name} bought. Press ${CAP[KEYS.smoke]} to light up.`, 'good');
      this.showWeed();
    });
  }

  smoke() {
    if (!this.stash) return this.roam.hud.toast('You are out. Locust Leaf has more.');
    this.stash--; this.high = 45; this.save();
    this.talk('Ahh. Everything is a little wavy.', 3);
  }

  // The haze: warmer, softer, gently swaying picture that wears off.
  haze(dt) {
    const canvas = this.roam.renderer.domElement;
    if (!this.high) return;
    this.high = Math.max(0, this.high - dt); this.wave = (this.wave ?? 0) + dt;
    const k = Math.min(1, this.high / 8);
    canvas.style.filter = this.high ? `saturate(${1 + .7 * k}) hue-rotate(${Math.sin(this.wave * .7) * 18 * k}deg) blur(${.8 * k}px)` : '';
    canvas.style.transform = this.high ? `rotate(${Math.sin(this.wave * .9) * 1.2 * k}deg) scale(${1 + .04 * k})` : '';
  }

  // ` (backquote): everything you are carrying.
  inventory() {
    const s = this.shop;
    if (s.style.display === 'block') { s.style.display = 'none'; return; }
    if (!this.canOpenInventory()) return;
    document.exitPointerLock?.();
    this.roam.wallet.refresh();
    s.textContent = ''; s.style.display = 'block';
    const line = (text, fn) => { const b = document.createElement(fn ? 'button' : 'div'); b.textContent = text; b.style.cssText = 'display:block;width:100%;text-align:left;margin:0 0 6px;padding:9px 12px;border:0;border-radius:8px;color:#fff;font:600 14px system-ui;' + (fn ? 'background:#2c3324;cursor:pointer' : 'font-size:16px;margin-top:8px'); if (fn) { b.type = 'button'; b.onclick = () => { fn(); b.blur(); }; } s.append(b); };
    line('Your stuff');
    line(`Cash ${money(this.roam.wallet.cash)}`);
    line('Guns (click to draw)');
    for (const id of this.owned) line(`${GUN[id].name} · ${this.rounds[id] ?? 0}/${GUN[id].mag}${this.gun === id ? '  ◀ in hand' : ''}`, () => { s.style.display = 'none'; this.gun = id; this.draw(true); });
    line('Weed');
    line(this.stash ? `${this.stash} to smoke (click or press ${CAP[KEYS.smoke]})` : 'None. Locust Leaf sells it.', this.stash ? () => { s.style.display = 'none'; this.smoke(); } : null);
    const stocks = this.read('cta.portfolio.v1');
    if (Object.keys(stocks).length) { line('Stocks'); line(Object.entries(stocks).map(([t, h]) => `${t} ${h.shares.toFixed(3)}`).join(' · ')); }
    line(`Close (${CAP[KEYS.stuff]})`, () => { s.style.display = 'none'; });
  }

  // ---- every frame, after the game has placed its camera -------------------
  render(dt) {
    dt = Math.min(dt || 0, .05);
    const roam = this.roam, r = this.room;
    this.haze(dt);
    if (this.armed && !r && roam.player.mode !== this.armedIn) this.draw(false);
    if (this.armed && this.gameDrawn()) this.draw(false); // a game weapon came out
    this.fires.update(dt);
    this.cool -= dt; this.kick *= Math.exp(-10 * dt);
    if (this.sayFor != null && (this.sayFor -= dt) <= 0) { this.say.style.display = 'none'; this.sayFor = null; }
    const o = this.shop.style.display === 'block' ? null : this.option();
    this.prompt.style.display = o ? 'block' : 'none'; if (o) this.prompt.textContent = o.text;
    let cam = roam.camera, scene = roam.scene;
    if (r) {
      cam = this.camera; scene = this.scene;
      const k = (c) => this.held.has(c) ? 1 : 0, f = k('KeyW') + k('ArrowUp') - k('KeyS') - k('ArrowDown'), s = k('KeyD') - k('KeyA');
      this.look.yaw += (k('ArrowRight') - k('ArrowLeft')) * 2.2 * dt;
      const step = (k('ShiftLeft') ? 5 : 3) * dt / (Math.hypot(f, s) || 1), sy = Math.sin(this.look.yaw), cy = Math.cos(this.look.yaw);
      const free = (x, z) => Math.abs(x) < r.W / 2 - .35 && Math.abs(z) < r.D / 2 - .35 && !r.solid.some(([a, b, c, d]) => x > a - .25 && x < c + .25 && z > b - .25 && z < d + .25);
      const nx = r.x + (sy * f + cy * s) * step, nz = r.z + (-cy * f + sy * s) * step;
      if (free(nx, r.z)) r.x = nx; if (free(r.x, nz)) r.z = nz;
      cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix();
      cam.position.set(r.x, 1.66, r.z);
      for (const p of r.people) {
        if (p.dead) { p.fall = Math.min(1, p.fall + dt * 2.5); p.mesh.rotation.x = -p.fall * Math.PI / 2; p.mesh.position.y = p.fall * .14; continue; }
        const up = p.scared ? Math.PI : 0;
        for (const [i, arm] of p.mesh.userData.arms.entries()) arm.rotation.z += ((i ? 1 : -1) * up * .92 - arm.rotation.z) * Math.min(1, dt * 8);
        p.mesh.position.y = (p.flinch = Math.max(0, (p.flinch ?? 0) - dt)) * .2;
      }
      if (r.emptying > 0) {
        const take = Math.min(r.loot, r.rate * dt); r.loot -= take; r.emptying -= dt; r.got = (r.got ?? 0) + take;
        if (r.emptying <= 0 || r.loot <= 0) { const total = Math.round(r.got + r.loot); r.got = r.emptying = r.loot = 0; this.pay(total); this.talk(`You got ${money(total)}. The cops are coming.`, 3.5); this.beep(1200, .25, .25); }
      }
    } else if (this.armed) {
      const a = roam.avatar, car = roam.player.mode === 'vehicle' && roam.myVehicle();
      roam.cam.yaw = this.look.yaw; roam.cam.hideAvatar = true; roam.cam.fresh = true;
      // From a car you lean out high enough to see over the roof.
      if (car) cam.position.set(car.x, car.y + 1.9, car.z); else cam.position.set(a.x, a.y + 1.66, a.z);
    }
    if (r || this.armed) cam.rotation.set(this.look.pitch + this.kick * .5, -this.look.yaw, 0, 'YXZ');
    if (this.armed && this.model) {
      if (this.model.parent !== scene) scene.add(this.model);
      const g = GUN[this.gun];
      if (this.reloading && (this.reloading -= dt) <= 0) { this.reloading = 0; this.rounds[g.id] = g.mag; this.save(); this.beep(320, .08, .2); }
      if (this.trigger && g.auto) this.shoot();
      const dip = this.reloading ? Math.sin(Math.min(1, 1 - this.reloading / g.reload) * Math.PI) : 0;
      this.model.position.set(.15, -.16 - dip * .18, -.4 + this.kick * .45).applyQuaternion(cam.quaternion).add(cam.position);
      this.model.quaternion.copy(cam.quaternion); this.model.rotateX(this.kick * 1.4 - dip * .7); this.model.rotateZ(dip * .5);
      if (this.model.userData.spin && this.trigger) this.model.userData.spin.rotation.z += dt * 30;
      this.flash.visible = this.cool > 1 / g.rate - .04;
      this.ammo.textContent = `${g.name}\n${this.reloading ? 'reloading…' : `${this.rounds[g.id] ?? 0} / ${g.mag}`}${this.owned.length > 1 ? `\n"${CAP[KEYS.next]}" next gun` : ''}`; this.ammo.style.whiteSpace = 'pre-line';
    }
    this.tracers = this.tracers.filter(t => (t.t -= dt) > 0 || (t.line.removeFromParent(), false));
    const here = r ? [r.x, r.z] : [roam.player.x, roam.player.z];
    this.drops = this.drops.filter(d => {
      if (d.room !== !!r) return true;
      d.stack.rotation.y += dt * 1.6;
      if (Math.hypot(d.stack.position.x - here[0], d.stack.position.z - here[1]) > 1.6) return true;
      d.stack.removeFromParent(); this.pay(d.cash); roam.hud.toast(`+${money(d.cash)}`, 'good'); this.beep(1500, .15, .2);
      return false;
    });
    if (!r) return false;
    roam.lighting?.hide();
    roam.renderer.render(this.scene, this.camera);
    return true;
  }
}
