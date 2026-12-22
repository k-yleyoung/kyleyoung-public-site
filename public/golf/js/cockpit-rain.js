import * as THREE from 'three';
import { wipers } from './rain-audio.js';

/** Drops and synchronized wiper blades sit on the slanted windshield, ahead of the dash. */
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
      uRain: { value: 0 }, uClock: { value: 0 }, uSweep: { value: 0 }, uMotion: { value: 1 }, uNight: { value: 0 },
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
      uniform float uRain, uClock, uSweep, uMotion, uAspect, uNight;
      float hash(vec2 p) { return fract(sin(dot(p,vec2(127.1,311.7))) * 43758.5453); }
      float segment(vec2 p, vec2 a, vec2 b) {
        vec2 ab = b - a;
        return length(p - a - ab * clamp(dot(p - a, ab) / dot(ab, ab), 0.0, 1.0));
      }
      vec2 wiper(vec2 p, vec2 origin, float lengthScale, float firstAngle, float angleRange) {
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
        float inSweep = smoothstep(0.0, 0.047, bearing) * (1.0 - smoothstep(0.955, 1.0, bearing));
        float inBlade = smoothstep(0.29, 0.42, radius / lengthScale) * (1.0 - smoothstep(0.80, 0.91, radius / lengthScale));
        float on = asin(clamp(bearing, 0.0, 1.0)) * (0.76 / 3.14159265);
        float off = 0.76 - on;
        float age = uSweep < on ? uSweep + 1.0 - off : (uSweep < off ? uSweep - on : uSweep - off);
        float cleared = (1.0 - smoothstep(0.03, 0.68, age)) * inSweep * inBlade * uMotion;
        return vec2(edge, cleared);
      }
      void main() {
        vec2 p = vec2(vGlass.x * uAspect, vGlass.y);
        vec2 left = wiper(p, vec2(0.13 * uAspect, 0.034), 1.0, 0.13, 1.72);
        vec2 right = wiper(p, vec2(0.56 * uAspect, 0.037), 1.00, 0.11, 1.47);
        float blade = max(left.x, right.x);
        float wiped = max(left.y, right.y);
        vec2 grid = vGlass * vec2(32.0, 18.0);
        vec2 cell = floor(grid);
        float seed = hash(cell);
        vec2 dotCentre = vec2(0.22 + 0.55 * hash(cell + 9.0),
          0.55 + 0.26 * hash(cell - 11.0) - 0.31 * fract(uClock * (0.21 + 0.41 * seed) + seed));
        vec2 d = fract(grid) - dotCentre;
        float body = length(d * vec2(1.35, 0.83));
        float size = mix(0.072, 0.18, seed);
        float drop = 1.0 - smoothstep(size * 0.60, size, body);
        float glint = 1.0 - smoothstep(0.014, 0.063, length(d + vec2(0.018, 0.035)));
        float streak = (1.0 - smoothstep(0.022, 0.049, abs(d.x))) * smoothstep(0.0, 0.055, d.y)
          * (1.0 - smoothstep(0.11, 0.32, d.y)) * uMotion * step(0.71, seed);
        float water = (drop * 0.28 + streak * 0.18) * smoothstep(0.33, 0.56, seed)
          * uRain * (1.0 - 0.94 * wiped) * (1.0 - 0.27 * uNight);
        vec3 shine = mix(vec3(0.74, 0.81, 0.86), vec3(0.36, 0.48, 0.61), uNight);
        vec3 shade = mix(vec3(0.15, 0.19, 0.23), vec3(0.052, 0.084, 0.12), uNight);
        vec3 bladeColour = mix(vec3(0.023, 0.025, 0.027), vec3(0.008, 0.013, 0.020), uNight);
        gl_FragColor = vec4(mix(mix(shade, shine, glint), bladeColour, blade), max(water, blade * 0.93));
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(glass, material);
  mesh.name = 'Windshield rain and wipers';
  mesh.visible = false;
  let previous = null;
  let phase = 0;
  return {
    mesh,
    update({ rain = 0, time = 0, reducedMotion = false, night = 0 }) {
      const dt = previous == null ? 0 : THREE.MathUtils.clamp(time - previous, 0, 0.12);
      previous = time;
      mesh.visible = rain > 0.025;
      wipers.sweep = -1;
      if (!mesh.visible) { phase = 0; return; }
      if (!reducedMotion) phase = (phase + dt * (0.40 + rain * 0.38)) % 1;
      if (!reducedMotion) wipers.sweep = phase; // heard as well as seen (audio.js)
      material.uniforms.uRain.value = rain;
      material.uniforms.uNight.value = THREE.MathUtils.smoothstep(Number.isFinite(night) ? night : 0, .07, .91);
      material.uniforms.uClock.value = reducedMotion ? 0 : time % 240;
      material.uniforms.uSweep.value = reducedMotion ? 0 : phase;
      material.uniforms.uMotion.value = reducedMotion ? 0 : 1;
    },
    dispose() {
      glass.dispose();
      material.dispose();
    },
  };
}
