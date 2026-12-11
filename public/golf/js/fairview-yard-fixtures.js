// The blue-rimmed trampoline and the orange practice net visible in the east
// lawn. Scale and bearings come from the 0955 and 0956 camera projection.
import * as THREE from 'three';
import { MAT } from './houses.js';

const linear = hex => new THREE.Color(hex).toArray();
const PAD = linear('#2550b8');
const STEEL = linear('#3d4743');
const FABRIC = linear('#242628');
const MESH = linear('#222725');
const ORANGE = linear('#ee6a42');
const NET = linear('#77716a');
const TAU = Math.PI * 2;

function rod(buf, first, last, radius, colour, sides = 5) {
  const a = new THREE.Vector3(...first);
  const b = new THREE.Vector3(...last);
  const axis = b.clone().sub(a).normalize();
  const x = new THREE.Vector3(Math.abs(axis.y) > .92 ? 1 : 0, Math.abs(axis.y) > .92 ? 0 : 1, 0);
  x.cross(axis).normalize().multiplyScalar(radius);
  const z = axis.clone().cross(x);
  const offset = at => x.clone().multiplyScalar(Math.cos(at)).addScaledVector(z, Math.sin(at));
  let prev = offset(0);
  for (let i = 1; i <= sides; i++) {
    const next = offset(i / sides * TAU);
    buf.face([a.clone().add(prev).toArray(), a.clone().add(next).toArray(),
      b.clone().add(next).toArray(), b.clone().add(prev).toArray()], colour, MAT.PLAIN);
    prev = next;
  }
}

function trampoline(buf, world, { x, z, radius }) {
  const y = world.heightAt(x, z) + .62;
  const point = (angle, radial, height) => [x + radial * Math.cos(angle), y + height, z + radial * Math.sin(angle)];
  const segments = 32;
  const rim = Array.from({ length: segments }, (_, i) => point(i / segments * TAU, radius - .05, 0));
  buf.face([...rim].reverse(), FABRIC, MAT.PLAIN);
  for (let i = 0; i < segments; i++) {
    const a = i / segments * TAU;
    const b = (i + 1) / segments * TAU;
    rod(buf, point(a, radius, 0), point(b, radius, 0), .063, PAD, 6);
    rod(buf, point(a, radius - .18, 1.48), point(b, radius - .18, 1.48), .021, MESH);
    for (let row = 1; row <= 9; row++) {
      const t = row / 10;
      rod(buf, point(a, radius - .18 * t, 1.48 * t), point(b, radius - .18 * t, 1.48 * t), .0028, MESH, 3);
    }
    const middle = (a + b) / 2;
    rod(buf, point(a, radius, .03), point(a, radius - .18, 1.48), .0033, MESH, 3);
    rod(buf, point(middle, radius, .03), point(middle, radius - .18, 1.48), .0033, MESH, 3);
    if (i % 4 !== 0) continue;
    const foot = point(a, radius - .18, 0);
    foot[1] = world.heightAt(foot[0], foot[2]);
    rod(buf, foot, point(a, radius, .03), .025, STEEL);
    rod(buf, point(a, radius, .015), point(a, radius + .015, .82), .038, STEEL);
    rod(buf, point(a, radius + .015, .82), point(a, radius - .18, 1.48), .033, STEEL);
  }
}

function practiceNet(buf, world, { x, z }) {
  const y = world.heightAt(x, z);
  const point = (side, height) => [
    x + .21 * height + .09 * side,
    y + .055 + height * 1.52,
    z + side * (.69 + .065 * height),
  ];
  for (const side of [-1, 1]) {
    rod(buf, point(side, 0), point(side, .05), .026, STEEL);
    rod(buf, point(side, .05), point(side, 1), .032, ORANGE);
    rod(buf, point(side, 0), [x + .46, world.heightAt(x + .46, z + side * .69) + .04, z + side * .69], .018, STEEL);
  }
  rod(buf, point(-1, 1), point(1, 1), .010, ORANGE);
  rod(buf, point(-1, 0), point(1, 0), .016, STEEL);
  for (let i = 1; i < 21; i++) {
    const t = i / 21;
    rod(buf, point(2 * t - 1, 0), point(2 * t - 1, 1), .003, NET, 3);
    rod(buf, point(-1, t), point(1, t), .003, NET, 3);
  }
  for (const t of [.23, .62]) rod(buf, point(-.34, t), point(.34, t), .010, ORANGE);
  for (const side of [-.34, .34]) rod(buf, point(side, .23), point(side, .62), .010, ORANGE);
}

export function buildFairviewYardFixture(buf, world, item) {
  if (item.kind === 'trampoline') trampoline(buf, world, item);
  if (item.kind === 'practice-net') practiceNet(buf, world, item);
}
