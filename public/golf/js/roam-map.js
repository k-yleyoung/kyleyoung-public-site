// Free-roam atlas. Draw the georeferenced background in squares as they come into view, then copy, turn and label the local view.
import { bridgeFrame } from './bridge.js';
import { CIVIC_MAP } from './civic-data.js';
import { fieldRing, hasChillicotheCivicMap, trackLoop } from './civic-geometry.js';
import { MapSheet } from './map-sheet.js';
import { museumCampusWalks } from './museum-campus.js';

// Pixels per metre at the finest detail.
export const MAP_PX = globalThis.matchMedia?.('(pointer: coarse)').matches ? .50 : .60;
const OUTSIDE = '#192b2a';
const LAND = {
  field: '#53674b', wood: '#284d41', meadow: '#45644c', park: '#355f4d', cemetery: '#426052',
  golf: '#496e50', civic: '#515953', recreation: '#466c54', pitch: '#53836b',
  playground: '#928e70', parking: '#58605a', waterpark: '#547977',
};
const LAYERS = ['field', 'wood', 'meadow', 'golf', 'cemetery', 'park', 'civic', 'recreation', 'pitch', 'playground', 'parking', 'waterpark'];
const STREETS = [
  ['#364a43', '#748078', .55],
  ['#344442', '#a0a89b', .64],
  ['#3b4742', '#b6b5a0', .71],
  ['#453c2a', '#dfc58a', .76],
];
const LANDMARKS = [
  ['Simpson Park', 'Simpson Park'],
  ['Chilli Bay Waterpark', 'Chilli Bay'],
  ['Jerry Litton Memorial Stadium', 'Litton Stadium'],
  ['Chillicothe High School', 'High School'],
  ['Hedrick Medical Center', 'Hedrick Medical'],
  ['Edgewood Cemetery', 'Edgewood Cemetery'],
  ['Old Stadium', 'Old Litton Stadium'],
  ['Chillicothe Country Club', 'Country Club'],
  ['Green Hills Golf Course', 'Green Hills'],
  ['Daryl Danner Memorial Park', 'Danner Park'],
];
const LOCAL_ROADS = new Map([
  ['North Washington Street', 'US 65'],
  ['Country Club Drive', 'Country Club Dr'],
  ['Hornet Road', 'Hornet Rd'],
  ['Park Lane', 'Park Ln'],
  ['Fairway Street', 'Fairway St'],
  ['Brennan Drive', 'Brennan Dr'],
  ['Dickinson Street', 'Dickinson St'],
  ['Litton Road', 'Litton Rd'],
  ['West Mohawk Road', 'W Mohawk Rd'],
  ['Liv 230', 'W Mohawk Rd'],
  ['Morningside Drive', 'Morningside Dr'],
  ['Hickory Drive', 'Hickory Dr'],
  ['Forest Drive', 'Forest Dr'],
  ['Irving Avenue', 'Irving Ave'],
  ['McNally Street', 'McNally St'],
]);
const clamp = (n, lo, hi) => Math.max(lo, Math.min(n, hi));

export function mapPoint(dx, dz, yaw, scale, center) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return [center + scale * (dx * c + dz * s), center + scale * (dz * c - dx * s)];
}

export function mapRoadRank(kind) {
  if (/^(motorway|trunk|primary)/.test(kind)) return 3;
  if (/^(secondary|tertiary)/.test(kind)) return 2;
  if (kind === 'service') return 0;
  return 1;
}

/**
 * The ground at every x of `xs` and z of `zs`, row after row. A million calls of heightAt held a phone up for 0.4 s, so
 * the samples that are nodes of the outer height grid are read from it. The golf course has a finer grid; there, on
 * bridges and where a site has reshaped the ground (world.reshaped), the world answers.
 */
export function reliefHeights(world, xs, zs) {
  const out = new Float32Array(xs.length * zs.length), { min, scale, inner: n, outer: g } = world.course?.height ?? {};
  if (!world.heights || !g || world._heightTiles) { zs.forEach((z, j) => xs.forEach((x, i) => { out[j * xs.length + i] = world.heightAt(x, z); })); return out; }
  const node = (v, count) => Number.isInteger(v) && v >= 0 && v < count ? v : -1;
  const columns = Int32Array.from(xs, x => node((x - g.x0) / g.cell, g.w)), { heights } = world;
  const boxes = [[n.x0, n.z0, n.x0 + (n.w - 1) * n.cell, n.z0 + (n.h - 1) * n.cell], ...world.reshaped ?? [],
    ...(world.course.drivableBridges ?? []).map(bridge => bridgeFrame(bridge).box)];
  zs.forEach((z, j) => {
    const near = boxes.filter(b => z >= b[1] && z <= b[3]), row = node((z - g.z0) / g.cell, g.h), start = g.offset + row * g.w;
    for (let i = 0, k = j * xs.length; i < xs.length; i++, k++) {
      const x = xs[i];
      out[k] = row < 0 || columns[i] < 0 || near.length && near.some(b => x >= b[0] && x <= b[2])
        ? world.heightAt(x, z) : min + scale * heights[start + columns[i]];
    }
  });
  return out;
}

function relief(bounds, world, makeCanvas) {
  const w = Math.ceil((bounds.maxX - bounds.minX) / 8);
  const h = Math.ceil((bounds.maxZ - bounds.minZ) / 8);
  const low = makeCanvas(w, h);
  const lg = low.getContext('2d');
  const data = lg.createImageData(w, h), pixels = data.data;
  const heights = reliefHeights(world, Array.from({ length: w }, (_, i) => bounds.minX + (bounds.maxX - bounds.minX) * (i + .5) / w),
    Array.from({ length: h }, (_, j) => bounds.minZ + (bounds.maxZ - bounds.minZ) * (j + .5) / h));
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const k = j * w + i;
    const dx = heights[j * w + Math.max(i - 1, 0)] - heights[j * w + Math.min(i + 1, w - 1)];
    const dz = heights[Math.max(j - 1, 0) * w + i] - heights[Math.min(j + 1, h - 1) * w + i];
    const tone = clamp((dx + .7 * dz) * 2, -15, 18) + clamp((heights[k] - 240) * .18, -6, 8);
    pixels[4 * k] = 48 + tone; pixels[4 * k + 1] = 73 + tone; pixels[4 * k + 2] = 65 + tone; pixels[4 * k + 3] = 255;
  }
  lg.putImageData(data, 0, 0);
  return low;
}

function defaultCanvas(w, h) {
  return Object.assign(document.createElement('canvas'), { width: w, height: h });
}

/** The whole city map, drawn in squares where something looks at it (map-sheet.js). */
export const drawWorldMap = (course, world, makeCanvas = defaultCanvas) => new MapSheet({
  course, makeCanvas, scale: MAP_PX, paint: paintMap, trees: world?.trees,
  relief: world && (() => relief(course.bounds, world, makeCanvas)),
});

/** Paint the part of the map inside `area` (map pixels); `g` already carries the square's scale and position. Pauses at every `yield` (map-sheet.js). */
function* paintMap(g, sheet, area) {
  const { course, boxes, trees: t } = sheet, b = course.bounds;
  if (sheet.relief) {
    g.imageSmoothingEnabled = true;
    g.drawImage(sheet.relief, 0, 0, sheet.width, sheet.height);
  } else {
    g.fillStyle = '#324c42';
    g.fillRect(0, 0, sheet.width, sheet.height);
  }
  const margin = 20; // metres: wider than half of any line drawn below
  const west = area[0] / MAP_PX + b.minX - margin, north = area[1] / MAP_PX + b.minZ - margin;
  const east = area[2] / MAP_PX + b.minX + margin, south = area[3] / MAP_PX + b.minZ + margin;
  function outside(pts) {
    let box = boxes.get(pts);
    if (!box) {
      box = [Infinity, Infinity, -Infinity, -Infinity];
      for (const [x, z] of pts) {
        if (x < box[0]) box[0] = x; if (z < box[1]) box[1] = z;
        if (x > box[2]) box[2] = x; if (z > box[3]) box[3] = z;
      }
      boxes.set(pts, box);
    }
    return box[0] > east || box[1] > south || box[2] < west || box[3] < north;
  }
  const point = ([x, z]) => [(x - b.minX) * MAP_PX, (z - b.minZ) * MAP_PX];
  function append(pts, close) {
    const [x, y] = point(pts[0]);
    g.moveTo(x, y);
    for (let i = 1; i < pts.length; ++i) g.lineTo(...point(pts[i]));
    if (close) g.closePath();
  }
  function fill(polys, color, edge) {
    g.fillStyle = color;
    g.strokeStyle = edge ?? color;
    if (edge) g.lineWidth = .55;
    for (const pts of polys ?? []) {
      if (!pts || pts.length < 3 || outside(pts)) continue;
      g.beginPath();
      append(pts, true);
      g.fill();
      if (edge) g.stroke();
    }
  }
  function stroke(pts, color, metres) {
    if (!pts || pts.length < 2 || outside(pts)) return;
    g.beginPath();
    append(pts, false);
    g.strokeStyle = color;
    g.lineWidth = metres * MAP_PX;
    g.stroke();
  }

  const f = course.features ?? {};
  const civic = hasChillicotheCivicMap(course);
  g.lineCap = 'round';
  g.lineJoin = 'round';
  if (civic) {
    g.globalAlpha = .72;
    for (const kind of LAYERS) {
      fill(CIVIC_MAP.areas.filter((a) => a[1] === kind).map((a) => a[2]), LAND[kind]);
      yield;
    }
    g.globalAlpha = 1;
  }
  fill([course.boundary].filter(Boolean), '#426a4d', '#4c7657');
  yield;
  fill(f.golfArea, LAND.golf, '#4c7657');
  yield;
  fill(f.park, LAND.park, '#54836c');
  yield;
  fill(f.wood, LAND.wood);
  yield;
  fill(f.pitch, LAND.pitch, '#9aac8b');
  yield;
  fill(f.fairway, '#648d57');
  yield;
  fill(f.fringe, '#75a067');
  yield;
  fill(f.tee, '#8aa971');
  yield;
  fill(f.green, '#9ab97b');
  yield;
  fill(f.bunker, '#d2be91');
  yield;
  fill(f.rangePad, '#a9a59a');
  yield;
  fill(f.paved, '#72756a');
  yield;
  fill(f.forecourt, '#72756a');
  yield;
  fill(f.parking, '#64685e');
  yield;
  fill(f.tennis, '#67836d', '#9aac8b');
  yield;

  // Actual tree crowns add local wayfinding context without burying the roads.
  if (t) {
    g.beginPath();
    for (let i = 0; i < t.length; i += 5) {
      if (i % 10000 === 0) yield;
      if (t[i] < west || t[i] > east || t[i + 1] < north || t[i + 1] > south) continue;
      const [x, z] = point([t[i], t[i + 1]]);
      const r = clamp(t[i + 3] * MAP_PX * .67, .55, 3.8);
      g.moveTo(x + r, z);
      g.arc(x, z, r, 0, Math.PI * 2);
    }
    g.fillStyle = 'rgba(17,49,40,.32)';
    g.fill();
  }

  if (civic) {
    const { field, track, sprintRunout: { x: [x0, x1], z: [z0, z1] } } = CIVIC_MAP.northStadium;
    fill([[[x0,z0],[x1,z0],[x1,z1],[x0,z1]]], '#ad7264');
    for (const [rings, c] of [
      [CIVIC_MAP.oldTrack, '#545e5a'],
      [[trackLoop(track, track.outerRadius, 4.2), trackLoop(track, track.innerRadius, 4.2)], '#ad7264'],
    ]) {
      g.beginPath();
      for (const ring of rings) append(ring, true);
      g.fillStyle = c;
      g.fill('evenodd');
    }
    fill([fieldRing(field)], '#73a17a', '#a7bf99');
    fill([CIVIC_MAP.simpsonDiamond.infield], '#c3aa80', '#e0c69f');
  }
  if (course.parkSurfaces?.pickleball?.apron) {
    const { apron, width, length, centers } = course.parkSurfaces.pickleball;
    fill([apron], '#796761');
    fill(centers.map(([x, z]) => [
      [x - width / 2, z - length / 2], [x + width / 2, z - length / 2],
      [x + width / 2, z + length / 2], [x - width / 2, z + length / 2],
    ]), '#ad897d', '#e0c8b1');
    if (course.parkSurfaces.volleyball) fill([course.parkSurfaces.volleyball], '#bda987');
  }

  for (const pts of f.path ?? []) stroke(pts, '#a6a88a', 1.8);
  for (const pts of f.footpath ?? []) stroke(pts, '#bfd1a6', 2.4);
  if (civic) {
    for (const [w, pts] of CIVIC_MAP.gardenWalks) stroke(pts, '#bfd1a6', Math.max(w, 2.1));
    sheet.walks ??= (course.buildings ?? []).flatMap(museumCampusWalks); // one building has any: not looked for again in each square
    for (const walk of sheet.walks) stroke(walk.path, '#d2cfb7', 1.55);
    yield;
  }

  if (course.water?.length) {
    fill(course.water.filter((d) => d.kind !== 'pool').map((d) => d.poly), '#397382', '#75a3a3');
    fill(course.water.filter((d) => d.kind === 'pool').map((d) => d.poly), '#60b3c0', '#9bd6cd');
  } else {
    fill(f.water, '#397382', '#75a3a3');
    fill(f.pool, '#60b3c0', '#9bd6cd');
  }

  // Chillicothe Municipal Airport (airport-ground-map.js): turf strip, taxiways, aprons and runway 14/32 with its stripe.
  const air = course.airportMap;
  if (air) {
    fill(air.turf.map((t) => t.poly), '#5f7f55', '#7f9d6c');
    for (const t of air.taxiways) stroke(t.pts, '#4b4f49', t.width + 3);
    for (const t of air.taxiways) stroke(t.pts, '#9b9c90', t.width);
    fill(air.aprons.map((a) => a.poly), '#a3a397', '#5d6159');
    fill(air.runways.map((r) => r.poly), '#c8c5b6', '#4d5049');
    g.save();
    g.setLineDash([18 * MAP_PX, 14 * MAP_PX]);
    for (const r of air.runways) stroke(r.centre, '#f4f1e4', 1.4);
    g.restore();
  }

  const roads = Array.from({ length: STREETS.length }, () => []);
  for (const r of course.roads ?? []) roads[mapRoadRank(r.kind)].push(r);
  yield;
  let n = 0;
  for (const [rank, rows] of roads.entries()) {
    const [edge, fill, k] = STREETS[rank];
    for (const r of rows) { stroke(r.pts, edge, (r.width ?? 5) * k + 1.9); if (++n % 200 === 0) yield; }
    for (const r of rows) { stroke(r.pts, fill, (r.width ?? 5) * k); if (++n % 200 === 0) yield; }
  }
  for (const bd of course.buildings ?? []) {
    let color = '#9b9f90';
    if (bd.kind === 'clubhouse' || bd.venue === 'museum' || bd.venue === 'youth library') color = '#ead7aa';
    else if (bd.kind === 'house') color = '#a9aba0';
    else if (!['garage', 'shed'].includes(bd.kind)) color = '#c2b9a4';
    fill([bd.poly], color, '#59665b');
    if (++n % 200 === 0) yield;
  }
  if (air) fill(air.buildings.map((b) => b.poly), '#c2b9a4', '#59665b');
}

export function collectMapLabels(course) {
  const stations = LANDMARKS.flatMap(([name, text]) => {
    const p = course.places?.find((a) => a.name === name);
    return Array.isArray(p?.pos) ? [{ pos: p.pos, text }] : [];
  });
  if (course.airportMap) stations.push({ pos: course.airportMap.label, text: course.airportMap.short });
  if (!hasChillicotheCivicMap(course)) return stations;
  for (const b of course.buildings ?? []) {
    if (b.venue && b.door) stations.push({ pos: b.door.slice(0, 2),
      text: b.venue === 'museum' ? 'Grand River Museum' : b.venue === 'youth library' ? 'Youth Library'
        : b.venueName || b.venue[0].toUpperCase() + b.venue.slice(1) });
  }
  const seen = new Map();
  for (const road of course.roads ?? []) {
    const text = LOCAL_ROADS.get(road.name);
    if (!text || !road.pts?.length || (text === 'US 65' && mapRoadRank(road.kind) !== 3)) continue;
    // Place an occasional road name on a real segment vertex (never the centroid of a bend).
    const pos = road.pts[Math.floor(road.pts.length / 2)];
    const prior = seen.get(text) ?? [];
    if (prior.some((p) => Math.hypot(p[0]-pos[0], p[1]-pos[1]) < 94)) continue;
    prior.push(pos);
    seen.set(text, prior);
    stations.push({ text, pos, road: true });
  }
  return stations;
}

/** Reserve the player and compass, then fit near points and direction rings without overlaps. */
export function layoutMapMarks(marks, x, z, yaw, R, k, box = null) {
  // The radar is a rounded rectangle, so the placement helper takes either the older circle (R only)
  // or a rectangular box measured from the canvas centre.
  const cx = box?.cx ?? R;
  const cy = box?.cy ?? R;
  const hw = box?.hw ?? R;
  const hh = box?.hh ?? R;
  const sin = Math.sin(yaw), cos = Math.cos(yaw);
  const inside = (px, py, margin = 0) => box
    ? Math.abs(px - cx) <= hw - margin && Math.abs(py - cy) <= hh - margin
    : Math.hypot(px - cx, py - cy) <= hh - margin;
  const border = (px, py, inset) => {
    const dx = px - cx, dy = py - cy;
    if (!box) {
      const d = Math.hypot(dx, dy) || 1;
      return [cx + dx * (hh - inset) / d, cy + dy * (hh - inset) / d];
    }
    const tx = dx ? (hw - inset) / Math.abs(dx) : Infinity;
    const ty = dy ? (hh - inset) / Math.abs(dy) : Infinity;
    const t = Math.min(tx, ty);
    return [cx + dx * t, cy + dy * t];
  };
  // North indicator on the rim in the direction north lies from the player.
  const ndx = -sin, ndy = -cos, northInset = 11, northRadius = 9;
  let north;
  if (box) {
    const tx = ndx ? (hw - northInset) / Math.abs(ndx) : Infinity;
    const ty = ndy ? (hh - northInset) / Math.abs(ndy) : Infinity;
    const t = Math.min(tx, ty);
    north = [cx + ndx * t, cy + ndy * t];
  } else {
    north = [cx + ndx * (hh - northInset), cy + ndy * (hh - northInset)];
  }
  const occupied = [[cx, cy, 10], [...north, northRadius]];
  const result = [];
  const room = (px, py, r) => {
    for (let i = 0; i < occupied.length; i++) {
      const o = occupied[i], dx = o[0] - px, dy = o[1] - py, gap = o[2] + r + .75;
      if (dx * dx + dy * dy < gap * gap) return false;
    }
    return true;
  };
  const items = [];
  for (const m of marks) {
    const mx = m.pos?.[0], mz = m.pos?.[1];
    if (!Number.isFinite(mx) || !Number.isFinite(mz)) continue;
    const dx = mx - x, dz = mz - z, a = cx + k * (dx * cos + dz * sin), b = cy + k * (dz * cos - dx * sin);
    items.push({ m, a, b, d: Math.sqrt((a - cx) ** 2 + (b - cy) ** 2), rank: m.priority ?? 0 });
  }
  items.sort((p, q) => q.rank - p.rank || p.d - q.d);
  const markerRadius = 6.6;
  for (const { m, a, b, d } of items) {
    const destination = m.kind === 'job' && m.priority === 2;
    // Keep the rim marker until the whole destination diamond fits inside the frame.
    const edge = !inside(a, b, destination ? markerRadius + 1 : 1);
    // A turn must stay at the junction. Hide it rather than moving it to
    // another road when it overlaps the driver, compass or destination.
    const turn = m.kind === 'turn';
    if (turn && edge) continue;
    const dot = turn ? 8.5 : m.kind === 'peer' ? 4.5 : edge ? 5.8 : markerRadius;
    const fits = (px, py) => (inside(px, py, dot + 1) && room(px, py, dot) ? [px, py] : null);
    let spot;
    if (edge) {
      const [u, v] = border(a, b, dot + 3);
      spot = fits(u, v) ?? fits(...border(a, b, dot + 18));
      if (!spot && destination) {
        // Both rim positions can fall under N. Keep the active destination on
        // its bearing if possible, or beside N when the player is too close.
        // Compare both bearings at the same radius. Different rim insets make
        // a due-north destination flip sides as the camera crosses north.
        const gap = dot + northRadius + 1, side = a - cx > ndx * d + 1e-6 ? gap : -gap;
        spot = fits(...border(a, b, northInset + gap)) ?? fits(north[0] + side, v) ?? fits(north[0] - side, v);
      }
    } else {
      spot = fits(a, b);
      if (!spot && !turn && m.priority) {
        const shift = 20;
        spot = fits(a + shift, b) ?? fits(a, b - shift) ?? fits(a - shift, b) ?? fits(a, b + shift);
        if (!spot && destination) {
          // Between N and the player on a small radar, only a diagonal shift may fit.
          const d = shift * Math.SQRT1_2;
          spot = fits(a + d, b - d) ?? fits(a - d, b - d) ?? fits(a - d, b + d) ?? fits(a + d, b + d);
        }
      }
    }
    // A shift around the driver can point away from a nearby destination.
    if (destination && spot && (spot[0] - cx) * (a - cx) + (spot[1] - cy) * (b - cy) < 0) spot = null;
    if (!spot && destination) {
      // Tight corners can leave no room horizontally or vertically beside N.
      // Search outward from the requested bearing, staying in its half of the map.
      const angle = Math.atan2(b - cy, a - cx);
      for (let step = 1; !spot && step <= 12; step++) {
        for (const sign of [-1, 1]) {
          const t = angle + sign * step * Math.PI / 36;
          spot = fits(...border(cx + Math.cos(t), cy + Math.sin(t), dot + 2));
          if (spot) break;
        }
      }
    }
    if (!spot) continue;
    occupied.push([...spot, dot]);
    result.push({ ...m, spot, edge, dot });
  }
  return { north, occupied, result };
}

/**
 * The city map's radar palette, painted into a finished picture once: nearly grey, a little darker, more contrast.
 * A CSS filter on the element gives the same look, but the browser then works it out again for every frame of the
 * game, and it greys the route, the police lights and the other players along with the ground.
 */
export function greyMap(g, width, height) {
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  for (const [mode, alpha, colour] of [['saturation', .9, '#808080'], ['multiply', 1, '#e6e6e6'], ['difference', 1, '#0a0a0a']]) {
    g.globalCompositeOperation = mode;
    g.globalAlpha = alpha;
    g.fillStyle = colour;
    g.fillRect(0, 0, width, height);
  }
  g.restore();
}

const AHEAD_S = 3; // seconds before a tile runs out that the next one's ground is painted
/** Pixels a metre of a tile: the coarsest step (each 0.7 of the one before) that is still at least as fine as the screen. */
function scaleFor(want) {
  let scale = MAP_PX;
  while (scale * Math.SQRT1_2 >= want) scale *= Math.SQRT1_2;
  return scale;
}
const SPREAD = Math.SQRT2 * 1.3; // how far a tile reaches past the radar's corners, in radar half-diagonals
const LABEL_FONT = '600 11.5px "Avenir Next Condensed","Roboto Condensed", "Arial Narrow", system-ui, sans-serif';
const FRAME_FONT = '700 10px "Avenir Next Condensed","Roboto Condensed", "Arial Narrow", sans-serif';

/**
 * The radar. Its still parts are drawn once and reused: a grey north-up tile of the ground around the player, the
 * frame, the names and the markers. A tick then only copies pictures and strokes the route.
 */
export class Radar {
  constructor(base, bounds, { makeCanvas = defaultCanvas, makePath = () => new Path2D(), now = () => performance.now() } = {}) {
    Object.assign(this, { base, bounds, makeCanvas, makePath, now });
    this.was = null; // {x, z, k, at}: the last tick, for where the next tile will be
    this.tile = null; // {canvas, side, scale: pixels per metre, x, z: its centre, half: metres to its edge}
    this.sprites = new Map();
    this.routes = new WeakMap();
    this.ratio = 0;
    this.drawn = { tiles: 0, sprites: 0 };
  }

  serves(t, x, z, want, need, side) {
    return !!t && t.side === side && Math.max(Math.abs(x - t.x), Math.abs(z - t.z)) + need <= t.half
      && (t.scale === MAP_PX || t.scale >= want * .95) && t.scale <= Math.max(want * 2.1, MAP_PX / 8);
  }

  /** Will this tile still do in a few seconds, at this speed? If not, the map paints the ground of the next one now, bit by bit. */
  ahead(x, z, k, reach, ratio, side) {
    const { was } = this, at = this.now(), dt = was ? (at - was.at) / 1000 : 0;
    this.was = { x, z, k, at };
    if (!(dt > 0 && dt < 1) || Math.hypot(x - was.x, z - was.z) > 30) return;
    const s = AHEAD_S / dt, ax = x + (x - was.x) * s, az = z + (z - was.z) * s, ak = Math.max(k * .6, Math.min(k * 1.6, k + (k - was.k) * s));
    if (this.serves(this.tile, ax, az, ak * ratio, reach / ak, side)) return;
    const scale = scaleFor(ak * ratio), half = side / 2 / scale, b = this.bounds;
    this.base.prepare?.((Math.min(x, ax) - half - b.minX) * MAP_PX, (Math.min(z, az) - half - b.minZ) * MAP_PX,
      (Math.max(x, ax) + half - b.minX) * MAP_PX, (Math.max(z, az) + half - b.minZ) * MAP_PX, scale / MAP_PX);
  }

  /** The ground around (x, z). `reach` is CSS pixels from the radar's centre to its corner, `k` CSS pixels a metre. */
  ground(x, z, k, reach, ratio) {
    const side = Math.ceil(2 * reach * ratio * SPREAD), want = k * ratio, need = reach / k;
    const t = this.tile;
    this.ahead(x, z, k, reach, ratio, side);
    if (this.serves(t, x, z, want, need, side)) return t;
    const scale = scaleFor(want);
    const canvas = t?.canvas ?? this.makeCanvas(side, side);
    if (canvas.width !== side) canvas.width = canvas.height = side;
    const g = canvas.getContext('2d', { alpha: false });
    const half = side / 2 / scale, b = this.bounds, q = scale / MAP_PX;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = OUTSIDE;
    g.fillRect(0, 0, side, side);
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = 'high';
    this.base.draw(g, -(x - half - b.minX) * scale, -(z - half - b.minZ) * scale, q); // only the squares under the tile
    greyMap(g, side, side);
    this.drawn.tiles += 1;
    this.tile = { canvas, side, scale, x, z, half };
    return this.tile;
  }

  /** A small picture drawn once: `w` by `h` CSS pixels around its own centre. */
  sprite(key, w, h, paint) {
    let s = this.sprites.get(key);
    if (s) return s;
    if (this.sprites.size > 240) this.sprites.clear();
    const canvas = this.makeCanvas(Math.ceil(w * this.ratio), Math.ceil(h * this.ratio));
    const g = canvas.getContext('2d');
    g.setTransform(this.ratio, 0, 0, this.ratio, canvas.width / 2, canvas.height / 2);
    paint(g);
    s = { canvas, w: canvas.width / this.ratio, h: canvas.height / this.ratio };
    this.sprites.set(key, s);
    this.drawn.sprites += 1;
    return s;
  }

  /** The part of a route on the tile, in metres from the tile's centre. */
  path(points, tile) {
    const old = this.routes.get(points);
    if (old && old.tile === tile) return old.path;
    const path = this.makePath(), lim = tile.half;
    let pen = false;
    for (let i = 1; i < points.length; i++) {
      const ax = points[i - 1][0] - tile.x, az = points[i - 1][1] - tile.z, bx = points[i][0] - tile.x, bz = points[i][1] - tile.z;
      if (Math.min(ax, bx) > lim || Math.max(ax, bx) < -lim || Math.min(az, bz) > lim || Math.max(az, bz) < -lim) { pen = false; continue; }
      if (!pen) path.moveTo(ax, az);
      path.lineTo(bx, bz);
      pen = true;
    }
    this.routes.set(points, { tile, path });
    return path;
  }

  label(g, text, road) {
    const key = `${road ? 'r' : 'p'}:${text}`;
    let s = this.sprites.get(key);
    if (!s) {
      g.font = LABEL_FONT;
      s = this.sprite(key, Math.ceil(g.measureText(text).width) + 8, 18, (c) => {
        c.font = LABEL_FONT;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.lineJoin = 'round';
        c.lineWidth = 3.4;
        c.strokeStyle = 'rgba(0,0,0,.92)';
        c.strokeText(text, 0, 0);
        c.fillStyle = road ? '#e9e9e3' : '#ffffff';
        c.fillText(text, 0, 0);
      });
    }
    return s;
  }

  marker(m) {
    const colour = m.colour ?? (m.kind === 'golf' ? '#ffffff' : '#e8e8e2');
    const mark = m.mark ?? (m.kind === 'golf' ? 'G' : 'H'), diamond = m.kind === 'job' || m.kind === 'peer';
    return this.sprite(`m:${diamond ? 'd' : 'o'}${m.edge ? 'e' : ''}${m.dot}${colour}${mark}`, 22, 22, (c) => {
      c.fillStyle = m.edge ? '#18191b' : colour;
      c.strokeStyle = m.edge ? colour : '#111214';
      c.lineWidth = m.edge ? 1.3 : 1.1;
      c.beginPath();
      if (diamond) {
        const r = m.dot + 0.5;
        c.moveTo(0, -r); c.lineTo(r, 0); c.lineTo(0, r); c.lineTo(-r, 0); c.closePath();
      } else c.arc(0, 0, m.dot, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      c.fillStyle = m.edge ? colour : '#111214';
      c.font = `800 ${m.edge ? 8.5 : 9.5}px ui-monospace, monospace`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(mark, 0, .4);
    });
  }

  draw(canvas, marks, labels, x, z, heading, yaw, radius, route = null, navigation = null, routeColour = '#f7cf78', size = null) {
    const ratio = Math.min(globalThis.devicePixelRatio || 1, 2);
    if (ratio !== this.ratio) { this.ratio = ratio; this.sprites.clear(); }
    // `size` spares the page a layout: asking an element for its width can make the browser work the page out again.
    const W = size?.[0] || canvas.clientWidth || 216, H = size?.[1] || canvas.clientHeight || W;
    const width = Math.round(W * ratio), height = Math.round(H * ratio);
    if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
    const g = this.context?.canvas === canvas ? this.context : (this.context = canvas.getContext('2d', { alpha: false }));
    this.box = { W, H, px: width / W, py: height / H };
    const cx = W / 2, cy = H / 2, reach = Math.hypot(W, H) / 2;
    const R = Math.min(W, H) / 2, k = R / radius;
    const sin = Math.sin(yaw), cos = Math.cos(yaw), px = width / W, py = height / H;
    const project = (dx, dz) => [cx + k * (dx * cos + dz * sin), cy + k * (dz * cos - dx * sin)];
    const flat = () => g.setTransform(px, 0, 0, py, 0, 0);
    const tile = this.ground(x, z, k, reach, ratio);

    // Metres from the tile's centre, turned with the camera.
    const world = (q, ox = 0, oz = 0) => g.setTransform(px * q * cos, -py * q * sin, px * q * sin, py * q * cos,
      px * (cx + k * (ox * cos + oz * sin)), py * (cy + k * (oz * cos - ox * sin)));
    const ox = tile.x - x, oz = tile.z - z;
    world(k / tile.scale, ox, oz);
    g.imageSmoothingEnabled = true;
    g.drawImage(tile.canvas, -tile.side / 2, -tile.side / 2);

    const trace = (points, access = false) => {
      if (!points || points.length < 2) return;
      const path = this.path(points, tile);
      world(k, ox, oz);
      g.lineJoin = g.lineCap = 'round';
      if (access) g.setLineDash([2.5 / k, 3.5 / k]);
      g.lineWidth = (access ? 3.6 : 6) / k;
      g.strokeStyle = '#1d1d1a';
      g.stroke(path);
      g.lineWidth = (access ? 1.7 : 2.8) / k;
      g.strokeStyle = access && navigation?.access ? '#fff1c7' : routeColour;
      g.stroke(path);
      if (access) g.setLineDash([]);
    };
    if (navigation?.street?.length) {
      trace(navigation.street);
      trace([route[0], navigation.street[0]], true);
      trace(navigation.access ?? [navigation.street.at(-1), route.at(-1)], true);
    } else if (navigation?.access) trace(navigation.access, true);
    else trace(route);

    flat();
    // Whole device pixels keep the letters sharp.
    const put = (s, a, b) => g.drawImage(s.canvas, Math.round((a - s.w / 2) * px) / px, Math.round((b - s.h / 2) * py) / py, s.w, s.h);
    const { north: [nx, ny], occupied, result } = layoutMapMarks(marks, x, z, yaw, R, k, { cx, cy, hw: W / 2 - 5, hh: H / 2 - 5 });
    if (R >= 60) {
      const boxes = [], near = reach / k;
      for (const item of labels) {
        const dx = item.pos[0] - x, dz = item.pos[1] - z;
        if (dx > near || dx < -near || dz > near || dz < -near || (item.road && boxes.some((box) => box[3]))) continue;
        const [a, b] = project(dx, dz);
        if (Math.abs(a - cx) > W / 2 || Math.abs(b - cy) > H / 2 + 20) continue;
        const s = this.label(g, item.text, item.road), half = s.w / 2 - 2;
        const spot = [10, -11, 20, -20].map((d) => b + d).find((at) => {
          if (Math.abs(a - cx) + half > W / 2 - 5 || Math.abs(at - cy) + 7 > H / 2 - 5) return false;
          return occupied.every(([j, l, r]) => Math.abs(j - a) > half + r + 1 || Math.abs(l - at) > r + 7)
            && boxes.every(([j, l, w]) => Math.abs(j - a) > w + half + 2 || Math.abs(l - at) > 14);
        });
        if (spot === undefined) continue;
        put(s, a, spot);
        boxes.push([a, spot, half, item.road]);
        if (boxes.length >= 2) break;
      }
    }

    for (const m of result) {
      if (m.kind !== 'turn') { put(this.marker(m), ...m.spot); continue; }
      const s = this.sprite('turn', 22, 22, (c) => {
        c.fillStyle = '#111214';
        c.strokeStyle = '#ffffff';
        c.lineWidth = 1.4;
        c.beginPath(); c.arc(0, 0, m.dot, 0, Math.PI * 2); c.fill(); c.stroke();
        c.lineWidth = 2.6;
        c.lineCap = c.lineJoin = 'round';
        c.beginPath(); c.moveTo(-4, 2); c.lineTo(0, -3); c.lineTo(4, 2); c.stroke();
      });
      this.turned(g, s, m.spot[0], m.spot[1], m.heading - yaw, px, py);
    }
    this.turned(g, this.sprite('me', 22, 22, (c) => {
      c.fillStyle = '#ffffff';
      c.strokeStyle = '#0b0c0d';
      c.lineWidth = 1.8;
      c.lineJoin = 'round';
      c.beginPath();
      c.moveTo(0, -8.5); c.lineTo(5.3, 6.5); c.lineTo(0, 3.5); c.lineTo(-5.3, 6.5); c.closePath();
      c.stroke(); c.fill();
    }), cx, cy, heading - yaw, px, py);
    flat();

    // A dark outer line and a white rim; the page rounds the corners.
    put(this.sprite(`frame:${W}x${H}`, W, H, (c) => {
      c.strokeStyle = 'rgba(0,0,0,.82)';
      c.lineWidth = 3;
      c.beginPath(); c.roundRect(1.25 - cx, 1.25 - cy, W - 2.5, H - 2.5, 4); c.stroke();
      c.strokeStyle = 'rgba(244,244,238,.9)';
      c.lineWidth = 1.3;
      c.beginPath(); c.roundRect(2.3 - cx, 2.3 - cy, W - 4.6, H - 4.6, 3.5); c.stroke();
    }), cx, cy);
    put(this.sprite('north', 16, 16, (c) => {
      c.fillStyle = '#0f1011';
      c.beginPath(); c.arc(0, 0, 7.5, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#f6f6f0';
      c.font = FRAME_FONT;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('N', 0, .4);
    }), nx, ny);
  }

  /** Copy a sprite turned by `angle` about its centre. */
  turned(g, s, a, b, angle, px, py) {
    const c = Math.cos(angle), n = Math.sin(angle);
    g.setTransform(px * c, py * n, -px * n, py * c, px * a, py * b);
    g.drawImage(s.canvas, -s.w / 2, -s.h / 2, s.w, s.h);
    g.setTransform(px, 0, 0, py, 0, 0);
  }
}

/** A north-up excerpt of the same survey used on the radar. Drawn only when a menu opens or the round changes. */
export function drawMenuMap(canvas, base, course, { position, heading = 0, job, labels = [], holes = null, courseHoles = course.holes, grey = false }) {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (!w || !h) return;
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  const width = Math.round(w * ratio), height = Math.round(h * ratio);
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  const g = canvas.getContext('2d');
  g.setTransform(width / w, 0, 0, height / h, 0, 0);
  let x, z, scale;
  if (holes) {
    const route = courseHoles.flatMap(hole => hole.path);
    const xs = route.map(p => p[0]), zs = route.map(p => p[1]);
    const left = Math.min(...xs), right = Math.max(...xs), north = Math.min(...zs), south = Math.max(...zs);
    x = (left + right) / 2; z = (north + south) / 2;
    scale = Math.min((w - 28) / Math.max(1, right - left), (h - 22) / Math.max(1, south - north));
  } else {
    [x, z] = position;
    scale = w / 460;
  }
  const project = p => [w / 2 + (p[0] - x) * scale, h / 2 + (p[1] - z) * scale];
  g.fillStyle = OUTSIDE;
  g.fillRect(0, 0, w, h);
  const corner = project([course.bounds.minX, course.bounds.minZ]);
  base.draw(g, ...corner, scale / MAP_PX);
  if (grey) greyMap(g, width, height);
  g.lineJoin = g.lineCap = 'round';
  function track(points, color, lineWidth) {
    if (!points?.length) return;
    g.beginPath();
    points.forEach((point, i) => { const [px, py] = project(point); if (i) g.lineTo(px, py); else g.moveTo(px, py); });
    g.strokeStyle = color; g.lineWidth = lineWidth; g.stroke();
  }
  if (holes) {
    for (const hole of holes) {
      track(hole.path, '#22372d', 4); track(hole.path, hole.loop === 1 ? '#f2cc7d' : '#d8eadc', 1.8);
    }
    const greens = holes.filter(hole => hole.loop === 1);
    g.fillStyle = '#f4d18c';
    for (const hole of greens) {
      const [a, b] = project(hole.pin);
      g.beginPath(); g.arc(a, b, 2.2, 0, 2 * Math.PI); g.fill();
    }
    const numbered = [];
    const radius = h < 120 ? 6.2 : 7;
    for (const hole of new Set([greens[0], greens.at(-1), ...greens])) {
      const [a, b] = project(hole.pin);
      if (numbered.some(([x, y]) => Math.hypot(a - x, b - y) < radius * 2 + 1)) continue;
      numbered.push([a, b]);
      g.beginPath(); g.arc(a, b, radius, 0, 2 * Math.PI);
      g.fillStyle = '#f4d18c'; g.fill(); g.lineWidth = 1.3; g.strokeStyle = '#273d31'; g.stroke();
      g.font = h < 120 ? 'bold 9px system-ui' : 'bold 10px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = '#1b2d24'; g.fillText(String(hole.n), a, b);
    }
  } else {
    if (job?.route) { track(job.route, '#27382a', 6); track(job.route, job.colour ?? '#f4cc76', 3); }
    if (job?.pos) {
      const [a, b] = project(job.pos);
      g.beginPath(); g.moveTo(a, b - 7); g.lineTo(a + 7, b); g.lineTo(a, b + 7); g.lineTo(a - 7, b); g.closePath();
      g.fillStyle = job.colour ?? '#ffce71'; g.fill(); g.strokeStyle = '#26362b'; g.lineWidth = 2; g.stroke();
    }
    g.font = '600 11px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const placed = [];
    const names = new Set();
    for (const label of labels) {
      if (names.has(label.text)) continue;
      const [a, b] = project(label.pos), half = g.measureText(label.text).width / 2;
      if (a - half < 16 || a + half > w - 23 || b < 18 || b > h - 14) continue;
      if (Math.abs(a - w / 2) < half + 18 && Math.abs(b - h / 2) < 25) continue;
      if (placed.some(([cx, cy, radius]) => Math.abs(a - cx) < radius + half + 12 && Math.abs(b - cy) < 24)) continue;
      g.lineWidth = 4; g.strokeStyle = '#263d32'; g.strokeText(label.text, a, b);
      g.fillStyle = label.road ? '#efdcaf' : '#fffae7'; g.fillText(label.text, a, b); placed.push([a, b, half]);
      names.add(label.text);
    }
    g.save(); g.translate(w / 2, h / 2); g.rotate(heading);
    g.beginPath(); g.arc(0, 0, 17, 0, Math.PI * 2); g.fillStyle = '#172d24b0'; g.fill();
    g.beginPath(); g.moveTo(0, -13); g.lineTo(8.5, 9); g.lineTo(0, 5.2); g.lineTo(-8.5, 9); g.closePath();
    g.fillStyle = '#fff7da'; g.fill(); g.strokeStyle = '#263d32'; g.lineWidth = 2; g.stroke(); g.restore();
  }
}
