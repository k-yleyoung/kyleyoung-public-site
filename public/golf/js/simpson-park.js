// Simpson Park playgrounds and Washington Street entrance. Plan positions follow
// the 2023 MSDIS and 2024 NAIP orthos. Ground photos establish finishes and details.
import * as THREE from 'three';
import { CIVIC_MAP } from './civic-data.js';
import { hasChillicotheCivicMap } from './civic-geometry.js';
import { MAT } from './houses.js';

const PADS = [
  { id: 1367412602, x: 179, z: 311, material: 'park-chips' },
  { id: 1367412603, x: 188, z: 270, material: 'park-rubber' },
];
// OSM 1367412604 and 1367412618, checked against the fully visible 2024 walks.
const WALKS = [
  { width: 2.74, path: [[155.0, 334.7], [156.3, 327.5], [156.5, 326], [160.6, 295.2],
    [162.3, 290.6], [165.6, 286.8], [166.5, 285.7], [179.7, 278.3]] },
  { width: 2.53, path: [[205.5, 332.5], [205.4, 317.4], [205.5, 310], [207.8, 298.8],
    [210, 291.3], [211, 281.8], [211, 266.3], [210.3, 262.9]] },
];
const C = Object.fromEntries(Object.entries({
  red: '#a63644', redPaint: '#b92f3d', redDark: '#91363a', blue: '#36659a', blueShade: '#304564',
  purple: '#6c6395', steel: '#b5b4ad', white: '#e6e3d5', midnight: '#354447', timber: '#706253',
  brown: '#736454', gray: '#8e9291', cage: '#405c46',
}).map(([key, value]) => [key, new THREE.Color(value).toArray()]));
const AXIS = new THREE.Vector3(0, 1, 0);
const TAU = Math.PI * 2;
// Pier centers and cap heights follow the November 2020 3DEP returns.
const ENTRANCE = { x: 203.1, z: 421.15, halfSpan: Math.hypot(3.8, 1.16) / 2, heading: Math.atan2(1.16, 3.8) };
const MASONRY = Object.fromEntries(Object.entries({
  brick: '#73463e', cap: '#b5ada0', aggregate: '#ae9680', bronze: '#594937',
}).map(([key, value]) => [key, new THREE.Color(value).toArray()]));

function entrancePoint({ x, z, heading }, u, v) {
  return [x + u * Math.cos(heading) + v * Math.sin(heading), z + u * Math.sin(heading) - v * Math.cos(heading)];
}

function entranceIsland(radius) {
  const points = [];
  for (const side of [1, -1]) {
    for (let i = 0; i <= 8; i++) {
      const angle = Math.PI * (i / 8 - side / 2);
      points.push(entrancePoint(ENTRANCE, side * 2.13 + radius * Math.cos(angle), radius * Math.sin(angle)));
    }
  }
  return points;
}

export function planSimpsonPark(course, add) {
  if (!hasChillicotheCivicMap(course)) return;
  for (const pad of PADS) {
    const poly = CIVIC_MAP.areas.find(([id]) => id === pad.id)?.[2];
    if (!poly) continue;
    add({ ...pad, poly, type: 'surveyed-pavement', paving: true });
    add({ type: 'simpson-playground', id: pad.id, x: pad.x, z: pad.z });
  }
  for (const { width, path } of WALKS) {
    const edge = side => path.map(([x, z], i) => {
      const [ax, az] = path[Math.max(0, i - 1)];
      const [bx, bz] = path[Math.min(path.length - 1, i + 1)];
      const distance = side * width / (2 * Math.hypot(bx - ax, bz - az));
      return [x - (bz - az) * distance, z + (bx - ax) * distance];
    });
    const [x, z] = path[Math.floor(path.length / 2)];
    add({ type: 'surveyed-pavement', material: 'concrete', paving: true, colour: '#bdb5a8', lift: .066,
      poly: [...edge(-1), ...edge(1).reverse()], x, z });
  }
  const { x, z } = ENTRANCE;
  add({ type: 'surveyed-pavement', material: 'kerb', paving: true, colour: '#b5ada0', lift: .155,
    poly: entranceIsland(1.13), x, z });
  add({ type: 'simpson-entrance', x, z });
}

function playgroundKit(buf, world, box) {
  const ground = (x, z) => world.heightAt(x, z) + 0.055;
  function block([x, y, z], width, height, depth, color, angle = 0, mat = MAT.PLAIN) {
    box(buf, x, y, z, width, height, depth, angle, color, mat);
  }
  function rod(start, end, radius, color, topRadius = radius, sides = 8) {
    const a = new THREE.Vector3(...start);
    const b = new THREE.Vector3(...end);
    const along = b.clone().sub(a).normalize();
    const rotation = new THREE.Quaternion().setFromUnitVectors(AXIS, along);
    const rim = (center, r) => Array.from({ length: sides }, (_, i) => {
      const angle = TAU * i / sides;
      return new THREE.Vector3(r * Math.cos(angle), 0, -r * Math.sin(angle))
        .applyQuaternion(rotation).add(center).toArray();
    });
    const lower = rim(a, radius);
    const upper = rim(b, topRadius);
    for (let i = 0; i < sides; i++) {
      const next = (i + 1) % sides;
      const side = topRadius > 0 ? [lower[i], lower[next], upper[next], upper[i]] : [lower[i], lower[next], upper[i]];
      buf.face(side, color, MAT.PLAIN);
    }
    if (topRadius > 0.005) buf.face(upper, color, MAT.PLAIN);
  }
  function profile(geometry, color) {
    const position = geometry.getAttribute('position');
    const index = geometry.index;
    for (let i = 0; i < index.count; i += 3) {
      const face = [0, 1, 2].map(offset => {
        const n = index.getX(i + offset);
        return [position.getX(n), position.getY(n), position.getZ(n)];
      });
      buf.face(face, color, MAT.PLAIN);
    }
    geometry.dispose();
  }
  function curve(points, segments) {
    return new THREE.CatmullRomCurve3(points.map(point => new THREE.Vector3(...point))).getPoints(segments);
  }
  function openSlide(points, width, color, segments = 10) {
    const route = curve(points, segments);
    const sections = route.map((point, i) => {
      const tangent = route[Math.min(i + 1, segments)].clone().sub(route[Math.max(i - 1, 0)]);
      const right = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();
      return [[-0.5, .20], [-0.41, .035], [0.41, .035], [0.5, .20]].map(([offset, bank]) => {
        const p = point.clone().addScaledVector(right, offset * width);
        return [p.x, p.y + bank, p.z];
      });
    });
    const shade = color.map(value => value * 0.73);
    for (let row = 0; row < segments; row++) {
      for (let rail = 0; rail < 3; rail++) {
        const face = [sections[row][rail], sections[row][rail + 1], sections[row + 1][rail + 1], sections[row + 1][rail]];
        buf.face(face, color, MAT.PLAIN);
        buf.face(face.map(([x, y, z]) => [x, y - 0.055, z]).reverse(), shade, MAT.PLAIN);
      }
    }
    for (const [x, y, z] of [points[1], points.at(-1)]) {
      if (y - ground(x, z) > .16) rod([x, ground(x, z), z], [x, y, z], .045, C.steel);
    }
  }
  function tube(points, radius, color) {
    const path = new THREE.CatmullRomCurve3(points.map(point => new THREE.Vector3(...point)));
    profile(new THREE.TubeGeometry(path, 14, radius, 12, false), color);
    for (const t of [0.13, 0.34, 0.55, 0.76, 0.96]) {
      const point = path.getPointAt(t);
      const axis = path.getTangentAt(t);
      // The molded collar is open in the middle. Keep the chute hollow from either view.
      const ring = new THREE.TorusGeometry(radius, .026, 5, 12);
      ring.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), axis));
      ring.translate(point.x, point.y, point.z);
      profile(ring, t === 0.55 ? C.gray : C.redDark);
      if (t === 0.76) rod([point.x, ground(point.x, point.z), point.z],
        point.toArray(), .043, C.steel);
    }
  }
  return { ground, block, rod, profile, openSlide, tube };
}

function rocket(buf, kit) {
  const x = 191.25, z = 305.55;
  const base = kit.ground(x, z);
  // The 2020 survey places the nose 8.37 m above ground at the cage center.
  const { block, rod, openSlide } = kit;
  const ringPoint = (angle, radius, y) => [x + radius * Math.cos(angle), base + y, z + radius * Math.sin(angle)];
  for (let i = 0; i < 20; i++) {
    const angle = TAU * i / 20;
    rod(ringPoint(angle, .85, .38), ringPoint(angle, .85, 5.48), .027, i % 5 === 0 ? C.redPaint : C.steel, .027, 6);
    rod(ringPoint(angle, .85, 5.48), ringPoint(angle, .47, 6.58), .022, C.steel, .022, 6);
    for (const height of [.59, 2.08, 3.68, 5.4, 6.55]) {
      const radius = height > 6 ? .47 : .84;
      rod(ringPoint(angle, radius, height), ringPoint(angle + TAU / 20, radius, height), .019, C.steel, .019, 5);
    }
  }
  for (let i = 0; i < 4; i++) {
    const angle = TAU * i / 4 + Math.PI / 4;
    const pane = [ringPoint(angle - .28, .87, 1.05), ringPoint(angle + .28, .87, 1.05),
      ringPoint(angle + .28, .87, 5.25), ringPoint(angle - .28, .87, 5.25)];
    buf.face(pane, C.blue, MAT.PLAIN);
    buf.face([...pane].reverse(), C.blueShade, MAT.PLAIN);
    const fin = [ringPoint(angle, .76, .22), ringPoint(angle, 1.88, .22),
      ringPoint(angle, 1.64, 1.45), ringPoint(angle, .8, 2.52)];
    buf.face(fin, C.redPaint, MAT.PLAIN);
    buf.face([...fin].reverse(), C.red, MAT.PLAIN);
  }
  rod([x, base + 6.55, z], [x, base + 7.25, z], .48, C.white, .42, 16);
  rod([x, base + 7.25, z], [x, base + 8.37, z], .42, C.white, 0, 16);
  for (const height of [2.08, 3.68, 5.4]) block([x, base + height, z], 1.34, .11, 1.32, C.gray);
  openSlide([[190.9, base + 2.08, 304.9], [190.2, base + 1.54, 303.5], [189.45, base + .45, 301.9],
    [189.1, kit.ground(189.1, 300.55) + .19, 300.55]], .64, C.redPaint);
}

function tower(site, buf, { ground, block, rod }) {
  const { x, z, deck, span = 1.95, height = 2.08, postColor = C.red } = site;
  const y = ground(x, z);
  const roofY = y + deck + height;
  const half = span / 2;
  const post = half - .15;
  block([x, y + deck - .12, z], span, .12, span, C.gray);
  for (const dx of [-post, post]) for (const dz of [-post, post]) {
    rod([x + dx, ground(x + dx, z + dz), z + dz], [x + dx, roofY, z + dz], .053, postColor);
  }
  const roof = [[x - half, roofY, z - half], [x - half, roofY, z + half],
    [x + half, roofY, z + half], [x + half, roofY, z - half]];
  const peak = [x, roofY + .76, z];
  for (let i = 0; i < 4; i++) {
    const next = (i + 1) % 4;
    buf.face([roof[i], roof[next], peak], C.red, MAT.SHINGLE, [[0, 0], [span, 0], [half, half]]);
  }
  block([x, roofY - .091, z], span, .091, span, C.redDark);
  for (const dx of [-post, post]) rod([x + dx, y + deck + .94, z - post],
    [x + dx, y + deck + .94, z + post], .023, C.steel);
  for (let i = -2; i <= 2; i++) {
    rod([x - post, y + deck + .12, z + i * post / 3], [x - post, y + deck + .92, z + i * post / 3], .019, C.blue);
  }
  return y + deck;
}

function bridge(buf, { rod }, a, b) {
  const dx = b[0] - a[0], dz = b[2] - a[2];
  const length = Math.hypot(dx, dz);
  const edge = (p, side) => [p[0] + dz / length * .51 * side, p[1], p[2] - dx / length * .51 * side];
  const deck = [edge(a, -1), edge(a, 1), edge(b, 1), edge(b, -1)];
  buf.face(deck, C.gray, MAT.PLAIN);
  buf.face([...deck].reverse(), C.gray, MAT.PLAIN);
  for (const side of [-1, 1]) {
    const ox = dz / length * .48 * side;
    const oz = -dx / length * .48 * side;
    for (const height of [.46, .93]) rod([a[0] + ox, a[1] + height, a[2] + oz],
      [b[0] + ox, b[1] + height, b[2] + oz], .026, C.steel);
    for (let i = 1; i < 4; i++) {
      const x = a[0] + dx * i / 4 + ox;
      const y = a[1] + (b[1] - a[1]) * i / 4;
      const z = a[2] + dz * i / 4 + oz;
      rod([x, y, z], [x, y + .93, z], .024, C.steel);
    }
  }
}

function swingFrame({ ground, rod, block }, x, z, width, heading, adaptiveSeats = false) {
  const top = ground(x, z) + 2.46;
  const at = (u, y, v = 0) => [x + u * Math.cos(heading) - v * Math.sin(heading),
    y, z + u * Math.sin(heading) + v * Math.cos(heading)];
  for (const sign of [-1, 1]) {
    for (const leg of [-1, 1]) {
      const foot = at(sign * width / 2, top, leg * .91);
      foot[1] = ground(foot[0], foot[2]);
      rod(foot, at(sign * (width / 2 - .16), top), .046, C.midnight);
    }
  }
  rod(at(-width / 2 + .15, top), at(width / 2 - .15, top), .042, C.midnight);
  if (!adaptiveSeats) return;
  for (const seat of [-1.02, 1.02]) {
    const [sx, , sz] = at(seat, top);
    const height = ground(sx, sz) + .51;
    for (const side of [-1, 1]) rod(at(seat + side * .24, top), at(seat + side * .22, height + .04), .011, C.steel, .011, 6);
    block(at(seat, height), .47, .069, .34, C.redPaint, heading);
    block(at(seat, height + .05, -.13), .49, .38, .078, C.redPaint, heading);
  }
}

function spinner({ ground, rod }, x, z, radius, cage = false) {
  const base = ground(x, z);
  rod([x, base, z], [x, base + .23, z], radius, cage ? C.redDark : C.midnight, radius, 16);
  for (let i = 0; i < 6; i++) {
    const angle = TAU * i / 6;
    const point = (r, h, turn = 0) => [x + Math.cos(angle + turn) * r, base + h, z + Math.sin(angle + turn) * r];
    if (cage) {
      rod(point(radius * .82, .25), point(radius * .80, .87), .024, C.cage);
      rod(point(radius * .80, .87), point(.28, 1.36), .024, C.cage);
    } else if (i % 2 === 0) {
      const loop = [point(radius * .72, .26, -.27), point(radius * .72, .78, -.25),
        point(radius * .72, .83, .19), point(radius * .72, .26, .24)];
      for (let j = 1; j < loop.length; j++) rod(loop[j - 1], loop[j], .028, C.redPaint, .028, 6);
    }
  }
  if (cage) rod([x, base + 1.34, z], [x, base + 1.45, z], .35, C.redDark, .24, 12);
}

function moldedCarousel(buf, { ground, rod, block }, x, z, radius) {
  const base = ground(x, z);
  rod([x, base + .03, z], [x, base + .22, z], radius, C.redPaint, radius, 16);
  const back = [[-.32, .30], [-.35, .64], [-.28, .93], [-.15, 1.02], [.13, 1.02],
    [.28, .91], [.34, .60], [.31, .30]];
  for (let i = 0; i < 3; i++) {
    const heading = TAU * i / 3;
    const point = (u, y, d) => [x + Math.cos(heading) * u + Math.sin(heading) * d, base + y,
      z + Math.sin(heading) * u - Math.cos(heading) * d];
    block(point(0, .25, radius * .52), .60, .085, .44, C.redPaint, heading);
    const outside = back.map(([u, y]) => point(u, y, radius * .87));
    const inside = back.map(([u, y]) => point(u, y, radius * .76));
    for (let j = 0; j < back.length; j++) {
      const next = (j + 1) % back.length;
      buf.face([outside[next], outside[j], inside[j], inside[next]], C.red, MAT.PLAIN);
    }
    buf.face(outside, C.red, MAT.PLAIN);
    buf.face(inside.reverse(), C.redPaint, MAT.PLAIN);
  }
}

function shadeSail(buf, { rod, ground }, x, z) {
  const base = ground(x, z);
  const corners = [[x - 2.6, base + 2.73, z - 2.05], [x - 2.42, base + 2.98, z + 1.95],
    [x + 2.65, base + 2.72, z + 2.04], [x + 2.14, base + 2.86, z - 1.85]];
  for (const [px, top, pz] of corners) rod([px, ground(px, pz), pz], [px, top + .05, pz], .052, C.midnight);
  const center = [x, base + 3.33, z];
  corners.forEach((a, i) => {
    const b = corners[(i + 1) % corners.length];
    const sag = [(a[0] + b[0]) / 2, Math.min(a[1], b[1]) - .24, (a[2] + b[2]) / 2];
    for (const face of [[a, sag, center], [sag, b, center]]) {
      buf.face(face, C.blueShade, MAT.PLAIN);
      buf.face([...face].reverse(), C.blueShade, MAT.PLAIN);
    }
  });
}

function timberBorder({ ground, block }, from, to) {
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const segments = Math.ceil(length / .53);
  const angle = Math.atan2(from[0] - to[0], to[1] - from[1]);
  for (let i = 0; i < segments; i++) {
    const t = (i + .5) / segments;
    const x = from[0] + (to[0] - from[0]) * t;
    const z = from[1] + (to[1] - from[1]) * t;
    block([x, ground(x, z) - .055, z], .19, .19 + (i % 4) * .023, length / segments - .025, C.timber, angle, MAT.WOOD);
  }
}

function parkLamp({ ground, rod, block }, x, z) {
  const base = ground(x, z);
  block([x, base - .08, z], .52, .30, .50, C.midnight);
  rod([x, base + .20, z], [x, base + 2.92, z], .051, C.midnight, .042);
  rod([x, base + 2.87, z], [x, base + 3.04, z], .067, C.midnight, .115);
  rod([x, base + 2.99, z], [x, base + 3.07, z], .122, C.white, .169, 12);
  rod([x, base + 3.07, z], [x, base + 3.22, z], .169, C.white, .177, 12);
  rod([x, base + 3.22, z], [x, base + 3.33, z], .177, C.white, .133, 12);
  rod([x, base + 3.33, z], [x, base + 3.37, z], .133, C.white, .040, 12);
}

function southPlayground(buf, kit) {
  const { ground, openSlide, block, rod } = kit;
  rocket(buf, kit);
  const west = tower({ x: 167.6, z: 310.5, deck: 2.05, span: 2.32 }, buf, kit);
  const middle = tower({ x: 172.2, z: 314.2, deck: 1.40 }, buf, kit);
  const low = tower({ x: 170.5, z: 320.5, deck: 1.35, span: 1.6 }, buf, kit);
  bridge(buf, kit, [168.2, west, 311.35], [171.75, middle, 313.41]);
  bridge(buf, kit, [172.35, middle, 315.15], [170.75, low, 319.74]);
  openSlide([[166.72, west, 310.35], [165.68, west - .15, 310.10], [164.91, west - .53, 310.84],
    [165.00, west - .95, 312.06], [166.13, west - 1.36, 312.71], [167.2, west - 1.64, 312.28],
    [167.43, ground(167.43, 311.26) + .20, 311.26]], .91, C.blue, 24);
  openSlide([[173.12, middle, 314.22], [174.25, middle - .24, 314.72], [175.8, middle - .94, 315.77],
    [177.13, ground(177.13, 316.55) + .15, 316.55]], .77, C.blue);
  openSlide([[170.68, low, 321.2], [171.46, low - .23, 322.2], [172.47, low - .86, 323.0],
    [173.33, ground(173.33, 323.61) + .15, 323.61]], 1.12, C.gray);
  swingFrame(kit, 179.0, 299.4, 7.3, .082, true);
  moldedCarousel(buf, kit, 166.4, 300.1, 1.22);
  const cx = 185.2, cz = 312;
  const top = ground(cx, cz) + 1.92;
  for (const dx of [-1.25, 1.25]) {
    for (const dz of [-.82, .82]) rod([cx + dx, ground(cx + dx, cz + dz), cz + dz], [cx + dx, top, cz + dz], .034, C.purple);
    for (const lift of [0, .40, .78, 1.16]) rod([cx + dx, top - lift, cz - .82], [cx + dx, top - lift, cz + .82], .03, C.purple);
  }
  for (let n = 0; n <= 5; n++) {
    const x = cx - 1.25 + n * .5;
    rod([x, top, cz - .82], [x, top, cz + .82], .023, C.purple);
  }
  spinner(kit, 189.7, 322.3, 1.75);
  block([194.2, ground(194.2, 327.0) + .40, 327.0], 1.78, .082, .43, C.brown, -.65, MAT.WOOD);
  for (const x of [193.60, 194.80]) rod([x, ground(x, 327), 327], [x, ground(x, 327) + .40, 327], .028, C.midnight);
  timberBorder(kit, [196.3, 296.6], [195.8, 308.8]);
  timberBorder(kit, [195.3, 314.6], [193.4, 325.9]);
  parkLamp(kit, 200.45, 310.65);
}

function northPlayground(buf, kit) {
  const { ground, tube, rod, block } = kit;
  const deck = tower({ x: 185.6, z: 278.4, deck: 3.33, span: 2.64, height: 1.97, postColor: C.midnight }, buf, kit);
  for (const offset of [.77, -.77]) {
    block([185.6, deck + .17, 278.4 + offset], 1.43, 1.45, .10, C.redDark);
  }
  // Round window and collar on the panel facing the playground walk.
  rod([185.63, deck + .98, 279.22], [185.63, deck + .98, 279.29], .34, C.red, .34, 18);
  rod([185.63, deck + .98, 279.29], [185.63, deck + .98, 279.32], .263, C.gray, .265, 18);
  const exit = [191.1, ground(191.1, 274.94) + .57, 274.94];
  const route = [[186.77, deck + .37, 278.22], [188.03, deck - .02, 277.77],
    [189.6, deck - .96, 277.05], [190.65, deck - 2.25, 276.18], exit];
  tube(route, .60, C.redDark);
  const left = 186.02, right = 186.62;
  for (const x of [left, right]) rod([x, ground(x, 279.68), 279.68], [x, deck + 1.15, 279.68], .042, C.midnight);
  for (let i = 1; i <= 9; i++) {
    const y = ground(right, 279.68) + i * .34;
    rod([left, y, 279.68], [right, y, 279.68], .025, C.gray);
  }
  swingFrame(kit, 188.8, 260.1, 7.23, -.139);
  shadeSail(buf, kit, 198.35, 274.65);
  spinner(kit, 196.75, 275.65, 1.16, true);
  moldedCarousel(buf, kit, 200.2, 277.6, .88);
}

export function buildSimpsonPlayground(buf, world, item, box) {
  const kit = playgroundKit(buf, world, box);
  if (item.id === 1367412602) southPlayground(buf, kit);
  else northPlayground(buf, kit);
}

export function buildSimpsonEntrance(buf, world, box, signs) {
  const { x, z, halfSpan, heading } = ENTRANCE;
  const y = world.heightAt(x, z) + .18;
  const { block, rod, profile } = playgroundKit(buf, world, box);
  const at = (u, lift, v = 0) => {
    const [px, pz] = entrancePoint(ENTRANCE, u, v);
    return [px, y + lift, pz];
  };
  const fill = entranceIsland(.95);
  buf.face(fill.map(([px, pz]) => [px, world.heightAt(px, pz) + .18, pz]),
    MASONRY.aggregate, MAT.PAVEMENT_GRAVEL, fill);
  const masonry = (u, bottom, width, height, depth, v = 0) =>
    block(at(u, bottom, v), width, height, depth, MASONRY.brick, heading, MAT.BRICK);
  const cap = (u, height, width, depth) =>
    block(at(u, height - .09), width, .09, depth, MASONRY.cap, heading, MAT.CONCRETE);

  for (const [u, capHeight] of [[-halfSpan, 2.11], [halfSpan, 1.56]]) {
    masonry(u, -.03, .98, capHeight - .06, .84);
    for (const edge of [-.41, .41]) masonry(u + edge, -.03, .17, capHeight - .06, .98);
    masonry(u, capHeight - .33, .98, .24, .98);
    cap(u, capHeight, 1.10, 1.08);
  }
  masonry(0, -.03, 3.12, .25, .46);
  block(at(0, .21), 3.14, .045, .49, MASONRY.cap, heading, MAT.CONCRETE);
  masonry(0, .69, 3.12, .43, .44);
  cap(0, 1.19, 3.16, .50);

  rod(at(-halfSpan, 2.10), at(-halfSpan, 2.32), .076, C.midnight, .112, 12);
  rod(at(-halfSpan, 2.30), at(-halfSpan, 2.36), .121, C.midnight, .121, 12);
  const globe = new THREE.SphereGeometry(.196, 16, 10);
  globe.translate(...at(-halfSpan, 2.53));
  profile(globe, C.white);

  block(at(halfSpan + .494, .44), .024, .72, .46, MASONRY.bronze, heading, MAT.METAL);
  const crest = at(halfSpan + .513, 1.18);
  rod(at(halfSpan + .49, 1.18), crest, .075, MASONRY.bronze, .074, 12);
  for (const [u, v] of [[-1.37, .72], [1.46, .73], [.55, -.75]]) {
    block(at(u, .015, v), .14, .05, .16, C.gray, heading, MAT.CONCRETE);
    rod(at(u, .06, v), at(u, .16, v * .81), .039, C.gray, .066, 10);
    rod(at(u, .154, v * .82), at(u, .175, v * .79), .064, C.white, .056, 10);
  }
  for (const side of [-1, 1]) {
    const u = 1.37 * side;
    const v = .228 * side;
    signs.push({ text: 'SIMPSON PARK', kind: 'place', painted: true, colour: '#f6f2e9',
      corners: [at(u, .69, v), at(-u, .69, v), at(-u, 1.12, v), at(u, 1.12, v)] });
  }
}
