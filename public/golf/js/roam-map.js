// Free-roam atlas. Draw the georeferenced background once, then rotate and label the local view.
import { CIVIC_MAP } from './civic-data.js';
import { fieldRing, hasChillicotheCivicMap, trackLoop } from './civic-geometry.js';

export const MAP_PX = .60;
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
  fill(f.paved, '#72756a');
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
  }

  if (course.water?.length) {
    fill(course.water.filter((d) => d.kind !== 'pool').map((d) => d.poly), '#397382', '#75a3a3');
    fill(course.water.filter((d) => d.kind === 'pool').map((d) => d.poly), '#60b3c0', '#9bd6cd');
  } else {
    fill(f.water, '#397382', '#75a3a3');
    fill(f.pool, '#60b3c0', '#9bd6cd');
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
    if (bd.kind === 'clubhouse') color = '#ead7aa';
    else if (bd.kind === 'house') color = '#a9aba0';
    else if (!['garage', 'shed'].includes(bd.kind)) color = '#c2b9a4';
    fill([bd.poly], color, '#59665b');
  }
  return canvas;
}

export function collectMapLabels(course) {
  const stations = LANDMARKS.flatMap(([name, text]) => {
    const p = course.places?.find((a) => a.name === name);
    return Array.isArray(p?.pos) ? [{ pos: p.pos, text }] : [];
  });
  if (!hasChillicotheCivicMap(course)) return stations;
  for (const b of course.buildings ?? []) {
    if (b.venue && b.door) stations.push({ pos: b.door.slice(0, 2), text: b.venueName || b.venue[0].toUpperCase() + b.venue.slice(1) });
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
export function layoutMapMarks(marks, x, z, yaw, R, k) {
  const north = mapPoint(0, -1, yaw, R - 11, R);
  const occupied = [[R, R, 10], [...north, 9]];
  const result = [];
  const room = (px, py, r) => occupied.every(([a, b, d]) => Math.hypot(a - px, b - py) >= d + r + .75);
  const items = marks.filter((m) => Number.isFinite(m.pos?.[0]) && Number.isFinite(m.pos?.[1])).map((m) => {
    const p = mapPoint(m.pos[0] - x, m.pos[1] - z, yaw, k, R);
    return { ...m, p, d: Math.hypot(p[0] - R, p[1] - R) };
  }).sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0) || a.d - b.d);
  for (const m of items) {
    const { p: [a, b], d } = m;
    const edge = d > R - 10;
    const choices = edge
      ? [R - 10, R - 27].map((r) => [R + (a - R) * r / d, R + (b - R) * r / d])
      : [[a, b], ...(m.priority ? [[a + 20, b], [a, b - 20], [a - 20, b], [a, b + 20]] : [])];
    const dot = edge ? 5.8 : 6.6;
    const spot = choices.find(([px, py]) => Math.hypot(px - R, py - R) < R - dot && room(px, py, dot));
    if (!spot) continue;
    occupied.push([...spot, dot]);
    result.push({ ...m, spot, edge, dot });
  }
  return { north, occupied, result };
}

export function drawMinimap(canvas, base, course, marks, labels, x, z, heading, yaw, radius, route = null, navigation = null) {
  const pixelRatio = Math.min(globalThis.devicePixelRatio || 1, 2);
  const size = canvas.clientWidth || 168;
  const width = Math.round(size * pixelRatio);
  if (canvas.width !== width || canvas.height !== width) canvas.width = canvas.height = width;
  const g = canvas.getContext('2d');
  const S = size;
  const R = S / 2;
  const k = R / radius;
  const b = course.bounds;
  g.setTransform(width / S, 0, 0, width / S, 0, 0);
  g.clearRect(0, 0, S, S);
  g.save();
  g.beginPath();
  g.arc(R, R, R - 1.4, 0, Math.PI * 2);
  g.clip();
  g.fillStyle = OUTSIDE;
  g.fillRect(0, 0, S, S);
  g.save();
  g.translate(R, R);
  g.rotate(-yaw);
  g.scale(k / MAP_PX, k / MAP_PX);
  g.translate(-(x - b.minX) * MAP_PX, -(z - b.minZ) * MAP_PX);
  g.imageSmoothingEnabled = true;
  g.drawImage(base, 0, 0);
  g.restore();

  function trace(points, access = false) {
    if (!points || points.length < 2) return;
    g.save();
    if (access) g.setLineDash([1.5, 3]);
    g.beginPath();
    points.forEach(([px, pz], i) => {
      const [a, b] = mapPoint(px - x, pz - z, yaw, k, R);
      if (i === 0) g.moveTo(a, b); else g.lineTo(a, b);
    });
    g.lineJoin = 'round';
    g.lineCap = 'round';
    g.lineWidth = access ? 3.6 : 6;
    g.strokeStyle = '#292820';
    g.stroke();
    g.lineWidth = access ? 1.7 : 2.8;
    g.strokeStyle = '#f7cf78';
    g.stroke();
    g.restore();
  }

  if (navigation?.street?.length) {
    trace(navigation.street);
    trace([route[0], navigation.street[0]], true);
    trace([navigation.street.at(-1), route.at(-1)], true);
  } else trace(route);

  const { north: [nx, ny], occupied, result } = layoutMapMarks(marks, x, z, yaw, R, k);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  if (S >= 150) {
    const boxes = [];
    g.font = '650 10.5px system-ui, sans-serif';
    g.lineJoin = 'round';
    for (const item of labels) {
      if (item.road && boxes.some((box) => box[3])) continue;
      const [a, b] = mapPoint(item.pos[0] - x, item.pos[1] - z, yaw, k, R);
      if (Math.abs(a - R) > R || Math.abs(b - R) > R + 20) continue;
      const half = g.measureText(item.text).width / 2 + 2;
      const spot = [10, -11, 20, -20].map((d) => b + d).find((py) => {
        if (Math.hypot(Math.abs(a - R) + half, Math.abs(py - R) + 6) > R - 5) return false;
        return occupied.every(([j, l, r]) => Math.abs(j - a) > half + r + 1 || Math.abs(l - py) > r + 6)
          && boxes.every(([j, l, w]) => Math.abs(j - a) > w + half + 2 || Math.abs(l - py) > 13);
      });
      if (spot === undefined) continue;
      g.strokeStyle = 'rgba(16,34,30,.86)';
      g.lineWidth = 3.1;
      g.strokeText(item.text, a, spot);
      g.fillStyle = item.road ? '#e0ca95' : '#f8f2dd';
      g.fillText(item.text, a, spot);
      boxes.push([a, spot, half, item.road]);
      if (boxes.length >= 2) break;
    }
  }

  for (const m of result) {
    const [a, b] = m.spot;
    const color = m.colour ?? (m.kind === 'golf' ? '#ffe093' : '#a6cedc');
    g.fillStyle = m.edge ? '#273c34' : color;
    g.strokeStyle = m.edge ? color : '#1a2d28';
    g.lineWidth = m.edge ? 1.15 : 1;
    g.beginPath();
    if (m.kind === 'job') {
      const r = m.dot + 0.5;
      g.moveTo(a, b - r); g.lineTo(a + r, b); g.lineTo(a, b + r); g.lineTo(a - r, b); g.closePath();
    } else g.arc(a, b, m.dot, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.fillStyle = m.edge ? color : '#132821';
    g.font = '800 8px ui-monospace, monospace';
    g.fillText(m.mark ?? (m.kind === 'golf' ? 'G' : 'H'), a, b + .35);
  }

  g.save();
  g.translate(R, R);
  g.rotate(heading - yaw);
  g.fillStyle = '#fff9e8';
  g.strokeStyle = '#162923';
  g.lineWidth = 1.7;
  g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(0, -8.5); g.lineTo(5.3, 6.5); g.lineTo(0, 3.5); g.lineTo(-5.3, 6.5); g.closePath();
  g.stroke(); g.fill();
  g.restore();
  g.restore();

  g.strokeStyle = '#172925';
  g.lineWidth = 2.2;
  g.beginPath(); g.arc(R, R, R - 1.4, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = 'rgba(229,224,194,.65)';
  g.lineWidth = .75;
  g.beginPath(); g.arc(R, R, R - 2.6, 0, Math.PI * 2); g.stroke();
  g.fillStyle = '#1c3029';
  g.beginPath(); g.arc(nx, ny, 7, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#ffdf9e';
  g.font = '850 9px system-ui, sans-serif';
  g.fillText('N', nx, ny + .3);
}
