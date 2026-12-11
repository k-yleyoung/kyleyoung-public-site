// Cosmetic equipment in ball-local coordinates. Launch and club fitting stay in clubs.js.
import * as THREE from 'three';
import { CLUBS } from './clubs.js';
import { Mesher } from './vehicles-view.js';

const shade = hex => new THREE.Color(hex).toArray();
const STEEL = shade(0xc4cbd0), SHAFT = shade(0x9da9ad), DARK = shade(0x293138);
const CROWN = shade(0x263c45), SOLE = shade(0x65757c), GROOVE = shade(0x566368);
const LINE = shade(0xe5e9dd), RUBBER = shade(0x303534), GRIP_BAND = shade(0x697971);

const profiles = new Map(CLUBS.map((club, index) => {
  const kind = index < 3 ? 'wood' : club.id === 'PT' ? 'putter' : 'iron';
  const iron = Math.max(0, (index - 3) / 9);
  const [x, y, width, height, depth] = kind === 'wood'
    ? [-0.44 + index * 0.014, 0.942 - index * 0.017, 0.109 - index * 0.010, 0.048 - index * 0.007, 0.098 - index * 0.013]
    : kind === 'putter' ? [-0.318, 0.815, 0.105, 0.025, 0.048]
      : [-0.403 + iron * 0.046, 0.929 - iron * 0.062, 0.087 + iron * 0.008, 0.036 + iron * 0.006, 0.020 + iron * 0.006];
  const grip = new THREE.Vector3(x, y, 0);
  const hosel = new THREE.Vector3(-width * 0.44, 0.028 + height * 0.32, 0.045 + depth * 0.13);
  const shaft = hosel.clone().sub(grip).normalize();
  return [club.id, { id: club.id, kind, loft: club.loft * Math.PI / 180, grip, hosel, shaft, width, height, depth }];
}));

export function golfClubProfile(id) { return profiles.get(id) ?? profiles.get('7I'); }

function head(m, { kind, loft, width, height, depth }) {
  const w = width * 0.5, sole = 0.004, top = sole + height;
  const iron = kind === 'iron', putter = kind === 'putter';
  const centerY = sole + height * 0.48;
  const intercept = 0.0225 / Math.cos(loft), rise = Math.tan(loft);
  const faceZ = y => intercept + (y - 0.02135) * rise;
  const outline = [[-w * 0.81, sole], [w * 0.79, sole], [w, sole + height * 0.23],
    [w, top - height * 0.14], [w * 0.78, top], [-w * 0.63, top - (iron ? 0.005 : 0)],
    [-w, top - height * 0.29], [-w, sole + height * 0.21]];
  const front = outline.map(([x, y]) => [x, y, faceZ(y)]);
  const backShoulder = outline.map(([x, y]) => [x * (iron ? 0.93 : 0.96), y + 0.002, faceZ(y) + depth * 0.40]);
  const back = outline.map(([x, y]) => [x * (putter ? 0.80 : iron ? 0.83 : 0.63), centerY + (y - centerY) * 0.62, faceZ(centerY) + depth]);
  const center = [0, centerY, faceZ(centerY)];
  const backCenter = [0, centerY, faceZ(centerY) + depth];
  for (let i = 0; i < outline.length; i++) {
    const j = (i + 1) % outline.length;
    const [x, y] = outline[i], [nextX, nextY] = outline[j];
    const want = [(x + nextX) * 0.5, (y + nextY) * 0.5 - centerY, 0];
    const rim = want[1] < 0 ? SOLE : iron ? STEEL : CROWN;
    m.tri(center, front[i], front[j], STEEL, [0, 0, -1]);
    m.quad(front[i], backShoulder[i], backShoulder[j], front[j], rim, want);
    m.quad(backShoulder[i], back[i], back[j], backShoulder[j], rim, want);
    m.tri(backCenter, back[i], back[j], iron ? SHAFT : DARK, [0, 0, 1]);
  }
  const lines = putter ? 3 : iron ? 6 : 4;
  for (let i = 1; i <= lines; i++) {
    const y = sole + height * (0.15 + 0.68 * i / (lines + 1));
    const ty = y + (putter ? 0.0008 : 0.0010), gw = w * (0.67 + i * 0.02);
    m.quad([-gw, y, faceZ(y) - 0.00045], [gw, y, faceZ(y) - 0.00045],
      [gw, ty, faceZ(ty) - 0.00045], [-gw, ty, faceZ(ty) - 0.00045], GROOVE, [0, 0, -1]);
  }
  if (!iron) {
    const start = faceZ(top) + depth * 0.05;
    const rear = faceZ(top) + depth * 0.32;
    const stripe = putter ? 0.003 : 0.005;
    m.quad([-stripe, top + 0.002, start], [stripe, top + 0.002, start],
      [stripe, top + 0.004, rear], [-stripe, top + 0.004, rear], LINE, [0, 1, 0]);
  }
}

export function golfClubGeometry(profile) {
  const { grip, hosel, shaft, kind } = profile;
  const m = new Mesher();
  const along = distance => grip.clone().addScaledVector(shaft, distance).toArray();
  m.beam(along(-0.116), along(0.131), kind === 'putter' ? 0.021 : 0.017, 0.012, RUBBER, 8);
  m.beam(along(-0.104), along(-0.099), 0.017, 0.017, GRIP_BAND, 8);
  m.beam(along(0.113), along(0.118), 0.013, 0.013, GRIP_BAND, 8);
  m.beam(along(0.129), hosel.toArray(), 0.008, 0.005, kind === 'wood' ? DARK : SHAFT, 8);
  const collar = hosel.clone().addScaledVector(shaft, -0.036);
  m.beam(collar.toArray(), hosel.toArray(), 0.008, 0.012, kind === 'wood' ? DARK : STEEL, 8);
  head(m, profile);
  return m.build().translate(-grip.x, -grip.y, -grip.z);
}
