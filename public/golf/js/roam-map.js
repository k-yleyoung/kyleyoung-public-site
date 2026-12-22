// Free-roam atlas. Draw the georeferenced background once, then rotate and label the local view.
import { CIVIC_MAP } from './civic-data.js';
import { fieldRing, hasChillicotheCivicMap, trackLoop } from './civic-geometry.js';
import { museumCampusWalks } from './museum-campus.js';

// Pixels per metre. The whole map is one canvas: on a touch device it stays under the 16.7 million pixels that
// older iPhones allow, and 28 MB smaller.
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

function relief(canvas, bounds, heightAt, makeCanvas) {
  const g = canvas.getContext('2d');
  g.fillStyle = '#324c42';
  g.fillRect(0, 0, canvas.width, canvas.height);
  if (!heightAt) return;
  const w = Math.ceil((bounds.maxX - bounds.minX) / 8);
  const h = Math.ceil((bounds.maxZ - bounds.minZ) / 8);
  const low = makeCanvas(w, h);
  const lg = low.getContext('2d');
  const data = lg.createImageData(w, h);
  const heights = new Float32Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const z = bounds.minZ + (bounds.maxZ - bounds.minZ) * (j + .5) / h;
    const x = bounds.minX + (bounds.maxX - bounds.minX) * (i + .5) / w;
    heights[j * w + i] = heightAt(x, z);
  }
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const k = j * w + i;
    const dx = heights[j * w + Math.max(i - 1, 0)] - heights[j * w + Math.min(i + 1, w - 1)];
    const dz = heights[Math.max(j - 1, 0) * w + i] - heights[Math.min(j + 1, h - 1) * w + i];
    const tone = clamp((dx + .7 * dz) * 2, -15, 18) + clamp((heights[k] - 240) * .18, -6, 8);
    data.data.set([48 + tone, 73 + tone, 65 + tone, 255], 4 * k);
  }
  lg.putImageData(data, 0, 0);
  g.imageSmoothingEnabled = true;
  g.drawImage(low, 0, 0, canvas.width, canvas.height);
}

function defaultCanvas(w, h) {
  return Object.assign(document.createElement('canvas'), { width: w, height: h });
}

export function drawWorldMap(course, world, makeCanvas = defaultCanvas) {
  const b = course.bounds;
  const W = Math.ceil((b.maxX - b.minX) * MAP_PX);
  const H = Math.ceil((b.maxZ - b.minZ) * MAP_PX);
  const canvas = makeCanvas(W, H);
  relief(canvas, b, world && ((x, z) => world.heightAt(x, z)), makeCanvas);
  const g = canvas.getContext('2d');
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
      if (!pts || pts.length < 3) continue;
      g.beginPath();
      append(pts, true);
      g.fill();
      if (edge) g.stroke();
    }
  }
  function stroke(pts, color, metres) {
    if (!pts || pts.length < 2) return;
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
    for (const kind of LAYERS) fill(CIVIC_MAP.areas.filter((a) => a[1] === kind).map((a) => a[2]), LAND[kind]);
    g.globalAlpha = 1;
  }
  fill([course.boundary].filter(Boolean), '#426a4d', '#4c7657');
  fill(f.golfArea, LAND.golf, '#4c7657');
  fill(f.park, LAND.park, '#54836c');
  fill(f.wood, LAND.wood);
  fill(f.pitch, LAND.pitch, '#9aac8b');
  fill(f.fairway, '#648d57');
  fill(f.fringe, '#75a067');
  fill(f.tee, '#8aa971');
  fill(f.green, '#9ab97b');
  fill(f.bunker, '#d2be91');
  fill(f.rangePad, '#a9a59a');
  fill(f.paved, '#72756a');
  fill(f.forecourt, '#72756a');
  fill(f.parking, '#64685e');
  fill(f.tennis, '#67836d', '#9aac8b');

  // Actual tree crowns add local wayfinding context without burying the roads.
  if (world?.trees) {
    const t = world.trees;
    g.beginPath();
    for (let i = 0; i < t.length; i += 5) {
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
    for (const building of course.buildings ?? []) {
      for (const walk of museumCampusWalks(building)) stroke(walk.path, '#d2cfb7', 1.55);
    }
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
  roads.forEach((rows, rank) => {
    const [edge, fill, k] = STREETS[rank];
    for (const r of rows) stroke(r.pts, edge, (r.width ?? 5) * k + 1.9);
    for (const r of rows) stroke(r.pts, fill, (r.width ?? 5) * k);
  });
  for (const bd of course.buildings ?? []) {
    let color = '#9b9f90';
    if (bd.kind === 'clubhouse' || bd.venue === 'museum' || bd.venue === 'youth library') color = '#ead7aa';
    else if (bd.kind === 'house') color = '#a9aba0';
    else if (!['garage', 'shed'].includes(bd.kind)) color = '#c2b9a4';
    fill([bd.poly], color, '#59665b');
  }
  if (air) fill(air.buildings.map((b) => b.poly), '#c2b9a4', '#59665b');
  return canvas;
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
  // GTA V's radar is a rounded rectangle, so the placement helper accepts either the historical
  // circle (R only) or a rectangular box measured from the canvas centre.
  const cx = box?.cx ?? R;
  const cy = box?.cy ?? R;
  const hw = box?.hw ?? R;
  const hh = box?.hh ?? R;
  const sin = Math.sin(yaw), cos = Math.cos(yaw);
  const project = (dx, dz) => [cx + k * (dx * cos + dz * sin), cy + k * (dz * cos - dx * sin)];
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
  const ndx = -sin, ndy = -cos;
  let north;
  if (box) {
    const tx = ndx ? (hw - 11) / Math.abs(ndx) : Infinity;
    const ty = ndy ? (hh - 11) / Math.abs(ndy) : Infinity;
    const t = Math.min(tx, ty);
    north = [cx + ndx * t, cy + ndy * t];
  } else {
    north = [cx + ndx * (hh - 11), cy + ndy * (hh - 11)];
  }
  const occupied = [[cx, cy, 10], [...north, 9]];
  const result = [];
  const room = (px, py, r) => occupied.every(([a, b, d]) => Math.hypot(a - px, b - py) >= d + r + .75);
  const items = marks.filter((m) => Number.isFinite(m.pos?.[0]) && Number.isFinite(m.pos?.[1])).map((m) => {
    const p = project(m.pos[0] - x, m.pos[1] - z);
    return { ...m, p, d: Math.hypot(p[0] - cx, p[1] - cy) };
  }).sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0) || a.d - b.d);
  for (const m of items) {
    const { p: [a, b] } = m;
    const edge = !inside(a, b, 1);
    // A turn must stay at the junction. Hide it rather than moving it to
    // another road when it overlaps the driver, compass or destination.
    const turn = m.kind === 'turn';
    if (turn && edge) continue;
    const dot = turn ? 8.5 : m.kind === 'peer' ? 4.5 : edge ? 5.8 : 6.6;
    const choices = turn ? [[a, b]] : edge
      ? [dot + 3, dot + 18].map((inset) => border(a, b, inset))
      : [[a, b], ...(m.priority ? [[a + 20, b], [a, b - 20], [a - 20, b], [a, b + 20]] : [])];
    const spot = choices.find(([px, py]) => inside(px, py, dot + 1) && room(px, py, dot));
    if (!spot) continue;
    occupied.push([...spot, dot]);
    result.push({ ...m, spot, edge, dot });
  }
  return { north, occupied, result };
}

export function drawMinimap(canvas, base, course, marks, labels, x, z, heading, yaw, radius, route = null, navigation = null, routeColour = '#f7cf78') {
  const pixelRatio = Math.min(globalThis.devicePixelRatio || 1, 2);
  const W = canvas.clientWidth || 216;
  const H = canvas.clientHeight || W;
  const width = Math.round(W * pixelRatio), height = Math.round(H * pixelRatio);
  if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
  const g = canvas.getContext('2d');
  const cx = W / 2, cy = H / 2;
  const R = Math.min(W, H) / 2;
  const k = R / radius;
  const sin = Math.sin(yaw), cos = Math.cos(yaw);
  const project = (dx, dz) => [cx + k * (dx * cos + dz * sin), cy + k * (dz * cos - dx * sin)];
  const b = course.bounds;
  g.setTransform(width / W, 0, 0, height / H, 0, 0);
  g.clearRect(0, 0, W, H);
  g.save();
  g.beginPath();
  g.roundRect(0.75, 0.75, W - 1.5, H - 1.5, 4);
  g.clip();
  g.fillStyle = OUTSIDE;
  g.fillRect(0, 0, W, H);
  g.save();
  g.translate(cx, cy);
  g.rotate(-yaw);
  g.scale(k / MAP_PX, k / MAP_PX);
  g.translate(-(x - b.minX) * MAP_PX, -(z - b.minZ) * MAP_PX);
  g.imageSmoothingEnabled = true;
  g.drawImage(base, 0, 0);
  g.restore();

  function trace(points, access = false) {
    if (!points || points.length < 2) return;
    g.save();
    if (access) g.setLineDash([2.5, 3.5]);
    g.beginPath();
    points.forEach(([px, pz], i) => {
      const [a, b] = project(px - x, pz - z);
      if (i === 0) g.moveTo(a, b); else g.lineTo(a, b);
    });
    g.lineJoin = 'round';
    g.lineCap = 'round';
    g.lineWidth = access ? 3.6 : 6;
    g.strokeStyle = '#1d1d1a';
    g.stroke();
    g.lineWidth = access ? 1.7 : 2.8;
    g.strokeStyle = access && navigation?.access ? '#fff1c7' : routeColour;
    g.stroke();
    g.restore();
  }

  if (navigation?.street?.length) {
    trace(navigation.street);
    trace([route[0], navigation.street[0]], true);
    trace(navigation.access ?? [navigation.street.at(-1), route.at(-1)], true);
  } else if (navigation?.access) trace(navigation.access, true);
  else trace(route);

  const box = { cx, cy, hw: W / 2 - 5, hh: H / 2 - 5 };
  const { north: [nx, ny], occupied, result } = layoutMapMarks(marks, x, z, yaw, R, k, box);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  if (Math.min(W, H) >= 130) {
    const boxes = [];
    g.font = '600 10.5px "Avenir Next Condensed","Roboto Condensed", "Arial Narrow", system-ui, sans-serif';
    g.lineJoin = 'round';
    for (const item of labels) {
      if (item.road && boxes.some((box) => box[3])) continue;
      const [a, b] = project(item.pos[0] - x, item.pos[1] - z);
      if (Math.abs(a - cx) > W / 2 || Math.abs(b - cy) > H / 2 + 20) continue;
      const half = g.measureText(item.text).width / 2 + 2;
      const spot = [10, -11, 20, -20].map((d) => b + d).find((py) => {
        if (Math.abs(a - cx) + half > W / 2 - 5 || Math.abs(py - cy) + 6 > H / 2 - 5) return false;
        return occupied.every(([j, l, r]) => Math.abs(j - a) > half + r + 1 || Math.abs(l - py) > r + 6)
          && boxes.every(([j, l, w]) => Math.abs(j - a) > w + half + 2 || Math.abs(l - py) > 13);
      });
      if (spot === undefined) continue;
      g.strokeStyle = 'rgba(0,0,0,.92)';
      g.lineWidth = 3.3;
      g.strokeText(item.text, a, spot);
      g.fillStyle = item.road ? '#e9e9e3' : '#ffffff';
      g.fillText(item.text, a, spot);
      boxes.push([a, spot, half, item.road]);
      if (boxes.length >= 2) break;
    }
  }

  for (const m of result) {
    const [a, b] = m.spot;
    if (m.kind === 'turn') {
      g.save();
      g.translate(a, b);
      g.rotate(m.heading - yaw);
      g.fillStyle = '#111214';
      g.strokeStyle = '#ffffff';
      g.lineWidth = 1.4;
      g.beginPath(); g.arc(0, 0, m.dot, 0, Math.PI * 2); g.fill(); g.stroke();
      g.lineWidth = 2.6;
      g.lineCap = g.lineJoin = 'round';
      g.beginPath(); g.moveTo(-4, 2); g.lineTo(0, -3); g.lineTo(4, 2); g.stroke();
      g.restore();
      continue;
    }
    const color = m.colour ?? (m.kind === 'golf' ? '#ffffff' : '#e8e8e2');
    g.fillStyle = m.edge ? '#18191b' : color;
    g.strokeStyle = m.edge ? color : '#111214';
    g.lineWidth = m.edge ? 1.2 : 1.1;
    g.beginPath();
    if (m.kind === 'job' || m.kind === 'peer') {
      const r = m.dot + 0.5;
      g.moveTo(a, b - r); g.lineTo(a + r, b); g.lineTo(a, b + r); g.lineTo(a - r, b); g.closePath();
    } else g.arc(a, b, m.dot, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.fillStyle = m.edge ? color : '#111214';
    g.font = '800 8px ui-monospace, monospace';
    g.fillText(m.mark ?? (m.kind === 'golf' ? 'G' : 'H'), a, b + .35);
  }

  g.save();
  g.translate(cx, cy);
  g.rotate(heading - yaw);
  g.fillStyle = '#ffffff';
  g.strokeStyle = '#0b0c0d';
  g.lineWidth = 1.8;
  g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(0, -8.5); g.lineTo(5.3, 6.5); g.lineTo(0, 3.5); g.lineTo(-5.3, 6.5); g.closePath();
  g.stroke(); g.fill();
  g.restore();
  g.restore();

  // GTA V radar frame: dark outer keyline and white rim, rounded corners.
  g.strokeStyle = 'rgba(0,0,0,.82)';
  g.lineWidth = 3;
  g.beginPath(); g.roundRect(1.25, 1.25, W - 2.5, H - 2.5, 4); g.stroke();
  g.strokeStyle = 'rgba(244,244,238,.9)';
  g.lineWidth = 1.3;
  g.beginPath(); g.roundRect(2.3, 2.3, W - 4.6, H - 4.6, 3.5); g.stroke();
  g.fillStyle = '#0f1011';
  g.beginPath(); g.arc(nx, ny, 7, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#f6f6f0';
  g.font = '700 9px "Avenir Next Condensed","Roboto Condensed", "Arial Narrow", sans-serif';
  g.fillText('N', nx, ny + .3);
}

/** A north-up excerpt of the same survey used on the radar. Drawn only when a menu opens or the round changes. */
export function drawMenuMap(canvas, base, course, { position, heading = 0, job, labels = [], holes = null, courseHoles = course.holes }) {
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
  g.drawImage(base, ...corner, base.width * scale / MAP_PX, base.height * scale / MAP_PX);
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
