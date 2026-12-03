// Finishes and built-in details visible in the owner photos of the surveyed house.
import * as THREE from 'three';
import { buildGolfCart, cartSteeringWheel, M, Mesher, wheelGeometry } from './vehicles-view.js';

const WOOD = 0x59351f;
const OAK = 0x724827;
const WHITE = 0xf0ebe0;
const CREAM = 0xe9dfce;

const WALLS = {
  cream: CREAM, 'cream-eave': CREAM, green: 0x829169,
  'green-eave': 0x829169, garage: 0xdad3c2, bath: 0xeae5d8,
};
const FLOORS = {
  oak: 0x593723, walnut: 0x583427, bedroom: 0xb6ab90, 'wheat-carpet': 0xc9bea8,
  blue: 0x344872, concrete: 0xa3a096, hex: 0x2d2b2c,
};

const FLOOR_LIGHT = {
  'front vestibule': [0.89, -6.40, 0.56, 1.36, 0.062],
  'main hall': [0.89, -6.40, 0.56, 1.36, 0.062],
  'front sitting room': [-8.67, -4.65, 1.91, 0.77, 0.096],
  'front sitting room alcove': [-6.37, -8.75, 0.83, 1.67, 0.096],
  'main-floor bedroom': [-8.72, 0.42, 2.22, 0.74, 0.105],
  'utility room': [3.71, -3.94, 0.61, 1.66, 0.065],
};

function floorLight(m, start, source) {
  if (!source) return;
  const [x, z, wx, wz, brightness] = source;
  for (let i = start; i < m.c.length; i += 3) {
    const light = brightness * Math.exp(-(((m.p[i] - x) / wx) ** 2 + ((m.p[i + 2] - z) / wz) ** 2));
    m.c[i] += light;
    m.c[i + 1] += light * 0.96;
    m.c[i + 2] += light * 0.83;
  }
}

export function daleFloor(m, room, hex, scale, panel) {
  const { x, z, w, d, finish } = room;
  const x0 = x - w / 2, z0 = z - d / 2;
  const shade = hex(FLOORS[finish]);
  m.box(w, 0.18, d, x, -0.09, z, hex(0x514637));
  if (room.name === 'stair') return;
  if (finish === 'hex') {
    m.box(w, 0.008, d, x, 0.002, z, hex(0x92908a));
    const r = 0.111, dx = Math.sqrt(3) * r, dz = 1.5 * r;
    for (let j = 0; (j + 1) * dz < d - r; j++) {
      for (let i = 0; (i + 1.7) * dx < w; i++) {
        const cx = x0 + (i + 0.55 + (j % 2) / 2) * dx;
        const cz = z0 + (j + 0.75) * dz;
        const points = Array.from({ length: 6 }, (_, k) => {
          const angle = (k + 0.5) * Math.PI / 3;
          return [cx + (r - 0.0035) * Math.cos(angle), 0.008, cz + (r - 0.0035) * Math.sin(angle)];
        });
        const tint = scale(shade, 0.87 + ((i * 3 + j * 13) % 9) * 0.035);
        for (let k = 0; k < 6; k++) m.tri([cx, 0.008, cz], points[k], points[(k + 1) % 6], tint, [0, 1, 0]);
      }
    }
    return;
  }
  const start = m.c.length;
  if (finish === 'oak' || finish === 'walnut') {
    const alongZ = finish === 'walnut' || d > w;
    const length = alongZ ? d : w, cross = alongZ ? w : d;
    for (let row = 0; row * 0.147 < cross - 0.01; row++) {
      const start = row * 0.147;
      const width = Math.min(0.144, cross - start);
      for (let end = (row * 0.61) % 1.83 - 1.83, i = 0; end < length; end += 1.83, i++) {
        const a = Math.max(0, end), b = Math.min(length, end + 1.827);
        if (b <= a) continue;
        const tint = scale(shade, 0.75 + ((i * 29 + row * 67) % 14) * 0.039);
        const corner = alongZ ? [x0 + start, 0.004, z0 + a] : [x0 + a, 0.004, z0 + start];
        panel(m, corner, [alongZ ? width : b - a, 0, 0], [0, 0, alongZ ? b - a : width], tint, [0, 1, 0],
          FLOOR_LIGHT[room.name] ? 0.23 : 2);
      }
    }
    floorLight(m, start, FLOOR_LIGHT[room.name]);
    return;
  }
  const concrete = finish === 'concrete';
  panel(m, [x0, 0.004, z0], [w, 0, 0], [0, 0, d], shade, [0, 1, 0], concrete ? 0.35 : 0.21);
  // Use continuous vertex colours for carpet nap and concrete wear.
  for (let i = start; i < m.c.length; i += 3) {
    const px = m.p[i], pz = m.p[i + 2];
    const wear = concrete ? Math.sin(px * 1.36 - pz * 1.9) * Math.cos(pz * 2.36) * 0.055 : 0;
    const light = 0.99 + wear + Math.sin(8.3 * px + 5.6 * pz) * 0.026 + Math.cos(13.7 * pz - 15.1 * px) * 0.031;
    m.c[i] *= light; m.c[i + 1] *= light; m.c[i + 2] *= light;
  }
  floorLight(m, start, FLOOR_LIGHT[room.name]);
  if (finish === 'concrete') {
    const joint = hex(0x89837b);
    for (let dx = 3.0; dx < w; dx += 3) m.box(0.013, 0.003, d, x0 + dx, 0.005, z, joint);
    for (let dz = 3.8; dz < d; dz += 3.8) m.box(w, 0.003, 0.014, x, 0.005, z0 + dz, joint);
  }
}

function wallBox(m, axis, x, y, z, w, h, d, colour) {
  if (axis === 'x') m.box(w, h, d, x, y, z, colour);
  else m.box(d, h, w, x, y, z, colour);
}

function entryDoor(m, {x, z, width}, hex) {
  const trim = hex(0x513529), panels = hex(0x695044), inset = hex(0x50372d);
  const h = 2.10, leaf = width - 0.43;
  m.box(width, h, 0.13, x, h / 2, z, trim);
  for (const side of [-1, 1]) {
    const sidelight = x + side * (leaf / 2 + 0.10);
    m.box(0.125, 1.62, 0.015, sidelight, 1.12, z + 0.073, hex(0xbeb596));
    for (const y of [0.66, 1.03, 1.40, 1.77]) {
      m.box(0.103, 0.30, 0.010, sidelight, y, z + 0.081, hex(0xcdd5bb));
    }
    m.box(0.025, 2.05, 0.025, x + side * leaf / 2, 1.025, z + 0.075, inset);
  }
  m.box(leaf - 0.05, 2.04, 0.021, x, 1.027, z + 0.071, panels);
  m.box(leaf - 0.23, 0.92, 0.026, x, 1.502, z + 0.089, inset);
  m.box(leaf - 0.29, 0.86, 0.026, x, 1.502, z + 0.097, hex(0xb9c8ad));
  for (const [y, tint] of [[1.19, 0xb2bd99], [1.40, 0xccd5b2], [1.61, 0xdfe0c5], [1.82, 0xc9d7d5]]) {
    m.box(leaf - 0.32, 0.195, 0.015, x, y, z + 0.112, hex(tint));
  }
  for (const offset of [-0.19, 0.19]) {
    m.box(leaf * 0.34, 0.55, 0.012, x + offset, 0.43, z + 0.085, inset);
    m.box(leaf * 0.27, 0.48, 0.013, x + offset, 0.43, z + 0.092, panels);
  }
  const brass = hex(0xbfa16a);
  m.box(0.065, 0.16, 0.017, x + leaf * 0.40, 0.99, z + 0.09, brass);
  m.beam([x + leaf * 0.40, 1.02, z + 0.097], [x + leaf * 0.40, 1.02, z + 0.155], 0.023, 0.034, brass, 12);
  m.box(width, 0.08, 0.185, x, h - 0.04, z, trim);
  m.box(width - 0.02, 0.025, 0.21, x, 0.012, z, hex(0x887763));
}

export function daleWall(m, coords, finish, hex, wall, top) {
  const [x0, z0, x1, z1] = coords;
  const length = Math.hypot(x1 - x0, z1 - z0);
  const axis = z0 === z1 ? 'x' : 'z';
  const height = finish.endsWith('-eave') ? 1.04 : 2.6;
  const x = (x0 + x1) / 2, z = (z0 + z1) / 2;
  const trim = hex(['bath', 'green', 'green-eave', 'cream-eave'].includes(finish) ? WHITE : WOOD);
  wall(m, x0, z0, x1, z1, 0, height, hex(WALLS[finish]), top, trim);
  if (finish === 'garage') {
    wallBox(m, axis, x, 0.48, z, length, 0.86, 0.165, hex(0xa38665));
    wallBox(m, axis, x, 0.93, z, length, 0.065, 0.179, hex(0x735739));
    for (let at = 0.17; at < length; at += 0.16) {
      wallBox(m, axis, axis === 'x' ? x0 + at : x0, 0.46,
        axis === 'x' ? z0 : z0 + at, 0.011, 0.84, 0.171, hex(0x8b6f52));
    }
  }
  if (finish === 'bath') {
    wallBox(m, axis, x, 0.55, z, length, 0.90, 0.154, hex(0xeeeae1));
    for (let at = 0.22; at < length; at += 0.22) {
      wallBox(m, axis, axis === 'x' ? x0 + at : x0, 0.55,
        axis === 'x' ? z0 : z0 + at, 0.012, 0.9, 0.158, hex(0xd0c9bd));
    }
    for (const y of [0.32, 0.55, 0.78, 1.001]) wallBox(m, axis, x, y, z, length, 0.012, 0.16, hex(0xd0c9bd));
  }
}

export function daleDoor(m, door, hex) {
  if (door.kind === 'entry') {
    entryDoor(m, door, hex);
    return true;
  }
  if (door.kind !== 'garage') return false;
  const { x, z, width } = door;
  const w = width - 0.12;
  const paint = hex(0xd3cfc2), frame = hex(WHITE);
  m.box(w, 2.15, 0.105, x, 1.075, z, paint);
  for (const s of [-1, 1]) m.box(0.11, 2.24, 0.16, x + s * (w - 0.03) / 2, 1.12, z, frame);
  m.box(w, 0.10, 0.16, x, 2.18, z, frame);
  const columns = width > 3 ? 4 : 2;
  const sectionHeight = 2.15 / 6;
  for (let c = 0; c < columns; c++) {
    const sw = w / columns;
    const cx = x + sw * (c + 0.5 - columns / 2);
    for (let row = 0; row < 6; row++) {
      const y = (row + 0.5) * sectionHeight;
      m.box(sw - 0.13, 0.26, 0.015, cx, y, z - 0.055, hex(0xbfbcb3));
      m.box(sw - 0.19, 0.21, 0.013, cx, y, z - 0.064, frame);
      if (row === 4) {
        const bank = sw - 0.23;
        for (let p = 0; p < 4; p++) {
          m.box(bank / 4 - 0.018, 0.116, 0.020, cx + bank * (p - 1.5) / 4, y, z - 0.076, hex(0xa5c0bb));
        }
      }
    }
  }
  return true;
}

function garageTracks(m, door, hex) {
  const { x, z, width } = door;
  const steel = hex(0x636666);
  const rail = [[0.15, -0.13], [2.04, -0.13], [2.31, -0.30], [2.41, -0.55], [2.41, -2.99]];
  for (const s of [-1, 1]) {
    const side = x + s * (width / 2 - 0.12);
    for (let i = 1; i < rail.length; i++) {
      const [y0, z0] = rail[i - 1], [y1, z1] = rail[i];
      m.beam([side, y0, z + z0], [side, y1, z + z1], 0.025, 0.025, steel, 4);
    }
    m.box(0.053, 0.206, 0.053, side, 2.51, z - 2.90, steel);
  }
  m.box(0.063, 0.056, 3.19, x, 2.43, z - 1.63, steel);
  m.box(0.34, 0.20, 0.41, x, 2.42, z - 3.16, hex(0x555456));
  m.box(0.17, 0.06, 0.21, x, 2.33, z - 3.17, hex(0xd9d1af));
}

function windowPane(m, window, hex, scale) {
  const { x, z, axis, side, width: w, height: h, sill } = window;
  const y = sill + h / 2;
  const trim = hex(window.trim === 'oak' ? WOOD : WHITE);
  function piece(offset, dy, depth, width, height, thickness, shade) {
    wallBox(m, axis, x + (axis === 'x' ? offset : side * depth), y + dy,
      z + (axis === 'x' ? side * depth : offset), width, height, thickness, shade);
  }
  if (window.dormer) {
    piece(0, 0, 0, w + 0.23, h + 0.19, 0.15, trim);
    const ridge = [x, sill + h + 0.47, z];
    m.tri([x - w * 0.63, sill + h + 0.06, z], [x + w * 0.63, sill + h + 0.06, z],
      ridge, hex(CREAM), [0, 0, side]);
  }
  piece(0, 0, 0.087, w + 0.17, h + 0.12, 0.038, trim);
  piece(0, h / 4, 0.114, w - 0.11, h / 2 - 0.045, 0.016, hex(0x91b7c7));
  piece(0, -h / 4, 0.114, w - 0.11, h / 2 - 0.045, 0.016, hex(0x899d7b));
  piece(0, 0, 0.136, w, 0.046, 0.036, trim);
  piece(0, -h / 2 - 0.024, 0.125, w + 0.24, 0.06, 0.16, scale(trim, 1.13));
  for (const s of [-1, 1]) piece(s * (w - 0.036) / 2, 0, 0.14, 0.042, h, 0.055, trim);
  if (window.muntins) {
    for (const s of [-1, 1]) piece(s * w / 6, 0, 0.126, 0.021, h - 0.06, 0.019, trim);
    piece(0, -h / 4, 0.126, w - 0.09, 0.021, 0.019, trim);
  }
  if (window.blind) {
    const wood = window.blind === 'wood';
    const shade = hex(wood ? 0xbda47e : 0xe1ddd1);
    for (let at = wood ? -h * 0.091 : -h / 2 + 0.07; at < h / 2 - 0.04; at += 0.055) {
      piece(0, at, 0.145, w - 0.12, 0.036, 0.027, wood ? scale(shade, 0.91 + 0.12 * Math.cos(at * 46)) : shade);
    }
    if (wood) {
      piece(0, -h * 0.108, 0.146, w - 0.10, 0.038, 0.044, hex(0x8f7254));
      for (const offset of [-w * 0.31, w * 0.31]) piece(offset, h * 0.18, 0.162, 0.013, h * 0.58, 0.011, hex(0xd0bc94));
    }
  }
}

function stairs(m, layout, hex, scale) {
  const { stair: s, levelY } = layout;
  const d = (s.top - s.bottom) / s.steps, h = s.rise / s.steps;
  const oak = hex(OAK), white = hex(WHITE), rail = hex(WOOD);
  for (let i = 0; i < s.steps; i++) {
    const z = s.bottom + (i + 0.5) * d;
    const y = (i + 1) * h - levelY;
    m.box(s.w - 0.045, 0.049, d + 0.034, s.x, y - 0.0245, z - 0.013, scale(oak, 0.88 + (i * 7 % 5) * 0.051));
    m.box(s.w - 0.055, h - 0.044, 0.045, s.x, y - 0.047 - (h - 0.044) / 2, z - d / 2 - 0.004, white);
  }
  const left = s.x - s.w / 2 + 0.021, right = s.x + s.w / 2 - 0.021;
  m.beam([left, 0.87 - levelY, s.bottom + 0.05], [left, s.rise + 0.87 - levelY, s.top], 0.036, 0.036, rail, 8);
  for (const fraction of [0.17, 0.49, 0.80]) {
    const z = s.bottom + fraction * (s.top - s.bottom);
    m.beam([left - 0.06, 0.83 + s.rise * fraction - levelY, z],
      [left + 0.035, 0.87 + s.rise * fraction - levelY, z], 0.020, 0.020, rail, 7);
  }
  if (layout.floor) {
    const len = s.top - s.bottom;
    const middle = (s.top + s.bottom) / 2;
    for (const z of [s.bottom + 0.02, middle, s.top - 0.02]) {
      m.box(0.106, 0.97, 0.106, right, 0.48, z, rail);
    }
    for (let z = s.bottom + 0.17; z < s.top - 0.08; z += 0.126) {
      m.beam([right, 0.05, z], [right, 0.92, z], 0.021, 0.021, white, 8);
    }
    m.box(0.095, 0.057, len + 0.045, right, 0.921, middle, rail);
    m.box(0.087, 0.082, len + 0.04, right, 0.039, middle, rail);
    return;
  }
  for (let i = 1; i < s.steps; i++) {
    const z = s.bottom + i * d;
    const y = i * h;
    m.box(0.038, 0.80, 0.038, right, y + 0.40, z, white);
  }
  m.beam([right, 0.80, s.bottom], [right, s.rise + 0.80, s.top], 0.038, 0.038, rail, 8);
}

function rug(m, x, z, w, d, shade, hex) {
  m.box(w, 0.008, d, x, 0.010, z, hex(0x6b4c3a));
  m.box(w - 0.12, 0.006, d - 0.12, x, 0.016, z, hex(shade));
  for (const s of [-1, 1]) {
    m.box(w - 0.24, 0.003, 0.020, x, 0.021, z + s * (d / 2 - 0.13), hex(0xd1ba91));
    m.box(0.020, 0.003, d - 0.24, x + s * (w / 2 - 0.13), 0.021, z, hex(0xd1ba91));
  }
}

function sittingRug(m, hex) {
  const x = -4.33, z = -4.63, w = 2.57, d = 2.89;
  const field = hex(0xb8b7ab), border = hex(0x606d72), ink = hex(0x798485), ivory = hex(0xd4cbb6);
  m.box(w, 0.011, d, x, 0.010, z, border);
  m.box(w - 0.27, 0.006, d - 0.27, x, 0.018, z, field);
  for (const side of [-1, 1]) {
    m.box(w - 0.08, 0.002, 0.026, x, 0.018, z + side * (d / 2 - 0.047), ivory);
    m.box(0.026, 0.002, d - 0.08, x + side * (w / 2 - 0.047), 0.018, z, ivory);
  }
  const diamond = (cx, cz, rx, rz, y, colour) => m.quad(
    [cx - rx, y, cz], [cx, y, cz - rz], [cx + rx, y, cz], [cx, y, cz + rz], colour, [0, 1, 0]);
  for (let i = -2; i <= 2; i++) {
    for (let j = -2; j <= 2; j++) {
      const cx = x + i * 0.41, cz = z + j * 0.48;
      diamond(cx, cz, 0.119, 0.170, 0.022, ink);
      diamond(cx, cz, 0.056, 0.089, 0.023, ivory);
      for (const s of [-1, 1]) {
        diamond(cx + s * 0.124, cz, 0.06, 0.061, 0.024, ink);
        diamond(cx, cz + s * 0.170, 0.048, 0.054, 0.024, ink);
      }
    }
  }
}

function wallsAlongRoom(layout, room) {
  const sides = [];
  const runs = layout.walls.map((coords) => ({ coords, bottom: 0 }));
  for (const { x, z, width, heading } of layout.doors) {
    const half = width / 2;
    const coords = Math.abs(Math.sin(heading)) < 0.5 ? [x - half, z, x + half, z] : [x, z - half, x, z + half];
    runs.push({ coords, bottom: 2.1 });
  }
  for (const { coords: [x0, z0, x1, z1], bottom } of runs) {
    const horizontal = z0 === z1;
    const fixed = horizontal ? z0 : x0;
    const edge = fixed - (horizontal ? room.z : room.x);
    const half = (horizontal ? room.d : room.w) / 2;
    if (Math.abs(Math.abs(edge) - half) > 0.001) continue;
    const centre = horizontal ? room.x : room.z;
    const span = (horizontal ? room.w : room.d) / 2;
    const start = Math.max(centre - span, horizontal ? x0 : z0);
    const end = Math.min(centre + span, horizontal ? x1 : z1);
    if (start < end - 0.005) sides.push({ horizontal, fixed, start, end, bottom, inward: -Math.sign(edge) });
  }
  return sides;
}

let checkPaper;
function utilityWallpaper(roomWalls) {
  if (!checkPaper) {
    const pixels = [];
    const shades = [[219, 216, 197, 255], [153, 151, 133, 255], [100, 101, 89, 255]];
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) pixels.push(...shades[Number(x >= 4) + Number(y >= 4)]);
    }
    checkPaper = new THREE.DataTexture(new Uint8Array(pixels), 8, 8);
    checkPaper.colorSpace = THREE.SRGBColorSpace;
    checkPaper.wrapS = checkPaper.wrapT = THREE.RepeatWrapping;
    checkPaper.magFilter = THREE.LinearFilter;
    checkPaper.minFilter = THREE.LinearMipmapLinearFilter;
    checkPaper.generateMipmaps = true;
    checkPaper.needsUpdate = true;
  }
  const paper = new Mesher();
  for (const { horizontal, fixed, start, end, inward, bottom } of roomWalls) {
    const face = fixed + inward * 0.077;
    const at = (along, y) => horizontal ? [along, y, face] : [face, y, along];
    const normal = horizontal ? [0, 0, inward] : [inward, 0, 0];
    const lower = Math.max(0.095, bottom);
    paper.quad(at(start, lower), at(end, lower), at(end, 2.53), at(start, 2.53), [1, 1, 1], normal);
  }
  const geometry = paper.build(), uv = [];
  const repeat = 0.047;
  for (let i = 0; i < paper.p.length; i += 3) {
    uv.push(paper.p[i + (paper.n[i] === 0 ? 0 : 2)] / repeat, paper.p[i + 1] / repeat);
  }
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ map: checkPaper, color: 0xe3d9c7 }));
}

function groundTrim(m, group, layout, hex) {
  const crown = hex(0x513526), lip = hex(0x684734);
  const sage = hex(0x738175), band = hex(0xa6a48a), motif = hex(0x4c6156);
  for (const room of layout.rooms) {
    if (!['hall', 'bedroom', 'sitting', 'utility'].includes(room.detail)) continue;
    const borders = wallsAlongRoom(layout, room);
    for (const { horizontal, fixed, start, end, inward, bottom } of borders) {
      const piece = (y, h, reach, shade, lo = start, hi = end) => {
        const mid = (lo + hi) / 2;
        const face = fixed + inward * (0.075 + reach / 2);
        wallBox(m, horizontal ? 'x' : 'z', horizontal ? mid : face, y, horizontal ? face : mid,
          hi - lo, h, reach, shade);
      };
      piece(2.53, 0.14, 0.030, crown);
      piece(2.575, 0.047, 0.059, lip);
      if (room.detail !== 'bedroom' || bottom > 0) continue;
      piece(0.467, 0.771, 0.004, sage);
      piece(0.888, 0.076, 0.009, band);
      for (let lo = start + 0.02; lo + 0.058 < end; lo += 0.109) piece(0.889, 0.019, 0.012, motif, lo, lo + 0.058);
      piece(0.943, 0.034, 0.021, crown);
    }
    if (room.detail === 'utility') group.add(utilityWallpaper(borders));
  }
}

function hallSconce(m, x, z, hex) {
  const y = 1.79, brass = hex(0xa88347);
  m.beam([x, y, z], [x - 0.029, y, z], 0.068, 0.058, brass, 12);
  const arm = [[x - 0.021, y, z], [x - 0.079, y - 0.045, z], [x - 0.141, y - 0.035, z], [x - 0.175, y + 0.019, z]];
  for (let i = 1; i < arm.length; i++) m.beam(arm[i - 1], arm[i], 0.014, 0.013, brass, 8);
  m.beam([x - 0.175, y + 0.016, z], [x - 0.175, y + 0.045, z], 0.034, 0.038, brass, 12);
  m.beam([x - 0.175, y + 0.041, z], [x - 0.175, y + 0.125, z], 0.017, 0.013, hex(0xdfd1b4), 10);
}

function bedsideLamp(m, x, y, z, hex) {
  const brass = hex(0x907452);
  m.beam([x, y, z], [x, y + 0.027, z], 0.09, 0.08, brass, 12);
  m.beam([x, y + 0.025, z], [x, y + 0.29, z], 0.037, 0.021, brass, 10);
  m.beam([x, y + 0.208, z], [x, y + 0.391, z], 0.147, 0.088, hex(0xdbccad), 16);
  m.beam([x, y + 0.204, z], [x, y + 0.215, z], 0.149, 0.149, hex(0xb5a68b), 16);
}

function ceilingSlope(m, axis, fixed, start, end, inward, hex) {
  const point = (n, offset, y) => axis === 'x' ? [n, y, fixed + offset] : [fixed + offset, y, n];
  const shade = hex(0xe2ddd2);
  m.quad(point(start, 0, 1.035), point(end, 0, 1.035), point(end, inward * 0.90, 1.95),
    point(start, inward * 0.90, 1.95), shade, [0, 1, 0]);
  m.quad(point(start, 0, 1.035), point(end, 0, 1.035), point(end, inward * 0.90, 1.95),
    point(start, inward * 0.90, 1.95), shade, [0, -1, 0]);
}

export function daleDetails(m, glow, group, layout, hex, scale) {
  for (const w of layout.windows) windowPane(m, w, hex, scale);
  stairs(m, layout, hex, scale);
  if (layout.floor) {
    for (const [a, b] of [[-7.30, -5.56], [-3.90, -2.16], [-0.50, 0.90], [2.56, 4.75]]) {
      ceilingSlope(m, 'x', -6.88, a, b, 1, hex);
    }
    ceilingSlope(m, 'z', 10.85, -2.62, 8.86, -1, hex);
    rug(m, -4.93, -2.72, 2.66, 1.86, 0xbba588, hex);
    const strip = hex(0xb3b591);
    m.box(0.012, 0.106, 5.87, -7.218, 1.27, -3.72, strip);
    for (let z = -6.57; z < -0.77; z += 0.17) m.box(0.015, 0.037, 0.044, -7.209, 1.27, z, hex(0x707958));
    for (const z of [0.55, 5.08]) {
      m.beam([7.69, 2.46, z], [7.69, 2.93, z], 0.025, 0.020, hex(0x635c50), 8);
      m.beam([7.69, 2.40, z], [7.69, 2.55, z], 0.16, 0.13, hex(0xaaa496), 12);
      glow.beam([7.69, 2.36, z], [7.69, 2.43, z], 0.073, 0.105, hex(0xf0dfc5), 12);
      for (let i = 0; i < 4; i++) {
        const theta = Math.PI * i / 2 + 0.25;
        m.box(0.46, 0.025, 0.11, 7.69 + 0.34 * Math.cos(theta), 2.49,
          z - 0.34 * Math.sin(theta), hex(0x786b59), 0, theta);
      }
    }
    return;
  }
  groundTrim(m, group, layout, hex);
  sittingRug(m, hex);
  rug(m, 0.88, -6.21, 0.87, 0.81, 0xb8ab92, hex);
  rug(m, 0.44, 1.80, 0.79, 1.39, 0xb3a289, hex);
  rug(m, 3.71, -3.21, 1.03, 0.52, 0x687168, hex);
  for (const z of [-3.91, 0.30]) hallSconce(m, 1.30, z, hex);
  bedsideLamp(m, -7.24, 0.62, 2.49, hex);
  bedsideLamp(m, -8.23, 0.65, -3.35, hex);
  m.box(1.08, 0.050, 0.22, 3.37, 2.58, -1.52, hex(0x625c54));
  glow.box(1.03, 0.035, 0.18, 3.37, 2.545, -1.52, hex(0xf1ebd7));
  for (const door of layout.doors) if (door.kind === 'garage') garageTracks(m, door, hex);
  for (const x of [4.75, 8.47]) {
    for (const z of [2.28, 6.37]) {
      m.box(0.17, 0.05, 1.31, x, 2.603, z, hex(0x929491));
      glow.box(0.081, 0.029, 1.26, x, 2.57, z, hex(0xfff4de));
    }
  }
}

function woodBed(m, prop, w, d, h, hex, scale) {
  const wood = hex(0x563426), edge = hex(0x714935), quilt = hex(prop.colour);
  const posted = prop.kind === 'posted-bed';
  m.box(w, 0.205, d, 0, 0.40, 0, wood);
  m.box(w - 0.068, 0.21, d - 0.085, 0, 0.605, -0.011, hex(0xd7c8b0));
  m.box(w - 0.078, 0.055, d * 0.72, 0, 0.727, -d * 0.119, quilt);
  for (const s of [-1, 1]) {
    m.box(0.034, 0.245, d * 0.72, s * (w / 2 - 0.038), 0.608, -d * 0.119, scale(quilt, 0.92));
    m.box(w * 0.425, 0.113, 0.41, s * w * 0.231, 0.763, d * 0.323, hex(0xe5dcca), 0.075);
  }
  const head = d / 2 - 0.055, peak = posted ? 1.17 : h;
  m.box(w - 0.15, 0.58, 0.066, 0, 0.60, head, wood);
  function top(x) { return peak - 0.27 + 0.27 * Math.sqrt(Math.max(0, 1 - (x / (w / 2 - 0.067)) ** 2)); }
  for (let s = 0; s < 14; s++) {
    const x0 = (w - 0.135) * (s / 14 - 0.5), x1 = x0 + (w - 0.135) / 14;
    const ta = top(x0), tb = top(x1);
    for (const side of [-1, 1]) {
      const z = head + 0.033 * side;
      m.quad([x0, 0.85, z], [x1, 0.85, z], [x1, tb, z], [x0, ta, z], wood, [0, 0, side]);
    }
    m.quad([x0, ta, head - 0.033], [x1, tb, head - 0.033], [x1, tb, head + 0.033], [x0, ta, head + 0.033], edge, [0, 1, 0]);
  }
  for (const side of [-1, 1]) {
    for (const end of [-1, 1]) {
      const x = side * (w / 2 - 0.048), z = end * (d / 2 - 0.045);
      const height = posted ? (end > 0 ? h : h * 0.92) : (end > 0 ? 1.12 : 0.47);
      m.loft([[0, 0.035, 0.035], [0.13, 0.052, 0.052], [0.30, 0.041, 0.041],
        [0.45, 0.052, 0.052], [height - 0.015, 0.027, 0.027], [height, 0.008, 0.008]], 12, wood, M(x, 0, z));
      if (posted) m.beam([x, height - 0.19, z], [x, height - 0.137, z], 0.042, 0.024, edge, 12);
    }
  }
  if (posted) {
    const patches = [0x4f666c, 0x334349, 0xbaaa8d, 0x84887a, 0x706358, 0xddd2ba].map(hex);
    for (let i = 0; i < 6; i++) for (let j = 0; j < 5; j++) {
      const patch = patches[(i * 3 + j * 5 + i * j) % patches.length];
      m.box(w * 0.143, 0.007, d * 0.119, w * 0.147 * (i - 2.5), 0.756, d * (-0.118 + (j - 2) * 0.123), patch);
    }
    m.box(w - 0.07, 0.174, 0.035, 0, 0.477, -d / 2 + 0.032, edge);
  }
}

function utilityCounter(m, prop, w, d, h, hex, scale) {
  const wood = hex(prop.colour), surface = hex(0x7d594b), porcelain = hex(0xddd4b9);
  const offset = 0.14, sinkWidth = 0.59, sinkDepth = 0.42;
  m.box(w - 0.041, h - 0.115, d - 0.06, 0, (h - 0.115) / 2, 0.021, wood);
  for (const [start, end] of [[-w / 2, offset - sinkWidth / 2], [offset + sinkWidth / 2, w / 2]]) {
    m.box(end - start, 0.040, d, (start + end) / 2, h - 0.020, 0, surface);
  }
  for (const side of [-1, 1]) {
    m.box(sinkWidth, 0.04, (d - sinkDepth) / 2, offset, h - 0.02, side * (d + sinkDepth) / 4, surface);
    m.box(sinkWidth, 0.100, 0.033, offset, h - 0.039, side * (sinkDepth - 0.026) / 2, porcelain);
    m.box(0.033, 0.100, sinkDepth - 0.036, offset + side * (sinkWidth - 0.026) / 2, h - 0.039, 0, porcelain);
  }
  m.box(sinkWidth - 0.047, 0.013, sinkDepth - 0.054, offset, h - 0.077, 0, hex(0xbcb7a7));
  m.box(w, 0.09, 0.037, 0, h + 0.043, d / 2 - 0.018, surface);
  const metal = hex(0xb3ac9b);
  m.beam([offset, h - 0.01, 0.257], [offset, h + 0.149, 0.257], 0.021, 0.017, metal, 10);
  m.beam([offset, h + 0.149, 0.257], [offset, h + 0.198, 0.181], 0.017, 0.017, metal, 10);
  m.beam([offset, h + 0.198, 0.181], [offset, h + 0.172, 0.093], 0.017, 0.016, metal, 10);
  const bay = w / 5;
  for (let i = 0; i < 5; i++) {
    const x = bay * (i - 2);
    m.box(bay - 0.037, 0.55, 0.037, x, 0.356, -d / 2 + 0.008, scale(wood, 0.95));
    m.box(bay - 0.097, 0.47, 0.024, x, 0.356, -d / 2 - 0.005, scale(wood, 1.09));
    m.box(bay - 0.036, 0.122, 0.044, x, 0.724, -d / 2 + 0.007, scale(wood, 0.97));
    for (const [u, y] of [[x + bay * 0.32, 0.55], [x, 0.724]]) {
      m.beam([u, y, -d / 2 - 0.009], [u, y, -d / 2 - 0.038], 0.016, 0.022, metal, 8);
    }
  }
}

export function daleProp(m, prop, w, d, h, hex, scale) {
  if (prop.kind === 'posted-bed' || prop.kind === 'wood-bed') {
    woodBed(m, prop, w, d, h, hex, scale);
    return true;
  }
  if (prop.kind === 'utility-counter') {
    utilityCounter(m, prop, w, d, h, hex, scale);
    return true;
  }
  if (prop.kind === 'laundry-washer') {
    const ivory = hex(0xe1ded3);
    m.box(w, h - 0.16, d, 0, (h - 0.16) / 2, 0, ivory);
    m.box(w - 0.085, 0.026, d - 0.18, 0, h - 0.158, -0.053, hex(0xc6c3b9));
    m.box(w - 0.108, 0.023, d - 0.208, 0, h - 0.146, -0.053, ivory);
    m.box(w, 0.16, 0.153, 0, h - 0.08, d / 2 - 0.0765, ivory);
    m.box(w * 0.89, 0.092, 0.009, 0, h - 0.065, d / 2 - 0.157, hex(0xb9b9af));
    for (const [x, r] of [[-0.18, 0.038], [0.06, 0.019], [0.17, 0.019]]) {
      m.beam([x, h - 0.065, d / 2 - 0.158], [x, h - 0.065, d / 2 - 0.186], r, r * 0.84, hex(0xf1ede2), 12);
    }
    return true;
  }
  if (prop.kind === 'window-desk') {
    const wood = hex(0x7f5d42), steel = hex(0x3e4444);
    m.box(w, 0.033, d, 0, h - 0.017, 0, wood);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      m.box(0.026, h - 0.034, 0.028, sx * (w / 2 - 0.043), (h - 0.034) / 2, sz * (d / 2 - 0.047), steel);
    }
    m.box(w - 0.087, 0.028, d - 0.115, 0, 0.095, 0, wood);
    m.box(0.43, 0.018, 0.18, 0.04, h + 0.01, 0.061, steel);
    m.box(0.041, 0.18, 0.041, 0.04, h + 0.10, 0.081, steel);
    m.box(0.53, 0.31, 0.026, 0.04, h + 0.265, 0.072, steel);
    m.box(0.495, 0.272, 0.012, 0.04, h + 0.267, 0.055, hex(0x323936));
    return true;
  }
  if (prop.kind === 'dresser') {
    const wood = hex(0x6e422c), edge = hex(0x855840);
    m.box(w - 0.045, h - 0.09, d - 0.043, 0, (h - 0.09) / 2 + 0.048, 0.013, wood);
    m.box(w, 0.048, d, 0, h - 0.024, 0, edge);
    m.box(w - 0.012, 0.055, d - 0.012, 0, 0.055, 0, wood);
    for (const x of [-w * 0.239, w * 0.239]) for (const y of [0.21, 0.421, 0.63]) {
      m.box(w * 0.451, 0.190, 0.024, x, y, -d / 2 + 0.008, edge);
      m.box(0.092, 0.018, 0.021, x, y + 0.014, -d / 2 - 0.016, hex(0xa98959));
    }
    return true;
  }
  if (prop.kind === 'golf-cart') {
    buildGolfCart(m, hex(prop.colour), hex(0xd4c6a0));
    m.geometry(cartSteeringWheel(), null, M(-0.28, 1.12, -0.42, -1.0));
    for (const x of [-0.49, 0.49]) for (const z of [-0.82, 0.82]) {
      m.geometry(wheelGeometry(), null, M(x, 0.23, z, 0, 0, 0, 0.2, 0.23, 0.23));
    }
    return true;
  }
  if (prop.kind === 'garage-shelf') {
    const steel = hex(0x575a57);
    const bins = [0x44484a, 0x5e6d5c, 0x8f795a, 0xb4a58c, 0x6d3e37].map(hex);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      m.box(0.048, h, 0.049, sx * (w / 2 - 0.026), h / 2, sz * (d / 2 - 0.026), steel);
    }
    for (let shelf = 0; shelf < 4; shelf++) {
      const y = 0.11 + shelf * (h - 0.23) / 3;
      m.box(w, 0.034, d, 0, y, 0, steel);
      if (shelf === 3) continue;
      for (let c = 0; c < 5; c++) {
        const x = w * (c - 2) / 5;
        const height = 0.14 + ((c * 7 + shelf * 11) % 5) * 0.035;
        const colour = bins[(shelf + c * 3) % bins.length];
        m.box(w * 0.153, height, d * 0.78, x, y + height / 2 + 0.017, 0.01, colour);
        m.box(w * 0.171, 0.026, d * 0.81, x, y + height + 0.018, 0.01, scale(colour, 1.11));
      }
    }
    return true;
  }
  if (prop.kind === 'support-post') {
    m.box(w, h, d, 0, h / 2, 0, hex(0xc9c3aa));
    m.box(w + 0.039, 0.075, d + 0.038, 0, 0.0375, 0, hex(0x9b9686));
    return true;
  }
  if (prop.kind === 'built-in-shelf') {
    const shade = hex(WHITE);
    m.box(w, h, 0.034, 0, h / 2, d / 2 - 0.017, scale(shade, 0.92));
    for (const side of [-1, 1]) m.box(0.045, h, d, side * (w / 2 - 0.0225), h / 2, 0, shade);
    for (let y = 0.12; y < h; y += 0.39) m.box(w, 0.032, d, 0, y, 0, shade);
    m.box(w + 0.07, 0.067, d + 0.025, 0, h - 0.033, 0, shade);
    return true;
  }
  if (prop.kind === 'office-desk') {
    const desk = hex(0xa0805e), metal = hex(0x434345);
    m.box(w, 0.04, d, 0, h - 0.02, 0, desk);
    for (const s of [-1, 1]) {
      m.box(0.046, h - 0.04, 0.06, s * w * 0.40, (h - 0.04) / 2, 0.045, metal);
      m.box(0.05, 0.047, d - 0.035, s * w * 0.40, 0.0235, 0, metal);
    }
    for (const x of [-w * 0.23, w * 0.19]) {
      m.box(0.17, 0.024, 0.11, x, h + 0.012, d * 0.23, metal);
      m.box(0.034, 0.19, 0.032, x, h + 0.105, d * 0.24, metal);
      m.box(w * 0.36, 0.26, 0.031, x, h + 0.27, d * 0.25, metal);
      m.box(w * 0.33, 0.219, 0.007, x, h + 0.27, d * 0.25 - 0.019, hex(0x495763));
    }
    m.box(0.34, 0.018, 0.12, -0.04, h + 0.012, -d * 0.20, metal);
    return true;
  }
  if (prop.kind === 'bath-vanity') {
    const shade = hex(prop.colour);
    const porcelain = hex(0xebe9df), worktop = hex(0x343635);
    m.box(w - 0.03, h - 0.055, d - 0.045, 0, (h - 0.055) / 2, 0.015, shade);
    m.box(w, 0.055, d, 0, h - 0.0275, 0, worktop);
    for (const x of [-w * 0.26, w * 0.26]) {
      m.box(w * 0.39, 0.012, d * 0.62, x, h + 0.005, -d * 0.035, porcelain);
      m.box(w * 0.31, 0.013, d * 0.47, x, h + 0.010, -d * 0.035, hex(0xa4aba8));
      m.beam([x, h, d * 0.29], [x, h + 0.125, d * 0.29], 0.013, 0.013, hex(0xaaa9a2), 8);
      m.beam([x, h + 0.125, d * 0.29], [x, h + 0.125, d * 0.10], 0.013, 0.012, hex(0xaaa9a2), 8);
      m.box(w * 0.45, h - 0.16, 0.018, x, h * 0.49, -d / 2 + 0.009, scale(shade, 0.91));
      m.box(0.11, 0.018, 0.028, x, h - 0.18, -d / 2 - 0.002, hex(0xa39f90));
    }
    m.box(w - 0.075, 0.76, 0.05, 0, h + 0.56, d / 2 - 0.02, porcelain);
    m.box(w - 0.13, 0.70, 0.012, 0, h + 0.56, d / 2 - 0.052, hex(0x9baaaa));
    for (const x of [-w * 0.3, 0, w * 0.3]) m.box(0.23, 0.11, 0.09, x, h + 1.045, d / 2 - 0.075, porcelain);
    return true;
  }
  if (['closet', 'utility-cabinets'].includes(prop.kind)) {
    const shade = hex(prop.colour ?? OAK);
    const cols = w > 1.22 ? 3 : 2;
    const step = w / cols;
    m.box(w, h, d, 0, h / 2, 0, shade);
    for (let i = 0; i < cols; i++) {
      const x = step * (i + 0.5 - cols / 2);
      m.box(step - 0.022, h - 0.10, 0.029, x, h * 0.51, -d / 2, scale(shade, 0.86));
      m.box(step - 0.088, h - 0.22, 0.031, x, h * 0.51, -d / 2 - 0.014, scale(shade, 1.11));
      m.box(0.035, 0.103, 0.031, x - step / 2 + 0.077, h * 0.48, -d / 2 - 0.037, hex(0xb6aa91));
    }
    m.box(w + 0.024, 0.058, d + 0.024, 0, h - 0.029, 0, scale(shade, 1.23));
    return true;
  }
  if (prop.kind === 'dale-shower') {
    const ceramic = hex(0xeeeae2);
    m.box(w, 0.48, d, 0, 0.24, 0.005, ceramic);
    m.box(w - 0.15, 0.009, d - 0.18, 0, 0.487, 0, hex(0xc8ccc1));
    m.box(w, 0.067, 0.082, 0, 0.49, -d / 2 + 0.04, ceramic);
    m.beam([-w / 2, h, -d / 2], [w / 2, h, -d / 2], 0.014, 0.014, hex(0xa6a39a), 8);
    for (let i = 0; i < 26; i++) {
      const x = -w / 2 + 0.16 + i * (w - 0.31) / 26;
      const z = -d / 2 + (i % 2) * 0.044;
      m.box((w - 0.31) / 25, h - 0.49, 0.027, x, (0.45 + h) / 2, z,
        hex(i % 2 ? 0x657353 : 0x839073));
    }
    return true;
  }
  return false;
}
