// The inside of an ordinary shop, office, restaurant or public building, drawn from its place in
// place-rooms.js, and of an ordinary home (dwelling-view.js): floor, walls with real windows, wainscot, brick, trim, the ceiling and its fittings,
// signs and pictures, the furniture (place-props.js), soft contact shade, and the street outside the
// windows taken from the city map (nearby buildings, trees, pavement, by day or night).
// Three draws a room: what stands below the cutaway line, what is above it (ceiling, upper walls and
// the street, dropped when the camera looks down from overhead) and the shade. All light is baked, so
// nothing runs per frame, and disposeInterior frees it all on the way out.
import * as THREE from 'three';
import { Mesher } from './vehicles-view.js';
import { SURFACE } from './config.js';
import { GOODS, Print, SURFACES } from './interior-stock.js';
import { bakeFittings, drawFittings, lightPlan, storefront } from './interior-lights.js';
import { RoomMesher, dim, tone } from './place-mesh.js';
import { LOOKS } from './place-props.js';
import { isMain } from './place-rooms.js';
import { homeWindows } from './dwelling-plan.js';
import { dressHome, homeDoor, homeFinish, homePlace, homeProp, homeWindowFrames, warm } from './dwelling-view.js';

const CUT = 2.6; // the overhead camera sees walls to here (INTERIOR.wallHeight)
const T = 0.075; // half a wall's thickness
const DOOR = 2.1;

/** The materials every plain room shares in kind; interior-warmup.js compiles a set behind the loading screen. */
export function placeMaterials(map = null) {
  const lit = new THREE.MeshBasicMaterial({ map, vertexColors: true, alphaTest: 0.4, toneMapped: false });
  const over = new THREE.MeshBasicMaterial({ map, vertexColors: true, alphaTest: 0.4, toneMapped: false });
  over.onBeforeCompile = dropFromAbove;
  const shade = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  return { lit, over, shade };
}
function dropFromAbove(shader) {
  shader.fragmentShader = shader.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (cameraPosition.y > 2.61) discard;');
}

const BACK_FINISH = {
  office: { wall: 0xe2d8c0, floor: [0x55708a, 'carpet'], ceiling: 'grid', trim: 0x5a3a26 },
  exam: { wall: 0xe9ede9, floor: [0xcfd2cc, 'tile'], ceiling: 'grid' },
  kitchen: { wall: 0xe6e7e3, floor: [0x9c5a44, 'tiles'], ceiling: 'grid', wains: { h: 1.4, colour: 0xf2f2ee, pattern: 'tile', cap: 0xd8d8d2 } },
  store: { wall: 0xd9d6cb, floor: [0xa8a59d, 'slab'], ceiling: 'grid' },
  court: { floor: [0x6b3f36, 'carpet'] },
  guest: { wall: 0xe6d3a4, floor: [0x39435a, 'carpet'], ceiling: 'plaster', trim: 0x5a3a26, windows: 'office' },
  vault: { wall: 0xc9ccce, floor: [0x8f9294, 'slab'], ceiling: 'grid' },
  studio: { wall: 0x5b6470, floor: [0x3f444b, 'carpet'], ceiling: 'grid', trim: 0x2b2f33 },
};
function finishOf(place, room, i) {
  const f = place.finish, use = room.use ?? room.name ?? '';
  if (place.key === 'home') return homeFinish(place, room, i);
  if (place.key === 'typed') return i === 0 ? f : /kitchen|prep/.test(use) ? { ...BACK_FINISH.kitchen, tall: f.tall } : /office|classroom|agent/.test(use) ? BACK_FINISH.office : /bakery|floral|drinks/.test(use) ? f : BACK_FINISH.store;
  if (place.key === 'courthouse') return /office/.test(use) ? { ...f, floor: [0x5d6b62, 'carpet'], windows: 'office' } : /court/.test(use) ? { ...f, ...BACK_FINISH.court } : f;
  if (isMain(place, room, i)) return f;
  if (/hallway/.test(use)) return { ...f, brick: null, accent: null };
  if (/office/.test(use)) return place.base === 'civic' ? { ...BACK_FINISH.office, wains: { h: 1, colour: 0xddd2b8, pattern: 'panel', cap: 0xe9e0c9 } } : BACK_FINISH.office;
  if (/guest|resident/.test(use)) return place.finish.trim === 0x6a5038 ? BACK_FINISH.guest : { ...BACK_FINISH.guest, wall: f.wall, floor: [0x5a5f58, 'carpet'] };
  if (/exam/.test(use)) return BACK_FINISH.exam;
  if (/vault|studio/.test(use)) return BACK_FINISH[use];
  if (/kitchen|bakery/.test(use)) return BACK_FINISH.kitchen;
  if (/service bay|tool room|cutting/.test(use)) return { ...BACK_FINISH.store, ceiling: 'deck' };
  return BACK_FINISH.store;
}

const LEGACY_LOOK = { rack: 'gondola', fridge: 'cooler', counter: 'till', booth: 'booth', shelf: 'shelving', 'dress-rail': 'rail', locker: 'lockers', 'tire-display': 'tyres' };

/**
 * @param {object} layout an interiors.js layout with `place`, or a home's
 * @param {{world?: object, night?: number, exit?: number[]}} around the city outside: its world, how dark it is, the real way out
 * @param {object} legacy interior-view.js's older prop builders by kind, for fixtures without a look
 */
export function* placeSteps(layout, around = {}, legacy = {}) {
  const place = layout.place ?? homePlace(layout), dwelling = place.key === 'home', H = layout.wallHeight ?? CUT, night = Math.min(1, Math.max(0, around?.night ?? 0));
  const print = new Print(layout.props.some((p) => p.look === 'gondola' || p.look === 'cooler'));
  const m = new RoomMesher(print), over = new RoomMesher(print), glow = new RoomMesher(print), overGlow = new RoomMesher(print);
  // Work in the canonical frame (front wall at -z), turned to the building by Q.
  const Q = Math.round((layout.entry[2] - Math.PI) / (Math.PI / 2)) * Math.PI / 2, qc = Math.round(Math.cos(Q)), qs = Math.round(Math.sin(Q));
  const back = (x, z) => [x * qc + z * qs, -x * qs + z * qc], turned = qs !== 0;
  const flip = (r) => { const [x, z] = back(r.x, r.z); return { ...r, x, z, w: turned ? r.d : r.w, d: turned ? r.w : r.d }; };
  const all = [m, over, glow, overGlow], home = () => { for (const k of all) k.at(0, 0, Q); };
  const rooms = layout.rooms.map(flip), props = layout.props.map((p) => ({ ...flip(p), rot: p.rot - Q }));
  const walls = layout.walls.map(([a, b, c, d]) => [...back(a, b), ...back(c, d)]);
  const doors = layout.doors.map((d) => { const [x, z] = back(d.x, d.z); return { ...d, x, z, heading: d.heading - Q }; });
  const [W, D] = layout.size, A = turned ? D : W, B = turned ? W : D, exit = doors.find((d) => d.exit);
  const fins = rooms.map((r, i) => finishOf(place, r, i));
  const front = rooms.findIndex((r) => Math.abs(exit.x - r.x) <= r.w / 2 + 0.01 && Math.abs(r.z - r.d / 2 + B / 2) < 0.2);
  const main = dwelling ? -1 : Math.max(0, rooms.findIndex((r, i) => isMain(place, r, i))), shopFront = fins[front] ?? fins[0];
  const panes = dwelling ? homeWindows(rooms, doors, props, A, B) : storefront({ doors, walls }, shopFront.windows ?? 'shop').filter((p) => p.head < H - 0.1);
  const S = { layout, place, H, A, B, Q, rooms, props, doors, exit, fins, panes, main, print, m, over, glow, overGlow, night };
  home();
  yield; floors(S); yield; wallsOf(S, walls); yield; ceilings(S); if (dwelling) homeWindowFrames(S); else fronts(S); yield; if (dwelling) dressHome(S); else dress(S);

  // Furniture, in its own frame.
  for (const [n, p] of layout.props.entries()) {
    yield;
    const side = Math.abs(Math.sin(p.rot)) > 0.5, L = side ? p.d : p.w, Dp = side ? p.w : p.d;
    const look = LOOKS[p.look] ?? LOOKS[LEGACY_LOOK[p.kind]];
    m.at(p.x, p.z, p.rot); glow.at(p.x, p.z, p.rot);
    if (dwelling && homeProp(m, glow, place, p, L, Dp, n, night)) continue;
    if (look) { const q = { n, goods: p.kind === 'rack' ? place.goods?.[n % place.goods.length] : undefined, ...p }; if (q.goods === undefined) delete q.goods; look(m, L, Dp, p.h, q, glow); } else { const sub = new Mesher(), make = legacy[p.kind]; if (make) make(sub, L, Dp, p.h, place.seed + n, null, p); else sub.box(L, p.h, Dp, 0, p.h / 2, 0, tone(0x9a6b45)); m.take(sub, p.x, p.z, p.rot); }
  }
  home();

  const plan = lightPlan(rooms, fins.map((f) => f.ceiling ?? 'grid'));
  // A raised tray is lit by the crown hung in it: no panels float in its opening.
  drawFittings(over, overGlow, plan.filter((q) => { const r = rooms[q.room]; return fins[q.room].ceiling !== 'tray' || Math.abs(q.x - r.x) > r.w * 0.26 + q.w / 2 || Math.abs(q.z - r.z) > r.d * 0.26 + q.d / 2; }), H);
  const placed = (q) => ({ ...q, x: q.x * qc - q.z * qs, z: q.x * qs + q.z * qc }), facing = (q) => ({ ...placed(q), fx: q.fx * qc - q.fz * qs, fz: q.fx * qs + q.fz * qc });
  const lights = plan.map(placed), day = panes.map(facing), light = { fill: place.finish.ceiling === 'black' ? 0.4 : 0.57, day: 1 - night };
  if (dwelling) layout.windows = day; // home-decor.js hangs an owner's pictures beside them
  yield;
  bakeFittings(m, lights, H, day, light);
  yield;
  bakeFittings(over, lights, H, day, { ...light, ceiling: 0.17 });
  if (dwelling) { warm(m, night); warm(over, night); }
  yield;
  m.append(glow); over.append(overGlow);
  street(S, over, around, back);
  yield;

  const group = new THREE.Group(), map = print.texture(), mats = placeMaterials(map);
  group.name = 'interior';
  group.position.y = layout.levelY ?? 0;
  group.userData.baked = true; // its light is in its colours: lamps in the scene do not change it
  const add = (name, geometry, material) => { const mesh = new THREE.Mesh(geometry, material); mesh.name = name; mesh.matrixAutoUpdate = false; mesh.updateMatrix(); group.add(mesh); return mesh; };
  add('interior-lit', m.build(), mats.lit).userData.ownedTexture = map;
  add('Public room ceilings and lights', over.build(), mats.over);
  add('Contact shade', contactShade(layout), mats.shade).renderOrder = 1;
  return group;
}

const lum = (hex) => { const c = tone(hex); return c[0] * 0.3 + c[1] * 0.6 + c[2] * 0.1; };

function floors({ rooms, fins, m, A, B, exit, print, place }) {
  m.box(A + 0.5, 0.2, B + 0.5, 0, -0.105, 0, 0x4a4744);
  rooms.forEach((r, i) => {
    const [hex, kind, second] = fins[i].floor, name = second && kind === 'tile' && lum(second) < 0.4 * lum(hex) ? 'check' : kind, size = SURFACES[name]?.size ?? 1.2;
    const x0 = r.x - r.w / 2, z0 = r.z - r.d / 2, big = r.w * r.d > 330 && size < 1 ? 2 : 1;
    if (r.d > r.w && /board|plank/.test(name)) m.surface([x0, 0, z0], [0, 0, 1], [1, 0, 0], r.d, r.w, name, size, hex, [0, 1, 0]);
    else m.surface([x0, 0, z0], [1, 0, 0], [0, 0, 1], r.w, r.d, name, size * big, hex, [0, 1, 0]);
    if (second && (name === 'mosaic' || name === 'plain')) border(m, r, second, name === 'plain' ? 'plain' : 'bead', name === 'plain' ? 1.1 : 0.35);
    if (!i && fins[i].stripe) m.surface([exit.x + 0.7, 0.003, r.z - r.d / 2 + T], [1, 0, 0], [0, 0, 1], 0.95, r.d - 2 * T, 'plain', 1, fins[i].stripe, [0, 1, 0]);
    if (i || !fins[i].path) return;
    // A tiled walk from the door to the back, with cream diamonds at the joints.
    m.surface([exit.x - 1.1, 0.003, z0], [1, 0, 0], [0, 0, 1], Math.min(2.2, r.x + r.w / 2 - exit.x + 1.1), r.d, 'tiles', 1.8, fins[i].path, [0, 1, 0]);
    for (let z = z0 + 0.9; z < z0 + r.d - 0.3; z += 0.9) for (const x of [-0.45, 0.45]) m.quad([exit.x + x - 0.09, 0.006, z], [exit.x + x, 0.006, z - 0.09], [exit.x + x + 0.09, 0.006, z], [exit.x + x, 0.006, z + 0.09], 0xe9dfc6, [0, 1, 0]);
  });
  const mat = fins[rooms.findIndex((r) => Math.abs(exit.x - r.x) <= r.w / 2 && Math.abs(r.z - r.d / 2 + B / 2) < 0.2)]?.mat ?? 0x2b2d2f;
  const k = place.key === 'home' ? 0.6 : 1; m.box(1.5 * k, 0.014, k, exit.x, 0.007, exit.z + 0.22 + 0.5 * k, mat); m.box(1.5 * k - 0.12, 0.016, k - 0.12, exit.x, 0.008, exit.z + 0.22 + 0.5 * k, dim(mat, 1.35));
}
function border(m, r, hex, pattern, a) {
  const b = 0.3, X = r.w / 2 - a, Z = r.d / 2 - a;
  for (const s of [-1, 1]) { m.surface([r.x - X, 0.003, r.z + s * Z - b / 2], [1, 0, 0], [0, 0, 1], 2 * X, b, pattern, 0.6, hex, [0, 1, 0]); m.surface([r.x + s * X - b / 2, 0.003, r.z - Z], [0, 0, 1], [1, 0, 0], 2 * Z, b, pattern, 0.6, hex, [0, 1, 0]); }
}

/** One face of a wall run: patterned bands from the floor to the ceiling, with openings left out. */
function face(S, o, u, len, n, fin, holes, { accent = null, brick = false, from = 0 } = {}) {
  const { m, over, H } = S, up = [0, 1, 0];
  const band = (y0, y1, hex, pattern) => {
    const size = SURFACES[pattern]?.size ?? 1.2;
    for (const [a, b, to] of [[y0, Math.min(y1, CUT), m], [Math.max(y0, CUT), y1, over]]) {
      if (b - a < 0.005) continue;
      to.surface([o[0], a, o[2]], u, up, len, b - a, pattern, size, hex, n, holes.map(([p, q, r, s]) => [p, q, r - a, s - a]), [0, a]);
    }
  };
  if (brick) return band(from, H, 0xa8604a, 'brick');
  const w = fin.wains && from < fin.wains.h ? fin.wains : null, y = w ? w.h : from, split = fin.upper?.y ?? H, plain = fin.sponge ? 'carpet' : 'plain';
  if (w) band(from, w.h, w.colour, w.pattern ?? 'plain');
  const wall = accent ?? fin.wall;
  band(y, split, wall, plain); if (split < H) band(split, H, fin.upper.colour, 'plain');
}

function wallsOf(S, walls) {
  const { m, over, H, A, B, rooms, fins, doors, exit, panes, place, main } = S, top = 0x3a3836;
  const sides = (x1, z1, x2, z2, openings, opts = {}) => {
    const flat = Math.abs(z1 - z2) < 1e-6, a = flat ? Math.min(x1, x2) : Math.min(z1, z2), b = flat ? Math.max(x1, x2) : Math.max(z1, z2), e = opts.header ? 0 : T;
    const fixed = flat ? z1 : x1, u = flat ? [1, 0, 0] : [0, 0, 1];
    // Each side in one piece per room along it, so that every room has its own paint; outside, one plain piece.
    const pieces = [-1, 1].flatMap((s) => {
      const q = fixed + s * 0.3, own = rooms.flatMap((r, i) => {
        const [x, w, y, d] = flat ? [r.x, r.w, r.z, r.d] : [r.z, r.d, r.x, r.w], lo = Math.max(a, x - w / 2), hi = Math.min(b, x + w / 2);
        return Math.abs(q - y) < d / 2 && hi - lo > 0.02 ? [{ s, i, lo: lo - a < 0.02 ? a - e : lo, hi: b - hi < 0.02 ? b + e : hi }] : [];
      });
      return own.length ? own : [{ s, i: -1, lo: a - e, hi: b + e }];
    });
    for (const { s, i, lo, hi } of pieces) {
      const len = hi - lo, mid = (lo + hi) / 2, o = flat ? [lo, 0, fixed + s * T] : [fixed + s * T, 0, lo], n = flat ? [0, 0, s] : [s, 0, 0];
      const holes = openings.map(([p, q, r, t]) => [Math.max(0, p + a - e - lo), Math.min(len, q + a - e - lo), r, t]).filter(([p, q]) => q - p > 0.01);
      if (i < 0) { m.quad([o[0], opts.from ?? 0, o[2]], [o[0] + u[0] * len, opts.from ?? 0, o[2] + u[2] * len], [o[0] + u[0] * len, holes.length ? 0.4 : CUT, o[2] + u[2] * len], [o[0], holes.length ? 0.4 : CUT, o[2]], 0x8d877c, n); continue; }
      const fin = fins[i], outer = i === main && !flat && Math.abs(Math.abs(fixed) - A / 2) < 0.05;
      const brick = outer && fin.brick === (fixed < 0 ? 'right' : 'left'), rear = i === main && flat && s < 0 && (fixed > 0 || (/^(motel|care|bank)$/.test(place.key) && Math.abs(fixed - rooms[main].z - rooms[main].d / 2) < 0.05)) && place.finish.ceiling !== 'open';
      face(S, o, u, len, n, fin, holes, { ...opts, brick, accent: rear && fin.accent && fin.rear !== false ? fin.accent : null });
      // Skirting, cap rail, and a painted band round the big stores.
      const box = (to, y, h, t, hex) => { const cx = flat ? mid : fixed + s * (T + t / 2), cz = flat ? fixed + s * (T + t / 2) : mid; to.box(flat ? len : t, h, flat ? t : len, cx, y, cz, hex); };
      if (!opts.header && !brick) { box(m, 0.055, 0.11, 0.016, fin.wains?.cap && !fin.trim ? dim(fin.wains.cap, 0.7) : fin.trim ?? 0x6d665c); if (fin.wains && !holes.some((h) => h[2] < fin.wains.h)) box(m, fin.wains.h, 0.06, 0.03, fin.wains.cap ?? fin.trim ?? 0xe9e6df); }
      if (/open|deck/.test(fin.ceiling) && fin.accent && H > 3) box(over, H - 0.75, 0.34, 0.012, fin.accent);
      if (/tin|plaster|home|fan/.test(fin.ceiling)) { box(over, H - 0.05, 0.1, 0.1, 0xf3efe4); if (H > 3.6) over.surface(flat ? [o[0], H - 0.3, fixed + s * (T + 0.05)] : [fixed + s * (T + 0.05), H - 0.3, o[2]], u, [0, 1, 0], len, 0.2, 'bead', 0.6, 0xf3efe4, n); }
      // Shelves and cases hide most of a wall in the big rooms; pilasters break up what shows.
      if (/deck/.test(fin.ceiling) && outer) for (let k = lo + 2.5; k < hi - 1; k += 5) m.box(0.16, CUT, 0.22, fixed + s * (T + 0.08), CUT / 2, k, 0x8c9396);
    }
    const y = CUT + 0.001; m.quad(...(flat ? [[a - e, y, fixed - T], [b + e, y, fixed - T], [b + e, y, fixed + T], [a - e, y, fixed + T]] : [[fixed - T, y, a - e], [fixed + T, y, a - e], [fixed + T, y, b + e], [fixed - T, y, b + e]]), top, [0, 1, 0]);
  };
  for (const [x1, z1, x2, z2] of walls) {
    const flat = Math.abs(z1 - z2) < 1e-6, a = (flat ? Math.min(x1, x2) : Math.min(z1, z2)) - T, b = (flat ? Math.max(x1, x2) : Math.max(z1, z2)) + T, along = (p) => (flat ? p.x : p.z);
    sides(x1, z1, x2, z2, panes.filter((p) => Math.abs(p.fz) > 0.5 === flat && Math.abs((flat ? p.z - z1 : p.x - x1)) < 0.05 && along(p) > a && along(p) < b).map((p) => [along(p) - p.w / 2 - a, along(p) + p.w / 2 - a, p.sill, p.head]));
  }
  for (const d of doors) {
    const w = (d.width ?? 1.2) / 2, flat = Math.abs(Math.cos(d.heading)) > 0.5, transom = H > 2.95 && (d.exit || place.key === 'courthouse');
    const hole = transom ? [[0.1, 2 * w - 0.1, DOOR + 0.12, DOOR + 0.62]] : [];
    sides(d.x - (flat ? w : 0), d.z - (flat ? 0 : w), d.x + (flat ? w : 0), d.z + (flat ? 0 : w), hole, { header: true, from: DOOR });
    S.m.within(d.x, d.z, flat ? 0 : Math.PI / 2, () => doorway(S, d, w, transom));
  }
}

/** The casing of an inside door, or the glazed street door with its push bar. */
function doorway(S, d, w, transom) {
  const { m, glow, place } = S, trim = d.exit ? 0x2b2e31 : place.finish.trim ?? 0x5a3a26, dwelling = place.key === 'home';
  if (dwelling && d.exit) homeDoor(S, w, DOOR); else {
  for (const s of [-1, 1]) m.box(0.09, DOOR, 0.19, s * (w - 0.045), DOOR / 2, 0, trim);
  m.box(2 * w, 0.1, 0.19, 0, DOOR + 0.02, 0, trim);
  if (transom) { m.box(2 * w, 0.07, 0.18, 0, DOOR + 0.66, 0, trim); if (!d.exit) S.over.within(d.x, d.z, Math.abs(Math.cos(d.heading)) > 0.5 ? 0 : Math.PI / 2, () => S.over.box(2 * w - 0.16, 0.5, 0.02, 0, DOOR + 0.37, 0, 0xdfe6dc)); }
  if (!d.exit) return;
  }
  if (!dwelling) { for (const s of [-1, 1]) m.box(0.09, DOOR - 0.06, 0.045, s * (w - 0.14), DOOR / 2, 0.02, 0x3f4347);
  m.box(2 * w - 0.24, 0.24, 0.045, 0, 0.13, 0.02, 0x3f4347); m.box(2 * w - 0.24, 0.1, 0.045, 0, DOOR - 0.08, 0.02, 0x3f4347); m.box(2 * w - 0.24, 0.05, 0.05, 0, 1.02, 0.07, 0xb9bec2); }
  // The way out reads from the overhead view too: a lit sign and a green line at the sill.
  glow.ox = m.ox; glow.oz = m.oz; glow.cos = m.cos; glow.sin = m.sin;
  glow.box(2 * w - 0.3, 0.012, 0.09, 0, 0.018, 0.2, 0x7fe0a8);
  glow.at(0, 0, S.Q);
}

function ceilings({ rooms, fins, over, overGlow, H }) {
  rooms.forEach((r, i) => {
    const f = fins[i], kind = f.ceiling ?? 'grid', x0 = r.x - r.w / 2, z0 = r.z - r.d / 2, area = r.w * r.d, down = [0, -1, 0];
    const lay = (name, hex, holes = [], k = 1) => over.surface([x0, H, z0], [1, 0, 0], [0, 0, 1], r.w, r.d, name, SURFACES[name].size * k, hex, down, holes);
    if (kind === 'tin') return lay('tin', 0xf6f4ee, [], area > 220 ? 2 : 1);
    if (kind === 'plaster' || kind === 'home' || kind === 'fan') return lay('plain', 0xf4f1e6);
    if (kind === 'open' || kind === 'deck') {
      lay('rib', kind === 'open' ? 0xe9eae6 : 0xb9bec0, [], 1.6);
      for (let z = z0 + 1.5; z < z0 + r.d - 0.5; z += kind === 'open' ? 2 : 4) { over.box(r.w, kind === 'open' ? 0.05 : 0.22, 0.08, r.x, H - 0.24, z, kind === 'open' ? 0xd9dad6 : 0x8b2f28); over.box(r.w, 0.04, 0.06, r.x, H - 0.06, z, 0xd0d2ce); if (kind === 'open') for (let x = x0 + 0.5; x < x0 + r.w - 0.6; x += 1.4) { over.beam([x, H - 0.23, z], [x + 0.7, H - 0.05, z], 0.014, 0.014, 0xd0d2ce, 4); over.beam([x + 0.7, H - 0.05, z], [x + 1.4, H - 0.23, z], 0.014, 0.014, 0xd0d2ce, 4); } }
      if (area > 60) over.beam([r.x + r.w * 0.2, H - 0.5, z0 + 0.2], [r.x + r.w * 0.2, H - 0.5, z0 + r.d - 0.2], 0.22, 0.22, 0xc4c9cb, 10);
      return;
    }
    if (kind === 'black') { lay('plain', 0x232426); over.beam([r.x - r.w * 0.22, H - 0.36, z0 + 0.2], [r.x - r.w * 0.22, H - 0.36, z0 + r.d - 0.2], 0.17, 0.17, 0x9da2a5, 10); for (const k of [0.1, 0.3]) over.beam([x0 + 0.1, H - 0.12, z0 + r.d * k], [x0 + r.w - 0.1, H - 0.12, z0 + r.d * k], 0.03, 0.03, 0x3a3d40, 5); return; }
    if (kind === 'tray' && r.w > 6 && r.d > 6) {
      // A raised tray with a red and green cove and a stepped wooden octagon hung in it, as over the China Garden buffet.
      const a = r.w * 0.24, b = r.w * 0.76, c = r.d * 0.24, d = r.d * 0.74, up = 0.42, [red, green] = f.cove ?? [0xc8323a, 0x2f8f5e];
      lay('drop', 0xf3f1e9, [[a, b, c, d]]); over.quad([x0 + a, H + up, z0 + c], [x0 + b, H + up, z0 + c], [x0 + b, H + up, z0 + d], [x0 + a, H + up, z0 + d], 0xf6efe0, down);
      for (const [p, q, n, hex] of [[[a, c], [b, c], [0, 0, 1], red], [[a, d], [b, d], [0, 0, -1], red], [[a, c], [a, d], [1, 0, 0], green], [[b, c], [b, d], [-1, 0, 0], green]]) { over.quad([x0 + p[0], H, z0 + p[1]], [x0 + q[0], H, z0 + q[1]], [x0 + q[0], H + up, z0 + q[1]], [x0 + p[0], H + up, z0 + p[1]], 0xf0e6d0, n); overGlow.quad([x0 + p[0] + n[0] * 0.03, H + up - 0.13, z0 + p[1] + n[2] * 0.03], [x0 + q[0] + n[0] * 0.03, H + up - 0.13, z0 + q[1] + n[2] * 0.03], [x0 + q[0] + n[0] * 0.03, H + up - 0.02, z0 + q[1] + n[2] * 0.03], [x0 + p[0] + n[0] * 0.03, H + up - 0.02, z0 + p[1] + n[2] * 0.03], hex, n); }
      const R = Math.min(b - a, d - c) * 0.4, cx = x0 + (a + b) / 2, cz = z0 + (c + d) / 2, step = (r0, r1, y0, y1, hex, to = over) => to.beam([cx, H + y0, cz], [cx, H + y1, cz], r0, r1, hex, 8, true);
      step(R, R, up, up - 0.2, 0x7a4522); step(R * 0.86, R * 0.86, up - 0.2, up - 0.4, 0x6a3a1c); step(R * 0.62, R * 0.62, up - 0.4, up - 0.43, 0xc9a56a); for (let k = 0; k < 8; k++) { const t = (k + 0.5) * Math.PI / 4; overGlow.box(0.16, 0.02, 0.16, cx + Math.cos(t) * R * 0.74, H + up - 0.41, cz + Math.sin(t) * R * 0.74, 0xffe9bd); }
      return;
    }
    lay('drop', 0xf6f5f0);
  });
}

/** Window frames, sills and blinds. */
function fronts({ m, panes, fins, exit, rooms, over }) {
  const fin = fins[rooms.findIndex((r) => Math.abs(exit.x - r.x) <= r.w / 2)] ?? fins[0], trim = fin.trim ?? 0x3a3d40;
  for (const [i, p] of panes.entries()) {
    const h = p.head - p.sill, y = (p.head + p.sill) / 2, z = p.z, part = (w, hh, d, x, yy, zz, hex) => { if (yy + hh / 2 > CUT) over.box(w, hh, d, x, yy, zz, hex); else m.box(w, hh, d, x, yy, zz, hex); };
    for (const s of [-1, 1]) part(0.07, h + 0.1, 0.17, p.x + s * (p.w / 2 + 0.01), y, z, trim);
    part(p.w + 0.12, 0.07, 0.17, p.x, p.head + 0.02, z, trim); part(p.w + 0.16, 0.05, 0.26, p.x, p.sill - 0.02, z + 0.04, dim(trim, 1.1));
    if (h > 1.5) part(p.w, 0.04, 0.06, p.x, p.head - 0.42, z, trim); if (p.w > 1.7) part(0.04, h, 0.06, p.x, y, z, trim);
    if (fin.windows === 'office') { m.surface([p.x + p.w / 2, p.head - h * (0.3 + (i * 7 % 3) * 0.1), z + 0.06], [-1, 0, 0], [0, 1, 0], p.w, h * (0.3 + (i * 7 % 3) * 0.1), 'slat', 0.3, 0xe6e0cf, [0, 0, 1]); }
  }
}

/** Signs, pictures, clocks, menus and the small things on the walls. */
function dress(S) {
  const { m, over, glow, overGlow, print, H, rooms, props, doors, exit, fins, place, main, panes } = S;
  const tall = props.map((p) => ({ ...p, top: Math.max(p.h, p.tall ?? 0) }));
  let words = 0, pics = place.seed;
  const accent = place.finish.accent ?? place.finish.wains?.colour ?? 0x2f4a5f, css = (hex) => '#' + hex.toString(16).padStart(6, '0'), light = lum(accent) > 0.32;
  const board = { bg: css(accent), fg: light ? '#2a2623' : '#fbf6ea', edge: light ? '#5a4a3a' : '#e9dcc0' };
  rooms.forEach((r, i) => {
    const f = fins[i], X = r.w / 2, Z = r.d / 2, list = [
      { at: (u, y, d) => [r.x + u, y, r.z + Z - T - d], rot: 0, len: r.w, near: (p, u) => Math.abs(p.x - r.x - u) < p.w / 2 && Math.abs(p.z + p.d / 2 - r.z - Z) < 0.5, door: (d, u) => Math.abs(d.z - r.z - Z) < 0.1 && Math.abs(d.x - r.x - u) },
      { at: (u, y, d) => [r.x - X + T + d, y, r.z + u], rot: Math.PI / 2, len: r.d, near: (p, u) => Math.abs(p.z - r.z - u) < p.d / 2 && Math.abs(p.x - p.w / 2 - r.x + X) < 0.5, door: (d, u) => Math.abs(d.x - r.x + X) < 0.1 && Math.abs(d.z - r.z - u) },
      { at: (u, y, d) => [r.x + X - T - d, y, r.z + u], rot: -Math.PI / 2, len: r.d, near: (p, u) => Math.abs(p.z - r.z - u) < p.d / 2 && Math.abs(p.x + p.w / 2 - r.x - X) < 0.5, door: (d, u) => Math.abs(d.x - r.x - X) < 0.1 && Math.abs(d.z - r.z - u) }];
    for (const [k, w] of list.entries()) {
      const free = (u, half, y) => Math.abs(u) + half < w.len / 2 - 0.15 && !tall.some((p) => p.top > y && [-half, 0, half].some((o) => w.near(p, u + o))) && !doors.some((d) => { const v = w.door(d, u); return v !== false && v < half + 0.75; });
      const hang = (u, y, wide, high, uv, frame = null, d = 0.012) => { const [x, yy, z] = w.at(u, y, d), to = y + high / 2 > CUT ? over : m; to.within(x, z, w.rot, () => { if (frame !== null) to.box(wide + 0.05, high + 0.05, 0.02, 0, yy, 0.006, frame); to.face(0, yy, -0.008, wide, high, uv); }); };
      const own = i === main, wordY = H > 3 ? 2.72 : 2.36;
      if (own && place.sign.length && !(k === 0 && place.key === 'mexican')) for (const u of w.len > 11 ? [-w.len * 0.28, w.len * 0.28] : [0]) {
        const text = place.sign[words % place.sign.length], wide = Math.min(2.4, 0.5 + text.length * 0.13); if (free(u, wide / 2, wordY - 0.2)) { words++; hang(u, wordY, wide, 0.32, print.sign(text, { ...board, aspect: wide / 0.32, serif: /tin|plaster/.test(f.ceiling) }), dim(accent, 0.6)); }
      }
      if (k === 0 && own && free(w.len * 0.42, 0.2, 2.1)) hang(w.len * 0.42, 2.28, 0.34, 0.34, print.clock());
      if (own && k && free(-w.len / 2 + 2.4, 0.5, 1.2)) { if (k === 1) hang(-w.len / 2 + 2.4, 1.55, 0.95, 0.62, print.notices(), 0x5a3a22); else { const [x, , z] = w.at(free(-w.len / 2 + 4.45, 0.2, 0.9) ? -w.len / 2 + 4.45 : -w.len / 2 + 2.4, 0, 0.09); m.beam([x, 0.95, z], [x, 1.35, z], 0.07, 0.07, 0xb3231d, 8, true); m.box(0.05, 0.08, 0.05, x, 1.4, z, 0x1b1c1e); } }
      const works = /deck|open/.test(f.ceiling), every = works ? 6 : own && /mexican|grill|cafe|law|antiques|chapel|courthouse|lodge/.test(place.key) ? 1.7 : 2.8;
      for (let u = -w.len / 2 + 3.6, q = 0; u < w.len / 2 - 0.6; u += every, q++) { const big = (pics * 7 + q) % 3 === 0, wide = big ? 0.86 : 0.56, high = wide * 0.78, y = 1.62 + (q % 2) * 0.06; if (free(u, wide / 2, y - high / 2 - 0.05)) hang(u, y, wide, high, print.picture(pics++ + q), null); }
      if (own && /grill/.test(place.key) && k) for (const u of [-w.len * 0.2, w.len * 0.2]) if (free(u, 0.6, 1.95)) { const [x, y, z] = w.at(u, 2.25, 0.06); m.within(x, z, w.rot, () => m.box(1.14, 0.66, 0.05, 0, y, 0, 0x17181a)); glow.within(x, z, w.rot, () => glow.face(0, y, -0.03, 1.06, 0.6, print.screen(k % 2))); }
    }
  });
  // Exit sign over the way out, facing in.
  const high = H > 2.95, sign = high ? overGlow : glow, signY = DOOR + (high ? 0.86 : 0.24);
  sign.box(0.34, 0.17, 0.05, exit.x, signY, exit.z + 0.12, 0xf4f4ee); sign.face(exit.x, signY, exit.z + 0.147, 0.32, 0.15, print.sign('EXIT', { bg: '#f4f4ee', fg: '#c0271f', aspect: 2.1 }), 'b');
  // A menu behind the food counters, hung from the ceiling.
  const menu = MENUS[place.key] ?? (place.key === 'typed' ? MENUS[S.layout.venue] : null), desk = props.find((p) => /counter|bar/.test(p.kind) && Math.abs(p.x - rooms[main].x) < rooms[main].w / 2);
  const lift = desk?.look === 'diner-counter' && H > 3.1 ? 0.62 : 0, hung = lift ? over : m; // clear of a diner's pass
  if (menu && desk) hung.within(desk.x, desk.z, desk.rot, () => {
    const L = Math.abs(Math.sin(desk.rot)) > 0.5 ? desk.d : desk.w, Dp = Math.abs(Math.sin(desk.rot)) > 0.5 ? desk.w : desk.d, wide = Math.min(1.5, Math.max(1.0, L * 0.42)), z = Dp / 2 + 0.82;
    for (const s of L > 2.6 ? [-1, 1] : [0]) { hung.box(wide + 0.06, wide * 0.6 + 0.06, 0.04, s * (wide / 2 + 0.06), 2.12 + lift, z, 0x17181a); hung.face(s * (wide / 2 + 0.06), 2.12 + lift, z - 0.022, wide, wide * 0.6, print.menu(menu.title, s ? s > 0 ? menu.rows.slice(0, 4) : menu.rows.slice(4) : menu.rows, menu)); }
  });
  // Aisle signs over the shelving of the bigger stores.
  if (H > 3 && place.goods) for (const p of props) if (p.look === 'gondola' && Math.max(p.w, p.d) > 2.4 && Math.min(p.w, p.d) > 0.7) over.within(p.x, p.z, p.rot + Math.PI / 2, () => {
    const uv = print.sign(GOODS[p.goods]?.title ?? 'GROCERY', { bg: p.dark ? '#26292c' : css(place.finish.accent ?? 0x1f4f7a), aspect: 4.2 }), y = Math.min(H - 0.7, 3.05), L = Math.max(p.w, p.d);
    if (p.dark) for (const [k, s] of [[0, -1], [1, 1]]) { const deal = DEALS[(Math.round(p.x * 3 + p.z) + k + 40) % DEALS.length], card = print.sign(deal, { bg: '#f7dd2f', fg: '#c5221c', aspect: 0.86 }), z = s * L * 0.3; for (const f of ['f', 'b']) over.face(s * 0.78, 2.78, z + (f === 'f' ? -0.012 : 0.012), 0.52, 0.6, card, f); over.beam([s * 0.78, 3.08, z], [s * 0.78, H, z], 0.005, 0.005, 0x8b9093, 4); }
    for (const f of ['f', 'b']) over.face(0, y, f === 'f' ? -0.012 : 0.012, 1.3, 0.31, uv, f, 0xffffff); for (const s of [-1, 1]) over.beam([s * 0.55, y + 0.15, 0], [s * 0.55, H, 0], 0.006, 0.006, 0x8b9093, 4);
  });
  if (panes.length && ['gifts', 'antiques', 'cafe', 'donuts', 'mall', 'boutique', 'barber', 'salon', 'fuel', 'grill'].includes(place.key)) { const p = panes[panes.length - 1]; glow.box(0.52, 0.02, 0.03, p.x, 2.02, p.z + 0.12, 0xff6a4a); glow.box(0.52, 0.02, 0.03, p.x, 1.76, p.z + 0.12, 0x5aa8ff); glow.face(p.x, 1.89, p.z + 0.12, 0.46, 0.2, print.sign('NEPO', { bg: '#2a1512', fg: '#ff8a68', aspect: 2.3 }), 'b'); }
}
const DEALS = ['SAVE\n2.26', '2 FOR\n$5', 'LOW\n1.09', 'SAVE\n1.29', '3 FOR\n$4'];
const MENUS = {
  mexican: { title: 'LUNCH SPECIALS', accent: '#e0b63c', bg: '#3a1c16', rows: [['Fajitas', '$13'], ['Tacos (3)', '$9'], ['Burrito verde', '$10'], ['Chips & salsa', '$4'], ['Enchiladas', '$11'], ['Quesadilla', '$8'], ['Horchata', '$3']] },
  buffet: { title: 'BUFFET', accent: '#e0b63c', bg: '#4a161a', rows: [['Lunch', '$11'], ['Dinner', '$14'], ['Sweet & sour', '$9'], ['Egg roll', '$2'], ['Lo mein', '$8'], ['Hot tea', '$2'], ['To go box', '$8']] },
  grill: { title: 'ON TAP', accent: '#f2b632', bg: '#1f2326', rows: [['Wings (10)', '$12'], ['Tenderloin', '$11'], ['Cheeseburger', '$10'], ['Pizza 12"', '$14'], ['Root beer', '$3'], ['Onion rings', '$6'], ['Nachos', '$9']] },
  cafe: { title: 'TODAY', accent: '#f2e0b0', bg: '#2c3b38', rows: [['Soup & sandwich', '$9'], ['Smoothie', '$6'], ['Pie', '$4'], ['Coffee', '$2'], ['Iced tea', '$2'], ['Biscuits', '$6'], ['Omelet', '$8']] },
  donuts: { title: 'THE DONUT PALACE', accent: '#e9a9b6', bg: '#2f2320', rows: [['Glazed', '$1'], ['Dozen', '$11'], ['Kolache', '$3'], ['Cinnamon roll', '$3'], ['Milk', '$2'], ['Coffee', '$2'], ['Apple fritter', '$3']] },
  fuel: { title: 'HOT FOOD', accent: '#f2b632', bg: '#1f4f3a', rows: [['Pizza slice', '$3'], ['Hot dog', '$2'], ['Coffee', '$1'], ['Fountain', '$2'], ['Nachos', '$4'], ['Burrito', '$3'], ['Ice', '$3']] },
  coffeehouse: { title: 'MISSOURI COFFEE', accent: '#7fd0cb', bg: '#22292b', rows: [['Latte', '$5'], ['Cold brew', '$4'], ['Lotus energy', '$6'], ['Chai', '$5'], ['Mocha', '$5'], ['Drip', '$3'], ['Muffin', '$4']] },
  diner: { title: 'BLUE PLATE', accent: '#f2b632', bg: '#5a1f1b', rows: [['Tenderloin', '$10'], ['Hot beef', '$11'], ['Eggs & hash', '$8'], ['Pancakes', '$7'], ['Pie', '$4'], ['Malt', '$5'], ['Coffee', '$2']] },
};

/** Soft dark under the furniture and along the walls. */
function contactShade(layout) {
  const p = [], c = [], y = 0.02, quad = (a, b, d, e, ka, kb, kd, ke) => { for (const [q, k] of [[a, ka], [b, kb], [d, kd], [a, ka], [d, kd], [e, ke]]) { p.push(q[0], y, q[1]); c.push(0, 0, 0, k); } };
  const ring = (x0, z0, x1, z1, X0, Z0, X1, Z1, k) => { quad([X0, Z0], [x0, z0], [x1, z0], [X1, Z0], 0, k, k, 0); quad([X1, Z0], [x1, z0], [x1, z1], [X1, Z1], 0, k, k, 0); quad([X1, Z1], [x1, z1], [x0, z1], [X0, Z1], 0, k, k, 0); quad([X0, Z1], [x0, z1], [x0, z0], [X0, Z0], 0, k, k, 0); };
  for (const r of layout.rooms) {
    const x0 = r.x - r.w / 2 + T, x1 = r.x + r.w / 2 - T, z0 = r.z - r.d / 2 + T, z1 = r.z + r.d / 2 - T, e = 0.5;
    ring(x0 + e, z0 + e, x1 - e, z1 - e, x0, z0, x1, z1, 0); for (let i = c.length / 4 - 24; i < c.length / 4; i++) c[i * 4 + 3] = Math.abs(p[i * 3] - r.x) > r.w / 2 - T - 0.01 || Math.abs(p[i * 3 + 2] - r.z) > r.d / 2 - T - 0.01 ? 0.3 : 0;
    for (const q of layout.props) {
      if (Math.abs(q.x - r.x) > r.w / 2 || Math.abs(q.z - r.z) > r.d / 2) continue;
      const a = q.x - q.w / 2 + 0.05, b = q.x + q.w / 2 - 0.05, d = q.z - q.d / 2 + 0.05, g = q.z + q.d / 2 - 0.05, o = 0.3;
      if (b <= a || g <= d) continue;
      quad([a, d], [a, g], [b, g], [b, d], 0.36, 0.36, 0.36, 0.36); ring(a, d, b, g, Math.max(x0, a - o), Math.max(z0, d - o), Math.min(x1, b + o), Math.min(z1, g + o), 0.36);
    }
  }
  const g = new THREE.BufferGeometry();
  // Wind every triangle to face up.
  for (let i = 0; i < p.length; i += 9) { const up = (p[i + 5] - p[i + 2]) * (p[i + 6] - p[i]) - (p[i + 3] - p[i]) * (p[i + 8] - p[i + 2]); if (up < 0) { for (let k = 0; k < 3; k++) [p[i + 3 + k], p[i + 6 + k]] = [p[i + 6 + k], p[i + 3 + k]]; const j = i / 3 * 4; [c[j + 7], c[j + 11]] = [c[j + 11], c[j + 7]]; } }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 4));
  return g;
}

const GROUND = { [SURFACE.ROAD]: 0x5d5f61, [SURFACE.PATH]: 0xb5b0a5, [SURFACE.BUILDING]: 0x9a968c, [SURFACE.WATER]: 0x5f7f8c };
const SIDING = { house: 0xd9d4c6, garage: 0xcfc9bb, commercial: 0xa9795f, industrial: 0xb9bdbd, civic: 0xc9b99c, church: 0xb08468, school: 0xb0745c };

/** What the front windows look out on, from the map: pavement and grass, the buildings opposite, trees, sky. */
function street(S, over, around, back) {
  const { layout, exit, A, B, night, panes } = S, round = S.place.key === 'home', world = around?.world, day = 1 - night, lit = 0.1 + 0.9 * day;
  const sky = (hex) => { const c = tone(hex), n = tone(0x0b1322); return [0, 1, 2].map((i) => c[i] * day + n[i] * night); };
  const z0 = exit.z - 0.1, far = z0 - 95, end = round ? z0 + B + 95 : z0, out = [0, 0, 1]; // a home has windows all round
  for (const [y0, y1, hex] of [[-4, 9, 0xd9e4ea], [9, 24, 0xb5d0e4], [24, 60, 0x86b3d8]]) {
    const c = sky(hex); over.quad([-120, y0, far], [120, y0, far], [120, y1, far], [-120, y1, far], c, out);
    over.quad([-120, y0, far], [-120, y0, end], [-120, y1, end], [-120, y1, far], c, [1, 0, 0]); over.quad([120, y0, far], [120, y0, end], [120, y1, end], [120, y1, far], c, [-1, 0, 0]);
    if (round) over.quad([-120, y0, end], [120, y0, end], [120, y1, end], [-120, y1, end], c, [0, 0, -1]);
  }
  over.quad([-120, 60, far], [120, 60, far], [120, 60, end], [-120, 60, end], sky(0x7aa9d2), [0, -1, 0]);
  const shade = (hex, k = 1) => dim(hex, k * lit), up = [0, 1, 0];
  if (!world?.course || !around.exit || !(panes.length || exit)) { over.quad([-60, -0.12, far], [60, -0.12, far], [60, -0.12, end], [-60, -0.12, end], shade(round ? 0x73834e : 0x77796f), up); return; }
  // City to room: the real door meets the room's own, whatever the room's size.
  const { origin, angle } = layout.frame, ca = Math.cos(angle), sa = Math.sin(angle), [ex, ez, eh] = around.exit;
  const local = (x, z) => { const dx = x - origin[0], dz = z - origin[1]; return back(dx * ca + dz * sa, -dx * sa + dz * ca); };
  const [dx, dz] = local(ex - Math.sin(eh) * 0.6, ez + Math.cos(eh) * 0.6), at = (x, z) => { const q = local(x, z); return [q[0] - dx + exit.x, q[1] - dz + exit.z]; };
  // Ground in 3 m squares, joined along each row.
  const g = 3, turn = angle + S.Q, tc = Math.cos(turn), ts = Math.sin(turn);
  const colourAt = (x, z) => GROUND[(world.streetSurfaceAt ?? world.surfaceAt).call(world, ex + (x - exit.x) * tc - (z - z0) * ts, ez + (x - exit.x) * ts + (z - z0) * tc)] ?? 0x73834e;
  for (let j = 0; j < 18; j++) {
    const zb = z0 - j * g, za = zb - g; let from = -30, hex = colourAt(-28.5, (za + zb) / 2);
    for (let x = -27; x <= 30; x += g) { const next = x < 30 ? colourAt(x + g / 2, (za + zb) / 2) : -1; if (next !== hex) { over.quad([from + exit.x, -0.12, za], [x + exit.x, -0.12, za], [x + exit.x, -0.12, zb], [from + exit.x, -0.12, zb], shade(hex, 0.96 + (j % 2) * 0.03), up); from = x; hex = next; } }
  }
  over.quad([-90, -0.14, far], [90, -0.14, far], [90, -0.14, end], [-90, -0.14, end], shade(0x7f8a5c), up);
  const near = [];
  for (const b of world.course.buildings) {
    if (!b.poly || b.id === layout.id || Math.abs(b.poly[0][0] - ex) > 95 || Math.abs(b.poly[0][1] - ez) > 95) continue;
    const poly = b.poly.map(([x, z]) => at(x, z)), cx = poly.reduce((s, q) => s + q[0], 0) / poly.length, cz = poly.reduce((s, q) => s + q[1], 0) / poly.length;
    if (round) { if (poly.some((q) => Math.abs(q[0]) < A / 2 + 1 && Math.abs(q[1]) < B / 2 + 1)) continue; } else if (Math.max(...poly.map((q) => q[1])) > z0 - 2.5) { if (cz > z0 - 4) continue; }
    near.push({ b, poly, cx, cz, d: Math.hypot(cx - exit.x, cz - z0) });
  }
  near.sort((p, q) => p.d - q.d);
  for (const { b, poly, cx, cz } of near.slice(0, round ? 26 : 36)) {
    const h = b.height ?? 4.5, base = typeof b.style?.wallColour === 'string' ? parseInt(b.style.wallColour.slice(1), 16) : SIDING[b.kind] ?? 0xbfb6a5, shop = b.kind === 'commercial', storeys = Math.max(1, Math.round(h / 3.4));
    poly.forEach(([x1, z1], i) => {
      const [x2, z2] = poly[(i + 1) % poly.length], L = Math.hypot(x2 - x1, z2 - z1); if (L < 1) return;
      let nx = (z2 - z1) / L, nz = -(x2 - x1) / L; const mx = (x1 + x2) / 2, mz = (z1 + z2) / 2; if ((mx - cx) * nx + (mz - cz) * nz < 0) { nx = -nx; nz = -nz; }
      if (round ? mx * nx + mz * nz >= 0 : (exit.x - mx) * nx + (z0 - mz) * nz <= 0 || Math.max(z1, z2) > z0 - 1.5) return;
      const n = [nx, 0, nz], k = 0.7 + 0.22 * Math.max(0, nz) + 0.1 * nx, P = (u, y, o) => [x1 + (x2 - x1) * u + nx * o, y, z1 + (z2 - z1) * u + nz * o], wall = (u0, u1, y0, y1, o, c) => over.quad(P(u0, y0, o), P(u1, y0, o), P(u1, y1, o), P(u0, y1, o), c, n);
      wall(0, 1, -0.2, h, 0, shade(base, k)); wall(0, 1, h - 0.25, h, 0.06, shade(base, k * 0.72));
      if (!shop && (b.ridge ?? h) > h + 0.6) over.quad(P(0, h, 0.2), P(1, h, 0.2), P(0.8, b.ridge, -2.5), P(0.2, b.ridge, -2.5), shade(0x6a635c, 0.9), n);
      const count = Math.min(7, Math.floor(L / 2.6)); for (let s = 0; s < Math.min(3, storeys); s++) for (let w = 0; w < count; w++) { const u = (w + 0.5) / count, half = (shop && !s ? 0.95 : 0.45) / L, y = s * 3.4 + (shop && !s ? 0.5 : 1), on = night > 0.4 && (w * 7 + s * 5 + (b.id & 7)) % 3 === 0; wall(u - half - 0.07 / L, u + half + 0.07 / L, y - 0.07, y + 1.57, 0.03, shade(0xe6e2d6, k)); wall(u - half, u + half, y, y + 1.5, 0.05, on ? dim(0xf2cf8a, 0.9) : shade(0x46545f, 0.8 + (w % 2) * 0.2)); }
      if (shop && L > 4) wall(0.04, 0.96, 2.75, 3.25, 0.08, shade([0x7a2f2b, 0x2f5a41, 0x27415f, 0xc9a24c][(b.id ?? 0) & 3], k));
    });
  }
  const t = world.trees; if (t?.length && world.treesNear) for (const i of world.treesNear(ex, ez, 42).slice(0, 26)) { const [x, z] = at(t[i * 5], t[i * 5 + 1]); if (round ? Math.abs(x) < A / 2 + 2 && Math.abs(z) < B / 2 + 2 : z > z0 - 2.2) continue; const h = t[i * 5 + 2] || 7, r = Math.min(4, t[i * 5 + 3] || 2.4); over.beam([x, -0.1, z], [x, h * 0.45, z], 0.16, 0.12, shade(0x6b5a48), 5); over.ball(x, h * 0.66, z, r, h * 0.36, r, shade([0x5f7a3c, 0x6f8a44, 0x55703a][i % 3]), 7, 4); }
}
