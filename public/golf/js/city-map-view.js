import { drawAirport, airportLabel } from './local-airport.js';
import { CityAerial } from './city-aerial.js';
import { MAP_PX } from './roam-map.js';
import { AtlasGeometry } from './atlas-geometry.js';

export const CATEGORIES = {
  all: { name: 'All places', colour: '#e9cc8b' },
  play: { name: 'Play', colour: '#9ed5d6' },
  auto: { name: 'Cars', colour: '#eab67b' },
  town: { name: 'Town', colour: '#dcb5bc' },
  park: { name: 'Parks', colour: '#b2cfa5' },
};
export const ICONS = {
  pin: 'M12 21s7-6.7 7-12a7 7 0 0 0-14 0c0 5.3 7 12 7 12Z M14 9a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z',
  car: 'M3 15v-5l2-1 2-4h10l2 4 2 1v5H3Z M6 15v3 M18 15v3 M6 11h2 M16 11h2 M6 9h12',
  ball: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z M3 12h18 M12 3v18 M5 6q9 6 0 12 M19 6q-9 6 0 12',
  game: 'M7 7h10q3 0 4 4l1 5q0 4-3 3l-4-3H9l-4 3q-3 1-3-3l1-5q1-4 4-4Z M7 10v5 M4.5 12.5h5 M16 11h.1 M19 13h.1',
  music: 'M8 17V6l12-3v12M8 10l12-3M8 17a3 2.5 0 1 1-6 0 3 2.5 0 1 1 6 0M20 15a3 2.5 0 1 1-6 0 3 2.5 0 1 1 6 0',
  film: 'M3 9h18v11H3Z M3 9l-1-4 18-3 1 4-18 3Z M6 4l3 4 M12 3l3 4',
  bag: 'M5 8h14l1 12H4L5 8Z M9 10V7a3 3 0 0 1 6 0v3',
  cafe: 'M4 9h12v5q0 5-6 5t-6-5V9Z M16 10h2a2.5 2.5 0 0 1 0 5h-2 M3 21h16 M9 3v3 M12 2v3',
  museum: 'M3 9l9-5 9 5H3Z M5 12v6 M10 12v6 M14 12v6 M19 12v6 M3 21h18',
  book: 'M12 6C9 4 6 4 3 5v13c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1Z M12 6v13',
  tree: 'm12 2 6 8h-3l5 7H4l5-7H6l6-8Z M12 17v5',
  home: 'm2 11 10-8 10 8 M5 10v11h14V10 M10 21v-7h4v7',
  case: 'M3 8h18v12H3Z M8 8V5h8v3 M3 12q9 4 18 0 M11 12h2v3h-2Z',
  flag: 'M5 22V3q3-2 7 0t7 0v9q-3 2-7 0t-7 0',
  water: 'M2 12q2-4 5-1t5-1q2-3 5 0t5-1 M2 18q2-4 5-1t5-1q2-3 5 0t5-1',
  search: 'M16 10a6 6 0 1 1-12 0 6 6 0 0 1 12 0Z M15 15l6 6',
  close: 'm6 6 12 12 M18 6 6 18',
  locate:
    'M12 2v3 M12 19v3 M2 12h3 M19 12h3 M19 12a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z M14 12a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z',
  fit: 'M3 9V3h6 M15 3h6v6 M21 15v6h-6 M9 21H3v-6',
  route: 'M4 19h5v-9h10 M15 6l4 4-4 4',
  minus: 'M5 12h14',
  plus: 'M5 12h14 M12 5v14',
  list: 'M8 6h13 M8 12h13 M8 18h13 M3 6h.1 M3 12h.1 M3 18h.1',
  players: 'M14 7a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z M3 20v-2a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v2H3Z M17 5a3 3 0 0 1 0 6 M20 14a4 4 0 0 1 2 4v2',
  plane: 'M12 2q1.4 0 1.4 2.2V9l7.6 4.4v2l-7.6-2.3v4.6l2.4 1.8V21L12 20l-3.8 1v-1.5l2.4-1.8v-4.6L3 15.4v-2L10.6 9V4.2Q10.6 2 12 2Z',
};

const paths = new Map();
const iconPath = (id) => {
  if (!paths.has(id)) paths.set(id, new Path2D(ICONS[id] || ICONS.pin));
  return paths.get(id);
};
export function icon(id) {
  const ns = 'http://www.w3.org/2000/svg',
    svg = document.createElementNS(ns, 'svg'),
    p = document.createElementNS(ns, 'path');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.65');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('stroke-linecap', 'round');
  p.setAttribute('d', ICONS[id] || ICONS.pin);
  svg.append(p);
  return svg;
}

const anchors = [
  ['Chillicothe Country Club', 'Country Club'],
  ['Simpson Park', 'Simpson Park'],
  ['Chilli Bay Waterpark', 'Chilli Bay'],
  ['Edgewood Cemetery', 'Edgewood'],
  ['Hedrick Medical Center', 'Hedrick'],
  ['Jerry Litton Memorial Stadium', 'Litton Stadium'],
  ['Old Stadium', 'Old Litton Stadium'],
  ['Green Hills Golf Course', 'Green Hills'],
  ['Daryl Danner Memorial Park', 'Danner Park'],
];
export function landmarkLabels(course) {
  const labels = anchors.flatMap(([name, label]) => {
    const place = course.places?.find((p) => p.name === name);
    return place ? [{ text: label, pos: place.pos }] : [];
  });
  if (course.airportMap) labels.push({ text: course.airportMap.short, pos: course.airportMap.label }); // airport-ground-map.js
  return labels;
}
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const arrow = (g, x, y, heading) => {
  g.save();
  g.translate(x, y);
  g.rotate(heading);
  g.beginPath();
  g.moveTo(0, -11);
  g.lineTo(8, 8);
  g.lineTo(0, 4);
  g.lineTo(-8, 8);
  g.closePath();
  g.lineWidth = 3.5;
  g.strokeStyle = '#142d2a';
  g.stroke();
  g.fillStyle = '#fff7df';
  g.fill();
  g.restore();
};

/** Group overlapping player pins in screen space while retaining each player's position. */
export function clusterPlayerPins(pins, radius = 26) {
  const groups = [];
  for (const pin of pins) {
    const neighbor = groups.find(group => (pin.x - group.x) ** 2 + (pin.y - group.y) ** 2 < radius * radius);
    if (neighbor) neighbor.ids.push(pin.id);
    else groups.push({ x: pin.x, y: pin.y, ids: [pin.id] });
  }
  return groups;
}

export function drawAtlas(a) {
  const { canvas, width: w, height: h, scale: s, town } = a;
  if (!w || !h) return;
  const dpi = Math.min(devicePixelRatio || 1, 2),
    bw = Math.round(w * dpi),
    bh = Math.round(h * dpi);
  if (canvas.width !== bw || canvas.height !== bh) {
    canvas.width = bw;
    canvas.height = bh;
  }
  const g = canvas.getContext('2d');
  const at = ([x, z]) => [(x - a.cx) * s + w / 2, (z - a.cz) * s + h / 2];
  const visible = ([x, y], margin = 24) =>
    x >= -margin && y >= -margin && x <= w + margin && y <= h + margin;
  const bounds = town.r.course.bounds,
    base = town.hud.worldMap;
  g.setTransform(bw / w, 0, 0, bh / h, 0, 0);
  g.fillStyle = '#182b29';
  g.fillRect(0, 0, w, h);
  drawAirport(g, at);
  const [ox, oy] = at([bounds.minX, bounds.minZ]);
  g.imageSmoothingEnabled = true;
  const aerial = a.layer === 'aerial' && town.r.view?.textures?.aerial?.image;
  if (aerial) {
    g.drawImage(aerial, ox, oy, (bounds.maxX - bounds.minX) * s, (bounds.maxZ - bounds.minZ) * s);
    if (!a.photoTiles) {
      const dataUrl = document.querySelector('meta[name="golf-data"]')?.content ?? new URL('../data2/', import.meta.url).href;
      a.photoTiles = new CityAerial(town.r.course, dataUrl, () => {
        if (a.layer === 'aerial') a.schedule();
      });
    }
    a.photoTiles.paint(g, a, at);
  } else {
    g.drawImage(base, ox, oy, (base.width * s) / MAP_PX, (base.height * s) / MAP_PX);
  }
  a.geometry ??= new AtlasGeometry(town.r.course);
  a.geometry.paint(g, a, aerial, at);
  airportLabel(g, at);
  g.fillStyle = aerial ? 'rgba(15,36,31,.13)' : 'rgba(18,35,36,.10)';
  g.fillRect(0, 0, w, h);

  // A measured survey grid stays anchored to world coordinates as the map moves.
  g.beginPath();
  const step = s < 0.33 ? 500 : 250;
  for (let x = Math.ceil((a.cx - w / 2 / s) / step) * step; x <= a.cx + w / 2 / s; x += step) {
    const px = at([x, 0])[0];
    g.moveTo(px, 0);
    g.lineTo(px, h);
  }
  for (let z = Math.ceil((a.cz - h / 2 / s) / step) * step; z <= a.cz + h / 2 / s; z += step) {
    const py = at([0, z])[1];
    g.moveTo(0, py);
    g.lineTo(w, py);
  }
  g.strokeStyle = 'rgba(216,231,204,.12)';
  g.lineWidth = 0.7;
  g.stroke();
  const fade = g.createLinearGradient(0, 0, 0, h);
  fade.addColorStop(0, 'rgba(8,24,24,.16)');
  fade.addColorStop(0.25, 'rgba(8,24,24,0)');
  fade.addColorStop(0.79, 'rgba(8,24,24,0)');
  fade.addColorStop(1, 'rgba(8,24,24,.28)');
  g.fillStyle = fade;
  g.fillRect(0, 0, w, h);
  const trace = (points, dashed = false) => {
    if (!points || points.length < 2) return;
    g.beginPath();
    points.forEach((p, i) => {
      const [x, y] = at(p);
      if (i) g.lineTo(x, y);
      else g.moveTo(x, y);
    });
    g.lineJoin = 'round';
    g.lineCap = 'round';
    g.setLineDash(dashed ? [4, 6] : []);
    g.strokeStyle = '#202b24';
    g.lineWidth = dashed ? 5 : 7;
    g.stroke();
    g.strokeStyle = dashed && path?.access ? '#fff1c7' : (a.routeColour ?? '#ffcf75');
    g.lineWidth = dashed ? 2.4 : 3.6;
    g.stroke();
    g.setLineDash([]);
  };
  const path = a.path;
  if (path?.street?.length) {
    trace(path.street);
    trace([path.route[0], path.street[0]], true);
    trace(path.access ?? [path.street.at(-1), path.route.at(-1)], true);
  } else if (path?.access) trace(path.access, true);
  else if (path?.route) trace(path.route);
  if (path?.gates) {
    for (const gate of path.gates.slice(1, -1)) {
      const [x, y] = at(gate.pos);
      g.beginPath();
      g.arc(x, y, 4, 0, Math.PI * 2);
      g.fillStyle = a.routeColour;
      g.fill();
      g.lineWidth = 1.5;
      g.strokeStyle = '#183a34';
      g.stroke();
    }
  }
  const p = town.r.player,
    player = at([p.x, p.z]),
    selected = a.selected;
  const used = [],
    marks = [],
    hits = [];
  const room = (x, y, rx, ry) =>
    used.every(([px, py, sx, sy]) => Math.abs(x - px) > rx + sx + 3 || Math.abs(y - py) > ry + sy + 3);
  used.push([player[0], player[1], 12, 12]);
  const savedPoint = town.waypoint != null && town.waypoint !== selected?.id
    ? a.place(town.waypoint)
    : null;
  const places = [selected, savedPoint,
    ...a.visiblePlaces().filter(place => place !== selected && place !== savedPoint)].filter(Boolean);
  for (const place of places) {
    const [x, y] = at(place.pos);
    if (!visible([x, y])) continue;
    const hot = place === selected,
      small = !hot && !room(x, y, 11, 11);
    if (!small) used.push([x, y, hot ? 18 : 12, hot ? 18 : 12]);
    marks.push({ x, y, place, hot, small });
  }
  const label = (str, x, y, { road = false, large = false } = {}) => {
    g.font = large
      ? 'italic 600 ' + clamp(16 + s * 6, 16, 24) + 'px Georgia, serif'
      : road
        ? '600 10px ui-monospace, monospace'
        : '650 12px system-ui, sans-serif';
    const half = g.measureText(str).width / 2,
      ry = large ? 12 : 7;
    if (x - half < 6 || x + half > w - 6 || y - ry < 8 || y + ry > h - 8 || !room(x, y, half, ry))
      return false;
    used.push([x, y, half, ry]);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.lineWidth = large ? 4 : 3;
    g.strokeStyle = '#344c42';
    g.strokeText(str, x, y);
    g.fillStyle = road ? '#e2d3ad' : large ? '#e3e8ca' : '#fff1d5';
    g.fillText(str, x, y);
    return true;
  };
  if (selected) {
    const [x, y] = at(selected.pos);
    if (visible([x, y])) label(selected.name, x, y - 28);
  }
  for (const it of a.landmarks) {
    const [x, y] = at(it.pos);
    if (visible([x, y], 80)) label(it.text, x, y - 20, { large: true });
  }
  a.geometry.streetNames(g, a, at, used);
  const previous = new Map();
  for (const it of town.hud.mapLabels) {
    if (!it.road || (s >= .58 && it.text !== 'US 65')) continue;
    const [x, y] = at(it.pos);
    if (!visible([x, y])) continue;
    if ((previous.get(it.text) || []).some(([px, py]) => Math.hypot(px - x, py - y) < 200)) continue;
    if (label(it.text, x, y, { road: true })) {
      if (!previous.has(it.text)) previous.set(it.text, []);
      previous.get(it.text).push([x, y]);
    }
  }
  for (const { x, y, place, hot, small } of marks.reverse()) {
    const colour = CATEGORIES[place.category].colour;
    g.beginPath();
    g.arc(x, y, small ? 3.2 : hot ? 15 : 11, 0, Math.PI * 2);
    g.fillStyle = hot ? '#f5d18f' : small ? colour : '#21332f';
    g.fill();
    g.strokeStyle = hot ? '#25322b' : small ? '#23332e' : colour;
    g.lineWidth = hot ? 2 : 1.3;
    g.stroke();
    if (!small) {
      const k = hot ? 0.75 : 0.61;
      g.save();
      g.translate(x - 12 * k, y - 12 * k);
      g.scale(k, k);
      g.lineWidth = 2;
      g.strokeStyle = hot ? '#293629' : colour;
      g.lineJoin = 'round';
      g.lineCap = 'round';
      g.stroke(iconPath(place.icon));
      g.restore();
    }
    hits.push({ x, y, place, r: small ? 8 : hot ? 20 : 15 });
  }
  a.hits = hits.reverse();
  if (visible(player)) {
    g.beginPath();
    g.arc(...player, 14, 0, Math.PI * 2);
    g.fillStyle = 'rgba(27,48,41,.55)';
    g.fill();
    arrow(g, ...player, town.r.myVehicle()?.heading ?? p.heading);
  }
  const target = a.jobPos;
  if (target && !selected) {
    const [x, y] = at(target);
    if (visible([x, y])) {
      g.beginPath();
      g.moveTo(x, y - 6);
      g.lineTo(x + 6, y);
      g.lineTo(x, y + 6);
      g.lineTo(x - 6, y);
      g.closePath();
      g.fillStyle = '#ffcf75';
      g.fill();
    }
  }
  const bar = [5, 10, 25, 50, 100, 200, 500, 1000, 2000].filter((m) => m * s < 95).at(-1) || 5;
  const barLabel = bar >= 1000 ? bar / 1000 + ' km' : bar + ' m';
  const left = 16,
    y = h - 19,
    len = bar * s;
  g.font = '600 10px ui-monospace, monospace';
  g.textAlign = 'left';
  g.textBaseline = 'bottom';
  g.lineWidth = 3;
  g.strokeStyle = '#203630';
  g.strokeText(barLabel, left, y - 4);
  g.fillStyle = '#fff1d3';
  g.fillText(barLabel, left, y - 4);
  g.beginPath();
  g.moveTo(left, y - 3);
  g.lineTo(left, y);
  g.lineTo(left + len, y);
  g.lineTo(left + len, y - 3);
  g.strokeStyle = '#f3e6c7';
  g.lineWidth = 1.5;
  g.stroke();
}
