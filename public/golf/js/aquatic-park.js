// Chilli Bay, surveyed in the course's UTM-derived metre coordinates.
import * as THREE from 'three';
import { buildChilliBayProps } from './chilli-bay-props.js';

const DECKS = [
  [[-145.8,255.3],[-110.5,255],[-109.7,260.1],[-105.9,263.2],[-98,265.2],[-98,288.7],[-94.4,293.1],[-92.1,301],[-94.2,307.2],[-98.2,311.4],[-146.4,314.4],[-149.9,313.8],[-152.2,311.5],[-151.6,303.4],[-148.4,296.7],[-149.7,286.8],[-150.2,277.1],[-151.2,269.7],[-151,262.2],[-148.8,258]],
  [[-74.3,272.1],[-67.4,263],[-60.2,262.4],[-55,265.6],[-49.6,272.9],[-46.5,278.6],[-45.9,288.3],[-48.9,300.9],[-52.6,313.1],[-73.5,313.5],[-73.5,293.7],[-75.6,290.5]],
];

const area = (ring) => THREE.ShapeUtils.area(ring.map(([x, z]) => new THREE.Vector2(x, z)));
const key = (point) => point.join(',');

// The lazy river is supplied as two terrain polygons. Use only their exterior
// edges for the visible water and coping so that the two joins disappear.
function unionRings(polygons) {
  const edges = new Map();
  for (const poly of polygons) {
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length];
      const id = [key(a), key(b)].sort().join('/');
      if (edges.has(id)) edges.delete(id);
      else edges.set(id, [a, b]);
    }
  }
  const segments = [...edges.values()];
  const rings = [];
  while (segments.length) {
    const [start, end] = segments.pop();
    const ring = [start];
    let last = end;
    while (key(last) !== key(start)) {
      const i = segments.findIndex(([a, b]) => key(a) === key(last) || key(b) === key(last));
      if (i === -1) return [];
      const [[a, b]] = segments.splice(i, 1);
      ring.push(last);
      last = key(a) === key(last) ? b : a;
    }
    rings.push(ring);
  }
  return rings.sort((a, b) => Math.abs(area(b)) - Math.abs(area(a)));
}

function offsetRing(ring, width) {
  const sign = Math.sign(area(ring));
  const outside = (a, b) => {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return [sign * (b[1] - a[1]) / length, sign * (a[0] - b[0]) / length];
  };
  return ring.map((p, i) => {
    const a = outside(ring[(i + ring.length - 1) % ring.length], p);
    const b = outside(p, ring[(i + 1) % ring.length]);
    const miter = width / Math.max(0.5, 1 + a[0] * b[0] + a[1] * b[1]);
    return [p[0] + miter * (a[0] + b[0]), p[1] + miter * (a[1] + b[1])];
  });
}

function cut(poly, axis, limit, side) {
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length];
    const a = (p[axis] - limit) * side;
    const b = (q[axis] - limit) * side;
    if (a >= 0) out.push(p);
    if ((a > 0 && b < 0) || (a < 0 && b > 0)) {
      const t = a / (a - b);
      const r = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
      r[axis] = limit;
      out.push(r);
    }
  }
  return out;
}

function mesh(positions, material) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return new THREE.Mesh(geometry, material);
}

function triangle(out, a, b, c) {
  out.push(...a, ...b, ...c);
}

function quad(out, a, b, c, d) {
  triangle(out, a, b, c);
  triangle(out, a, c, d);
}

function surface(out, ring, holes, heightAt, step = 0) {
  const vectors = (points) => points.map(([x, z]) => new THREE.Vector2(x, z));
  const indices = THREE.ShapeUtils.triangulateShape(vectors(ring), holes.map(vectors));
  const points = ring.concat(...holes);
  const flat = ([x, z]) => [x, heightAt(x, z), z];
  const face = (poly) => {
    for (let i = 1; i + 1 < poly.length; i++) {
      const [a, b, c] = [poly[0], poly[i], poly[i + 1]];
      if (Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) < 1e-7) continue;
      triangle(out, flat(a), flat(c), flat(b));
    }
  };
  for (const indices3 of indices) {
    const poly = indices3.map((i) => points[i]);
    if (!step) {
      face(poly);
      continue;
    }
    // Keep deck triangles local to terrain grid cells, including at a curved pool cutout.
    const x = poly.map((p) => p[0]), z = poly.map((p) => p[1]);
    for (let i = Math.floor(Math.min(...x) / step) * step; i < Math.max(...x); i += step) {
      const strip = cut(cut(poly, 0, i, 1), 0, i + step, -1);
      if (strip.length < 3) continue;
      for (let j = Math.floor(Math.min(...z) / step) * step; j < Math.max(...z); j += step) {
        face(cut(cut(strip, 1, j, 1), 1, j + step, -1));
      }
    }
  }
}

function addBasin(basin, rims, walls, water) {
  const { ring, holes, coping, level, depth } = basin;
  surface(water, ring, holes, () => level);
  const bottom = level - depth;
  surface(walls, ring, holes, () => bottom);
  for (const [index, edge] of [ring, ...holes].entries()) {
    const outer = coping[index];
    for (let i = 0; i < edge.length; i++) {
      const j = (i + 1) % edge.length;
      const steps = Math.ceil(Math.hypot(edge[i][0] - edge[j][0], edge[i][1] - edge[j][1]) / 0.75);
      const point = (positions, t) => [
        THREE.MathUtils.lerp(positions[i][0], positions[j][0], t),
        THREE.MathUtils.lerp(positions[i][1], positions[j][1], t),
      ];
      const station = (t) => {
        const [x, z] = point(edge, t);
        const [ox, oz] = point(outer, t);
        const y = level + 0.16;
        return [[x, y, z], [ox, y, oz], [x, bottom, z]];
      };
      let [a, ap, ab] = station(0);
      for (let k = 1; k <= steps; k++) {
        const [b, bp, bb] = station(k / steps);
        quad(rims, a, b, bp, ap);
        quad(walls, a, ab, bb, b);
        [a, ap, ab] = [b, bp, bb];
      }
    }
  }
}

function deckGrade(world, banks) {
  return (x, z) => {
    const ground = world.heightAt(x, z) + 0.078;
    let nearest = 1.7 * 1.7;
    let edgeY = ground;
    for (const { ring, level } of banks) {
      for (let i = 0; i < ring.length; i++) {
        const [ax, az] = ring[i], [bx, bz] = ring[(i + 1) % ring.length];
        const vx = bx - ax, vz = bz - az, dx = x - ax, dz = z - az;
        const t = THREE.MathUtils.clamp((dx * vx + dz * vz) / (vx * vx + vz * vz), 0, 1);
        const square = (dx - t * vx) ** 2 + (dz - t * vz) ** 2;
        if (square < nearest) {
          nearest = square;
          edgeY = level + 0.16;
        }
      }
    }
    return THREE.MathUtils.lerp(edgeY, ground, THREE.MathUtils.smoothstep(Math.sqrt(nearest), 0, 1.7));
  };
}

function closeDeck(out, world, ring, grade) {
  for (let i = 0; i < ring.length; i++) {
    const [ax, az] = ring[i], [bx, bz] = ring[(i + 1) % ring.length];
    const steps = Math.ceil(Math.hypot(bx - ax, bz - az));
    let a = [ax, grade(ax, az), az];
    for (let s = 1; s <= steps; s++) {
      const x = THREE.MathUtils.lerp(ax, bx, s / steps);
      const z = THREE.MathUtils.lerp(az, bz, s / steps);
      const b = [x, grade(x, z), z];
      quad(out, a, b, [x, Math.min(b[1], world.heightAt(x, z)) - 0.16, z],
        [a[0], Math.min(a[1], world.heightAt(a[0], a[2])) - 0.16, a[2]]);
      a = b;
    }
  }
}

function concreteMaterial() {
  const material = new THREE.MeshLambertMaterial({ color: 0xbcb3a4, side: THREE.DoubleSide });
  material.onBeforeCompile = (s) => {
    s.vertexShader = 'varying vec2 vDeckXZ;\n' + s.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\nvDeckXZ = position.xz;',
    );
    s.fragmentShader = 'varying vec2 vDeckXZ;\n' + s.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      vec2 tile = (vDeckXZ + vec2(0.46, 0.92)) * vec2(0.39, 0.46);
      vec2 edge = abs(fract(tile - 0.5) - 0.5);
      vec2 soften = max(fwidth(tile), vec2(0.006));
      vec2 joints = (1.0 - smoothstep(vec2(0.0), soften * 1.15, edge))
        * (1.0 - smoothstep(vec2(0.036), vec2(0.12), soften));
      float tone = 0.97 + 0.06 * fract(sin(dot(floor(tile), vec2(47.22, 73.82))) * 4675.27);
      diffuseColor.rgb *= tone - 0.13 * max(joints.x, joints.y);`,
    );
  };
  return material;
}

function poolMaterial() {
  const time = { value: 0 };
  const material = new THREE.MeshPhongMaterial({
    color: 0x64bace, emissive: 0x11343c, shininess: 77, specular: 0xc1dbe2, side: THREE.DoubleSide,
  });
  material.onBeforeCompile = (s) => {
    s.uniforms.uPoolTime = time;
    s.vertexShader = 'varying vec2 vPoolXZ;\n' + s.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\nvPoolXZ = position.xz;',
    );
    s.fragmentShader = 'varying vec2 vPoolXZ;\nuniform float uPoolTime;\n' + s.fragmentShader.replace(
      '#include <normal_fragment_maps>',
      `#include <normal_fragment_maps>
      float a = sin(dot(vPoolXZ, vec2(5.7, 3.6)) + uPoolTime * 2.2);
      float b = sin(dot(vPoolXZ, vec2(-4.4, 6.1)) - uPoolTime * 1.6);
      float c = sin(dot(vPoolXZ, vec2(11.6, -8.5)) + uPoolTime * 3.0);
      float clarity = 1.0 - smoothstep(28.0, 100.0, length(vViewPosition));
      vec3 ripple = mat3(viewMatrix) * vec3((a + c * 0.35) * 0.026, 0.0, (b + c * 0.35) * 0.026);
      normal = normalize(normal + ripple * clarity);
      diffuseColor.rgb *= 1.0 + clarity * 0.035 * (a * b + c * 0.42);`,
    );
  };
  return { material, time };
}

function surveyedBasins(course) {
  const pools = (course.water ?? []).filter((w) => w.kind === 'pool' && w.inner && w.poly?.length >= 3 &&
    w.poly.every(([x, z]) => x > -152 && x < -45 && z > 255 && z < 315) && Number.isFinite(w.level));
  const main = pools.filter((w) => !w.river);
  const river = pools.filter((w) => w.river);
  const joined = unionRings(river.map((w) => w.poly));
  if (main.length !== 3 || river.length !== 2 || joined.length !== 2 || river.some((w) => w.level !== river[0].level)) {
    return null;
  }
  return { main, river, joined, pools };
}

// The concrete deck and basins replace the chopped DEM triangles around the
// waterline. Limit this visual cutout to the measured deck outlines.
export function chilliBayCutout(course) {
  if (!surveyedBasins(course)) return null;
  const rings = DECKS;
  const points = rings.flat();
  const minX = Math.floor(Math.min(...points.map((p) => p[0]))) - 1;
  const minZ = Math.floor(Math.min(...points.map((p) => p[1]))) - 1;
  const maxX = Math.ceil(Math.max(...points.map((p) => p[0]))) + 1;
  const maxZ = Math.ceil(Math.max(...points.map((p) => p[1]))) + 1;
  const samples = 16;
  const width = (maxX - minX) * samples;
  const height = (maxZ - minZ) * samples;
  const bytes = new Uint8Array(width * height);
  for (let j = 0; j < height; j++) {
    const z = minZ + (j + 0.5) / samples;
    const crossings = [];
    for (const ring of rings) {
      for (let i = 0; i < ring.length; i++) {
        const [ax, az] = ring[i], [bx, bz] = ring[(i + 1) % ring.length];
        if ((az > z) !== (bz > z)) crossings.push(ax + (bx - ax) * (z - az) / (bz - az));
      }
    }
    crossings.sort((a, b) => a - b);
    for (let i = 0; i < crossings.length; i += 2) {
      const a = Math.round((crossings[i] - minX) * samples);
      const b = Math.round((crossings[i + 1] - minX) * samples);
      bytes.fill(255, j * width + a, j * width + b);
    }
  }
  const texture = new THREE.DataTexture(bytes, width, height, THREE.RedFormat);
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return { minX, minZ, maxX, maxZ, texture };
}

export function buildAquaticPark(world) {
  const group = new THREE.Group();
  group.name = 'Chilli Bay Water Park';
  const basins = surveyedBasins(world.course);
  if (!basins) return { group, managed: new Set(), update() {} };
  const { main, river, joined } = basins;
  const managed = new Set(basins.pools);

  const deck = [], rims = [], walls = [], water = [];
  const [channel, island] = joined;
  const mainCoping = main.map((w) => offsetRing(w.poly, 0.28));
  const riverCoping = [offsetRing(channel, 0.28), offsetRing(island, -0.28)];
  const mainGrade = deckGrade(world, mainCoping.map((ring, i) => ({ ring, level: main[i].level })));
  const riverGrade = deckGrade(world, riverCoping.map((ring) => ({ ring, level: river[0].level })));
  surface(deck, DECKS[0], mainCoping, mainGrade, 1);
  surface(deck, DECKS[1], [riverCoping[0]], riverGrade, 1);
  surface(deck, riverCoping[1], [], riverGrade, 1);
  closeDeck(deck, world, DECKS[0], mainGrade);
  closeDeck(deck, world, DECKS[1], riverGrade);
  for (const [i, pool] of main.entries()) {
    addBasin({ ring: pool.poly, holes: [], coping: [mainCoping[i]], level: pool.level, depth: 2.4 }, rims, walls, water);
  }
  addBasin({ ring: channel, holes: [island], coping: riverCoping, level: river[0].level, depth: 1.5 }, rims, walls, water);

  const lambert = (color) => new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide });
  const pool = poolMaterial();
  group.add(mesh(deck, concreteMaterial()), mesh(rims, lambert(0xe0dbca)),
    mesh(walls, lambert(0x8fbbc1)), mesh(water, pool.material), buildChilliBayProps(world));
  return { group, managed, update(time) { pool.time.value = time; } };
}
