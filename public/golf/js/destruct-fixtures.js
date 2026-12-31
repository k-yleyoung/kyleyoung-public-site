// Street fixtures that break: utility poles, street lights, signals, hydrants, mailboxes, signs, yard fence panels and
// small trees. Each is registered with the damage state from the street plan the view already made (it is read, not
// changed). When one goes down its geometry is taken out of the tile's street mesh and a copy of it falls as a rigid
// body; poles drag their wires down, hydrants throw a water column, trees topple.
import * as THREE from 'three';
import { GeoBuffer, MAT } from './houses.js';
import { buildStreetItems } from './streetkit.js';
import { beamCollisionId, beamFootprint, fenceStretches } from './dale-yard.js';
import { FIXTURE } from './destruct-state.js';
import { pointInPolygon } from './destruct-collide.js';
import { hydrantJet } from './water-fx.js';
import { shakenLeaves } from './effect-recipes.js';

const LEAF = [0.066, 0.088, 0.026]; // linear
const TREE_LIMIT = 24;
const SIGNS = /(^|-)(sign|stop|street-name|speed-limit|route-marker|crossbuck)(-|$)/;

/** The damage class of a street item, or null when it does not break. */
export function fixtureType(it) {
  switch (it?.type) {
    case 'pole': case 'steel-pole': return it.type;
    case 'light': return it.form === 'lot' ? 'lot-light' : it.style === 'globe' ? 'globe-light' : 'light';
    case 'signal': return 'signal';
    case 'hydrant': return 'hydrant';
    case 'mailbox': return 'mailbox';
    case 'stop': case 'street-name': case 'school-crossing-sign': case 'rural-speed-limit': return 'sign';
    case 'surveyed-yard':
      if (it.feature?.finish === 'beam') return null;
      return /fence/.test(it.feature?.kind ?? '') && it.feature?.path?.length === 2 ? 'fence' : null;
    default: break;
  }
  return typeof it?.type === 'string' && SIGNS.test(it.type) ? 'sign' : null;
}

/**
 * A post that is down has no power. The street mesh lights its lamp lenses at night by their material (houses.js), and
 * the falling copy is built from the same geometry, so without this the lens lay glowing in the road after the halo and
 * pool of light had gone out. The lens becomes dull, unlit glass.
 */
export function darkenLamps(buf) {
  for (let i = 0; i < buf.mat.length; i++) {
    if (buf.mat[i] !== MAT.STREET_LAMP && buf.mat[i] !== MAT.GLOBE_LAMP) continue;
    buf.mat[i] = MAT.PLAIN;
    for (let k = i * 3; k < i * 3 + 3; k++) buf.col[k] *= 0.45;
  }
  return buf;
}

function closestOnSegment(x, z, x1, z1, x2, z2) {
  const dx = x2 - x1, dz = z2 - z1, l2 = dx * dx + dz * dz;
  const t = l2 > 1e-9 ? Math.max(0, Math.min(1, ((x - x1) * dx + (z - z1) * dz) / l2)) : 0;
  return [x1 + dx * t, z1 + dz * t];
}

function circleMeetsPolygon(x, z, r, poly) {
  if (pointInPolygon(x, z, poly)) return true;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const q = closestOnSegment(x, z, a[0], a[1], b[0], b[1]);
    if (Math.hypot(q[0] - x, q[1] - z) < r) return true;
  }
  return false;
}

const key3 = (x, y, z) => `${Math.round(x * 400)},${Math.round(y * 400)},${Math.round(z * 400)}`;

// Where the wires meet a pole of the older street kit (streetkit.js): [across the crossarm, above grade].
const KIT_WIRES = [[-0.94, 9.41], [0.94, 9.41], [0, 7.25]];

/**
 * Wire anchors on a standing pole, for the wires it keeps to a fallen neighbour: [{x, y, z, across}] in world space,
 * `across` along its crossarm. Poles of the surveyed lines (utility-lines.js) give theirs through
 * `attachments` (its poleAttachments); other poles use the street kit's crossarm.
 */
export function wireAnchors(pole, ground, attachments = null) {
  const h = pole.heading ?? 0, cx = Math.cos(h), cz = Math.sin(h);
  if (pole.source === 'utility-lines' && typeof attachments === 'function') {
    const at = attachments(pole, ground);
    const out = [];
    for (const k of ['p1', 'p0', 'p2', 'n', 's', 'c']) {
      const a = at?.[k];
      if (a) out.push({ x: a[0], y: a[1], z: a[2], across: (a[0] - pole.x) * cx + (a[2] - pole.z) * cz });
    }
    if (out.length) return out;
  }
  const g = ground(pole.x, pole.z);
  return KIT_WIRES.map(([across, above]) => ({ x: pole.x + cx * across, y: g + above, z: pole.z + cz * across, across }));
}

/** Street lights bracketed to a pole (mount 'pole', standing on it): pole item -> [light items]. */
export function poleLamps(items) {
  const poles = new Map();
  const cell = (x, z) => `${Math.round(x)},${Math.round(z)}`;
  for (const it of items) if (it?.type === 'pole') poles.set(cell(it.x, it.z), [...(poles.get(cell(it.x, it.z)) ?? []), it]);
  const out = new Map();
  for (const it of items) {
    if (it?.type !== 'light' || it.mount !== 'pole') continue;
    let best = null, bestD = 0.75;
    for (let i = -1; i <= 1; i++) {
      for (let j = -1; j <= 1; j++) {
        for (const p of poles.get(cell(it.x + i, it.z + j)) ?? []) {
          const d = Math.hypot(p.x - it.x, p.z - it.z);
          if (d < bestD) { best = p; bestD = d; }
        }
      }
    }
    if (!best) continue;
    if (!out.has(best)) out.set(best, []);
    out.get(best).push(it);
  }
  return out;
}

export class FixtureView {
  /** @param {import('./destruct-view.js').DestructionView} dv */
  constructor(dv) {
    this.dv = dv;
    this.world = dv.world;
    this.state = dv.state;
    this.view = dv.view;
    this.scene = dv.scene;
    this.items = new Map(); // fixture id -> {item, tile}
    this.nextPoles = new Map(); // pole item -> spans reaching back to it, including branches
    this.lamps = new Map(); // pole item -> cobra heads bracketed to it (they come down with the pole)
    this.attachments = null; // utility-lines.js poleAttachments, once a pole of the surveyed lines is registered
    this.hidden = new Map(); // tile key -> {mesh, keys:Set, applied:mesh|null}
    this.fallen = []; // {fixture, mesh, body, wires?, pivot}
    this.water = [];
    this.trees = new Map(); // tree index -> {fixture, body, mesh}
    this.kitGroup = null;
    this.material = null;
    this.checkAt = 0;
    // buildingsNear indexes the building outline. Fixed yard parts can stand
    // well outside it, such as the fence terminals 17 m from the Ann Street shed.
    this.fixedYardParts = [];
    this.fixedBeamIds = new Set();
    const fixed = poly => {
      const xs = poly.map(p => p[0]), zs = poly.map(p => p[1]);
      this.fixedYardParts.push({ poly, x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) });
    };
    for (const b of this.world?.course?.buildings ?? []) {
      const parts = b.industrialSite?.yardSolids;
      if (parts) for (const { poly } of parts) fixed(poly);
      // A gap in a broken panel must never open a way through steel beside it.
      const features = b.fit?.features;
      if (features) for (const f of features) {
        if (f?.finish === 'beam') for (const run of fenceStretches(f)) {
          this.fixedBeamIds.add(beamCollisionId(run));
          fixed(beamFootprint(run, f.joint));
        }
      }
    }
    this.register();
  }

  register() {
    const all = this.view?.streetItems;
    if (!all) return;
    // A cobra head bracketed to a pole is part of that pole: it stands and falls with it, not on its own.
    const mounted = [];
    for (const items of all.values()) for (const it of items) if (it.type === 'pole' || (it.type === 'light' && it.mount === 'pole')) mounted.push(it);
    this.lamps = poleLamps(mounted);
    const carried = new Set();
    for (const list of this.lamps.values()) for (const it of list) carried.add(it);
    this.lampTile = new Map(); // lamp item -> its tile
    const list = [];
    for (const [tile, items] of all) {
      for (const it of items) {
        if (carried.has(it)) { this.lampTile.set(it, tile); continue; }
        const type = fixtureType(it);
        if (!type) continue;
        const spec = FIXTURE[type];
        // Relocated poles and street-name posts keep their key while collisions use the current footing.
        const legacyId = it.type === 'pole' || it.type === 'street-name' ? it.legacyDamageId : null;
        const base = legacyId || `${it.type}:${it.x.toFixed(2)},${it.z.toFixed(2)}`;
        const id = it.feature?.panel != null ? `${base}:${it.feature.panel}` : base;
        if (this.items.has(id)) continue;
        if (it.type === 'pole' && it.prev) {
          if (!this.nextPoles.has(it.prev)) this.nextPoles.set(it.prev, []);
          this.nextPoles.get(it.prev).push(it);
        }
        // Only the surveyed lines' own module draws such a pole, so it is already loaded: this fetches nothing.
        if (it.source === 'utility-lines' && !this.attachmentsLoad) {
          this.attachmentsLoad = import('./utility-lines.js').then((m) => { this.attachments = m.poleAttachments ?? null; }, () => {});
        }
        this.items.set(id, { item: it, tile });
        const entry = { id, type, x: it.x, z: it.z, heading: it.heading ?? 0, source: 'street' };
        if (type === 'fence') {
          const [[x1, z1], [x2, z2]] = it.feature.path;
          const height = it.feature.height ?? spec.height;
          // Panels of about 2.4 m; low picket-height runs give way at half the push.
          Object.assign(entry, { x: x1, z: z1, x2, z2, height, solid: it.feature.kind === 'board-fence',
            hp: spec.hp * Math.hypot(x2 - x1, z2 - z1) / 2.4 * (height < 1.3 ? 0.45 : 1) });
        }
        list.push(entry);
      }
    }
    this.state.registerFixtures(list);
  }

  /** Capsules for vehicleStep: standing fixtures near a point, reusing each fixture's capsule object. */
  capsules(x, z, r, out) {
    for (const f of this.state.fixturesNear(x, z, r, this.near ?? (this.near = []))) {
      // Board fences are already solid to cars as part of their yard (simpson-pavilions.js collisionBuildings).
      if (f.type === 'fence' && f.solid) continue;
      let c = f.capsule;
      if (!c) {
        c = f.capsule = { id: f.id, x1: f.x, z1: f.z, r: f.r, material: f.material === 'timber' ? 'timber' : 'metal' };
        if (f.x2 != null) { c.x2 = f.x2; c.z2 = f.z2; }
        if (Number.isFinite(f.y)) c.y = f.y;
      }
      out.push(c);
    }
    return out;
  }

  /**
   * The player on foot shouldering a yard fence panel at a run (roam.avatar's velocity): the panel takes about
   * twice the body's kinetic energy (85 kg); a sprint (5.6 m/s) puts a board panel down, a jog leans it, walking
   * bumps off. Called each frame by the view.
   */
  barge(dt, time) {
    const roam = this.dv.roam, p = roam.player, a = roam.avatar;
    if (!p || p.mode !== 'foot' || !a || a.climb || !Number.isFinite(p.x)) { this.run = 0; return; }
    const speed = Math.hypot(a.vx ?? 0, a.vz ?? 0);
    // The run-up: speed decays over a few tenths of a second once the fence stops the body.
    if (speed > 1) { this.runDir = [(a.vx ?? 0) / speed, (a.vz ?? 0) / speed]; }
    this.run = Math.max(speed, (this.run ?? 0) - 9 * dt);
    if (this.run < 3 || !this.runDir) return;
    const near = this.state.fixturesNear(p.x, p.z, 3.5, this.bargeNear ?? (this.bargeNear = []));
    for (const f of near) {
      if (f.type !== 'fence' || f.state === 'down' || f.x2 == null || (f.bargedAt ?? -9) > time - 0.6) continue;
      const q = closestOnSegment(p.x, p.z, f.x, f.z, f.x2, f.z2);
      const dx = q[0] - p.x, dz = q[1] - p.z, d = Math.hypot(dx, dz);
      if (d > 0.68 || d < 1e-3) continue;
      if ((dx * this.runDir[0] + dz * this.runDir[1]) / d < 0.45) continue;
      f.bargedAt = time;
      const energy = 85 * this.run * this.run;
      const y = this.world.heightAt(q[0], q[1]) + 1.1;
      const out = this.state.damageFixture(f.id, [q[0], y, q[1]], energy, 'person', { dir: this.runDir, speed: this.run, time });
      this.dv.sound([q[0], y, q[1]], out?.broke ? 0.7 : 0.4, 'timber');
      // Shouldering through costs the runner some of the run (the avatar picks up speed again).
      if (out?.broke) { this.run *= 0.55; a.vx *= 0.55; a.vz *= 0.55; }
      else this.dv.dust(q[0], y - 0.6, q[1], 0.4, 0.5);
      break;
    }
  }

  /**
   * world.footprintGapAt (avatar.js asks before a yard footprint blocks a body): true when the body at (x, z) only
   * meets yard fence runs where their panels are down, clear of standing panels, fixed posts and walls.
   */
  gapAt(x, z, radius) {
    const near = this.state.fixturesNear(x, z, radius + 2.6, this.gapNear ?? (this.gapNear = []), true);
    let gap = false;
    for (const f of near) {
      if (f.type !== 'fence' || !f.solid || f.x2 == null) continue;
      const q = closestOnSegment(x, z, f.x, f.z, f.x2, f.z2);
      if (Math.hypot(q[0] - x, q[1] - z) > radius + 0.1) continue;
      if (f.state !== 'down') return false;
      gap = true;
    }
    if (!gap) return false;
    for (const p of this.fixedYardParts) {
      if (x + radius < p.x0 || x - radius > p.x1 || z + radius < p.z0 || z - radius > p.z1) continue;
      if (circleMeetsPolygon(x, z, radius, p.poly)) return false;
    }
    for (const b of this.state.buildingsNear(x, z, radius + 0.5)) {
      if (Array.isArray(b.poly) && b.poly.length >= 3 && circleMeetsPolygon(x, z, radius, b.poly)) return false;
    }
    return true;
  }

  /** A small tree hit by a car: registered on first contact; big ones stay rigid. */
  treeFixture(n) {
    const t = this.world.trees;
    if (!t || n == null || n * 5 + 4 >= t.length) return null;
    const id = `tree:${n}`;
    if (this.state.fixture(id)) return id;
    const h = t[n * 5 + 2];
    if (!(h < 14)) return null;
    const trunk = 0.07 + 0.016 * h;
    this.state.registerFixtures([{ id, type: 'tree', x: t[n * 5], z: t[n * 5 + 1], height: h, r: trunk,
      hp: FIXTURE.tree.hp * (trunk / 0.17) ** 3, mass: 60 * h * h * trunk, tree: n }]);
    return id;
  }

  /** Discs where felled trees no longer block cars. */
  openings(out) {
    for (const t of this.trees.values()) out.push(t.opening);
    return out;
  }

  // ---------- events ----------

  onFixture(e) {
    const f = e.fixture;
    if (!f) return;
    if (e.condition === 'reset') { this.restore(f); return; }
    if (f.tree != null) { if (e.condition === 'down') this.fellTree(f, e); return; }
    if (f.building != null) { if (e.condition === 'down') this.dv.fixtureDown(f, e); return; }
    const entry = this.items.get(f.id);
    if (!entry) return;
    if (e.condition === 'down') this.knockDown(f, entry, e);
    else if (e.condition === 'leaning') this.lean(f, entry);
  }

  /** Put a knocked-down street fixture or tree back in place cleanly. */
  restore(f) {
    this.dv.fenceGaps?.delete(f.id);
    if (f.leanMesh) {
      this.dv.group.remove(f.leanMesh);
      f.leanMesh.traverse?.((o) => o.geometry?.dispose());
      f.leanMesh = null;
    }
    for (let i = this.fallen.length - 1; i >= 0; i--) {
      if (this.fallen[i].fixture === f) {
        const [old] = this.fallen.splice(i, 1);
        this.dispose(old);
      }
    }
    if (f.tree != null) {
      const rec = this.trees.get(f.tree);
      if (rec) {
        this.dv.group.remove(rec.mesh);
        if (rec.mesh.userData.proxy) rec.mesh.traverse?.((o) => o.geometry?.dispose());
        if (rec.body?.alive) this.dv.physics.remove(rec.body, 'reset');
        this.trees.delete(f.tree);
      }
      this.view?.trees?.showTree?.(f.tree);
      return;
    }
    if (f.type === 'light' || f.type === 'lot-light' || f.type === 'globe-light') this.view?.streetLights?.show?.(f.x, f.z);
    if (f.type === 'signal') this.view?.trafficSignals?.show?.(f.x, f.z);
    if (f.type === 'pole') for (const lamp of this.lamps.get(this.items.get(f.id)?.item) ?? []) this.view?.streetLights?.show?.(lamp.x, lamp.z);
    const list = this.hiddenById?.get(f.id);
    if (!list) return;
    this.hiddenById.delete(f.id);
    for (const { tile, keys } of list) {
      const h = this.hidden.get(tile);
      if (!h) continue;
      for (const k of keys) h.keys.delete(k);
      const mesh = this.kitMesh(tile);
      if (mesh && h.orig) {
        const pos = mesh.geometry.attributes.position, a = pos.array;
        let changed = 0;
        for (const [idx, v] of h.orig) {
          if (h.keys.has(key3(v[0], v[1], v[2]))) continue;
          a[idx] = v[0]; a[idx + 1] = v[1]; a[idx + 2] = v[2];
          h.orig.delete(idx);
          changed++;
        }
        if (changed) pos.needsUpdate = true;
      }
      h.version = h.keys.size;
    }
  }

  /** Geometry of one item on its own (world space). */
  geometryOf(item) {
    const buf = new GeoBuffer();
    try { buildStreetItems(buf, this.world, [item]); } catch { /* an item that needs its neighbours */ }
    return buf;
  }

  /** Take an item's triangles out of its tile mesh (now and whenever the tile is rebuilt). */
  hide(tile, buf, id = null) {
    if (!buf.pos.length) return;
    let h = this.hidden.get(tile);
    if (!h) { h = { keys: new Set(), orig: new Map(), applied: null, box: [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity] }; this.hidden.set(tile, h); }
    const keys = [];
    for (let i = 0; i < buf.pos.length; i += 3) {
      const x = buf.pos[i], y = buf.pos[i + 1], z = buf.pos[i + 2];
      const k = key3(x, y, z);
      h.keys.add(k);
      if (id != null) keys.push(k);
      h.box[0] = Math.min(h.box[0], x); h.box[1] = Math.min(h.box[1], y); h.box[2] = Math.min(h.box[2], z);
      h.box[3] = Math.max(h.box[3], x); h.box[4] = Math.max(h.box[4], y); h.box[5] = Math.max(h.box[5], z);
    }
    if (id != null && keys.length) {
      this.hiddenById ??= new Map();
      if (!this.hiddenById.has(id)) this.hiddenById.set(id, []);
      this.hiddenById.get(id).push({ tile, keys });
    }
    h.applied = null;
    this.applyHides(tile);
  }

  kitMesh(tile) {
    if (!this.kitGroup) {
      this.scene.traverse((o) => { if (!this.kitGroup && o.isMesh && /^street /.test(o.name)) this.kitGroup = o.parent; });
    }
    return this.kitGroup?.children.find(o => o.name === `street ${tile}`) ?? null;
  }

  applyHides(tile) {
    const h = this.hidden.get(tile);
    const mesh = this.kitMesh(tile);
    if (!h || !mesh || h.applied === mesh && h.version === h.keys.size) return;
    this.material ??= mesh.material;
    const pos = mesh.geometry.attributes.position;
    const a = pos.array;
    const [x0, y0, z0, x1, y1, z1] = h.box;
    const taken = new Uint8Array(pos.count);
    let changed = 0;
    for (let i = 0; i < a.length; i += 3) {
      const x = a[i], y = a[i + 1], z = a[i + 2];
      if (x < x0 - 0.01 || x > x1 + 0.01 || z < z0 - 0.01 || z > z1 + 0.01 || y < y0 - 0.01 || y > y1 + 0.01) continue;
      if (h.keys.has(key3(x, y, z))) taken[i / 3] = 1;
    }
    // The next pole's wires on hang from the same points as this one's: a triangle with a corner elsewhere stays whole.
    // (The street's wires are a mesh of their own on the same corners, power-lines.js wireMesh.)
    for (const { geometry } of mesh.parent?.children ?? [mesh]) {
      if (geometry?.attributes.position !== pos || !geometry.index) continue;
      const index = geometry.index.array;
      for (let k = 0; k < index.length; k += 3) {
        const p = index[k], q = index[k + 1], r = index[k + 2];
        if ((taken[p] || taken[q] || taken[r]) && !(taken[p] && taken[q] && taken[r])) taken[p] = taken[q] = taken[r] = 0;
      }
    }
    for (let i = 0; i < a.length; i += 3) {
      if (!taken[i / 3]) continue;
      const x = a[i], y = a[i + 1], z = a[i + 2];
      if (h.orig && !h.orig.has(i)) h.orig.set(i, [x, y, z]);
      // Collapse the vertex far below ground (a degenerate triangle draws nothing).
      a[i] = x0; a[i + 1] = y0 - 50; a[i + 2] = z0;
      changed++;
    }
    if (changed) pos.needsUpdate = true;
    h.applied = mesh;
    h.version = h.keys.size;
  }

  meshFrom(buf, pivot, q = null) {
    if (!buf.pos.length) return null;
    for (let i = 0; i < buf.pos.length; i += 3) { buf.pos[i] -= pivot[0]; buf.pos[i + 1] -= pivot[1]; buf.pos[i + 2] -= pivot[2]; }
    const geometry = buf.toGeometry();
    if (q) geometry.applyQuaternion(q.clone().invert());
    const mesh = new THREE.Mesh(geometry, this.material ?? this.dv.debrisMaterial);
    mesh.castShadow = true;
    mesh.name = 'fallen fixture';
    mesh.position.set(pivot[0], pivot[1], pivot[2]);
    this.dv.group.add(mesh);
    return mesh;
  }

  knockDown(f, entry, e) {
    // A leaning post that now goes over: the leaning copy goes, the falling one takes its place.
    if (f.leanMesh) {
      this.dv.group.remove(f.leanMesh);
      f.leanMesh.traverse?.((o) => o.geometry?.dispose());
      f.leanMesh = null;
    }
    const it = entry.item;
    const own = f.type === 'pole' ? { ...it, prev: null } : it;
    const whole = this.geometryOf(it);
    this.hide(entry.tile, whole, f.id);
    // What the street lights on its own goes with the post: lamp halos and their pools of light, signal lenses.
    if (f.type === 'light' || f.type === 'lot-light' || f.type === 'globe-light') this.view?.streetLights?.hide?.(f.x, f.z);
    if (f.type === 'signal') this.view?.trafficSignals?.hide?.(f.x, f.z);
    if (f.type === 'pole') {
      // The main line and a side street can share the same crossarm.
      for (const next of this.nextPoles.get(it) ?? []) {
        const withWires = this.geometryOf(next), bare = this.geometryOf({ ...next, prev: null });
        const keep = new Set();
        for (let i = 0; i < bare.pos.length; i += 3) keep.add(key3(bare.pos[i], bare.pos[i + 1], bare.pos[i + 2]));
        const wires = new GeoBuffer();
        for (let i = 0; i < withWires.pos.length; i += 3) {
          if (!keep.has(key3(withWires.pos[i], withWires.pos[i + 1], withWires.pos[i + 2]))) wires.pos.push(withWires.pos[i], withWires.pos[i + 1], withWires.pos[i + 2]);
        }
        const nextTile = [...this.items.values()].find(x => x.item === next)?.tile ?? entry.tile;
        this.hide(nextTile, wires, f.id);
      }
    }
    let geo = this.geometryOf(own);
    if (f.type === 'pole') geo = this.withLamps(it, geo, f.id);
    darkenLamps(geo);
    const g = this.world.heightAt(f.x, f.z);
    const height = f.type === 'fence' ? (f.height ?? 1.2) : f.height;
    const cx = f.x2 != null ? (f.x + f.x2) / 2 : f.x, cz = f.z2 != null ? (f.z + f.z2) / 2 : f.z;
    const pivot = [cx, g + height / 2, cz];
    const len = f.x2 != null ? Math.hypot(f.x2 - f.x, f.z2 - f.z) : 0;
    const yaw = f.x2 != null ? Math.atan2(-(f.z2 - f.z), f.x2 - f.x) : 0;
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
    const mesh = this.meshFrom(geo, pivot, q);
    if (!mesh) return;
    const dir = e.dir ?? [1, 0];
    const speed = Math.max(2, e.speed ?? 6);
    const hx = f.x2 != null ? len / 2 : Math.max(0.1, f.r);
    const mass = f.mass;
    // Snapped at the base and shoved along: it topples the way it was hit, ahead of the car rather than onto it
    // (the wires and the bumper riding under it both carry the top forward).
    const kick = Math.min(speed * (f.type === 'pole' || f.type === 'signal' ? 0.5 : 0.7), 9);
    const tip = Math.min(2.6, speed / Math.max(1, height) * 1.6);
    const axis = [dir[1], 0, -dir[0]]; // horizontal, perpendicular to the push: spinning about it carries the top toward dir
    const body = this.dv.physics.spawn({
      x: pivot[0], y: pivot[1] + 0.05, z: pivot[2], hx, hy: height / 2, hz: Math.max(0.08, f.x2 != null ? 0.05 : f.r),
      q: [q.x, q.y, q.z, q.w], mass, vx: dir[0] * kick, vy: f.type === 'mailbox' || f.type === 'sign' ? 1.5 : 0.3, vz: dir[1] * kick,
      wx: axis[0] * tip, wy: 0, wz: axis[2] * tip, friction: 0.7, restitution: 0.1, source: null,
      data: { fixture: f.id, keep: true },
    });
    if (!body) { mesh.visible = false; return; }
    mesh.quaternion.copy(q);
    const fallen = { fixture: f, mesh, body, item: it, top: height / 2 };
    if (f.type === 'pole') fallen.wires = this.wireMesh(it);
    this.fallen.push(fallen);
    if (f.type === 'hydrant') this.geyser(f.x, g + 0.3, f.z);
    this.dv.dust(f.x, g + 0.4, f.z, f.type === 'pole' ? 2 : 1, f.type === 'hydrant' ? 0.4 : 0.8, [0.44, 0.38, 0.31]);
    this.dv.sound([f.x, g + 1, f.z], 0.8, f.material === 'metal' ? 'metal' : 'timber');
    this.powerEffects(f, it, fallen, g);
    // Over the budget, the oldest of those well away from the camera goes first (not one lying in plain view).
    while (this.fallen.length > 40) {
      const cam = this.dv.roam?.camera?.position;
      let k = 0, far = -1;
      for (let i = 0; cam && i < this.fallen.length; i++) {
        const fx = this.fallen[i].fixture;
        const d = Math.hypot(fx.x - cam.x, fx.z - cam.z);
        if (d > far + 40) { far = d; k = i; }
      }
      const [old] = this.fallen.splice(k, 1);
      this.dispose(old);
    }
  }

  /**
   * Electricity: a utility pole's transformer can blow as it goes over and the wires it drags down arc where they
   * lie for several seconds; a street light or signal sparks at its base. Fences splinter.
   */
  powerEffects(f, it, fallen, g) {
    const fx = this.dv.effects;
    if (!fx) return;
    if (f.type === 'fence') {
      const cx = (f.x + f.x2) / 2, cz = (f.z + f.z2) / 2;
      fx.burst(cx, g + (f.height ?? 1.2) / 2, cz, { n: 12, kind: 'splinter', colors: [[0.55, 0.42, 0.28], [0.68, 0.56, 0.4]], dir: fallen.body ? [fallen.body.vx, fallen.body.vz] : null,
        speed: 2.5, up: 1.5, spread: 0.6, box: [Math.abs(f.x2 - f.x), 0.8, Math.abs(f.z2 - f.z)], scale: 0.7 });
      fx.play([cx, g + 0.6, cz], 'crack', 0.8);
      return;
    }
    if (f.type === 'pole') {
      if (it.transformer || Math.random() < 0.25) {
        const side = it.transformer === -1 ? -1 : 1;
        const h = it.heading ?? 0;
        fx.transformerPop(f.x + Math.cos(h) * 0.45 * side, g + Math.min(8, f.height * 0.8), f.z + Math.sin(h) * 0.45 * side);
      } else {
        fx.flash(f.x, g + f.height * 0.85, f.z, 2, 0.12, [0.65, 0.78, 1]);
        fx.spark(f.x, g + f.height * 0.85, f.z, { n: 24, speed: 5 });
      }
      const body = fallen.body, h = f.height * 0.46;
      // The live wires come down with the top of the pole: they arc where it lies.
      fx.arc({ point: (out) => {
        if (!body?.alive) return false;
        const [x, y, z, w] = body.q;
        out[0] = body.x + h * 2 * (x * y - w * z);
        out[1] = Math.max(body.y + h * (1 - 2 * (x * x + z * z)), this.world.heightAt(body.x, body.z) + 0.05);
        out[2] = body.z + h * 2 * (y * z + w * x);
        return true;
      } }, 7 + Math.random() * 5);
    } else if (f.type === 'light' || f.type === 'lot-light' || f.type === 'globe-light' || f.type === 'signal') {
      fx.flash(f.x, g + 0.5, f.z, 0.8, 0.1, [0.7, 0.82, 1]);
      fx.spark(f.x, g + 0.4, f.z, { n: 14, speed: 3.5, up: 1.5 });
      fx.play([f.x, g + 0.5, f.z], 'arc', 0.7);
    }
  }

  /**
   * The cobra heads bracketed to a pole go with it: out of their tile mesh (under the pole's id, so putting the pole
   * back puts them back), their light out, and their geometry added to the pole's.
   */
  withLamps(pole, geo, id = null) {
    const lamps = this.lamps.get(pole);
    if (!lamps?.length) return geo;
    const parts = [geo];
    for (const lamp of lamps) {
      const own = this.geometryOf(lamp);
      this.hide(this.lampTile.get(lamp), own, id);
      if (id != null) this.view?.streetLights?.hide?.(lamp.x, lamp.z);
      parts.push(this.geometryOf(lamp));
    }
    return GeoBuffer.merge(parts);
  }

  lean(f, entry) {
    if (f.leanMesh || f.type === 'fence') return;
    const it = entry.item;
    const own = f.type === 'pole' ? { ...it, prev: null } : it;
    this.hide(entry.tile, this.geometryOf(own));
    const g = this.world.heightAt(f.x, f.z);
    const mesh = this.meshFrom(f.type === 'pole' ? this.withLamps(it, this.geometryOf(own)) : this.geometryOf(own), [f.x, g, f.z]);
    if (!mesh) return;
    const axis = new THREE.Vector3(f.dir[1], 0, -f.dir[0]).normalize();
    mesh.quaternion.setFromAxisAngle(axis, -f.lean);
    f.leanMesh = mesh;
  }

  /** Wires from the neighbouring poles to the fallen one's crossarm, re-hung as it moves. */
  wireMesh(it) {
    const mesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: 0x1a1a1a, side: THREE.DoubleSide }));
    mesh.frustumCulled = false;
    mesh.name = 'downed wires';
    mesh.visible = false; // until they hang: drawn without a shape they would need a shader program of their own
    this.dv.group.add(mesh);
    return { mesh, ends: [it.prev, ...(this.nextPoles.get(it) ?? [])].filter(Boolean), last: null };
  }

  hangWires(fallen) {
    const { body, wires, item } = fallen;
    const ends = wires.ends;
    if (!ends.length) return;
    const R = body.R, top = fallen.top - 1.0;
    const tipX = body.x + R[1] * top, tipY = body.y + R[4] * top, tipZ = body.z + R[7] * top;
    if (wires.last && Math.hypot(wires.last[0] - tipX, wires.last[1] - tipY, wires.last[2] - tipZ) < 0.02) return;
    wires.last = [tipX, tipY, tipZ];
    const pos = [];
    const ground = (x, z) => this.world.heightAt(x, z);
    for (const p of ends) {
      for (const { x, y, z, across } of wireAnchors(p, ground, this.attachments)) {
        const a = [x, y, z];
        const b = [tipX + Math.cos(item.heading ?? 0) * across * Math.abs(R[4]), tipY, tipZ + Math.sin(item.heading ?? 0) * across * Math.abs(R[4])];
        const span = Math.hypot(b[0] - a[0], b[2] - a[2]);
        const sag = span * 0.05 + 0.5;
        const n = 10, w = 0.025, sx = (a[2] - b[2]) / (span || 1) * w / 2, sz = (b[0] - a[0]) / (span || 1) * w / 2;
        for (let i = 0; i < n; i++) {
          const P = (t) => {
            const y = a[1] + (b[1] - a[1]) * t - 4 * sag * t * (1 - t);
            const gy = this.world.heightAt(a[0] + (b[0] - a[0]) * t, a[2] + (b[2] - a[2]) * t) + 0.03;
            return [a[0] + (b[0] - a[0]) * t, Math.max(gy, y), a[2] + (b[2] - a[2]) * t];
          };
          const p0 = P(i / n), p1 = P((i + 1) / n);
          pos.push(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2], p1[0], p1[1] - w, p1[2],
            p0[0], p0[1], p0[2], p1[0], p1[1] - w, p1[2], p0[0], p0[1] - w, p0[2],
            // And one lying flat: on the ground the upright one is seen from its edge.
            p0[0] - sx, p0[1], p0[2] - sz, p1[0] - sx, p1[1], p1[2] - sz, p1[0] + sx, p1[1], p1[2] + sz,
            p0[0] - sx, p0[1], p0[2] - sz, p1[0] + sx, p1[1], p1[2] + sz, p0[0] + sx, p0[1], p0[2] + sz);
        }
      }
    }
    const geo = wires.mesh.geometry;
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.computeBoundingSphere();
    wires.mesh.visible = true;
  }

  // ---------- trees ----------

  fellTree(f, e) {
    if (this.trees.has(f.tree)) return;
    const t = this.world.trees, n = f.tree;
    const x = t[n * 5], z = t[n * 5 + 1], h = t[n * 5 + 2], cr = t[n * 5 + 3];
    const g = this.world.heightAt(x, z);
    const trunkR = 0.07 + 0.016 * h;
    // The tree's own model from the vegetation (veg-trees.js treeModel: hides the instance by record index), origin
    // at mid-trunk; a simple proxy when that hook is not there.
    let group = null;
    try { group = this.view?.trees?.treeModel?.(n, { origin: 'centre' }) ?? null; } catch { group = null; }
    if (group) {
      group.position.set(x, g + h / 2, z);
      group.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    } else {
      group = new THREE.Group();
      const bark = new THREE.Mesh(new THREE.CylinderGeometry(trunkR * 0.7, trunkR, h * 0.75, 7), this.dv.barkMaterial);
      bark.position.y = -h * 0.125;
      const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), this.dv.leafMaterial);
      crown.scale.set(Math.min(cr, h * 0.4), h * 0.32, Math.min(cr, h * 0.4));
      crown.position.y = h * 0.22;
      bark.castShadow = crown.castShadow = true;
      group.add(bark, crown);
      group.position.set(x, g + h / 2, z);
      group.userData.proxy = true;
    }
    this.dv.group.add(group);
    const dir = e.dir ?? [1, 0];
    const tip = Math.min(2.2, (e.speed ?? 6) / h * 1.2);
    const body = this.dv.physics.spawn({ x, y: g + h / 2 + 0.05, z, hx: Math.min(cr, h * 0.3), hy: h / 2, hz: Math.min(cr, h * 0.3),
      mass: f.mass, vx: dir[0] * 0.8, vy: 0, vz: dir[1] * 0.8, wx: dir[1] * tip, wz: -dir[0] * tip, friction: 0.9, restitution: 0.05,
      data: { fixture: f.id, keep: true } });
    const rec = { fixture: f, mesh: group, body, opening: { x, z, r: trunkR + 0.9 }, x, z };
    this.trees.set(n, rec);
    if (body) this.fallen.push({ fixture: f, mesh: group, body, top: h / 2 });
    this.treeVersion = -1;
    this.dv.dust(x, g + 0.5, z, 1, 0.6);
    const P = this.dv.roam?.combatFx?.outdoors;
    if (P) shakenLeaves(P, Math.random, x, g + h * 0.62, z, g, this.dv.roam.time, Math.min(cr, h * 0.4), h * 0.45, 70, LEAF);
    while (this.trees.size > TREE_LIMIT) {
      const [k, old] = this.trees.entries().next().value;
      this.trees.delete(k);
      old.mesh.visible = false;
    }
  }

  /** Keep felled trees out of the instanced forest after every refill (they are matched by position). */
  hideTrees() {
    if (!this.trees.size) return;
    // The vegetation hides felled trees itself (treeModel / hideTree); match instances only for proxies.
    if (this.view?.trees?.hideTree) {
      for (const [n, t] of this.trees) if (!t.hidden) { t.hidden = true; this.view.trees.hideTree(n); }
      return;
    }
    if (!this.treeMeshes) {
      this.treeMeshes = [];
      this.scene.traverse((o) => { if (o.isInstancedMesh && o.parent?.name === 'trees') this.treeMeshes.push(o); });
    }
    const version = this.treeMeshes.reduce((s, m) => s + m.instanceMatrix.version, 0);
    if (version === this.treeVersion) return;
    for (const m of this.treeMeshes) {
      const a = m.instanceMatrix.array;
      let changed = false;
      for (let i = 0; i < m.count; i++) {
        const x = a[i * 16 + 12], z = a[i * 16 + 14];
        for (const t of this.trees.values()) {
          if (Math.abs(x - t.x) < 0.02 && Math.abs(z - t.z) < 0.02) {
            for (let k = 0; k < 16; k++) a[i * 16 + k] = 0;
            changed = true;
          }
        }
      }
      if (changed) { m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.needsUpdate = true; }
    }
    this.treeVersion = this.treeMeshes.reduce((s, m) => s + m.instanceMatrix.version, 0);
  }

  // ---------- water ----------

  geyser(x, y, z) {
    this.water.push({ x, y, z, time: 0, spill: 0 });
    while (this.water.length > 3) this.water.shift();
  }

  stepWater(dt) {
    const P = this.dv.roam?.combatFx?.outdoors, eye = this.dv.roam?.camera?.position;
    for (const w of this.water) {
      w.time += dt;
      if (!P || (eye && Math.hypot(eye.x - w.x, eye.z - w.z) > 260)) continue;
      hydrantJet(P, Math.random, w.x, w.y, w.z, this.world.heightAt(w.x, w.z), this.dv.roam.time, dt, w.time < 40 ? 1 : Math.max(0, 1 - (w.time - 40) / 8));
    }
    if (this.water[0].time >= 48) this.water.shift();
  }

  // ---------- per frame ----------

  update(dt, time) {
    for (const fl of this.fallen) {
      const b = fl.body;
      if (!b?.alive) continue;
      if (b.asleep && fl.still) continue;
      fl.mesh.position.set(b.x, b.y, b.z);
      fl.mesh.quaternion.set(b.q[0], b.q[1], b.q[2], b.q[3]);
      fl.still = b.asleep;
      if (fl.wires) this.hangWires(fl);
    }
    if (this.water.length) this.stepWater(dt);
    this.barge(dt, time);
    if (time > this.checkAt) {
      this.checkAt = time + 0.5;
      for (const tile of this.hidden.keys()) this.applyHides(tile);
    }
    this.hideTrees();
    if (this.water.length || this.rushing) this.hearWater();
  }

  /** The nearest jet is heard, up to 70 m away. */
  hearWater() {
    const sound = this.dv.roam?.game?.sound, cam = this.dv.roam?.camera?.position;
    if (!sound?.gush || !cam) return;
    let level = 0, side = 0;
    for (const w of this.water) {
      const dx = w.x - cam.x, dz = w.z - cam.z, d = Math.hypot(dx, w.y + 2 - cam.y, dz), near = Math.max(0, 1 - d / 70) ** 2 * Math.min(1, (48 - w.time) / 8);
      if (near > level) { const yaw = this.dv.roam.cam?.yaw ?? 0; level = near; side = (dx * Math.cos(yaw) + dz * Math.sin(yaw)) / Math.max(6, d); }
    }
    this.rushing = level > 0;
    sound.gush(level, side);
  }

  dispose(fl) {
    this.dv.group.remove(fl.mesh);
    fl.mesh.traverse?.((o) => o.geometry?.dispose());
    if (fl.wires) { this.dv.group.remove(fl.wires.mesh); fl.wires.mesh.geometry.dispose(); fl.wires.mesh.material.dispose(); }
    if (fl.body?.alive) this.dv.physics.remove(fl.body, 'expired');
  }
}
