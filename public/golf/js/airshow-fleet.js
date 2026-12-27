// The aircraft of the field as models: N5807R, the visiting air-show fleet and the traffic overhead. Metres, the origin on
// the pavement, nose toward -z. The shapes come from aircraft-designs.js in three levels of detail, built once per type and
// shared by every copy (parked, flown, traffic, wrecks); the far one is made on the spot, the finer ones by a worker while
// the game runs on. An aircraft is two draws (skin, and glass with lamps and turning propellers); both follow the
// controls through one table of part matrices (aircraft-motion.js), so nothing is rebuilt or re-parented while it moves.
// All visitors are inert exhibition aircraft. The paint on N5807R follows the family photos.
import * as THREE from 'three';
import { build } from './aircraft-designs.js';
import { COCKPIT, SEATS, buildCockpit } from './aircraft-cockpit.js';
import { LAMP, PART } from './aircraft-geo.js';
import { airframeState, clearMaterial, skinMaterial } from './aircraft-skin.js';
import { Rig } from './aircraft-motion.js';
import { matTier } from './mat-pbr.js';

export const FLEET = [
  {
    id: 'sky',
    name: 'N5807R',
    type: 'Family high-wing · 172G style',
    note: 'Cream over oxblood with a navy cowling, thin coach lines and an analog panel.',
    span: 11,
    height: 1.42,
    speed: 51,
    roll: 0.67,
    climb: 13,
    prop: true,
  },
  {
    id: 'twin',
    name: 'Meridian',
    type: 'Twin-engine airliner',
    note: 'Sunset orange, two underwing fans and a shorter body for tighter turns.',
    span: 38,
    height: 4.6,
    speed: 82,
    roll: 0.44,
    climb: 16,
  },
  {
    id: 'jumbo',
    name: 'Grand River Air',
    type: '747-style widebody',
    note: 'Four engines, an upper deck and the widest turning circle of the fleet.',
    span: 66,
    height: 6.5,
    speed: 74,
    roll: 0.37,
    climb: 16,
  },
  {
    id: 'falcon',
    name: 'Kestrel',
    type: 'Fighter jet',
    note: 'A gold canopy, twin fins and the fastest bank response on the flight line.',
    span: 13,
    height: 2.2,
    speed: 113,
    roll: 1.05,
    climb: 38,
  },
  {
    id: 'cargo',
    name: 'Prairie',
    type: 'AC-130 style · air show',
    note: 'A high cargo wing and four spinning propellers over a heavy transport body.',
    span: 40,
    height: 4,
    speed: 68,
    roll: 0.54,
    climb: 18,
    prop: true,
  },
  {
    id: 'wing',
    name: 'Eclipse',
    type: 'B-2 style · flying wing',
    note: 'A broad charcoal wing with a sawtooth trailing edge and no vertical tail.',
    span: 52,
    height: 2.5,
    speed: 94,
    roll: 0.63,
    climb: 22,
  },
  {
    id: 'dart',
    name: 'Nightfall',
    type: 'SR-71 style · high speed',
    note: 'Long tapered nose, black twin nacelles and the highest cruise speed.',
    span: 17,
    size: 24, // cameras and the taxi turn go by this: it is twice as long as it is wide
    height: 2.3,
    speed: 145,
    roll: 0.76,
    climb: 42,
  },
];

// ---------------------------------------------------------------- shapes, shared by every copy of a type

const made = new Map(); // 'id:level' -> { body, clear, hinges, ports }
const asked = new Map(); // 'id:level' -> true while the worker has it, or the generator that builds it here
let worker = null;

function geometry(a) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(a.position, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(a.normal, 4, true));
  g.setAttribute('aPaint', new THREE.BufferAttribute(a.aPaint, 4));
  g.setAttribute('aSkin', new THREE.BufferAttribute(a.aSkin, 4));
  g.setAttribute('uv', new THREE.BufferAttribute(a.uv, 2));
  g.setIndex(new THREE.BufferAttribute(a.index, 1));
  g.boundingBox = new THREE.Box3(new THREE.Vector3(...a.min), new THREE.Vector3(...a.max));
  g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere());
  g.userData.shared = true;
  if (a.gear < a.index.length) { // the same without its legs and wheels, which stand last in the index
    const clean = g.userData.clean = new THREE.BufferGeometry();
    Object.assign(clean, { index: g.index, attributes: g.attributes, boundingBox: g.boundingBox, boundingSphere: g.boundingSphere });
    clean.setDrawRange(0, a.gear);
    clean.userData.shared = true;
  }
  return g;
}
function keep(r) {
  const key = `${r.id}:${r.level}`;
  if (!made.has(key)) made.set(key, { level: r.level, body: geometry(r.body), clear: geometry(r.clear), hinges: r.hinges, ports: r.ports });
  asked.delete(key);
  return made.get(key);
}
const begin = (id, level) => (level === COCKPIT ? buildCockpit(id) : build(id, level));
/** One level of a type, built here and now if need be. */
export function shape(id, level) {
  const have = made.get(`${id}:${level}`);
  if (have) return have;
  let step;
  const steps = begin(id, level);
  do step = steps.next(); while (!step.done);
  return keep(step.value);
}
const PATIENCE = 10000; // ms; a worker that has not said it is there by then is not coming
function startWorker() {
  if (worker !== null) return worker;
  worker = false;
  if (typeof Worker === 'undefined' || typeof document === 'undefined') return worker;
  try {
    const w = new Worker(new URL('./aircraft-worker.js', import.meta.url), { type: 'module', name: 'aircraft' });
    // no worker here (an old browser, a strict page, a request that was lost): the same work in small steps on this thread
    w.onerror = () => { clearTimeout(late); worker = false; w.terminate(); for (const [key, job] of asked) if (job === true) asked.set(key, begin(...split(key))); };
    const late = setTimeout(w.onerror, PATIENCE);
    w.onmessage = ({ data }) => { clearTimeout(late); if (data) keep(data); };
    worker = w;
  } catch { worker = false; }
  return worker;
}
const split = (key) => { const [id, level] = key.split(':'); return [id, +level]; };
/** True once a level of a type is there; asks for it otherwise. Without a page (tests, scripts) it is built at once. */
export function prepare(id, level = 0) {
  const key = `${id}:${level}`;
  if (made.has(key)) return true;
  if (typeof document === 'undefined') return !!shape(id, level);
  if (asked.has(key)) { slice(); return false; }
  if (startWorker()) { asked.set(key, true); worker.postMessage({ id, level }); } else asked.set(key, begin(id, level));
  return false;
}
let sliced = 0;
/** Without a worker: a couple of milliseconds of building, once per frame. */
function slice() {
  const now = performance.now();
  if (worker || !asked.size || now - sliced < 8) return;
  for (const [, job] of asked) {
    if (job === true) continue;
    let step;
    do step = job.next(); while (!step.done && performance.now() - now < 2);
    if (step.done) keep(step.value);
    break;
  }
  sliced = performance.now();
}

// ---------------------------------------------------------------- one aircraft

/** Metres from the skin within which the near and the middle level are drawn, by preset; in flight the near one waits longer. */
const REACH = { high: [19, 150], medium: [15, 110], low: [8, 60] };
let reach = null;
const eye = new THREE.Vector3(), inverse = new THREE.Matrix4();
const HIDDEN = 30; // a layer no camera draws: the sun-shadow pass (sunlight.js) still takes what stands on it
let casting = null;

const JET_PLUMES = {
  dart: { nozzles: [[-4.2, 2.1, 14.45], [4.2, 2.1, 14.45]], r: 0.7 },
  falcon: { nozzles: [[-1.05, 2.05, 7.7], [1.05, 2.05, 7.7]], r: 0.49 },
};
/**
 * The near skin as the pilot can see it past the cockpit: the faces turned toward the seat, as far round as the head goes.
 * The aircraft's own back, belly and tail are most of its triangles, and none of them ever show from there.
 */
export function fromSeat(id) {
  const g = shape(id, 2).body;
  if (g.userData.seat) return g.userData.seat;
  const p = g.attributes.position.array, k = g.attributes.aSkin.array, all = g.index.array, [ex, ey, ez] = SEATS[id].eye, keep = [];
  const ahead = (i) => { const x = p[i] - ex, y = p[i + 1] - ey, z = p[i + 2] - ez; return z < 0 || z * z < 0.52 * (x * x + y * y + z * z); }; // to 136 degrees from straight ahead
  for (let t = 0; t < all.length; t += 3) {
    const part = k[all[t] * 4 + 1], a = all[t] * 3, b = all[t + 1] * 3, c = all[t + 2] * 3;
    if (part === PART.DECK || !(ahead(a) || ahead(b) || ahead(c))) continue;
    if (part === PART.BODY) { // what moves may turn its other side
      const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, side = nx * (ex - p[a]) + ny * (ey - p[a + 1]) + nz * (ez - p[a + 2]);
      if (side < 0 && side * side > 1e-6 * (nx * nx + ny * ny + nz * nz)) continue; // a millimetre of doubt stays in
    }
    keep.push(all[t], all[t + 1], all[t + 2]);
  }
  const seat = g.userData.seat = new THREE.BufferGeometry();
  Object.assign(seat, { attributes: g.attributes, index: new THREE.BufferAttribute(all.constructor.from(keep), 1), boundingBox: g.boundingBox, boundingSphere: g.boundingSphere });
  seat.userData.shared = true;
  return seat;
}

const cones = new Map();
function cone(id, r, inner) {
  const key = id + inner;
  if (cones.has(key)) return cones.get(key);
  const g = new THREE.CylinderGeometry(r * (inner ? 0.5 : 0.95), r * (inner ? 0.05 : 0.3), 1, 20, 8, true).translate(0, -0.5, 0).rotateX(-Math.PI / 2);
  const n = g.attributes.position.count, tone = inner ? [0.62, 0.72, 1] : [1, 0.36, 0.1];
  const fill = (v) => new THREE.BufferAttribute(new Uint8Array(n * 4).map((_, i) => v[i % 4]), 4);
  g.setAttribute('aPaint', fill([...tone.map((v) => Math.round(255 * Math.sqrt(v))), 0]));
  g.setAttribute('aSkin', fill([4, 0, 0, 255]));
  g.userData.shared = true;
  cones.set(key, g);
  return g;
}

/**
 * A fleet aircraft. root holds the skin (body), the glass, lamps and propeller discs (clear), a shadow caster and, on the
 * fast jets, their flames; rig moves the controls, gear, wheels and propellers. studio: for a preview outside the city.
 */
export function aircraft(spec, parked = false, { studio = false } = {}) {
  const { id } = spec, root = new THREE.Group(), state = airframeState({ studio }), far = shape(id, 0);
  const body = new THREE.Mesh(far.body, skinMaterial(state)), glass = clearMaterial(state), clear = new THREE.Mesh(far.clear, glass);
  const caster = new THREE.Mesh(far.body, (casting ??= new THREE.MeshBasicMaterial({ name: 'aircraft shadow' })));
  body.name = `${spec.name} skin`; clear.name = `${spec.name} glass and lamps`; caster.name = `${spec.name} shadow`;
  clear.renderOrder = 1;
  caster.castShadow = true;
  caster.layers.set(HIDDEN);
  root.add(body, clear, caster);
  root.name = spec.name;
  const flames = [], plume = JET_PLUMES[id];
  if (plume) for (const at of plume.nozzles) for (const inner of [false, true]) {
    const flame = new THREE.Mesh(cone(id, plume.r, inner), glass);
    flame.position.set(...at);
    flame.visible = false;
    flame.renderOrder = 1;
    flames.push({ flame, inner });
    root.add(flame);
  }
  const rig = new Rig(spec, state, far.hinges);
  rig.gear = rig.want.gear = 1;
  const props = id === 'sky' ? 1 : id === 'cargo' ? 4 : 0;
  const rotors = Array.from({ length: props }, () => ({ prop: { rotation: { z: 0.67 }, visible: true }, disc: { visible: false } }));
  state.uSpin.value.z = props === 4 ? 4 : 2;
  state.uAir.value.w = parked ? 1 : 0.4;

  let level = 0, skin = far.body;
  let seat = null; // the cockpit, once somebody has sat in it
  /** Put on the skin of the level now drawn: without the gear once that is folded away, and from the seat only what shows. */
  function dress() {
    const up = rig.folded;
    body.geometry = seat?.on && !SEATS[id].room ? fromSeat(id) : (up && skin.userData.clean) || skin;
    caster.geometry = (up && far.body.userData.clean) || far.body;
  }
  /** Draw this level of detail (0 far, 1 middle, 2 near). */
  function show(next) {
    const s = shape(id, next);
    level = next; skin = s.body;
    clear.geometry = s.clear;
    dress();
    rig.use(s.hinges);
    if (s.ports) s.ports.forEach((p, i) => state.uPorts.value[i].set(...p));
  }
  show(0);
  // The level follows the distance from the camera that draws it, one frame behind, with a margin so it never flickers.
  body.onBeforeRender = (_renderer, _scene, camera) => {
    slice();
    rig.write();
    eye.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(inverse.copy(body.matrixWorld).invert());
    const d = far.body.boundingBox.distanceToPoint(eye), [near, middle] = (reach ??= REACH[matTier()] ?? REACH.high);
    let next = d < near * (parked ? 1 : 0.45) * (level === 2 ? 1.25 : 1) ? 2 : d < middle * (level >= 1 ? 1.12 : 1) ? 1 : 0;
    while (next > level && !prepare(id, next)) next--;
    if (next !== level) show(next);
    else dress();
  };

  /**
   * Seat the pilot (or let them out). True when the cockpit is drawn; it is asked for, so call it every frame. The
   * outside of the aircraft stays in view through the windows where the type shows any of it from the seat.
   */
  function sit(on) {
    if (on && !seat) {
      if (!prepare(id, COCKPIT) || !prepare(id, 2)) return false;
      const room = shape(id, COCKPIT);
      seat = { skin: new THREE.Mesh(room.body, body.material), glass: new THREE.Mesh(room.clear, glass) };
      seat.skin.name = `${spec.name} cockpit`; seat.glass.name = `${spec.name} windscreen`;
      seat.glass.renderOrder = 2;
      seat.skin.onBeforeRender = () => rig.write();
      rig.dash = room.hinges;
      root.add(seat.skin, seat.glass);
    }
    if (!seat || seat.on === on) return !!seat && on;
    seat.on = on;
    seat.skin.visible = seat.glass.visible = on;
    body.visible = clear.visible = !(on && SEATS[id].room);
    caster.visible = !on; // nobody aboard sees their own aircraft's shadow from outside
    glass.uniforms.uShade.value.x = on ? 1 : 0; // the panes are now seen from within
    rig.hide(PART.DECK, on);
    if (on && !SEATS[id].room) show(2); else dress();
    return on;
  }

  const lamps = state.uLamps.value;
  return {
    root, body, clear, caster, rotors, rig, state, spec, sit, blank: state.uArt.value,
    get level() { return level; },
    detail: show,
    /**
     * time: propeller angle; power 0..1; night 0..1; still: reduced motion (no flashing, no spin); elapsed: seconds;
     * boost: afterburner. Lamps, propellers, fans, flames and cabin light follow.
     */
    update(time, power, night, still, elapsed = 0, boost = false) {
      const pulse = elapsed % 1.52, live = power > 0.03 ? 1 : 0;
      lamps[LAMP.NAV] = lamps[LAMP.TAIL] = live * (0.5 + 0.5 * night);
      lamps[LAMP.BEACON] = power > 0.02 ? (still ? 0.6 : Math.max(0, Math.sin(elapsed * 5.6)) ** 3) : 0;
      lamps[LAMP.STROBE] = power > 0.35 && !still && (pulse < 0.05 || (pulse > 0.14 && pulse < 0.19)) ? 1 : 0;
      lamps[LAMP.LANDING] = power > 0.12 && rig.gear > 0.9 ? 0.55 + 0.45 * night : 0;
      lamps[LAMP.FORMATION] = live * night * 0.6;
      state.uAir.value.z = live * (0.12 + 0.88 * night);
      body.material.emissive.setRGB(0.03 * night, 0.035 * night, 0.044 * night);
      const blur = still ? (power > 0.22 ? 1 : 0) : THREE.MathUtils.smoothstep(power, 0.13, 0.3), angle = still ? 0.37 : time;
      for (const { prop, disc } of rotors) {
        disc.visible = blur > 0;
        prop.visible = blur < 0.75;
        prop.rotation.z = angle;
      }
      state.uSpin.value.x = -angle;
      state.uSpin.value.y = props ? blur : 0;
      state.uSpin.value.w = power > 0.08 && !still ? 1 : 0;
      if (props) rig.props(-angle, blur < 0.75);
      const thrust = still || power < 0.86 && !boost ? 0 : Math.min(1.4, Math.max(0, power - 0.18) * (boost ? 1.45 : 1));
      const flicker = 0.93 + 0.07 * Math.sin(elapsed * 47 + time * 3);
      lamps[LAMP.NOZZLE] = still ? 0 : Math.min(1, Math.max(0, power - 0.2) * 0.5 * (0.35 + 0.65 * night) + thrust * 0.7);
      glass.uniforms.uFlame.value = thrust * flicker * (0.75 + 0.5 * night);
      for (const { flame, inner } of flames) {
        flame.visible = thrust > 0.05;
        const l = (inner ? 3.4 : 5.4) * thrust * flicker;
        flame.scale.set(1, 1, Math.max(0.01, l));
      }
    },
  };
}
/** Dress a plain coloured mesh (vehicles-view.js Mesher: stairs, tugs, carts) so it can wear an aircraft's skin material. */
export function adopt(g, finish = 0) {
  const c = g.attributes.color, n = c.count, paint = new Uint8Array(n * 4), skin = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 3; k++) paint[i * 4 + k] = Math.round(255 * Math.sqrt(Math.min(1, c.getComponent(i, k))));
    skin[i * 4] = finish; skin[i * 4 + 2] = 18; skin[i * 4 + 3] = 255;
  }
  g.setAttribute('aPaint', new THREE.BufferAttribute(paint, 4));
  g.setAttribute('aSkin', new THREE.BufferAttribute(skin, 4));
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  g.deleteAttribute('color');
  return g;
}
/** Free what one aircraft (or a group of them) has to itself; the shapes stay for the others. */
export function disposeAircraft(group) {
  const resources = new Set();
  group.traverse((o) => {
    if (o.geometry && !o.geometry.userData.shared) resources.add(o.geometry);
    if (o.material && o.material !== casting) resources.add(o.material);
  });
  for (const res of resources) res.dispose();
}
export { PART };
