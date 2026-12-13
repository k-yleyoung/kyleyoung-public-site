// Close-range fleet. All dimensions in model metres (+X passenger side, -Z nose).
// Each body still fits in a single coloured, instanced draw. Profiles are authored
// independently so a high-belt utility body doesn't stretch a sedan's glass or lamps.
const paint = [1, 1, 1],
  black = [0.011, 0.014, 0.018],
  rubber = [0.028, 0.032, 0.037],
  glass = [0.035, 0.045, 0.06];
export const ROOF_PANE = [0.025, 0.036, 0.056];
/** Door-mirror glass: reflects rather than showing the cabin. */
export const MIRROR_GLASS = [0.036, 0.046, 0.061];
/** Fixed white livery panels (police doors and roof, contrast roofs) keep a clearcoat finish. */
export const LIVERY_WHITE = [0.861, 0.884, 0.891];
const chrome = [0.5, 0.51, 0.53],
  satin = [0.24, 0.26, 0.29],
  steel = [0.089, 0.106, 0.123];
const lens = [0.24, 0.28, 0.31],
  red = [0.33, 0.025, 0.034],
  reverse = [0.214, 0.229, 0.236],
  stop = [0.185, 0.018, 0.026];
const amber = [0.81, 0.274, 0.021],
  reflector = [0.385, 0.018, 0.015],
  up = [0, 1, 0],
  front = [0, 0, -1],
  back = [0, 0, 1];
const sides = [-1, 1],
  mix = (a, b, t) => a + (b - a) * t;
const point = (a, b, t) => a.map((v, i) => mix(v, b[i], t));

const sedan = {
  half: 2.25,
  width: 0.898,
  sill: 0.209,
  arch: 0.381,
  hub: 0.333,
  axles: [-1.42, 1.38],
  // Longitudinal section, half width, belt at shoulder, hood/deck crown.
  sections: [
    [-2.25, 0.686, 0.653, 0.701],
    [-2.212, 0.759, 0.7, 0.745],
    [-2.12, 0.839, 0.758, 0.804],
    [-1.85, 0.88, 0.827, 0.875],
    [-1.43, 0.899, 0.863, 0.918],
    [-1.08, 0.893, 0.896, 0.956],
    [-0.45, 0.884, 0.914, 0.952],
    [0.32, 0.881, 0.932, 0.96],
    [0.94, 0.893, 0.949, 0.981],
    [1.42, 0.9, 0.947, 0.978],
    [1.85, 0.883, 0.924, 0.965],
    [2.081, 0.847, 0.888, 0.937],
    [2.21, 0.789, 0.845, 0.917],
    [2.25, 0.711, 0.805, 0.885],
  ],
  // [z, height, half width] at window corners. Top edge of glass arches towards the B pillar.
  corners: [
    [-1.145, 0.934, 0.815],
    [-0.424, 1.355, 0.659],
    [0.769, 1.351, 0.662],
    [1.53, 0.966, 0.815],
  ],
  posts: [-0.058, 0.784],
  handles: [-0.11, 0.831],
  doors: [-0.984, 0.036, 1.058],
  mirror: [0.91, 1.007, -0.82],
  lamp: [0.521, 0.59, 0.112, 0.056],
  grille: [0.367, 0.448, 0.634],
};
const utility = {
  half: 2.392,
  width: 0.971,
  sill: 0.259,
  arch: 0.437,
  hub: 0.38,
  axles: [-1.5, 1.48],
  sections: [
    [-2.392, 0.798, 0.829, 0.902],
    [-2.343, 0.873, 0.917, 0.984],
    [-2.221, 0.936, 0.98, 1.032],
    [-1.9, 0.959, 1.04, 1.096],
    [-1.5, 0.972, 1.077, 1.142],
    [-1.142, 0.964, 1.097, 1.151],
    [0.312, 0.956, 1.114, 1.151],
    [1.436, 0.971, 1.138, 1.174],
    [2.016, 0.958, 1.139, 1.171],
    [2.265, 0.935, 1.137, 1.168],
    [2.36, 0.889, 1.12, 1.152],
    [2.392, 0.835, 1.096, 1.132],
  ],
  corners: [
    [-1.234, 1.126, 0.884],
    [-0.518, 1.662, 0.766],
    [1.922, 1.652, 0.767],
    [2.329, 1.143, 0.845],
  ],
  posts: [0.183, 1.192],
  handles: [0.031, 1.021],
  doors: [-1.001, 0.214, 1.256],
  mirror: [0.961, 1.231, -0.92],
  lamp: [0.604, 0.771, 0.147, 0.066],
  grille: [0.418, 0.564, 0.863],
};
const pickup = {
  half: 2.85,
  width: 0.99,
  sill: 0.315,
  arch: 0.465,
  hub: 0.401,
  axles: [-1.9, 1.85],
  sections: [
    [-2.85, 0.822, 1.009, 1.065],
    [-2.8, 0.909, 1.098, 1.163],
    [-2.69, 0.959, 1.144, 1.196],
    [-2.49, 0.976, 1.175, 1.227],
    [-1.92, 0.995, 1.202, 1.259],
    [-1.45, 0.989, 1.222, 1.277],
    [-0.52, 0.986, 1.233, 1.267],
    [0.627, 0.983, 1.243, 1.266],
    [1.48, 0.99, 1.251, 1.265],
    [1.93, 0.993, 1.254, 1.272],
    [2.668, 0.98, 1.249, 1.277],
    [2.799, 0.956, 1.244, 1.267],
    [2.85, 0.893, 1.22, 1.247],
  ],
  corners: [
    [-1.513, 1.248, 0.901],
    [-0.909, 1.794, 0.787],
    [0.497, 1.803, 0.804],
    [0.612, 1.258, 0.909],
  ],
  posts: [-0.239],
  handles: [-0.398, 0.318],
  doors: [-1.327, -0.187, 0.596],
  mirror: [0.983, 1.37, -1.258],
  lamp: [0.647, 0.839, 0.127, 0.124],
  grille: [0.49, 0.611, 1.014],
};
const hatch = {
  half: 2.04,
  width: 0.89,
  sill: 0.183,
  arch: 0.379,
  hub: 0.335,
  axles: [-1.24, 1.23],
  sections: [
    [-2.04, 0.705, 0.661, 0.703],
    [-1.996, 0.792, 0.714, 0.749],
    [-1.867, 0.857, 0.769, 0.798],
    [-1.523, 0.883, 0.816, 0.841],
    [-1.26, 0.891, 0.849, 0.876],
    [-0.857, 0.886, 0.872, 0.906],
    [0.153, 0.878, 0.922, 0.943],
    [0.911, 0.889, 0.934, 0.961],
    [1.402, 0.884, 0.935, 0.971],
    [1.771, 0.87, 0.93, 0.953],
    [1.947, 0.849, 0.912, 0.941],
    [2.04, 0.785, 0.87, 0.928],
  ],
  corners: [
    [-0.969, 0.897, 0.812],
    [-0.31, 1.361, 0.669],
    [1.161, 1.375, 0.686],
    [1.883, 0.941, 0.792],
  ],
  posts: [0.259, 1.13],
  handles: [0.106, 0.74],
  doors: [-0.819, 0.25, 0.884],
  mirror: [0.877, 1.016, -0.697],
  lamp: [0.545, 0.588, 0.119, 0.058],
  grille: [0.375, 0.465, 0.638],
};
export const closeBodies = new Set(['car', 'police', 'suv', 'pickup', 'truck', 'rally']);

// Keep the factory roof option with the same car in traffic and in the garage.
export function hasSunroof(kind, id) {
  if (kind !== 'car' && kind !== 'suv') return false;
  if (typeof id !== 'string' || !(id.startsWith('park:') || id.startsWith('traffic:'))) return false;
  return Number(id.slice(id.indexOf(':') + 1)) % 2 === 1;
}

function rect(m, x0, x1, y0, y1, z, c) {
  m.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], c, z < 0 ? front : back);
}
function section(p, z) {
  const b = p.sections.findIndex((row) => row[0] >= z);
  if (b <= 0) return b === 0 ? p.sections[0] : p.sections.at(-1);
  const a = p.sections[b - 1],
    end = p.sections[b];
  return point(a, end, (z - a[0]) / (end[0] - a[0]));
}

// The wheel opening is a true cutout. A rolled lip, the inner liner and the
// splash shield behind the tire all follow the same stations.
function flank(p, z) {
  const [, w, belt] = section(p, z);
  const d = Math.min(...p.axles.map((axle) => Math.abs(z - axle)));
  const raised = d <= p.arch + 0.00001;
  const arch = raised ? p.hub + Math.sqrt(Math.max(0, p.arch * p.arch - d * d)) : p.sill;
  const lip = raised ? w + 0.007 : w - 0.049;
  const crown = w - 0.008;
  return [
    [lip, arch],
    [lip + 0.006, arch + 0.028],
    [mix(lip, crown, 0.75), mix(arch, belt, 0.46)],
    [crown, mix(arch, belt, 0.69)],
    [w, belt - 0.068],
    [w - 0.009, belt - 0.039],
    [w - 0.068, belt],
  ];
}

function faceAt(p, s, z, y, offset = 0.005) {
  const row = flank(p, z);
  let i = 1;
  while (i < row.length - 1 && row[i][1] < y) i++;
  const a = row[i - 1],
    b = row[i];
  const t = Math.max(0, Math.min(1, (y - a[1]) / (b[1] - a[1])));
  return [s * (mix(a[0], b[0], t) + offset), y, z];
}

function coachwork(m, p, police) {
  const bed = p === pickup;
  const archStations = p.axles.flatMap((z) => Array.from({ length: 17 }, (_, i) => z + p.arch * Math.cos((Math.PI * i) / 16)));
  const stops = [
    ...p.sections.map((r) => r[0]),
    ...archStations,
    ...p.doors,
    ...p.axles.flatMap((z) => [z - p.arch - 0.032, z + p.arch + 0.032]),
    ...(bed ? [0.674, 2.737] : []),
  ];
  const stations = [...new Set(stops)].sort((a, b) => a - b);
  const profiles = stations.map((z) => flank(p, z));
  for (const side of sides) {
    const out = [side, 0, 0];
    const sidesAt = profiles.map((profile, i) => profile.map(([x, y]) => [x * side, y, stations[i]]));
    for (let i = 1; i < stations.length; i++) {
      const a = sidesAt[i - 1],
        b = sidesAt[i];
      const carved = a[0][1] > p.sill + 0.02 || b[0][1] > p.sill + 0.02;
      const policeDoor = police && stations[i - 1] >= p.doors[0] && stations[i] <= p.doors[2];
      for (let j = 1; j < a.length; j++) {
        const c = j === 1 && (!carved || p === utility) ? rubber : policeDoor ? LIVERY_WHITE : paint;
        m.quad(a[j - 1], b[j - 1], b[j], a[j], c, out);
      }
      if (carved) {
        const inner = (pt) => [side * (p.width - 0.348), pt[1], pt[2]];
        m.quad(a[0], b[0], inner(b[0]), inner(a[0]), black, [0, -1, 0]);
        const low = (pt) => [side * (p.width - 0.348), p.sill, pt[2]];
        m.quad(inner(a[0]), inner(b[0]), low(b[0]), low(a[0]), black, out);
      }
    }
    for (const z of p.axles) {
      const width = p === sedan ? 0.023 : 0.046;
      const edging = (a, delta) => {
        const t = z + (p.arch + delta) * Math.cos(a),
          [, w] = section(p, t);
        return [side * (w + 0.017 + delta * 0.104), p.hub + (p.arch + delta) * Math.sin(a), t];
      };
      for (let i = 0; i < 16; i++) {
        const a = (i * Math.PI) / 16,
          b = ((i + 1) * Math.PI) / 16;
        m.quad(edging(a, 0), edging(b, 0), edging(b, width), edging(a, width), p === utility ? rubber : paint, out);
        const under = (a) => {
          const q = edging(a, 0);
          q[0] -= side * 0.04;
          return q;
        };
        m.quad(edging(a, 0), under(a), under(b), edging(b, 0), rubber, [0, -1, 0]);
      }
    }
  }
  // Deck sections carry the hood's pressed ribs through to the cowl.
  const deckStops = [...p.sections.map((r) => r[0]), ...(bed ? [0.674, 2.737] : [])].sort((a, b) => a - b);
  const decks = deckStops.map((z) => {
    const [, w, b, c] = section(p, z);
    const ridge = z < p.corners[0][0] ? (p === pickup ? 0.035 : 0.013) : 0;
    const r = [
      [0, c + 0.011, z],
      [w * 0.52, c, z],
      [w * 0.589, c + ridge, z],
      [w * 0.659, c - 0.012, z],
      [w - 0.068, b, z],
    ];
    return [
      ...r
        .slice(1)
        .reverse()
        .map(([x, y]) => [-x, y, z]),
      ...r,
    ];
  });
  for (let i = 1; i < decks.length; i++) {
    const a = decks[i - 1],
      b = decks[i];
    if (bed && deckStops[i - 1] >= 0.674 && deckStops[i] <= 2.737) continue;
    for (let j = 1; j < a.length; j++) m.quad(a[j - 1], a[j], b[j], b[j - 1], paint, up);
    if (deckStops[i] <= p.corners[0][0])
      for (const s of sides) {
        const k = s === 1 ? 7 : 1;
        m.quad(
          [a[k][0], a[k][1] + 0.006, a[k][2]],
          [a[k][0] + s * 0.008, a[k][1] + 0.006, a[k][2]],
          [b[k][0] + s * 0.008, b[k][1] + 0.006, b[k][2]],
          [b[k][0], b[k][1] + 0.006, b[k][2]],
          rubber,
          up
        );
      }
  }
  for (const index of [0, stations.length - 1]) {
    const z = stations[index],
      rim = profiles[index].slice(0, -1);
    const ring = [
      ...decks[index === 0 ? 0 : decks.length - 1],
      ...rim
        .slice()
        .reverse()
        .map(([x, y]) => [x, y, z]),
      ...rim.map(([x, y]) => [-x, y, z]),
    ];
    for (let i = 0; i < ring.length; i++)
      m.tri([0, p.sill + 0.168, z], ring[i], ring[(i + 1) % ring.length], paint, [0, 0, Math.sign(z)]);
  }
  m.box(1.23, 0.087, 2 * p.half - 0.41, 0, p.sill + 0.042, 0, black);
}

function cabin(m, p, police) {
  const [a, b, c, d] = p.corners;
  const top = (s, t) => [
    s * (mix(b[2], c[2], t) + 0.022 * Math.sin(t * Math.PI)),
    mix(b[1], c[1], t) + 0.043 * Math.sin(t * Math.PI),
    mix(b[0], c[0], t),
  ];
  const base = (s, t) => [s * (mix(a[2], d[2], t) + 0.031 * Math.sin(t * Math.PI)), mix(a[1], d[1], t), mix(a[0], d[0], t)];
  const surface = (s, t, h, offset = 0) => {
    const pt = point(base(s, t), top(s, t), h);
    pt[0] += s * (0.034 * Math.sin(h * Math.PI) + offset);
    return pt;
  };
  const row = [0, 0.029, 0.056, 0.108, 0.19, 0.29, 0.38, 0.5, 0.62, 0.74, 0.84, 0.911, 0.955, 0.982, 1];
  for (const s of sides) {
    const out = [s, 0, 0];
    const strips = (start, end, lo, hi, c, offset) => {
      const knots = [start, ...row.filter((v) => v > start && v < end), end];
      for (let i = 1; i < knots.length; i++) {
        const l = knots[i - 1],
          r = knots[i];
        m.quad(surface(s, l, lo, offset), surface(s, r, lo, offset), surface(s, r, hi, offset), surface(s, l, hi, offset), c, out);
      }
    };
    const posts = p.posts.map((z) => (z - a[0]) / (d[0] - a[0]));
    const end = p === pickup ? 0.865 : p === sedan ? 0.857 : 0.921;
    const knots = [0, 0.043, end, 1, ...row, ...posts.flatMap((t) => [t - 0.018, t + 0.018])].sort((a, b) => a - b);
    for (let i = 1; i < knots.length; i++) {
      const l = knots[i - 1],
        r = knots[i],
        t = (r + l) / 2;
      if (r - l < 0.0001) continue;
      const pillar = t < 0.043 || t > end;
      const post = posts.some((v) => Math.abs(t - v) < 0.018);
      const cuts = [0, 0.043, 0.083, 0.435, 0.78, 0.901, 0.947, 1];
      for (let j = 1; j < cuts.length; j++) {
        const lo = cuts[j - 1],
          hi = cuts[j];
        const shade = pillar || j === 7 ? paint : post || j === 2 || j === 6 ? black : j === 1 ? chrome : glass;
        m.quad(surface(s, l, lo), surface(s, r, lo), surface(s, r, hi), surface(s, l, hi), shade, out);
      }
    }
    strips(0.042, end, 0.009, 0.035, chrome, 0.004);
    for (let i = 1; i < row.length; i++) {
      const bottom = (t) => {
        const q = base(s, t);
        q[1] -= 0.057;
        q[0] -= s * 0.028;
        return q;
      };
      m.quad(base(s, row[i - 1]), base(s, row[i]), bottom(row[i]), bottom(row[i - 1]), paint, out);
    }
    // Rounded mirror housing with an integrated indicator.
    const [mx, my, mz] = p.mirror;
    const long = p === pickup;
    m.beam([s * (mx - 0.146), my - 0.064, mz + 0.055], [s * mx, my - 0.036, mz], 0.029, 0.023, rubber, 6);
    const w = long ? 0.115 : 0.101,
      h = long ? 0.083 : 0.059;
    const mirror = (x, y, z) => [s * (mx + x), my + y, mz + z];
    const section = [
      [-w, -h * 0.78],
      [-w * 0.66, -h],
      [w * 0.68, -h],
      [w, -h * 0.44],
      [w, h * 0.48],
      [w * 0.65, h],
      [-w * 0.71, h],
      [-w, h * 0.52],
    ];
    for (let i = 0; i < section.length; i++) {
      const [x, y] = section[i],
        [X, Y] = section[(i + 1) % section.length];
      const outer = mirror(x, y, 0.046),
        next = mirror(X, Y, 0.046);
      m.tri(outer, next, mirror(0, 0, 0.048), MIRROR_GLASS, back);
      m.quad(outer, next, mirror(X * 0.93, Y * 0.94, -0.044), mirror(x * 0.93, y * 0.94, -0.044), i < 2 ? rubber : paint, [
        s * (X + x),
        Y + y,
        0,
      ]);
      m.tri(mirror(x * 0.93, y * 0.94, -0.044), mirror(X * 0.93, Y * 0.94, -0.044), mirror(0, 0, -0.097), paint, front);
    }
    m.box(w * 0.97, 0.012, 0.017, s * (mx + w * 0.41), my - 0.021, mz - 0.078, satin);
  }

  const roof = (t, u) => {
    const [w, y, z] = top(1, t);
    return [u * w, y + 0.049 * (1 - u * u), z + 0.062 * (1 - u * u) * (2 * t - 1)];
  };
  for (let i = 1; i < row.length; i++)
    for (let j = 1; j <= 8; j++) {
      const u = j * 0.25 - 1,
        l = row[i - 1],
        r = row[i];
      const pane = !police && (p === sedan || p === utility) && l >= 0.108 && r <= (p === sedan ? 0.62 : 0.84) && j >= 2 && j <= 7;
      const tone = police || p === hatch ? LIVERY_WHITE : paint;
      m.quad(roof(l, u - 0.25), roof(l, u), roof(r, u), roof(r, u - 0.25), pane ? ROOF_PANE : tone, up);
    }
  for (const end of [0, 1]) {
    const sign = end ? 1 : -1,
      out = [0, 0, sign];
    const window = (u, v, lift = 0) => {
      const [w, y, z] = base(1, end);
      const pt = point([u * w, y + 0.036 * (1 - u * u), z + 0.105 * sign * (1 - u * u)], roof(end, u), v);
      pt[2] += sign * (lift + 0.024 * Math.sin(Math.PI * v));
      pt[0] += u * 0.034 * Math.sin(Math.PI * v);
      return pt;
    };
    const us = [-1, -0.962, -0.909, -0.79, -0.58, -0.32, 0, 0.32, 0.58, 0.79, 0.909, 0.962, 1];
    const vs = [0, 0.084, 0.31, 0.574, 0.799, 0.918, 0.966, 1];
    for (let i = 1; i < us.length; i++)
      for (let j = 1; j < vs.length; j++) {
        const l = us[i - 1],
          r = us[i],
          lo = vs[j - 1],
          hi = vs[j];
        const edge = i === 1 || i === us.length - 1 || j === vs.length - 1;
        const seal = i === 2 || i === us.length - 2 || j === 1 || j === vs.length - 2;
        m.quad(window(l, lo), window(r, lo), window(r, hi), window(l, hi), edge ? paint : seal ? black : glass, out);
      }
    // Bridge the base of the glass to the deck with the cowl seal.
    for (let i = 1; i < us.length; i++) {
      const bottom = (u) => {
        const q = window(u, 0);
        q[1] -= 0.089;
        q[2] -= sign * 0.054;
        return q;
      };
      const l = us[i - 1],
        r = us[i];
      m.quad(bottom(l), bottom(r), window(r, 0), window(l, 0), paint, out);
    }
    for (const s of sides)
      if (!end || ((p === utility || p === hatch) && s === -1)) {
        const t = s === 1 ? 0.425 : -0.358;
        m.beam(window(t + 0.158, 0.042, 0.008), window(t, 0.128, 0.01), 0.012, 0.009, black, 5);
        m.beam(window(t - 0.296, 0.159, 0.022), window(t + 0.296, 0.104, 0.025), 0.011, 0.01, rubber, 5);
      }
    if (!end) {
      // Mirror mount and sun-shade band at the top of the windscreen.
      for (let i=3;i<=10;i++) {
        const a = us[i-1], b = us[i];
        m.quad(window(a,.814,.004),window(b,.814,.004),window(b,.919,.004),window(a,.919,.004),[.017,.028,.039],front);
      }
      m.quad(window(-.071,.734,.011),window(.071,.734,.011),window(.094,.913,.011),window(-.094,.913,.011),black,front);
    }
    if (end) {
      if (p === pickup) {
        for (const side of sides) {
          const a=side*.32;
          m.quad(window(a,.073,.024),window(a+.027,.073,.024),window(a+.027,.921,.024),window(a,.921,.024),rubber,back);
        }
        m.quad(window(-.059,.41,.023),window(.052,.41,.023),window(.052,.455,.023),window(-.059,.455,.023),black,back);
      }
      for (let j = 0; j < 8; j++) {
        const y = 0.205 + j * 0.084;
        for (let i = 3; i <= 9; i++) {
          const l = us[i - 1],
            r = us[i];
          m.quad(window(l, y, 0.006), window(r, y, 0.006), window(r, y + 0.004, 0.006), window(l, y + 0.004, 0.006), rubber, back);
        }
      }
      m.quad(
        window(-0.217, 0.88, 0.019),
        window(0.217, 0.88, 0.019),
        window(0.217, 0.946, 0.019),
        window(-0.217, 0.946, 0.019),
        stop,
        back
      );
    }
  }
}

function sideTrim(m, p, police) {
  for (const s of sides) {
    const out = [s, 0, 0],
      f = (z, y, d) => faceAt(p, s, z, y, d);
    for (const z of p.doors) {
      const rows = flank(p, z);
      for (let i = 1; i < rows.length; i++) {
        const l = rows[i - 1][1],
          r = rows[i][1];
        m.quad(f(z, l), f(z + 0.009, l), f(z + 0.009, r), f(z, r), black, out);
      }
    }
    for (const z of p.handles) {
      const y = section(p, z)[2] - 0.103;
      const x = Math.abs(f(z, y, 0.014)[0]);
      m.box(0.018, 0.047, 0.17, s * x, y, z, rubber);
      m.box(0.022, 0.023, 0.147, s * (x + 0.011), y + 0.008, z, chrome);
      m.box(0.023, 0.024, 0.018, s * (x + 0.012), y + 0.008, z + 0.048, satin);
    }
    const z0 = p.axles[0] + p.arch + 0.045,
      z1 = p.axles[1] - p.arch - 0.045;
    const x = p.width - 0.018;
    // Lower crease, front fender marker and body-side rub moulding.
    for (const [a, b] of [
      [z0, p.doors[1] - 0.011],
      [p.doors[1] + 0.018, z1],
    ]) {
      const Y = p.sill + 0.146;
      m.quad(f(a, Y, 0.009), f(b, Y, 0.009), f(b, Y + 0.016, 0.009), f(a, Y + 0.016, 0.009), p === utility ? satin : steel, out);
    }
    const marker = p.doors[0] - 0.095,
      h = section(p, marker)[2] - 0.111;
    m.quad(f(marker, h), f(marker + 0.076, h), f(marker + 0.076, h + 0.029), f(marker, h + 0.029), amber, out);
    m.box(0.055, 0.046, z1 - z0, x * s, p.sill + 0.039, (z1 + z0) * 0.5, rubber);
    m.box(0.019, 0.018, z1 - z0 - 0.038, (x + 0.029) * s, p.sill + 0.054, (z1 + z0) * 0.5, p === sedan ? satin : chrome);
    if (p === pickup || p === utility) {
      const end = p === pickup ? 0.754 : z1;
      m.box(0.18, 0.046, end - z0, x * s, p.sill - 0.033, (end + z0) * 0.5, black);
      m.box(0.02, 0.032, end - z0, (x + 0.085) * s, p.sill - 0.025, (end + z0) * 0.5, satin);
      for (let i = 0; i < 3; i++) m.box(0.077, 0.072, 0.081, (x - 0.077) * s, p.sill + 0.006, mix(z0 + 0.12, end - 0.12, i / 2), rubber);
    }
    if (p === pickup || p === utility) {
      // A replaceable rubber splash guard below each wheel arch.
      for (const z of p.axles) {
        const rear = z + p.arch + .021;
        const span = Math.abs(f(rear,p.sill)[0]);
        m.box(.215,.206,.028,s*(span-.083),p.sill-.081,rear,black,.129);
        m.box(.183,.013,.012,s*(span-.083),p.sill-.144,rear+.029,steel);
      }
    }
    if (s === -1) {
      const z = p.axles[1] + 0.324,
        y = section(p, z)[2] - 0.143;
      const ring = (a) => f(z + 0.075 * Math.cos(a), y + 0.068 * Math.sin(a), 0.008);
      for (let i = 0; i < 14; i++) {
        const a = (i * Math.PI) / 7;
        m.beam(ring(a), ring(a + Math.PI / 7), 0.003, 0.003, black, 3);
      }
    }
    if (police) {
      const z = -0.45,
        y = 0.598;
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        const ray = (a, r) => f(z + r * Math.cos(a), y + r * Math.sin(a), 0.029);
        m.tri(ray(a, 0.092), ray(a + Math.PI / 6, 0.197), ray(a + Math.PI / 3, 0.092), [0.675, 0.44, 0.106], out);
        m.tri(ray(a, 0.092), ray(a + Math.PI / 3, 0.092), f(z, y, 0.047), [0.064, 0.119, 0.21], out);
      }
    }
  }
}

function cargoBed(m) {
  // Fluted liner, pressed wheel tubs and stake pockets.
  m.box(1.834, 0.04, 2.134, 0, 0.812, 1.727, rubber);
  for (let i = -7; i <= 7; i++) m.box(0.046, 0.021, 2.037, i * 0.104, 0.835, 1.71, steel);
  for (const z of [0.69, 2.723]) m.box(1.779, 0.423, 0.062, 0, 1.045, z, rubber);
  m.box(1.853, 0.044, 0.147, 0, 1.281, 2.785, black);
  for (const s of sides) {
    m.box(0.062, 0.449, 2.159, 0.865 * s, 1.037, 1.708, rubber);
    m.box(0.159, 0.044, 2.166, s * 0.902, 1.28, 1.716, black);
    m.box(0.019, 0.012, 2.12, s * 0.965, 1.299, 1.713, steel);
    for (const z of [0.756, 1.454, 2.657]) m.box(0.072, 0.012, 0.102, s * 0.883, 1.302, z, steel);
    const arch = [
      [1.378, 0.818],
      [1.509, 0.919],
      [1.716, 0.96],
      [2.038, 0.96],
      [2.308, 0.82],
    ];
    m.extrude(arch, s === 1 ? 0.609 : -0.879, s === 1 ? 0.879 : -0.609, rubber);
    for (const z of [0.801, 1.027, 1.259, 2.432, 2.648]) m.box(0.019, 0.338, 0.092, 0.828 * s, 1.063, z, steel);
    m.box(0.019, 0.408, 0.014, 0.987 * s, 1.017, 0.634, black);
  }
}

function optic(m, side, x, y, z, r, w = 1) {
  const out = z < 0 ? front : back;
  const ring = (a, diameter, lift) => [side * (x + diameter * w * Math.cos(a)), y + diameter * Math.sin(a), z + lift * out[2]];
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6,
      b = ((i + 1) * Math.PI) / 6;
    m.quad(ring(a, r, 0.001), ring(a, r * 0.739, 0.009), ring(b, r * 0.739, 0.009), ring(b, r, 0.001), i < 6 ? chrome : steel, out);
    m.tri(ring(a, r * 0.739, 0.009), ring(b, r * 0.739, 0.009), ring(0, 0, 0.017), lens, out);
  }
}

// Projector headlamp: polished cup, dark baffle and a domed clear lens.
function projector(m, side, x, y, z, r) {
  const out = z < 0 ? front : back;
  const ring = (a, d, lift) => [side * (x + d * Math.cos(a)), y + d * Math.sin(a), z + lift * out[2]];
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6,
      b = ((i + 1) * Math.PI) / 6;
    m.quad(ring(a, r, 0.001), ring(a, r * 0.8, 0.006), ring(b, r * 0.8, 0.006), ring(b, r, 0.001), chrome, out);
    m.quad(ring(a, r * 0.8, 0.006), ring(a, r * 0.6, 0.007), ring(b, r * 0.6, 0.007), ring(b, r * 0.8, 0.006), black, out);
    m.tri(ring(a, r * 0.6, 0.007), ring(b, r * 0.6, 0.007), ring(0, 0, 0.016), lens, out);
  }
}

// A generic Missouri-style plate: white stamped blank, navy state band and slogan line, and a
// fictional serial (the game's name and year), never a real registration.
export const PLATE_TEXT = 'CTA2026';
const PLATE_FONT = {
  C: ['111', '100', '100', '100', '111'], T: ['111', '010', '010', '010', '010'], A: ['010', '101', '111', '101', '101'],
  0: ['111', '101', '101', '101', '111'], 2: ['111', '001', '111', '100', '111'], 6: ['111', '100', '111', '101', '111'],
};
const plateWhite = [0.8, 0.82, 0.8],
  plateInk = [0.02, 0.05, 0.13],
  plateBand = [0.035, 0.13, 0.36];
function plate(m, z, y) {
  m.box(0.335, 0.178, 0.019, 0, y, z, black);
  rect(m, -0.155, 0.155, y - 0.074, y + 0.074, z + 0.011, plateWhite);
  // State name across the top, slogan along the bottom (too small to read, never a logo).
  rect(m, -0.062, 0.062, y + 0.05, y + 0.064, z + 0.013, plateBand);
  rect(m, -0.075, 0.075, y - 0.068, y - 0.061, z + 0.013, plateBand);
  const px = 0.0098, py = 0.0146, pitch = 0.0378, gap = 0.012;
  let x0 = -(PLATE_TEXT.length * pitch - (pitch - 3 * px) + gap) / 2;
  [...PLATE_TEXT].forEach((ch, i) => {
    if (i === 3) x0 += gap;
    PLATE_FONT[ch].forEach((row, r) => {
      // Merge each run of lit cells into one strip; row 0 is the top.
      for (let c = 0; c < 3; c++) {
        if (row[c] !== '1') continue;
        let e = c;
        while (e + 1 < 3 && row[e + 1] === '1') e++;
        const x = x0 + i * pitch + c * px, top = y + 0.036 - r * py;
        rect(m, x, x + (e - c + 1) * px, top - py, top, z + 0.014, plateInk);
        c = e;
      }
    });
  });
  for (const x of [-0.131, 0.131]) rect(m, x - 0.005, x + 0.005, y + 0.046, y + 0.057, z + 0.015, satin);
}

function fascia(m, p, police) {
  const truck = p === pickup,
    car = p === sedan || p === hatch,
    z = -p.half;
  const [w, b, t] = p.grille;
  const [x, y, l, h] = p.lamp;
  const nose = z - 0.018;
  const surround = (s, Y, pad, Z) => [s * (w + pad - (t - Y) * 0.25), Y, Z];
  const rim = (pad, Z) => [
    surround(-1, b - pad, pad, Z),
    surround(1, b - pad, pad, Z),
    surround(1, t + pad, pad, Z),
    surround(-1, t + pad, pad, Z),
  ];
  m.quad(...rim(0.026, z - 0.004), police ? rubber : chrome, front);
  m.quad(...rim(0.011, z - 0.009), steel, front);
  m.quad(...rim(0, z - 0.012), black, front);
  const n = truck ? 4 : p === utility ? 2 : 4;
  for (let i = 1; i <= n; i++) {
    const Y = mix(b, t, i / (n + 1)),
      dz = truck ? 0.024 : p === utility ? 0.021 : 0.007;
    m.quad(
      surround(-1, Y, 0, nose),
      surround(1, Y, 0, nose),
      surround(1, Y + dz, 0, nose - 0.006),
      surround(-1, Y + dz, 0, nose - 0.006),
      truck ? chrome : satin,
      front
    );
  }
  if (!truck) for (let i = -6; i <= 6; i++) rect(m, i * w * 0.122 - 0.003, i * w * 0.122 + 0.003, b + 0.012, t - 0.01, z - 0.015, steel);
  if (truck) {
    m.box(0.057, 0.398, 0.033, 0, 0.813, z - 0.013, chrome);
    for (const s of sides) {
      m.box(0.141, 0.037, 0.601, s * 0.382, 1.218, -2.092, rubber, -0.111);
      m.box(0.157, 0.028, 0.601, s * 0.382, 1.24, -2.092, paint, -0.111);
    }
  }
  const emblem = (w, h, Y, c, Z) => m.quad([-w, Y, Z], [0, Y + h, Z], [w, Y, Z], [0, Y - h, Z], c, front);
  emblem(0.097, 0.064, (b + t) / 2, chrome, nose - 0.014);
  emblem(0.073, 0.043, (b + t) / 2, [0.043, 0.091, 0.167], nose - 0.017);
  emblem(0.045, 0.014, (b + t) / 2, satin, nose - 0.019);
  const lo = p.sill;
  // Stepped lower valance, fog-light scallops and return at both corners.
  m.box(truck ? 1.592 : 1.278, 0.073, 0.174, 0, lo + 0.034, z + 0.061, truck ? chrome : rubber);
  m.box(car ? 0.84 : 1.065, car ? 0.12 : 0.149, 0.044, 0, lo + 0.122, z + 0.012, black);
  for (let j = 0; j < 3; j++) rect(m, -0.388, 0.388, lo + 0.088 + j * 0.026, lo + 0.097 + j * 0.026, nose, steel);
  for (const s of sides) {
    const X = x * s;
    const corners = (dx, dy, Z) => [
      [X - s * dx, y - dy, Z],
      [X + s * dx, y - dy + 0.014, Z],
      [X + s * (dx + 0.015), y + dy + 0.021, Z],
      [X - s * dx, y + dy, Z],
    ];
    // Modern lamp: smoked housing, twin projectors in chrome cups and an LED running-light
    // signature that wraps the outer end, with a slim amber indicator below.
    m.quad(...corners(l + 0.014, h + 0.017, z - 0.005), black, front);
    m.quad(...corners(l, h + 0.006, z - 0.009), satin, front);
    m.quad(...corners(l - 0.005, h, z - 0.012), steel, front);
    projector(m, s, x - l * 0.36, y + 0.004, nose, Math.min(0.05, l * 0.33));
    projector(m, s, x + l * 0.2, y + 0.008, nose, Math.min(0.04, l * 0.26));
    rect(m, X - s * l * 0.977, X + s * l, y + h - 0.009, y + h + 0.004, nose - 0.006, lens);
    rect(m, X + s * l * 0.78, X + s * l * 0.98, y - h + 0.01, y + h - 0.004, nose - 0.006, lens);
    rect(m, X - s * l * 0.9, X + s * l * 0.7, y - h + 0.008, y - h + (truck ? 0.033 : 0.019), nose - 0.006, amber);
    // A segmented reflector wraps onto the fender without cutting through the clip.
    for (const [a, b, shade] of [
      [0.025, 0.068, satin],
      [0.068, 0.109, amber],
      [0.109, 0.186, lens],
    ]) {
      const tip = (t, Y) => faceAt(p, s, z + t, Y + t * 0.331, 0.016);
      m.quad(tip(a, y - 0.047), tip(b, y - 0.047), tip(b, y + 0.041), tip(a, y + 0.041), shade, [s, 0, -1]);
    }
    const fx = car ? 0.535 : 0.638;
    rect(m, s * (fx - 0.087), s * (fx + 0.087), lo + 0.091, lo + 0.196, z - 0.007, rubber);
    optic(m, s, fx, lo + 0.14, nose, 0.039, 1.183);
    m.box(0.196, 0.028, 0.044, s * fx, lo + 0.072, z - 0.008, truck ? chrome : satin);
    if (police) {
      m.box(0.051, 0.383, 0.067, 0.318 * s, 0.477, z - 0.042, rubber, 0.07);
      m.box(0.324, 0.03, 0.069, 0.161 * s, 0.457, z - 0.047, black);
    }
  }
}

function tail(m, p) {
  const z = p.half,
    truck = p === pickup,
    car = p === sedan || p === hatch;
  plate(m, z + 0.034, truck ? 0.576 : car ? 0.573 : 0.693);
  const y = truck ? 1.131 : car ? 0.772 : 0.96;
  m.box(truck ? 0.298 : 0.239, 0.045, 0.028, 0, y, z + 0.012, rubber);
  m.box(0.172, 0.018, 0.014, 0, y + 0.005, z + 0.029, satin);
  const lo = p.sill,
    span = truck ? 1.748 : car ? 1.384 : 1.651;
  m.box(span, 0.109, 0.176, 0, lo + 0.046, z - 0.061, truck ? chrome : rubber);
  m.box(span * 0.978, 0.02, 0.114, 0, lo + 0.105, z - 0.014, truck ? black : satin);
  m.box(0.913, 0.158, 0.139, 0, lo + 0.046, z - 0.02, rubber);
  if (truck) {
    m.box(0.117, 0.108, 0.204, 0, lo - 0.073, z - 0.048, steel);
    // Pressed tailgate panel with folded edges, two inset ribs each side
    // of the marque, and a pair of hinges above the step bumper.
    for (const s of sides) {
      for (const y0 of [.794,.989]) {
        const v = (x,h,d) => [s*x,y0+h,z+d];
        m.quad(v(.138,0,.012),v(.626,0,.012),v(.596,.033,.028),v(.161,.033,.028),paint,back);
        m.quad(v(.161,.033,.028),v(.596,.033,.028),v(.626,.045,.012),v(.138,.045,.012),paint,up);
        rect(m,s*.138,s*.626,y0-.006,y0,z+.013,steel);
      }
      m.box(.106,.039,.024,.507*s,lo+.211,z+.018,steel);
      m.box(.081,.017,.019,.507*s,lo+.219,z+.03,satin);
    }
  }
  if (truck || p === utility) {
    const Y = truck ? .918 : .846;
    for (const [w,h,d,tone] of [[.114,.064,.019,chrome],[.093,.047,.022,[.03,.064,.113]],[.058,.014,.024,satin]]) {
      m.quad([-w,Y,z+d],[0,Y+h,z+d],[w,Y,z+d],[0,Y-h,z+d],tone,back);
    }
  }
  for (const s of sides) {
    const l = car ? 0.309 : truck ? 0.714 : 0.551,
      r = car ? 0.694 : truck ? 0.863 : 0.798;
    const bottom = truck ? 0.653 : car ? 0.619 : 0.722,
      top = truck ? 1.19 : car ? 0.792 : 1.061;
    const outer = (pad, Z) => [
      [s * (l - pad), bottom - pad, Z],
      [s * (r + pad), bottom - pad + 0.021, Z],
      [s * (r + pad), top + pad, Z],
      [s * (l - pad), top + pad - 0.017, Z],
    ];
    m.quad(...outer(0.014, z + 0.005), black, back);
    m.quad(...outer(0, z + 0.011), red, back);
    const N = truck ? 6 : 3;
    for (let j = 1; j <= N; j++) {
      const Y = mix(bottom + 0.017, top - 0.022, j / (N + 1));
      rect(m, s * (l + 0.016), s * (r - 0.015), Y, Y + 0.009, z + 0.014, reflector);
    }
    // Split the lamp into a dark inset surround and a red perimeter light guide.
    const mid = mix(bottom,top,.55);
    const q = (x,h) => [s*x,h,z+.017];
    m.quad(q(l+.012,mid),q(r-.021,mid+.011),q(r-.021,top-.028),q(l+.012,top-.039),[.18,.013,.011],back);
    m.quad(q(l+.008,top-.033),q(r-.019,top-.022),q(r-.01,top-.003),q(l+.008,top-.014),red,back);
    const ry = bottom + (truck ? 0.137 : 0.039);
    rect(m, s * (l + 0.013), s * (l + (r - l) * 0.71), ry, ry + 0.036, z + 0.018, reverse);
    for (const [a, b] of [
      [0.014, 0.06],
      [0.06, 0.112],
      [0.112, 0.199],
    ]) {
      const tip = (t, Y) => faceAt(p, s, z - t, Y + t * 0.19, 0.017);
      m.quad(tip(a, bottom + 0.027), tip(b, bottom + 0.027), tip(b, top - 0.028), tip(a, top - 0.028), red, [s, 0, 1]);
    }
    // Opening seam, recessed badge strip and edge of the deck lid.
    const X = car ? 0.302 : truck ? 0.69 : 0.534;
    rect(m, s * X, s * (X + 0.009), lo + 0.181, y + 0.046, z + 0.009, steel);
    rect(m, s * X, 0, lo + 0.181, lo + 0.189, z + 0.009, steel);
    rect(m, s * 0.173, s * (X - 0.018), y - 0.021, y - 0.009, z + 0.011, truck ? steel : satin);
    rect(m, s * 0.489, s * 0.65, lo + 0.148, lo + 0.173, z + 0.013, reflector);
    const outlet = truck ? 0.68 : 0.536;
    m.beam([outlet * s, lo + 0.007, z - 0.176], [outlet * s, lo + 0.007, z + 0.059], 0.059, 0.052, satin, 12);
    m.beam([outlet * s, lo + 0.007, z + 0.059], [outlet * s, lo + 0.007, z + 0.061], 0.044, 0.044, black, 12);
  }
}

export function buildCloseBody(m, kind) {
  const p = kind === 'pickup' ? pickup : kind === 'suv' ? utility : kind === 'rally' ? hatch : sedan;
  const police = kind === 'police';
  coachwork(m, p, police);
  cabin(m, p, police);
  sideTrim(m, p, police);
  if (p === pickup) cargoBed(m);
  fascia(m, p, police);
  tail(m, p);
  if (p === hatch) {
    for (const s of sides) {
      const stripe = (z, y) => faceAt(p, s, z, y, 0.016);
      m.quad(stripe(-0.728, 0.514), stripe(0.779, 0.514), stripe(0.78, 0.569), stripe(-0.73, 0.569), [0.88, 0.89, 0.902], [s, 0, 0]);
      m.quad(stripe(-0.57, 0.568), stripe(0.49, 0.568), stripe(0.64, 0.657), stripe(-0.43, 0.657), [0.67, 0.77, 0.13], [s, 0, 0]);
      m.box(0.067, 0.087, 0.324, s * 0.489, 1.373, 1.336, rubber, 0.154);
      m.box(0.079, 0.062, 0.22, s * 0.48, 1.434, 1.49, [0.049, 0.054, 0.062]);
      m.box(0.128, 0.205, 0.032, s * 0.738, 0.191, 1.651, rubber);
    }
    m.box(1.58, 0.055, 0.18, 0, 1.416, 1.4, rubber);
    m.box(1.49, 0.034, 0.23, 0, 1.455, 1.58, [0.049, 0.054, 0.062]);
    rect(m, -0.55, 0.55, 0.817, 0.847, 2.063, [0.67, 0.77, 0.13]);
  } else if (police) {
    m.box(1.219, 0.058, 0.247, 0, 1.457, 0.151, rubber);
    for (const s of sides) m.box(0.058, 0.105, 0.144, 0.491 * s, 1.424, 0.151, black);
  } else if (p === utility) {
    m.box(1.58, 0.04, 0.165, 0, 1.677, 1.995, paint);
    for (const s of sides) {
      m.box(0.061, 0.049, 2.155, s * 0.627, 1.794, 0.737, rubber);
      m.box(0.055, 0.019, 2.134, s * 0.627, 1.822, 0.737, satin);
      for (const z of [-0.268, 0.629, 1.729]) m.box(0.086, 0.105, 0.154, s * 0.627, 1.735, z, black);
    }
  } else if (p === sedan) {
    m.extrude(
      [
        [0.453, 1.421],
        [0.643, 1.408],
        [0.608, 1.5],
      ],
      -0.023,
      0.023,
      rubber
    );
  }
}

export function addTruckDetail(m) {
  for (const s of sides) {
    m.box(0.405, 0.101, 1.096, s * 1.016, 0.427, -1.921, black);
    m.box(0.159, 0.044, 1.042, s * 1.145, 0.467, -1.934, chrome);
    m.box(0.187, 0.438, 0.869, s * 0.873, 0.671, -0.774, steel);
    for (const z of [-1.049, -0.478]) m.box(0.197, 0.455, 0.061, s * 0.877, 0.668, z, chrome);
    m.box(0.462, 0.696, 0.043, s * 0.923, 0.621, 3.269, rubber);
    m.box(0.344, 0.062, 0.053, s * 0.923, 0.388, 3.294, reflector);
    m.beam([s * 1.019, 1.683, -3.051], [s * 1.158, 2.022, -3.116], 0.022, 0.022, black);
    m.beam([s * 0.771, 1.715, -3.213], [s * 0.179, 1.754, -3.318], 0.015, 0.013, rubber);
    for (const z of [-1.32, -0.473, 0.36, 1.226, 2.073, 2.93, 3.831]) {
      m.box(0.012, 2.044, 0.019, s * 1.221, 2.234, z, satin);
      for (const y of [1.274, 1.683, 2.096, 2.612, 3.185]) m.box(0.013, 0.024, 0.024, s * 1.229, y, z, steel);
      m.box(0.016, 0.054, 0.193, s * 1.232, 1.205, z - 0.027, reflector);
    }
    for (const z of [0.241, 2.617]) m.box(0.017, 0.075, 0.099, s * 1.239, 1.312, z, amber);
    m.box(0.04, 2.033, 0.04, s * 1.08, 2.235, 3.994, chrome);
    for (const y of [1.299, 1.811, 2.387, 3.129]) m.box(0.228, 0.049, 0.014, s * 0.959, y, 4.011, satin);
    optic(m, s, 0.687, 1.072, -4.004, 0.069, 1.194);
  }
  for (let i = -2; i <= 2; i++) m.box(0.093, 0.062, 0.11, i * 0.372, 2.591, -2.799, amber);
  m.box(2.042, 0.132, 0.129, 0, 0.61, -3.974, steel);
  m.box(1.86, 0.058, 0.147, 0, 0.713, -3.965, chrome);
  plate(m, 4.024, 0.905);
}

/** The generic plate, for bodies built elsewhere: centred on x = 0 at (y, z), facing away from the car's centre. */
export { plate as licensePlate };
