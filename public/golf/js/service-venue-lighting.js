import * as THREE from 'three';
import { SERVICE_COUNTER } from './service-venue-layout.js';

export function serviceLights(layout, venue) {
  const counter = layout.props.find(p => p.kind === SERVICE_COUNTER);
  const room = layout.rooms[0];
  const along = room.w >= room.d;
  const length = along ? room.w : room.d, width = along ? room.d : room.w;
  const ceiling = [];
  const n = Math.max(2, Math.min(5, Math.round(length / 6.6)));
  const warmlyLit = ['display', 'pizza', 'grill'].includes(venue.service);
  const tint = warmlyLit ? [1.08, 1.02, 0.90] : [0.96, 1.02, 1.08];
  for (let i = 0; i < n; i++) {
    const offset = ((i + 0.5) / n - 0.5) * length;
    for (const side of [-1, 1]) {
      const across = side * width * 0.24;
      const x = room.x + (along ? offset : across), z = room.z + (along ? across : offset);
      if (counter && Math.hypot(x - counter.x, z - counter.z) < 1.9) continue;
      ceiling.push({ x, y: 2.53, z, along, gain: 0.37, falloff: 0.229, tint });
    }
  }
  const pendants = [];
  if (counter) {
    const a = Math.cos(counter.rot), b = Math.sin(counter.rot);
    for (const u of [-1.16, 0, 1.16]) pendants.push({
      x: counter.x + a * u + b * 0.2, y: 2.35, z: counter.z + b * u - a * 0.2, yaw: -counter.rot,
      gain: 0.53, falloff: 0.43, tint: [1.12, 1.01, 0.85],
    });
  }
  return { ceiling, pendants };
}

/** Fixtures drive a baked diffuse pool, with soft contact shadows under the built furniture. */
export function* bakeServiceLight(mesh, layout, fixtures) {
  const { p, n, c } = mesh;
  const lights = [...fixtures.ceiling, ...fixtures.pendants];
  const furniture = layout.props.map(prop => [prop.x - prop.w / 2, prop.z - prop.d / 2,
    prop.x + prop.w / 2, prop.z + prop.d / 2]);
  for (let i = 0; i < p.length; i += 3) {
    if (i % 6000 === 5997) yield;
    const x = p[i], y = p[i + 1], z = p[i + 2];
    let r = 0.56, g = 0.59, b = 0.63;
    for (const light of lights) {
      const dx = light.x - x, dy = light.y - y, dz = light.z - z;
      const distance = dx * dx + dy * dy + dz * dz;
      if (distance > 27 || dy <= -0.05) continue;
      const facing = Math.max(0, (n[i] * dx + n[i + 1] * dy + n[i + 2] * dz) / Math.sqrt(distance + 0.0001));
      if (facing === 0) continue;
      const intensity = light.gain * Math.sqrt(facing) / (1 + distance * light.falloff);
      r += intensity * light.tint[0];
      g += intensity * light.tint[1];
      b += intensity * light.tint[2];
    }
    let shade = 1;
    if (y <= 0.004 && y >= 0 && n[i + 1] > 0.95) {
      for (const [left, top, right, bottom] of furniture) {
        const dx = Math.max(0, left - x, x - right), dz = Math.max(0, top - z, z - bottom);
        const falloff = Math.min(1, (dx * dx + dz * dz) / 0.49);
        shade = Math.min(shade, 0.68 + 0.32 * Math.sqrt(falloff));
      }
    }
    c[i] *= Math.min(1.34, r) * shade;
    c[i + 1] *= Math.min(1.34, g) * shade;
    c[i + 2] *= Math.min(1.34, b) * shade;
  }
}

export function serviceCeiling(mesh, layout, fixtures, hex, panel) {
  const room = layout.rooms[0];
  const y = (layout.wallHeight ?? 2.6) + 0.012;
  panel(mesh, [room.x - room.w / 2, y, room.z - room.d / 2], [room.w, 0, 0], [0, 0, room.d],
    hex(0xd9d6ca), [0, -1, 0], [0.65, 0.65],
    (i, j, shade) => shade.map(channel => channel * (0.92 + ((i * 17 + j * 23) % 11) * 0.008)));
  for (const fixture of fixtures.ceiling) {
    const { x, z, along } = fixture;
    mesh.box(along ? 1.32 : 0.46, 0.070, along ? 0.46 : 1.32, x, y - 0.039, z, hex(0x98958f));
    mesh.box(along ? 1.23 : 0.38, 0.017, along ? 0.38 : 1.23, x, y - 0.079, z, hex(0xffeac4));
  }
}

/** Fine grout and plank grain use local coordinates and no additional textures. */
export function serviceInteriorMaterial(venue, layout) {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  material.onBeforeCompile = shader => {
    shader.uniforms.uServiceFloor = { value: new THREE.Vector2(Number(venue.service === 'pizza'), Number(layout.size[0] < layout.size[1])) };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vServiceFloor;')
      .replace('#include <begin_vertex>', `
        #include <begin_vertex>
        vServiceFloor = vec3(position.xz,
          step(0.001, position.y) * step(position.y, 0.004) * step(0.97, normal.y));
      `);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `
        #include <common>
        varying vec3 vServiceFloor;
        uniform vec2 uServiceFloor;
        float floorHash(vec2 p) {
          return fract(43758.5453 * sin(dot(p, vec2(12.9898, 78.233))));
        }
      `)
      .replace('#include <color_fragment>', `
        #include <color_fragment>
        if (vServiceFloor.z > 0.999) {
          vec2 p = mix(vServiceFloor.xy, vServiceFloor.yx, uServiceFloor.y);
          float wood = uServiceFloor.x;
          float row = floor(p.y / 0.21);
          vec2 tile = mix(p / 0.57, vec2(p.x / 1.73 + fract(row * 0.373), p.y / 0.21), wood);
          vec2 edge = min(fract(tile), 1.0 - fract(tile));
          vec2 blur = clamp(fwidth(tile), vec2(0.002), vec2(0.18));
          vec2 seams = smoothstep(vec2(0.012), vec2(0.022) + blur, edge);
          float panelTone = mix(0.89, 1.11, floorHash(floor(tile)));
          float grain = mix(0.95, 1.05, floorHash(floor(p * mix(vec2(80.0), vec2(7.0, 214.0), wood))));
          vec2 footprint = fwidth(p);
          grain = mix(grain, 1.0, smoothstep(0.009, 0.047, max(footprint.x, footprint.y)));
          diffuseColor.rgb *= panelTone * grain * mix(0.70, 1.0, seams.x * seams.y);
        }
      `);
  };
  return material;
}
