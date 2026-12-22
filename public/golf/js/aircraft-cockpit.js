// What the pilot sees from the seat: panel, dials, displays, yokes, posts and seats of each type, in the aircraft's own
// frame and worn with the aircraft's own skin material (aircraft-skin.js). Built once, when a flight starts, by the same
// worker as the aircraft; flight-panel.js prints the dial faces and moves the hands. Plain numbers only, like
// aircraft-geo.js.
import { AirMesh, CLEAR, FINISH as F, PART } from './aircraft-geo.js';

const TAU = Math.PI * 2;
const black = [0.018, 0.019, 0.021], board = [0.05, 0.053, 0.057], grey = [0.13, 0.135, 0.14], pale = [0.3, 0.305, 0.3], steel = [0.56, 0.55, 0.53];
const chrome = [0.86, 0.87, 0.88], knob = [0.03, 0.03, 0.032], cloth = [0.1, 0.085, 0.075], redKnob = [0.42, 0.02, 0.015], cream = [0.5, 0.47, 0.41], green = [0.17, 0.2, 0.17];

/**
 * The pilot's eye in the model frame, how far the view tips down to take in the panel, and its field of view. room: the
 * seat has a flight deck of its own round it, so the outside skin is not drawn (nothing of it could be seen).
 */
export const SEATS = Object.freeze({
  sky: { eye: [-0.27, 1.935, -0.7], tilt: -0.155, fov: 60 },
  twin: { eye: [-0.45, 4.72, -16.3], tilt: -0.155, fov: 60, room: true },
  jumbo: { eye: [-0.47, 9.0, -30.0], tilt: -0.155, fov: 60, room: true },
  cargo: { eye: [-0.47, 4.45, -12.3], tilt: -0.155, fov: 60, room: true },
  wing: { eye: [-0.45, 3.7, -6.5], tilt: -0.155, fov: 60, room: true },
  falcon: { eye: [0, 3.09, -3.25], tilt: -0.15, fov: 60 },
  dart: { eye: [0, 2.985, -10.75], tilt: -0.15, fov: 60 },
});

/** The dial sheet: 1024 x 1024, cells of 256 numbered row by row, then strips. flight-panel.js prints it. */
export const SHEET = Object.freeze({ ASI: 0, ALT: 1, TURN: 2, CARD: 3, VSI: 4, TACH: 5, FUEL: 6, OIL: 7, RING: 9 });
/** Instrument hands, counted from PART.NEEDLE. */
export const HAND = Object.freeze({ ASI: 0, ALT: 1, ALT_K: 2, VSI: 3, CARD: 4, TURN: 5, BALL: 6, TACH: 7, COMPASS: 8 });
/** The glass displays: 1024 x 256, four cells. */
export const GLASS = Object.freeze({ FLIGHT: 0, MAP: 1, ENGINE: 2, HUD: 3 });
/** A flat white spot on the dial sheet, for the hands. */
const WHITE = [1000 / 1024, 1 - 940 / 1024], ORANGE = [950 / 1024, 1 - 940 / 1024];

/** A bent pipe through points. */
function pipe(m, points, r, colour, seg = 7) {
  for (let i = 1; i < points.length; i++) m.rod(points[i - 1], points[i], r, r, colour, seg);
}
/** A round dial facing aft: its printed face (or the gyro horizon) and a black bezel. */
function dial(m, x, y, z, r, cell) {
  const n = 28, at = (k, j) => [x + Math.cos((TAU * j) / n) * r * k, y + Math.sin((TAU * j) / n) * r * k];
  const face = Array.from({ length: n }, (_, j) => [...at(1, j), z]), gyro = cell === 'gyro';
  const uv = face.map(([px, py]) => (gyro ? [(px - x) / r, (py - y) / r] : [((cell % 4) + 0.5 + ((px - x) / r) * 0.485) / 4, 1 - ((cell >> 2) + 0.5 - ((py - y) / r) * 0.485) / 4]));
  m.with({ finish: gyro ? F.HORIZON : F.ART, ao: 0.8 }, () => m.flat(face, black, [0, 0, 1], uv));
  m.with({ finish: F.MATTE, ao: 0.9 }, () => {
    m.grid(3, n + 1, (i, j) => [...at([0.98, 1.06, 1.13][i], j), z + [0.002, 0.007, 0][i]], knob, { out: [0, 0, 1] });
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) m.box(0.006, 0.006, 0.003, x + sx * r * 0.93, y + sy * r * 0.93, z + 0.001, pale);
  });
}
/** A hand on a dial, pointing up; it turns clockwise as the pilot sees it. */
function hand(m, which, x, y, z, length, tail, width, { orange = false } = {}) {
  const part = PART.NEEDLE + which;
  m.hinge(part, [x, y, z], [x, y, z - 1]);
  const spot = orange ? ORANGE : WHITE;
  m.with({ part, finish: F.ART, ao: 1 }, () => {
    const p = [[x - width / 2, y - tail, z], [x + width / 2, y - tail, z], [x + width / 2, y + length * 0.82, z], [x, y + length, z], [x - width / 2, y + length * 0.82, z]];
    m.flat(p, black, [0, 0, 1], p.map(() => spot));
  });
  m.with({ finish: F.MATTE }, () => m.rod([x, y, z - 0.002], [x, y, z + 0.002], 0.006, 0.005, knob, 10, { caps: true }));
}
/** One of the four display cells in a dark frame, on a board that leans back by `lean`. */
function screen(m, x, y, z, w, h, cell, lean = 0) {
  const c = Math.cos(lean), s = Math.sin(lean), at = (u, v, d) => [x + u, y + v * c + d * s, z - v * s + d * c];
  m.with({ finish: F.MATTE, ao: 0.8 }, () => m.box(w + 0.03, h + 0.03, 0.016, ...at(0, 0, 0.004), knob, -lean));
  const q = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map(([u, v]) => at(u, v, 0.0135));
  const u0 = cell / 4 + 0.002, u1 = (cell + 1) / 4 - 0.002;
  m.with({ finish: F.DIGITS, ao: 1 }, () => m.flat(q, black, [0, s, c], [[u0, 0.006], [u1, 0.006], [u1, 0.994], [u0, 0.994]]));
  m.with({ finish: F.MATTE, ao: 0.8 }, () => { for (let i = 0; i < 6; i++) m.box(0.011, 0.007, 0.006, ...at((i - 2.5) * w * 0.17, -h / 2 - 0.008, 0.013), grey, -lean); });
}
/** A control wheel on its column: horns up, turning with the stick. */
function yoke(m, part, x, y, z, wide, shaft) {
  m.hinge(part, [x, y, z], [x, y, z - 1]);
  m.with({ part, finish: F.MATTE, ao: 0.85 }, () => {
    m.pad(x, y, z, 0.05 * wide, 0.034 * wide, 0.02, knob);
    m.box(0.045 * wide, 0.02 * wide, 0.004, x, y + 0.004, z + 0.02, grey);
    for (const s of [-1, 1]) pipe(m, [[x + s * 0.04 * wide, y - 0.004, z], [x + s * 0.115 * wide, y - 0.012, z + 0.004], [x + s * 0.142 * wide, y + 0.022 * wide, z + 0.008], [x + s * 0.138 * wide, y + 0.1 * wide, z + 0.012], [x + s * 0.122 * wide, y + 0.118 * wide, z + 0.012]], 0.0135 * wide, knob, 10);
    m.with({ finish: F.PAINT }, () => m.box(0.012, 0.01, 0.014, x - 0.131 * wide, y + 0.115 * wide, z + 0.02, redKnob));
    m.with({ finish: F.METAL, wear: 0.1 }, () => pipe(m, shaft, 0.011 * wide, chrome, 10));
  });
}
/** A stick with its grip, leaning about its foot. */
function stick(m, part, foot, top) {
  m.hinge(part, foot, [foot[0], foot[1], foot[2] - 1]);
  m.with({ part, finish: F.MATTE, ao: 0.8 }, () => {
    m.rod(foot, top, 0.014, 0.014, grey, 10);
    m.pad(top[0], top[1] + 0.045, top[2] + 0.006, 0.019, 0.062, 0.024, knob, { rx: 0.18 });
    m.blob(top[0], top[1] + 0.112, top[2] + 0.004, 0.022, 0.017, 0.024, knob, 12);
    m.with({ finish: F.PAINT }, () => m.blob(top[0] - 0.01, top[1] + 0.125, top[2] + 0.012, 0.006, 0.006, 0.006, redKnob, 8));
  });
}
function throttles(m, x, y, z, n, length = 0.13, gap = 0.035) {
  m.hinge(PART.LEVER, [x, y, z], [x + 1, y, z]);
  m.with({ part: PART.LEVER, ao: 0.9 }, () => {
    for (let i = 0; i < n; i++) {
      const u = x + (i - (n - 1) / 2) * gap;
      m.with({ finish: F.METAL, wear: 0.2 }, () => m.rod([u, y, z], [u, y + length, z], 0.005, 0.005, steel, 6));
      m.with({ finish: F.PAINT }, () => m.pad(u, y + length, z, 0.014, 0.012, 0.017, pale));
    }
  });
}
/** Rows of small switches and lit push buttons. */
function switches(m, x, y, z, nx, ny, dx, dy, up) {
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    const u = x + (i - (nx - 1) / 2) * dx, v = (j - (ny - 1) / 2) * dy, odd = (i * 7 + j * 3) % 5;
    const at = up ? [u, y, z + v] : [u, y + v, z];
    if (odd < 2) m.rod(at, up ? [u, y + up * 0.016, z + v + 0.006] : [u, y + v + 0.004, z + 0.016], 0.0028, 0.0042, chrome, 5, { caps: true });
    else if (odd < 4) m.box(up ? dx * 0.62 : dx * 0.62, up ? 0.008 : dy * 0.5, up ? dy * 0.5 : 0.008, ...at, odd === 2 ? pale : grey);
    else m.rod(at, up ? [u, y + up * 0.014, z + v] : [u, y + v, z + 0.014], 0.008, 0.007, knob, 9, { caps: true });
  }
}

/** N5807R: six dials in front of the pilot, radios in the middle, two yokes, visors and the compass over the panel. */
function* family(m) {
  const z = -1.4, face = z + 0.004;
  m.with({ finish: F.MATTE, ao: 0.62 }, () => {
    m.flat([[-0.555, 1.3, z], [0.555, 1.3, z], [0.56, 1.6, z], [0.53, 1.775, z], [-0.53, 1.775, z], [-0.56, 1.6, z]], board, [0, 0, 1]);
    m.flat([[-0.555, 1.3, z], [0.555, 1.3, z], [0.55, 1.27, -1.72], [-0.55, 1.27, -1.72]], black, [0, -1, 0]);
    // a floating face in front of the radios, the glove box on the right
    m.box(0.215, 0.3, 0.012, 0.075, 1.61, z + 0.004, [0.035, 0.036, 0.038]);
    m.box(0.25, 0.13, 0.008, 0.385, 1.43, z + 0.002, [0.06, 0.063, 0.067]);
    m.rod([0.385, 1.475, z], [0.385, 1.475, z + 0.014], 0.009, 0.009, steel, 10, { caps: true });
  });
  m.with({ finish: F.MATTE, ao: 0.9 }, () => {
    // the glare shield: a soft roll along the panel's top, reaching to the glass
    const n = 24, w = 0.555;
    m.grid(8, n + 1, (i, j) => {
      const u = (j / n) * 2 - 1, a = i / 7, edge = 1 - 0.09 * u * u;
      return i < 4 ? [u * w, 1.772 + Math.sin((i / 3) * Math.PI * 0.5) * 0.026 * edge, z + 0.05 - (1 - Math.cos((i / 3) * Math.PI * 0.5)) * 0.03]
        : [u * w * (1 - 0.03 * (a - 0.43)), 1.798 * edge + (1 - edge) * 1.772 - 0.03 * (a - 0.43), z + 0.02 - ((i - 3) / 4) * 0.32];
    }, black, { out: [0, 1, 0.3] });
    m.grid(2, 2, (i, j) => [(j ? 1 : -1) * w, i ? 1.772 : 1.765, z + (i ? 0.05 : 0)], black, { out: [0, -1, 0] });
  });
  yield;
  const X = [-0.395, -0.27, -0.145], Y = [1.688, 1.562], r = 0.055;
  dial(m, X[0], Y[0], face, r, SHEET.ASI); dial(m, X[1], Y[0], face, r, 'gyro'); dial(m, X[2], Y[0], face, r, SHEET.ALT);
  dial(m, X[0], Y[1], face, r, SHEET.TURN); dial(m, X[2], Y[1], face, r, SHEET.VSI);
  dial(m, X[1], Y[1], face - 0.001, r, SHEET.RING); // the ring behind the heading card
  m.with({ part: PART.NEEDLE + HAND.CARD, finish: F.ART, ao: 0.8 }, () => {
    const n = 28, at = [X[1], Y[1], face + 0.001], p = Array.from({ length: n }, (_, j) => [at[0] + Math.cos((TAU * j) / n) * r * 0.9, at[1] + Math.sin((TAU * j) / n) * r * 0.9, at[2]]);
    m.hinge(PART.NEEDLE + HAND.CARD, at, [at[0], at[1], at[2] - 1]);
    m.flat(p, black, [0, 0, 1], p.map(([x, y]) => [((SHEET.CARD % 4) + 0.5 + ((x - at[0]) / (r * 0.9)) * 0.485) / 4, 1 - ((SHEET.CARD >> 2) + 0.5 - ((y - at[1]) / (r * 0.9)) * 0.485) / 4]));
  });
  m.with({ finish: F.ART }, () => { const [x, y] = [X[1], Y[1]], v = face + 0.003, o = () => ORANGE; for (const p of [[[x - 0.0025, y - 0.03, v], [x + 0.0025, y - 0.03, v], [x + 0.0025, y + 0.03, v], [x - 0.0025, y + 0.03, v]], [[x - 0.02, y - 0.002, v], [x + 0.02, y - 0.002, v], [x + 0.02, y + 0.005, v], [x - 0.02, y + 0.005, v]]]) m.flat(p, black, [0, 0, 1], p.map(o)); });
  hand(m, HAND.ASI, X[0], Y[0], face + 0.004, 0.042, 0.012, 0.0045);
  hand(m, HAND.ALT_K, X[2], Y[0], face + 0.003, 0.026, 0.008, 0.0075);
  hand(m, HAND.ALT, X[2], Y[0], face + 0.005, 0.044, 0.012, 0.004);
  hand(m, HAND.VSI, X[2], Y[1], face + 0.004, 0.043, 0.012, 0.004);
  // the little aeroplane of the turn coordinator, and its ball
  m.hinge(PART.NEEDLE + HAND.TURN, [X[0], Y[1] + 0.004, face], [X[0], Y[1] + 0.004, face - 1]);
  m.with({ part: PART.NEEDLE + HAND.TURN, finish: F.ART }, () => {
    const [x, y, v] = [X[0], Y[1] + 0.004, face + 0.003], w = () => WHITE;
    for (const p of [[[x - 0.038, y - 0.0016, v], [x + 0.038, y - 0.0016, v], [x + 0.038, y + 0.0016, v], [x - 0.038, y + 0.0016, v]], [[x - 0.0015, y, v], [x + 0.0015, y, v], [x + 0.0015, y + 0.012, v], [x - 0.0015, y + 0.012, v]], Array.from({ length: 10 }, (_, i) => [x + Math.cos(i * TAU / 10) * 0.0055, y + Math.sin(i * TAU / 10) * 0.0055, v])]) m.flat(p, black, [0, 0, 1], p.map(w));
  });
  m.hinge(PART.NEEDLE + HAND.BALL, [X[0], Y[1], face], [X[0], Y[1], face - 1]);
  m.with({ part: PART.NEEDLE + HAND.BALL, finish: F.PAINT, ao: 0.7 }, () => m.blob(X[0], Y[1] - 0.029, face + 0.002, 0.0052, 0.0052, 0.002, black, 12));
  dial(m, -0.005, 1.4, face, 0.043, SHEET.TACH);
  hand(m, HAND.TACH, -0.005, 1.4, face + 0.004, 0.033, 0.01, 0.0038);
  dial(m, 0.27, 1.69, face, 0.04, SHEET.FUEL); dial(m, 0.365, 1.69, face, 0.04, SHEET.OIL);
  dial(m, 0.27, 1.592, face, 0.04, SHEET.OIL); dial(m, 0.365, 1.592, face, 0.04, SHEET.FUEL);
  yield;
  // the radio stack: five boxes with lit figures, printed on the sheet's lower half
  for (let i = 0; i < 5; i++) {
    const y = 1.735 - i * 0.053, p = [[-0.02, y - 0.022, z + 0.012], [0.17, y - 0.022, z + 0.012], [0.17, y + 0.022, z + 0.012], [-0.02, y + 0.022, z + 0.012]], v0 = 1 - (768 + i * 40 + 39) / 1024, v1 = 1 - (768 + i * 40 + 1) / 1024;
    m.with({ finish: F.ART, ao: 0.85 }, () => m.flat(p, black, [0, 0, 1], [[0, v0], [0.5, v0], [0.5, v1], [0, v1]]));
    m.with({ finish: F.MATTE, ao: 0.9 }, () => { for (const x of [-0.008, 0.158]) m.rod([x, y, z + 0.012], [x, y, z + 0.026], 0.009, 0.007, knob, 10, { caps: true }); });
  }
  m.with({ finish: F.MATTE, ao: 0.75 }, () => {
    switches(m, -0.36, 1.36, z, 8, 1, 0.022, 0.03);
    m.rod([-0.49, 1.36, z], [-0.49, 1.36, z + 0.016], 0.012, 0.011, steel, 12, { caps: true }); // ignition
    m.box(0.004, 0.026, 0.018, -0.49, 1.356, z + 0.022, chrome);
    m.box(0.03, 0.05, 0.02, 0.2, 1.365, z + 0.008, grey); m.box(0.034, 0.013, 0.03, 0.2, 1.38, z + 0.024, pale); // flap switch
  });
  // throttle (the one that moves), mixture and carburettor heat
  m.hinge(PART.LEVER, [0.085, 1.385, z], [0.085, 1.385, z - 1]);
  m.with({ part: PART.LEVER }, () => { m.with({ finish: F.METAL, wear: 0.1 }, () => m.rod([0.085, 1.385, z - 0.06], [0.085, 1.385, z + 0.06], 0.005, 0.005, chrome, 8)); m.with({ finish: F.MATTE }, () => m.rod([0.085, 1.385, z + 0.06], [0.085, 1.385, z + 0.08], 0.021, 0.019, knob, 16, { caps: true })); });
  m.with({ finish: F.PAINT }, () => { m.rod([0.145, 1.385, z], [0.145, 1.385, z + 0.03], 0.005, 0.005, chrome, 7); m.rod([0.145, 1.385, z + 0.03], [0.145, 1.385, z + 0.045], 0.016, 0.014, redKnob, 14, { caps: true }); });
  m.with({ finish: F.MATTE }, () => m.box(0.026, 0.02, 0.03, 0.042, 1.385, z + 0.016, knob));
  yield;
  for (const [part, x] of [[PART.YOKE_L, -0.27], [PART.YOKE_R, 0.27]]) yoke(m, part, x, 1.485, -1.235, 1, [[x, 1.485, -1.235], [x, 1.483, -1.52]]);
  m.with({ finish: F.MATTE, ao: 0.7 }, () => {
    // pedestal, trim wheel, visors
    m.box(0.13, 0.32, 0.12, 0.01, 1.17, -1.34, [0.06, 0.063, 0.067]);
    m.lathe([-0.02, 1.2, -1.29], 'x', [[-0.014, 0.05], [-0.012, 0.062], [0.012, 0.062], [0.014, 0.05]], 18, knob);
    for (const x of [-0.29, 0.29]) m.pad(x, 2.135, -1.16, 0.17, 0.007, 0.065, cream, { rx: -0.2 });
  });
  // the compass over the panel: a drum of figures in a black case
  const [cx, cy, cz] = [0.0, 1.985, -1.47];
  m.with({ finish: F.MATTE, ao: 0.8 }, () => {
    m.rod([cx, cy + 0.02, cz], [cx, cy + 0.13, cz + 0.04], 0.006, 0.006, knob, 8);
    m.box(0.082, 0.014, 0.06, cx, cy + 0.03, cz, knob); m.box(0.082, 0.014, 0.06, cx, cy - 0.026, cz, knob);
    for (const s of [-1, 1]) m.box(0.009, 0.05, 0.06, cx + s * 0.037, cy, cz, knob);
    m.box(0.066, 0.046, 0.008, cx, cy + 0.001, cz - 0.034, knob);
  });
  m.hinge(PART.NEEDLE + HAND.COMPASS, [cx, cy, cz], [cx, cy + 1, cz]);
  m.with({ part: PART.NEEDLE + HAND.COMPASS, finish: F.ART }, () => m.grid(2, 25, (i, j) => { const a = (TAU * j) / 24; return [cx + Math.sin(a) * 0.03, cy + (i ? 0.018 : -0.018), cz + Math.cos(a) * 0.03, j / 24, 1 - (i ? 976 : 1020) / 1024 * 1]; }, black, { out: 'away' }));
  m.with({ finish: F.ART }, () => { const p = [[cx - 0.0008, cy - 0.019, cz + 0.031], [cx + 0.0008, cy - 0.019, cz + 0.031], [cx + 0.0008, cy + 0.019, cz + 0.031], [cx - 0.0008, cy + 0.019, cz + 0.031]]; m.flat(p, black, [0, 0, 1], p.map(() => ORANGE)); });
}

/** A two-pilot flight deck round the eye: windows between posts, displays, pedestal, overhead panel, yokes. */
function* deck(m, g, [, Y, Z], { engines = 2, trim = pale, sticks = false, low = 0, wide = 1, glare = black } = {}) {
  const P = (x, y, z) => [x * wide, Y + y, Z + z];
  const B = [[0, -0.2 - low, -1.02], [0.8, -0.2 - low, -0.68], [1.05, -0.18 - low, -0.08], [1.1, -0.13, 0.52]], T = [[0, 0.37, -0.64], [0.7, 0.38, -0.4], [0.89, 0.36, 0.0], [0.93, 0.32, 0.46]];
  const C = T.map(([x, , z]) => [x * 0.74, 0.56, z * 0.72 + 0.06]), W = B.map(([x, , z]) => [x * 1.02, -1.15, z]);
  const inward = (x, s) => [-s * Math.max(0.2, x), 0, x < 0.4 ? 1 : 0.35];
  for (const s of [-1, 1]) {
    const q = ([x, y, z]) => P(s * x, y, z);
    m.with({ finish: F.MATTE, ao: 0.7 }, () => {
      for (let i = s < 0 ? 0 : 1; i < 4; i++) m.rod(q(B[i]), q(T[i]), i ? 0.036 : 0.026, i ? 0.034 : 0.024, trim, 10);
      for (let i = 0; i < 3; i++) {
        m.rod(q(B[i]), q(B[i + 1]), 0.022, 0.022, trim, 8); m.rod(q(T[i]), q(T[i + 1]), 0.024, 0.024, trim, 8);
        m.flat([q(T[i]), q(T[i + 1]), q(C[i + 1]), q(C[i])], trim, inward(T[i + 1][0], s));
        if (i) m.flat([q(B[i]), q(B[i + 1]), q(W[i + 1]), q(W[i])], trim, inward(1, s));
      }
      const back = [[1.1, -0.13, 1.5], [0.93, 0.32, 1.5], [0.69, 0.56, 1.5], [1.12, -1.15, 1.5]];
      m.flat([q(B[3]), q(T[3]), q(back[1]), q(back[0])], trim, [-s, 0, 0]); m.flat([q(T[3]), q(C[3]), q(back[2]), q(back[1])], trim, [-s, -0.6, 0]);
      m.flat([q(W[3]), q(B[3]), q(back[0]), q(back[3])], trim, [-s, 0, 0]);
      m.flat([q([0, 0.56, C[0][2]]), q(C[1]), q(C[2]), q(C[3]), q(back[2]), q([0, 0.56, 1.5])], trim, [0, -1, 0]);
      m.flat([q([0, -1.15, 1.5]), q(back[3]), q(back[0]), q(back[1]), q(back[2]), q([0, 0.56, 1.5])], grey, [0, 0, -1]);
      m.flat([q([0, -1.15, -0.8]), q([1.05, -1.15, -0.8]), q([1.12, -1.15, 1.5]), q([0, -1.15, 1.5])], cloth, [0, 1, 0]);
      // side console with its ledge, and a grab handle on the post
      m.box(0.2 * wide, 0.05, 0.95, ...P(s * 0.98, -0.34 - low, 0.0), grey); m.box(0.16 * wide, 0.5, 0.85, ...P(s * 1.0, -0.62, 0.05), board);
      pipe(m, [q([0.755, 0.02, -0.585]), q([0.72, 0.03, -0.56]), q([0.695, 0.17, -0.49]), q([0.71, 0.18, -0.51])], 0.009, black, 7);
    });
    g.with({ finish: CLEAR.PANE, panel: 1, wear: 0.07 }, () => { for (let i = 0; i < 3; i++) g.flat([q(B[i]), q(B[i + 1]), q(T[i + 1]), q(T[i])], [0.05, 0.075, 0.08], inward(B[i][0], s), [[i, 0], [i + 0.7, 0], [i + 0.7, 0.6], [i, 0.6]]); });
  }
  yield;
  const lean = 0.16, face = (y) => -0.735 + (y + 0.26) * -Math.tan(lean); // the main panel leans back under the glare shield
  m.with({ finish: F.MATTE, ao: 0.55 }, () => m.flat([P(-0.86, -0.24, face(-0.24)), P(0.86, -0.24, face(-0.24)), P(0.88, -0.78, face(-0.78)), P(-0.88, -0.78, face(-0.78))], board, [0, lean, 1]));
  m.with({ finish: F.MATTE, ao: 0.92 }, () => {
    const n = 26;
    m.grid(7, n + 1, (i, j) => {
      const u = (j / n) * 2 - 1, dip = 0.008 * Math.cos(u * Math.PI * 1.5), front = -0.635 + 0.02 * u * u, glassZ = -1.0 + 0.34 * Math.abs(u);
      const [y, z, w] = [[-0.268, front, 0.8], [-0.245, front + 0.012, 0.8], [-0.222, front + 0.004, 0.8], [-0.212 + dip, front - 0.03, 0.79], [-0.205 + dip, Math.min(-0.69, glassZ + 0.16), 0.78], [-0.204 - low * 0.4, Math.min(-0.69, glassZ + 0.08), 0.785], [-0.208 - low, glassZ, 0.79]][i];
      return P(u * w, y, z);
    }, glare, { out: [0, 1, 0.4] });
    m.grid(2, 2, (i, j) => P((j ? 1 : -1) * 0.78, i ? -0.268 : -0.26, i ? -0.635 : -0.735), black, { out: [0, -1, 0] });
  });
  m.with({ finish: F.MATTE, ao: 0.85 }, () => { m.box(0.74 * wide, 0.05, 0.02, ...P(0, -0.243, -0.625), grey); switches(m, 0, Y - 0.243, Z - 0.613, 13, 1, 0.052 * wide, 0.03); });
  for (const s of [-1, 1]) { screen(m, s * 0.565 * wide, Y - 0.436, Z + face(-0.436), 0.2, 0.2, GLASS.FLIGHT, lean); screen(m, s * 0.335 * wide, Y - 0.436, Z + face(-0.436), 0.2, 0.2, GLASS.MAP, lean); }
  screen(m, 0, Y - 0.436, Z + face(-0.436), 0.2, 0.2, GLASS.ENGINE, lean);
  dial(m, 0.17 * wide, Y - 0.365, Z + face(-0.365) + 0.006, 0.034, 'gyro');
  m.with({ finish: F.MATTE, ao: 0.7 }, () => { switches(m, 0.17 * wide, Y - 0.44, Z + face(-0.44), 3, 2, 0.024, 0.026); switches(m, -0.17 * wide, Y - 0.39, Z + face(-0.39), 2, 5, 0.026, 0.03); });
  yield;
  m.with({ finish: F.MATTE, ao: 0.7 }, () => {
    m.box(0.36 * wide, 0.5, 0.9, ...P(0, -0.86, -0.14), grey);
    m.flat([P(-0.17, -0.605, -0.6), P(0.17, -0.605, -0.6), P(0.17, -0.605, 0.3), P(-0.17, -0.605, 0.3)], board, [0, 1, 0]);
    switches(m, 0, Y - 0.605, Z + 0.1, 6, 6, 0.045, 0.045, 1);
    m.box(0.5 * wide, 0.05, 0.62, ...P(0, 0.535, 0.12), board);
    switches(m, 0, Y + 0.508, Z + 0.12, 9, 10, 0.05 * wide, 0.055, -1);
    m.pad(0.45 * wide, Y - 0.66, Z + 0.12, 0.24, 0.07, 0.25, cloth); m.pad(0.45 * wide, Y - 0.24, Z + 0.4, 0.23, 0.42, 0.06, cloth, { rx: 0.12 }); m.pad(0.45 * wide, Y + 0.22, Z + 0.47, 0.13, 0.09, 0.045, cloth);
    for (const x of [-0.46, 0.46]) m.pad(x * wide, Y + 0.45, Z - 0.33, 0.17, 0.007, 0.055, black, { rx: -0.35 });
  });
  throttles(m, 0, Y - 0.62, Z - 0.36, engines, 0.15, engines > 2 ? 0.045 : 0.06);
  for (const [part, s] of [[PART.YOKE_L, -1], [PART.YOKE_R, 1]]) {
    const x = s * 0.45 * wide;
    if (sticks) stick(m, part, [x, Y - 0.95, Z - 0.42], [x, Y - 0.56, Z - 0.45]);
    else yoke(m, part, x, Y - 0.5, Z - 0.47, 1.12, [[x, Y - 0.5, Z - 0.47], [x, Y - 0.53, Z - 0.52], [x, Y - 1.12, Z - 0.6]]);
  }
}

/** A single seat under a bubble: head-up display, three screens, stick and throttle. */
function* single(m, g, [, Y, Z], { ahead = 0.78, half = 0.4, bows = [], rail = 0.36 } = {}) {
  const z = Z - ahead, lean = 0.12, P = (x, y, d = 0) => [x, Y + y, z + d];
  m.with({ finish: F.MATTE, ao: 0.6 }, () => {
    m.flat([P(-half, -0.3), P(half, -0.3), P(half * 0.95, -0.78, 0.06), P(-half * 0.95, -0.78, 0.06)], board, [0, 0.1, 1]);
    for (const s of [-1, 1]) m.flat([P(s * half, -0.3), P(s * half, -0.3, -0.3), P(s * half, -0.8, -0.3), P(s * half * 0.95, -0.78, 0.06)], board, [s, 0, 0]);
  });
  m.with({ finish: F.MATTE, ao: 0.92 }, () => m.grid(6, 21, (i, j) => {
    const u = (j / 20) * 2 - 1, arch = 1 - u * u * (0.55 + 0.35 * u * u), [y, d] = [[-0.315, 0.085], [-0.295, 0.1], [-0.27, 0.09], [-0.255, 0.03], [-0.25, -0.15], [-0.27, -0.42]][i];
    return P(u * half * 1.02 * (1 - i * 0.02), y + 0.055 * arch - 0.05, d);
  }, black, { out: [0, 1, 0.4] }));
  yield;
  const cx = half * 0.6, s = Math.min(0.175, half * 0.44);
  screen(m, -cx, Y - 0.435, z + 0.02, s, s, GLASS.FLIGHT, lean); screen(m, cx, Y - 0.435, z + 0.02, s, s, GLASS.ENGINE, lean); screen(m, 0, Y - 0.52, z + 0.035, s, s, GLASS.MAP, lean);
  m.with({ finish: F.MATTE, ao: 0.75 }, () => {
    m.box(s * 0.95, 0.11, 0.03, 0, Y - 0.36, z + 0.025, grey); switches(m, 0, Y - 0.36, z + 0.042, 5, 3, s * 0.17, 0.03);
    switches(m, -cx, Y - 0.6, z + 0.045, 5, 2, 0.03, 0.03); switches(m, cx, Y - 0.6, z + 0.045, 5, 2, 0.03, 0.03);
    // the consoles beside the seat
    for (const q of [-1, 1]) { m.box(0.13, 0.03, 0.9, q * (half - 0.02), Y - 0.57, Z - 0.22, board); switches(m, q * (half - 0.02), Y - 0.552, Z - 0.22, 3, 9, 0.034, 0.075, 1); }
    // canopy frames and rails, from inside
    for (const [bz, w, y, h] of bows) pipe(m, Array.from({ length: 19 }, (_, i) => { const a = (Math.PI * i) / 18; return [Math.cos(a) * w * 0.985, y + Math.sin(a) * h * 0.985, bz]; }), 0.024, black, 7);
    for (const q of [-1, 1]) {
      const edge = [[q * half * 0.8, z - 0.35], [q * half * 1.03, z + 0.1], [q * half * 1.09, Z + 0.3], [q * half, Z + 1]]; // tub walls under the rails
      for (let i = 1; i < 4; i++) m.flat([[edge[i - 1][0], Y - rail, edge[i - 1][1]], [edge[i][0], Y - rail, edge[i][1]], [edge[i][0], Y - 1.1, edge[i][1]], [edge[i - 1][0], Y - 1.1, edge[i - 1][1]]], board, [-q, 0, 0]);
    }
    m.flat([[-half, Y - rail + 0.05, Z + 0.62], [half, Y - rail + 0.05, Z + 0.62], [half, Y - 1.1, Z + 0.62], [-half, Y - 1.1, Z + 0.62]], board, [0, 0, -1]);
    m.flat([[-half, Y - 0.95, z], [half, Y - 0.95, z], [half, Y - 0.95, Z + 0.62], [-half, Y - 0.95, Z + 0.62]], black, [0, 1, 0]);
    for (const q of [-1, 1]) pipe(m, [[q * half * 0.8, Y - rail, z - 0.35], [q * half * 1.02, Y - rail, z + 0.1], [q * half * 1.08, Y - rail, Z + 0.3], [q * half * 1.0, Y - rail, Z + 1.0]], 0.028, board, 8);
  });
  yield;
  // head-up display: a projector on the coaming and its slanted glass between two thin posts
  m.with({ finish: F.MATTE, ao: 0.85 }, () => {
    m.box(0.13, 0.05, 0.14, 0, Y - 0.235, z - 0.02, black);
    m.with({ finish: F.GLASS, panel: 0 }, () => m.flat([[-0.045, Y - 0.208, z + 0.03], [0.045, Y - 0.208, z + 0.03], [0.045, Y - 0.208, z - 0.07], [-0.045, Y - 0.208, z - 0.07]], [0.02, 0.03, 0.02], [0, 1, 0]));
    for (const q of [-1, 1]) m.rod([q * 0.1, Y - 0.24, z - 0.02], [q * 0.1, Y - 0.07, z - 0.052], 0.005, 0.0025, grey, 7);
  });
  g.with({ finish: CLEAR.PANE, panel: 2, wear: 0.05 }, () => g.flat([[-0.098, Y - 0.17, z - 0.03], [0.098, Y - 0.17, z - 0.03], [0.098, Y + 0.12, z - 0.09], [-0.098, Y + 0.12, z - 0.09]], [0.1, 0.16, 0.11], [0, 0, 1]));
  g.with({ finish: CLEAR.HUD }, () => g.flat([[-0.095, Y - 0.085, z - 0.046], [0.095, Y - 0.085, z - 0.046], [0.095, Y + 0.105, z - 0.086], [-0.095, Y + 0.105, z - 0.086]], [0.2, 1, 0.35], [0, 0, 1], [[0, 0], [1, 0], [1, 1], [0, 1]]));
  stick(m, PART.YOKE_L, [0, Y - 0.78, Z - 0.42], [0, Y - 0.49, Z - 0.5]);
  throttles(m, -(half - 0.03), Y - 0.55, Z - 0.42, 2, 0.1, 0.045);
}

const ROOMS = {
  sky: (m) => family(m),
  twin: (m, g) => deck(m, g, SEATS.twin.eye, { engines: 2 }),
  jumbo: (m, g) => deck(m, g, SEATS.jumbo.eye, { engines: 4, trim: [0.36, 0.33, 0.28], glare: [0.05, 0.045, 0.04], wide: 1.04 }),
  cargo: (m, g) => deck(m, g, SEATS.cargo.eye, { engines: 4, trim: green, low: 0.1, wide: 1.04 }),
  wing: (m, g) => deck(m, g, SEATS.wing.eye, { engines: 4, trim: grey, sticks: true }),
  falcon: (m, g) => single(m, g, SEATS.falcon.eye, { ahead: 0.78, half: 0.4, bows: [[-4.72, 0.35, 2.64, 0.36], [-1.95, 0.37, 2.78, 0.4]] }),
  dart: (m, g) => single(m, g, SEATS.dart.eye, { ahead: 0.7, half: 0.34, rail: 0.27, bows: [[-11.52, 0.31, 2.72, 0.33], [-10.05, 0.39, 2.78, 0.48]] }),
};

/** The cockpit of one type, step by step, in the shape aircraft-designs.js build() has. */
export function* buildCockpit(id) {
  const m = new AirMesh(2), g = new AirMesh(2);
  yield* ROOMS[id](m, g);
  yield;
  return { id, level: COCKPIT, body: m.pack(), clear: g.pack(), hinges: m.hinges, ports: null, triangles: m.triangles + g.triangles };
}
/** The cockpit's place among an aircraft's levels of detail. */
export const COCKPIT = 3;
