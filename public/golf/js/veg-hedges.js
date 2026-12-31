// Leafy surface for hedges and foundation shrubs. The houses build those as smooth
// solid shapes (aMat == MAT.LEAF). Near the camera this scatters small crossed leaf
// cards over their surfaces, so clipped boxwood, yew and privet show real leaves and a
// broken outline. It only reads the scene; the house meshes are not changed.
// Also the wild undergrowth (createThickets): brush and saplings under tree rows and
// groves outside town, along pond and lake banks and through woodland, so town edges
// read as the thickets and hedgerows of the photos rather than an orchard on bare grass.
import * as THREE from 'three';
import { atlasCell, makeLeafDetailTexture } from './veg-tree-models.js';
import { CANOPY_SHADOW_GLSL } from './canopy-shadows.js';
import { ATMOSPHERE_GLSL, GROUND_AMBIENT, GROUND_SUN, sunDirection } from './terrain.js';
import { VEG_SEASON_GLSL } from './veg-uniforms.js';
import { SURFACE } from './config.js';
import { MOWN_ROWS, PHOTO_THICKETS, THICKET_REACH } from './veg-survey-check.js';

const LEAF_MAT = 19;   // houses.js MAT.LEAF
const RANGE = 46;      // metres of leafy hedges around the camera
const PER_M2 = 7.5;    // tufts per square metre of hedge surface
const MIN_AREA = 0.02; // skip the little planter leaves; they are leaves already

function hash(n) {
  let h = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Points, normals and colours scattered over the LEAF triangles of one geometry. */
export function hedgeSamples(geometry, matrix = null, density = PER_M2) {
  const mat = geometry.attributes.aMat;
  const pos = geometry.attributes.position;
  if (!mat || !pos || !mat.array.includes(LEAF_MAT)) return null;
  const col = geometry.attributes.color;
  const index = geometry.index?.array;
  const triangles = index ? index.length / 3 : pos.count / 3;
  const out = [];
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), n = new THREE.Vector3();
  const normalMatrix = matrix ? new THREE.Matrix3().getNormalMatrix(matrix) : null;
  for (let t = 0; t < triangles; t++) {
    const i0 = index ? index[t * 3] : t * 3, i1 = index ? index[t * 3 + 1] : t * 3 + 1, i2 = index ? index[t * 3 + 2] : t * 3 + 2;
    if (mat.getX(i0) !== LEAF_MAT || mat.getX(i1) !== LEAF_MAT || mat.getX(i2) !== LEAF_MAT) continue;
    a.fromBufferAttribute(pos, i0); b.fromBufferAttribute(pos, i1); c.fromBufferAttribute(pos, i2);
    if (matrix) { a.applyMatrix4(matrix); b.applyMatrix4(matrix); c.applyMatrix4(matrix); }
    n.crossVectors(e1.subVectors(b, a), e2.subVectors(c, a));
    const area = n.length() / 2;
    if (area < MIN_AREA) continue;
    n.normalize();
    // Winding is not reliable across builders: point the normal away from the ground below.
    const seed = Math.floor(a.x * 7.13 + a.z * 3.71 + a.y * 11.3) + t * 31;
    const want = area * density;
    let k = Math.floor(want) + (hash(seed) < want % 1 ? 1 : 0);
    for (let j = 0; j < k; j++) {
      let u = hash(seed + j * 3 + 1), v = hash(seed + j * 3 + 2);
      if (u + v > 1) { u = 1 - u; v = 1 - v; }
      const w = 1 - u - v;
      const x = a.x * w + b.x * u + c.x * v, y = a.y * w + b.y * u + c.y * v, z = a.z * w + b.z * u + c.z * v;
      let r = .23, g = .33, bl = .17;
      if (col) {
        r = col.getX(i0) * w + col.getX(i1) * u + col.getX(i2) * v;
        g = col.getY(i0) * w + col.getY(i1) * u + col.getY(i2) * v;
        bl = col.getZ(i0) * w + col.getZ(i1) * u + col.getZ(i2) * v;
      }
      out.push(x, y, z, n.x, n.y, n.z, r, g, bl, hash(seed + j * 3 + 3));
    }
  }
  return out.length ? new Float32Array(out) : null;
}

/** One tuft: three crossed cards sharing a centre, base at the surface. */
function tuftGeometry() {
  const [u0, v0] = atlasCell('small', true);
  const [w0, x0] = atlasCell('small', false);
  const positions = [], uvs = [], normals = [], indices = [];
  const quad = (angle, tilt, cell, size) => {
    const base = positions.length / 3;
    const ax = Math.cos(angle), az = Math.sin(angle);
    const corners = [[-1, 0], [1, 0], [1, 1], [-1, 1]];
    for (const [s, t] of corners) {
      // Cards stand out of the surface (local +y is the surface normal) and lean outward.
      const x = ax * s * size * .5, z = az * s * size * .5;
      const y = t * size * .7;
      positions.push(x + Math.cos(angle + 1.57) * tilt * t * size, y - .12 * size, z + Math.sin(angle + 1.57) * tilt * t * size);
      uvs.push(cell[0] + (.03 + .94 * (s * .5 + .5)) * .25, cell[1] + (.03 + .94 * (1 - t)) * .25);
      normals.push(-az * .3, .95, ax * .3);
    }
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };
  quad(0, .25, [u0, v0], 1);
  quad(2.09, -.2, [u0, v0], .9);
  quad(4.19, .3, [w0, x0], .8);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  g.setIndex(indices);
  g.computeBoundingSphere();
  return g;
}

function hedgeMaterial(shared, atlas) {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    defines: shared.tCanopyShadows ? { CANOPY_SHADOWS: 1 } : {},
    uniforms: { ...shared, tLeafAtlas: { value: atlas } },
    vertexShader: /* glsl */ `
      attribute vec4 aSurface; // normal xyz, seed
      varying vec3 vCol, vWorld, vNormal;
      varying vec2 vUv;
      varying float vSeed, vFade;
      ${VEG_SEASON_GLSL}
      void main() {
        vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
        float tip = clamp(position.y * 1.6, 0., 1.);
        float t = uVegTime * (2.2 + aSurface.w * 1.5) + aSurface.w * 30.;
        wp.xz += uVegWind.xy * tip * (.012 + .02 * uVegWind.w) * (1. + sin(t)) * min(1., uVegWind.z * .35);
        wp.y += tip * .008 * sin(t * 1.7);
        vWorld = wp.xyz;
        vNormal = normalize(aSurface.xyz);
        vCol = instanceColor;
        vUv = uv;
        vSeed = aSurface.w;
        vFade = 1. - smoothstep(${(RANGE - 12).toFixed(1)}, ${(RANGE - 2).toFixed(1)}, distance(cameraPosition, wp.xyz));
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D tLeafAtlas;
      uniform vec3 uSunDir, uSunColor, uAmbient, uFogColor;
      uniform float uFogDensity, uSnow, uCloud;
      uniform vec4 uVegSeason;
      varying vec3 vCol, vWorld, vNormal;
      varying vec2 vUv;
      varying float vSeed, vFade;
      ${CANOPY_SHADOW_GLSL}
      ${ATMOSPHERE_GLSL}
      float pixelNoise(vec2 pixel) {
        vec3 p = fract(pixel.xyx * vec3(0.1031, 0.1030, 0.0973));
        p += dot(p, p.yzx + 33.33);
        return fract((p.x + p.y) * p.z);
      }
      void main() {
        if (pixelNoise(gl_FragCoord.xy) > vFade) discard;
        vec4 leaf = texture2D(tLeafAtlas, vUv, -.4);
        if (leaf.r < .5) discard;
        float id = leaf.g;
        bool twig = leaf.a > .5;
        // Evergreen hedges stay green; privet and other deciduous shrubs thin in winter.
        float keep = mix(.45, 1., uVegSeason.y);
        if (!twig && fract(id * 7.31 + vSeed) > keep) discard;
        vec3 pigment = twig ? vec3(.2, .16, .11) : vCol * (.78 + .45 * fract(id * 13.7)) * (.62 + .75 * leaf.b);
        pigment = mix(pigment, pigment * vec3(1.15, 1.22, .8), smoothstep(.75, 1., fract(id * 5.1)) * .5);
        vec3 L = uSunDir;
        float wrap = clamp(dot(vNormal, L) * .55 + .45, 0., 1.);
        float shade = mix(.55, 1., canopyLight(vWorld));
        vec3 V = normalize(cameraPosition - vWorld);
        float back = pow(max(dot(-V, L), 0.), 3.) * .5;
        vec3 col = pigment * (uAmbient * (.6 + .4 * vNormal.y) + uSunColor * (wrap * wrap * 1.45 + back) * shade);
        if (uSnow > 0.) col = mix(col, vec3(.7, .74, .8), uSnow * smoothstep(.3, .9, vNormal.y) * .7);
        float dist = distance(cameraPosition, vWorld);
        col = mix(col, uFogColor, aerialHaze(dist, cameraPosition.y, vWorld.y, uFogDensity));
        gl_FragColor = vec4(col, 1.);
        #include <colorspace_fragment>
      }`,
  });
}

/**
 * Leaf cards over hedges near the camera. `owner` is the tree group: the scene is
 * found through its parents once it has been added.
 */
export function createHedgeLeaves(owner, shared, quality) {
  if ((quality?.terrainDetail ?? 1) < 1) return null;
  const capacity = (quality?.terrainDetail ?? 1) >= 1.5 ? 9000 : 5000;
  const atlas = makeLeafDetailTexture();
  const geometry = tuftGeometry();
  geometry.setAttribute('aSurface', new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4).setUsage(THREE.DynamicDrawUsage));
  const material = hedgeMaterial(shared, atlas);
  const mesh = new THREE.InstancedMesh(geometry, material, capacity);
  mesh.name = 'hedge leaves';
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 3), 3).setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.count = 0;
  mesh.visible = false;
  owner.add(mesh);

  const samples = new WeakMap(); // geometry -> Float32Array | null
  const sources = new Set();     // meshes with leafy samples
  const last = new THREE.Vector3(Infinity, 0, 0);
  const matrix = new THREE.Matrix4(), q = new THREE.Quaternion(), twist = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0), n = new THREE.Vector3(), p = new THREE.Vector3(), s = new THREE.Vector3();
  const colour = new THREE.Color();
  const fresh = [];              // new meshes, not looked through yet
  let frame = 0;
  let scanned = 0;

  function root() {
    let o = owner;
    while (o.parent) o = o.parent;
    return o;
  }

  function scan() {
    const scene = root();
    let added = false;
    fresh.length = 0;
    scene.traverse((o) => {
      if (!o.isMesh || o.isInstancedMesh || o === mesh || !o.geometry?.attributes?.aMat) return;
      if (!samples.has(o.geometry)) fresh.push(o);
      else if (samples.get(o.geometry) && !sources.has(o)) { sources.add(o); added = true; }
    });
    for (const o of sources) if (!o.parent) sources.delete(o);
    scanned++;
    return added;
  }

  // New blocks are looked through for up to a millisecond a frame: a street mesh has 30,000 triangles or more.
  function look(limitMs) {
    const until = performance.now() + limitMs;
    let added = false;
    while (fresh.length && performance.now() < until) {
      const o = fresh.shift();
      if (!o.parent) continue;
      o.updateWorldMatrix(true, false);
      samples.set(o.geometry, hedgeSamples(o.geometry, o.matrixWorld));
      if (samples.get(o.geometry)) { sources.add(o); added = true; }
    }
    return added;
  }

  function fill(camera) {
    let count = 0;
    const r2 = RANGE * RANGE;
    for (const o of sources) {
      if (!o.visible) continue;
      const data = samples.get(o.geometry);
      for (let i = 0; i < data.length && count < capacity; i += 10) {
        const dx = data[i] - camera.x, dy = data[i + 1] - camera.y, dz = data[i + 2] - camera.z;
        if (dx * dx + dy * dy + dz * dz > r2) continue;
        n.set(data[i + 3], data[i + 4], data[i + 5]);
        const seed = data[i + 9];
        q.setFromUnitVectors(up, n);
        twist.setFromAxisAngle(up, seed * 6.283);
        q.multiply(twist);
        const size = .42 + .3 * ((seed * 7.7) % 1);
        p.set(data[i], data[i + 1], data[i + 2]).addScaledVector(n, .03);
        matrix.compose(p, q, s.set(size, size, size));
        mesh.setMatrixAt(count, matrix);
        mesh.setColorAt(count, colour.setRGB(data[i + 6], data[i + 7], data[i + 8]));
        geometry.attributes.aSurface.array.set([n.x, n.y, n.z, seed], count * 4);
        count++;
      }
    }
    mesh.count = count;
    mesh.visible = count > 0;
    for (const attribute of [mesh.instanceMatrix, mesh.instanceColor, geometry.attributes.aSurface]) {
      attribute.clearUpdateRanges();
      attribute.addUpdateRange(0, Math.max(1, count) * attribute.itemSize);
      attribute.needsUpdate = true;
    }
  }

  return {
    mesh,
    update(camera) {
      frame++;
      // New house blocks stream in as the player moves; look for them twice a second.
      const added = frame % 30 === 1 ? scan() : false;
      const found = look(frame === 1 ? Infinity : 1);
      if (!added && !found && last.distanceToSquared(camera) < 36) return;
      last.copy(camera);
      fill(camera);
    },
    stats: () => ({ hedgeTufts: mesh.count, hedgeSources: sources.size, hedgeScans: scanned }),
    dispose() {
      owner.remove(mesh);
      geometry.dispose();
      material.dispose();
      atlas.dispose();
    },
  };
}

// ---------------------------------------------------------------- thickets
export const THICKET_RANGE = 150;
const THICKET_CHUNK = 32, THICKET_CAPACITY = 7000;
// Deciduous clump cells of the leaf atlas the brush is drawn from.
const BRUSH_CELLS = ['small', 'broad', 'oak', 'lobed'];

/** Three crossed upright cards, base at y = 0, unit size. */
function brushGeometry() {
  const positions = [], uvs = [], indices = [];
  for (let k = 0; k < 3; k++) {
    const yaw = k * Math.PI / 3, c = Math.cos(yaw), s = Math.sin(yaw), base = positions.length / 3;
    for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
      positions.push((u - 0.5) * c, v - 0.1, (u - 0.5) * s);
      uvs.push(u, v);
    }
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(indices);
  return g;
}

/** Whether a spot is within reach of one in a flat [x, z] list. */
function listed(spots, x, z, reach) {
  for (let i = 0; i < spots.length; i += 2) {
    const dx = spots[i] - x, dz = spots[i + 1] - z;
    if (dx * dx + dz * dz < reach * reach) return true;
  }
  return false;
}

/**
 * Where undergrowth grows in one chunk: a flat array of [x, z, width, height, seed] per clump.
 * `ctx` is grass.js groundContext; `wooded(x, z)` (optional) is true under woodland and
 * `skip(x, z)` (optional) is true on paved ground. Brush grows only where few buildings stand:
 * under tree rows and groves, on pond and lake banks and through woodland. Pure apart from
 * world queries; exported for tests.
 */
export function thicketChunk(world, ctx, ci, cj, { wooded = null, skip = null, eligible = new Map() } = {}) {
  const x0 = ci * THICKET_CHUNK, z0 = cj * THICKET_CHUNK;
  const out = [];
  const t = world.trees ?? [];
  let seed = (Math.imul(ci, 73856093) ^ Math.imul(cj, 19349663)) >>> 0;
  const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  const open = (x, z, clear = 2.4) => {
    const surface = world.streetSurfaceAt(x, z);
    if (surface !== SURFACE.ROUGH && surface !== SURFACE.OB) return false;
    return ctx.road(x, z).edge > clear && !ctx.mown(x, z) && !skip?.(x, z);
  };
  const emit = (x, z, width, height) => {
    if (!open(x, z)) return;
    out.push(x, z, width, height, random());
  };
  // A tree belongs to a hedgerow or grove away from houses, streets and mown grounds.
  const wild = (n) => {
    if (eligible.has(n)) return eligible.get(n);
    const x = t[n * 5], z = t[n * 5 + 1];
    const house = ctx.building(x, z);
    // A street photo shows this grove's floor closed, however near the houses are, or mown.
    const seen = listed(PHOTO_THICKETS, x, z, THICKET_REACH), mown = !seen && listed(MOWN_ROWS, x, z, 3);
    let ok = mown ? false : seen ? house > 3 && open(x, z, 3) : house > 28 && !ctx.managed(x, z) && open(x, z, 3) && ctx.houses(x, z, 100) <= 2;
    if (ok && !seen) {
      const close = world.treesNear?.(x, z, 14) ?? [];
      ok = close.length >= 3 || (close.length >= 2 && ctx.water(x, z) < 12);
    }
    eligible.set(n, ok);
    return ok;
  };
  if (world.treesNear) {
    for (const n of world.treesNear(x0 + THICKET_CHUNK / 2, z0 + THICKET_CHUNK / 2, THICKET_CHUNK * 0.75)) {
      const x = t[n * 5], z = t[n * 5 + 1];
      if (x < x0 || z < z0 || x >= x0 + THICKET_CHUNK || z >= z0 + THICKET_CHUNK || !wild(n)) continue;
      const crown = Math.max(1.5, t[n * 5 + 3] || 3);
      // Brush and saplings under the crown, tallest toward the trunk.
      const under = 1 + Math.floor(crown * 0.55);
      for (let k = 0; k < under; k++) {
        const a = random() * Math.PI * 2, r = crown * 0.9 * Math.sqrt(random());
        emit(x + Math.cos(a) * r, z + Math.sin(a) * r, 2 + 1.8 * random(), (1.8 + 1.8 * random()) * (1 - 0.3 * r / crown));
      }
      // Fill the gap to each neighbour along the row, as a hedgerow.
      for (const m of world.treesNear(x, z, 17)) {
        if (m <= n || !wild(m)) continue;
        const mx = t[m * 5], mz = t[m * 5 + 1], d = Math.hypot(mx - x, mz - z);
        if (d < 2.5) continue;
        const steps = Math.floor(d / 2.6), nx = -(mz - z) / d, nz = (mx - x) / d;
        for (let s = 1; s < steps; s++) {
          const f = s / steps, side = (random() - 0.5) * 2.4;
          emit(x + (mx - x) * f + nx * side, z + (mz - z) * f + nz * side, 2 + 1.6 * random(), 1.6 + 1.6 * random());
        }
      }
    }
  }
  // Pond and lake banks, and woodland floor where the cover map has trees.
  for (let gx = x0 + 2; gx < x0 + THICKET_CHUNK; gx += 4) {
    for (let gz = z0 + 2; gz < z0 + THICKET_CHUNK; gz += 4) {
      const x = gx + (random() - 0.5) * 3, z = gz + (random() - 0.5) * 3;
      const water = ctx.water(x, z);
      const bank = water > 1.8 && water < 7.5;
      if (!bank && (!wooded?.(x, z) || listed(MOWN_ROWS, x, z, 9))) continue;
      const house = ctx.building(x, z);
      if (random() > (bank ? 0.6 : 0.45) || house <= (bank ? 18 : 25) || ctx.managed(x, z)) continue;
      if (ctx.houses(x, z, 100) > (bank ? 3 : 2)) continue;
      emit(x, z, 2.2 + 1.6 * random(), bank ? 1.1 + 1.3 * random() : 1.2 + 1.5 * random());
    }
  }
  return new Float32Array(out);
}

function thicketMaterial(uniforms, defines) {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    defines,
    uniforms,
    vertexShader: /* glsl */ `
      attribute vec4 aBrush; // atlas cell u, v, seed, flip
      varying vec3 vWorld, vNormal, vCol;
      varying vec2 vUv;
      varying float vSeed, vFade, vAo;
      ${VEG_SEASON_GLSL}
      void main() {
        vec3 root = instanceMatrix[3].xyz;
        vec4 wp = instanceMatrix * vec4(position, 1.0);
        float tip = clamp(position.y, 0., 1.);
        float t = uVegTime * (1.4 + aBrush.z) + aBrush.z * 40.;
        wp.xz += uVegWind.xy * tip * tip * (.05 + .08 * uVegWind.w) * (1. + .6 * sin(t)) * min(1., uVegWind.z * .3);
        vWorld = wp.xyz;
        // A dome normal: tops face the sky, sides face out from the clump.
        vec3 out_ = wp.xyz - root;
        vNormal = normalize(vec3(out_.x, max(0.0, out_.y) * 0.8 + 0.35 * length(out_.xz), out_.z) + vec3(0.0, 0.2, 0.0));
        float s = aBrush.z;
        vCol = mix(vec3(.065, .095, .034), vec3(.14, .175, .06), fract(s * 13.7));
        vCol = mix(vCol, vec3(.19, .225, .075), step(.78, fract(s * 5.3)) * .7);
        float u = aBrush.w > .5 ? 1. - uv.x : uv.x;
        vUv = aBrush.xy + vec2(.03 + .94 * u, .03 + .94 * (1. - uv.y)) * .25;
        vSeed = s;
        vAo = uv.y;
        vFade = 1. - smoothstep(${(THICKET_RANGE - 30).toFixed(1)}, ${(THICKET_RANGE - 4).toFixed(1)}, distance(cameraPosition, wp.xyz));
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D tLeafAtlas;
      uniform vec3 uSunDir, uSunColor, uAmbient, uFogColor;
      uniform float uFogDensity, uSnow, uCloud;
      uniform vec3 uHourSun, uHourSky;
      uniform vec4 uVegSeason;
      varying vec3 vWorld, vNormal, vCol;
      varying vec2 vUv;
      varying float vSeed, vFade, vAo;
      ${CANOPY_SHADOW_GLSL}
      ${ATMOSPHERE_GLSL}
      float pixelNoise(vec2 pixel) {
        vec3 p = fract(pixel.xyx * vec3(0.1031, 0.1030, 0.0973));
        p += dot(p, p.yzx + 33.33);
        return fract((p.x + p.y) * p.z);
      }
      void main() {
        if (pixelNoise(gl_FragCoord.xy) > vFade) discard;
        vec4 leaf = texture2D(tLeafAtlas, vUv, -.5);
        float dist = distance(cameraPosition, vWorld);
        if (leaf.r < mix(.5, .32, smoothstep(10., 80., dist))) discard;
        float id = leaf.g;
        bool twig = leaf.a > .5;
        // Leaves thin out and turn in autumn; the twigs stay through winter.
        float keep = mix(.18, 1., uVegSeason.y);
        if (!twig && fract(id * 7.31 + vSeed) > keep) discard;
        vec3 pigment = twig ? vec3(.12, .095, .07) : vCol * (.75 + .5 * fract(id * 13.7)) * (.6 + .8 * leaf.b);
        pigment = mix(pigment, vec3(.3, .2, .08) * (.7 + .5 * fract(id * 3.1)), (1. - uVegSeason.y) * .8 * (twig ? 0. : 1.));
        vec3 L = uSunDir;
        float wrap = clamp(dot(vNormal, L) * .5 + .5, 0., 1.);
        float shade = mix(.42, 1., canopyLight(vWorld));
        float ao = mix(.45, 1., smoothstep(0., .9, vAo));
        // Only the directional term follows the turning light. Between sunset
        // and moonrise the sky still lights the leaves from above.
        vec3 sun = uSunColor * uHourSun * (wrap * wrap * 1.45 * shade * (1. - .72 * uCloud));
        vec3 sky = uAmbient * uHourSky * (.55 + .45 * vNormal.y);
        vec3 col = pigment * (sky + sun) * ao;
        if (uSnow > 0.) col = mix(col, vec3(.7, .74, .8), uSnow * smoothstep(.3, .9, vNormal.y) * .6);
        col = mix(col, uFogColor, aerialHaze(dist, cameraPosition.y, vWorld.y, uFogDensity));
        gl_FragColor = vec4(col, 1.);
        #include <colorspace_fragment>
      }`,
  });
}

/**
 * Undergrowth near the camera, built per THICKET_CHUNK chunk and cached. `ctx` is
 * grass.js groundContext(world); `common` the vegetation and weather uniforms;
 * `canopyShadows` (optional) the projected crown shadows; `wooded` where the cover map has trees.
 */
export function createThickets(world, ctx, common, { canopyShadows = null, wooded = null, skip = null, capacity = THICKET_CAPACITY } = {}) {
  const geometry = brushGeometry();
  const aBrush = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('aBrush', aBrush);
  const atlas = makeLeafDetailTexture();
  const uniforms = {
    ...common, ...canopyShadows?.uniforms,
    uOutdoorCloud: canopyShadows?.uniforms?.uOutdoorCloud ?? common?.uCloud ?? { value: 0 },
    tLeafAtlas: { value: atlas },
    uSunDir: common?.uSunDir ?? { value: sunDirection() },
    // The same clear-day sun and sky as the ground (terrain.js), so crowns and lawns agree.
    uSunColor: { value: new THREE.Color(...GROUND_SUN) },
    uAmbient: { value: new THREE.Color(...GROUND_AMBIENT) },
  };
  for (const name of ['uFogColor', 'uFogDensity', 'uSnow', 'uTwilight', 'uCloud', 'uNight']) uniforms[name] ??= { value: name === 'uFogColor' ? new THREE.Color(0xb8d1e2) : 0 };
  uniforms.uHourSun ??= { value: new THREE.Vector3(1, 1, 1) };
  uniforms.uHourSky ??= { value: new THREE.Vector3(1, 1, 1) };
  uniforms.uLowSun ??= { value: new THREE.Vector3(-.99, .105, -.139).normalize() };
  const material = thicketMaterial(uniforms, canopyShadows ? { CANOPY_SHADOWS: 1 } : {});
  const mesh = new THREE.InstancedMesh(geometry, material, capacity);
  mesh.name = 'Thickets and undergrowth';
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.count = 0;
  mesh.visible = false;
  const cells = BRUSH_CELLS.map(type => atlasCell(type, true)), sprays = BRUSH_CELLS.map(type => atlasCell(type, false));
  const chunks = new Map(), eligible = new Map(), stale = new Set(); // stale: as in grass.js createTallGrass
  const matrix = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  const pos = new THREE.Vector3(), scale = new THREE.Vector3();
  let lastX = Infinity, lastZ = Infinity, pending = false, built = 0;

  // Chunk entries: x, ground height, z, width, height, seed.
  function chunk(ci, cj) {
    const key = ci * 100003 + cj;
    let data = chunks.get(key);
    if (!data || stale.delete(key)) {
      const raw = thicketChunk(world, ctx, ci, cj, { wooded, skip, eligible });
      data = new Float32Array(raw.length / 5 * 6);
      for (let k = 0, o = 0; k < raw.length; k += 5, o += 6) {
        data[o] = raw[k]; data[o + 1] = world.heightAt(raw[k], raw[k + 1]); data[o + 2] = raw[k + 1];
        data[o + 3] = raw[k + 2]; data[o + 4] = raw[k + 3]; data[o + 5] = raw[k + 4];
      }
      chunks.set(key, data);
      built++;
    }
    return data;
  }

  // Chunk offsets nearest first, so a full buffer drops the far edge.
  const reach = Math.ceil(THICKET_RANGE / THICKET_CHUNK) + 1, order = [];
  for (let di = -reach; di <= reach; di++) for (let dj = -reach; dj <= reach; dj++) order.push([di, dj, Math.hypot(di, dj)]);
  order.sort((a, b) => a[2] - b[2]);

  function fill(x, z, budgetMs) {
    const now = () => globalThis.performance?.now?.() ?? Date.now();
    const start = now();
    const ci0 = Math.floor(x / THICKET_CHUNK), cj0 = Math.floor(z / THICKET_CHUNK);
    let count = 0, complete = true;
    for (const [di, dj] of order) {
      const ci = ci0 + di, cj = cj0 + dj;
      if (Math.hypot((ci + 0.5) * THICKET_CHUNK - x, (cj + 0.5) * THICKET_CHUNK - z) > THICKET_RANGE + THICKET_CHUNK * 0.75) continue;
      const key = ci * 100003 + cj;
      let data = chunks.get(key);
      if (!data || stale.has(key)) {
        if (now() - start < budgetMs) data = chunk(ci, cj);
        else { complete = false; if (!data) continue; }
      }
      for (let k = 0; k < data.length && count < capacity; k += 6) {
        const dx = data[k] - x, dz = data[k + 2] - z, d2 = dx * dx + dz * dz;
        if (d2 > THICKET_RANGE * THICKET_RANGE) continue;
        // Past 50 m keep fewer, larger clumps: the mass stays, the instances drop.
        const s = data[k + 5], keep = 1 - 0.6 * Math.min(1, Math.max(0, (Math.sqrt(d2) - 50) / 90));
        if ((s * 7.13) % 1 > keep) continue;
        const grow = 1 / Math.sqrt(keep);
        q.setFromAxisAngle(up, s * 6.283);
        matrix.compose(pos.set(data[k], data[k + 1], data[k + 2]), q,
          scale.set(data[k + 3] * grow, data[k + 4] * Math.min(1.25, grow), data[k + 3] * grow));
        mesh.setMatrixAt(count, matrix);
        // A quarter are saplings: one tall spray instead of a round clump.
        const sapling = (s * 53) % 1 < 0.25;
        const [u, v] = (sapling ? sprays : cells)[Math.floor(s * 97) % cells.length];
        if (sapling) { scale.y *= 1.45; scale.x *= 0.8; scale.z *= 0.8; matrix.compose(pos, q, scale); mesh.setMatrixAt(count, matrix); }
        aBrush.setXYZW(count, u, v, s, (s * 31) % 1 > 0.5 ? 1 : 0);
        count++;
      }
    }
    mesh.count = count;
    mesh.visible = count > 0;
    for (const attribute of [mesh.instanceMatrix, aBrush]) {
      attribute.clearUpdateRanges();
      attribute.addUpdateRange(0, Math.max(1, count) * attribute.itemSize);
      attribute.needsUpdate = true;
    }
    if (chunks.size > 600) {
      for (const key of chunks.keys()) {
        const ci = Math.round(key / 100003), cj = key - ci * 100003;
        if (Math.hypot((ci + 0.5) * THICKET_CHUNK - x, (cj + 0.5) * THICKET_CHUNK - z) > THICKET_RANGE * 2.5) { chunks.delete(key); stale.delete(key); }
      }
      if (eligible.size > 40000) eligible.clear();
    }
    return complete;
  }

  return {
    mesh,
    update(x, z, eyeHeight) {
      if (eyeHeight > 120) { mesh.visible = false; return; }
      const moved = (x - lastX) ** 2 + (z - lastZ) ** 2;
      if (moved < 64 && !pending) { mesh.visible = mesh.count > 0; return; }
      pending = !fill(x, z, moved === Infinity ? Infinity : moved > 150 * 150 ? 0 : 3); // as in grass.js createTallGrass
      lastX = x; lastZ = z;
    },
    /** Forget cached chunks (the cover map changed). */
    reset() { chunks.clear(); stale.clear(); eligible.clear(); lastX = lastZ = Infinity; },
    /** The map changed within these bounds: do the chunks there again, a little per frame. */
    forget(x0, z0, x1, z1) {
      x0 -= 18; z0 -= 18; x1 += 18; z1 += 18; // a hedgerow reaches this far out of the chunk its tree is in
      for (const key of chunks.keys()) {
        const ci = Math.round(key / 100003), cj = key - ci * 100003;
        if ((ci + 1) * THICKET_CHUNK > x0 && ci * THICKET_CHUNK < x1 && (cj + 1) * THICKET_CHUNK > z0 && cj * THICKET_CHUNK < z1) { stale.add(key); pending = true; }
      }
    },
    stats: () => ({ thicketClumps: mesh.count, thicketChunks: chunks.size, thicketBuilt: built }),
    dispose() { geometry.dispose(); material.dispose(); },
  };
}
