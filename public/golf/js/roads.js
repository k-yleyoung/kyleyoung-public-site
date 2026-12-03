// Road surfaces and lane markings, draped on the terrain.
import * as THREE from 'three';
import { PAVING_GLSL } from './surface-material.js';
import { ATMOSPHERE_GLSL, NOISE_GLSL, SCENIC_GLSL, SKY, sunDirection } from './terrain.js';
import { CANOPY_SHADOW_GLSL } from './canopy-shadows.js';
import { buildLanes, Traffic } from './traffic.js';
import { mergeGeometries } from './scenery.js';

/** Marking styles: 0 five lanes with a centre turn lane, 1 one-way pair, 2 two lanes with a centre line, 3 unmarked. */
function styleOf(road) {
  if (road.markings === 'none') return 3;
  if (road.kind === 'trunk') return 5;
  if (road.kind === 'trunk_link') return 6;
  if (road.markings === 'two-lane') return 2;
  if (road.kind === 'primary') return road.oneway ? 1 : 0;
  if (road.kind === 'secondary' || road.kind === 'tertiary') return 2;
  return 3;
}

function resample(pts, step) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i];
    const [bx, bz] = pts[i + 1];
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / step));
    for (let k = 0; k < n; k++) out.push([ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n]);
  }
  out.push(pts[pts.length - 1]);
  return out;
}

// A neutral fallback if the packed paving scan cannot load.
export function makePavementGrain(anisotropy) {
  const size = 128;
  const samples = new Uint8Array(size * size * 4);
  let state = 0x15f50b7d;
  for (let i = 0; i < samples.length; i += 4) {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    samples[i] = samples[i + 1] = samples[i + 2] = state >>> 24;
    samples[i + 3] = 255;
  }
  const grain = new THREE.DataTexture(samples, size, size, THREE.RGBAFormat);
  grain.wrapS = grain.wrapT = THREE.RepeatWrapping;
  grain.generateMipmaps = true;
  grain.minFilter = THREE.LinearMipmapLinearFilter;
  grain.magFilter = THREE.LinearFilter;
  grain.anisotropy = Math.min(4, anisotropy);
  grain.needsUpdate = true;
  return grain;
}

const ACROSS = [-1, -0.5, 0, 0.5, 1];

const SURFACES = { asphalt: 0, concrete: 1, gravel: 2 };

/** Roads drawn as ribbons: the ground material covers service ways and lots, and surveyed drives have their own surfaces. */
export function drawnRoads(course) {
  return course.roads.filter((r) => r.kind !== 'service' && r.kind !== 'track' && r.kind !== 'footway' && r.kind !== 'path');
}

/** Split the road mesh and curb at a paving change while keeping the original traffic junctions. */
export function pavementSections(road) {
  if (!Array.isArray(road.surfaceChanges) || !road.surfaceChanges.length) return [road];
  const sections = [];
  let start = 0;
  let section = road;
  for (const { at, surface, kerb } of road.surfaceChanges) {
    if (!Number.isInteger(at) || at <= start || at >= road.pts.length - 1 || !Object.hasOwn(SURFACES, surface)) continue;
    const [ax, az] = road.pts[at - 1];
    const [bx, bz] = road.pts[at + 1];
    const tangent = [bx - ax, bz - az];
    sections.push({ ...section, pts: road.pts.slice(start, at + 1), b: -1, endTangent: tangent });
    section = { ...section, a: -1, surface, kerb: kerb ?? section.kerb, startTangent: tangent };
    start = at;
  }
  sections.push({ ...section, pts: road.pts.slice(start) });
  return sections;
}

export function buildRoads(world, tex) {
  const { junctions, bounds } = world.course;
  const roadHeight = (x, z, id) => world.roadHeightAt?.(x, z, id) ?? world.heightAt(x, z);
  const roads = drawnRoads(world.course).flatMap(pavementSections);
  const junctionWidth = new Map();
  const junctionArms = new Map();
  for (const road of roads) for (const j of new Set([road.a, road.b])) {
    if (j < 0 || !junctions[j]) continue;
    junctionArms.set(j, (junctionArms.get(j) ?? 0) + 1);
    if (road.width > (junctionWidth.get(j)?.width ?? 0)) junctionWidth.set(j, road);
  }
  const signals = new Set(world.course.signals ?? []);
  const paintClearance = j => (junctionArms.get(j) ?? 0) >= 3 || signals.has(j) ? (junctionWidth.get(j)?.width ?? 0) / 2 : 0;
  const pos = [];
  const uv = [];
  const style = [];
  const joinSurface = [];
  const index = [];
  const lift = 0.07;
  for (const road of roads) {
    const pts = resample(road.pts, 3);
    const st = styleOf(road);
    const half = road.width / 2;
    const surf = SURFACES[road.surface] ?? 0;
    const length = pts.slice(1).reduce((sum, [x, z], i) => sum + Math.hypot(x - pts[i][0], z - pts[i][1]), 0);
    const clearStart = paintClearance(road.a);
    const clearEnd = paintClearance(road.b);
    const startSurface = SURFACES[junctionWidth.get(road.a)?.surface] ?? surf;
    const endSurface = SURFACES[junctionWidth.get(road.b)?.surface] ?? surf;
    let along = 0;
    const base = pos.length / 3;
    pts.forEach((p, i) => {
      const a = pts[Math.max(0, i - 1)];
      const b = pts[Math.min(pts.length - 1, i + 1)];
      const tangent = i === 0 ? road.startTangent : i === pts.length - 1 ? road.endTangent : null;
      const [dx, dz] = tangent ?? [b[0] - a[0], b[1] - a[1]];
      const l = Math.hypot(dx, dz) || 1;
      const nx = -dz / l;
      const nz = dx / l;
      if (i > 0) along += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]);
      for (const t of ACROSS) {
        const x = p[0] + nx * half * t;
        const z = p[1] + nz * half * t;
        pos.push(x, roadHeight(x, z, road.id) + lift, z);
        uv.push(half * t, along, clearStart ? along - clearStart : 4, clearEnd ? length - along - clearEnd : 4);
        style.push(st, half, surf);
        joinSurface.push(startSurface, endSurface);
      }
      if (i > 0) {
        for (let c = 0; c < ACROSS.length - 1; c++) {
          const q = base + (i - 1) * ACROSS.length + c;
          index.push(q, q + ACROSS.length, q + 1, q + 1, q + ACROSS.length, q + ACROSS.length + 1);
        }
      }
    });
  }
  // Discs at junctions close the wedges where road strips meet at an angle.
  for (const [j, { id, width, surface }] of junctionWidth) {
    const [cx, cz] = junctions[j];
    const surf = SURFACES[surface] ?? 0;
    const base = pos.length / 3;
    const segs = 14;
    pos.push(cx, roadHeight(cx, cz, id) + lift, cz);
    uv.push(0, 0, 0, 0);
    style.push(4, width / 2, surf);
    joinSurface.push(surf, surf);
    for (let s = 0; s <= segs; s++) {
      const a = (s / segs) * Math.PI * 2;
      const x = cx + (Math.cos(a) * width) / 2;
      const z = cz + (Math.sin(a) * width) / 2;
      pos.push(x, roadHeight(x, z, id) + lift, z);
      uv.push(0, 0, 0, 0);
      style.push(4, width / 2, surf);
      joinSurface.push(surf, surf);
      if (s > 0) index.push(base, base + s + 1, base + s);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('aRoad', new THREE.Float32BufferAttribute(uv, 4));
  geo.setAttribute('aStyle', new THREE.Float32BufferAttribute(style, 3));
  geo.setAttribute('aJoinSurface', new THREE.Float32BufferAttribute(joinSurface, 2));
  geo.setIndex(index);
  const scenic = tex.scenic?.bounds;
  const material = new THREE.ShaderMaterial({
    defines: {
      ...(tex.scenic?.photo ? { SCENIC_PHOTO: 1 } : {}),
      ...(tex.canopyShadows ? { CANOPY_SHADOWS: 1 } : {}),
      ...(tex.aerial ? { ROAD_AERIAL: 1 } : {}),
    },
    uniforms: {
      ...tex.canopyShadows?.uniforms,
      tScenic: { value: tex.scenic?.photo ?? null },
      uScenic: { value: scenic ? new THREE.Vector4(scenic.minX, scenic.minZ, scenic.maxX - scenic.minX, scenic.maxZ - scenic.minZ) : null },
      tAerial: { value: tex.aerial ?? null }, tGrain: { value: tex.pavementGrain }, tShade: { value: tex.shade }, uFogColor: { value: SKY.fog.clone() }, uFogDensity: { value: SKY.fogDensity }, uSunDir: { value: sunDirection() },
      uWorld: { value: new THREE.Vector4(bounds.minX, bounds.minZ, bounds.maxX - bounds.minX, bounds.maxZ - bounds.minZ) },
    },
    vertexShader: /* glsl */ `
      attribute vec4 aRoad;
      attribute vec3 aStyle;
      attribute vec2 aJoinSurface;
      varying vec4 vRoad;
      varying vec3 vStyle;
      varying vec3 vWorld;
      varying vec2 vJoinSurface;
      void main() { vRoad = aRoad; vStyle = aStyle; vJoinSurface = aJoinSurface; vWorld = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D tShade, tGrain, tAerial;
      uniform vec4 uWorld;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      varying vec4 vRoad;
      varying vec3 vStyle;
      varying vec3 vWorld;
      varying vec2 vJoinSurface;
      ${NOISE_GLSL}
      ${SCENIC_GLSL}
      ${CANOPY_SHADOW_GLSL}
      ${ATMOSPHERE_GLSL}
      vec3 asphaltColor(vec2 uv) {
        vec3 base = vec3(0.13, 0.126, 0.121);
        #ifdef ROAD_AERIAL
        // Take only the broad, neutral colour. Trees, vehicles and bright stripes have low weight.
        vec3 photo = texture2D(tAerial, uv, 0.8).rgb;
        float grey = dot(photo, vec3(0.2126, 0.7152, 0.0722));
        float chroma = max(max(photo.r, photo.g), photo.b) - min(min(photo.r, photo.g), photo.b);
        float neutral = 1.0 - smoothstep(0.036, 0.095, chroma);
        float exposed = smoothstep(0.043, 0.10, grey) * (1.0 - smoothstep(0.28, 0.43, grey));
        vec3 aggregate = mix(vec3(grey), photo, 0.72) * vec3(1.19, 1.12, 1.04);
        return mix(base, aggregate, 0.82 * neutral * exposed);
        #else
        return base;
        #endif
      }
      ${PAVING_GLSL}
      // Integrate each marking over a pixel, including subpixel paint on the horizon.
      float stripe(float x, float at, float halfWidth) {
        float span = max(fwidth(x), 0.001);
        vec2 ends = clamp(x - at + vec2(-0.5, 0.5) * span, -halfWidth, halfWidth);
        return (ends.y - ends.x) / span;
      }
      float dash(float v, float len, float gap) {
        float period = len + gap;
        float span = max(fwidth(v), 0.001);
        vec2 ends = v + vec2(-0.5, 0.5) * span;
        vec2 lengths = floor(ends / period) * len + min(mod(ends, period), vec2(len));
        return clamp((lengths.y - lengths.x) / span, 0.0, 1.0);
      }
      vec3 pavement(float surface, vec3 grit, float weathering, vec3 asphalt) {
        if (surface > 1.5) return vec3(0.36, 0.33, 0.29) * (1.0 + 0.66 * grit.b + 0.29 * weathering);
        if (surface > 0.5) return vec3(0.38, 0.373, 0.349) * (1.0 + 0.35 * grit.g + 0.14 * weathering);
        return asphalt * (1.0 + 0.54 * grit.r + 0.22 * weathering);
      }
      void main() {
        float x = vRoad.x, v = vRoad.y, hw = vStyle.y;
        vec3 grit = pavingDetail(tGrain, vWorld.xz);
        float weathering = vnoise(vWorld.xz * 0.38) - 0.5;
        float surf = floor(vStyle.z + 0.5);
        float style = floor(vStyle.x + 0.5);
        float dist = distance(cameraPosition, vWorld);
        float clearance = min(vRoad.z, vRoad.w);
        float paintFade = smoothstep(0.0, 2.5, clearance);
        float join = vRoad.z <= vRoad.w ? vJoinSurface.x : vJoinSurface.y;
        vec2 uvWorld = (vWorld.xz - uWorld.xy) / uWorld.zw;
        vec3 roadTone = asphaltColor(uvWorld);
        // Both overlapping ribbons and the junction infill use the same material at the join.
        vec3 col = mix(pavement(join, grit, weathering, roadTone), pavement(surf, grit, weathering, roadTone), paintFade);
        float repairTone = (vnoise(vWorld.xz * 0.31 + 5.4) - 0.5) * paintFade;
        float asphalt = 1.0 - smoothstep(0.15, 0.55, mix(join, surf, paintFade));
        col *= 1.0 + asphalt * repairTone * 0.13;
        if (surf > 0.5 && surf < 1.5) {
          // Jointed concrete: slabs about 4.5 m long, a joint down the middle, weathered tone.
          float j1 = dash(v + 0.020, 0.040, 4.46);
          float j2 = stripe(x, 0.0, 0.020);
          float joints = max(j1, j2) * (1.0 - smoothstep(30.0, 120.0, dist));
          col *= 1.0 - 0.28 * joints * paintFade * (1.0 - step(3.5, style));
        }
        col *= 1.0 - 0.1 * paintFade * (1.0 - smoothstep(0.0, 1.3, abs(abs(x) - (hw > 5.0 ? 5.4 : hw * 0.5))));
        vec3 white = vec3(0.78), yellow = vec3(0.72, 0.56, 0.09);
        // Exposed aggregate breaks up the paint surface at walking distance.
        paintFade *= 0.91 + 0.16 * grit.r + 0.06 * weathering;
        float w = 0.07;
        if (style < 0.5) {
          col = mix(col, yellow, max(stripe(x, 1.95, w), stripe(x, -1.95, w)) * paintFade);
          col = mix(col, yellow, max(stripe(x, 1.65, w), stripe(x, -1.65, w)) * dash(v, 3.0, 9.0) * paintFade);
          col = mix(col, white, max(stripe(x, 5.5, w), stripe(x, -5.5, w)) * dash(v, 3.0, 9.0) * paintFade);
          col = mix(col, white, max(stripe(x, hw - 0.45, w), stripe(x, -hw + 0.45, w)) * paintFade);
        } else if (style < 1.5) {
          col = mix(col, white, stripe(x, 0.0, w) * dash(v, 3.0, 9.0) * paintFade);
          col = mix(col, yellow, stripe(x, -hw + 0.45, w) * paintFade);
          col = mix(col, white, stripe(x, hw - 0.45, w) * paintFade);
        } else if (style < 2.5) {
          col = mix(col, yellow, max(stripe(x, 0.14, 0.05), stripe(x, -0.14, 0.05)) * paintFade);
        } else if (style > 4.5) {
          float edge = style < 5.5 ? 3.62 : min(hw - .35, 1.82);
          float shoulder = smoothstep(edge, edge + .22, abs(x));
          col *= 1.0 - shoulder * (.15 + .1 * grit.b) * paintFade;
          col = mix(col, yellow, stripe(x, -edge, .084) * paintFade);
          col = mix(col, white, stripe(x, edge, .084) * paintFade);
          if (style < 5.5) {
            col = mix(col, white, stripe(x, 0.0, .074) * dash(v, 3.05, 9.15) * paintFade);
            float rumble = max(stripe(x, edge + .27, .085), stripe(x, -edge - .27, .085));
            col *= 1.0 - .37 * rumble * dash(v, .18, .29) * paintFade * (1.0 - smoothstep(22.0, 65.0, dist));
          }
        }
        float sh = clamp((texture2D(tShade, uvWorld).r - 0.41) / 0.59, 0.0, 1.0);
        float sun = mix(0.44, 1.0, sh) * mix(0.16, 1.0, canopyLight(vWorld));
        col *= vec3(0.40, 0.46, 0.54) + vec3(0.82, 0.77, 0.67) * sun;
        #ifdef SCENIC_PHOTO
        vec2 edges = min(uvWorld, 1.0 - uvWorld) * uWorld.zw;
        float toEdge = min(edges.x, edges.y);
        if (toEdge < 0.0) discard;
        if (toEdge < 18.0) col = mix(scenicColor(vWorld.xz), col, smoothstep(0.0, 18.0, toEdge));
        #endif
        col = mix(col, uFogColor, aerialHaze(dist, cameraPosition.y, vWorld.y, uFogDensity));
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geo, material);
  mesh.name = 'roads';
  const group = new THREE.Group();
  group.add(mesh);
  return { group, material };
}

// ---------- traffic ----------


/** A box with one flat vertex colour, as part of a vehicle. Forward is -Z. */
function part(w, h, d, x, y, z, shade) {
  const g = new THREE.BoxGeometry(w, h, d).translate(x, y, z).toNonIndexed();
  const n = g.attributes.position.count;
  const c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.set(shade, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}

const PAINT = [1, 1, 1];
const GLASS = [0.1, 0.13, 0.16];
const TYRE = [0.06, 0.06, 0.06];
const TRIM = [0.55, 0.55, 0.55];

function wheels(track, front, rear, r = 0.33) {
  return [[-track, front], [track, front], [-track, rear], [track, rear]].map(([x, z]) => part(0.24, r * 2, r * 2, x, r, z, TYRE));
}

const VEHICLES = {
  car: () => [part(1.8, 0.62, 4.5, 0, 0.62, 0, PAINT), part(1.62, 0.52, 2.3, 0, 1.19, 0.2, GLASS), part(1.66, 0.06, 2.2, 0, 1.47, 0.2, PAINT), ...wheels(0.82, -1.4, 1.35)],
  suv: () => [part(1.95, 0.82, 4.8, 0, 0.78, 0, PAINT), part(1.8, 0.6, 3.1, 0, 1.49, 0.45, GLASS), part(1.84, 0.07, 3.0, 0, 1.82, 0.45, PAINT), ...wheels(0.9, -1.5, 1.45, 0.38)],
  pickup: () => [part(2.0, 0.78, 5.7, 0, 0.82, 0, PAINT), part(1.86, 0.66, 1.9, 0, 1.54, -0.75, GLASS), part(1.9, 0.07, 1.8, 0, 1.9, -0.75, PAINT),
    part(1.8, 0.5, 2.3, 0, 1.3, 1.55, [0.25, 0.25, 0.25]), ...wheels(0.92, -1.85, 1.8, 0.4)],
  truck: () => [part(2.45, 1.5, 2.6, 0, 1.55, -6.5, PAINT), part(2.3, 0.9, 1.2, 0, 2.6, -6.6, GLASS), part(2.45, 0.5, 2.4, 0, 0.75, -6.5, TRIM),
    part(2.5, 2.8, 12.4, 0, 2.6, 1.2, [0.86, 0.86, 0.84]), part(2.3, 0.3, 12.2, 0, 1.0, 1.2, TRIM),
    ...wheels(1.05, -7.2, -5.2, 0.5), ...wheels(1.05, 5.2, 6.5, 0.5)],
};

/**
 * Cars on the streets.
 * @returns {{group: THREE.Group, update: (dt: number) => void, traffic: Traffic}}
 */
export function buildTraffic(world, quality) {
  const { roads, junctions, bounds } = world.course;
  const parked = world.course.parked ?? [];
  const capacity = quality.cars + parked.length;
  const traffic = new Traffic(buildLanes(roads, junctions, bounds), { maxCars: quality.cars });
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  const group = new THREE.Group();
  const meshes = {};
  for (const [kind, make] of Object.entries(VEHICLES)) {
    const geo = mergeGeometries(make(), ['position', 'normal', 'color']);
    const mesh = new THREE.InstancedMesh(geo, material, capacity);
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 3).fill(1), 3);
    mesh.frustumCulled = false;
    mesh.count = 0;
    meshes[kind] = mesh;
    group.add(mesh);
  }
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const one = new THREE.Vector3(1, 1, 1);
  const p = new THREE.Vector3();
  const colour = new THREE.Color();
  // Parked cars never move: they take the first instance slots of each kind, written once.
  const base = { car: 0, suv: 0, pickup: 0, truck: 0 };
  const place = (kind, slot, x, z, heading, hex) => {
    p.set(x, world.heightAt(x, z) + 0.08, z);
    q.setFromAxisAngle(up, -heading);
    meshes[kind].setMatrixAt(slot, m.compose(p, q, one));
    meshes[kind].setColorAt(slot, colour.setHex(hex));
  };
  for (const [x, z, heading, k, hex] of parked) {
    const kind = ['car', 'suv', 'pickup'][k] ?? 'car';
    place(kind, base[kind]++, x, z, heading, hex);
  }
  function update(dt) {
    traffic.step(dt);
    const n = { ...base };
    for (const car of traffic.cars) {
      const kind = meshes[car.kind] ? car.kind : 'car';
      if (n[kind] >= capacity) continue;
      place(kind, n[kind]++, car.x, car.z, car.heading, car.color);
    }
    for (const [kind, mesh] of Object.entries(meshes)) {
      mesh.count = n[kind];
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
    }
  }
  return { group, update, traffic };
}
