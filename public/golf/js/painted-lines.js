// Painted lines on lots that stay whole at a distance. A stall line is 13 cm wide, and seen across from 20 m that is a third
// of a pixel: drawn at its true size it breaks into dashes that crawl. So each line knows which way it runs; the vertex shader
// widens it to what a pixel covers, and the fragment shader paints only the covered share over the lot's own surface.
import { pavementFaces } from './pavement.js';
import { paveVec, PAVING } from './paving-colours.js';

// uv of a painted line: x metres from its middle, y 1000 for each kind of ground under it plus the way across in radians. Other
// paint may carry world coordinates there, so x is checked too.
const MARK = 1000, WIDEST = 0.16;
export const LINE_GROUND = Object.freeze({ lot: 1, asphalt: 2, concrete: 3 });
const REACH = 0.35; // metres a line grows at most on each side: stalls are 2.7 m apart

/** One straight line from a to b, `half` a width, `lift` metres above the ground, in a street mesh. */
export function paintedLine(buf, heightAt, a, b, half, lift, colour, mat, ground = LINE_GROUND.lot) {
  const dx = b[0] - a[0], dz = b[1] - a[1], length = Math.hypot(dx, dz);
  if (length < 0.1) return;
  const nx = -dz / length, nz = dx / length, mark = MARK * ground + (Math.atan2(nz, nx) + 2 * Math.PI) % (2 * Math.PI);
  const section = ([x, z]) => [[x - nx * half, z - nz * half], [x + nx * half, z + nz * half]];
  pavementFaces([section(a), section(b)], heightAt, lift, (quad, start, end, u0, u1) => {
    buf.face(quad, colour, mat, [[u0 * half, mark], [u0 * half, mark], [u1 * half, mark], [u1 * half, mark]]);
  });
}

/** The middle line and half width of a thin four-cornered stripe, or null when the shape is something else. */
export function stripeOf(poly) {
  if (poly.length !== 4) return null;
  const side = poly.map((p, i) => Math.hypot(poly[(i + 1) % 4][0] - p[0], poly[(i + 1) % 4][1] - p[1]));
  const k = side[0] < side[1] ? 0 : 1, wide = (side[k] + side[k + 2]) / 2, long = side[1 - k];
  if (wide > 2 * WIDEST || long < 5 * wide || Math.abs(side[k] - side[k + 2]) > 0.05 || Math.abs(side[1 - k] - side[(3 - k) % 4]) > 0.2) return null;
  const middle = (i) => { const p = poly[i % 4], q = poly[(i + 1) % 4]; return [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; };
  const a = middle(k), b = middle(k + 2);
  // A slanted stripe is thinner across than its end is long.
  const across = Math.abs((b[0] - a[0]) * (poly[(k + 1) % 4][1] - poly[k][1]) - (b[1] - a[1]) * (poly[(k + 1) % 4][0] - poly[k][0])) / Math.hypot(b[0] - a[0], b[1] - a[1]);
  return { a, b, half: across / 2 };
}

/** In main(), after vUv and the world position `wp` are set and before the projection. */
export const LINE_VERTEX_GLSL = /* glsl */ `
        if (aMat > 25.5 && aMat < 26.5 && uv.y >= ${MARK.toFixed(1)} && abs(uv.x) < ${WIDEST.toFixed(2)}) {
          float turn = mod(uv.y, ${MARK.toFixed(1)});
          vec2 across = vec2(cos(turn), sin(turn));
          vec3 eye = cameraPosition - wp.xyz;
          float far = length(eye), flat_ = max(length(eye.xz), 0.01);
          // Metres of ground a pixel of a 720-line picture covers across the line: more when it lies across the view.
          float pixel = far / (projectionMatrix[1][1] * 360.0) * mix(1.0, far / max(abs(eye.y), 0.5), abs(dot(eye.xz, across)) / flat_);
          float grow = sign(uv.x) * min(0.5 * pixel, ${REACH.toFixed(2)});
          wp.xz += across * grow;
          vUv.x += grow;
          vLine = abs(uv.x);
        }`;

/** paintedShare(): how much of this pixel the line covers. lineGround(): bare lots by kind; kind 1 is the caller's own. */
export const LINE_FRAGMENT_GLSL = /* glsl */ `
float paintedShare(float across, float halfWidth) {
  float wide = max(fwidth(across), 0.002);
  return clamp((min(across + 0.5 * wide, halfWidth) - max(across - 0.5 * wide, -halfWidth)) / wide, 0.0, 1.0);
}
vec3 lineGround(float kind) {
  return kind > 2.5 ? ${paveVec(PAVING.concrete)} : ${paveVec(PAVING.asphaltNew.map((v, i) => (v + PAVING.asphaltOld[i]) / 2))};
}`;
