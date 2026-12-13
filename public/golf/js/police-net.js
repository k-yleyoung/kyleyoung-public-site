// The police scene on the wire, so every player in a shared world sees the same chase: roadblocks
// (their flare lines), spike strips and the helicopters. Pure: no DOM, no clock (times passed in).
//
// It rides the existing roam-net.js live event channel as `{k: 'pz', ...}`. The relay forwards any
// unknown event kind untouched and older clients ignore kinds they do not know, so nothing else on
// the wire changes. The police cars themselves stay in the host's `cp` snapshot rows.
//
//   {k: 'pz', v: 1,
//    h:  [x, y, z, heading, beamX, beamZ, lit, vx, vz] | 0,  the sender's own helicopter (lit: 0/1)
//    rb: [[x, z, heading, fx, fz, fx, fz, ...], ...],         host only: roadblocks and their flares
//    sp: [[x, z, heading, length], ...]}                      host only: spike strips
//   {k: 'pz', v: 1, c: [x, z, nature]}                          a 911 call for the host to send a unit to
//
// Each player flies a helicopter over themselves (their own stars decide it), so any player may
// send `h`; only the room host places roadblocks and strips, so `rb` and `sp` from anyone else are
// dropped. The relay caps an event at 1024 bytes of JSON and 10 events a second per player; a
// full scene is about 400 bytes and goes out about once a second.

export const PZ = Object.freeze({
  kind: 'pz',
  version: 1,
  every: 1, // s between updates while a scene exists
  quick: 0.35, // s: the soonest a changed scene goes out again
  stale: 3.5, // s without an update before a remote scene is dropped
  maxRoadblocks: 3,
  maxFlares: 6, // per roadblock
  maxStrips: 3,
  maxBytes: 1000,
  margin: 60, // m outside the map bounds still accepted
});

const num = (v) => typeof v === 'number' && Number.isFinite(v);
const cm = (v) => Math.round(v * 100) / 100;
const dm = (v) => Math.round(v * 10) / 10;
const mrad = (v) => Math.round(v * 1000) / 1000;
const TAU = Math.PI * 2;
const wrap = (a) => a - TAU * Math.floor((a + Math.PI) / TAU);
const plain = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const inBox = (x, z, b) => num(x) && num(z) && (!b || (x >= b.minX - PZ.margin && x <= b.maxX + PZ.margin
  && z >= b.minZ - PZ.margin && z <= b.maxZ + PZ.margin));

/**
 * The wire form of a scene.
 * @param {{heli?: object|null, roadblocks?: object[], strips?: object[]}} scene
 * @param {{host?: boolean}} [opts] only the host sends roadblocks and strips
 * @returns {object} the `ev` payload
 */
export function packScene({ heli = null, roadblocks = [], strips = [] } = {}, { host = false } = {}) {
  const out = { k: PZ.kind, v: PZ.version, h: 0 };
  if (heli && !heli.leaving && [heli.x, heli.y, heli.z].every(num)) {
    out.h = [dm(heli.x), dm(heli.y), dm(heli.z), mrad(wrap(heli.heading ?? 0)), dm(heli.sx ?? heli.x), dm(heli.sz ?? heli.z),
      heli.lit === false ? 0 : 1, dm(heli.vx ?? 0), dm(heli.vz ?? 0)];
  }
  if (host) {
    out.rb = roadblocks.slice(0, PZ.maxRoadblocks).filter((b) => num(b?.x) && num(b?.z))
      .map((b) => [cm(b.x), cm(b.z), mrad(wrap(b.heading ?? 0)),
        ...(b.flares ?? []).slice(0, PZ.maxFlares).filter((f) => num(f?.[0]) && num(f?.[1])).flatMap(([x, z]) => [dm(x), dm(z)])]);
    out.sp = strips.slice(0, PZ.maxStrips).filter((s) => num(s?.x) && num(s?.z))
      .map((s) => [cm(s.x), cm(s.z), mrad(wrap(s.heading ?? 0)), cm(Math.min(12, Math.max(1, s.length ?? 7.5)))]);
  }
  return out;
}

/** The payload's size on the wire (bytes of JSON); keep it under PZ.maxBytes. */
export function sceneBytes(payload) {
  return JSON.stringify({ ...payload, t: 'ev', from: 'p99' }).length;
}

/**
 * Read a scene event. Null when it is not one; otherwise each part is checked on its own and
 * malformed entries are dropped. `rb` and `sp` are kept only when the sender is the host.
 * @param {*} msg
 * @param {{minX, maxX, minZ, maxZ}|null} bounds
 * @param {{fromHost?: boolean}} [opts]
 * @returns {{heli: object|null, roadblocks: object[]|null, strips: object[]|null}|null}
 */
export function unpackScene(msg, bounds, { fromHost = false } = {}) {
  if (!plain(msg) || msg.k !== PZ.kind || msg.v !== PZ.version || msg.c !== undefined) return null;
  let heli = null;
  const h = msg.h;
  if (Array.isArray(h) && h.length === 9 && h.every(num) && inBox(h[0], h[2], bounds) && Math.abs(h[1]) < 5000
    && inBox(h[4], h[5], bounds) && Math.hypot(h[4] - h[0], h[5] - h[2]) < 400 && (h[6] === 0 || h[6] === 1)
    && Math.abs(h[7]) < 80 && Math.abs(h[8]) < 80) {
    heli = { x: h[0], y: h[1], z: h[2], heading: wrap(h[3]), sx: h[4], sz: h[5], lit: h[6] === 1, vx: h[7], vz: h[8] };
  } else if (h !== 0 && h !== undefined) return null;
  let roadblocks = null, strips = null;
  if (fromHost) {
    if (msg.rb !== undefined) {
      if (!Array.isArray(msg.rb)) return null;
      roadblocks = [];
      for (const e of msg.rb.slice(0, PZ.maxRoadblocks)) {
        if (!Array.isArray(e) || e.length < 3 || e.length > 3 + PZ.maxFlares * 2 || (e.length - 3) % 2 || !e.every(num)) continue;
        if (!inBox(e[0], e[1], bounds)) continue;
        const flares = [];
        for (let i = 3; i < e.length; i += 2) if (Math.hypot(e[i] - e[0], e[i + 1] - e[1]) < 80) flares.push([e[i], e[i + 1]]);
        roadblocks.push({ x: e[0], z: e[1], heading: wrap(e[2]), flares });
      }
    }
    if (msg.sp !== undefined) {
      if (!Array.isArray(msg.sp)) return null;
      strips = [];
      for (const e of msg.sp.slice(0, PZ.maxStrips)) {
        if (!Array.isArray(e) || e.length !== 4 || !e.every(num) || !inBox(e[0], e[1], bounds) || e[3] < 1 || e[3] > 12) continue;
        strips.push({ x: e[0], z: e[1], heading: wrap(e[2]), length: e[3] });
      }
    }
  }
  return { heli, roadblocks, strips };
}

/** A 911 call (police-crime.js CALL_NATURES key) for the host, who runs the police, to answer. */
export function packCall(x, z, nature = 'check') {
  return { k: PZ.kind, v: PZ.version, c: [dm(x), dm(z), /^[a-z]{1,16}$/.test(nature) ? nature : 'check'] };
}

/** Read a call event: {x, z, nature} or null. */
export function unpackCall(msg, bounds) {
  if (!plain(msg) || msg.k !== PZ.kind || msg.v !== PZ.version || !Array.isArray(msg.c) || msg.c.length !== 3) return null;
  const [x, z, nature] = msg.c;
  if (!inBox(x, z, bounds) || typeof nature !== 'string' || !/^[a-z]{1,16}$/.test(nature)) return null;
  return { x, z, nature };
}

/** A compact signature of what a scene shows, to send changes promptly. */
export function sceneKey(payload) {
  return `${payload.h ? 1 : 0}|${(payload.rb ?? []).map((b) => `${b[0]},${b[1]},${b.length}`).join(';')}|${(payload.sp ?? []).map((s) => `${s[0]},${s[1]}`).join(';')}`;
}

/**
 * Decide when to send. Returns true when a payload should go out now.
 * @param {{last: number, key: string, empty: boolean}} state kept by the caller
 * @param {object} payload from packScene
 * @param {number} now seconds
 */
export function shouldSend(state, payload, now) {
  const key = sceneKey(payload);
  const empty = !payload.h && !(payload.rb?.length) && !(payload.sp?.length);
  const changed = key !== state.key;
  const due = now - state.last >= PZ.every;
  let send = false;
  if (empty) send = !state.empty && now - state.last >= PZ.quick; // one clearing update, then quiet
  else send = due || (changed && now - state.last >= PZ.quick);
  if (send) { state.last = now; state.key = key; state.empty = empty; }
  return send;
}

/**
 * The scenes other players have sent: their helicopters, and the host's roadblocks and strips.
 * Helicopters are moved on from their last update with their velocity so they glide between updates.
 */
export class RemoteScenes {
  constructor() {
    /** from -> {at, heli, roadblocks, strips, draw} */
    this.by = new Map();
    // Flattened lists, rebuilt when scenes change or move (read every frame without allocating).
    this._helis = [];
    this._blocks = [];
    this._strips = [];
  }

  /** Take a scene from `from` received at `now`. */
  apply(from, scene, now) {
    if (typeof from !== 'string' || !scene) return;
    const prev = this.by.get(from);
    const entry = { at: now, heli: scene.heli, roadblocks: scene.roadblocks ?? prev?.roadblocks ?? [], strips: scene.strips ?? prev?.strips ?? [],
      draw: prev?.draw ?? null };
    if (entry.heli) {
      // The drawn helicopter keeps its place and eases to each update (a fresh one starts where it is reported).
      const h = entry.heli;
      entry.draw ??= { from, x: h.x, y: h.y, z: h.z, heading: h.heading, sx: h.sx, sz: h.sz, lit: h.lit, vx: h.vx, vz: h.vz };
      Object.assign(entry.draw, { heading: h.heading, lit: h.lit, vx: h.vx, vz: h.vz });
    } else entry.draw = null;
    this.by.set(from, entry);
    this._rebuild();
  }

  /** Drop a player's scene (they left). */
  remove(from) {
    if (this.by.delete(from)) this._rebuild();
  }

  _rebuild() {
    this._helis.length = this._blocks.length = this._strips.length = 0;
    for (const e of this.by.values()) {
      if (e.draw) this._helis.push(e.draw);
      for (const b of e.roadblocks) this._blocks.push(b);
      for (const s of e.strips) this._strips.push(s);
    }
  }

  /** Expire stale scenes and glide helicopters; `dt` since the last call. */
  step(now, dt = 0) {
    let gone = false;
    const k = 1 - Math.exp(-4 * Math.max(0, dt));
    for (const [from, e] of this.by) {
      if (now - e.at > PZ.stale) { this.by.delete(from); gone = true; continue; }
      const h = e.heli, d = e.draw;
      if (!h || !d) continue;
      const age = Math.min(1.5, now - e.at);
      d.x += (h.x + h.vx * age - d.x) * k;
      d.z += (h.z + h.vz * age - d.z) * k;
      d.y += (h.y - d.y) * k;
      d.sx += (h.sx - d.sx) * k;
      d.sz += (h.sz - d.sz) * k;
    }
    if (gone) this._rebuild();
  }

  /** Remote helicopters as drawable records {from, x, y, z, heading, sx, sz, lit, vx, vz} (shared; do not keep). */
  helis() {
    return this._helis;
  }

  roadblocks() {
    return this._blocks;
  }

  strips() {
    return this._strips;
  }
}
