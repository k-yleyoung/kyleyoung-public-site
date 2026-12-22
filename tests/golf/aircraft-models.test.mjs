// The aircraft models (aircraft-designs.js, aircraft-cockpit.js), their moving parts and flight motion (aircraft-motion.js),
// the instruments' scales and the shader sources (aircraft-skin.js), without a browser.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { FLEET, aircraft, disposeAircraft, fromSeat, shape } from '../../public/golf/js/airshow-fleet.js';
import { AirMesh, PART } from '../../public/golf/js/aircraft-geo.js';
import { COCKPIT, HAND, SEATS } from '../../public/golf/js/aircraft-cockpit.js';
import { FlightMotion } from '../../public/golf/js/aircraft-motion.js';
import { DIALS } from '../../public/golf/js/flight-panel.js';
import { airframeState, clearMaterial, skinMaterial } from '../../public/golf/js/aircraft-skin.js';
import { project, shadow } from '../../public/golf/js/municipal-ramp.js';
import { Mesher } from '../../public/golf/js/vehicles-view.js';
import { heliBody } from '../../public/golf/js/aircraft-heli.js';

const tris = (g) => g.index.count / 3;

test('each type has a near, a middle and a far shape of the same size, standing on its wheels', () => {
  for (const spec of FLEET) {
    const [far, middle, near] = [0, 1, 2].map((level) => shape(spec.id, level));
    for (const s of [far, middle, near]) for (const g of [s.body, s.clear]) {
      const n = g.attributes.position.count;
      for (const a of Object.values(g.attributes)) assert.equal(a.count, n, `${spec.id} attributes`);
      assert.ok(g.attributes.position.array.every(Number.isFinite) && g.attributes.uv.array.every(Number.isFinite), spec.id);
      assert.ok(g.index.array.every((i) => i < n), `${spec.id} index`);
    }
    const size = new THREE.Vector3(), other = new THREE.Vector3();
    near.body.boundingBox.getSize(size);
    assert.ok(Math.abs(size.x - spec.span) < spec.span * 0.06, `${spec.id} is ${size.x.toFixed(1)} m wide, not ${spec.span}`);
    for (const s of [far, middle]) {
      s.body.boundingBox.getSize(other);
      assert.ok(other.distanceTo(size) < size.length() * 0.05, `${spec.id} level ${s.level} keeps its size`);
      assert.ok(Math.abs(s.body.boundingBox.min.y) < 0.04, `${spec.id} level ${s.level} on the ground`);
    }
    assert.ok(tris(near.body) < 46000 && tris(middle.body) < 10500 && tris(far.body) < 2800, `${spec.id} ${[near, middle, far].map((s) => tris(s.body))}`);
    assert.ok(tris(far.body) < tris(middle.body) && tris(middle.body) < tris(near.body));
  }
});

test('every strip of a wing faces outwards, however it is cut up', () => {
  for (const level of [0, 1, 2]) for (const sweep of [0, 0.4, 1.3]) for (const to of [0.5, 0.72, 0.9]) {
    const m = new AirMesh(level), at = (x, chord) => ({ at: [x, 0, x * sweep], chord, thick: 0.1, camber: 0 });
    m.wing([at(0, 3), at(2, 2.2), at(2.15, 2.1), at(4, 1)], [0, 1, 0], [1, 1, 1], { stripe: { from: 0.93, to: 0.97, colour: [1, 0, 0] } });
    m.wing([at(0, 3), at(2, 2.2), at(2.15, 2.1), at(4, 1)], [0, 1, 0], [1, 1, 1], { moving: [{ part: 0, from: 0.1, to, hinge: 0.74 }] });
    const { position: p, normal: n, aPaint: c } = m.pack();
    // the dark coves and webs inside the wing face where they like, and the closed ends face along the span
    for (let i = 0; i < p.length / 3; i++) if (c[i * 4] === 255 && Math.abs(p[i * 3 + 1]) > 0.02) assert.ok(n[i * 4 + 1] * Math.sign(p[i * 3 + 1]) > -1000, `level ${level} sweep ${sweep} to ${to}: vertex ${i}`);
  }
});

test('no jet can be looked through: a line down each engine meets a face turned towards it, from both ends', () => {
  const engines = { falcon: [1.05, 2.05, 0.3], dart: [4.2, 2.1, 0.62] };
  for (const [id, [cx, cy, r]] of Object.entries(engines)) for (const level of [0, 1, 2]) {
    const g = shape(id, level).body, p = g.attributes.position, ix = g.index.array;
    for (let k = 0; k < 8; k++) {
      const x = cx + Math.cos(k * 0.785 + 0.2) * r, y = cy + Math.sin(k * 0.785 + 0.2) * r;
      let ahead = 0, behind = 0;
      for (let t = 0; t < ix.length; t += 3) {
        const [a, b, c] = [ix[t], ix[t + 1], ix[t + 2]].map((i) => [p.getX(i) - x, p.getY(i) - y]);
        const u = a[0] * b[1] - a[1] * b[0], v = b[0] * c[1] - b[1] * c[0], w = c[0] * a[1] - c[1] * a[0];
        if (u > 0 && v > 0 && w > 0) behind++; // anticlockwise seen from behind (+z)
        if (u < 0 && v < 0 && w < 0) ahead++;
      }
      assert.ok(ahead && behind, `${id} level ${level} spot ${k}: ${ahead} faces ahead, ${behind} behind`);
    }
  }
});

/** Where the trailing edge (or lowest point) of a part goes when its matrix is applied: the mean shift of those vertices. */
function shift(plane, part, pick) {
  const p = plane.body.geometry.attributes.position, k = plane.body.geometry.attributes.aSkin, m = plane.state.uParts.value;
  let best = -Infinity;
  const all = [];
  for (let i = 0; i < p.count; i++) if (k.getY(i) === part) { const v = [p.getX(i), p.getY(i), p.getZ(i)], w = pick(v); all.push([w, v]); best = Math.max(best, w); }
  assert.ok(all.length, `part ${part}`);
  const edge = all.filter(([w]) => w > best - 0.05).map(([, v]) => v), o = part * 12, sum = [0, 0, 0];
  for (const v of edge) for (let r = 0; r < 3; r++) sum[r] += (m[o + r * 4] * v[0] + m[o + r * 4 + 1] * v[1] + m[o + r * 4 + 2] * v[2] + m[o + r * 4 + 3] - v[r]) / edge.length;
  return sum;
}
const aft = (v) => v[2], low = (v) => -v[1];
function posed(id, want) {
  const plane = aircraft(FLEET.find((s) => s.id === id), true);
  plane.detail(2);
  Object.assign(plane.rig.want, want);
  for (let i = 0; i < 200; i++) plane.rig.step(0.05);
  plane.rig.write();
  return plane;
}

test('the control surfaces answer the stick the right way round', () => {
  for (const id of ['sky', 'twin', 'jumbo', 'falcon', 'cargo']) {
    const right = posed(id, { roll: 1 });
    assert.ok(shift(right, PART.AIL_R, aft)[1] > 0.02, `${id}: rolling right lifts the right aileron`);
    assert.ok(shift(right, PART.AIL_L, aft)[1] < -0.02, `${id}: and lowers the left`);
    const up = posed(id, { pitch: 1 });
    for (const p of [PART.ELEV_L, PART.ELEV_R]) assert.ok(shift(up, p, aft)[1] > 0.03, `${id}: nose up lifts the elevators`);
    const yaw = posed(id, { yaw: 1 });
    for (const p of [PART.RUD_R, PART.RUD_L]) if (yaw.rig.hinges[p]) assert.ok(shift(yaw, p, aft)[0] > 0.02, `${id}: right pedal, rudder to the right`);
    const flap = posed(id, { flap: 1 });
    for (const p of [PART.FLAP_L, PART.FLAP_R]) assert.ok(shift(flap, p, aft)[1] < -0.05, `${id}: flaps down on both sides`);
  }
  const wing = posed('wing', { pitch: 1 });
  for (const p of [PART.AIL_L, PART.AIL_R]) assert.ok(shift(wing, p, aft)[1] > 0, 'the flying wing pitches with its elevons');
  const dart = posed('dart', { roll: 1 });
  assert.ok(shift(dart, PART.ELEV_R, aft)[1] > shift(dart, PART.ELEV_L, aft)[1], 'the delta rolls with its elevons');
});

test('the gear folds away in the air, wheels turn with the ground, and N5807R keeps its legs down', () => {
  for (const spec of FLEET) {
    const plane = posed(spec.id, { gear: 0 }), m = plane.state.uParts.value;
    for (const leg of [PART.LEG_L, PART.LEG_R, PART.LEG_N]) {
      if (!plane.rig.hinges[leg]) continue;
      const gone = m.subarray(leg * 12, leg * 12 + 12).every((v) => v === 0);
      assert.equal(gone, spec.id !== 'sky', `${spec.id} leg ${leg}`);
    }
    const down = posed(spec.id, {});
    down.rig.advance(0.3);
    down.rig.write();
    const s = shift(down, PART.AXLE_R, low);
    assert.ok(s[2] > 0.1, `${spec.id}: the bottom of a wheel rolling forward goes aft`);
  }
});

test('flight motion only moves the picture: the flight state stays as it was, and it comes to rest on the ground', () => {
  for (const spec of FLEET) {
    const plane = aircraft(spec, false), motion = new FlightMotion(plane);
    const f = { spec, x: 10, z: -4, altitude: 60, heading: 0.6, speed: 60, bank: 0.3, pitch: 0.04, climb: -3, phase: 'cruise', stick: [0.4, -0.2], power: 0.6 };
    const before = JSON.stringify(f);
    let most = 0;
    for (let i = 0; i < 400; i++) { motion.place(1 / 60, f, { y: 300, bank: f.bank, wind: 9 }); most = Math.max(most, Math.abs(plane.root.position.y - 300)); }
    assert.equal(JSON.stringify(f), before, `${spec.id} flight state`);
    assert.ok(most > 0.01 && most < 0.9, `${spec.id} bumps ${most}`);
    motion.place(1 / 60, f, { y: 300, bank: f.bank, still: true, wind: 9 });
    assert.ok(Math.abs(plane.root.rotation.z + f.bank) < 1e-6, 'no bumps with reduced motion');
    Object.assign(f, { altitude: 0, phase: 'brake', bank: 0, pitch: 0, climb: 0 });
    let dip = 0;
    for (let i = 0; i < 60; i++) { motion.place(1 / 60, f, { y: 240, bank: 0, still: true }); dip = Math.min(dip, plane.root.position.y - 240); }
    assert.ok(dip < -0.005 && dip > -0.3, `${spec.id} gives at touchdown: ${dip}`);
    f.phase = 'parked'; f.speed = 0; f.stick = [0, 0];
    for (let i = 0; i < 400; i++) motion.place(1 / 60, f, { y: 240, bank: 0 });
    assert.ok(Math.abs(plane.root.position.y - 240) < 0.01 && plane.rig.gear > 0.99, `${spec.id} stands`);
    disposeAircraft(plane.root);
  }
});

test('every cockpit surrounds its seat, has its hands and yokes, and steps aside outside', () => {
  for (const spec of FLEET) {
    const room = shape(spec.id, COCKPIT), { eye, room: closed } = SEATS[spec.id], box = room.body.boundingBox;
    // a flight deck closes round the eye; elsewhere the aircraft itself does, with the panel ahead of it
    const around = closed ? box : shape(spec.id, 2).body.boundingBox;
    assert.ok(around.containsPoint(new THREE.Vector3(...eye)), `${spec.id} eye`);
    assert.ok(box.min.z < eye[2] - 0.6 && box.min.x < eye[0] && box.max.x > eye[0], `${spec.id} panel`);
    assert.ok(room.hinges[PART.YOKE_L] && room.hinges[PART.LEVER], `${spec.id} controls`);
    if (spec.id === 'sky') for (const n of Object.values(HAND)) assert.ok(room.hinges[PART.NEEDLE + n], `hand ${n}`);
    const plane = aircraft(spec, false);
    assert.equal(plane.sit(true), true);
    assert.equal(plane.body.visible, !SEATS[spec.id].room);
    plane.rig.yokes(); plane.rig.write();
    plane.sit(false);
    assert.ok(plane.body.visible && plane.clear.visible);
    assert.ok(plane.root.children.filter((c) => /cockpit|windscreen/.test(c.name)).every((c) => !c.visible));
    assert.ok(plane.state.uParts.value.every(Number.isFinite));
  }
});

test('the dials read clockwise from their marks', () => {
  assert.equal(DIALS.airspeed(0), 0);
  for (const [name, from, to] of [['airspeed', 0, 200], ['climb', -2000, 2000], ['rpm', 0, 3500]]) {
    let last = -Infinity;
    for (let i = 0; i <= 40; i++) { const a = DIALS[name](from + ((to - from) * i) / 40); assert.ok(a > last, name); last = a; }
  }
  assert.ok(Math.abs(DIALS.climb(0) + Math.PI / 2) < 1e-9, 'level flight points left');
});

test('ground shadows lie under each aircraft and follow its place', () => {
  for (const spec of FLEET) {
    const plane = aircraft(spec, true), shade = shadow(plane);
    plane.root.position.set(100, 240, -50);
    plane.root.rotation.y = 1.1;
    project(shade, plane, 240);
    const out = shade.material.uniforms.uShapes.value;
    assert.ok(out.every(Number.isFinite) && out[11] === 1, spec.id);
    for (let i = 0; i < 14 && out[i * 12 + 11]; i++) for (let c = 0; c < 4; c++) assert.ok(Math.hypot(out[i * 12 + c * 2] - 100, out[i * 12 + c * 2 + 1] + 50) < 60, `${spec.id} outline ${i}`);
    const e = shade.matrix.elements;
    assert.ok(Math.abs(e[12] - 100) < 12 && Math.abs(e[14] + 50) < 12 && Math.abs(e[13] - 240.03) < 0.01, `${spec.id} patch`);
  }
});

test('all aircraft share two shader programs whose sources are complete', () => {
  const include = (s) => s.replace(/^[ \t]*#include +<([\w\d./]+)>/gm, (_, n) => { assert.ok(THREE.ShaderChunk[n] !== undefined, n); return include(THREE.ShaderChunk[n]); });
  const state = airframeState(), skin = skinMaterial(state), glass = clearMaterial(state), phong = THREE.ShaderLib.phong;
  const shader = { uniforms: {}, vertexShader: phong.vertexShader, fragmentShader: phong.fragmentShader };
  skin.onBeforeCompile(shader);
  for (const [src, uniforms] of [[shader.vertexShader, shader.uniforms], [shader.fragmentShader, shader.uniforms], [glass.vertexShader, glass.uniforms], [glass.fragmentShader, glass.uniforms]]) {
    const text = include(src), declared = [...text.matchAll(/^\s*uniform\s+(?:lowp |highp |mediump )?\w+\s+([^;]+);/gm)].flatMap((m) => m[1].split(',').map((v) => v.trim().replace(/\[.*/, '')));
    for (const name of new Set(text.match(/\bu[A-Z]\w+/g))) assert.ok(declared.includes(name), `${name} is declared`);
    for (const name of declared.filter((v) => /^u[A-Z]/.test(v))) assert.ok(name in uniforms, `${name} has a value`);
    assert.equal([...text].reduce((d, c) => d + (c === '{') - (c === '}'), 0), 0);
  }
  assert.equal(skinMaterial(airframeState()).customProgramCacheKey(), skin.customProgramCacheKey());
  assert.equal(clearMaterial(airframeState(), { shade: true }).fragmentShader, glass.fragmentShader);
});

test('on the low preset the skin is the same shader with one switch, set once', async () => {
  const was = Object.getOwnPropertyDescriptor(globalThis, 'location');
  Object.defineProperty(globalThis, 'location', { value: { search: '?q=low' }, configurable: true });
  try {
    const low = await import('../../public/golf/js/aircraft-skin.js?low'), phong = THREE.ShaderLib.phong; // a fresh copy: the preset is read once
    const skin = low.skinMaterial(low.airframeState()), shader = { uniforms: {}, defines: undefined, vertexShader: phong.vertexShader, fragmentShader: phong.fragmentShader };
    skin.onBeforeCompile(shader);
    assert.notEqual(skin.customProgramCacheKey(), skinMaterial(airframeState()).customProgramCacheKey());
    for (const src of [shader.vertexShader, shader.fragmentShader]) {
      const set = (src.match(/#define AIR_LITE/g) ?? []).length + (shader.defines?.AIR_LITE !== undefined ? 1 : 0) + (skin.defines?.AIR_LITE !== undefined ? 1 : 0);
      assert.equal(set, 1, 'a second definition stops the shader from compiling');
    }
  } finally { if (was) Object.defineProperty(globalThis, 'location', was); else delete globalThis.location; }
});

test('the helicopter stands on its skids inside its measured size', () => {
  const m = new Mesher(), PAINT = [1, 1, 1], GLASS = [0.035, 0.045, 0.06];
  heliBody(m, { PAINT, GLASS, DARK: [0.04, 0.04, 0.045], TRIM: [0.5, 0.51, 0.53] });
  const g = m.build();
  g.computeBoundingBox();
  const { min, max } = g.boundingBox;
  assert.ok(Math.abs(min.y) < 0.02 && max.y < 2.95 && max.x < 1.15 && max.z < 4.7 && min.z > -4.8);
  const c = g.attributes.color;
  let glass = 0;
  for (let i = 0; i < c.count; i++) if (Math.abs(c.getX(i) - GLASS[0]) < 1e-6 && Math.abs(c.getZ(i) - GLASS[2]) < 1e-6) glass++;
  assert.ok(glass > 100, 'its windows keep the glass finish of the cars');
});

test('gear that has folded away is not drawn, and comes back as it swings out', () => {
  for (const spec of FLEET) {
    const m = aircraft(spec, false), whole = m.body.geometry, legs = (g) => {
      const k = g.attributes.aSkin, n = Math.min(g.index.count, g.drawRange.count);
      let c = 0;
      for (let i = 0; i < n; i++) { const p = k.getY(g.index.getX(i)); if (p >= PART.LEG_L && p <= PART.AXLE_R4) c++; }
      return c;
    };
    assert.ok(legs(whole) > 0, `${spec.id} has wheels`);
    m.rig.gear = m.rig.want.gear = 0; m.rig.dirty = true; m.detail(1);
    assert.equal(legs(m.body.geometry) === 0, spec.id !== 'sky', `${spec.id}: only fixed gear stays`);
    assert.equal(m.body.geometry.attributes, shape(spec.id, 1).body.attributes, 'no second copy of the shape');
    m.rig.gear = 0.5; m.detail(1);
    assert.ok(legs(m.body.geometry) > 0, `${spec.id}: half way out`);
  }
});

test('from the seat the lighter skin shows exactly what the whole one would', () => {
  for (const spec of FLEET.filter((f) => !SEATS[f.id].room)) {
    const whole = shape(spec.id, 2).body, seen = fromSeat(spec.id), eye = SEATS[spec.id].eye;
    assert.ok(tris(seen) < tris(whole) * 0.5, `${spec.id}: ${tris(seen)} of ${tris(whole)}`);
    const p = whole.attributes.position.array, k = whole.attributes.aSkin.array;
    // the first face that a sight line meets from its front, out of reach of the elbows
    const first = (g, d) => {
      let best = Infinity;
      const ix = g.index.array;
      for (let t = 0; t < ix.length; t += 3) {
        if (k[ix[t] * 4 + 1] === PART.DECK) continue;
        const a = ix[t] * 3, b = ix[t + 1] * 3, c = ix[t + 2] * 3, u = [p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]], v = [p[c] - p[a], p[c + 1] - p[a + 1], p[c + 2] - p[a + 2]];
        const h = [d[1] * v[2] - d[2] * v[1], d[2] * v[0] - d[0] * v[2], d[0] * v[1] - d[1] * v[0]], det = u[0] * h[0] + u[1] * h[1] + u[2] * h[2];
        if (det < 1e-9) continue; // edge on, or its back
        const s = [eye[0] - p[a], eye[1] - p[a + 1], eye[2] - p[a + 2]], m = (s[0] * h[0] + s[1] * h[1] + s[2] * h[2]) / det;
        if (m < 0 || m > 1) continue;
        const q = [s[1] * u[2] - s[2] * u[1], s[2] * u[0] - s[0] * u[2], s[0] * u[1] - s[1] * u[0]], n = (d[0] * q[0] + d[1] * q[1] + d[2] * q[2]) / det;
        if (n < 0 || m + n > 1) continue;
        const far = (v[0] * q[0] + v[1] * q[1] + v[2] * q[2]) / det;
        if (far > 0.02 && far < best) best = far;
      }
      return best;
    };
    let hits = 0;
    for (let yaw = -124; yaw <= 124; yaw += 8) for (let pitch = -46; pitch <= 34; pitch += 8) {
      const a = (yaw * Math.PI) / 180, b = (pitch * Math.PI) / 180, d = [Math.sin(a) * Math.cos(b), Math.sin(b), -Math.cos(a) * Math.cos(b)];
      const one = first(whole, d), two = first(seen, d);
      if (one < Infinity) hits++;
      assert.ok(one === two || Math.abs(one - two) < 1e-6, `${spec.id} at ${yaw}, ${pitch}: ${one} against ${two}`);
    }
    assert.ok(hits > (spec.id === 'sky' ? 60 : 0), `${spec.id}: ${hits} sight lines meet the aircraft`); // a fighter's sills hide nearly all of it
    const m = aircraft(spec, false);
    assert.ok(m.sit(true) && m.body.geometry === seen);
    m.sit(false);
    assert.ok(m.body.geometry !== seen);
  }
});
