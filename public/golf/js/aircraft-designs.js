// The seven aircraft of the field, drawn in code: shapes, paint, glass, gear and lamps in metres, nose toward -z, the
// origin on the pavement. Proportions follow the published dimensions of comparable types; names and liveries are the
// game's own, except N5807R, whose paint follows the family photos. Each design is a generator that fills a solid mesh
// `m` and a see-through mesh `g` (aircraft-geo.js) for one level of detail, pausing between parts so the caller can
// spread the work over frames.
import { AirMesh, CLEAR, DARK, FINISH as F, LAMP, PANEL as P, PART, foilAt, rounded, smoothTable } from './aircraft-geo.js';

/** A paint given as an sRGB hex value, in linear light. */
const C = (hex) => [hex >> 16, (hex >> 8) & 255, hex & 255].map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
const cream = C(0xf7efdd), wine = C(0x881329), red = C(0xc42536), navy = C(0x182330), white = C(0xe9ecee), orange = C(0xed5926), gold = C(0xf3bb48);
const alloy = [0.78, 0.79, 0.8], steel = [0.56, 0.55, 0.53], chrome = [0.86, 0.87, 0.88], rubber = [0.02, 0.0205, 0.021], black = [0.018, 0.019, 0.021];
const grey = C(0x8d999d), slate = C(0x4d5963), coal = C(0x272d33), night = C(0x1b1f24), pearl = [0.83, 0.856, 0.878], teal = [0.028, 0.392, 0.454], deep = [0.016, 0.055, 0.117];
const primer = C(0x7c8a5e), tan = [0.33, 0.27, 0.2], cloth = [0.13, 0.115, 0.1], panelGrey = [0.09, 0.095, 0.1];
const TYRE = { rubber, alloy, dark: steel };
const RED = [1, 0.05, 0.03], GREEN = [0.04, 1, 0.42], WARM = [1, 0.9, 0.72], COOL = [0.86, 0.93, 1];
const TAU = Math.PI * 2, deg = Math.PI / 180;

/** Grid lines through all of `edges`, no two further apart than `step`. */
function lines(edges, step) {
  const e = [...new Set(edges)].sort((a, b) => a - b), out = [e[0]];
  for (let i = 1; i < e.length; i++) {
    const n = Math.max(1, Math.ceil((e[i] - e[i - 1]) / step - 1e-6));
    for (let k = 1; k <= n; k++) out.push(e[i - 1] + ((e[i] - e[i - 1]) * k) / n);
  }
  return out;
}
/** A point on the outside of a hull shape: (z, t, lift, side) -> [x, y, z]. */
function skinOf(shape, side = 1) {
  const r = [];
  return (z, t, lift = 0) => {
    shape(z, r);
    const u = Math.max(-1, Math.min(1, t)), e = u < 0 ? r[4] : r[5], h = u < 0 ? r[2] : r[3];
    return [side * (r[0] * Math.sqrt(Math.max(0, 1 - Math.abs(u) ** e)) + lift), r[1] + u * h, z];
  };
}
const section = (x, y, z, chord, thick, camber = 0.02) => ({ at: [x, y, z], chord, thick, camber });
const fin = (y, z, chord, thick, x = 0) => ({ at: [x, y, z], chord, thick, camber: 0 });

/** The see-through half of a window opening, on the hull's own curve. */
function glaze(g, at, polygon, side, tint, opacity, { inner = 0, n = 5 } = {}) {
  let cz = 0, ct = 0;
  for (const [z, t] of polygon) { cz += z / polygon.length; ct += t / polygon.length; }
  const loop = polygon.length, rows = g.pick(n, 3, 2);
  g.with({ finish: CLEAR.PANE, panel: inner, wear: opacity }, () => g.grid(rows, loop + 1, (i, j) => {
    const k = 1 - i / (rows - 1) * 0.999, p = polygon[j % loop];
    return [...at(cz + (p[0] - cz) * k, ct + (p[1] - ct) * k, -0.004), p[0], p[1]];
  }, tint, { out: [side, 0.2, 0] }));
}

/** Navigation, tail, beacon and strobe lamps. tips: [x, y, z] of the right wing tip; the left mirrors it. */
function lamps(g, { tip, tail, beacons, size = 0.5, landing = [], strobes = null }) {
  const [x, y, z] = tip, wide = 55 * deg;
  g.lamp([x, y, z], GREEN, LAMP.NAV, size, wide, wide);
  g.lamp([-x, y, z], RED, LAMP.NAV, size, -wide, wide);
  g.lamp(tail, WARM, LAMP.TAIL, size * 0.8, Math.PI, 70 * deg);
  for (const b of beacons) g.lamp(b, RED, LAMP.BEACON, size * 1.5);
  for (const s of strobes ?? [[x, y, z + 0.12], [-x, y, z + 0.12]]) g.lamp(s, COOL, LAMP.STROBE, size * 1.9);
  for (const [at, part = 0] of landing) g.lamp(at, WARM, LAMP.LANDING, size * 1.7, 0, 38 * deg, part);
}

/** A landing gear leg: an oleo strut with its shiny piston, torque links, a drag brace and one axle's wheels. */
function leg(m, { at, top, r, wheels, part, spin, brace = null, thick = 0.09, door = null, paint = white }) {
  const [x, , z] = at, y = r;
  m.with({ part, finish: F.PAINT, panel: 0, wear: 0.25 }, () => {
    const mid = y + (top - y) * 0.42;
    m.rod([x, mid, z], [x, top, z], thick, thick * 1.15, paint, m.pick(14, 7, 4));
    m.with({ finish: F.METAL, wear: 0.05 }, () => m.rod([x, y, z], [x, mid + 0.02, z], thick * 0.62, thick * 0.62, chrome, m.pick(12, 6, 4)));
    if (m.level) {
      if (brace) m.rod([x, mid + (top - mid) * 0.35, z], brace, thick * 0.55, thick * 0.6, paint, m.pick(10, 5, 4));
      const reach = Math.max(...wheels.map(Math.abs));
      if (reach) m.with({ finish: F.METAL, wear: 0.5 }, () => m.rod([x - reach, y, z], [x + reach, y, z], thick * 0.6, thick * 0.6, steel, m.pick(10, 6, 4)));
    }
    if (m.level === 2) {
      const k = (mid - y) * 0.5; // torque links
      m.rod([x, y + 0.05, z + thick], [x, y + 0.05 + k * 0.5, z + thick + k * 0.55], thick * 0.24, thick * 0.24, steel, 5);
      m.rod([x, y + 0.05 + k * 0.5, z + thick + k * 0.55], [x, mid + 0.02, z + thick], thick * 0.24, thick * 0.24, steel, 5);
      m.with({ finish: F.RUBBER }, () => m.rod([x + thick * 1.1, y + 0.1, z], [x + thick * 1.2, top - 0.1, z], 0.012, 0.012, black, 5)); // brake line
    }
    if (door && m.level && door[3]) for (const k of [-0.28, 0.28]) m.rod([x, door[4] + k * door[1], z], [x + door[3], door[4] + k * door[1], z + (door[5] ?? 0)], 0.018, 0.018, steel, 5); // the links that carry the door
    if (door && m.level) m.box(door[0], door[1], door[2], x + (door[3] ?? 0), door[4], z + (door[5] ?? 0), door[6] ?? paint);
  });
  for (const w of wheels) m.wheel(x + w, y, z, r, door?.wide ?? r * 0.62, Math.sign(w) || 1, spin, TYRE);
}

/** A high-bypass engine: lip, cowl, fan, core and plug. */
function turbofan(m, x, y, z, r, len, colour, lip = chrome) {
  const seg = m.pick(40, 22, 10), Z = (a) => a * len;
  m.with({ finish: F.METAL, panel: 0, wear: 0.12 }, () => m.lathe([x, y, z], 'z', m.pick(
    [[Z(0.05), r * 0.8], [Z(0.02), r * 0.812], [Z(0.004), r * 0.845], [0, r * 0.875], [Z(0.006), r * 0.91], [Z(0.024), r * 0.945], [Z(0.055), r * 0.972]],
    [[Z(0.05), r * 0.8], [0, r * 0.875], [Z(0.055), r * 0.972]], [[0, r * 0.8], [Z(0.05), r * 0.97]]), seg, lip));
  m.with({ finish: F.PAINT, panel: P.TRANSPORT, wear: 0.05 }, () => m.lathe([x, y, z], 'z', m.pick(
    [[Z(0.055), r * 0.972], [Z(0.13), r], [Z(0.3), r * 1.005], [Z(0.48), r * 0.985], [Z(0.62), r * 0.93], [Z(0.72), r * 0.865]],
    [[Z(0.055), r * 0.972], [Z(0.25), r], [Z(0.5), r * 0.98], [Z(0.72), r * 0.865]], [[Z(0.05), r * 0.97], [Z(0.3), r], [Z(0.72), r * 0.865]]), seg, colour));
  if (m.level) {
    m.with({ finish: F.MATTE, panel: 0, ao: 0.5 }, () => m.lathe([x, y, z], 'z', [[Z(0.05), r * 0.8], [Z(0.12), r * 0.79], [Z(0.17), r * 0.79]], seg, grey, { inside: true }));
    m.with({ finish: F.MATTE, ao: 0.35 }, () => m.lathe([x, y, z], 'z', [[Z(0.72), r * 0.855], [Z(0.62), r * 0.8]], seg, DARK, { inside: true }));
  }
  // the fan itself: a shallow cone whose blades the shader draws, and the spinner with its spiral
  const fan = Z(m.level ? 0.165 : 0.02);
  m.with({ finish: F.FAN, panel: 0, ao: m.level ? 0.7 : 0.5 }, () => {
    m.grid(2, seg + 1, (i, j) => { const t = (TAU * j) / seg, k = i ? 0.8 : 0.24; return [x + Math.cos(t) * r * k, y + Math.sin(t) * r * k, z + fan - (i ? 0 : 0.03 * r), k, j / seg]; }, [0.32, 0.33, 0.35], { out: [0, 0, -1] });
  });
  m.with({ finish: F.PAINT, panel: 0 }, () => m.lathe([x, y, z + fan], 'z', m.pick([[-0.36 * r, 0.01], [-0.3 * r, 0.08 * r], [-0.17 * r, 0.17 * r], [0, 0.245 * r]], [[-0.36 * r, 0.01], [-0.15 * r, 0.18 * r], [0, 0.245 * r]], [[-0.3 * r, 0.01], [0, 0.245 * r]]), m.pick(20, 10, 6), black));
  m.with({ finish: F.METAL, panel: P.HOT, wear: 0.45 }, () => {
    m.lathe([x, y, z], 'z', m.pick([[Z(0.62), r * 0.62], [Z(0.8), r * 0.56], [Z(0.93), r * 0.44]], [[Z(0.62), r * 0.62], [Z(0.93), r * 0.44]], [[Z(0.7), r * 0.6], [Z(0.93), r * 0.44]]), seg, steel);
    m.lathe([x, y, z], 'z', m.pick([[Z(0.84), r * 0.3], [Z(0.95), r * 0.25], [Z(1.06), r * 0.02]], [[Z(0.84), r * 0.3], [Z(1.06), r * 0.02]], [[Z(0.9), r * 0.3], [Z(1.04), r * 0.02]]), m.pick(20, 10, 5), steel);
  });
}

/** A pylon between an engine and the wing above it: rows [z, bottom, top], thickness w. */
function pylon(m, x, rows, w, colour) {
  m.with({ finish: F.PAINT, panel: P.TRANSPORT, wear: 0.12 }, () => {
    const z0 = rows[0][0], z1 = rows[rows.length - 1][0];
    for (const s of [-1, 1]) m.grid(rows.length, 2, (i, j) => { const [z, lo, hi] = rows[i], k = (z - z0) / (z1 - z0), t = w * Math.sin(Math.PI * (0.12 + 0.8 * k)); return [x + s * t, j ? hi : lo, z, z, j]; }, colour, { out: [s, 0, 0] });
    m.grid(rows.length, 2, (i, j) => { const [z, , hi] = rows[i], k = (z - z0) / (z1 - z0), t = w * Math.sin(Math.PI * (0.12 + 0.8 * k)); return [x + (j ? t : -t), hi, z]; }, colour, { out: [0, 1, 0] });
    m.grid(2, 2, (i, j) => { const [z, lo, hi] = rows[0], t = w * Math.sin(Math.PI * 0.12); return [x + (j ? t : -t), i ? hi : lo, z]; }, colour, { out: [0, 0, -1] });
  });
}

// ---------------------------------------------------------------- N5807R

const SKY = smoothTable([
  [-3.06, 0.06, 1.37, 0.07, 0.07, 2.2, 2.2], [-3.035, 0.235, 1.37, 0.29, 0.27, 2.5, 2.5], [-2.98, 0.345, 1.37, 0.37, 0.335, 2.8, 2.8], [-2.91, 0.405, 1.37, 0.415, 0.367, 3.05, 3.05],
  [-2.6, 0.465, 1.37, 0.495, 0.393, 3.05, 3.05], [-1.93, 0.529, 1.37, 0.536, 0.405, 3.05, 3.05], [-1.76, 0.564, 1.37, 0.527, 0.45, 3.05, 3.05],
  [-1.23, 0.594, 1.37, 0.54, 0.803, 3.05, 3.05], [-1.04, 0.599, 1.37, 0.539, 0.838, 3.05, 3.05], [-0.12, 0.608, 1.37, 0.54, 0.84, 3.05, 3.05],
  [0.25, 0.594, 1.37, 0.535, 0.792, 3.05, 3.05], [0.84, 0.541, 1.37, 0.491, 0.478, 2.9, 2.9], [1.17, 0.474, 1.375, 0.459, 0.341, 2.5, 2.5],
  [2.63, 0.314, 1.396, 0.327, 0.284, 2.2, 2.2], [4.32, 0.157, 1.44, 0.213, 0.193, 2.2, 2.2], [4.86, 0.091, 1.46, 0.128, 0.125, 2.2, 2.2], [5.04, 0.012, 1.47, 0.034, 0.045, 2.2, 2.2],
]);
/** The family livery: cream over oxblood with a navy cowling and thin coach lines, by height round the section. */
const SKY_BANDS = [-0.68, 0.026, 0.054, 0.108, 0.128, 0.169];
function skyPaint(z, t) {
  const cowl = z < -1.76;
  if (t <= -0.68) return cream;
  if (t <= 0.026) return cowl ? red : wine;
  if (z < -3.0) return wine;
  if (t <= 0.054) return cream;
  if (t <= 0.108) return navy;
  if (t <= 0.128) return cream;
  if (t <= 0.169) return wine;
  return cowl ? navy : cream;
}
const SKY_PANES = [
  [[-1.585, 0.235], [-1.18, 0.817], [-1.07, 0.861], [-0.453, 0.849], [-0.406, 0.774], [-0.389, 0.23]],
  [[-0.302, 0.23], [-0.314, 0.814], [0.15, 0.795], [0.345, 0.675], [0.54, 0.415], [0.52, 0.229]],
  [[0.635, 0.25], [0.71, 0.6], [0.805, 0.61], [1.092, 0.365], [1.086, 0.259]],
];
const SKY_SCREEN = [[-1.742, 1.001], [-1.735, 0.32], [-1.69, 0.265], [-1.645, 0.265], [-1.3, 0.79], [-1.215, 0.87], [-1.2, 1.001]];
// Registration strokes: squared aircraft lettering traced from the side-on photograph.
const LETTERS = [
  [[[0, 0], [0, 1], [0.65, 0], [0.65, 1]]],
  [[[0.65, 1], [0, 1], [0, 0.56], [0.52, 0.56], [0.65, 0.43], [0.65, 0.14], [0.52, 0], [0, 0]]],
  [[[0.15, 0.52], [0, 0.63], [0, 0.87], [0.15, 1], [0.53, 1], [0.65, 0.87], [0.65, 0.63], [0.53, 0.52], [0.15, 0.52], [0, 0.39], [0, 0.13], [0.15, 0], [0.53, 0], [0.65, 0.13], [0.65, 0.39], [0.53, 0.52]]],
  [[[0.15, 0], [0, 0.14], [0, 0.86], [0.15, 1], [0.51, 1], [0.65, 0.86], [0.65, 0.14], [0.51, 0], [0.15, 0]]],
  [[[0, 1], [0.65, 1], [0.23, 0]]],
  [[[0, 0], [0, 1], [0.51, 1], [0.65, 0.86], [0.65, 0.64], [0.51, 0.5], [0, 0.5]], [[0.31, 0.5], [0.65, 0]]],
];
function registration(m, side, at) {
  const steps = m.pick(3, 1, 1);
  for (const [i, paths] of LETTERS.entries()) for (const path of paths) for (let k = 1; k < path.length; k++) {
    const [a, b] = path[k - 1], [c, d] = path[k], len = Math.hypot(c - a, d - b), dx = (c - a) / len, dy = (d - b) / len;
    m.grid(steps + 1, 2, (n, j) => {
      const f = n / steps, dir = n === 0 ? -1 : n === steps ? 1 : 0, across = j ? 1 : -1;
      const x = a + (c - a) * f + dir * dx * 0.042 - dy * across * 0.075, y = b + (d - b) * f + dir * dy * 0.042 + dx * across * 0.075;
      return at(1.77 - side * ((i - 2.5) * 0.842 + x - 0.325) * 0.284, -0.584 + y * 0.565, 0.004);
    }, cream, { out: [side, 0, 0] });
  }
}

function* sky(m, g) {
  const L = m.level, far = L === 0;
  const zs = far ? [-3.06, -3.0, -2.6, -1.76, -1.23, -0.35, 0.55, 1.17, 2.63, 4.32, 5.04] : lines([-3.06, -3.035, -3.0, -2.95, -2.91, -2.76, -2.6, -1.76, -1.23, 0.84, 1.17, 5.04, 4.86, 4.32], m.pick(0.15, 0.55, 1));
  const ts = far ? [-1, -0.68, 0.026, 0.169, 0.24, 0.82, 1] : lines([-1, -0.96, -0.84, ...SKY_BANDS, 0.3, 0.6, 0.81, 0.92, 0.98, 1], m.pick(0.13, 0.3, 1));
  const panes = SKY_PANES.map((p) => rounded(p, 0.05, m.pick(3, 1, 0))), screen = rounded(SKY_SCREEN, 0.02, 0);
  const holes = far ? [] : [...panes, screen];
  const glass = [0.03, 0.045, 0.055];
  m.hull(SKY, zs, ts, (z, t) => {
    if (far && t > 0.24 && z > -1.76 && z < 1.17 && (t < 0.82 || z < -1.23)) return [glass, F.GLASS, 0, 0];
    const belly = t < -0.5 && z > -2.2 && z < 2.4 ? 0.3 * (1 - Math.abs(z) / 3) : t < -0.3 && z > -1.8 && z < 0 ? 0.1 : 0.015;
    return [skyPaint(z, t), F.PAINT, belly, z < -1.76 ? P.COWL : P.LIGHT];
  }, { holes });
  yield;
  if (!far) {
    // the cabin: lining, floor, firewall and seats behind real openings
    const inside = 0.028, zin = lines([-1.72, -1.23, 0.84, 1.3], m.pick(0.24, 0.8)), tin = lines([-0.62, 0.2, 0.6, 0.86, 1], m.pick(0.2, 0.4));
    m.with({ finish: F.MATTE, panel: 0, wear: 0, ao: 0.62 }, () => {
      m.hull(SKY, zin, tin, (z, t) => (t < 0.2 ? tan : t > 0.86 ? [0.5, 0.47, 0.41] : [0.4, 0.37, 0.32]), { inside, holes });
      m.flat([[-0.5, 1.04, -1.72], [0.5, 1.04, -1.72], [0.46, 1.09, 1.3], [-0.46, 1.09, 1.3]], cloth, [0, 1, 0]);
      m.flat([[-0.42, 1.08, 1.3], [0.42, 1.08, 1.3], [0.36, 1.66, 1.3], [-0.36, 1.66, 1.3]], tan, [0, 0, -1]);
      const seat = [0.2, 0.052, 0.045], trim = [0.36, 0.31, 0.24];
      for (const x of [-0.27, 0.27]) {
        m.pad(x, 1.27, -0.66, 0.215, 0.065, 0.235, seat);
        m.pad(x, 1.59, -0.4, 0.205, 0.31, 0.055, seat, { rx: 0.2 });
        if (L === 2) { m.pad(x, 1.59, -0.434, 0.13, 0.24, 0.045, trim, { rx: 0.2 }); m.rod([x - 0.17, 1.05, -0.8], [x - 0.17, 1.22, -0.78], 0.012, 0.012, steel); m.rod([x + 0.17, 1.05, -0.5], [x + 0.17, 1.22, -0.52], 0.012, 0.012, steel); }
      }
      m.pad(0, 1.26, 0.27, 0.47, 0.07, 0.24, seat);
      m.pad(0, 1.56, 0.55, 0.45, 0.28, 0.055, seat, { rx: 0.22 });
    });
    m.with({ part: PART.DECK, finish: F.MATTE, panel: 0, ao: 0.6 }, () => {
      m.box(1.0, 0.42, 0.05, 0, 1.55, -1.43, panelGrey);
      m.pad(0, 1.775, -1.55, 0.5, 0.022, 0.17, black);
      for (const x of [-0.27, 0.27]) { m.rod([x, 1.55, -1.42], [x, 1.56, -1.2], 0.014, 0.014, steel); m.box(0.27, 0.035, 0.03, x, 1.56, -1.19, black); }
    });
  }
  yield;
  for (const s of [-1, 1]) {
    const at = skinOf(SKY, s), out = [s, 0, 0];
    if (far) continue;
    if (L) registration(m, s, at);
    m.with({ panel: 0, wear: 0 }, () => {
      const inner = (z, t) => { const p = at(z, t, -0.03); return p; };
      for (const p of [...panes, screen]) {
        if (L === 2) m.with({ finish: F.MATTE, ao: 0.7 }, () => { for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; if (Math.abs(a[1]) > 1 && Math.abs(b[1]) > 1) continue; const q = [at(...a), at(...b), inner(...b), inner(...a)]; const mid = panes.includes(p) ? [p.reduce((v, r) => v + r[0], 0) / p.length, p.reduce((v, r) => v + r[1], 0) / p.length] : [-1.5, 0.7]; const c = at(...mid); m.flat(q, black, [0, c[1] - (q[0][1] + q[1][1]) / 2, c[2] - (q[0][2] + q[1][2]) / 2]); } });
        m.with({ finish: F.PAINT }, () => m.trace(at, p === screen ? p.slice(1, 6) : p, 0.026, navy, out, { lift: 0.0035, tall: 0.84, closed: p !== screen }));
        glaze(g, at, p, s, [0.10, 0.13, 0.14], 0.16);
      }
      if (L === 2) {
        const seam = (path, w = 0.005, tone = DARK) => m.with({ finish: F.MATTE }, () => m.trace(at, path, w, tone, out, { lift: 0.0012, tall: path[0][1] < 0 ? 0.54 : 0.84 }));
        seam([[-1.674, 0.227], [-1.672, -0.2], [-1.67, -0.54], [-1.62, -0.63], [-1.555, -0.65], [-1, -0.65], [-0.392, -0.649], [-0.345, -0.62], [-0.334, -0.57], [-0.336, -0.1], [-0.337, 0.2]]);
        seam([[-1.744, -0.61], [-1.746, -0.2], [-1.748, 0.2], [-1.75, 0.62]], 0.006); // cowling break
        seam([[-1.93, 0.21], [-2.35, 0.21], [-2.9, 0.2]], 0.004);
        seam([[0.62, -0.5], [0.62, 0.05], [1.1, 0.05], [1.1, -0.42], [1.06, -0.5], [0.62, -0.5]], 0.004); // baggage door
        m.with({ finish: F.METAL, wear: 0.1 }, () => {
          const a = at(-0.6, 0.0, 0.016), b = at(-0.44, 0.0, 0.016);
          m.rod(a, b, 0.011, 0.009, chrome); m.rod(at(-0.6, 0, 0), a, 0.01, 0.01, chrome);
          m.rod(at(-0.9, -0.93, 0), [s * 0.5, 0.78, -0.72], 0.012, 0.012, steel); m.box(0.11, 0.014, 0.14, s * 0.52, 0.775, -0.72, black); // step
        });
      }
    });
  }
  yield;
  // nose bowl: cooling inlets each side of the spinner, the carburettor intake below, lamps and the exhaust stack
  m.with({ finish: F.MATTE, panel: 0, ao: 0.35 }, () => {
    for (const s of [-1, 1]) m.blob(s * 0.225, 1.42, -3.018, 0.135, 0.068, 0.05, DARK, m.pick(18, 9, 5), m.pick(8, 5, 3));
    if (L) m.pad(0, 1.075, -3.005, 0.09, 0.05, 0.03, DARK);
  });
  if (L === 2) {
    m.with({ finish: F.PAINT, panel: 0 }, () => { for (const s of [-1, 1]) m.grid(5, 19, (i, j) => { const t = (TAU * j) / 18, a = (TAU * i) / 4, w = 0.012; return [s * 0.225 + Math.cos(t) * (0.137 + Math.cos(a) * w), 1.42 + Math.sin(t) * (0.07 + Math.cos(a) * w), -3.05 + Math.abs(Math.cos(t)) * 0.028 + Math.sin(a) * w]; }, wine, { out: 'away' }); });
    m.with({ finish: F.METAL, wear: 0.7, panel: P.HOT }, () => { m.rod([0.2, 0.86, -2.2], [0.21, 0.68, -2.06], 0.032, 0.034, steel, 12); });
    m.with({ finish: F.MATTE, ao: 0.2 }, () => m.flat(Array.from({ length: 10 }, (_, i) => [0.21 + 0.03 * Math.cos(i * TAU / 10), 0.679 + 0.012 * Math.sin(i * TAU / 10), -2.059 + 0.028 * Math.sin(i * TAU / 10)]), DARK, [0, -1, 0.5]));
  }
  // spinner and propeller
  m.with({ finish: F.PAINT, panel: 0, wear: 0 }, () => m.lathe([0, 1.373, 0], 'z', m.pick([[-3.435, 0.006], [-3.425, 0.03], [-3.38, 0.08], [-3.29, 0.127], [-3.2, 0.157], [-3.12, 0.172], [-3.045, 0.174]], [[-3.435, 0.006], [-3.36, 0.092], [-3.2, 0.157], [-3.045, 0.174]], [[-3.435, 0.006], [-3.25, 0.14], [-3.045, 0.174]]), m.pick(28, 14, 7), navy));
  m.blades([0, 1.373, -3.12], PART.PROP1, 0.921, 2, [0.36, 0.37, 0.385], black, { chord: 0.165, pitch: 1.4, hub: 0 });
  g.disc([0, 1.373, -3.12], 0.921, [0.36, 0.37, 0.385]);
  yield;
  m.with({ finish: F.PAINT, panel: P.LIGHT, wear: 0.02 }, () => m.both(() => {
    m.wing([section(0, 2.185, -1.39, 1.58, 0.135), section(3.37, 2.25, -1.39, 1.57, 0.13), section(5.29, 2.305, -1.25, 1.07, 0.125), section(5.44, 2.31, -1.215, 0.98, 0.115)], [0, 1, 0], cream, {
      moving: [{ part: PART.FLAP_R, from: 0.115, to: 0.612, hinge: 0.75 }, { part: PART.AIL_R, from: 0.618, to: 0.975, hinge: [0.76, 0.76, 0.73, 0.73] }], round: 0.05, gap: 0.01,
    });
  }));
  yield;
  m.both(() => {
    m.with({ finish: F.PAINT, panel: 0, wear: 0.02 }, () => {
      m.rod([0.5, 0.944, -1.36], [3.687, 2.2, -0.86], 0.082, 0.075, cream, m.pick(12, 6, 4), { flat: 0.36 });
      if (L) { m.pad(3.69, 2.185, -0.86, 0.15, 0.035, 0.12, cream); m.pad(0.51, 0.945, -1.36, 0.045, 0.05, 0.12, cream); }
      // tailplane with its elevator, cream edge
      m.with({ panel: P.LIGHT }, () => m.wing([section(0.045, 1.49, 3.42, 1.17, 0.1, 0), section(1.713, 1.49, 3.75, 0.89, 0.09, 0), section(1.76, 1.49, 3.78, 0.85, 0.08, 0)], [0, 1, 0], wine, {
        moving: [{ part: PART.ELEV_R, from: 0.09, to: 0.99, hinge: 0.58, colour: wine }], bands: [[0.045, cream]], round: 0.035, gap: 0.01,
      }));
      // spring steel main leg, wheel and brake
      m.rod([0.42, 0.965, -0.115], [1.045, 0.262, 0.118], 0.074, 0.05, cream, m.pick(12, 6, 4), { flat: 0.6 });
    });
    m.with({ finish: F.METAL, wear: 0.5 }, () => m.rod([1.0, 0.215, 0.125], [1.1, 0.208, 0.125], 0.03, 0.026, steel));
    m.wheel(1.075, 0.208, 0.125, 0.208, 0.155, 1, PART.AXLE_R, TYRE);
    if (L === 2) {
      m.with({ finish: F.METAL, wear: 0.3 }, () => { m.lathe([0.985, 0.208, 0.125], 'x', [[0, 0.02], [0, 0.1], [0.008, 0.1], [0.008, 0.02]], 20, steel); m.box(0.05, 0.05, 0.07, 0.985, 0.3, 0.14, steel); });
      m.with({ finish: F.PAINT, panel: 0 }, () => { m.lathe([2.0, 2.352, -0.95], 'y', [[-0.01, 0.045], [0.008, 0.045], [0.012, 0.035], [0.013, 0.002]], 16, steel); m.rod([3.55, 2.16, -0.6], [3.55, 2.115, -0.6], 0.012, 0.012, steel); }); // fuel cap, tie-down
    }
    m.with({ finish: F.GLASS, panel: 0 }, () => { if (L) m.blob(5.47, 2.3, -1.1, 0.05, 0.028, 0.075, [0.02, 0.2, 0.09], m.pick(10, 6)); });
  });
  if (L) m.with({ finish: F.GLASS, panel: 0 }, () => m.blob(-5.473, 2.3, -1.1, 0.05, 0.03, 0.077, [0.3, 0.012, 0.01], m.pick(10, 6)));
  yield;
  // fin and rudder with the wine rudder, navy coach line and cream leading edge
  m.with({ finish: F.PAINT, panel: P.LIGHT, wear: 0.02 }, () => {
    m.wing([fin(1.5, 3.343, 1.507, 0.068), fin(1.872, 3.67, 1.286, 0.075), fin(2.74, 4.432, 0.776, 0.09)], [1, 0, 0], wine, {
      moving: [{ part: PART.RUD_L, from: 0.06, to: 0.99, hinge: [0.70, 0.66, 0.57], colour: wine }], bands: [[[0.578, 0.52, 0.41], cream], [[0.622, 0.565, 0.475], navy], [[0.684, 0.635, 0.56], cream]], round: 0.045, gap: 0.01,
    });
    for (const s of [-1, 1]) m.flat([[s * 0.004, 1.66, 2.7], [s * 0.03, 1.62, 3.55], [s * 0.034, 1.9, 3.72]], cream, [s, 0.1, 0]); // dorsal fillet
    if (L) m.rod([0, 1.655, 2.7], [0, 1.9, 3.7], 0.004, 0.034, cream, 8);
  });
  // nose gear: oleo, fork, torque links and the steering collar
  m.with({ part: PART.LEG_N, finish: F.PAINT, panel: 0, wear: 0.15 }, () => {
    m.rod([0, 0.52, -2.32], [0, 0.95, -2.2], 0.036, 0.04, cream, m.pick(12, 6, 4));
    if (L) {
      m.with({ finish: F.METAL, wear: 0.05 }, () => m.rod([0, 0.43, -2.345], [0, 0.55, -2.312], 0.026, 0.026, chrome, m.pick(10, 5)));
      for (const s of [-1, 1]) m.rod([s * 0.05, 0.43, -2.345], [s * 0.088, 0.183, -2.386], 0.02, 0.016, cream, m.pick(8, 5), { flat: 0.6 });
      m.box(0.14, 0.03, 0.05, 0, 0.44, -2.345, cream);
      m.with({ finish: F.METAL, wear: 0.4 }, () => m.rod([-0.095, 0.183, -2.386], [0.095, 0.183, -2.386], 0.014, 0.014, steel));
    }
    if (L === 2) for (const [a, b] of [[[0, 0.45, -2.3], [0, 0.56, -2.21]], [[0, 0.56, -2.21], [0, 0.66, -2.26]]]) m.rod(a, b, 0.012, 0.012, steel, 5);
  });
  m.hinge(PART.LEG_N, [0, 0.95, -2.2], [0, 0.18, -2.386]);
  m.wheel(0, 0.183, -2.386, 0.183, 0.13, 1, PART.AXLE_N, TYRE);
  if (L) {
    // aerials, pitot, cabin vents and lamp lenses
    m.with({ finish: F.PAINT, panel: 0 }, () => {
      m.rod([0, 2.3, -0.32], [0, 2.745, -0.114], 0.009, 0.003, alloy, 5);
      m.blob(0, 2.8, 4.66, 0.045, 0.055, 0.045, [0.5, 0.01, 0.01], m.pick(12, 6));
      m.rod([0, 2.72, 4.66], [0, 2.77, 4.66], 0.03, 0.03, black);
      m.rod([-3.0, 2.12, -1.0], [-3.0, 2.06, -1.02], 0.012, 0.01, alloy, 5); m.rod([-3.0, 2.06, -1.0], [-3.0, 2.06, -1.3], 0.009, 0.007, steel, 5);
      if (L === 2) { m.rod([0.12, 2.31, 0.3], [0.16, 2.62, 0.5], 0.006, 0.002, white, 5); m.box(0.012, 0.09, 0.14, 0, 0.8, 0.9, white); m.rod([0, 1.5, 5.0], [0, 1.42, 5.12], 0.012, 0.012, steel); }
    });
    m.with({ finish: F.GLASS, panel: 0 }, () => { for (const s of [-1, 1]) m.blob(s * 0.345, 1.235, -2.945, 0.045, 0.045, 0.03, [0.55, 0.55, 0.52], m.pick(12, 6)); m.blob(0, 2.72, 5.19, 0.02, 0.03, 0.03, [0.6, 0.6, 0.58], 8); });
  }
  lamps(g, { tip: [5.5, 2.303, -1.1], tail: [0, 2.72, 5.215], beacons: [[0, 2.82, 4.66]], size: 0.34, landing: [[[0.345, 1.235, -2.97]], [[-0.345, 1.235, -2.97]]] });
}

// ---------------------------------------------------------------- Meridian (twin-engine airliner)

const TWIN = smoothTable([
  [-19, 0.03, 3.74, 0.03, 0.03, 2, 2], [-18.93, 0.23, 3.74, 0.21, 0.22, 2, 2], [-18.7, 0.5, 3.76, 0.46, 0.5, 2, 2], [-18.2, 0.87, 3.82, 0.84, 0.86, 2, 2],
  [-17.5, 1.24, 3.92, 1.2, 1.16, 2, 2], [-16.7, 1.53, 4.02, 1.52, 1.52, 2, 2], [-15.6, 1.8, 4.1, 1.82, 1.85, 2, 2], [-14.2, 1.94, 4.13, 1.98, 1.99, 2, 2], [-12.6, 1.975, 4.13, 2.02, 2.02, 2, 2],
  [8.6, 1.975, 4.13, 2.02, 2.02, 2, 2], [11, 1.86, 4.27, 1.86, 1.89, 2, 2], [13.5, 1.55, 4.62, 1.52, 1.56, 2, 2], [16, 1.08, 5.08, 1.05, 1.12, 2, 2], [18.2, 0.58, 5.47, 0.56, 0.62, 2, 2], [19.3, 0.29, 5.64, 0.28, 0.32, 2, 2], [19.62, 0.13, 5.7, 0.12, 0.14, 2, 2],
]);
const TWIN_DECK = [
  [[-17.66, 0.975], [-17.5, 0.62], [-16.86, 0.74], [-16.86, 0.975]],
  [[-17.44, 0.565], [-17.1, 0.24], [-16.42, 0.3], [-16.78, 0.7]],
  [[-17.0, 0.22], [-16.3, 0.27], [-15.95, 0.27], [-15.95, 0.5], [-16.32, 0.55]].slice(1),
];

function door(m, at, s, z, y0, y1, w, base, up) {
  // the outline of a door, its window and its handle, on a body whose section is round there
  const t = (y) => (y - base) / up, path = rounded([[z - w / 2, t(y0)], [z + w / 2, t(y0)], [z + w / 2, t(y1)], [z - w / 2, t(y1)]], 0.09, 3).map((p) => p);
  const steps = [];
  for (let i = 0; i < path.length; i++) { const a = path[i], b = path[(i + 1) % path.length], n = Math.abs(b[1] - a[1]) > 0.3 ? 5 : 1; for (let k = 0; k < n; k++) steps.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]); }
  m.with({ finish: F.PAINT, panel: 0 }, () => m.trace(at, steps, 0.05, steel, [s, 0, 0], { lift: 0.004, tall: up, closed: true }));
  m.with({ finish: F.MATTE, panel: 0 }, () => m.trace(at, steps, 0.012, DARK, [s, 0, 0], { lift: 0.006, tall: up, closed: true }));
  m.with({ finish: F.METAL, wear: 0.3, panel: 0 }, () => m.rod(at(z - 0.12, t(y0 + (y1 - y0) * 0.5), 0.02), at(z + 0.12, t(y0 + (y1 - y0) * 0.5), 0.02), 0.018, 0.018, steel, 6));
}

/** Seats, glareshield and a softly lit panel behind an airliner's or freighter's windscreen. */
function flightDeck(m, y, z, half, tone = panelGrey) {
  m.with({ part: PART.DECK, finish: F.MATTE, panel: 0, ao: 0.6 }, () => {
    m.flat([[-half, y - 0.72, z - 0.6], [half, y - 0.72, z - 0.6], [half, y - 0.72, z + 1.9], [-half, y - 0.72, z + 1.9]], cloth, [0, 1, 0]);
    m.flat([[-half, y - 0.72, z + 1.9], [half, y - 0.72, z + 1.9], [half * 0.8, y + 0.9, z + 1.9], [-half * 0.8, y + 0.9, z + 1.9]], tone, [0, 0, -1]);
    m.box(half * 1.7, 0.5, 0.1, 0, y - 0.25, z - 0.1, tone);
    m.pad(0, y + 0.03, z - 0.3, half * 0.86, 0.035, 0.32, black);
    for (const x of [-half * 0.42, half * 0.42]) { m.pad(x, y - 0.45, z + 0.95, 0.25, 0.08, 0.26, cloth); m.pad(x, y - 0.02, z + 1.25, 0.24, 0.42, 0.07, cloth, { rx: 0.12 }); m.pad(x, y + 0.46, z + 1.32, 0.13, 0.1, 0.05, cloth); }
  });
}

function* twin(m, g, frame) {
  const L = m.level, far = L === 0;
  const doors = [[-13.3, 3.02, 4.96, 0.94], [-1.32, 3.75, 4.85, 0.6], [10.05, 3.1, 4.96, 0.86]];
  const zs = far ? [-19, -18.7, -17.5, -15.6, -12.3, -4, 4, 9.7, 13.5, 16, 19.62] : lines([-19, -18.93, -18.8, -18.7, -18.45, -18.2, -17.5, -12.35, 8.6, 9.55, 11, 13.5, 16, 18.2, 19.3, 19.62], m.pick(0.5, 1.7));
  const ts = far ? [-1, -0.72, -0.03, 0.12, 0.42, 0.75, 1] : lines([-1, -0.96, -0.72, -0.03, 0.12, 0.17, 0.37, 0.7, 0.92, 0.98, 1], m.pick(0.12, 0.34));
  const holes = L === 2 ? TWIN_DECK.map((p) => rounded(p, 0.05, 2)) : [];
  const inPane = (z, t) => z > -17.7 && z < -16.1 && t > 0.3 && t < 0.98;
  m.hull(TWIN, zs, ts, (z, t) => {
    const soot = t < -0.6 && z > -4 && z < 14 ? 0.16 : 0.03;
    if (L < 2 && inPane(z, t) && (z < -16.6 ? t > 0.3 + (z + 17.7) * 0.2 : t < 0.62)) return [[0.02, 0.025, 0.03], F.GLASS, 0, 0];
    if (z > -19 && t > -0.03 && t < 0.12 && z > -15.6 && z < 13.5) return [orange, F.PAINT, 0.02, P.TRANSPORT];
    if (t < -0.72) return [grey, F.PAINT, soot, P.TRANSPORT];
    return [white, t > 0.12 && t < 0.42 && z > -12.35 && z < 9.6 ? F.PORTS : F.PAINT, soot, P.TRANSPORT];
  }, { holes });
  frame.ports = [[0.533, 4.66, 0.115, 0.17]];
  yield;
  for (const s of [-1, 1]) {
    const at = skinOf(TWIN, s);
    if (L === 2) {
      for (const [z, y0, y1, w] of doors) door(m, at, s, z, y0, y1, w, 4.13, 2.02);
      for (const p of holes) { glaze(g, at, p, s, [0.05, 0.065, 0.07], 0.3); m.with({ finish: F.PAINT, panel: 0 }, () => m.trace(at, p, 0.05, steel, [s, 0, 0], { lift: 0.004, tall: 1.4, closed: true })); }
      m.with({ finish: F.MATTE, panel: 0 }, () => { for (const z of [-15.1, -14.7]) m.blob(...at(z, -0.15, 0), 0.02, 0.05, 0.05, DARK, 8); });
      m.with({ finish: F.METAL, panel: 0, wear: 0.2 }, () => { for (const t of [-0.1, 0.02]) { const p = at(-17.7, t, 0.08); m.rod(at(-17.7, t, 0), p, 0.012, 0.012, steel, 5); m.rod(p, [p[0], p[1], p[2] - 0.22], 0.012, 0.008, steel, 5); } });
    }
  }
  if (L === 2) flightDeck(m, 4.55, -16.6, 1.25);
  yield;
  const wingRows = [section(0, 3.0, -4.86, 9.18, 0.115), section(1.9, 3.12, -3.94, 8.23, 0.115), section(7, 3.457, -1.478, 5.606, 0.112), section(17.65, 4.971, 4.933, 1.786, 0.1)];
  m.with({ finish: F.PAINT, panel: P.TRANSPORT, wear: 0.06 }, () => m.both(() => {
    const paint = C(0xb9c0c5);
    m.wing(wingRows, [0, 1, 0], paint, {
      moving: [{ part: PART.FLAP_R, from: 0.118, to: 0.385, hinge: [0.8, 0.79, 0.72, 0.7] }, { part: PART.FLAPO_R, from: 0.402, to: 0.735, hinge: 0.72 }, { part: PART.AIL_R, from: 0.75, to: 0.955, hinge: 0.74 }],
      bands: [[0.075, chrome.map((v) => v * 0.8)]], gap: 0.03, round: 0,
    });
    // winglet
    m.with({ panel: 0 }, () => m.wing([{ at: [17.62, 4.965, 4.92], chord: 1.79, thick: 0.1, camber: 0 }, { at: [18.05, 5.32, 5.23], chord: 1.42, thick: 0.09, camber: 0 }, { at: [18.42, 6.0, 5.66], chord: 1.05, thick: 0.08, camber: 0 }, { at: [18.84, 7.35, 6.3], chord: 0.55, thick: 0.08, camber: 0 }], [-0.55, 0.835, 0], orange, { round: 0.03 }));
    if (L) for (const [x, z, len] of [[4.6, 2.9, 3.0], [8.6, 3.2, 2.7], [12.4, 4.4, 2.2]]) { // flap track fairings
      const y = 3.0 + (x - 0) * 0.112 - 0.28;
      m.tube([x, y, z], [[-len * 0.5, 0.02, 0.02], [-len * 0.25, 0.13, 0.17], [len * 0.1, 0.15, 0.2], [len * 0.5, 0.02, 0.03, 0, 0.05]], m.pick(12, 6), paint);
    }
    m.with({ panel: P.TRANSPORT, wear: 0.05 }, () => m.wing([section(0.3, 5.62, 10.2, 5.4, 0.1, 0), section(7.0, 6.3, 13.9, 1.9, 0.09, 0)], [0, 1, 0], white, { moving: [{ part: PART.ELEV_R, from: 0.13, to: 0.97, hinge: 0.7 }], bands: [[0.07, chrome.map((v) => v * 0.8)]], round: 0.07, gap: 0.025 }));
  }));
  yield;
  // the wing-body fairing under the cabin
  if (L) m.with({ finish: F.PAINT, panel: P.TRANSPORT, wear: 0.2 }, () => m.tube([0, 2.62, 0], [[-6.2, 0.3, 0.1], [-5.2, 1.35, 0.42], [-2, 1.95, 0.68], [3, 1.95, 0.68], [5.6, 1.25, 0.42], [7, 0.3, 0.12]], m.pick(28, 14), grey));
  m.with({ finish: F.PAINT, panel: P.TRANSPORT, wear: 0.03 }, () => {
    m.wing([fin(5.6, 9.4, 8.2, 0.095), fin(6.6, 10.35, 6.95, 0.1), fin(12.25, 15.0, 2.45, 0.1)], [1, 0, 0], orange, { moving: [{ part: PART.RUD_L, from: 0.05, to: 0.97, hinge: 0.7 }], bands: [[0.045, chrome.map((v) => v * 0.8)]], round: 0.06, gap: 0.025 });
    if (L) m.wing([fin(5.6, 7.0, 3.4, 0.03), fin(6.75, 10.4, 0.6, 0.12)], [1, 0, 0], orange, {});
  });
  m.with({ finish: F.PAINT, panel: 0 }, () => { for (const s of [-1, 1]) m.flat([[s * 0.16, 11.3, 14.6], [s * 0.15, 11.95, 15.1], [s * 0.11, 11.95, 16.6], [s * 0.12, 11.3, 16.55]], navy, [s, 0, 0]); });
  yield;
  for (const s of [-1, 1]) {
    turbofan(m, s * 6.3, 2.1, -4.7, 1.16, 4.4, orange);
    pylon(m, s * 6.3, [[-3.6, 2.9, 3.26], [-2.4, 2.8, 3.55], [-0.6, 2.75, 3.5], [1.4, 2.95, 3.3]], 0.2, white);
  }
  yield;
  m.both(() => {
    m.hinge(PART.LEG_R, [3.3, 3.25, 2.6], [3.3, 3.25, 3.6]);
    leg(m, { at: [3.3, 0, 2.6], top: 3.25, r: 0.57, wheels: [-0.44, 0.44], part: PART.LEG_R, spin: PART.AXLE_R, brace: [2.05, 2.75, 2.6], thick: 0.12, door: Object.assign([0.05, 1.5, 0.95, 0.24, 2.35, 0, white], { wide: 0.4 }) });
  });
  m.hinge(PART.LEG_N, [0, 2.7, -13.4], [1, 2.7, -13.4]);
  leg(m, { at: [0, 0, -13.4], top: 2.7, r: 0.39, wheels: [-0.27, 0.27], part: PART.LEG_N, spin: PART.AXLE_N, brace: [0, 2.6, -14.6], thick: 0.085, door: Object.assign([0.62, 0.04, 0.5, 0, 1.75, -0.12, white], { wide: 0.22 }) });
  if (L) m.with({ finish: F.PAINT, panel: 0 }, () => {
    m.wing([fin(6.13, -7.5, 0.5, 0.08), fin(6.42, -7.3, 0.24, 0.08)], [1, 0, 0], white); m.wing([fin(6.12, 3.5, 0.5, 0.08), fin(6.4, 3.7, 0.24, 0.08)], [1, 0, 0], white);
    m.pad(0, 6.17, 0.4, 0.3, 0.13, 0.75, white, { e: 2.4 });
    m.with({ finish: F.GLASS }, () => { m.blob(0, 6.17, -2.2, 0.08, 0.1, 0.1, [0.5, 0.01, 0.01], 10); m.blob(0, 1.93, -1, 0.08, 0.1, 0.1, [0.5, 0.01, 0.01], 10); });
    m.with({ finish: F.MATTE, ao: 0.3 }, () => m.blob(0, 5.7, 19.6, 0.1, 0.1, 0.05, DARK, 10));
  });
  lamps(g, { tip: [17.9, 5.0, 4.95], tail: [0, 5.6, 19.7], beacons: [[0, 6.3, -2.2], [0, 1.82, -1]], size: 0.55, landing: [[[2.6, 3.0, -3.7]], [[-2.6, 3.0, -3.7]], [[0, 1.55, -13.6], PART.LEG_N]] });
}

// ---------------------------------------------------------------- Grand River Air (four-engine widebody)

const JUMBO = smoothTable([
  [-35.7, 0.04, 5.6, 0.05, 0.05, 2, 2], [-35.6, 0.42, 5.6, 0.36, 0.38, 2, 2], [-35.23, 0.98, 5.58, 0.84, 0.84, 2, 2], [-34.1, 1.9, 5.58, 1.52, 1.72, 2, 2], [-32.4, 2.62, 5.72, 2.3, 2.85, 2, 1.9], [-31.3, 2.9, 5.85, 2.68, 3.75, 2, 1.85], [-30.2, 3.08, 5.95, 2.92, 4.62, 2, 1.8],
  [-28.2, 3.22, 6.08, 3.18, 5.1, 2, 1.75], [-25.7, 3.25, 6.12, 3.25, 5.27, 2, 1.75], [-13.1, 3.25, 6.12, 3.25, 5.27, 2, 1.75], [-9.8, 3.25, 6.12, 3.25, 4.75, 2, 1.8], [-6.6, 3.25, 6.12, 3.25, 3.7, 2, 1.95], [-3.8, 3.25, 6.12, 3.25, 3.25, 2, 2],
  [16.2, 3.25, 6.12, 3.25, 3.25, 2, 2], [20.6, 3.1, 6.4, 2.95, 2.97, 2, 2], [25.9, 2.45, 7.05, 2.25, 2.27, 2, 2], [31.9, 1.32, 7.98, 1.2, 1.26, 2, 2], [34.9, 0.55, 8.45, 0.48, 0.5, 2, 2], [35.6, 0.14, 8.55, 0.13, 0.14, 2, 2],
]);
const JUMBO_DECK = [
  [[-31.5, 0.985], [-31.35, 0.9], [-30.72, 0.915], [-30.72, 0.985]],
  [[-31.25, 0.875], [-30.95, 0.745], [-30.3, 0.75], [-30.55, 0.89]],
  [[-30.85, 0.715], [-30.2, 0.725], [-29.72, 0.715], [-29.9, 0.62], [-30.5, 0.61]].slice(1),
];
const JUMBO_WING = [section(0, 4.62, -11.8, 19.6, 0.12), section(3.1, 4.78, -9.5, 16.5, 0.115), section(11, 5.62, -3.92, 11.78, 0.1), section(24, 6.89, 5.68, 5.7, 0.09), section(32.2, 8.0, 11.75, 2.6, 0.08)];

function* jumbo(m, g, frame) {
  const L = m.level, far = L === 0;
  const zs = far ? [-35.7, -35.2, -34.1, -32.4, -30.6, -28, -13.1, -6.6, 5, 16.2, 25.9, 31.9, 35.6] : lines([-35.7, -35.66, -35.6, -35.45, -35.23, -34.7, -34.1, -30.2, -28.2, -25.7, -13.1, -9.8, -6.6, -3.8, 16.2, 20.6, 35.6], m.pick(0.8, 3));
  const ts = far ? [-1, -0.54, -0.36, 0.05, 0.4, 0.78, 1] : lines([-1, -0.9, -0.54, -0.36, 0.04, 0.4, 0.52, 0.8, 0.94, 1], m.pick(0.14, 0.38));
  const holes = L === 2 ? JUMBO_DECK.map((p) => rounded(p, 0.03, 2)) : [];
  m.hull(JUMBO, zs, ts, (z, t) => {
    if (L < 2 && z > -31.6 && z < -29.8 && t > 0.74 && t < 0.95) return [[0.02, 0.025, 0.03], F.GLASS, 0, 0];
    const soot = t < -0.6 ? 0.08 : 0.025;
    if (t < -0.54) return [deep, F.PAINT, soot, P.TRANSPORT];
    if (t < -0.36) return [teal, F.PAINT, soot, P.TRANSPORT];
    const ports = (t > 0.04 && t < 0.4 && z > -29 && z < 22) || (t > 0.52 && t < 0.8 && z > -26.5 && z < -9.8);
    return [pearl, ports ? F.PORTS : F.PAINT, soot, P.TRANSPORT];
  }, { holes });
  frame.ports = [[0.508, 6.83, 0.12, 0.17], [0.508, 9.53, 0.12, 0.17]];
  yield;
  for (const s of [-1, 1]) {
    const at = skinOf(JUMBO, s);
    if (L === 2) {
      for (const z of [-26.5, -16.1, -4.6, 9.5, 19.7]) door(m, at, s, z, 5.35, 7.3, 1.08, 6.12, z < -12 ? 5.27 : z < -3 ? 3.4 : 3.25);
      for (const p of holes) { glaze(g, at, p, s, [0.05, 0.065, 0.07], 0.3); m.with({ finish: F.PAINT, panel: 0 }, () => m.trace(at, p, 0.05, steel, [s, 0.3, 0], { lift: 0.004, tall: 4, closed: true })); }
    }
  }
  if (L === 2) flightDeck(m, 9.0, -30.2, 1.5);
  yield;
  m.both(() => {
    const paint = C(0xc3c9cd), lip = chrome.map((v) => v * 0.8);
    m.with({ finish: F.PAINT, panel: P.TRANSPORT, wear: 0.06 }, () => {
      m.wing(JUMBO_WING, [0, 1, 0], paint, {
        moving: [{ part: PART.FLAP_R, from: 0.115, to: 0.335, hinge: [0.84, 0.83, 0.78, 0.74, 0.74] }, { part: PART.FLAPO_R, from: 0.39, to: 0.72, hinge: 0.74 }, { part: PART.AIL_R, from: 0.735, to: 0.955, hinge: 0.76 }],
        bands: [[0.06, lip]], gap: 0.05,
      });
      m.with({ panel: 0 }, () => m.wing([{ at: [32.15, 7.99, 11.72], chord: 2.62, thick: 0.08, camber: 0 }, { at: [32.55, 8.4, 12.1], chord: 1.9, thick: 0.08, camber: 0 }, { at: [32.92, 10.71, 13.35], chord: 0.95, thick: 0.07, camber: 0 }], [-0.86, 0.5, 0], teal, { round: 0.03 }));
      if (L) for (const [x, y, z, len] of [[6.6, 5.0, 6.6, 4], [9.4, 5.25, 7.2, 3.6], [15.6, 5.75, 9.2, 3.2], [19.8, 6.15, 10.6, 2.8]]) m.tube([x, y, z], [[-len * 0.5, 0.02, 0.02], [-len * 0.2, 0.2, 0.28], [len * 0.1, 0.2, 0.28], [len * 0.5, 0.02, 0.03, 0, 0.05]], m.pick(12, 6), paint);
      m.wing([section(0.5, 8.62, 21.0, 9.0, 0.1, 0), section(10.9, 10.57, 29.81, 2.7, 0.09, 0)], [0, 1, 0], pearl, { moving: [{ part: PART.ELEV_R, from: 0.14, to: 0.97, hinge: 0.72 }], bands: [[0.06, lip]], round: 0.1, gap: 0.04 });
    });
    for (const [x, y, z, r] of [[11.4, 3.36, -8.6, 1.42], [20.79, 4.35, -0.75, 1.42]]) {
      turbofan(m, x, y, z, r, 5.5, deep);
      const w = foil(JUMBO_WING, x);
      pylon(m, x, [[z + 1.1, y + r * 0.92, y + r * 1.0], [z + 2.6, y + r * 0.86, w.y - 0.1], [z + 4.6, y + r * 0.55, w.y - 0.05], [z + 7.2, w.y - 0.55, w.y - 0.05]], 0.26, pearl);
    }
  });
  yield;
  if (L) m.with({ finish: F.PAINT, panel: P.TRANSPORT, wear: 0.15 }, () => m.tube([0, 3.75, 0], [[-13, 0.5, 0.2], [-11, 2.1, 0.75], [-5, 3.2, 1.05], [5, 3.2, 1.05], [9, 2.1, 0.75], [11.5, 0.5, 0.2]], m.pick(30, 16), deep));
  const finRows = [fin(8.7, 17.2, 15.6, 0.055), fin(10.25, 20.6, 12.4, 0.06), fin(19.75, 28.8, 4.95, 0.08)];
  m.with({ finish: F.PAINT, panel: P.TRANSPORT, wear: 0.02 }, () => {
    m.wing(finRows, [1, 0, 0], deep, { moving: [{ part: PART.RUD_L, from: 0.09, to: 0.97, hinge: 0.72 }], round: 0.1, gap: 0.04 });
    // the river's bend on the fin
    for (const s of [-1, 1]) for (const [quad, tone] of [[[[23.43, 12.47], [24.96, 14.43], [31.9, 17.6], [31.5, 15.5]], teal], [[[27.16, 13.592], [27.18, 13.62], [30.9, 15.0], [30.8, 13.95]], pearl]]) m.grid(m.pick(9, 4, 2), 2, (i, j) => {
      const k = i / (m.pick(9, 4, 2) - 1), a = quad[j ? 1 : 0], b = quad[j ? 2 : 3], z = a[0] + (b[0] - a[0]) * k, y = a[1] + (b[1] - a[1]) * k, w = foil(finRows, y, 1);
      return [s * (foilAt(Math.min(0.98, (z - w.z) / w.chord), 1, w.thick, 0) * w.chord + 0.012), y, z, z, y];
    }, tone, { out: [s, 0, 0] });
  });
  yield;
  m.both(() => {
    // two bogies each side, four wheels to a bogie
    const D = { wide: 0.46 };
    m.hinge(PART.LEG_R, [5.5, 5.2, 3.65], [5.5, 5.2, 4.65]);
    for (const [dz, spin] of [[-0.75, PART.AXLE_R], [0.75, PART.AXLE_R2]]) m.with({ part: PART.LEG_R }, () => { for (const w of [-0.55, 0.55]) m.wheel(5.5 + w, 0.62, 3.65 + dz, 0.62, 0.44, Math.sign(w), spin, TYRE); });
    m.with({ part: PART.LEG_R, finish: F.PAINT, panel: 0, wear: 0.2 }, () => { m.rod([5.5, 2.2, 3.65], [5.5, 5.2, 3.65], 0.2, 0.22, white, m.pick(14, 7, 4)); m.with({ finish: F.METAL, wear: 0.05 }, () => m.rod([5.5, 0.62, 3.65], [5.5, 2.25, 3.65], 0.13, 0.13, chrome, m.pick(12, 6, 4))); if (L) { m.rod([5.5, 0.62, 2.9], [5.5, 0.62, 4.4], 0.12, 0.12, white, m.pick(10, 5)); m.rod([5.5, 3.0, 3.65], [3.4, 4.4, 3.65], 0.1, 0.1, white, 6); m.box(0.07, 2.0, 1.5, 5.85, 3.9, 3.65, white); } });
    m.hinge(PART.LEG_R2, [2.0, 4.2, 6.92], [3.0, 4.2, 6.92]);
    for (const [dz, spin] of [[-0.75, PART.AXLE_R3], [0.75, PART.AXLE_R4]]) m.with({ part: PART.LEG_R2 }, () => { for (const w of [-0.55, 0.55]) m.wheel(2.0 + w, 0.62, 6.92 + dz, 0.62, 0.44, Math.sign(w), spin, TYRE); });
    m.with({ part: PART.LEG_R2, finish: F.PAINT, panel: 0, wear: 0.2 }, () => { m.rod([2.0, 1.9, 6.92], [2.0, 4.2, 6.92], 0.2, 0.22, white, m.pick(14, 7, 4)); m.with({ finish: F.METAL, wear: 0.05 }, () => m.rod([2.0, 0.62, 6.92], [2.0, 1.95, 6.92], 0.13, 0.13, chrome, m.pick(12, 6, 4))); if (L) m.rod([2.0, 0.62, 6.17], [2.0, 0.62, 7.67], 0.12, 0.12, white, m.pick(10, 5)); });
    void D;
  });
  m.hinge(PART.LEG_N, [0, 3.7, -24.5], [1, 3.7, -24.5]);
  leg(m, { at: [0, 0, -24.5], top: 3.7, r: 0.6, wheels: [-0.36, 0.36], part: PART.LEG_N, spin: PART.AXLE_N, brace: [0, 3.5, -26.3], thick: 0.14, door: Object.assign([0.9, 0.05, 0.6, 0, 2.3, -0.2, white], { wide: 0.36 }) });
  lamps(g, { tip: [32.6, 8.3, 12.1], tail: [0, 8.55, 35.7], beacons: [[0, 11.5, -18], [0, 2.7, -2]], size: 0.7, landing: [[[4.2, 4.75, -9.2]], [[-4.2, 4.75, -9.2]], [[0, 2.0, -24.8], PART.LEG_N]] });
}
/** Chord line of a set of wing sections at span position x (axis 0) or height y (axis 1). */
function foil(rows, v, axis = 0) {
  let i = 1;
  while (i < rows.length - 1 && rows[i].at[axis] < v) i++;
  const a = rows[i - 1], b = rows[i], t = Math.max(0, Math.min(1, (v - a.at[axis]) / (b.at[axis] - a.at[axis]))), l = (p, q) => p + (q - p) * t;
  return { x: l(a.at[0], b.at[0]), y: l(a.at[1], b.at[1]), z: l(a.at[2], b.at[2]), chord: l(a.chord, b.chord), thick: l(a.thick, b.thick) };
}

// ---------------------------------------------------------------- Prairie (four-propeller freighter)

const CARGO = smoothTable([
  [-14.82, 0.05, 3.1, 0.05, 0.05, 2, 2], [-14.72, 0.42, 3.1, 0.36, 0.42, 2, 2], [-14.35, 0.88, 3.12, 0.76, 0.86, 2, 2], [-13.5, 1.45, 3.2, 1.24, 1.36, 2.1, 2], [-12.3, 1.88, 3.32, 1.72, 2.0, 2.3, 2.1], [-11.2, 2.08, 3.4, 2.0, 2.26, 2.5, 2.2], [-9.6, 2.17, 3.43, 2.14, 2.32, 2.6, 2.3],
  [5.6, 2.17, 3.43, 2.14, 2.32, 2.6, 2.3], [7.6, 2.08, 3.72, 1.92, 2.06, 2.5, 2.3], [10.2, 1.72, 4.35, 1.42, 1.5, 2.3, 2.2], [13, 1.15, 4.95, 0.88, 0.98, 2.2, 2.1], [15.4, 0.55, 5.3, 0.44, 0.52, 2, 2], [16.2, 0.12, 5.42, 0.12, 0.16, 2, 2],
]);
const CARGO_DECK = [
  [[-13.55, 0.975], [-13.42, 0.72], [-12.62, 0.72], [-12.55, 0.975]], [[-13.38, 0.68], [-13.1, 0.4], [-12.45, 0.43], [-12.6, 0.68]], [[-12.4, 0.68], [-12.28, 0.43], [-11.7, 0.42], [-11.7, 0.67]],
  [[-13.0, 0.36], [-12.72, 0.14], [-12.25, 0.15], [-12.42, 0.39]], [[-12.22, 0.39], [-12.08, 0.15], [-11.7, 0.15], [-11.7, 0.38]],
];

function* cargo(m, g, frame) {
  const L = m.level, far = L === 0;
  const zs = far ? [-14.82, -14.35, -13.5, -11.6, -9.6, -2, 5.6, 10.2, 13, 16.2] : lines([-14.82, -14.77, -14.72, -14.55, -14.35, -13.5, -11.6, -9.6, 5.6, 7.6, 10.2, 13, 15.4, 16.2], m.pick(0.55, 2));
  const ts = far ? [-1, -0.7, -0.1, 0.05, 0.4, 0.72, 1] : lines([-1, -0.94, -0.7, -0.1, 0.03, 0.4, 0.72, 0.92, 1], m.pick(0.13, 0.36));
  const holes = L === 2 ? CARGO_DECK.map((p) => rounded(p, 0.04, 2)) : [];
  m.hull(CARGO, zs, ts, (z, t) => {
    if (L < 2 && z > -13.6 && z < -11.6 && t > (z > -12.6 ? 0.15 : 0.4) && t < 0.97) return [[0.02, 0.025, 0.03], F.GLASS, 0, 0];
    if (z < -14.35) return [black, F.PAINT, 0.02, 0];
    const film = t < -0.6 ? 0.22 : t > 0.6 && z > -4 && z < 6 ? 0.12 : 0.06;
    if (t > -0.1 && t < 0.03 && z > -13 && z < 7) return [grey, F.STEALTH, film, P.TRANSPORT];
    return [slate, t > 0.05 && t < 0.4 && z > -9.6 && z < 5.6 ? F.PORTS : F.STEALTH, film, P.TRANSPORT];
  }, { holes });
  frame.ports = [[2.473, 4.18, -0.17, 0.19]]; // negative: portholes without shades, in matt paint
  yield;
  for (const s of [-1, 1]) {
    const at = skinOf(CARGO, s);
    if (L < 2) continue;
    door(m, at, s, -10.4, 1.65, 3.35, 0.78, 3.42, 2.14); door(m, at, s, 4.6, 1.75, 3.6, 0.95, 3.43, 2.14);
    for (const p of holes) { glaze(g, at, p, s, [0.05, 0.065, 0.07], 0.28); m.with({ finish: F.STEALTH, panel: 0 }, () => m.trace(at, p, 0.05, coal, [s, 0, 0], { lift: 0.004, tall: 1.9, closed: true })); }
    m.with({ finish: F.PAINT, panel: 0 }, () => { m.rod(at(-13.9, -0.2, 0), at(-13.9, -0.2, 0.09), 0.014, 0.014, steel, 5); });
  }
  if (L === 2) flightDeck(m, 4.35, -12.45, 1.5);
  // gear sponsons and the ramp hinge line
  m.with({ finish: F.STEALTH, panel: P.TRANSPORT, wear: 0.16 }, () => m.both(() => m.tube([2.0, 1.95, 0], [[-4.6, 0.05, 0.1, -0.2, 0.2], [-3.6, 0.55, 0.62], [-2, 0.95, 0.92], [2.4, 0.95, 0.92], [4.1, 0.5, 0.6], [5.2, 0.05, 0.1, -0.25, 0.25]].map((r) => [...r, ...Array(5 - r.length).fill(0), 2.8].slice(0, 6)), m.pick(24, 12, 8), slate)));
  yield;
  const wingRows = [section(0, 5.62, -3.6, 5.7, 0.17), section(9, 5.62, -3.5, 5.5, 0.16), section(20.05, 5.72, -2.5, 3.1, 0.12)];
  m.with({ finish: F.STEALTH, panel: P.TRANSPORT, wear: 0.08 }, () => m.both(() => {
    m.wing(wingRows, [0, 1, 0], slate, { moving: [{ part: PART.FLAP_R, from: 0.12, to: 0.44, hinge: 0.74 }, { part: PART.FLAPO_R, from: 0.455, to: 0.66, hinge: 0.74 }, { part: PART.AIL_R, from: 0.675, to: 0.965, hinge: 0.75 }], bands: [[0.045, black]], round: 0.12, gap: 0.03 });
    m.wing([section(0.2, 5.75, 11.0, 4.6, 0.12, 0), section(7.6, 5.8, 13.1, 2.4, 0.1, 0)], [0, 1, 0], slate, { moving: [{ part: PART.ELEV_R, from: 0.08, to: 0.965, hinge: 0.66 }], bands: [[0.05, black]], round: 0.1, gap: 0.03 });
  }));
  m.with({ finish: F.STEALTH, panel: P.TRANSPORT, wear: 0.05 }, () => {
    m.wing([fin(5.3, 9.0, 8.4, 0.06), fin(6.9, 11.55, 6.1, 0.1), fin(12.2, 14.6, 3.35, 0.11)], [1, 0, 0], slate, { moving: [{ part: PART.RUD_L, from: 0.1, to: 0.97, hinge: 0.68 }], bands: [[0.03, black]], round: 0.12, gap: 0.03 });
  });
  yield;
  // engines: slim nacelles hung under the wing, chin intake, exhaust with its soot
  let k = 0;
  for (const x of [-10.736, -5.04, 5.04, 10.736]) {
    const y = 4.95, prop = [x, y, -6.0], blade = [0.03, 0.032, 0.035];
    m.with({ finish: F.STEALTH, panel: P.COWL, wear: 0.06 }, () => {
      m.tube([x, y, 0], [[-5.85, 0.36, 0.36], [-5.6, 0.46, 0.48], [-4.8, 0.54, 0.62, 0, -0.04], [-3, 0.58, 0.7, 0, 0], [-0.5, 0.5, 0.6, 0, 0.12], [1.7, 0.3, 0.32, 0, 0.35], [2.4, 0.06, 0.08, 0, 0.45]], m.pick(26, 13, 7), slate);
      if (L) m.tube([x, y - 0.5, 0], [[-5.62, 0.24, 0.13], [-5.3, 0.27, 0.17], [-4.4, 0.24, 0.17, 0, 0.06], [-3.4, 0.05, 0.04, 0, 0.12]].map((r) => [...r, ...Array(5 - r.length).fill(0), 3]), m.pick(18, 9), slate);
    });
    if (L) {
      m.with({ finish: F.MATTE, panel: 0, ao: 0.3 }, () => m.pad(x, y - 0.5, -5.63, 0.2, 0.095, 0.03, DARK));
      m.with({ finish: F.METAL, panel: P.HOT, wear: 0.75 }, () => m.tube([x, y - 0.42, 0], [[0.2, 0.2, 0.14], [1.2, 0.24, 0.16, 0, -0.02], [1.75, 0.22, 0.15, 0, -0.04]], m.pick(16, 8), steel));
      m.with({ finish: F.MATTE, ao: 0.2 }, () => m.flat(Array.from({ length: 14 }, (_, i) => [x + 0.21 * Math.cos((i * TAU) / 14), y - 0.46 + 0.14 * Math.sin((i * TAU) / 14), 1.73]), DARK, [0, 0, 1]));
    }
    m.with({ finish: F.PAINT, panel: 0, wear: 0.02 }, () => m.lathe([x, y, -6.0], 'z', m.pick([[-0.78, 0.01], [-0.72, 0.1], [-0.5, 0.24], [-0.2, 0.33], [0.13, 0.355]], [[-0.78, 0.01], [-0.5, 0.24], [0.13, 0.355]], [[-0.78, 0.01], [0.13, 0.355]]), m.pick(24, 12, 6), coal));
    m.blades(prop, PART.PROP1 + k++, 2.03, 4, blade, [0.62, 0.42, 0.03], { chord: 0.21, pitch: 1.5, hub: 0 });
    g.disc(prop, 2.03, blade, 1);
    yield;
  }
  // external tanks between the engines
  m.with({ finish: F.STEALTH, panel: P.TRANSPORT, wear: 0.06 }, () => m.both(() => {
    m.tube([7.9, 4.25, 0], [[-5.2, 0.03, 0.03], [-4.4, 0.4, 0.4], [-2.5, 0.52, 0.52], [1.5, 0.52, 0.52], [3.6, 0.25, 0.25], [4.3, 0.03, 0.03]], m.pick(22, 11, 6), slate);
    if (L) pylon(m, 7.9, [[-2.8, 4.65, 5.45], [0, 4.7, 5.5], [1.6, 4.7, 5.5]], 0.1, slate);
  }));
  m.both(() => {
    m.hinge(PART.LEG_R, [2.2, 2.1, 0], [2.2, 3.1, 0]);
    for (const [z, spin] of [[-0.85, PART.AXLE_R], [0.75, PART.AXLE_R2]]) m.with({ part: PART.LEG_R }, () => { m.wheel(2.2, 0.7, z, 0.7, 0.5, 1, spin, TYRE); m.with({ finish: F.PAINT, panel: 0, wear: 0.2 }, () => m.rod([1.93, 0.7, z], [1.93, 2.1, z], 0.1, 0.12, white, m.pick(12, 6, 4))); });
  });
  m.hinge(PART.LEG_N, [0, 2.0, -11.2], [1, 2.0, -11.2]);
  leg(m, { at: [0, 0, -11.2], top: 2.0, r: 0.48, wheels: [-0.26, 0.26], part: PART.LEG_N, spin: PART.AXLE_N, brace: [0, 1.95, -10.1], thick: 0.1, door: Object.assign([0.6, 0.04, 0.4, 0, 1.45, -0.3, slate], { wide: 0.26 }) });
  if (L) m.with({ finish: F.PAINT, panel: 0 }, () => { m.rod([0, 5.75, -8], [0, 6.35, -7.7], 0.03, 0.015, black, 6); m.rod([0.5, 5.7, -9.2], [0.05, 11.6, 14.9], 0.008, 0.008, black, 4); m.with({ finish: F.GLASS }, () => { m.blob(0, 12.35, 16.2, 0.1, 0.12, 0.12, [0.5, 0.01, 0.01], 10); m.blob(0, 1.26, -2, 0.1, 0.1, 0.12, [0.5, 0.01, 0.01], 10); }); });
  lamps(g, { tip: [20.18, 5.75, -1.6], tail: [0, 5.4, 16.35], beacons: [[0, 12.45, 16.2], [0, 1.14, -2]], size: 0.55, landing: [[[3.2, 5.35, -3.7]], [[-3.2, 5.35, -3.7]], [[0, 1.2, -11.5], PART.LEG_N]] });
}

// ---------------------------------------------------------------- Kestrel (twin-fin fighter)

const FALCON = smoothTable([
  [-8.9, 0.01, 1.98, 0.01, 0.01, 2, 2], [-8.6, 0.09, 1.99, 0.09, 0.09, 2, 2], [-7.8, 0.26, 2.03, 0.27, 0.26, 2, 2], [-6.6, 0.46, 2.1, 0.5, 0.45, 2, 2], [-5.4, 0.58, 2.16, 0.68, 0.56, 2.1, 1.9], [-4, 0.66, 2.2, 0.76, 0.6, 2.3, 1.8], [-2, 0.76, 2.24, 0.78, 0.66, 2.6, 1.7], [0, 0.98, 2.26, 0.74, 0.68, 3, 1.6], [2.2, 1.18, 2.24, 0.7, 0.6, 3.2, 1.6], [4.6, 1.14, 2.2, 0.64, 0.5, 3.2, 1.7], [6.6, 0.54, 2.16, 0.5, 0.38, 3, 2], [7.4, 0.44, 2.14, 0.24, 0.24, 3, 2], [7.5, 0.36, 2.14, 0.001, 0.001, 3, 2],
]);
const CANOPY = smoothTable([[-5.35, 0.02, 2.62, 0.02, 0.02, 2, 2], [-5.1, 0.24, 2.62, 0.1, 0.18, 2, 2.1], [-4.4, 0.43, 2.66, 0.12, 0.5, 2, 2.1], [-3.6, 0.48, 2.7, 0.12, 0.68, 2, 2.1], [-2.7, 0.46, 2.74, 0.12, 0.62, 2, 2.1], [-1.9, 0.36, 2.78, 0.1, 0.38, 2, 2], [-1.35, 0.2, 2.82, 0.06, 0.14, 2, 2]]);

/** The opening a canopy covers, cut from the fuselage along the canopy's own edge: hull holes, one between each two stations. */
function opening(hull, canopy, zs) {
  const a = [], b = [];
  const edge = (z) => { hull(z, a); canopy(z, b); return Math.max(0.05, 1 - Math.min(1, (b[0] * 0.97) / a[0]) ** 2) ** (1 / a[5]); };
  return zs.slice(1).map((z, i) => [[zs[i], edge(zs[i])], [z, edge(z)], [z, 1.01], [zs[i], 1.01]]);
}
/** A canopy over a cockpit tub with an ejection seat. */
function bubble(m, g, shape, z0, z1, tint, opacity, frame, seatZ, floor, bow) {
  const L = m.level, r = [];
  if (!L) { m.with({ finish: F.GLASS, panel: 0 }, () => m.hull(shape, lines([z0, (z0 + z1) / 2, z1], 1.2), [0, 0.6, 1], () => tint.map((v) => v * 0.5))); return; }
  g.with({ finish: CLEAR.PANE, panel: 0, wear: opacity }, () => g.hull(shape, lines([z0, z1], g.pick(0.16, 0.5)), lines([0, 0.4, 0.75, 0.93, 1], g.pick(0.16, 0.4)), () => tint));
  m.with({ finish: F.PAINT, panel: 0 }, () => {
    for (const z of bow) { shape(z, r); const [w, y, , h] = r, n = m.pick(18, 8); for (const [q, up] of [[1.012, 1], [0.985, -1]]) m.grid(n + 1, 2, (i, j) => { const a = (Math.PI * i) / n; return [Math.cos(a) * w * q, y + Math.sin(a) * h * q, z + (j ? 0.035 : -0.035)]; }, frame, { out: [0, up, 0] }); }
    for (const s of [-1, 1]) m.grid(m.pick(20, 8), 2, (i, j) => { const z = z0 + ((z1 - z0) * i) / (m.pick(20, 8) - 1); shape(z, r); return [s * (r[0] * 1.02 + 0.006), r[1] + (j ? 0.035 : -0.05), z]; }, frame, { out: [s, 0, 0] });
  });
  m.with({ part: PART.DECK, finish: F.MATTE, panel: 0, ao: 0.55 }, () => { // makes room for the detailed cockpit (aircraft-cockpit.js)
    shape((z0 + z1) / 2, r);
    const half = r[0] * 0.92, sill = r[1] - 0.02;
    for (const s of [-1, 1]) m.flat([[s * half * 0.55, floor + 0.3, z0 + 0.35], [s * half, floor + 0.3, z1 - 0.3], [s * half, sill, z1 - 0.3], [s * half * 0.62, sill, z0 + 0.35]], panelGrey, [-s, 0, 0]);
    m.flat([[-half, floor + 0.3, z0 + 0.35], [half, floor + 0.3, z0 + 0.35], [half, floor + 0.3, z1 - 0.3], [-half, floor + 0.3, z1 - 0.3]], black, [0, 1, 0]);
    m.flat([[-half, floor + 0.3, z1 - 0.3], [half, floor + 0.3, z1 - 0.3], [half * 0.8, sill + 0.05, z1 - 0.3], [-half * 0.8, sill + 0.05, z1 - 0.3]], panelGrey, [0, 0, -1]);
    for (const s of [-1, 1]) m.box(half * 0.5, 0.3, 1.1, s * half * 0.74, sill - 0.28, seatZ - 0.15, panelGrey);
    // ejection seat: pan, back, head box and its yellow handles
    m.pad(0, floor + 0.55, seatZ, 0.21, 0.09, 0.24, primer); m.pad(0, floor + 1.0, seatZ + 0.27, 0.2, 0.38, 0.08, primer, { rx: 0.22 });
    m.pad(0, sill + 0.3, seatZ + 0.4, 0.15, 0.14, 0.09, black, { rx: 0.1 });
    if (L === 2) for (const s of [-1, 1]) m.rod([s * 0.05, floor + 0.66, seatZ - 0.2], [0, floor + 0.74, seatZ - 0.22], 0.012, 0.012, [0.7, 0.48, 0.02], 6);
  });
  m.with({ part: PART.DECK, finish: F.MATTE, panel: 0, ao: 0.6 }, () => { m.pad(0, sill2(shape, seatZ - 0.75), seatZ - 0.95, 0.34, 0.14, 0.3, black); });
}
const sill2 = (shape, z) => shape(z, [])[1] + 0.02;

function nozzle(m, x, y, z, r, len, tone = steel) {
  m.with({ finish: F.METAL, panel: P.HOT, wear: 0.5 }, () => m.lathe([x, y, z], 'z', m.pick([[0, r], [len * 0.35, r * 0.985], [len * 0.7, r * 0.93], [len, r * 0.82]], [[0, r], [len, r * 0.82]], [[0, r], [len, r * 0.82]]), m.pick(32, 16, 8), tone));
  // the closing discs are shallow cones: a flat ring has no inside for the lathe to turn it to
  m.with({ finish: F.MATTE, panel: 0, ao: 0.35 }, () => {
    if (m.level) m.lathe([x, y, z], 'z', [[len, r * 0.8], [len * 0.5, r * 0.74], [-len * 0.5, r * 0.7]], m.pick(32, 16), [0.05, 0.042, 0.036], { inside: true });
    m.lathe([x, y, z], 'z', m.level ? [[-len * 0.62, 0.01], [-len * 0.5, r * 0.7]] : [[len * 0.86, 0.01], [len * 0.98, r * 0.8]], m.pick(24, 12, 8), DARK, { inside: true });
  });
  if (m.level === 2) m.with({ finish: F.MATTE, panel: 0 }, () => { for (let i = 0; i < 20; i++) { const t = (i * TAU) / 20, c = Math.cos(t), s = Math.sin(t); m.rod([x + c * r * 1.002, y + s * r * 1.002, z + len * 0.06], [x + c * r * 0.835, y + s * r * 0.835, z + len * 0.99], 0.006, 0.006, DARK, 4); } });
}

function* falcon(m, g) {
  const L = m.level, far = L === 0, body = grey, pen = { finish: F.STEALTH, panel: P.FIGHTER, wear: 0.06 };
  const zs = far ? [-8.9, -7.8, -5.4, -2, 2.2, 6.6, 7.4, 7.5] : lines([-8.9, -8.8, -8.6, -8.2, -7.8, -6.75, -5.4, 0, 7.4, 7.5], m.pick(0.3, 1.1));
  const ts = far ? [-1, -0.6, 0, 0.6, 1] : lines([-1, -0.92, 0, 0.7, 0.93, 1], m.pick(0.14, 0.4));
  m.with(pen, () => m.hull(FALCON, zs, ts, (z, t) => {
    if (z < -6.75) return [C(0x6d777c), F.STEALTH, 0.02, 0];
    if (t > 0.1 && z > -6.7 && z < -5.35) return [black, F.MATTE, 0, 0]; // anti-glare
    return [t < -0.35 ? C(0xa6b0b3) : body, F.STEALTH, z > 2 ? 0.16 : 0.06, P.FIGHTER];
  }, { holes: far ? [] : opening(FALCON, CANOPY, [-4.95, -4.4, -3.6, -2.7, -1.9, -1.6]) }));
  yield;
  bubble(m, g, CANOPY, -5.35, -1.35, [0.2, 0.155, 0.08], 0.22, body, -3.15, 1.75, L === 2 ? [-4.75, -1.95] : [-4.75]);
  m.with(pen, () => m.hull(smoothTable([[-1.5, 0.3, 2.7, 0.2, 0.32, 2, 2], [0, 0.42, 2.66, 0.2, 0.42, 2, 2], [2.4, 0.38, 2.6, 0.2, 0.3, 2, 2], [4.8, 0.1, 2.55, 0.1, 0.1, 2, 2]]), lines([-1.5, 4.8], m.pick(0.4, 1.4, 3)), lines([0, 0.6, 1], m.pick(0.2, 0.5, 1)), () => body)); // spine
  yield;
  const wingRows = [section(0.9, 2.36, -1.0, 5.6, 0.045, 0.006), section(2.1, 2.34, -0.55, 4.8, 0.045, 0.006), section(6.42, 2.2, 2.35, 1.5, 0.045, 0.004)];
  m.with(pen, () => m.both(() => {
    // leading-edge root extension, faired into the forward fuselage
    m.wing([section(0.5, 2.36, -4.9, 6.5, 0.022, 0), section(0.95, 2.37, -3.9, 5.5, 0.024, 0), section(1.35, 2.37, -1.7, 3.3, 0.034, 0), section(1.5, 2.36, -0.7, 2.3, 0.045, 0)], [0, 1, 0], body, {});
    m.wing(wingRows, [0, 1, 0], body, { moving: [{ part: PART.FLAP_R, from: 0.14, to: 0.55, hinge: 0.76 }, { part: PART.AIL_R, from: 0.565, to: 0.96, hinge: 0.74 }], gap: 0.02 });
    // tip rail
    m.with({ panel: 0 }, () => m.tube([6.46, 2.19, 0], [[1.55, 0.01, 0.01], [1.9, 0.045, 0.06], [4.05, 0.045, 0.06], [4.2, 0.01, 0.02]], m.pick(12, 7, 4), C(0xa6b0b3)));
    // all-moving tailplane
    m.hinge(PART.ELEV_R, [1.15, 2.06, 6.6], [3.86, 2.0, 7.6]);
    m.with({ part: PART.ELEV_R }, () => m.wing([section(1.63, 2.05, 5.27, 2.71, 0.045, 0), section(3.86, 2.0, 7.0, 1.35, 0.04, 0)], [0, 1, 0], body, {}));
    // outward-canted fin with its gold tip band, rudder low on the trailing edge
    const lean = 0.42;
    m.wing([{ at: [1.15, 2.5, 2.7], chord: 3.6, thick: 0.05, camber: 0 }, { at: [1.15 + lean * 2.05, 4.55, 4.75], chord: 1.95, thick: 0.045, camber: 0 }, { at: [1.15 + lean * 2.2, 4.7, 4.92], chord: 1.8, thick: 0.045, camber: 0 }, { at: [1.15 + lean * 2.45, 4.95, 5.18], chord: 1.55, thick: 0.045, camber: 0 }], [0.922, -0.387, 0], body, { moving: [{ part: PART.RUD_R, from: 0.1, to: 0.72, hinge: 0.74 }], gap: 0.012, stripe: { from: 0.9, to: 0.97, colour: gold } });
    // intake: a raked rounded box beside the fuselage, dark inside
    m.tube([1.15, 1.95, 0], [[-1.75, 0.46, 0.56, 0, 0, 4], [-1.2, 0.5, 0.6, 0, 0, 4], [1, 0.52, 0.62, 0, 0.02, 3.4], [3.5, 0.55, 0.62, -0.05, 0.05, 2.6], [5.6, 0.6, 0.6, -0.1, 0.1, 2.1], [6.6, 0.6, 0.6, -0.1, 0.1, 2]], m.pick(28, 14, 8), body);
    m.with({ finish: F.MATTE, panel: 0, ao: 0.4 }, () => { if (L) m.tube([1.15, 1.95, 0], [[-1.75, 0.45, 0.55, 0, 0, 4], [-0.2, 0.4, 0.46, 0, 0, 2.6]], m.pick(28, 14), C(0x5b6468), { inside: true }); m.pad(1.15, 1.95, L ? -0.2 : -1.74, 0.44, 0.52, 0.02, DARK); });
  }));
  yield;
  for (const s of [-1, 1]) nozzle(m, s * 1.05, 2.05, 6.6, 0.6, 1.2);
  m.both(() => {
    m.hinge(PART.LEG_R, [1.35, 1.75, 1.95], [2.35, 1.75, 1.95]);
    leg(m, { at: [1.6, 0, 2.0], top: 1.75, r: 0.38, wheels: [0], part: PART.LEG_R, spin: PART.AXLE_R, brace: [1.25, 1.6, 2.9], thick: 0.07, door: Object.assign([0.03, 0.7, 0.9, 0.3, 1.2, 0.1, body], { wide: 0.28 }) });
  });
  m.hinge(PART.LEG_N, [0, 1.7, -4.3], [1, 1.7, -4.3]);
  leg(m, { at: [0, 0, -4.3], top: 1.7, r: 0.28, wheels: L ? [-0.13, 0.13] : [0], part: PART.LEG_N, spin: PART.AXLE_N, brace: [0, 1.65, -3.4], thick: 0.055, door: Object.assign([0.03, 0.5, 0.7, 0.2, 1.2, 0.2, body], { wide: 0.16 }) });
  m.with({ finish: F.METAL, panel: 0, wear: 0.2 }, () => m.rod([0, 1.98, -8.88], [0, 1.98, -9.35], 0.014, 0.006, steel, m.pick(8, 5, 3)));
  lamps(g, { tip: [6.52, 2.2, 1.9], tail: [2.0, 4.2, 6.75], beacons: [[0, 3.05, 1.2], [0, 1.42, 0]], size: 0.32, landing: [[[0, 1.15, -4.42], PART.LEG_N]] });
  for (const s of [-1, 1]) g.with({}, () => { g.lamp([s * 0.62, 2.45, -6.1], [0.6, 1, 0.35], LAMP.FORMATION, 0.4, s * 90 * deg, 80 * deg); g.lamp([s * 1.05, 2.05, 7.5], [1, 0.42, 0.12], LAMP.NOZZLE, 1.5, Math.PI, 80 * deg); });
}

// ---------------------------------------------------------------- Eclipse (flying wing)

const WING_ROWS = [[0, -9.86, 6.9], [4.16, -6.231, 3.4], [8.42, -2.592, 7.42], [12.42, 0.86, 3.67], [17.13, 4.93, 7.69], [20.53, 7.6, 9.6], [26, 11.75, 12.1]];
const along = (x, k) => { let i = 1; while (i < WING_ROWS.length - 1 && WING_ROWS[i][0] < x) i++; const a = WING_ROWS[i - 1], b = WING_ROWS[i], t = (x - a[0]) / (b[0] - a[0]); return a[k] + (b[k] - a[k]) * t; };
const bell = (v) => (Math.abs(v) >= 1 ? 0 : (1 - v * v) ** 2);
const wingDepth = smoothTable([[0, 0.72], [4.16, 0.62], [8.42, 0.44], [12.42, 0.31], [17.13, 0.21], [20.53, 0.145], [24.5, 0.075], [26, 0.02]]);
/**
 * Upper and lower skin of the flying wing at x metres out and z along: a sharp leading edge, a deep even body and a thin
 * trailing edge that follows the saw-tooth, with the crew and engine bays blended into the top.
 */
function wingSkin(x, z, side) {
  const [H] = wingDepth(x), ahead = Math.max(0, z - along(x, 1)), behind = Math.max(0, along(x, 2) - z);
  const g = (1 - (1 - Math.min(1, ahead / (H * 5.5))) ** 2) ** 0.62, h = 1 - (1 - Math.min(1, behind / (H * 7))) ** 1.7;
  let y = H * (side > 0 ? 1.1 : 0.66) * g * h; // a flat belly, clear of a walking head outside the solid boxes (airport-solids.js)
  if (side > 0) y += (1.12 * bell(x / 3.3) * bell((z + 3.4) / 5.9) + 0.3 * bell(x / 1.5) * bell((z + 5.6) / 2.4) + 0.72 * bell((x - 3.5) / 1.9) * bell((z + 0.5) / 4.1)) * Math.min(1, h * 1.2);
  return 2.2 - 0.004 * x + side * y;
}

function* wing(m, g) {
  const L = m.level, far = L === 0, pen = { finish: F.STEALTH, panel: P.STEALTH, wear: 0.03 }, n = m.pick(22, 10, 5);
  // one stretch of skin, both faces, between two lines along the span; blunt: with a face ahead (a control surface)
  const skin = (xs, za, zb, part, blunt) => m.with({ ...pen, part }, () => {
    for (const side of [1, -1]) m.grid(xs.length, n + 1, (i, j) => {
      const x = xs[i], t = j / n, a = za(x), b = zb(x), u = blunt ? t : t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) ** 2, z = a + (b - a) * u;
      return [x, wingSkin(x, z, side), z, z, side * x];
    }, coal, { out: [0, side, 0] });
    if (blunt) m.grid(xs.length, 2, (i, j) => { const x = xs[i], z = za(x); return [x, wingSkin(x, z, j ? 1 : -1), z, z, x]; }, coal, { out: [0, 0, -1] });
    if (blunt && L === 2) for (const [x, s] of [[xs[0], -1], [xs[xs.length - 1], 1]]) m.flat([...Array.from({ length: 7 }, (_, i) => { const z = za(x) + ((zb(x) - za(x)) * i) / 6; return [x, wingSkin(x, z, 1), z]; }), ...Array.from({ length: 6 }, (_, i) => { const z = zb(x) + ((za(x) - zb(x)) * (i + 1)) / 6; return [x, wingSkin(x, z, -1), z]; })], coal, [s, 0, 0]);
  });
  const te = (x) => along(x, 2), le = (x) => along(x, 1);
  // saw-tooth trailing edge: inboard elevons, outboard elevons and split rudders
  const moving = far ? [] : [{ part: PART.FLAP_R, x0: 8.75, x1: 12.2, d: 1.35 }, { part: PART.AIL_R, x0: 12.65, x1: 16.9, d: 1.25 }, { part: PART.RUD_R, x0: 17.4, x1: 20.4, d: 1.05 }];
  const cuts = [0, 4.16, 8.42, 12.42, 17.13, 20.53, 26, ...moving.flatMap((v) => [v.x0, v.x1])].sort((a, b) => a - b);
  const [v0, i0] = m.mark;
  for (let k = 1; k < cuts.length; k++) {
    const a = cuts[k - 1], b = cuts[k], c = moving.find((v) => a >= v.x0 - 1e-6 && b <= v.x1 + 1e-6), xs = lines([a, b], a < 8 ? m.pick(0.42, 1.4, 4.2) : m.pick(1.2, 3, 9));
    if (!c) { skin(xs, le, te, 0, false); continue; }
    const hinge = (x) => te(x) - c.d;
    skin(xs, le, hinge, 0, false);
    m.with({ finish: F.MATTE, panel: 0 }, () => m.grid(xs.length, 2, (i, j) => { const x = xs[i], z = hinge(x); return [x, wingSkin(x, z, j ? 1 : -1), z]; }, DARK, { out: [0, 0, 1] }));
    const y = (x) => (wingSkin(x, hinge(x), 1) + wingSkin(x, hinge(x), -1)) / 2;
    m.hinge(c.part, [c.x0, y(c.x0), hinge(c.x0)], [c.x1, y(c.x1), hinge(c.x1)]);
    skin(xs.map((x) => a + 0.025 + ((x - a) * (b - a - 0.05)) / (b - a)), (x) => hinge(x) + 0.025, te, c.part, true);
    if (k % 3 === 0) yield;
  }
  m.mirror(v0, i0, { [PART.FLAP_R]: PART.FLAP_L, [PART.AIL_R]: PART.AIL_L, [PART.RUD_R]: PART.RUD_L });
  yield;
  // windscreens round the crew hump, intakes with saw-tooth lips, and the shallow exhaust troughs
  const top = (x, z, lift = 0.012) => [x, wingSkin(Math.abs(x), z, 1) + lift, z];
  const patch = (a, b, c, d, tone, k = m.pick(6, 3, 2)) => m.grid(k, k, (i, j) => { const u = i / (k - 1), v = j / (k - 1), x = (a[0] * (1 - u) + b[0] * u) * (1 - v) + (d[0] * (1 - u) + c[0] * u) * v, z = (a[1] * (1 - u) + b[1] * u) * (1 - v) + (d[1] * (1 - u) + c[1] * u) * v; return [...top(x, z), z, x]; }, tone, { out: [0, 1, 0] });
  m.both(() => {
    m.with({ finish: F.GLASS, panel: 0 }, () => { patch([0.05, -7.75], [0.6, -7.55], [0.62, -6.95], [0.05, -7.05], [0.03, 0.035, 0.04]); patch([0.72, -7.45], [1.12, -6.85], [0.98, -6.2], [0.74, -6.8], [0.03, 0.035, 0.04]); });
    m.with({ finish: F.MATTE, panel: 0, ao: 0.45 }, () => { patch([2.35, -3.95], [4.65, -3.95], [4.55, -3.2], [2.45, -3.2], DARK); patch([2.6, 2.1], [4.5, 2.1], [4.3, 3.35], [2.8, 3.35], [0.05, 0.046, 0.042]); });
    // the intake's upper lip stands over its mouth
    m.with(pen, () => m.grid(m.pick(13, 7, 3), 2, (i, j) => { const c = m.pick(13, 7, 3) - 1, x = 2.3 + (2.4 * i) / c, saw = Math.abs(((i / c) * 3) % 1 - 0.5) * 0.7; const p = top(x, j ? -2.5 : -3.35 - (L ? saw : 0.2), j ? 0.02 : 0.34); return [...p, p[2], x]; }, coal, { out: [0, 1, 0] }));
    m.with({ finish: F.METAL, panel: P.HOT, wear: 0.9 }, () => patch([2.75, 1.3], [4.35, 1.3], [4.45, 2.1], [2.65, 2.1], steel));
  });
  yield;
  m.both(() => {
    m.hinge(PART.LEG_R, [3.75, 2.0, 2.0], [3.75, 2.0, 3.0]);
    leg(m, { at: [3.75, 0, 2.0], top: 2.0, r: 0.52, wheels: [-0.42, 0.42], part: PART.LEG_R, spin: PART.AXLE_R, brace: [3.0, 1.95, 2.0], thick: 0.12, door: Object.assign([0.05, 0.85, 1.5, 0.3, 1.4, 0, coal], { wide: 0.34 }) });
  });
  m.hinge(PART.LEG_N, [0, 1.9, -5.2], [1, 1.9, -5.2]);
  leg(m, { at: [0, 0, -5.2], top: 1.9, r: 0.42, wheels: [-0.26, 0.26], part: PART.LEG_N, spin: PART.AXLE_N, brace: [0, 1.85, -4.0], thick: 0.09, door: Object.assign([0.05, 0.7, 1.0, 0.42, 1.35, 0.1, coal], { wide: 0.24 }) });
  lamps(g, { tip: [25.9, 2.15, 11.75], tail: [0, 2.25, 7.1], beacons: [[0, 3.75, -2.5], [0, 1.35, -2]], size: 0.45, landing: [[[0, 1.2, -5.4], PART.LEG_N]] });
}

// ---------------------------------------------------------------- Nightfall (high-speed reconnaissance)

const DART = smoothTable([
  [-16, 0.02, 2.2, 0.015, 0.015, 1.2, 1.2], [-15.2, 0.3, 2.2, 0.17, 0.17, 1.1, 1.1], [-13.5, 0.72, 2.2, 0.4, 0.42, 0.85, 0.85], [-11, 1.08, 2.2, 0.62, 0.68, 0.66, 0.68], [-8, 1.36, 2.2, 0.76, 0.84, 0.55, 0.58], [-4.5, 1.58, 2.2, 0.82, 0.9, 0.5, 0.5], [0, 1.72, 2.2, 0.82, 0.88, 0.48, 0.48], [6, 1.6, 2.2, 0.78, 0.8, 0.5, 0.5], [11, 1.2, 2.2, 0.6, 0.6, 0.6, 0.6], [14.4, 0.5, 2.2, 0.28, 0.3, 0.9, 0.9], [15.68, 0.05, 2.2, 0.05, 0.06, 1.4, 1.4],
]);
const DART_CANOPY = smoothTable([[-12.4, 0.02, 2.66, 0.02, 0.02, 2, 1.7], [-11.6, 0.3, 2.72, 0.2, 0.3, 2, 1.7], [-10.6, 0.4, 2.76, 0.2, 0.5, 2, 1.8], [-9.4, 0.4, 2.8, 0.2, 0.46, 2, 1.9], [-8, 0.36, 2.84, 0.2, 0.36, 2, 1.9], [-6, 0.24, 2.86, 0.2, 0.22, 2, 1.9], [-4, 0.05, 2.9, 0.1, 0.06, 2, 2]]);
export const DART_ENGINE = Object.freeze({ x: 4.2, y: 2.1, end: 14.6 });

function* dart(m, g) {
  const L = m.level, far = L === 0, pen = { finish: F.STEALTH, panel: P.STEALTH, wear: 0.03 };
  const zs = far ? [-16, -13.5, -8, 0, 6, 11, 15.68] : lines([-16, -15.8, -15.2, -13.5, -11, 14.4, 15.68], m.pick(0.55, 2));
  const ts = far ? [-1, -0.35, 0, 0.35, 1] : [-1, -0.97, -0.88, -0.72, ...(L === 2 ? [-0.55, -0.38, -0.24] : [-0.4]), -0.13, -0.05, 0, 0.05, 0.13, ...(L === 2 ? [0.24, 0.38, 0.55] : [0.4]), 0.72, 0.88, 0.97, 1];
  m.with(pen, () => m.hull(DART, zs, ts, (z) => [z < -14.6 ? black : night, F.STEALTH, 0.03, z < -14.6 ? 0 : P.STEALTH], { holes: far ? [] : opening(DART, DART_CANOPY, [-11.95, -11.6, -11.1, -10.6, -10.05]) }));
  yield;
  bubble(m, g, smoothTable([[-12.4, 0.02, 2.66, 0.02, 0.02, 2, 1.7], [-11.6, 0.3, 2.72, 0.2, 0.3, 2, 1.7], [-10.6, 0.4, 2.76, 0.2, 0.5, 2, 1.8], [-10, 0.4, 2.78, 0.2, 0.49, 2, 1.85]]), -12.4, -10, [0.05, 0.06, 0.07], 0.42, night, -10.55, 1.85, [-11.55, -10.02]);
  m.with({ finish: F.STEALTH, panel: P.STEALTH, wear: 0.02 }, () => m.hull(DART_CANOPY, lines([-10, -4], m.pick(0.4, 1.5, 3)), lines([-0.6, 0, 0.6, 1], m.pick(0.2, 0.5, 1)), () => night));
  if (L) m.with({ finish: F.GLASS, panel: 0 }, () => { for (const s of [-1, 1]) { const at = skinOf(DART_CANOPY, s); const p = rounded([[-9.3, 0.2], [-8.5, 0.2], [-8.6, 0.72], [-9.2, 0.72]], 0.05, 2); m.flat(p.map(([z, t]) => at(z, t, 0.008)), [0.03, 0.035, 0.04], [s, 0.3, 0]); } });
  yield;
  const E = DART_ENGINE;
  m.with(pen, () => m.both(() => {
    // the delta: inboard panel blending into the chine, outboard panel beyond the nacelle, two elevons
    m.wing([section(0.6, 2.2, -3.6, 18.2, 0.022, 0), section(1.7, 2.2, -1.2, 15.3, 0.024, 0), section(4.2, 2.17, 2.6, 11.0, 0.028, 0), section(5.2, 2.15, 4.15, 9.3, 0.028, 0), section(8.05, 2.06, 8.75, 4.2, 0.03, 0), section(8.42, 2.05, 9.6, 3.0, 0.035, 0)], [0, 1, 0], night, { moving: [{ part: PART.ELEV_R, from: 0.2, to: 0.32, hinge: [0.94, 0.92, 0.88, 0.86, 0.74, 0.74] }, { part: PART.AIL_R, from: 0.62, to: 0.93, hinge: [0.94, 0.92, 0.88, 0.84, 0.72, 0.72] }], gap: 0.025 });
    m.tube([E.x, E.y, 0], [[-1.6, 0.74, 0.74], [-1.2, 0.79, 0.79], [0.5, 0.93, 0.93], [3.5, 0.98, 0.98], [9.5, 0.98, 0.98], [12.6, 0.9, 0.9], [13.4, 0.86, 0.86]], m.pick(34, 17, 9), night);
    m.with({ finish: F.MATTE, panel: 0, ao: 0.35 }, () => { if (L) m.lathe([E.x, E.y, 0], 'z', [[-1.6, 0.73], [-0.2, 0.7]], m.pick(34, 17), night, { inside: true }); m.lathe([E.x, E.y, L ? -0.2 : -1.55], 'z', [[0.14, 0.3], [0, 0.72]], m.pick(24, 12, 9), DARK, { inside: true }); });
    // the movable inlet spike
    m.lathe([E.x - 0.04, E.y - 0.05, 0], 'z', m.pick([[-3.35, 0.008], [-2.6, 0.19], [-1.7, 0.42], [-1.1, 0.52], [-0.2, 0.46]], [[-3.35, 0.008], [-1.5, 0.46], [-0.2, 0.46]], [[-3.35, 0.008], [-1.3, 0.5]]), m.pick(26, 13, 7), night);
    // inward-canted all-moving fin on its stub
    m.with({ part: PART.RUD_R }, () => m.wing([{ at: [E.x, 2.95, 8.3], chord: 4.7, thick: 0.045, camber: 0 }, { at: [E.x - 0.62, 5.0, 10.5], chord: 2.6, thick: 0.04, camber: 0 }, { at: [E.x - 0.82, 5.62, 11.4], chord: 1.7, thick: 0.04, camber: 0 }], [0.957, 0.29, 0], night, {}));
    m.hinge(PART.RUD_R, [E.x, 2.95, 10.6], [E.x - 0.82, 5.62, 10.6]);
  }));
  yield;
  for (const s of [-1, 1]) nozzle(m, s * E.x, E.y, 13.35, 0.86, 1.25, [0.34, 0.31, 0.29]);
  m.both(() => {
    m.hinge(PART.LEG_R, [2.75, 1.9, 4.2], [2.75, 1.9, 5.2]);
    leg(m, { at: [2.75, 0, 4.2], top: 1.9, r: 0.35, wheels: [-0.34, 0, 0.34], part: PART.LEG_R, spin: PART.AXLE_R, brace: [2.0, 1.85, 4.2], thick: 0.09, door: Object.assign([0.04, 0.8, 0.8, 0.55, 1.35, 0, night], { wide: 0.24 }) });
  });
  m.hinge(PART.LEG_N, [0, 1.75, -7.4], [1, 1.75, -7.4]);
  leg(m, { at: [0, 0, -7.4], top: 1.75, r: 0.32, wheels: [-0.2, 0.2], part: PART.LEG_N, spin: PART.AXLE_N, brace: [0, 1.7, -6.3], thick: 0.075, door: Object.assign([0.04, 0.6, 0.8, 0.32, 1.25, 0.1, night], { wide: 0.2 }) });
  m.with({ finish: F.METAL, panel: 0, wear: 0.3 }, () => m.rod([0, 2.2, -15.95], [0, 2.2, -16.9], 0.022, 0.008, steel, m.pick(8, 5, 3)));
  lamps(g, { tip: [8.45, 2.08, 11], tail: [0, 2.2, 15.75], beacons: [[0, 3.2, -4.6], [0, 1.36, 0]], size: 0.4, landing: [[[0, 1.2, -7.6], PART.LEG_N]] });
  for (const s of [-1, 1]) g.lamp([s * E.x, E.y, 14.3], [1, 0.42, 0.12], LAMP.NOZZLE, 2.2, Math.PI, 80 * deg);
}

export const DESIGNS = Object.freeze({ sky, twin, jumbo, falcon, cargo, wing, dart });

/** One level of one aircraft, step by step: a generator whose return value is { id, level, body, clear, hinges, ports }. */
export function* build(id, level) {
  const m = new AirMesh(level), g = new AirMesh(level), frame = { ports: null };
  yield* DESIGNS[id](m, g, frame);
  yield;
  const body = m.pack();
  yield;
  return { id, level, body, clear: g.pack(), hinges: m.hinges, ports: frame.ports, triangles: m.triangles + g.triangles };
}

/**
 * Ground shadow outlines (aircraft-skin.js draws them soft): [height, rounding, corners x, z, x, z, x, z, x, z] in the
 * model frame, in metres. Right-hand shapes named in `both` are mirrored.
 */
export const SHADOWS = Object.freeze({
  sky: { mid: [[1.2, 0.08, -0.4, -2.95, 0.4, -2.95, 0.5, 0.9, -0.5, 0.9], [1.35, 0.03, -0.48, 0.9, 0.48, 0.9, 0.05, 5, -0.05, 5], [2.2, 0.02, -3.4, -1.37, 3.4, -1.37, 3.4, 0.17, -3.4, 0.17], [0.05, 0.05, -0.02, -2.5, 0.02, -2.5, 0.02, -2.27, -0.02, -2.27]],
    both: [[2.28, 0.03, 3.4, -1.36, 5.45, -1.2, 5.45, -0.28, 3.4, 0.16], [1.49, 0.02, 0, 3.45, 1.75, 3.78, 1.75, 4.6, 0, 4.58], [0.05, 0.05, 1.04, 0, 1.11, 0, 1.11, 0.25, 1.04, 0.25]] },
  twin: { mid: [[3.4, 0.4, -0.4, -18.5, 0.4, -18.5, 1.5, -14, -1.5, -14], [3.2, 0.4, -1.55, -14, 1.55, -14, 1.55, 9, -1.55, 9], [4.2, 0.1, -1.8, 9, 1.8, 9, 0.1, 19.4, -0.1, 19.4], [0.1, 0.12, -0.25, -13.7, 0.25, -13.7, 0.25, -13.1, -0.25, -13.1]],
    both: [[3.7, 0.05, 1.5, -4.1, 17.7, 4.95, 17.7, 6.7, 1.5, 4.3], [6, 0.05, 0.3, 10.2, 7, 13.9, 7, 15.8, 0.3, 15.6], [1.6, 0.3, 5.5, -4.4, 7.1, -4.4, 6.9, -0.8, 5.7, -0.8], [0.1, 0.12, 2.8, 2.2, 3.8, 2.2, 3.8, 3, 2.8, 3]] },
  jumbo: { mid: [[4.8, 0.9, -0.6, -34.6, 0.6, -34.6, 2.3, -28, -2.3, -28], [4.6, 0.6, -2.65, -28, 2.65, -28, 2.65, 17, -2.65, 17], [6, 0.1, -3, 17, 3, 17, 0.2, 35.5, -0.2, 35.5], [0.2, 0.3, -5.6, 2.8, 5.6, 2.8, 2.4, 8, -2.4, 8]],
    both: [[5, 0.05, 3, -9.6, 11, -3.9, 11, 7.9, 3, 7], [6.4, 0.05, 11, -3.9, 32.2, 11.7, 32.2, 14.3, 11, 7.9], [9.6, 0.05, 0.5, 21, 10.9, 29.8, 10.9, 32.5, 0.5, 30], [2.6, 0.4, 10.4, -8.2, 12.4, -8.2, 12.2, -3.4, 10.6, -3.4], [3.5, 0.4, 19.8, -0.4, 21.8, -0.4, 21.6, 4.4, 20, 4.4]] },
  falcon: { mid: [[1.9, 0.06, -0.06, -8.7, 0.06, -8.7, 0.6, -4.6, -0.6, -4.6], [1.7, 0.1, -0.75, -4.6, 0.75, -4.6, 1.5, -1.5, -1.5, -1.5], [1.5, 0.1, -1.6, -1.6, 1.6, -1.6, 1.6, 7.7, -1.6, 7.7], [0.05, 0.05, -0.18, -4.5, 0.18, -4.5, 0.18, -4.1, -0.18, -4.1]],
    both: [[2.25, 0.03, 1.4, -0.9, 6.45, 2.35, 6.45, 3.85, 1.4, 4.4], [2, 0.03, 1.4, 5.1, 3.85, 7, 3.85, 8.3, 1.4, 7.9], [0.05, 0.05, 1.5, 1.75, 1.7, 1.75, 1.7, 2.25, 1.5, 2.25]] },
  cargo: { mid: [[2.2, 0.6, -0.5, -14, 0.5, -14, 1.5, -10, -1.5, -10], [1.6, 0.5, -1.7, -10, 1.7, -10, 1.7, 7, -1.7, 7], [4, 0.1, -1.9, 7, 1.9, 7, 0.1, 16, -0.1, 16], [5.6, 0.05, -9, -3.55, 9, -3.55, 9, 2, -9, 2], [0.9, 0.4, -2.5, -3.6, 2.5, -3.6, 2.5, 3.8, -2.5, 3.8]],
    both: [[5.7, 0.05, 9, -3.5, 20, -2.5, 20, 0.6, 9, 2], [5.8, 0.05, 0, 11, 7.6, 13.1, 7.6, 15.5, 0, 15.6], [4.4, 0.2, 4.7, -5.7, 5.4, -5.7, 5.3, 1.8, 4.8, 1.8], [4.4, 0.2, 10.4, -5.7, 11.1, -5.7, 11, 1.8, 10.5, 1.8]] },
  wing: { mid: [[0.1, 0.1, -0.35, -5.5, 0.35, -5.5, 0.35, -4.9, -0.35, -4.9]],
    both: [[1.9, 0.03, 0, -9.8, 4.16, -6.2, 4.16, 3.4, 0, 6.9], [1.95, 0.03, 4.16, -6.2, 8.42, -2.6, 8.42, 7.4, 4.16, 3.4], [2, 0.03, 8.42, -2.6, 12.42, 0.86, 12.42, 3.67, 8.42, 7.4], [2.05, 0.03, 12.42, 0.86, 17.13, 4.93, 17.13, 7.69, 12.42, 3.67], [2.1, 0.02, 17.13, 4.93, 26, 11.75, 26, 12.1, 17.13, 7.69], [0.1, 0.1, 3.3, 1.6, 4.2, 1.6, 4.2, 2.4, 3.3, 2.4]] },
  dart: { mid: [[2, 0.02, -0.05, -15.8, 0.05, -15.8, 1.3, -8, -1.3, -8], [1.6, 0.05, -1.35, -8, 1.35, -8, 1.65, 0, -1.65, 0], [1.6, 0.05, -1.7, 0, 1.7, 0, 0.3, 15.2, -0.3, 15.2], [0.05, 0.08, -0.25, -7.65, 0.25, -7.65, 0.25, -7.15, -0.25, -7.15]],
    both: [[2.1, 0.03, 0.8, -3.4, 8.4, 9.4, 8.4, 12.6, 0.8, 14.4], [1.4, 0.3, 3.5, -1.4, 4.9, -1.4, 4.9, 14.2, 3.5, 14.2], [0.05, 0.08, 2.4, 3.9, 3.1, 3.9, 3.1, 4.5, 2.4, 4.5]] },
});
