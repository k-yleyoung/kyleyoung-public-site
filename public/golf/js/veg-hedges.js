// Leafy surface for hedges and foundation shrubs. The houses build those as smooth
// solid shapes (aMat == MAT.LEAF). Near the camera this scatters small crossed leaf
// cards over their surfaces, so clipped boxwood, yew and privet show real leaves and a
// broken outline. It only reads the scene; the house meshes are not changed.
import * as THREE from 'three';
import { atlasCell, makeLeafDetailTexture } from './veg-tree-models.js';
import { CANOPY_SHADOW_GLSL } from './canopy-shadows.js';
import { ATMOSPHERE_GLSL } from './terrain.js';
import { VEG_SEASON_GLSL } from './veg-uniforms.js';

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
  if (!mat || !pos) return null;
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
      uniform vec3 uSunDir, uSunColor, uAmbient, uFogColor, uLowSun;
      uniform float uFogDensity, uSnow, uTwilight, uCloud;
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
        float amber = uTwilight * (1. - .88 * uCloud);
        vec3 L = normalize(mix(uSunDir, uLowSun, .87 * amber));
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
    scene.traverse((o) => {
      if (!o.isMesh || o.isInstancedMesh || o === mesh || !o.geometry?.attributes?.aMat) return;
      if (!samples.has(o.geometry)) {
        o.updateWorldMatrix(true, false);
        samples.set(o.geometry, hedgeSamples(o.geometry, o.matrixWorld));
      }
      if (samples.get(o.geometry) && !sources.has(o)) { sources.add(o); added = true; }
    });
    for (const o of sources) if (!o.parent) sources.delete(o);
    scanned++;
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
      const fresh = frame % 30 === 1 ? scan() : false;
      if (!fresh && last.distanceToSquared(camera) < 36) return;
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
