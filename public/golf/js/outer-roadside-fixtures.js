import { Color } from 'three';
import { SURFACE } from './config.js';
import { MAT } from './houses.js';

const tint = (hex) => new Color(hex).toArray();
const galvanized = tint('#c0bdb2');
const reflector = tint('#e1e4df');
const ink = tint('#33342d');
const oldWood = ['#77776a', '#858273', '#6d7061'].map(tint);
const grass = ['#8e8358', '#849052', '#9a905b', '#aea171'].map(tint);

const chart = {
  R: [30, 17, 17, 30, 20, 18, 17], A: [14, 17, 17, 31, 17, 17, 17], I: [31, 4, 4, 4, 4, 4, 31],
  L: [16, 16, 16, 16, 16, 16, 31], O: [14, 17, 17, 17, 17, 17, 14], D: [30, 17, 17, 17, 17, 17, 30],
  C: [15, 16, 16, 16, 16, 16, 15], S: [15, 16, 16, 14, 1, 1, 30],
  N: [17, 25, 25, 21, 19, 19, 17], G: [14, 17, 16, 23, 17, 17, 15],
};

function crossbuck(buf, world, item) {
  const { x, z } = item;
  const ground = world.terrainHeightAt(x, z);
  const post = (y, dx, dz) => [x + dx + 0.14 * y / 3.41, ground + y, z + dz - 0.02 * y / 3.41];
  const postCorners = [[-.069, -.066], [.069, -.066], [.069, .066], [-.069, .066]];
  for (let i = 0; i < 4; i++) {
    const [a, b] = [postCorners[i], postCorners[(i + 1) % 4]];
    buf.face([post(-.04, ...a), post(-.04, ...b), post(3.41, ...b), post(3.41, ...a)],
      oldWood[i % oldWood.length], MAT.WOOD, [[0, 0], [.14, 0], [.14, 3.45], [0, 3.45]]);
  }
  buf.face(postCorners.map(p => post(3.41, ...p)), oldWood[1], MAT.WOOD);

  const blade = (angle, label, hinge) => {
    const c = Math.cos(angle), s = Math.sin(angle);
    const p = (u, v, depth) => [x + .215 + hinge + depth, ground + 3.03 + u*s + v*c, z - u*c + v*s];
    const outline = [[-.70, -.106], [.70, -.106], [.70, .106], [-.70, .106]];
    const back = outline.map(([u, v]) => p(u, v, 0));
    const front = outline.map(([u, v]) => p(u, v, .022));
    buf.face(back.slice().reverse(), galvanized, MAT.METAL);
    buf.face(front, reflector, MAT.PLAIN);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      buf.face([back[i], back[j], front[j], front[i]], galvanized, MAT.METAL);
    }
    const step = .0215;
    const left = -((label.length * 6 - 1) * step) / 2;
    [...label].forEach((letter, i) => chart[letter].forEach((row, j) => {
      for (let bit = 0; bit < 5; bit++) {
        if (!(row & 1 << (4 - bit))) continue;
        const u = left + (i * 6 + bit) * step, v = 3.5 * step - j * step;
        buf.face([p(u, v, .023), p(u+step, v, .023),
          p(u+step, v-step, .023), p(u, v-step, .023)], ink, MAT.PLAIN);
      }
    }));
  };
  blade(.81, 'RAILROAD', 0);
  blade(-.81, 'CROSSING', .023);
  const sticker = (across, height) => [x - .012, ground + height, z + across];
  buf.face([sticker(-.12, 1.73), sticker(.12, 1.73), sticker(.12, 1.98), sticker(-.12, 1.98)],
    reflector, MAT.PLAIN);
}

function railBar(buf, world, { x, z0, z1 }) {
  const p = (x, z) => [x, world.roadHeightAt(x, z, 18569921) + .091, z];
  buf.face([p(x-.16, z0), p(x+.16, z0), p(x+.16, z1), p(x-.16, z1)],
    reflector, MAT.PLAIN);
}

function fieldVerge(buf, world, { z }) {
  for (let i = 0; i < 100; i++) {
    const along = z - 20 + ((i * 47) % 101) * .398;
    const east = i % 2 ? 1 : -1;
    const center = 2986.49 + (along - 2927.59) * (2993.70 - 2986.49) / (3426.79 - 2927.59);
    const x = center + east * (3.1 + ((i * 31) % 53) * .048);
    if (world.surfaceAt(x, along) !== SURFACE.ROUGH) continue;
    const y = world.terrainHeightAt(x, along);
    const height = .14 + ((i * 29) % 37) * .006;
    for (let branch = 0; branch < 3; branch++) {
      const angle = i * 1.61 + branch * 2.05;
      const dx = Math.cos(angle), dz = Math.sin(angle);
      buf.face([[x - dz * .028, y - .01, along + dx * .028],
        [x + dz * .028, y - .01, along - dx * .028],
        [x + dx * .11, y + height, along + dz * .11]], grass[(i + branch) % grass.length], MAT.PLAIN);
    }
  }
}

function routeMarker(buf, world, { x, z, width, height, top, label, face }, signs) {
  const [fx, fz] = face;
  const ground = world.terrainHeightAt(x, z);
  const p = (across, lift, offset) => [x + fz * across + fx * offset, ground + lift, z - fx * across + fz * offset];
  const corners = (half, bottom, upper, offset) => [
    p(-half, bottom, offset), p(half, bottom, offset), p(half, upper, offset), p(-half, upper, offset),
  ];
  const post = [
    p(-.029, -.08, -.014), p(.029, -.08, -.014), p(.029, -.08, .018), p(-.029, -.08, .018),
  ];
  const crown = post.map(([x, y, z]) => [x, y + top + .04, z]);
  for (let i = 0; i < post.length; i++) {
    const next = (i + 1) % post.length;
    buf.face([post[i], post[next], crown[next], crown[i]], galvanized, MAT.METAL);
  }
  buf.face(corners(width / 2, top - height, top, .027), ink, MAT.PLAIN);
  buf.face(corners(width / 2, top - height, top, .010).reverse(), galvanized, MAT.METAL);
  signs.push({ text: label, corners: corners(width / 2 - .040, top - height + .039, top - .039, .029) });
}

export function buildOuterRoadsideItem(buf, world, item, signs = []) {
  if (item.type === 'roadside-crossbuck') crossbuck(buf, world, item);
  if (item.type === 'roadside-rail-bar') railBar(buf, world, item);
  if (item.type === 'roadside-field-verge') fieldVerge(buf, world, item);
  if (item.type === 'roadside-route-marker') routeMarker(buf, world, item, signs);
}
