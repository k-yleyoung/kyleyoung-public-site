// Other players inside the same building and floor: their avatars, walking, holding and aiming
// their guns, firing and throwing punches, with a name tag. Fed by the live 'in-pos', 'in-fire' and
// 'in-blow' events (interior-wire.js) that interior-fray.js checks; drawn into the interior's
// people batch by InteriorFray.frame. Positions arrive a few times a second and are smoothed and
// carried forward between updates. Each drawn player has a body (`g.body`) the local player's shots
// and swings can strike (interior-fray.js reports the hit; their client checks it, interior-pvp.js).
// A player killed inside is left lying where they fell for a while after they have left.
import * as THREE from 'three';
import * as combat from './combat.js';
import { PUNCH_SECONDS } from './street-encounters.js';
import { buildingKey, floorKey } from './interior-wire.js';

export const GUESTS = Object.freeze({
  stale: 3, // seconds without news before a player is no longer drawn
  carry: 0.3, // seconds a position is carried forward along its velocity
  maxSpeed: 9,
  snap: 2.5, // metres off before the avatar jumps instead of sliding
  follow: 12,
  turn: 14,
  max: 6, // drawn at once, nearest first
  tag: 2.08,
  corpse: 9, // seconds a player killed inside stays lying there
});

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const wrap = (a) => a - Math.PI * 2 * Math.floor((a + Math.PI) / (Math.PI * 2));

/** What is known of each remote player inside a building, keyed by roam-net's remote record. */
const known = new WeakMap();

function entry(remote) {
  let g = known.get(remote);
  if (!g) {
    g = { building: null, floor: 0, at: null, v: [0, 0], heardAt: -Infinity, anim: 'idle', weapon: null, aiming: false,
      reloading: false, reloadAt: -Infinity, guard: false, guardAt: -Infinity, punchAt: -Infinity, leftHand: false, firedAt: -Infinity,
      drawn: null };
    known.set(remote, g);
  }
  return g;
}

/** A place heard from a remote player (from any of the three events). */
function place(g, building, floor, at, time) {
  if (!at) return;
  const same = g.at && g.building === building && g.floor === floor;
  const dt = time - g.heardAt;
  if (same && dt > 0.04 && dt < 1.5) {
    g.v[0] = clamp((at[0] - g.at[0]) / dt, -GUESTS.maxSpeed, GUESTS.maxSpeed);
    g.v[1] = clamp((at[2] - g.at[2]) / dt, -GUESTS.maxSpeed, GUESTS.maxSpeed);
  } else { g.v[0] = 0; g.v[1] = 0; }
  if (!same) g.drawn = null;
  g.building = building; g.floor = floor; g.at = at; g.heardAt = time;
}

/** A checked presence (readIndoorPresence) from `remote`. */
export function hearPresence(remote, p, time) {
  const g = entry(remote);
  place(g, p.building, p.floor, p.at, time);
  g.anim = p.anim;
  if (p.reloading && !g.reloading) g.reloadAt = time;
  g.weapon = p.weapon; g.aiming = p.aiming; g.reloading = p.reloading;
  if (p.guard && !g.guard) g.guardAt = time;
  g.guard = p.guard;
  return g;
}

/** A checked shot (readIndoorShot): the shooter turns to it with the gun out and kicks. */
export function hearShot(remote, shot, time) {
  const g = entry(remote);
  const end = shot.ends[0];
  const heading = Math.atan2(end[0] - shot.origin[0], -(end[2] - shot.origin[2]));
  place(g, shot.building, shot.floor, shot.at ? [shot.at[0], shot.at[1], shot.at[2], heading] : g.at && g.building === shot.building
    ? [g.at[0], g.at[1], g.at[2], heading] : null, time);
  g.weapon = shot.weapon; g.reloading = false; g.firedAt = time;
  return g;
}

/** A checked blow (readIndoorBlow): a punch or a swing with the guard up. */
export function hearBlow(remote, blow, time) {
  const g = entry(remote);
  place(g, blow.building, blow.floor, blow.at, time);
  if (time - g.punchAt > 1.25) g.guardAt = time;
  g.leftHand = time - g.punchAt < 0.88 && !g.leftHand;
  g.punchAt = time;
  g.weapon = blow.weapon === 'fist' ? null : blow.weapon;
  return g;
}

/** What is known of a remote player inside, or null. */
export function guestOf(remote) {
  return known.get(remote) ?? null;
}

/** The remote players inside one interior floor, drawn into its people batch. */
export class InteriorGuests {
  /** @param {object} r the Roam @param {THREE.Object3D} group the interior's group */
  constructor(r, group) {
    this.r = r;
    this.group = group;
    this.tags = new Map();
    this.list = [];
    this.count = 0;
    this.desc = new Map();
    this.used = new Set();
  }

  /** The remote players to draw this frame: same building and floor, recently heard, nearest first. */
  gather(building, floor) {
    const r = this.r, net = r.net, list = this.list, t = r.time;
    list.length = 0;
    if (!net?.remote || building == null) return list;
    const a = r.avatar;
    for (const remote of net.remote.values()) {
      const g = known.get(remote);
      const down = g?.anim === 'down';
      if (!g || !remote.connected || g.building !== building || g.floor !== floor || !g.at || t - g.heardAt > (down ? GUESTS.corpse : GUESTS.stale)) continue;
      if (remote.state && remote.state.mode !== 3 && !down) continue; // they went back outside (a body stays a while)
      g.remote = remote;
      g.dist = Math.hypot(g.at[0] - a.x, g.at[2] - a.z);
      list.push(g);
    }
    list.sort((x, y) => x.dist - y.dist);
    if (list.length > GUESTS.max) list.length = GUESTS.max;
    return list;
  }

  /**
   * Draw them. `reserve` people-batch slots were kept free for them (interior-fray.js).
   * @param {object} ip the interior people batch
   * @param {object} inside roam.inside
   * @param {number} dt seconds since the last frame (0 when paused)
   */
  draw(ip, inside, dt) {
    const r = this.r, t = r.time;
    const list = this.gather(buildingKey(inside.b?.id), floorKey(inside.layout?.floor ?? 0) ?? 0);
    const used = this.used;
    used.clear();
    for (const g of list) {
      const remote = g.remote, id = 'remote:' + remote.id;
      used.add(id);
      const ahead = clamp(t - g.heardAt, 0, GUESTS.carry);
      const moving = g.anim === 'walk' || g.anim === 'run';
      const tx = g.at[0] + (moving ? g.v[0] * ahead : 0), tz = g.at[2] + (moving ? g.v[1] * ahead : 0);
      let d = g.drawn;
      if (!d || Math.hypot(d.x - tx, d.z - tz) > GUESTS.snap) d = g.drawn = { x: tx, y: g.at[1], z: tz, heading: g.at[3] };
      else if (dt > 0) {
        const k = 1 - Math.exp(-GUESTS.follow * dt);
        d.x += (tx - d.x) * k; d.z += (tz - d.z) * k; d.y += (g.at[1] - d.y) * k;
        d.heading = wrap(d.heading + wrap(g.at[3] - d.heading) * (1 - Math.exp(-GUESTS.turn * dt)));
      }
      const b = g.body ??= { id: 'player:' + remote.id, guest: g, x: 0, y: 0, z: 0, heading: 0, state: 'calm', seated: false };
      b.x = d.x; b.y = d.y; b.z = d.z; b.heading = d.heading;
      b.state = g.anim === 'down' ? 'down' : 'calm'; b.seated = g.anim === 'sit';
      const fired = t - g.firedAt;
      const weapon = g.weapon && (g.anim !== 'swim' && g.anim !== 'sit' && g.anim !== 'down') ? g.weapon : null;
      const w = weapon ? combat.WEAPONS?.[weapon] : null;
      const punching = !weapon && t - g.punchAt < 1.35;
      let s = this.desc.get(id);
      if (!s) { s = {}; this.desc.set(id, s); }
      for (const k in s) delete s[k];
      Object.assign(s, remote.wardrobe ?? null);
      s.id = id; s.look = remote.look; s.x = d.x; s.y = d.y; s.z = d.z; s.heading = d.heading;
      s.anim = g.anim;
      if (g.anim === 'dance') s.danceBeat = inside.night?.beat ?? t;
      s.t = t + (remote.seat ?? 0) * 0.41;
      s.floorAt = inside.env?.floorAt;
      s.weapon = weapon;
      s.pitch = weapon && fired < 0.16 ? 0.22 * (1 - fired / 0.16) : 0;
      s.reloadProgress = weapon && g.reloading ? clamp((t - g.reloadAt) / (w?.reload || 1.5), 0, 1) : 0;
      s.guard = !weapon && (g.guard || punching) ? clamp((t - g.guardAt) / 0.12, 0, 1) * (g.guard ? 1 : clamp((1.35 - (t - g.punchAt)) / 0.45, 0, 1)) : 0;
      s.leftHand = g.leftHand;
      s.punch = !weapon ? (t - g.punchAt) / PUNCH_SECONDS : 1;
      ip.add(s);
      if (g.anim !== 'down') this.tag(remote, d, used);
      else { const e = this.tags.get(id); if (e) e.sprite.visible = false; } // no name over a body
    }
    this.count = list.length;
    for (const [id, e] of this.tags) {
      if (!used.has(id)) e.sprite.visible = false;
    }
    if (this.desc.size > 24) for (const id of this.desc.keys()) if (!used.has(id)) this.desc.delete(id);
  }

  /** A name tag over the player's head, as outside (hud-net.js NameTags). */
  tag(remote, d, used) {
    const id = 'remote:' + remote.id;
    const name = String(remote.name ?? 'Player').slice(0, 24), color = typeof remote.color === 'string' ? remote.color : '#7fc4ff';
    const key = `${name}|${color}`;
    let e = this.tags.get(id);
    if (e && e.key !== key) { this.drop(id); e = null; }
    if (!e) {
      const sprite = makeTag(name, color);
      if (!sprite) return;
      e = { key, sprite };
      this.tags.set(id, e);
      this.group.add(sprite);
    }
    e.sprite.visible = true;
    e.sprite.position.set(d.x, d.y + GUESTS.tag, d.z);
    used.add(id);
  }

  drop(id) {
    const e = this.tags.get(id);
    if (!e) return;
    e.sprite.removeFromParent();
    e.sprite.material.map?.dispose();
    e.sprite.material.dispose();
    this.tags.delete(id);
  }

  dispose() {
    for (const id of [...this.tags.keys()]) this.drop(id);
    this.desc.clear();
    this.list.length = 0;
    this.count = 0;
  }
}

function makeTag(name, color) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const g = c.getContext('2d');
  if (!g) return null;
  g.font = '600 30px system-ui, -apple-system, Segoe UI, sans-serif';
  const w = Math.min(244, g.measureText(name).width + 34);
  const x0 = (256 - w) / 2;
  g.fillStyle = 'rgba(13, 15, 18, 0.72)';
  g.beginPath();
  if (typeof g.roundRect === 'function') g.roundRect(x0, 10, w, 44, 22); else g.rect(x0, 10, w, 44);
  g.fill();
  g.fillStyle = color;
  g.beginPath();
  g.arc(x0 + 18, 32, 6, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#f4f1ea';
  g.textBaseline = 'middle';
  g.fillText(name, x0 + 30, 33, w - 40);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  sprite.name = 'Player name';
  sprite.scale.set(0.96, 0.24, 1); // a room's width away, not a street's
  sprite.renderOrder = 10;
  return sprite;
}
