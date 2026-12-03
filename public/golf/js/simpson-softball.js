import * as THREE from 'three';

// World metres traced on the 2023 MSDIS and 2024 NAIP aerials. The 2020 3DEP
// returns constrain the backstop, stand rise and four identifiable floodlights.
export const SIMPSON_SOFTBALL = Object.freeze({
  home: [8.88, 599.0],
  bases: [[23.33, 612.08], [10.33, 626.42], [-4.30, 613.13]],
  pitcher: [9.82, 612.05],
  backstop: [[-2.42, 598.09], [4.06, 591.47], [11.28, 590.97], [18.67, 596.47]],
  wings: [
    [[-3.92, 599.72], [-9.24, 605.94], [-13.45, 611.80]],
    [[20.32, 597.74], [26.54, 602.54], [27.04, 602.76]],
  ],
  outfield: [
    [-14.89, 613.84], [-16.47, 616.86], [-22.72, 625.35], [-27.36, 636.85], [-29.37, 645.08],
    [-27.43, 655.05], [-23.41, 665.09], [-19.45, 673.24], [-16.55, 678.02], [-9.90, 680.27],
    [0.29, 683.81], [12.52, 685.07], [24.11, 684.77], [38.48, 681.93], [54.97, 674.96],
    [66.31, 664.75], [74.83, 653.90], [77.32, 649.25],
  ],
  apron: [
    [[-10.28, 605.12], [-8.09, 606.63], [-2.42, 599.53], [1.37, 595.56], [4.21, 592.20],
      [10.83, 591.38], [11.58, 588.81], [3.40, 588.81], [-0.78, 593.26], [-4.54, 597.66]],
    [[10.48, 589.15], [12.29, 588.19], [18.70, 593.91], [27.70, 600.91], [27.03, 603.40],
      [21.34, 601.18], [16.43, 597.29], [11.03, 592.01]],
  ],
  // The longitudinal footprints are visible. Bench sections and their heights are estimates.
  benches: [
    [[-9.18, 602.98], [-5.93, 599.43]],
    [[20.94, 598.94], [25.68, 602.07]],
  ],
  stand: { front: [0.24, 591.65], rear: [-4.98, 588.16], width: 4.28, rows: 7 },
  // Head spacing and fittings are modeled from the height and aerial profiles.
  lights: [[-2.08, 599.05, 15.6], [18.89, 596.41, 15.4], [-16.25, 616.74, 15.5], [36.54, 610.39, 15.7]],
  gates: [[-3.17, 598.91], [19.50, 597.11], [-14.17, 612.82]],
});

const STEEL = 0x889193;
const ALUMINUM = 0xa6b2b1;
const DARK = 0x535b57;
const PAINT = 0xe7dfcf;

function strip(a, b, width) {
  const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
  const length = Math.hypot(dx, dz);
  const x = -dz * width / (2 * length);
  const z = dx * width / (2 * length);
  return [[a[0] + x, a[1] + z], [b[0] + x, b[1] + z], [b[0] - x, b[1] - z], [a[0] - x, a[1] - z]];
}

function beam(draw, a, b, width, bottomA, bottomB, height, colour) {
  const ring = strip(a, b, width);
  const floor = ring.map(([x, z], i) => [x, i === 0 || i === 3 ? bottomA : bottomB, z]);
  const top = floor.map(([x, y, z]) => [x, y + height, z]);
  draw.quad(...top, colour);
  draw.quad(floor[3], floor[2], floor[1], floor[0], colour);
  for (let i = 0; i < ring.length; i++) {
    const j = (i + 1) % ring.length;
    draw.quad(floor[i], floor[j], top[j], top[i], colour);
  }
}

function paintField(draw, { home, bases, pitcher, apron }) {
  for (const border of apron) draw.polygon(border, .052, 0xa9a08c, 2);
  for (const [x, z] of bases) {
    draw.polygon([[x - .21, z], [x, z - .21], [x + .21, z], [x, z + .21]], .073, 0xe8e2d7, 0);
  }
  const [x, z] = home;
  draw.polygon([[x, z - .16], [x - .216, z + .06], [x - .216, z + .275],
    [x + .216, z + .275], [x + .216, z + .06]], .077, 0xe8dfce, 0);
  const [px, pz] = pitcher;
  draw.polygon([[px - .305, pz - .076], [px + .305, pz - .076], [px + .305, pz + .076],
    [px - .305, pz + .076]], .069, 0xded5c6, 0);

  // Use the surveyed bag positions rather than forcing a regulation-size square.
  // Weathered, seasonal chalk is limited to the visible clay near the bag lines.
  for (const end of [bases[0], bases[2]]) {
    const delta = [end[0] - x, end[1] - z];
    for (let i = 0; i < 8; i++) {
      const a = .035 + i * .125;
      const b = a + .107;
      draw.polygon(strip([x + delta[0] * a, z + delta[1] * a],
        [x + delta[0] * b, z + delta[1] * b], .061), .078, i % 2 ? 0xd0c0a7 : PAINT, 0);
    }
  }
}

function seatBenches(world, draw, benches) {
  for (const [a, b] of benches) {
    const base = a.map((v, i) => (v + b[i]) / 2);
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const offset = [(b[1] - a[1]) / length * .21, (a[0] - b[0]) / length * .21];
    const y = world.heightAt(...base);
    beam(draw, a, b, .36, y + .46, y + .46, .053, ALUMINUM);
    beam(draw, a.map((v, i) => v + offset[i]), b.map((v, i) => v + offset[i]), .08,
      y + .74, y + .74, .115, STEEL);
    for (const t of [.1, .5, .9]) {
      const [x, z] = a.map((v, i) => v + (b[i] - v) * t);
      draw.box(x - .038, x + .038, world.heightAt(x, z), y + .49, z - .038, z + .038, DARK);
      draw.box(x + offset[0] - .027, x + offset[0] + .027, y + .46, y + .87,
        z + offset[1] - .027, z + offset[1] + .027, STEEL);
    }
  }
}

function spectatorStand(world, draw, { front, rear, width, rows }) {
  const deep = [rear[0] - front[0], rear[1] - front[1]];
  const length = Math.hypot(...deep);
  const right = [-deep[1] / length, deep[0] / length];
  const point = (step, side) => front.map((v, i) => v + step * deep[i] / rows + right[i] * side);
  const y = world.heightAt(...front);
  for (let i = 0; i < rows; i++) {
    const [a, b] = [-width / 2, width / 2].map(side => point(i + .5, side));
    const top = y + .28 + i * .29;
    beam(draw, a, b, .49, top - .095, top - .095, .064, STEEL);
    beam(draw, point(i + .77, -width / 2), point(i + .77, width / 2), .28, top + .28, top + .28, .066, ALUMINUM);
    for (const side of [-1, 1]) {
      const [x, z] = point(i + .74, side * .39 * width);
      draw.box(x - .045, x + .045, world.heightAt(x, z), top + .32, z - .045, z + .045, DARK);
    }
  }
  const rail = y + .28 + (rows - 1) * .29 + .98;
  beam(draw, point(rows, -width / 2), point(rows, width / 2), .052, rail, rail, .050, STEEL);
  for (const side of [-width / 2, 0, width / 2]) {
    const [x, z] = point(rows, side);
    draw.box(x - .036, x + .036, y + 1.84, rail + .05, z - .036, z + .036, STEEL);
  }
}

function fieldLights(world, draw, lights) {
  for (const [x, z, h] of lights) {
    const base = world.heightAt(x, z);
    const top = base + h;
    const delta = [10 - x, 627 - z];
    const length = Math.hypot(...delta);
    const aim = delta.map(v => v / length);
    const cross = [-aim[1], aim[0]];
    const position = (side, forward = 0) => [x + cross[0] * side + aim[0] * forward, z + cross[1] * side + aim[1] * forward];
    draw.box(x - .32, x + .32, base - .04, base + .53, z - .32, z + .32, 0x9d9b90);
    draw.box(x - .10, x + .10, base + .48, top - 3, z - .10, z + .10, DARK);
    draw.box(x - .071, x + .071, top - 3.04, top - .45, z - .071, z + .071, STEEL);
    for (const y of [top - .97, top - .32]) {
      beam(draw, position(-1.12), position(1.12), .092, y, y, .075, STEEL);
      for (const offset of [-.78, -.26, .26, .78]) {
        beam(draw, position(offset - .17, .10), position(offset + .17, .10), .25, y - .068, y - .068, .241, DARK);
        beam(draw, position(offset - .126, .236), position(offset + .126, .236), .032, y - .027, y - .027, .154, 0xdfded0);
      }
    }
  }
}

function chainMaterial() {
  const size = 32;
  const pixels = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const rising = (x + y) % size;
      const falling = (x - y + size) % size;
      const distance = Math.min(rising, size - rising, falling, size - falling);
      pixels.set([255, 255, 255, distance <= 1 ? 255 : 0], (y * size + x) * 4);
    }
  }
  const weave = new THREE.DataTexture(pixels, size, size);
  weave.wrapS = weave.wrapT = THREE.RepeatWrapping;
  weave.minFilter = THREE.LinearMipmapLinearFilter;
  weave.magFilter = THREE.LinearFilter;
  weave.generateMipmaps = true;
  weave.needsUpdate = true;
  return new THREE.MeshLambertMaterial({ color: 0x828b83, map: weave, alphaTest: .28,
    side: THREE.DoubleSide });
}

function fencing(world, draw, { backstop, wings, outfield }) {
  const positions = [];
  const uv = [];
  const profiles = [[backstop, 3.70], ...wings.map(path => [path, 1.83]), [outfield, 1.38]];
  for (const [path, height] of profiles) {
    let walked = 0;
    for (let i = 0; i < path.length - 1; i++) {
      const a = path[i], b = path[i + 1];
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const count = Math.ceil(length / 2.85);
      const post = (x, z) => {
        const y = world.heightAt(x, z);
        draw.box(x - .041, x + .041, y - .025, y + height + .07, z - .041, z + .041, STEEL);
      };
      for (let j = 0; j < count; j++) {
        const u = a.map((v, k) => v + (b[k] - v) * j / count);
        const v = a.map((n, k) => n + (b[k] - n) * (j + 1) / count);
        const uy = world.heightAt(...u);
        const vy = world.heightAt(...v);
        const bottom = .095;
        const top = height - .022;
        const vertices = [[u[0], uy + bottom, u[1]], [v[0], vy + bottom, v[1]],
          [v[0], vy + top, v[1]], [u[0], uy + top, u[1]]];
        const from = (walked + j * length / count) / .078;
        const to = (walked + (j + 1) * length / count) / .078;
        const far = (top - bottom) / .095;
        const textureCoords = [[from, 0], [to, 0], [to, far], [from, far]];
        for (const corner of [0, 1, 2, 0, 2, 3]) {
          positions.push(...vertices[corner]);
          uv.push(...textureCoords[corner]);
        }
        post(...u);
        beam(draw, u, v, .041, uy + height, vy + height, .052, STEEL);
      }
      if (i === path.length - 2) post(...b);
      walked += length;
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  const mesh = new THREE.Mesh(geometry, chainMaterial());
  mesh.name = 'Simpson softball chain-link';
  return mesh;
}

export function buildSimpsonSoftball(world, mesher) {
  const group = new THREE.Group();
  group.name = 'Simpson Park softball diamond';
  const paint = mesher(world);
  const fixtures = mesher(world);
  const survey = SIMPSON_SOFTBALL;
  paintField(paint, survey);
  seatBenches(world, fixtures, survey.benches);
  spectatorStand(world, fixtures, survey.stand);
  fieldLights(world, fixtures, survey.lights);
  const mesh = fencing(world, fixtures, survey);
  group.add(paint.mesh('Simpson softball apron and field markings'),
    fixtures.mesh('Simpson softball stands, rails and floodlights'), mesh);
  return group;
}
