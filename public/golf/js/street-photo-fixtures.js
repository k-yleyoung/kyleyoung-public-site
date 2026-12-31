// The roadside of the photographed streets: poles, lamps, signs, hydrants, mailboxes, hoops, fences and low walls,
// from the rows in street-photo-rows.js. Everything goes out as the ordinary items of the street kit, through
// `course.surveyedStreetProps` and the yard features of the house beside it, so it is drawn in the tile's one street
// mesh and breaks, falls and blocks the way the same things do elsewhere. streetscape-photo-fixtures.js calls this
// from its finish(), after the earlier fits it must leave alone.
import { BEAM_INSET } from './dale-yard.js';
import { STREET_BRIDGES, withStreetBridges } from './street-bridges.js';
import { PHOTO_BEDS, withPhotoSheds } from './street-photo-sheds.js';
import { ANN_FENCE, PHOTO_CLEAR, PHOTO_FENCES, PHOTO_HOOPS, PHOTO_HYDRANTS, PHOTO_LAMPS, PHOTO_MAILBOXES, PHOTO_MOVED,
  PHOTO_NAME_POSTS, PHOTO_NO_LAMPS, PHOTO_POLES, PHOTO_SIGNS, PHOTO_SPANS, PHOTO_STOPS, PHOTO_TOWERS, PHOTO_WALLS, PHOTO_YARD, NO_KERB_MAILBOX } from './street-photo-rows.js';

export const PHOTO_SOURCE = 'street-photos';
const SIDE = { N: 0, E: Math.PI / 2, S: Math.PI, W: -Math.PI / 2 };
const AWAY = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] };
const FINISH = { board: undefined, panel: 'panel', picket: 'picket', rail: 'rail', iron: 'iron', wire: 'woven-wire', beam: 'beam' };
const WALL = 0.3;
const SIGN = { 'two-hour': { sign: 'regulatory', text: ['2 HOUR', 'PARKING'] }, 'cross-traffic': { sign: 'regulatory', text: ['CROSS', 'TRAFFIC', 'DOES NOT', 'STOP'] } };

const at = (x, z) => `${x.toFixed(2)},${z.toFixed(2)}`;
// Metres of poles whose wires cross the banks of West Polk Street's railway bridge (street-bridges.js).
const TALL = { '1104.15,1344.27': 12.4, '1036.08,1344.47': 12.6, '1003.38,1355.82': 12.2 };
// A steady 0..1 for a spot: pole heights, tones and leans.
function chance(x, z, k) {
  const v = Math.sin(x * 12.9898 + z * 78.233 + k * 37.719) * 43758.5453;
  return v - Math.floor(v);
}

/**
 * The poles of PHOTO_POLES as items for buildWoodPole (utility-lines.js), each hung on the one it names, plus the
 * lights on them. `standing` holds the surveyed poles already in the course, `runs` the pole lists kept with roads.
 */
export function photoPoles(standing = [], runs = []) {
  const poles = [], lights = [], byPlace = new Map(), links = [];
  for (const [street, side, road, rows, line = {}] of PHOTO_POLES) {
    let last = null;
    for (const [x, z, photo, marks = '', px, pz] of rows) {
      const lean = chance(x, z, 3) * Math.PI * 2, tilt = 0.012 * chance(x, z, 4);
      const [ox, oz] = AWAY[side];
      const pole = { type: 'pole', source: 'utility-lines', survey: PHOTO_SOURCE, id: `sp:pole:${at(x, z)}`, photo, street, road, x, z,
        heading: ox ? 0 : Math.PI / 2, prev: null, profile: 'arm', comm: line.comm ?? true, height: TALL[at(x, z)] ?? (line.height ?? 10.6) + chance(x, z, 1),
        tone: chance(x, z, 2), lean: [Math.cos(lean) * tilt, Math.sin(lean) * tilt], toRoad: [-ox, -oz], ...(line.maxSpan && { maxSpan: line.maxSpan }) };
      if (marks.includes('t')) pole.transformer = true;
      if (marks.includes('p')) pole.profile = 'pin';
      if (marks.includes('b')) Object.assign(pole, { profile: 'low', height: 8 + 0.6 * chance(x, z, 1) });
      poles.push(pole);
      byPlace.set(at(x, z), pole);
      if (px == null) pole.prev = px === null ? null : last;
      else links.push([pole, px, pz]);
      if (marks.includes('l')) {
        lights.push({ type: 'light', source: PHOTO_SOURCE, id: `sp:light:${at(x, z)}`, photo, x, z, mount: 'pole', heading: Math.atan2(-ox, oz) });
      }
      last = pole;
    }
  }
  // A span may end on a pole of an earlier run listed with its road (`utilityPoles`): planStreets draws that one, so
  // only its place, crossarm and wire height are needed here.
  const find = (x, z) => {
    const pole = byPlace.get(at(x, z)) ?? standing.find(p => Math.hypot(p.x - x, p.z - z) < 0.6);
    if (pole) return pole;
    for (const run of runs) {
      const i = run.findIndex(p => Math.hypot(p[0] - x, p[1] - z) < 0.6);
      if (i < 0) continue;
      const a = run[Math.max(0, i - 1)], b = run[Math.min(run.length - 1, i + 1)];
      return { type: 'pole', x: run[i][0], z: run[i][1], heading: Math.atan2(b[0] - a[0], a[1] - b[1]), height: 9.74, profile: 'arm', prev: null };
    }
    return null;
  };
  for (const [pole, x, z] of links) pole.prev = find(x, z);
  for (const [x, z, tx, tz] of PHOTO_SPANS) {
    const pole = find(x, z), to = find(tx, tz);
    if (pole && to && !pole.prev) pole.prev = to;
  }
  // Crossarms stand square to the wires: along the run at each pole, or its only span.
  const next = new Map();
  for (const p of poles) if (p.prev && !next.has(p.prev)) next.set(p.prev, p);
  for (const p of poles) {
    const a = p.prev ?? p, b = next.get(p) ?? p;
    if (a !== b) {
      const straight = a === p || b === p || (p.x - a.x) * (b.x - p.x) + (p.z - a.z) * (b.z - p.z) > 0;
      const [from, to] = straight ? [a, b] : [a, p];
      p.heading = Math.atan2(to.x - from.x, from.z - to.z);
    }
    // A pole on its own branch across the street carries one wire on a top pin.
    if (p.profile !== 'low' && p.prev && !next.has(p) && p.prev.toRoad && p.toRoad[0] * p.prev.toRoad[0] + p.toRoad[1] * p.prev.toRoad[1] < 0) p.profile = 'pin';
  }
  return { poles, lights };
}

/** The transmission line of PHOTO_TOWERS: three pairs of arms on dark poles, each hung on the one before. */
export function photoTowers() {
  const towers = PHOTO_TOWERS.map(([x, z, photo]) => ({ type: 'steel-pole', source: PHOTO_SOURCE, id: `sp:tower:${at(x, z)}`, photo, x, z,
    kind: 'double-davit', height: 18.6 + chance(x, z, 1), colour: '#4a4642', prev: null }));
  towers.forEach((tower, i) => {
    const a = towers[i - 1] ?? tower, b = towers[i + 1] ?? tower;
    tower.prev = towers[i - 1] ?? null;
    tower.heading = Math.atan2(b.x - a.x, a.z - b.z);
    tower.arm = tower.heading + Math.PI / 2;
  });
  return towers;
}

/** Lamps, signs, hydrants, mailboxes and hoops, one item each. */
export function photoFixtures() {
  const out = [];
  const add = (type, x, z, photo, side, extra) => out.push({ type, source: PHOTO_SOURCE, id: `sp:${type}${extra?.sign ? '-' + extra.sign : ''}:${at(x, z)}`,
    photo, x, z, heading: SIDE[side], ...extra });
  for (const [x, z, photo, side, style] of PHOTO_LAMPS) add('light', x, z, photo, side, style === 'lot' ? { form: 'lot' } : style && { style });
  for (const [x, z, photo, side, junction] of PHOTO_STOPS) add('stop-fixture', x, z, photo, side, { junction });
  for (const [x, z, photo, side] of PHOTO_HYDRANTS) add('hydrant', x, z, photo, side);
  for (const [x, z, photo, side] of PHOTO_MAILBOXES) add('mailbox', x, z, photo, side);
  for (const [x, z, photo, side, sign, mph, post = 'u-channel'] of PHOTO_SIGNS) add('road-sign', x, z, photo, side, { sign, post, ...(mph && { mph }), ...SIGN[sign] });
  for (const [x, z, photo, side] of PHOTO_HOOPS) add('park-drive-goal', x, z, photo, side);
  return out;
}

// The surveyed approach ends meet the skew deck on Polk. The road pass fits
// the bridge later. Project its two stations on the same unchanged stretch
// now, on a private road list, so the deck owns all four terminal posts.
function beamJoints(roads) {
  const row = STREET_BRIDGES.find(r => r.road === 550186383 && r.rail === 'beam');
  if (!row || !roads) return [];
  const [deck] = withStreetBridges({ roads: roads.filter(r => r.id === row.road) }, [row]).drivableBridges ?? [];
  if (!deck) return [];
  const dx = deck.b[0] - deck.a[0], dz = deck.b[1] - deck.a[1], length = Math.hypot(dx, dz);
  const joints = [];
  for (const side of [-1, 1]) {
    const nx = -side * dz / length, nz = side * dx / length;
    for (const [x, z] of [deck.a, deck.b]) {
      joints.push({ x: x + nx * (deck.half - BEAM_INSET), z: z + nz * (deck.half - BEAM_INSET), nx, nz });
    }
  }
  return joints;
}

/** Yard features by house id: fences as fence runs, walls as `site-wall` blocks. */
export function photoYards(roads) {
  const yards = new Map();
  const joints = beamJoints(roads);
  const add = (id, feature) => { if (!yards.has(id)) yards.set(id, []); yards.get(id).push(feature); };
  for (const [id, photo, finish, colour, height, x0, z0, x1, z1, lot] of PHOTO_FENCES) {
    const f = { kind: 'board-fence', path: [[x0, z0], [x1, z1]], height, colour, photo, source: PHOTO_SOURCE,
      ...(id === ANN_FENCE.id && { fixedEnds: true }),
      ...(FINISH[finish] && { finish: FINISH[finish] }), ...(lot && { lot: true }) }; // lot: paving-clear.js leaves the yard's paving under it
    if (finish === 'beam') for (const joint of joints) {
      const end = f.path.findIndex(([x, z]) => Math.hypot(x - joint.x, z - joint.z) < .25);
      if (end >= 0) f.joint = { ...joint, end };
    }
    add(id, f);
  }
  for (const [id, photo, material, colour, height, x0, z0, x1, z1, lot] of PHOTO_WALLS) {
    // In lengths of about 3 m, so the top steps down a slope with the ground.
    const l = Math.hypot(x1 - x0, z1 - z0), nx = (z0 - z1) / l * WALL / 2, nz = (x1 - x0) / l * WALL / 2, n = Math.ceil(l / 3.2);
    const on = (t, s) => [x0 + (x1 - x0) * t + nx * s, z0 + (z1 - z0) * t + nz * s];
    for (let i = 0; i < n; i++) {
      add(id, { kind: 'site-wall', poly: [on(i / n, 1), on((i + 1) / n, 1), on((i + 1) / n, -1), on(i / n, -1)],
        height, material, colour, photo, nearOnly: true, source: PHOTO_SOURCE, ...(lot && { lot: true }) });
    }
  }
  for (const [id, photo, kind, x, z, side, w, d, h, colour, material] of PHOTO_YARD) {
    const c = [x, z], own = { photo, source: PHOTO_SOURCE };
    if (kind === 'cart' || kind === 'dumpster') add(id, { kind: 'yard-bin', variant: kind === 'cart' ? 'cart' : undefined, c, ...own });
    else if (kind === 'trampoline') add(id, { kind: 'yard-playset', variant: kind, c, radius: 1.9, ...own });
    else if (kind === 'playset' || kind === 'slide') add(id, { kind: 'yard-playset', ...(kind === 'slide' && { variant: kind }), c, ...own });
    else add(id, { kind: 'street-yard', variant: kind, c, heading: SIDE[side], size: [w, d, h], ...(colour && { colour }), ...(material && { material }), ...own });
  }
  return yards;
}

/** Adds everything to the course. */
export function applyStreetPhotos(course) {
  let props = course.surveyedStreetProps ?? [];
  if (props.some(p => p?.survey === PHOTO_SOURCE)) return;
  // Poles of earlier runs (`utilityPoles`) that a photo from close by shows elsewhere, or not at all.
  const shown = new Map([...PHOTO_MOVED.map(([x, z, tx, tz]) => [at(x, z), [tx, tz]]), ...PHOTO_CLEAR.map(([x, z]) => [at(x, z), null])]);
  for (const road of course.roads ?? []) if (road.utilityPoles?.some(([x, z]) => shown.has(at(x, z)))) {
    road.utilityPoles = road.utilityPoles.flatMap(p => {
      const to = shown.get(at(p[0], p[1]));
      return to === undefined ? [p] : to ? [[...to, ...p.slice(2)]] : [];
    });
  }
  // Also asked by planStreets and the parking lanes for the lamps they space along a lit street: those stand up to 4.7 m from
  // the place on record where the street is wider, or lies elsewhere, than on the road map (street-widths.js, street-lines.js).
  course.noLamps = (x, z, within = 4.8) => PHOTO_NO_LAMPS.some(([px, pz]) => Math.hypot(px - x, pz - z) < within);
  props = props.filter(p => p?.type !== 'light' || !course.noLamps(p.x, p.z, .1));
  const standing = props.filter(p => p?.type === 'pole');
  const { poles, lights } = photoPoles(standing, (course.roads ?? []).map(r => r.utilityPoles).filter(Boolean));
  course.surveyedStreetProps = [...props, ...poles, ...lights, ...photoTowers(), ...photoFixtures()];
  for (const [x, z, , junction] of PHOTO_NAME_POSTS) {
    const road = course.roads.find(r => r.name && (r.a === junction || r.b === junction));
    if (!road) continue;
    road.bladePosts = [...(road.bladePosts ?? [null, null])];
    road.bladePosts[road.a === junction ? 0 : 1] = [x, z];
  }
  course.buildings = withPhotoSheds(course.buildings);
  const yards = photoYards(course.roads), bare = new Set(NO_KERB_MAILBOX.map(([id]) => id));
  course.buildings = course.buildings.map(b => {
    const features = yards.get(b.id), beds = PHOTO_BEDS.filter(([id]) => id === b.id);
    if (!b.fit || !(features || beds.length || bare.has(b.id))) return b;
    // The Ann Street terminals belong to the shed model. Respect a skipped or superseded site fit.
    if (b.id === ANN_FENCE.id && b.industrialSite?.model !== 'star-shed') return b;
    const next = { ...b, fit: { ...b.fit, ...(bare.has(b.id) && { mailbox: false }) } };
    if (beds.length) next.fit.gardenBeds = [...(b.fit.gardenBeds ?? []), ...beds.map(([, photo, cover, poly]) => ({ cover, poly, photo, source: PHOTO_SOURCE }))];
    if (features) {
      next.fit.features = [...(b.fit.features ?? []), ...features];
      const walls = features.filter(f => f.kind === 'site-wall' && f.height >= .35);
      if (walls.length) next.venueSolids = [...(b.venueSolids ?? []), ...walls.map(f => ({ id: b.id, poly: f.poly, top: f.height }))];
    }
    return next;
  });
}
