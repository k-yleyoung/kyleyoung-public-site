// The helicopter (vehicles-view.js draws it with the cars): a light turbine type about the size of a five-seat utility
// machine. Lofted cabin and boom, engine cowl, mast and swash plate, tube skids, airfoil blades, and the blurred disc
// the rotors turn into. Metres, nose toward -z, the skids on y = 0.
import * as THREE from 'three';
import { AirMesh } from './aircraft-geo.js';
import { airframeState, clearMaterial } from './aircraft-skin.js';

const TAU = Math.PI * 2;

/** Draw the body into a vehicles-view.js Mesher with its own colours (paint, glass, dark and trim keep their finishes). */
export function heliBody(m, { PAINT, GLASS, DARK, TRIM }) {
  const a = new AirMesh(1), colours = [PAINT, GLASS, DARK, TRIM], tag = colours.map((_, i) => [(i + 1) / 8, 0, 0]); // colours go through as numbers
  const [paint, glass, dark, trim] = tag;
  const cabin = (z, out = []) => {
    // [half width, height of the widest line, drop, rise, squareness below, above]
    const R = CABIN;
    let i = 1;
    while (i < R.length - 1 && R[i][0] < z) i++;
    const p = R[i - 1], q = R[i], t = Math.max(0, Math.min(1, (z - p[0]) / (q[0] - p[0]))), k = t * t * (3 - 2 * t) * 0.35 + t * 0.65;
    for (let c = 0; c < 6; c++) out[c] = p[c + 1] + (q[c + 1] - p[c + 1]) * k;
    return out;
  };
  const zs = [-4.5, -4.46, -4.38, -4.24, -4.05, -3.85, -3.62, -3.38, -3.14, -3.06, -2.78, -2.4, -2.32, -2.02, -1.72, -1.4, -1.1, -0.8, -0.5, -0.2, 0.2, 1.2, 2.3, 3.4, 4.2, 4.34];
  const ts = [-1, -0.82, -0.55, -0.26, -0.02, 0.22, 0.5, 0.74, 0.88, 1];
  a.hull(cabin, zs, ts, (z, t) => {
    const screen = z > -4.24 && z < -3.14 && t > -0.26 + Math.max(0, z + 3.62) * 0.55 && t < 0.88;
    const chin = z > -4.38 && z < -3.85 && t < -0.26 && t > -0.82;
    const doors = t > -0.02 && t < 0.74 && ((z > -3.06 && z < -2.4) || (z > -2.32 && z < -1.72));
    return [screen || chin || doors ? glass : paint, 0, 0];
  });
  // windscreen centre post, door seams and handles
  const skin = (z, t, side, lift = 0) => { const r = cabin(z), e = t < 0 ? r[4] : r[5]; return [side * (r[0] * Math.sqrt(Math.max(0, 1 - Math.abs(t) ** e)) + lift), r[1] + t * (t < 0 ? r[2] : r[3]), z]; };
  const line = (points, r, c, seg = 5) => { for (let i = 1; i < points.length; i++) a.rod(points[i - 1], points[i], r, r, c, seg); };
  line([-4.24, -4.0, -3.7, -3.4, -3.14].map((z) => skin(z, 1, 0)), 0.018, paint);
  for (const s of [-1, 1]) {
    a.trace((z, t, lift) => skin(z, t, s, lift), [[-3.1, 0.8], [-3.1, 0.1], [-3.1, -0.62], [-2.36, -0.66], [-2.36, 0.1], [-2.36, 0.8]], 0.012, dark, [s, 0, 0], { lift: 0.004, closed: true });
    a.trace((z, t, lift) => skin(z, t, s, lift), [[-2.33, 0.78], [-2.33, -0.66], [-1.66, -0.62], [-1.66, 0.76]], 0.012, dark, [s, 0, 0], { lift: 0.004, closed: true });
    a.box(0.02, 0.025, 0.12, ...skin(-2.5, -0.16, s, 0.012), trim); a.box(0.02, 0.025, 0.12, ...skin(-1.82, -0.16, s, 0.012), trim);
    // skids: a long tube curling up at the front, two arched cross tubes, a step
    const x = s * 1.065;
    line([[x, 0.3, -4.42], [x, 0.17, -4.33], [x, 0.075, -4.16], [x, 0.04, -3.95], [x, 0.04, -0.85]], 0.04, trim, 9);
    for (const z of [-3.35, -1.65]) line([[x, 0.05, z], [x * 0.94, 0.26, z], [x * 0.74, 0.47, z], [x * 0.42, 0.62, z], [0, 0.66, z]], 0.034, trim, 8);
    a.box(0.16, 0.03, 0.5, s * 0.93, 0.31, -2.75, dark);
  }
  // engine cowl, intake, exhaust, mast fairing
  a.tube([0, 1.93, 0], [[-3.02, 0.02, 0.02], [-2.9, 0.2, 0.13], [-2.5, 0.34, 0.27], [-1.7, 0.38, 0.32], [-0.9, 0.33, 0.27, 0, -0.06], [-0.35, 0.16, 0.14, 0, -0.16], [-0.15, 0.03, 0.03, 0, -0.2]], 18, paint);
  a.tube([0, 2.2, 0], [[-2.78, 0.02, 0.03], [-2.62, 0.15, 0.14], [-2.4, 0.18, 0.17], [-2.1, 0.14, 0.14], [-1.8, 0.03, 0.03]], 14, paint);
  for (const s of [-1, 1]) { a.box(0.02, 0.16, 0.34, s * 0.365, 1.98, -2.15, dark); a.rod([s * 0.2, 2.02, -0.85], [s * 0.26, 2.14, -0.42], 0.075, 0.085, trim, 10); a.rod([s * 0.255, 2.13, -0.45], [s * 0.262, 2.143, -0.41], 0.068, 0.068, dark, 10, { caps: true }); }
  a.rod([0, 2.25, -2.4], [0, 2.86, -2.4], 0.042, 0.042, dark, 10);
  a.rod([0, 2.765, -2.4], [0, 2.895, -2.4], 0.13, 0.13, dark, 12); // rotor head: it stays in sight when the blades blur
  a.rod([0, 2.44, -2.4], [0, 2.49, -2.4], 0.15, 0.15, trim, 14, { caps: true });
  for (let i = 0; i < 3; i++) { const t = (i * TAU) / 3 + 0.5; a.rod([Math.cos(t) * 0.13, 2.36, -2.4 + Math.sin(t) * 0.13], [Math.cos(t) * 0.12, 2.68, -2.4 + Math.sin(t) * 0.12], 0.012, 0.012, trim, 5); }
  // tail: stabiliser with end plates, swept fins, skid, gearbox and drive shaft cover
  const at = (x, y, z, chord, thick) => ({ at: [x, y, z], chord, thick, camber: 0 });
  a.both(() => {
    a.wing([at(0.05, 1.63, 3.2, 0.42, 0.13), at(0.82, 1.63, 3.28, 0.34, 0.12)], [0, 1, 0], paint);
    a.wing([at(0.83, 1.42, 3.28, 0.3, 0.1), at(0.83, 1.86, 3.36, 0.26, 0.1)], [1, 0, 0], paint);
  });
  a.wing([at(0, 1.62, 3.78, 0.62, 0.13), at(0, 2.5, 4.26, 0.34, 0.11)], [1, 0, 0], paint, { round: 0.03 });
  a.wing([at(0, 1.6, 3.98, 0.42, 0.13), at(0, 1.08, 4.3, 0.24, 0.12)], [1, 0, 0], paint, { round: 0.02 });
  line([[0, 1.12, 4.38], [0, 0.98, 4.46], [0, 0.96, 4.62]], 0.018, trim, 6);
  a.rod([0.02, 2.0, 4.25], [0.2, 2.0, 4.25], 0.05, 0.035, dark, 10, { caps: true });
  line([[0, 1.72, -0.2], [0, 1.77, 1.5], [0, 1.78, 3.7], [0, 1.98, 4.18]], 0.045, paint, 8);
  // lamps' housings, aerials and the pitot tube
  a.blob(0, 0.72, -4.32, 0.1, 0.08, 0.08, dark, 10); a.rod([0, 0.62, -2.6], [0, 0.4, -2.5], 0.012, 0.008, dark, 5); a.rod([0, 1.72, 1.6], [0, 1.98, 1.74], 0.012, 0.006, trim, 5); a.rod([0, 0.95, -4.5], [0, 0.95, -4.72], 0.012, 0.01, trim, 6);
  const { position, normal, aPaint, index } = a.pack(), g = new THREE.BufferGeometry(), n = position.length / 3;
  const N = new Float32Array(n * 3), c = new Float32Array(n * 3);
  for (let v = 0; v < n; v++) {
    const shade = colours[Math.round((aPaint[v * 4] / 255) ** 2 * 8) - 1] ?? PAINT;
    for (let k = 0; k < 3; k++) { N[v * 3 + k] = normal[v * 4 + k] / 32767; c[v * 3 + k] = shade[k]; }
  }
  g.setAttribute('position', new THREE.BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  g.setIndex(new THREE.BufferAttribute(index, 1));
  m.geometry(g, null);
}
const CABIN = [
  [-4.5, 0.02, 1.0, 0.02, 0.02, 2, 2], [-4.46, 0.14, 1.0, 0.11, 0.13, 2, 2], [-4.38, 0.27, 1.01, 0.21, 0.25, 2, 2], [-4.24, 0.41, 1.03, 0.32, 0.41, 2.1, 2], [-4.05, 0.53, 1.06, 0.41, 0.56, 2.2, 2.1],
  [-3.62, 0.67, 1.11, 0.5, 0.75, 2.4, 2.3], [-3.14, 0.735, 1.15, 0.54, 0.83, 2.6, 2.5], [-2.4, 0.75, 1.18, 0.57, 0.84, 2.7, 2.6], [-1.72, 0.7, 1.22, 0.55, 0.76, 2.5, 2.4],
  [-1.1, 0.55, 1.3, 0.44, 0.55, 2.2, 2.2], [-0.5, 0.36, 1.4, 0.3, 0.33, 2, 2], [0.2, 0.225, 1.49, 0.2, 0.21, 2, 2], [2.3, 0.155, 1.58, 0.145, 0.145, 2, 2], [4.2, 0.095, 1.655, 0.09, 0.09, 2, 2], [4.34, 0.02, 1.66, 0.02, 0.02, 2, 2],
];

/** A two-blade rotor one metre across, one deep in chord and thickness: vehicles-view.js scales it to each rotor. */
export function heliRotor(m) {
  const shade = [0.03, 0.03, 0.035], tip = [0.62, 0.47, 0.04], n = 8;
  const rows = [[0.055, 0.34, 1], [0.1, 0.36, 0.9], [0.13, 0.5, 0.62], [0.468, 0.5, 0.5], [0.47, 0.5, 0.5], [0.494, 0.46, 0.4], [0.5, 0.3, 0.2]];
  const p = (r, k) => { const [x, c, t] = r, a = (TAU * k) / n; return [x, Math.sin(a) * t * 0.5, Math.cos(a) * c]; };
  for (const s of [-1, 1]) for (let i = 1; i < rows.length; i++) for (let k = 0; k < n; k++) {
    const q = [p(rows[i - 1], k), p(rows[i - 1], k + 1), p(rows[i], k + 1), p(rows[i], k)].map(([x, y, z]) => [x * s, y, z * s]);
    const at = (TAU * (k + 0.5)) / n, want = [0, Math.sin(at), Math.cos(at) * s * 0.4], normal = (kk) => { const v = (TAU * kk) / n, l = Math.hypot(Math.sin(v), Math.cos(v) * 0.4); return [0, Math.sin(v) / l, (Math.cos(v) * 0.4 * s) / l]; };
    const c = i > 4 ? tip : shade, [A, B] = [normal(k), normal(k + 1)];
    m.tri(q[0], q[1], q[2], c, want, A, B, B); m.tri(q[0], q[2], q[3], c, want, A, B, A);
  }
  m.box(0.13, 1.6, 0.5, 0, 0, 0, shade);
  m.box(0.05, 2.4, 0.7, 0, 0.6, 0, [0.12, 0.12, 0.125]);
  return m;
}

/** Turning rotors: a disc over the mast and one at the tail for each helicopter in sight (at most `cap`). */
export class RotorBlur {
  constructor(group, cap, { main, tail }) {
    Object.assign(this, { group, cap, main, tail });
    this.meshes = [];
    this.used = 0;
  }
  /** 0 while the blades can be followed by eye, 1 once they are only a blur. */
  static at(rotor) { return THREE.MathUtils.smoothstep(rotor, 0.35, 0.8); }
  place(root, rotor, angle) {
    const blur = RotorBlur.at(rotor);
    if (blur <= 0 || this.used >= this.cap) return;
    let mesh = this.meshes[this.used];
    if (!mesh) {
      const state = airframeState();
      mesh = new THREE.Mesh(this.geometry ??= this.discs(), clearMaterial(state));
      mesh.name = 'turning rotors'; mesh.matrixAutoUpdate = false; mesh.renderOrder = 1;
      mesh.userData.state = state;
      this.meshes.push(mesh); this.group.add(mesh);
    }
    this.used++;
    mesh.visible = true;
    mesh.matrix.copy(root); mesh.matrixWorldNeedsUpdate = true;
    mesh.userData.state.uSpin.value.set(angle, blur * 3.6, 2, 0); // broad blades, slow enough for the eye to follow their streaks
  }
  end() {
    for (let i = this.used; i < this.meshes.length; i++) this.meshes[i].visible = false;
    this.used = 0;
  }
  discs() {
    const a = new AirMesh(2), seg = 56, tone = [0.01, 0.01, 0.011]; // as black as the blades
    a.with({ finish: 1, wear: 1 }, () => {
      const [mx, my, mz, md] = this.main, [tx, ty, tz, td] = this.tail;
      a.grid(2, seg + 1, (i, j) => { const t = (TAU * j) / seg, k = i ? 1 : 0.1; return [mx + Math.cos(t) * md * 0.5 * k, my + 0.05 * k, mz - Math.sin(t) * md * 0.5 * k, k, j / seg]; }, tone, { out: [0, 1, 0] });
      a.grid(2, 29, (i, j) => { const t = (TAU * j) / 28, k = i ? 1 : 0.1; return [tx, ty + Math.sin(t) * td * 0.5 * k, tz + Math.cos(t) * td * 0.5 * k, k, j / 28]; }, tone, { out: [1, 0, 0] });
    });
    const p = a.pack(), g = new THREE.BufferGeometry();
    for (const [name, array, size, norm] of [['position', p.position, 3], ['normal', p.normal, 4, true], ['aPaint', p.aPaint, 4], ['aSkin', p.aSkin, 4], ['uv', p.uv, 2]]) g.setAttribute(name, new THREE.BufferAttribute(array, size, !!norm));
    g.setIndex(new THREE.BufferAttribute(p.index, 1));
    return g;
  }
}
