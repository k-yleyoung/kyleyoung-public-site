import * as THREE from 'three';
import { VEHICLES } from './vehicle.js';
import { M, Mesher } from './vehicles-view.js';
import { buildRainWindshield } from './cockpit-rain.js';

// Model coordinates match the exterior fleet. Each windshield is [lower Z, lower Y,
// header Z, header Y, lower half width, header half width]. All sizes are in metres.
const SEDAN = { ref: [4.5, 1.8, 1.47], eye: [-.40, 1.23, .125], glass: [-.98, .823, -.42, 1.398, .802, .646],
  hood: .689, speed: 120, revs: 7, theme: 'sedan' };
const COCKPITS = {
  car: SEDAN,
  police: { ...SEDAN, ref: [4.5, 1.8, 1.6], speed: 140, theme: 'service' },
  suv: { ref: [4.8, 1.95, 1.86], eye: [-.423, 1.506, .068], glass: [-1.151, 1.044, -.494, 1.710, .873, .768],
    hood: .882, speed: 120, revs: 7, theme: 'touring' },
  pickup: { ref: [5.7, 2, 1.94], eye: [-.425, 1.627, -.477], glass: [-1.40, 1.078, -.756, 1.84, .894, .771],
    hood: .882, speed: 120, revs: 6, theme: 'utility' },
  truck: { ref: [8, 2.45, 3.4], eye: [-.503, 2.350, -2.244], glass: [-3.276, 1.617, -2.815, 2.525, 1.025, .947],
    hood: 1.482, speed: 80, revs: 4, theme: 'utility', noMirror: true, wideWheel: true },
  coupe: { ref: [4.48, 1.88, 1.26], eye: [-.419, 1.059, .234], glass: [-.924, .716, -.229, 1.215, .768, .691],
    hood: .570, speed: 160, revs: 8, theme: 'sport' },
  rally: { ref: [4.08, 1.8, 1.49], eye: [-.401, 1.269, .005], glass: [-.920, .832, -.39, 1.408, .784, .732],
    hood: .632, speed: 140, revs: 8, theme: 'rally' },
  roadster: { ref: [4.02, 1.76, 1.30], eye: [-.392, 1.134, .271], glass: [-.938, .707, -.501, 1.221, .730, .635],
    hood: .550, speed: 140, revs: 8, theme: 'open', open: true },
};
const LONG_TRUCK = { ...COCKPITS.truck, ref: [15.2, 2.5, 4], eye: [-.504, 2.720, -4.960],
  glass: [-5.964, 1.904, -5.708, 2.836, 1.097, .989], hood: 1.652 };

const THEMES = {
  sedan: { vinyl: [.055, .057, .060], lower: [.09, .083, .075], accent: [.29, .22, .133], ink: '#f1ce9a', needle: 0xff8566 },
  service: { vinyl: [.050, .061, .073], lower: [.093, .101, .108], accent: [.17, .206, .231], ink: '#abd8f2', needle: 0xff7568 },
  touring: { vinyl: [.068, .076, .077], lower: [.098, .13, .113], accent: [.33, .296, .241], ink: '#cbe8d7', needle: 0x85f0ad },
  utility: { vinyl: [.064, .074, .091], lower: [.114, .121, .128], accent: [.24, .28, .313], ink: '#f0d499', needle: 0xffa651 },
  sport: { vinyl: [.051, .056, .070], lower: [.071, .074, .097], accent: [.29, .30, .33], ink: '#bee7ff', needle: 0xff704d },
  rally: { vinyl: [.069, .071, .081], lower: [.094, .100, .115], accent: [.23, .219, .20], ink: '#ffffc1', needle: 0xff8e39 },
  open: { vinyl: [.055, .058, .061], lower: [.158, .092, .064], accent: [.346, .258, .161], ink: '#ffe2a9', needle: 0xff794d },
};
const HARD_RUBBER = [.029, .033, .038];
const GLASS_SHADE = [.110, .145, .177];
const MIRROR_SKY = [.19, .26, .35];
const UP = [0, 1, 0], FRONT = [0, 0, 1];
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const safe = (value, fallback = 0) => Number.isFinite(value) ? value : fallback;

function definition(kind, dims) {
  if (!Object.hasOwn(COCKPITS, kind)) return null;
  const size = dims?.[kind] ?? VEHICLES[kind];
  const spec = kind === 'truck' && size.length > 11 ? LONG_TRUCK : COCKPITS[kind];
  return { spec, size, scale: [size.width / spec.ref[1], size.height / spec.ref[2], size.length / spec.ref[0]] };
}

/** Driver eye in the model's x-right, y-up, z-back space, already scaled to the actual vehicle. */
export function vehicleCockpitMount(kind, dims = VEHICLES) {
  const setup = definition(kind, dims);
  return setup ? setup.spec.eye.map((value, axis) => value * setup.scale[axis]) : null;
}

function fascia(m, x0, x1, y0, y1, z, shade) {
  m.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], shade, FRONT);
}

function windshieldAndDoors(m, spec, theme) {
  const [baseZ, baseY, roofZ, roofY, halfW, roofW] = spec.glass;
  const [eyeX, eyeY, eyeZ] = spec.eye;
  const trim = theme.vinyl, insert = theme.lower;
  const pillar = spec.wideWheel ? .035 : .026;
  const headliner = [insert[0] + .062, insert[1] + .062, insert[2] + .062];
  let driverGlass;
  m.beam([-roofW, roofY, roofZ], [roofW, roofY, roofZ], pillar, pillar, trim, 7);
  for (const side of [-1, 1]) {
    const lower = [side * halfW, baseY + .017, baseZ];
    const upper = [side * roofW, roofY, roofZ];
    m.beam(lower, upper, pillar * 1.20, pillar, trim, 7);
    // Doors end below the sitter's eye. The cowl and A-pillars never cover the windshield aperture.
    const outer = side * (halfW + .052), inner = side * (halfW - .036), back = eyeZ + .44;
    const beltY = eyeY - .323;
    m.quad(lower, [outer, beltY, back], [inner, beltY + .029, back],
      [side * (halfW - .076), baseY + .047, baseZ], trim, UP);
    m.quad([inner, beltY, back], [side * (halfW - .076), baseY + .025, baseZ],
      [side * (halfW - .11), baseY - .29, baseZ + .095], [inner * .95, beltY - .40, back], insert, [-side, 0, 0]);
    m.beam([side * (halfW - .079), beltY - .051, eyeZ - .52], [inner, beltY - .052, eyeZ + .16], .010, .010, theme.accent, 6);
    m.box(.049, .044, .247, side * (halfW - .081), beltY - .134, eyeZ - .168, trim);
    m.box(.032, .024, .109, side * (halfW - .111), beltY - .079, eyeZ - .190, theme.accent);
    if (!spec.open) {
      m.beam(upper, [side * roofW, roofY + .018, back], pillar, pillar, trim, 6);
      m.beam([side * roofW, roofY + .018, back], [outer, beltY, back], pillar, pillar + .009, trim, 6);
    }

    // A shaded glass face remains until there is a fresh image from the driver-side camera.
    const mx = side * (halfW + (spec.wideWheel ? .19 : .057));
    const my = eyeY + (spec.wideWheel ? .038 : -.248), mz = baseZ + .158;
    const halfHeight = spec.wideWheel ? .117 : .049;
    const halfWidth = spec.wideWheel ? .091 : .108;
    m.beam([side * halfW, baseY + .062, mz - .034], [mx, my - halfHeight * .52, mz], .016, .020, trim, 6);
    m.box(halfWidth * 2 + .019, halfHeight * 2 + .016, .060, mx, my, mz, HARD_RUBBER);
    fascia(m, mx - halfWidth, mx + halfWidth, my - halfHeight, my + halfHeight, mz + .032, GLASS_SHADE);
    fascia(m, mx - halfWidth, mx + halfWidth, my - halfHeight, my - halfHeight * .54, mz + .034, [.067, .091, .105]);
    fascia(m, mx - halfWidth, mx + halfWidth, my + halfHeight * .44, my + halfHeight, mz + .034, MIRROR_SKY);
    if (side < 0) driverGlass = { center: [mx, my, mz + .037], width: 2 * halfWidth - .007, height: 2 * halfHeight - .006 };
  }
  if (!spec.open) {
    m.quad([-roofW, roofY + .012, roofZ], [roofW, roofY + .012, roofZ], [roofW, roofY + .045, eyeZ + .56],
      [-roofW, roofY + .045, eyeZ + .56], headliner, [0, -1, 0]);
    const visorZ = roofZ + .139, visorY = roofY - .018;
    m.box(.285, .018, .213, eyeX - .013, visorY, visorZ, insert);
    m.box(.266, .017, .197, halfW * .54, visorY, visorZ, insert);
  }
  return driverGlass;
}

function instrumentSurround(m, w, h, [x, y, z], theme) {
  // A sloped hood and shoulders carry the panel into the dashboard. The small flange overlaps the
  // printed face at its very edge; the beam of the gauge stays open in front of it.
  const shell = new Mesher();
  const outer = side => [side * w * .575, h * .455, .009];
  const lip = side => [side * w * .515, h * .607, .016];
  const toe = side => [side * w * .639, -h * .81, .101];
  const seat = side => [side * w * .502, h * .298, -.183];
  shell.quad(lip(-1), lip(1), seat(1), seat(-1), theme.vinyl, UP);
  shell.quad(lip(-1), lip(1), [w * .51, h * .49, .013], [-w * .51, h * .49, .013], HARD_RUBBER, FRONT);
  shell.quad(toe(-1), toe(1), [w * .505, -h * .49, .007], [-w * .505, -h * .49, .007], theme.vinyl, FRONT);
  for (const side of [-1, 1]) {
    shell.quad(outer(side), toe(side), [side * w * .497, -h * .49, .007], [side * w * .497, h * .489, .007],
      HARD_RUBBER, FRONT);
    shell.quad(lip(side), outer(side), toe(side), seat(side), theme.vinyl, [side, 0, 0]);
    shell.tri(toe(side), [side * w * .58, -h * .772, -.171], seat(side), theme.vinyl, [side, 0, 0]);
  }
  m.geometry(shell.build(), null, M(x, y, z, -.20));
}

function dashboard(m, spec, theme, panelSize, panelPoint) {
  const [baseZ, baseY, , , halfW] = spec.glass;
  const [eyeX, eyeY, eyeZ] = spec.eye;
  const backZ = eyeZ - .565, faceZ = backZ + .015;
  const crestY = eyeY - .272;
  const dash = theme.vinyl, insert = theme.lower, chrome = theme.accent;
  const stations = [-halfW + .015, eyeX - .169, eyeX + .222, halfW * .43, halfW - .024];
  for (let i = 1; i < stations.length; i++) {
    const a = stations[i - 1], b = stations[i];
    const crestAt = x => crestY - Math.max(0, x - eyeX - .10) * .052;
    const crestA = crestAt(a), crestB = crestAt(b);
    m.quad([a, baseY + .044, baseZ - .020], [b, baseY + .044, baseZ - .020],
      [b, crestB, backZ], [a, crestA, backZ], dash, UP);
    m.quad([a, crestA, backZ], [b, crestB, backZ], [b, crestB - .061, faceZ], [a, crestA - .061, faceZ], dash, FRONT);
    m.quad([a, crestA - .061, faceZ], [b, crestB - .061, faceZ], [b, crestB - .101, faceZ + .010],
      [a, crestA - .101, faceZ + .010], chrome, FRONT);
    m.quad([a, crestA - .101, faceZ + .010], [b, crestB - .101, faceZ + .010], [b, crestB - .240, faceZ - .031],
      [a, crestA - .240, faceZ - .031], insert, FRONT);
  }
  instrumentSurround(m, ...panelSize, panelPoint, theme);
  m.box(.061, .162, .138, eyeX, eyeY - .406, eyeZ - .573, dash, -.16);
  for (const ventX of [-halfW + .11, eyeX + .341, eyeX + .511, halfW - .127]) {
    const ventY = crestY - .077 - Math.max(0, ventX - eyeX - .10) * .052;
    const ventZ = faceZ + .012;
    fascia(m, ventX - .055, ventX + .055, ventY - .027, ventY + .029, ventZ, HARD_RUBBER);
    for (let j = -1; j <= 1; j++) fascia(m, ventX - .047, ventX + .047,
      ventY + j * .011, ventY + j * .011 + .003, ventZ + .002, [.15, .16, .17]);
  }
  const consoleX = eyeX + .431;
  m.box(.258, .288, .098, consoleX, eyeY - .503, backZ -.013, dash, -.11);
  fascia(m, consoleX - .099, consoleX + .099, eyeY - .432, eyeY - .386, backZ + .042, [.071, .116, .126]);
  for (const width of [-.074, 0, .074]) {
    m.geometry(new THREE.CylinderGeometry(.017, .017, .012, 9), chrome, M(consoleX + width, eyeY - .478, backZ + .043, Math.PI / 2));
  }
  for (let i = -2; i <= 2; i++) fascia(m, consoleX + i * .037 - .013, consoleX + i * .037 + .013,
    eyeY - .549, eyeY - .523, backZ + .028, insert);
  m.box(.224, .105, .641, consoleX, eyeY - .585, eyeZ -.055, insert);
  m.beam([consoleX, eyeY - .539, eyeZ - .162], [consoleX, eyeY - .431, eyeZ - .127], .012, .016, chrome, 7);
  m.box(.068, .038, .071, consoleX, eyeY - .422, eyeZ - .128, HARD_RUBBER);
}

function bonnet(spec) {
  const [baseZ, baseY, , , halfW] = spec.glass;
  const nose = -spec.ref[0] / 2 + .031;
  const rows = [
    [baseZ + .007, baseY - .040, halfW * .974],
    [baseZ + (nose - baseZ) * .451, baseY - .051, halfW * 1.004],
    [nose + .072, spec.hood + .016, halfW * .874],
    [nose, spec.hood - .036, halfW * .814],
  ].map(([z, y, w]) => [[-w, y, z], [-w * .66, y + .028, z], [w * .66, y + .026, z], [w, y, z]]);
  const m = new Mesher();
  for (let n = 1; n < rows.length; n++) {
    const a = rows[n - 1], b = rows[n];
    for (let j = 1; j < a.length; j++) m.quad(a[j - 1], a[j], b[j], b[j - 1], [1, 1, 1], UP);
  }
  return m.build();
}

function steeringWheel(spec, theme) {
  const m = new Mesher();
  const radius = spec.wideWheel ? .174 : .158;
  m.geometry(new THREE.TorusGeometry(radius, .017, 7, 34), HARD_RUBBER);
  // Three sculpted spokes and a shallow badge. The rim and hub move in a single batch.
  for (const angle of [-Math.PI / 2, Math.PI * .12, Math.PI * .88]) {
    const point = (r, offset, z) => [Math.cos(angle) * r - Math.sin(angle) * offset,
      Math.sin(angle) * r + Math.cos(angle) * offset, z];
    m.quad(point(.038, -.020, .012), point(radius - .006, -.011, .012), point(radius - .006, .011, .012),
      point(.038, .020, .012), theme.vinyl, FRONT);
    m.quad(point(.061, -.005, .014), point(radius - .031, -.004, .014), point(radius - .031, .004, .014),
      point(.061, .005, .014), theme.accent, FRONT);
  }
  m.geometry(new THREE.CylinderGeometry(.064, .055, .030, 14), theme.vinyl, M(0, 0, .010, Math.PI / 2));
  m.quad([-.017, 0, .027], [0, -.013, .027], [.017, 0, .027], [0, .013, .027], theme.accent, FRONT);
  for (let i = 0; i < 17; i++) {
    const a = Math.PI * .87 + i * .066, r = radius - .004;
    const x = Math.cos(a) * r, y = Math.sin(a) * r;
    const p = (s, d) => [x + s * Math.cos(a) * .003 - d * Math.sin(a) * .001, y + s * Math.sin(a) * .003 + d * Math.cos(a) * .001, .017];
    m.quad(p(-1, -1), p(1, -1), p(1, 1), p(-1, 1), [.19, .176, .145], FRONT);
  }
  return m.build();
}

const ATLAS_W = 1024, ATLAS_H = 512, FACE_H = 384;
const GEARS = '0123456789DRN';
const GLYPHS = ` ${GEARS}H`;
const SPEED_CENTER = [.264 * ATLAS_W, .476 * FACE_H];
const TACH_CENTER = [.738 * ATLAS_W, .476 * FACE_H];
const GAUGE_START = Math.PI * 1.22, GAUGE_SWEEP = Math.PI * 1.44;
const GAUGE_RADIUS = 132;
const GEAR_BANDS = [0, .16, .30, .52, .76, 1];

function drawDial(ctx, centre, max, step, units, ink, warning = false) {
  const [x, y] = centre, r = GAUGE_RADIUS;
  const point = (distance, angle) => [x + distance * Math.cos(angle), y - distance * Math.sin(angle)];
  const g = ctx.createRadialGradient(x, y, r * .32, x, y, r);
  g.addColorStop(0, '#1d2933');
  g.addColorStop(1, '#0a0e12');
  ctx.fillStyle = g;
  ctx.strokeStyle = '#48525c';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.lineCap = 'round';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const small = step / 4;
  for (let tick = 0; tick <= max + 1e-5; tick += small) {
    const major = Math.abs(tick / step - Math.round(tick / step)) < 1e-5;
    const a = GAUGE_START - GAUGE_SWEEP * tick / max;
    ctx.strokeStyle = warning && tick >= max * .80 ? '#f38d65' : major ? ink : '#71828a';
    ctx.lineWidth = major ? 3 : 1.8;
    ctx.beginPath();
    ctx.moveTo(...point(r - (major ? 26 : 19), a));
    ctx.lineTo(...point(r - 10, a));
    ctx.stroke();
    if (major) {
      ctx.font = '650 23px system-ui, sans-serif';
      ctx.fillStyle = ink;
      ctx.fillText(String(tick), ...point(r - 45, a));
    }
  }
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.fillStyle = '#aab9bc';
  ctx.fillText(units, x, y + 82);
  ctx.fillStyle = '#606b71';
  ctx.beginPath();
  ctx.arc(x, y, 8, 0, 2 * Math.PI);
  ctx.fill();
}

function paintInstruments(spec, theme) {
  const canvas = globalThis.document?.createElement('canvas');
  if (!canvas) return null;
  canvas.width = ATLAS_W;
  canvas.height = ATLAS_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const board = ctx.createLinearGradient(0, 0, 0, FACE_H);
  board.addColorStop(0, '#293139');
  board.addColorStop(.32, '#151f26');
  board.addColorStop(1, '#080e12');
  ctx.fillStyle = board;
  ctx.fillRect(0, 0, ATLAS_W, FACE_H);
  ctx.strokeStyle = '#6d7880';
  ctx.lineWidth = 4;
  ctx.strokeRect(12, 12, ATLAS_W - 24, FACE_H - 24);
  drawDial(ctx, SPEED_CENTER, spec.speed, 20, 'MPH', theme.ink);
  drawDial(ctx, TACH_CENTER, spec.revs, 1, 'RPM ×1000', theme.ink, true);
  ctx.fillStyle = '#080f13';
  ctx.fillRect(.421 * ATLAS_W, .359 * FACE_H, .158 * ATLAS_W, .231 * FACE_H);
  ctx.strokeStyle = '#425257';
  ctx.lineWidth = 3;
  ctx.strokeRect(.421 * ATLAS_W, .359 * FACE_H, .158 * ATLAS_W, .231 * FACE_H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#9ab0b4';
  ctx.font = '650 16px system-ui, sans-serif';
  ctx.fillText('SPEED', .50 * ATLAS_W, .318 * FACE_H);
  ctx.fillText('MPH', .50 * ATLAS_W, .558 * FACE_H);
  ctx.fillText('GEAR', .525 * ATLAS_W, .162 * FACE_H);
  const step = ATLAS_W / GLYPHS.length;
  ctx.font = '700 73px ui-monospace, monospace';
  ctx.fillStyle = theme.ink;
  const beamCell = GLYPHS.indexOf('H');
  for (let i = 1; i < beamCell; i++) ctx.fillText(GLYPHS[i], (i + .5) * step, FACE_H + 66);
  const lampX = (beamCell + .5) * step, lampY = FACE_H + 64;
  // The blue field uses a straight-beam lamp glyph, drawn into the same atlas as the gear readout.
  ctx.strokeStyle = '#80c8ff';
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(lampX + 2, lampY - 19);
  ctx.bezierCurveTo(lampX + 34, lampY - 19, lampX + 34, lampY + 19, lampX + 2, lampY + 19);
  ctx.closePath();
  for (const offset of [-12, 0, 12]) {
    ctx.moveTo(lampX - 25, lampY + offset);
    ctx.lineTo(lampX - 7, lampY + offset);
  }
  ctx.stroke();
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 2;
  return texture;
}

function instrumentFace(w, h) {
  const positions = [], indices = [];
  function quad(x, y, width, height, depth) {
    const n = positions.length / 3;
    positions.push(x, y, depth, x + width, y, depth, x + width, y + height, depth, x, y + height, depth);
    indices.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  quad(-w / 2, -h / 2, w, h, 0);
  for (let i = 0; i < 3; i++) quad(w * (.425 + i * .05 - .5), h * (.455 - .5), w * .05, h * .162, .002);
  quad(w * (.428 - .5), h * (.769 - .5), w * .074, h * .152, .002);
  quad(w * (.552 - .5), h * (.782 - .5), w * .043, h * .112, .002);
  const uv = new Float32Array(positions.length / 3 * 2);
  const faceBottom = 1 - FACE_H / ATLAS_H;
  uv.set([0, faceBottom, 1, faceBottom, 1, 1, 0, 1]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2).setUsage(THREE.DynamicDrawUsage));
  geo.setIndex(indices);
  geo.computeBoundingSphere();
  return geo;
}

function setGlyphs(geometry, speed, gear, highBeams) {
  const label = String(speed).padStart(3, ' ') + (highBeams ? 'H' : ' ') + gear;
  const uv = geometry.getAttribute('uv');
  const low = 2 / ATLAS_H, high = (ATLAS_H - FACE_H - 2) / ATLAS_H;
  for (let i = 0; i < label.length; i++) {
    const glyph = Math.max(0, GLYPHS.indexOf(label[i]));
    const left = (glyph + .035) / GLYPHS.length, right = (glyph + .965) / GLYPHS.length;
    const first = 4 + i * 4;
    uv.setXY(first, left, low);
    uv.setXY(first + 1, right, low);
    uv.setXY(first + 2, right, high);
    uv.setXY(first + 3, left, high);
  }
  uv.needsUpdate = true;
}

function gaugeNeedles(w, h, colour) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([-.14, -.027, 0, .88, -.016, 0, 1, 0, 0,
    -.14, -.027, 0, 1, 0, 0, -.14, .027, 0], 3));
  const material = new THREE.MeshBasicMaterial({ color: colour, toneMapped: false, side: THREE.DoubleSide });
  const needles = new THREE.InstancedMesh(geometry, material, 2);
  needles.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  needles.frustumCulled = false;
  const mat = new THREE.Matrix4();
  const radius = w * (GAUGE_RADIUS - 29) / ATLAS_W;
  const mark = (i, centre, fraction) => {
    const angle = GAUGE_START - GAUGE_SWEEP * fraction;
    const c = Math.cos(angle) * radius, s = Math.sin(angle) * radius;
    mat.set(c, -s, 0, (centre[0] / ATLAS_W - .5) * w, s, c, 0, (.5 - centre[1] / FACE_H) * h,
      0, 0, 1, .003, 0, 0, 0, 1);
    needles.setMatrixAt(i, mat);
  };
  return { mesh: needles, update(speed, revs) {
    mark(0, SPEED_CENTER, speed);
    mark(1, TACH_CENTER, revs);
    needles.instanceMatrix.needsUpdate = true;
  } };
}

function reflectiveFace(name, center, width, height) {
  const geometry = new THREE.PlaneGeometry(width, height);
  const uv = geometry.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i));
  const material = new THREE.MeshBasicMaterial({ color: 0x40586b, toneMapped: false });
  const face = new THREE.Mesh(geometry, material);
  face.name = name;
  face.position.fromArray(center);
  return face;
}

function rearMirror(m, spec, theme) {
  if (spec.noMirror) return null;
  const [x, y, z] = spec.eye;
  const mx = x + .138, my = y + (spec.open ? .059 : .152), mz = z - .772;
  const width = .213, height = .053;
  // The stalk angles back into the header. Its face uses the supplied rear-camera texture, reversed in U.
  m.beam([mx + .021, spec.glass[3] - .006, mz - .057], [mx, my + .021, mz - .032], .009, .011, theme.vinyl, 6);
  m.box(width + .018, height + .016, .026, mx, my, mz, HARD_RUBBER);
  return reflectiveFace('cockpit rear mirror', [mx, my, mz + .014], width, height);
}

function bindReflection(face, map, tint) {
  const next = map ?? null;
  const material = face.material;
  if (material.map !== next) {
    const changed = !!material.map !== !!next;
    material.map = next;
    material.color.setHex(next ? tint : 0x40586b);
    if (changed) material.needsUpdate = true;
  }
}

function engineRevs(mps, speedLimit, throttle, reverse, max) {
  const ratio = clamp(mps / speedLimit, 0, 1.03);
  const gear = reverse ? 0 : ratio > .76 ? 4 : ratio > .52 ? 3 : ratio > .30 ? 2 : ratio > .16 ? 1 : 0;
  const band = reverse ? clamp(mps / 8, 0, 1) : clamp((ratio - GEAR_BANDS[gear]) / (GEAR_BANDS[gear + 1] - GEAR_BANDS[gear]), 0, 1);
  return clamp((.82 + band * max * .58 + throttle * max * .27 + gear * .11) / max, .06, 1);
}

/** A single local driver's cabin. Add `group` to the foreground scene and apply the vehicle transform.
 * `update` accepts signed speed (m/s), wheel steer (radians) and paint, plus optional throttle and gear.
 * The view retains ownership of the render targets supplied to `setMirror` and `setDriverMirror`.
 */
export function buildVehicleCockpit(kind, dims = VEHICLES) {
  const setup = definition(kind, dims);
  if (!setup) return null;
  const { spec, size, scale } = setup;
  const theme = THEMES[spec.theme];
  const [ex, ey, ez] = spec.eye;
  const w = spec.wideWheel ? .420 : .390, h = w * FACE_H / ATLAS_W;
  const panelPoint = [ex + .010, ey - .228, ez - .673];
  const frame = new Mesher();
  const driverGlass = windshieldAndDoors(frame, spec, theme);
  dashboard(frame, spec, theme, [w, h], panelPoint);
  const rear = rearMirror(frame, spec, theme);
  const side = reflectiveFace('cockpit driver-side mirror', driverGlass.center, driverGlass.width, driverGlass.height);
  side.visible = false;

  const group = new THREE.Group();
  group.name = `driver cockpit ${kind}`;
  const shell = new THREE.Group();
  shell.scale.set(...scale);
  group.add(shell);
  const trim = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 18, specular: 0x343b41 });
  const cabin = new THREE.Mesh(frame.build(), trim);
  cabin.name = 'cockpit trim';
  const hoodPaint = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 46, specular: 0x373d47 });
  const hood = new THREE.Mesh(bonnet(spec), hoodPaint);
  hood.name = 'cockpit hood';
  shell.add(cabin, hood);
  if (rear) shell.add(rear);
  shell.add(side);
  const windshield = buildRainWindshield(spec.glass);
  shell.add(windshield.mesh);

  const wheelBase = new THREE.Group();
  wheelBase.position.set(ex, ey - .371, ez - .466);
  wheelBase.rotation.x = -.235;
  const wheel = new THREE.Mesh(steeringWheel(spec, theme), trim);
  wheel.name = 'cockpit steering wheel';
  wheelBase.add(wheel);
  shell.add(wheelBase);

  const gauges = new THREE.Group();
  gauges.name = 'cockpit instruments';
  gauges.position.set(...panelPoint);
  gauges.rotation.x = -.20;
  shell.add(gauges);
  const face = instrumentFace(w, h);
  const texture = paintInstruments(spec, theme);
  const faceMaterial = new THREE.MeshBasicMaterial({ map: texture, color: texture ? 0xffffff : 0x263038, alphaTest: .04, toneMapped: false });
  const backlight = { value: 0 };
  const instrumentTint = { value: new THREE.Color(theme.ink) };
  faceMaterial.onBeforeCompile = shader => {
    shader.uniforms.uCabinBacklight = backlight;
    shader.uniforms.uInstrumentTint = instrumentTint;
    shader.fragmentShader = 'uniform float uCabinBacklight; uniform vec3 uInstrumentTint;\n' + shader.fragmentShader.replace(
      '#include <map_fragment>', /* glsl */ `
        #include <map_fragment>
        vec3 instrument = diffuseColor.rgb;
        float luminous = smoothstep(0.08, 0.45, max(instrument.r, max(instrument.g, instrument.b)));
        vec3 lit = min(instrument * 1.08 + 0.075 * uInstrumentTint, vec3(1.0));
        diffuseColor.rgb = mix(instrument, mix(instrument * 0.27, lit, luminous), uCabinBacklight);
      `);
  };
  const panel = new THREE.Mesh(face, faceMaterial);
  panel.name = 'cockpit instrument atlas';
  const needles = gaugeNeedles(w, h, theme.needle);
  needles.mesh.name = 'cockpit needles';
  const daylightNeedle = needles.mesh.material.color.clone();
  const litNeedle = daylightNeedle.clone().lerp(new THREE.Color(0xffe8cf), .2);
  gauges.add(panel, needles.mesh);

  const parts = [cabin, hood, wheel, panel, needles.mesh, rear, side].filter(Boolean);
  const matteWhite = new THREE.Color(0xffffff);
  let inkSpeed = -1, inkGear = '', inkBeams = false, lastPaint = -1, disposed = false;
  function update(v, telemetry = {}) {
    if (disposed) return;
    windshield.update(telemetry);
    const darkness = THREE.MathUtils.smoothstep(safe(telemetry.night), .07, .91);
    backlight.value = Math.max(darkness, telemetry.headlights ? .22 : 0);
    needles.mesh.material.color.copy(daylightNeedle).lerp(litNeedle, backlight.value);
    const speed = safe(v?.speed);
    const throttle = clamp(safe(telemetry?.throttle), -1, 1);
    const steered = clamp(safe(v?.steer) / Math.max(.01, safe(size.maxSteer, .52)), -1, 1);
    wheel.rotation.z = steered ? -steered * (spec.wideWheel ? 1.70 : 1.54) * Math.PI : 0;
    const fallbackGear = speed < -.30 || (Math.abs(speed) < .20 && throttle < -.12) ? 'R' : 'D';
    const shownGear = String(v?.driveGear ?? telemetry?.gear ?? fallbackGear).charAt(0).toUpperCase();
    const gear = shownGear && GEARS.includes(shownGear) ? shownGear : fallbackGear;
    const mph = clamp(Math.abs(speed) * 2.236936, 0, 999);
    const shownMph = Math.round(mph);
    const highBeams = !!telemetry.highBeams && !v?.wrecked;
    if (shownMph !== inkSpeed || gear !== inkGear || highBeams !== inkBeams) {
      setGlyphs(face, shownMph, gear, highBeams);
      inkSpeed = shownMph;
      inkGear = gear;
      inkBeams = highBeams;
    }
    const load = speed * throttle < -.15 || telemetry?.braking ? 0 : Math.abs(throttle);
    needles.update(clamp(mph / spec.speed, 0, 1), v?.wrecked ? 0 : v?.engineRate ?? engineRevs(Math.abs(speed), size.topSpeed || 40, load, gear === 'R', spec.revs));
    const paint = kind === 'police' ? 0x30343a : safe(v?.colour, 0x9ba6b0);
    if (paint !== lastPaint) {
      hoodPaint.color.setHex(paint);
      if (kind === 'truck') hoodPaint.color.lerp(matteWhite, .4);
      lastPaint = paint;
    }
  }
  update(null);

  return {
    group, update, hasMirror: Boolean(rear), driverMirrorMount: driverGlass.center.map((n, axis) => n * scale[axis]),
    setMirror(map) {
      if (!rear || disposed) return false;
      bindReflection(rear, map, 0xf5f8ff);
      return true;
    },
    setDriverMirror(map) {
      if (disposed) return false;
      side.visible = !!map;
      bindReflection(side, map, 0xeef5ff);
      return true;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      windshield.dispose();
      group.removeFromParent();
      for (const mesh of parts) mesh.geometry.dispose();
      for (const material of new Set(parts.map(mesh => mesh.material))) material.dispose();
      needles.mesh.dispose();
      texture?.dispose();
    },
  };
}
