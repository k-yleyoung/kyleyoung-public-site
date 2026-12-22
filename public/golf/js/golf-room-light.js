// Gallery-style baked lighting and procedural surface grain for the two golf clubhouse interiors.
// Integration (interior-view.js, buildInterior):
//   after `bakeLight(m, W, D)`:        bakeGolfLight(m, layout);
//   material for the lit mesh:         golf ? golfRoomMaterial(layout) : new THREE.MeshLambertMaterial({ vertexColors: true })
// Both calls are safe no-ops / plain Lambert for any other profile.
import * as THREE from 'three';
import { finish } from './stream-work.js';
import { CHILLICOTHE_CLUBHOUSE, GREEN_HILLS_CLUBHOUSE } from './interiors.js';

export const GOLF_ROOM_PROFILES = new Set([CHILLICOTHE_CLUBHOUSE, GREEN_HILLS_CLUBHOUSE]);
export const isGolfRoom = layout => !!layout && GOLF_ROOM_PROFILES.has(layout.profile);

// 0 carpet, 1 stone tile, 2 timber plank.
const FLOOR_MODE = { 'pro shop': 0, 'dining room': 0, 'club room': 0, hall: 1, 'locker room': 1, 'snack bar': 1 };
const MAX_ROOMS = 8;
export const floorMode = name => FLOOR_MODE[name] ?? (/mulligan|bar|grill|pub/i.test(name ?? '') ? 2 : 0);

/** Ceiling fixtures per room: an even warm grid with a spacing of about 3.3 m. */
export function golfFixtures(layout) {
  const y = (layout.wallHeight ?? 2.6) - 0.08;
  return (layout.rooms ?? []).map(room => {
    const nx = Math.max(1, Math.round(room.w / 3.3)), nz = Math.max(1, Math.round(room.d / 3.3));
    const lights = [];
    const dining = /dining|mulligan|bar|club room/i.test(room.name ?? '');
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) lights.push({
      x: room.x + ((i + 0.5) / nx - 0.5) * room.w, y, z: room.z + ((j + 0.5) / nz - 0.5) * room.d,
      gain: dining ? 0.50 : 0.42, tint: dining ? [1.10, 1.00, 0.84] : [1.06, 1.01, 0.90],
    });
    return { room, lights };
  });
}

const segDist2 = (x, z, ax, az, bx, bz) => {
  const vx = bx - ax, vz = bz - az, len = vx * vx + vz * vz || 1e-9;
  const t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / len));
  const dx = x - ax - vx * t, dz = z - az - vz * t;
  return dx * dx + dz * dz;
};

/**
 * Multiplies baked vertex colours by warm pooled fixtures, perimeter daylight, wall-corner occlusion and
 * soft prop contact shadows. Very bright colours (screens, light lenses, signage) are left untouched.
 */
export function bakeGolfLight(m, layout) { finish(golfLightSteps(m, layout)); }

/** bakeGolfLight a few thousand corners a step. */
export function* golfLightSteps(m, layout) {
  if (!isGolfRoom(layout) || !m?.p || !m.c || !m.n) return;
  const { p, n, c } = m;
  const H = layout.wallHeight ?? 2.6;
  const [W, D] = layout.size ?? [0, 0];
  const fixtures = golfFixtures(layout);
  const walls = layout.walls ?? [];
  const props = (layout.props ?? []).filter(pr => Number.isFinite(pr.x) && pr.w > 0 && pr.d > 0).map(pr => ({
    x: pr.x, z: pr.z, hw: pr.w / 2, hd: pr.d / 2,
  }));
  for (let i = 0; i < p.length; i += 3) {
    if (i % 6000 === 5997) yield;
    const x = p[i], y = p[i + 1], z = p[i + 2];
    const nx = n[i], ny = n[i + 1], nz = n[i + 2];
    const lum = 0.2126 * c[i] + 0.7152 * c[i + 1] + 0.0722 * c[i + 2];
    if (lum > 0.9) continue; // screens, lenses and white signage stay legible

    // Warm pools: only fixtures of rooms containing the vertex (with a small margin for wall faces).
    let r = 0.80, g = 0.81, b = 0.83;
    for (const { room, lights } of fixtures) {
      if (Math.abs(x - room.x) > room.w / 2 + 0.25 || Math.abs(z - room.z) > room.d / 2 + 0.25) continue;
      for (const L of lights) {
        const dx = L.x - x, dy = L.y - y, dz = L.z - z;
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 > 36 || dy < -0.02) continue;
        const facing = Math.max(0, (nx * dx + ny * dy + nz * dz) / Math.sqrt(d2 + 1e-4));
        if (facing === 0) continue;
        // Downlights have a narrow core, with softer spill on shelving.
        const cone = Math.max(0, dy / Math.sqrt(d2 + 1e-4));
        const k = L.gain * Math.sqrt(facing) * (.48 + .93 * cone ** 6) / (1 + d2 * .30);
        r += k * L.tint[0]; g += k * L.tint[1]; b += k * L.tint[2];
      }
    }

    // Daylight from perimeter windows: a soft, slightly cool lift near the outer walls.
    if (W > 0 && D > 0) {
      const edge = Math.min(W / 2 - Math.abs(x), D / 2 - Math.abs(z));
      if (edge > -0.2 && edge < 3.2) {
        const day = 0.16 * Math.exp(-Math.max(0, edge) / 1.1) * (y < 0.01 ? 1 : 0.6 + 0.4 * Math.min(1, y / 1.2));
        r += day * 0.98; g += day * 1.0; b += day * 1.04;
      }
    }

    // Ambient occlusion at wall/floor and wall/ceiling junctions.
    let ao = 1;
    if (y < 0.7 || y > H - 0.45) {
      let best = Infinity;
      for (const w of walls) {
        const d2 = segDist2(x, z, w[0], w[1], w[2], w[3]);
        if (d2 < best) best = d2;
      }
      const d = Math.sqrt(best);
      if (y < 0.7) ao *= 1 - 0.24 * Math.exp(-Math.max(0, d - 0.05) / 0.22) * (1 - y / 0.7);
      else ao *= 1 - 0.12 * Math.exp(-Math.max(0, d - 0.05) / 0.3) * ((y - (H - 0.45)) / 0.45);
    }

    // Contact shadows under and around furniture, plus darker prop bases.
    if (y < 0.5) {
      const floor = y < 0.012 && ny > 0.95;
      for (const pr of props) {
        const ox = x - pr.x, oz = z - pr.z;
        // Layout width and depth already describe the rotated footprint.
        const ex = Math.max(0, Math.abs(ox) - pr.hw), ez = Math.max(0, Math.abs(oz) - pr.hd);
        const d2 = ex * ex + ez * ez;
        if (d2 > 0.36) continue;
        const reach = Math.sqrt(Math.min(1, d2 / 0.36));
        ao = Math.min(ao, floor ? 0.66 + 0.34 * reach : 0.80 + 0.20 * Math.max(reach, y / 0.5));
      }
    }

    const cap = 1.30;
    c[i] = Math.min(1, c[i] * Math.min(cap, r) * ao);
    c[i + 1] = Math.min(1, c[i + 1] * Math.min(cap, g) * ao);
    c[i + 2] = Math.min(1, c[i + 2] * Math.min(cap, b) * ao);
  }
}

/** Lambert with procedural carpet, tile and plank grain on floors, and faint timber grain on warm wood tones. */
export function golfRoomMaterial(layout) {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  if (!isGolfRoom(layout)) return material;
  const rooms = (layout.rooms ?? []).slice(0, MAX_ROOMS);
  const rects = Array.from({ length: MAX_ROOMS }, (_, i) => rooms[i]
    ? new THREE.Vector4(rooms[i].x, rooms[i].z, rooms[i].w / 2, rooms[i].d / 2) : new THREE.Vector4(0, 0, -1, -1));
  const modes = Array.from({ length: MAX_ROOMS }, (_, i) => rooms[i] ? floorMode(rooms[i].name) : 0);
  material.customProgramCacheKey = () => 'golf-room-v1';
  material.onBeforeCompile = shader => {
    shader.uniforms.uGolfRooms = { value: rects };
    shader.uniforms.uGolfModes = { value: modes };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec4 vGolfSurf;')
      .replace('#include <begin_vertex>', `
        #include <begin_vertex>
        vGolfSurf = vec4(position, step(position.y, 0.012) * step(-0.01, position.y) * step(0.95, normal.y));
      `);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `
        #include <common>
        varying vec4 vGolfSurf;
        uniform vec4 uGolfRooms[${MAX_ROOMS}];
        uniform float uGolfModes[${MAX_ROOMS}];
        float golfHash(vec2 p) { return fract(43758.5453 * sin(dot(p, vec2(12.9898, 78.233)))); }
      `)
      .replace('#include <color_fragment>', `
        #include <color_fragment>
        {
          vec2 p = vGolfSurf.xz;
          vec2 fp = fwidth(p);
          float fade = 1.0 - smoothstep(0.01, 0.05, max(fp.x, fp.y));
          if (vGolfSurf.w > 0.5) {
            float mode = 0.0;
            for (int i = 0; i < ${MAX_ROOMS}; i++) {
              vec4 r = uGolfRooms[i];
              if (abs(p.x - r.x) <= r.z && abs(p.y - r.y) <= r.w) mode = uGolfModes[i];
            }
            float tone = 1.0;
            if (mode < 0.5) {
              float pile = golfHash(floor(p * 160.0)) * 0.6 + golfHash(floor(p * 23.0)) * 0.4;
              tone = mix(1.0, mix(0.93, 1.05, pile), fade);
            } else if (mode < 1.5) {
              vec2 t = p / 0.61;
              vec2 e = min(fract(t), 1.0 - fract(t));
              vec2 s = smoothstep(vec2(0.010), vec2(0.020) + clamp(fwidth(t), vec2(0.002), vec2(0.2)), e);
              float veins = mix(0.96, 1.04, golfHash(floor(p * 90.0)));
              tone = mix(0.94, 1.06, golfHash(floor(t))) * mix(1.0, veins, fade) * mix(0.78, 1.0, s.x * s.y);
            } else {
              float row = floor(p.y / 0.19);
              vec2 t = vec2(p.x / 1.9 + fract(row * 0.371), p.y / 0.19);
              float e = min(fract(t.y), 1.0 - fract(t.y));
              float ends = min(fract(t.x), 1.0 - fract(t.x));
              float seam = smoothstep(0.02, 0.05 + clamp(fwidth(t.y), 0.002, 0.2), e)
                * smoothstep(0.003, 0.008 + clamp(fwidth(t.x), 0.001, 0.1), ends);
              float grain = mix(0.94, 1.06, golfHash(vec2(floor(p.x * 9.0), floor(p.y * 260.0))));
              tone = mix(0.90, 1.08, golfHash(floor(t))) * mix(1.0, grain, fade) * mix(0.8, 1.0, seam);
            }
            diffuseColor.rgb *= tone;
          } else {
            vec3 col = diffuseColor.rgb;
            float warm = step(col.b * 1.25, col.r) * step(col.g, col.r * 0.92) * step(0.08, col.r) * step(col.r, 0.85);
            if (warm > 0.5) {
              float ga = vGolfSurf.x + vGolfSurf.z;
              float streak = sin(vGolfSurf.y * 34.0 + sin(ga * 3.1) * 1.7) * 0.5 + 0.5;
              float fine = golfHash(vec2(floor(ga * 6.0), floor(vGolfSurf.y * 180.0)));
              float fadeY = 1.0 - smoothstep(0.01, 0.05, fwidth(vGolfSurf.y) + fp.x * 0.5);
              diffuseColor.rgb *= mix(1.0, 0.95 + 0.06 * streak + 0.03 * (fine - 0.5), fadeY);
            }
          }
        }
      `);
  };
  return material;
}
