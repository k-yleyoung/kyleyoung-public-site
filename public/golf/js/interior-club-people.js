// The night club's guests, staff and stage performers on the townspeople's own bodies and looks
// (people.js, drawn into the interior's people batch with its faces, hair, hands and clothes), in
// place of the venues' rigid rigs. The rigs' modules keep their roles: night-patrons.js places the
// guests (it is no longer posed or drawn) and revue.js runs the stage routine each frame, whose pose
// (hips, spine, head, ankles and hands, pole grips included) is solved here onto the people.js
// skeleton through its `ringPose` hook. So:
// - the booth guests sit with a drink, talk with their partner, watch the stage and cheer;
// - the bartender shakes and pours; the DJ works the decks with an ear to the headphones;
// - the two dance-floor guests dance to the beat (people.js 'dance');
// - the performers dance their routine, run backstage and walk back (the gait), fall;
// and when the room reacts (interior-panic.js) everyone takes the reactions the shops' visitors take
// (InteriorFray.view). Everyone here is an adult; who is a woman or a man follows the venue's cast.
import * as THREE from 'three';
import { physique } from './npc-wardrobe.js';
import { streetSeed } from './street-gestures.js';
import { hairColour } from './appearance.js';
import { solveLeg, HIP_Y, HIP_X, ANKLE_Y } from './person-gait.js';
import { UPPER_ARM } from './person-shapes.js';

const TAU = Math.PI * 2;
const SEAT = 0.47; // booth cushion (night-patrons.js SEAT_TOP)
const FORE = 0.29; // elbow to the middle of the hand (people.js forearm and hand)
const SHOULDER_Y = 0.49, SHOULDER_X = 0.19; // people.js torso joint to shoulder (civilian breadth)
const REVUE = { shoulderX: 0.175, shoulderY: 0.385, hipX: 0.09, hipDrop: 0.05, ankle: 0.1 }; // revue.js rig
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
const wrap = (a) => a - TAU * Math.floor((a + Math.PI) / TAU);

// Club colours by venue (night-patrons.js themes): tops for the guests and staff.
const THEMES = {
  rail: { a: 0x7a1426, b: 0xc9a45a, c: 0x2a0f14, d: 0xe8dcc4, e: 0x5b2a1e, f: 0x3d0d1a },
  glow: { a: 0x6a2bd9, b: 0x19c9d8, c: 0x14121f, d: 0xf2f0fa, e: 0xe0268f, f: 0x2b2350 },
  gilt: { a: 0x145c3a, b: 0xd9b45a, c: 0x2a2114, d: 0xf5e6c0, e: 0x7a5a1e, f: 0x0b2a1e },
};
// The cast in night-patrons.js order: eight booth guests in couples (she, he), the bartender, the DJ,
// the two on the dance floor. skin and hair: people.js LOOKS indices; top: a theme key.
const PATRONS = [
  { female: true, skin: 2, hair: 0, top: 'a' }, { female: false, skin: 4, hair: 0, top: 'c' },
  { female: true, skin: 2, hair: 1, top: 'e' }, { female: false, skin: 1, hair: 4, top: 'd' },
  { female: true, skin: 0, hair: 0, top: 'b' }, { female: false, skin: 5, hair: 0, top: 'f' },
  { female: true, skin: 3, hair: 1, top: 'a' }, { female: false, skin: 1, hair: 2, top: 'b' },
  { female: false, skin: 3, hair: 0, top: 'd' }, { female: true, skin: 2, hair: 0, top: 'c' },
  { female: true, skin: 3, hair: 1, top: 'e' }, { female: false, skin: 1, hair: 1, top: 'b' },
];
// Stage costumes by venue (revue.js): skin, hair and the costume's colour.
const PERFORMERS = {
  rail: [{ skin: 1, hair: 2, tint: 0x8e0f1c }, { skin: 3, hair: 0, tint: 0xc9a46a }, { skin: 0, hair: 0, tint: 0x0f4a34 }],
  glow: [{ skin: 4, hair: 3, tint: 0x5b1fa8 }, { skin: 0, hair: 3, tint: 0xe0208a }, { skin: 2, hair: 0, tint: 0x0fb4d0 }],
  gilt: [{ skin: 3, hair: 1, tint: 0x145c3a }, { skin: 1, hair: 0, tint: 0xd9b45a }, { skin: 0, hair: 2, tint: 0x2a2114 }],
};

/**
 * A townsperson id whose body (npc-wardrobe.js physique) is a woman or a man as cast; `older` for
 * grey hair. Deterministic: the first match from `base`.
 */
export function castId(base, female, older = false) {
  const out = {};
  for (let id = base; id < base + 400; id++) if (physique(streetSeed(id), older, out).female === female) return { id, body: out };
  return { id: base, body: physique(streetSeed(base), older, out) };
}

const _m = new THREE.Matrix4(), _inv = new THREE.Matrix4(), _v = new THREE.Vector3(), _w = new THREE.Vector3();

/**
 * Two-bone arm onto a people.js pose: `v` from the shoulder to the hand in torso space (x right, y up,
 * -z ahead). The arm joint there is Euler XYZ (pitch outside, roll inside) and the elbow bends about
 * the upper arm's own x, so the hand lies at (U + F cos e) d1 + F sin e b, with d1 the upper arm and b
 * (0, sin pitch, -cos pitch) the way the elbow folds; solved exactly for pitch, roll and e.
 */
export function reach(p, side, vx, vy, vz) {
  const U = UPPER_ARM, F = FORE;
  const len = Math.hypot(vx, vy, vz) || 1e-4;
  let d = clamp(len, Math.abs(U - F) + 0.02, U + F - 0.002);
  let lead = Math.acos(clamp((U * U + d * d - F * F) / (2 * U * d), -1, 1));
  const out = Math.abs(vx) / len;
  if (out > Math.cos(lead)) {
    // Out to the side further than this elbow can fold: straighten the arm along the right line.
    lead = Math.acos(clamp(out, 0, 1));
    const sl = Math.sin(lead);
    d = U * Math.cos(lead) + Math.sqrt(Math.max(0, F * F - U * U * sl * sl));
  }
  const bend = Math.PI - Math.acos(clamp((U * U + F * F - d * d) / (2 * U * F), -1, 1));
  const cl = Math.cos(lead), sl = Math.sin(lead);
  const roll = Math.asin(clamp(vx / len / Math.max(cl, 1e-3), -1, 1));
  const A = cl * Math.cos(roll);
  const arm = side ? p.armR : p.armL;
  arm[0] = wrap(Math.atan2(vz, vy) - Math.atan2(-sl, -A)); arm[1] = roll;
  if (side) p.elbowR = bend; else p.elbowL = bend;
}

/** The booth's low cushion: knees over the feet. */
function boothLegs(p) {
  p.legL[0] = 1.42; p.legR[0] = 1.42; p.legL[1] = -0.07; p.legR[1] = 0.07; p.kneeL = 1.36; p.kneeR = 1.36;
}

/**
 * The revue performer's pose this frame (revue.js `pf.pose` and its hips and spine nodes) solved onto
 * a people.js pose. `s` is the performer's scale in the rig, `k` the body's own.
 */
export function revuePose(p, pf, s, k, breadth = 1) {
  const o = pf.pose;
  const f = s / k;
  // Hips: height, then the spine and head (mirrored: the rig faces +z, people face -z).
  p.bodyY = (o[3] - REVUE.hipDrop) * f - HIP_Y;
  p.bodyRx = 0;
  p.torsoRx = -o[5]; p.torsoRy = o[7]; p.roll = -o[6];
  p.headRx = -o[8]; p.headRy = o[9]; p.headRoll = -o[10];
  // Legs to the ankle targets, in the hips' own frame.
  const yaw = o[2] + o[4], c = Math.cos(yaw), sn = Math.sin(yaw);
  for (let i = 0; i < 2; i++) {
    const j = 11 + i * 5, tx = o[j] - o[0], tz = o[j + 2] - o[1];
    const lx = c * tx - sn * tz, lz = sn * tx + c * tz;
    const foot = p.feet[i];
    foot.x = -lx * f + (i ? -HIP_X : HIP_X);
    foot.forward = lz * f;
    foot.y = (o[j + 1] - REVUE.ankle) * f + ANKLE_Y;
    foot.shoePitch = -o[j + 3];
    solveLeg(foot, HIP_Y + p.bodyY);
    const leg = i ? p.legR : p.legL;
    leg[0] = foot.thigh; leg[1] = foot.roll;
    if (i) p.kneeR = foot.knee; else p.kneeL = foot.knee;
  }
  // Arms: each hand where the routine puts it (on the pole, or free), from the shoulder.
  pf.hips.updateMatrix(); pf.spine.updateMatrix();
  _m.multiplyMatrices(pf.hips.matrix, pf.spine.matrix);
  _inv.copy(_m).invert();
  for (let i = 0; i < 2; i++) {
    const j = 21 + i * 5, w = o[j + 3];
    _v.set(o[j], o[j + 1], o[j + 2]).applyMatrix4(_inv);
    _w.set(o[j], o[j + 1], o[j + 2]);
    _v.lerp(_w, 1 - w);
    const sx = i ? -1 : 1;
    const vx = (_v.x - sx * REVUE.shoulderX) * f, vy = (_v.y - REVUE.shoulderY) * f, vz = _v.z * f;
    // Mirror into the people frame; then from that body's own shoulder.
    reach(p, i, -vx - (i ? 1 : -1) * (SHOULDER_X * breadth - REVUE.shoulderX * f), vy, -vz);
  }
}

/** Booth guest: seated with a drink, talking, watching, cheering. */
function seatedPose(p, e, t, beat, tip) {
  const ph = e.phase;
  const talk = smooth(0.05, 0.6, Math.sin(t * 0.21 + ph * 3.1));
  const cheer = Math.max(0.75 * smooth(0.6, 0.95, Math.sin(t * 0.17 + ph * 5)), smooth(0.12, 0.55, tip * (0.75 + 0.25 * Math.sin(ph * 7))));
  const sip = smooth(0.8, 0.97, Math.sin(t * 0.31 + ph * 2.3)) * (1 - cheer);
  boothLegs(p);
  p.torsoRx = 0.05 - 0.06 * talk + 0.04 * cheer;
  const look = mix(e.stageLook, e.partnerLook, talk);
  p.torsoRy = look * 0.2;
  p.headRy = look * 0.6;
  p.headRx = -0.04 - 0.2 * sip + 0.05 * Math.sin(t * 5.3 + ph) * talk + 0.035 * Math.sin(beat * TAU) * (1 - talk);
  // The drink: in the lap, raised to the mouth now and then.
  const d = e.drinkRight;
  const da = d ? p.armR : p.armL;
  da[0] = 0.55 + 0.75 * sip; da[1] = (d ? 1 : -1) * (0.12 + 0.1 * sip);
  if (d) p.elbowR = 1.25 + 0.85 * sip; else p.elbowL = 1.25 + 0.85 * sip;
  // The other hand talks, rests, or goes up for a cheer.
  const g = Math.sin(t * 3.3 + ph), pump = 0.18 * Math.sin(beat * TAU);
  const fa = d ? p.armL : p.armR;
  fa[0] = mix(mix(0.35, 0.55 + 0.15 * g, talk), 2.7 + pump, cheer);
  fa[1] = (d ? -1 : 1) * mix(0.1 + 0.12 * talk, 0.3, cheer);
  const fe = mix(mix(0.85, 1.3 + 0.3 * g, talk), 0.35 - pump, cheer);
  if (d) p.elbowL = fe; else p.elbowR = fe;
}

/** The bartender: a shaker worked at the chest, then a pour over the bar. */
function bartenderPose(p, e, t) {
  const u = ((t + e.phase) % 9) / 9;
  const shake = smooth(0.02, 0.1, u) * (1 - smooth(0.45, 0.55, u)), pour = smooth(0.48, 0.58, u) * (1 - smooth(0.78, 0.9, u));
  const osc = Math.sin(t * TAU * 3.2) * shake;
  p.torsoRx = -0.04 - 0.12 * pour;
  p.headRx = 0.05 + 0.14 * pour;
  p.headRy = mix(0.15 * Math.sin(t * 0.23), -0.15, shake);
  p.armR[0] = mix(mix(0.35, 1.0 + 0.25 * osc, shake), 1.15, pour); p.armR[1] = mix(0.12, 0.1, shake);
  p.elbowR = mix(mix(0.5, 1.75 + 0.25 * osc, shake), 0.45, pour);
  p.armL[0] = mix(mix(0.35, 0.95 + 0.25 * osc, shake), 0.55, pour); p.armL[1] = mix(-0.12, -0.25, shake);
  p.elbowL = mix(mix(0.5, 1.85 + 0.25 * osc, shake), 0.9, pour);
}

/** The DJ: a hand on the decks, the other to the headphones for a cue, nodding to the beat. */
function djPose(p, e, t, beat) {
  const b = beat * TAU, cue = smooth(0.55, 0.9, Math.sin(t * 0.37 + 1)), scratch = smooth(0.2, 0.7, Math.sin(t * 0.29 + 2.2));
  p.torsoRx = -0.16;
  p.headRx = 0.02 + 0.13 * Math.max(0, Math.cos(b));
  p.headRy = mix(0.1 * Math.sin(t * 0.6), 0.25, cue);
  p.headRoll = mix(0, -0.25, cue);
  p.armR[0] = 0.85 + 0.06 * Math.sin(t * 9.5) * scratch; p.armR[1] = 0.14 + 0.08 * Math.sin(t * 2.3);
  p.elbowR = 0.45 + 0.07 * Math.sin(t * 9.5 + 1) * scratch;
  p.armL[0] = mix(0.85, 0.55, cue); p.armL[1] = mix(-0.12, -1.25, cue);
  p.elbowL = mix(0.4, 2.35, cue);
}

export class ClubPeople {
  /**
   * @param {object} club InteriorFray's club state: `rig` (night-patrons.js), `revue` (revue.js), `people`
   *   (their crowd persons, interior-panic.js), `venue` ('rail' | 'glow' | 'gilt')
   * @param {object} env the interior's env (floorAt)
   */
  constructor(club, env) {
    this.club = club;
    this.env = env;
    this.beat = 0; this.t = 0; this.tip = 0;
    const theme = THEMES[club.venue] ?? THEMES.rail;
    this.cast = [];
    const chars = club.rig?.characters ?? [];
    const stage = [0, -6.3];
    for (const q of club.people) {
      if (q.pf) {
        const i = this.cast.filter((e) => e.pf).length;
        const look = (PERFORMERS[club.venue] ?? PERFORMERS.rail)[i % 3];
        const { id, body } = castId(7_710_000 + i * 997, true);
        const e = { q, pf: q.pf, k: body.k, breadth: body.breadth, s: q.pf.root.scale.x || 1 };
        const pf = q.pf;
        e.desc = { id, civilian: true, pack: false, tint: look.tint, look: [look.skin, 6, 1, look.hair], x: 0, y: 0, z: 0, heading: 0,
          anim: 'dance', danceBeat: 0, t: 0, ringPose: (p) => revuePose(p, pf, e.s, e.k, e.breadth) };
        this.cast.push(e);
        continue;
      }
      const n = q.rig, ch = chars[n], cast = PATRONS[n] ?? PATRONS[0];
      if (!ch) continue;
      const older = (ch.age ?? 30) >= 50;
      const hair = older ? 4 : cast.hair;
      const { id } = castId(7_700_000 + n * 1013, cast.female, hairColour(hair) === 4);
      const [hx, hz] = ch.home ?? [q.x, q.z];
      const e = { q, role: ch.role, phase: n * 1.37 + 0.4, drinkRight: n % 2 === 1, stageLook: 0, partnerLook: 0, home: [hx, hz] };
      const heading = q.heading;
      if (ch.role === 'guest') {
        // Facing the aisle; the partner beside them and the stage ahead to one side.
        const partner = chars[n ^ 1]?.home ?? [hx, hz];
        e.partnerLook = clamp(wrap(Math.atan2(partner[0] - hx, -(partner[1] - hz)) - heading), -1.2, 1.2);
        e.stageLook = clamp(wrap(Math.atan2(stage[0] - hx, -(stage[1] - hz)) - heading), -1.15, 1.15);
      }
      const desc = { id, civilian: true, pack: false, tint: theme[cast.top] ?? theme.a, look: [cast.skin, 2, 1, hair], x: hx, y: 0, z: hz, heading, t: 0,
        floorAt: env?.floorAt, anim: 'stand' };
      if (ch.role === 'guest') {
        desc.anim = 'sit'; desc.y = SEAT; desc.floorAt = undefined;
        desc.ringPose = (p) => seatedPose(p, e, this.t, this.beat, this.tip);
        e.seatedFright = (p) => { boothLegs(p); q.ringPose?.(p); }; // ducking or hands up where they sit
      }
      else if (ch.role === 'bartender') desc.ringPose = (p) => bartenderPose(p, e, this.t);
      else if (ch.role === 'dj') desc.ringPose = (p) => djPose(p, e, this.t, this.beat);
      else { desc.anim = 'dance'; desc.danceBeat = 0; e.offset = n % 2 ? 0.5 : 0; }
      e.desc = desc;
      this.cast.push(e);
    }
    this.hideRigs();
  }

  /** The rigid rigs are no longer drawn (their modules still place the guests and run the routine). */
  hideRigs() {
    const { rig, revue } = this.club;
    if (rig?.group) rig.group.visible = false;
    for (const pf of revue?.performers ?? []) if (pf.hips) pf.hips.visible = false;
  }

  /**
   * Draw everyone this frame.
   * @param {object} ip the interior's people batch
   * @param {(q: object, s: object) => object} view InteriorFray.view: the reaction applied to a descriptor
   * @param {{t: number, beat: number, tip: number, frozen: boolean}} clock the night's clock (held when the music stops)
   * @param {(q: object) => object} hurt a wound's pose (gore-pose.js), or undefined
   */
  draw(ip, view, clock, hurt) {
    this.t = clock.t; this.beat = clock.beat; this.tip = clock.tip;
    const still = clock.frozen;
    for (const e of this.cast) {
      const q = e.q, s = e.desc;
      if (q.state === 'gone') continue;
      s.t = clock.time;
      s.hurt = hurt(q);
      if (e.pf) { this.performer(ip, e, view); continue; }
      const calm = q.state === 'calm' && !q.away && !q.pose && !q.prevPose && !q.stagger;
      if (s.anim === 'dance') s.danceBeat = still ? 0 : this.beat + e.offset;
      if (calm) {
        s.x = e.home[0]; s.z = e.home[1]; s.heading = q.heading;
        ip.add(s);
        continue;
      }
      const v = view(q, s);
      if (v.anim === 'dance' || v.anim === 'stand') v.anim = 'idle';
      if (e.seatedFright && q.seated && v.anim === 'idle') {
        // Still on the cushion: ducking or with the hands up where they sit.
        v.anim = 'sit'; v.y = SEAT; v.floorAt = undefined; v.ringPose = e.seatedFright;
      } else { v.y = 0; v.floorAt = this.env?.floorAt; } // up out of the booth to run, or fallen
      ip.add(v);
    }
  }

  /** The rigs back as they were (the fray is gone and the room is drawn as before). */
  restore() {
    const { rig, revue } = this.club;
    if (rig?.group) rig.group.visible = true;
    for (const pf of revue?.performers ?? []) if (pf.hips) pf.hips.visible = true;
  }

  performer(ip, e, view) {
    const q = e.q, s = e.desc, pf = e.pf, root = pf.root;
    // The worn outer layer goes with the rig; one tossed onto the stage stays there.
    const L = pf.layer;
    if (L) L.visible = L.visible && !q.away && q.state !== 'down' && L.matrix.elements[13] < 0.35;
    if (q.state === 'calm' && !q.away && !q.pose && !q.prevPose) {
      const o = pf.pose, c = Math.cos(root.rotation.y), sn = Math.sin(root.rotation.y), k = e.s;
      s.x = root.position.x + (c * o[0] + sn * o[1]) * k;
      s.z = root.position.z + (-sn * o[0] + c * o[1]) * k;
      s.y = root.position.y;
      s.heading = wrap(Math.PI - (root.rotation.y + o[2] + o[4]));
      s.anim = 'dance'; s.danceBeat = 0;
      ip.add(s);
      return;
    }
    // Running for the door, walking back, ducking at the pole, or down on the boards.
    const v = view(q, s);
    v.y = q.rest?.y ?? root.position.y;
    v.floorAt = undefined;
    if (v.anim === 'dance') v.anim = 'idle';
    ip.add(v);
  }
}
