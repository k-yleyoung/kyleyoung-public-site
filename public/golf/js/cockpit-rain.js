import * as THREE from 'three';
import { wipers } from './rain-audio.js';

/**
 * Rain on the windshield, ahead of the dash: beads that land, grow and are wiped away, drops that run down the glass (or
 * up it, once the wind is stronger than their weight), and the two wipers. `profile` as in vehicle-cockpit.js.
 */
export function buildRainWindshield(profile) {
  const [bottomZ, bottomY, topZ, topY, base, header] = profile;
  const glass = new THREE.BufferGeometry();
  const inset = 0.027;
  glass.setAttribute('position', new THREE.Float32BufferAttribute([
    -base + inset, bottomY + inset, bottomZ + 0.013, base - inset, bottomY + inset, bottomZ + 0.013,
    header - inset, topY - inset, topZ + 0.013, -header + inset, topY - inset, topZ + 0.013,
  ], 3));
  glass.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
  glass.setIndex([0, 1, 2, 0, 2, 3]);
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: {
      uRain: { value: 0 }, uSweep: { value: 0 }, uPass: { value: 0 }, uMotion: { value: 1 }, uNight: { value: 0 },
      uRun: { value: 0 }, uTail: { value: 1 }, uHorizon: { value: new THREE.Color(0.5, 0.55, 0.6) },
      uAspect: { value: (base + header) / Math.hypot(topZ - bottomZ, topY - bottomY) },
    },
    vertexShader: `
      varying vec2 vGlass;
      void main() {
        vGlass = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      varying vec2 vGlass;
      uniform float uRain, uSweep, uPass, uMotion, uAspect, uNight, uRun, uTail;
      uniform vec3 uHorizon;
      float hash(vec2 p) {
        vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
        q += dot(q, q.yzx + 33.33);
        return fract((q.x + q.y) * q.z);
      }
      float segment(vec2 p, vec2 a, vec2 b) {
        vec2 ab = b - a;
        return length(p - a - ab * clamp(dot(p - a, ab) / dot(ab, ab), 0.0, 1.0));
      }
      // One wiper: its own shape, how much of its sweep this is, how long ago it came by (0 to 1 of a cycle), how often.
      vec4 wiper(vec2 p, vec2 origin, float lengthScale, float firstAngle, float angleRange) {
        float progress = min(uSweep / 0.76, 1.0);
        float sweep = sin(3.14159265 * progress);
        float angle = firstAngle + angleRange * sweep;
        vec2 direction = vec2(cos(angle), sin(angle));
        float blade = segment(p, origin + direction * (0.36 * lengthScale), origin + direction * (0.87 * lengthScale));
        float arm = segment(p, origin, origin + direction * (0.55 * lengthScale));
        float edge = 1.0 - smoothstep(0.009, 0.013, blade);
        edge = max(edge, 1.0 - smoothstep(0.004, 0.009, arm));
        vec2 r = p - origin;
        float radius = length(r);
        float bearing = (atan(r.y, r.x) - firstAngle) / angleRange;
        float inSweep = smoothstep(0.0, 0.012, bearing) * (1.0 - smoothstep(0.985, 1.0, bearing));
        float inBlade = smoothstep(0.35, 0.37, radius / lengthScale) * (1.0 - smoothstep(0.86, 0.88, radius / lengthScale));
        float on = asin(clamp(bearing, 0.0, 1.0)) * (0.76 / 3.14159265);
        float off = 0.76 - on;
        float age = uSweep < on ? uSweep + 1.0 - off : (uSweep < off ? uSweep - on : uSweep - off);
        return vec4(edge, inSweep * inBlade, age, 2.0 * uPass + step(on, uSweep) + step(off, uSweep));
      }
      // What a drop shows of the road ahead: the world upside down, dark at its rim, with one bright speck.
      vec3 lens(vec2 d, float warm) {
        vec3 c = uHorizon * mix(1.22, 0.24, smoothstep(-0.35, 0.62, d.y));
        c *= 1.0 - 0.5 * smoothstep(0.42, 1.0, dot(d, d));
        vec2 s = d - vec2(-0.30, 0.40);
        float speck = 1.0 - smoothstep(0.01, 0.10, dot(s, s));
        return c + speck * mix(uHorizon * 0.9 + 0.12, mix(vec3(0.30, 0.34, 0.40), vec3(0.85, 0.52, 0.24), warm), uNight);
      }
      // Beads: at most one to a cell, each born at its own wetness and growing from there.
      vec4 beads(vec2 p, float cells, float salt, float wet, float often) {
        vec2 q = p * cells, cell = floor(q);
        float a = hash(cell + salt), b = hash(cell.yx + salt + 17.3), born = mix(0.06, often, hash(cell * 1.7 + salt + 5.1));
        float grown = smoothstep(born, born + 0.24, wet), size = (0.13 + 0.25 * a * b) * (0.45 + 0.55 * grown);
        vec2 d = (fract(q) - 0.5 - (vec2(a, b) - 0.5) * 0.24) / size;
        d += 0.13 * sin(d.yx * 2.3 + a * 12.0);
        float r = dot(d, d);
        return vec4(lens(d, a), grown * (1.0 - smoothstep(0.72, 1.0, r)) * (0.42 + 0.34 * r));
      }
      float wander(float y, float seed) { return 0.6 * sin(y * 8.0 + seed * 40.0) + 0.4 * sin(y * 21.0 + seed * 93.0); }
      void main() {
        vec2 p = vec2(vGlass.x * uAspect, vGlass.y);
        vec4 left = wiper(p, vec2(0.13 * uAspect, 0.034), 1.0, 0.13, 1.72);
        vec4 right = wiper(p, vec2(0.56 * uAspect, 0.037), 1.00, 0.11, 1.47);
        float blade = max(left.x, right.x);
        // How wet the glass is here: full where no blade reaches, and filling up again behind the blades.
        float wetLeft = mix(1.0, mix(0.4, smoothstep(0.03, 1.0, left.z), uMotion), left.y);
        float wetRight = mix(1.0, mix(0.4, smoothstep(0.03, 1.0, right.z), uMotion), right.y);
        float wet = min(wetLeft, wetRight) * uRain;
        float salt = (step(0.5, left.y) * left.w + step(0.5, right.y) * right.w * 3.0) * uMotion;
        vec4 water = beads(p, 27.0, salt, wet, 1.5);
        vec4 fine = beads(p + 3.7, 58.0, salt + 31.0, wet, 1.15);
        water = mix(fine, water, step(fine.a, water.a));
        // Drops heavy enough to run: down the glass, and up it once the car is fast.
        float lane = floor(p.x * 8.0), seed = hash(vec2(lane, 3.7));
        float s = fract(seed * 7.3 + uRun * (0.6 + 0.8 * seed));
        s += 0.018 * sin(s * 44.0 + seed * 6.0);
        float headY = 1.12 - 1.24 * s, middle = (lane + 0.5) / 8.0;
        float size = 0.012 + 0.007 * seed, behind = (p.y - headY) * uTail;
        vec2 d = vec2(p.x - middle - 0.026 * wander(headY, seed), p.y - headY) / size;
        if (behind > 0.0) d.y *= 0.55;
        float runs = step(0.18, seed) * smoothstep(0.30, 0.62, wet) * uMotion;
        float r = dot(d, d);
        float head = (1.0 - smoothstep(0.75, 1.0, r)) * runs;
        // Its trail: a thin line of water that comes apart into beads.
        float along = clamp(behind / 0.42, 0.0, 1.0), across = abs(p.x - middle - 0.026 * wander(p.y, seed)) / (size * mix(0.62, 0.20, along));
        float broken = mix(1.0, smoothstep(-0.2, 0.5, sin(p.y * 190.0 + seed * 50.0)), smoothstep(0.10, 0.5, along));
        float trail = step(0.0, behind) * (1.0 - along) * (1.0 - smoothstep(0.6, 1.0, across)) * broken * runs;
        water = mix(water, vec4(lens(vec2(0.0, across * 0.5 - 0.35), seed), 0.42), trail * step(water.a, 0.42));
        water = mix(water, vec4(lens(d, seed), 0.74), head);
        // What the rubber leaves: fine arcs that are gone in a moment, and the ridge of water it pushes.
        float fresh = max(left.y * (1.0 - smoothstep(0.0, 0.10, left.z)), right.y * (1.0 - smoothstep(0.0, 0.10, right.z))) * uMotion * uRain;
        vec2 hub = left.z < right.z || right.y < 0.5 ? vec2(0.13 * uAspect, 0.034) : vec2(0.56 * uAspect, 0.037);
        float arcs = smoothstep(0.52, 0.9, hash(vec2(floor(length(p - hub) * 170.0), 9.0)));
        float film = fresh * (0.05 + 0.17 * arcs);
        vec4 c = mix(vec4(uHorizon * 1.05, film), vec4(water.rgb, water.a * (1.0 - 0.2 * uNight)), step(film, water.a));
        vec3 bladeColour = mix(vec3(0.023, 0.025, 0.027), vec3(0.008, 0.013, 0.020), uNight);
        gl_FragColor = vec4(mix(c.rgb, bladeColour, blade), max(c.a, blade * 0.93));
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(glass, material);
  mesh.name = 'Windshield rain and wipers';
  mesh.visible = false;
  let previous = null, phase = 0, pass = 0;
  const u = material.uniforms;
  return {
    mesh,
    /** `telemetry` of the cabin (vehicle-cockpit.js): `horizon` is the light the drops gather. `speed` in m/s. */
    update({ rain = 0, time = 0, reducedMotion = false, night = 0, horizon = null }, speed = 0) {
      const dt = previous == null ? 0 : THREE.MathUtils.clamp(time - previous, 0, 0.12);
      previous = time;
      mesh.visible = rain > 0.025;
      wipers.sweep = -1;
      if (!mesh.visible) { phase = 0; return; }
      if (!reducedMotion) {
        phase += dt * (0.40 + rain * 0.38);
        if (phase >= 1) { phase %= 1; pass = (pass + 1) % 61; }
        wipers.sweep = phase; // heard as well as seen (audio.js)
        const flow = THREE.MathUtils.lerp(0.10, -0.30, THREE.MathUtils.smoothstep(Math.abs(speed) || 0, 9, 26));
        u.uRun.value += dt * flow * (0.6 + 0.6 * rain);
        u.uTail.value = flow > 0 ? 1 : -1;
      }
      u.uRain.value = rain;
      u.uNight.value = THREE.MathUtils.smoothstep(Number.isFinite(night) ? night : 0, .07, .91);
      if (horizon) u.uHorizon.value.copy(horizon);
      u.uPass.value = pass;
      u.uSweep.value = reducedMotion ? 0 : phase;
      u.uMotion.value = reducedMotion ? 0 : 1;
    },
    dispose() {
      glass.dispose();
      material.dispose();
    },
  };
}
