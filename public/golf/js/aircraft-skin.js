// The two shader programs every aircraft shares: the opaque skin (gloss paint, bare metal, tyres, cabin and cockpit) and
// everything see-through (glass, spinning propellers, lamps, jet flames and the soft shadow on the ground). A vertex
// names its finish and its moving part (aircraft-geo.js); the parts turn in the vertex shader, so a whole aircraft with
// its control surfaces, wheels and propellers is one draw, and its glass and lamps a second. Paint, metal and glass use
// real reflectances and mirror the city's live sky; panel lines and rivets fade out before they could shimmer.
import * as THREE from 'three';
import { MAT_PBR_GLSL, matEnvironmentGLSL, matTier } from './mat-pbr.js';
import { CASCADE_REACH } from './canopy-shadows.js';
import { PARTS, SHAPES } from './aircraft-geo.js';

export { CLEAR, LAMP, PART, PARTS, SHAPES } from './aircraft-geo.js';

const day = {
  uZenith: { value: new THREE.Color(0.16, 0.34, 0.68) }, uHorizon: { value: new THREE.Color(0.66, 0.76, 0.86) },
  uCloud: { value: 0.1 }, uRain: { value: 0 }, uWetness: { value: 0 }, uSnow: { value: 0 }, uNight: { value: 0 },
  uGfxSun: { value: new THREE.Vector3(0.4, 0.8, 0.4) }, uGfxSunLight: { value: new THREE.Color(1, 1, 1) }, uGfxAmbient: { value: new THREE.Color(0.6, 0.65, 0.7) },
  uGfxGlow: { value: new THREE.Color(0, 0, 0) }, uGfxHaze: { value: 0 }, uGfxCloud: { value: 0 }, uGfxDusk: { value: 0 },
};
const sky = { ...day };
/** Give the aircraft the city's live sky (view.textures.weatherUniforms). Called while loading, before anything is drawn. */
export function linkAircraftSky(uniforms) {
  for (const k of Object.keys(sky)) if (uniforms?.[k]) sky[k] = uniforms[k];
}

/** 0 by day, 1 at night, as the city's lights go by it. */
export const cityNight = () => sky.uNight.value;
/** Metres a shadow falls east and south of whatever casts it, per metre of height, under the current sun. */
export function sunSlant() {
  const v = sky.uGfxSun.value, up = Math.max(v.y, 0.28);
  return [-v.x / up, -v.z / up];
}

/** The uniforms one airframe's materials share. studio: previews keep a fixed fair-weather sky. */
export function airframeState({ studio = false } = {}) {
  const parts = new Float32Array(PARTS * 12);
  for (let i = 0; i < PARTS; i++) parts[i * 12] = parts[i * 12 + 5] = parts[i * 12 + 10] = 1;
  return {
    uParts: { value: parts },
    /** bay lamp, fog (1 as the city's, 0 none), cabin light, 1 while parked outdoors */
    uAir: { value: new THREE.Vector4(0, 1, 0, 1) },
    /** cabin window rows: pitch, height, half width, half height */
    uPorts: { value: [new THREE.Vector4(1, -99, 0.1, 0.1), new THREE.Vector4(1, -99, 0.1, 0.1)] },
    /** propeller angle, blur 0..1, blades, fan blur */
    uSpin: { value: new THREE.Vector4(0, 0, 2, 0) },
    uLamps: { value: new Float32Array(8) },
    /** gyro horizon: pitch, bank, slip, display brightness */
    uAtt: { value: new THREE.Vector4(0, 0, 0, 1) },
    uArt: { value: blank() },
    ...(studio ? day : null),
  };
}
let blankTexture = null;
function blank() {
  if (!blankTexture) { blankTexture = new THREE.DataTexture(new Uint8Array([20, 21, 22, 255]), 1, 1); blankTexture.needsUpdate = true; }
  return blankTexture;
}

/** The city's reflections, with the sun's uniforms declared where the plain fallback leaves them out. */
const environment = () => {
  const glsl = matEnvironmentGLSL();
  return /uGfxSunLight/.test(glsl) ? glsl : `uniform vec3 uGfxSun, uGfxSunLight;\nuniform float uGfxCloud;\n${glsl}`;
};
const VERTEX_HEAD = /* glsl */ `
attribute vec4 aPaint;
attribute vec4 aSkin;
uniform vec4 uParts[${PARTS * 3}];
varying vec3 vAirPaint;
varying vec3 vAirAt;
varying vec2 vAirUv;
varying vec2 vAirWear;
flat varying vec2 vAirKind;
vec3 airPart(vec4 p, float part) {
  int i = int(part + 0.5) * 3;
  return vec3(dot(uParts[i], p), dot(uParts[i + 1], p), dot(uParts[i + 2], p));
}
`;

const SKIN_HEAD = /* glsl */ `
varying vec3 vAirPaint;
varying vec3 vAirAt;
varying vec2 vAirUv;
varying vec2 vAirWear;
flat varying vec2 vAirKind;
uniform vec3 uZenith, uHorizon;
uniform float uCloud, uRain, uWetness, uSnow, uNight;
uniform vec4 uAir, uSpin, uAtt;
uniform vec4 uPorts[2];
uniform sampler2D uArt;
float airNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(matHash(i), matHash(i + vec2(1.0, 0.0)), f.x), mix(matHash(i + vec2(0.0, 1.0)), matHash(i + 1.0), f.x), f.y);
}
// Skin panels of size.x along by size.y round: x seams, y rivet heads, z a number for each panel.
vec3 airPanels(vec2 q, vec2 size, float stagger, float seam, float pitch, float head) {
  vec2 fw = max(fwidth(q), vec2(1e-5));
  float row = floor(q.y / size.y);
  float x = q.x + stagger * size.x * matHash(vec2(row, 3.0));
  float col = floor(x / size.x);
  vec2 f = vec2(x - col * size.x, q.y - row * size.y);
  vec2 d = min(f, size - f);
  float line = max(matBand(d.x, seam, fw.x), matBand(d.y, seam, fw.y));
  float dots = 0.0;
  #ifndef AIR_LITE
  float px = max(fw.x, fw.y), near = 1.0 - smoothstep(0.0022, 0.0065, px);
  if (pitch > 0.0 && near > 0.0) {
    vec2 a = vec2(d.x - 0.013, (fract(f.y / pitch) - 0.5) * pitch), b = vec2((fract(f.x / pitch) - 0.5) * pitch, d.y - 0.013);
    float r = min(length(a), length(b));
    dots = near * (1.0 - smoothstep(head - px, head + px, r));
  }
  #endif
  return vec3(line, dots, matHash(vec2(col, row) + 7.0));
}
// The gyro horizon's face, p in -1..1.
vec3 airHorizon(vec2 p) {
  float c = cos(uAtt.y), s = sin(uAtt.y);
  vec2 q = vec2(c * p.x - s * p.y, s * p.x + c * p.y);
  float y = q.y + clamp(uAtt.x, -0.7, 0.7) * 1.7, fw = max(fwidth(p.y), 1e-4);
  vec3 face = mix(vec3(0.16, 0.075, 0.028), vec3(0.045, 0.2, 0.46), smoothstep(-fw, fw, y));
  float k = matBand(abs(y), 0.012, fw), step10 = 0.297;
  float n = floor(abs(y) / (step10 * 0.5) + 0.5);
  float rung = n > 0.5 && n < 6.5 ? matBand(abs(abs(y) - n * step10 * 0.5), 0.008, fw) * step(abs(q.x), mod(n, 2.0) < 0.5 ? 0.3 : 0.14) : 0.0;
  float r = length(p), turn = atan(q.x, q.y) * 57.29578;
  float tick = r > 0.86 ? matBand(abs(abs(turn) - 30.0), 1.1, fw * 60.0) + matBand(abs(abs(turn) - 60.0), 1.1, fw * 60.0) + matBand(abs(turn), 1.4, fw * 60.0) : 0.0;
  face = mix(face, vec3(0.75), clamp(k + rung + tick, 0.0, 1.0));
  // the little fixed aeroplane
  float bar = matBand(abs(p.y), 0.022, fw) * step(0.18, abs(p.x)) * step(abs(p.x), 0.56) + (1.0 - smoothstep(0.035 - fw, 0.035 + fw, r));
  return mix(face, vec3(0.85, 0.36, 0.03), clamp(bar, 0.0, 1.0));
}
`;

const SKIN_SURFACE = /* glsl */ `
  float airKind = vAirKind.x, airStyle = vAirKind.y;
  vec3 airTone = vAirPaint * vAirPaint;
  float airRough = 0.11, airMetal = 0.0, airF0 = 0.045, airHeight = 0.0, airAo = vAirWear.y;
  vec3 airGlow = vec3(0.0);
  #ifndef AIR_LITE
  float airWave = airNoise(vAirUv * vec2(1.7, 3.1)) + 0.5 * airNoise(vAirUv * 7.3);
  #else
  float airWave = 0.0;
  #endif
  {
    vec3 seams = vec3(0.0, 0.0, 0.5);
    if (airStyle > 0.5 && airStyle < 6.5) {
      vec2 size = airStyle < 1.5 ? vec2(0.62, 0.34) : airStyle < 2.5 ? vec2(2.35, 0.86) : airStyle < 3.5 ? vec2(1.15, 0.52) : airStyle < 4.5 ? vec2(3.1, 1.7) : airStyle < 5.5 ? vec2(0.94, 1.31) : vec2(0.7, 0.9);
      float pitch = airStyle < 1.5 ? 0.036 : airStyle < 2.5 ? 0.052 : airStyle < 3.5 ? 0.045 : airStyle < 4.5 ? 0.0 : airStyle < 5.5 ? 0.105 : 0.06;
      seams = airPanels(vAirUv, size, airStyle < 1.5 || airStyle > 4.5 ? 0.0 : 0.6, airStyle > 3.5 && airStyle < 4.5 ? 0.006 : 0.0016, pitch, airStyle > 4.5 && airStyle < 5.5 ? 0.0062 : 0.0036);
      float show = airStyle < 1.5 ? 0.30 : airStyle < 2.5 ? 0.38 : airStyle < 3.5 ? 0.62 : airStyle < 4.5 ? 0.32 : 0.5;
      airTone *= 1.0 - show * seams.x;
      airTone *= 1.0 - (airStyle < 1.5 ? 0.05 : 0.16) * seams.y;
      // no two skins age quite the same
      airTone *= 1.0 + (airStyle > 2.5 && airStyle < 3.5 ? 0.085 : airStyle > 3.5 && airStyle < 4.5 ? 0.12 : 0.022) * (seams.z - 0.5);
      airHeight = seams.y * (airStyle < 1.5 ? 0.0010 : 0.0003) - seams.x * 0.0007;
    } else if (airStyle > 6.5) {
      // tyre: four grooves round the tread, a matt shoulder
      float fw = max(fwidth(vAirUv.x), 1e-5), g = abs(abs(vAirUv.x) - 0.028);
      airHeight = -0.002 * max(matBand(abs(vAirUv.x), 0.003, fw), matBand(g, 0.003, fw));
      airTone *= 1.0 + airHeight * 220.0;
    }
    if (airKind < 0.5 || (airKind > 4.5 && airKind < 6.5)) {
      if (airKind > 4.5 && airKind < 5.5) {
        // cabin windows: a rounded pane behind a thin frame, the shade half down in some
        for (int i = 0; i < 2; i++) {
          vec4 w = uPorts[i];
          float n = floor(vAirAt.z / w.x + 0.5);
          vec2 p = vec2(vAirAt.z - n * w.x, vAirAt.y - w.y), b = abs(w.zw);
          if (w.z < 0.0) { airRough = 0.58; airF0 = 0.04; } // windows in a matt fuselage
          float round_ = b.x * 0.72, fw = max(fwidth(p.x) + fwidth(p.y), 1e-4) * 0.6;
          vec2 e = abs(p) - b + round_;
          float d = length(max(e, 0.0)) + min(max(e.x, e.y), 0.0) - round_;
          float pane = 1.0 - smoothstep(-fw, fw, d), rim = (1.0 - smoothstep(-fw, fw, d - 0.022)) - pane;
          if (pane + rim <= 0.0) continue;
          float shade = matHash(vec2(n, 5.0 + float(i) + step(0.0, vAirAt.x) * 9.0));
          float blind = w.z < 0.0 ? 0.0 : smoothstep(-fw, fw, p.y - b.y * (shade < 0.45 ? 9.0 : 2.4 * shade - 2.0));
          vec3 cabin = mix(vec3(0.018, 0.02, 0.022), vec3(0.42, 0.41, 0.38), blind);
          airTone = mix(airTone, airTone * 0.62, clamp(rim, 0.0, 1.0));
          airTone = mix(airTone, cabin, pane);
          airGlow += pane * mix(vec3(1.0, 0.78, 0.5), vec3(0.32, 0.24, 0.15), blind) * uAir.z * (0.7 + 0.5 * shade);
          airRough = mix(airRough, 0.03, pane);
          airHeight -= 0.004 * clamp(rim, 0.0, 1.0);
        }
      }
      airHeight += airWave * (airStyle < 1.5 ? 0.0011 : 0.0007);
    } else if (airKind < 1.5) {
      // bare metal: the darker and rougher the more it has worn
      airMetal = 1.0;
      airRough = 0.16 + 0.34 * vAirWear.x;
      airHeight += airWave * 0.0006;
      if (airStyle > 5.5 && airStyle < 6.5) {
        // browned and dulled by heat along the nozzle
        float heat = airNoise(vAirUv * vec2(3.0, 9.0)) * 0.35 + vAirWear.x;
        airTone = mix(airTone, airTone * mix(vec3(0.55, 0.45, 0.36), vec3(0.33, 0.32, 0.34), smoothstep(0.45, 0.95, heat)), smoothstep(0.2, 0.7, heat));
        airRough = max(airRough, 0.46);
      }
    } else if (airKind < 2.5) { airRough = 0.62; airF0 = 0.035; }
    else if (airKind < 3.5) { airRough = 0.7; airF0 = 0.03; }
    else if (airKind < 4.5) { airRough = 0.58; airF0 = 0.04; airHeight += airWave * 0.0009; }
    else if (airKind < 7.5) { airRough = 0.02; airF0 = 0.05; }
    else if (airKind < 8.5) { airTone = texture2D(uArt, vAirUv).rgb; airRough = 0.5; airF0 = 0.03; airGlow += airTone * airTone * uAir.z * 1.6; }
    else if (airKind < 9.5) { vec3 lit = texture2D(uArt, vAirUv).rgb; airTone = vec3(0.006); airRough = 0.12; airGlow += lit * uAtt.w; }
    else if (airKind < 10.5) { airTone = airHorizon(vAirUv); airRough = 0.35; airF0 = 0.03; airGlow += airTone * uAir.z * 0.9; }
    else {
      // fan: twisted blades seen from in front, a smooth sheen once they turn too fast to see
      float r = vAirUv.x, n = 24.0, a = vAirUv.y * n + r * 1.7 - uSpin.x * n / 6.2831853 * step(uSpin.w, 0.5);
      float blade = fract(a), fw = max(fwidth(vAirUv.y * n + r * 1.7), 1e-3);
      float still = (1.0 - uSpin.w) * (1.0 - smoothstep(0.25, 0.8, min(fw, fract(fw) + 1.0)));
      float gap = smoothstep(0.62, 0.72, blade) * (1.0 - smoothstep(0.94, 1.0, blade));
      airTone *= mix(0.72, (1.0 - 0.85 * gap) * (0.55 + 0.75 * blade), still) * mix(0.5, 1.0, smoothstep(0.25, 0.8, r));
      airMetal = 0.7; airRough = 0.34;
    }
    // Soot, oil and road film: long streaks in the airflow, laid on where the design says so.
    if (airKind < 1.5 || (airKind > 3.5 && airKind < 6.5)) {
      float film = airKind > 0.5 && airKind < 1.5 ? 0.0 : vAirWear.x;
      if (film > 0.004) {
        float streak = 0.55 * airNoise(vAirUv * vec2(1.3, 21.0)) + 0.45 * airNoise(vAirUv * vec2(4.1, 9.0) + 3.0);
        float dirt = clamp(film * (0.35 + 1.1 * streak), 0.0, 0.9);
        airTone = mix(airTone, vec3(0.045, 0.038, 0.03), dirt);
        airRough = mix(airRough, 0.55, dirt);
      }
    }
    if (uSnow * uAir.w > 0.01) {
      float lie = uSnow * uAir.w * smoothstep(0.55, 0.85, normalize(vNormal * mat3(viewMatrix)).y) * step(airKind, 8.0);
      airTone = mix(airTone, vec3(0.8, 0.83, 0.87), lie * 0.9);
      airRough = mix(airRough, 0.75, lie); airMetal *= 1.0 - lie;
    }
  }
  diffuseColor.rgb = airTone * (1.0 - airMetal) * airAo;
`;

const SKIN_REFLECT = /* glsl */ `
  {
    vec3 eye = normalize(vViewPosition);
    vec3 ray = inverseTransformDirection(reflect(-eye, normal), viewMatrix);
    float wet = uWetness * uAir.w, rough = mix(airRough, min(airRough, 0.12), 0.7 * wet);
    float grazing = pow(1.0 - clamp(dot(normal, eye), 0.0, 1.0), 5.0);
    vec3 env = matSky(ray, rough);
    // the tree line and hangars round the field, on aircraft that stand on it
    env = mix(env, uHorizon * vec3(0.16, 0.17, 0.13), uAir.w * 0.75 * smoothstep(-0.05, 0.0, ray.y) * (1.0 - smoothstep(0.035 + rough * 0.3, 0.075 + rough * 0.5, ray.y)) * (1.0 - rough));
    env = matEnvironment(ray, rough, env);
    // a dull surface gathers cloud, haze and ground along with the blue overhead
    env = mix(env, dot(env, vec3(0.2126, 0.7152, 0.0722)) * vec3(0.95, 0.99, 1.07), min(1.0, 0.25 + rough * 1.2));
    vec3 f0 = mix(vec3(airF0), airTone, airMetal);
    // weathered paint scatters part of what a perfect gloss would mirror at a glancing angle
    vec3 f = f0 + (max(vec3(1.0 - rough), f0) - f0) * grazing * mix(0.5, 1.0, airMetal);
    // indoors the bay's lamps are all there is to mirror
    env = mix(env, vec3(0.30, 0.29, 0.27) * (0.4 + 0.6 * smoothstep(-0.2, 0.8, ray.y)), smoothstep(0.0, 0.05, uAir.x));
    outgoingLight = outgoingLight * (1.0 - f * 0.9) + env * f * mix(1.0, airAo, 0.8);
    outgoingLight += airGlow + diffuseColor.rgb * uAir.x;
  }
`;

let lite = null;
const isLite = () => (lite ??= matTier() === 'low');

/** The opaque skin for one airframe; every one compiles to the same program. */
export function skinMaterial(state) {
  const material = new THREE.MeshPhongMaterial({ shininess: 180, specular: 0x0b0b0b });
  material.name = 'aircraft skin';
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, sky, state);
    const define = isLite() ? '#define AIR_LITE\n' : '';
    shader.vertexShader = define + VERTEX_HEAD + shader.vertexShader
      .replace('#include <beginnormal_vertex>', /* glsl */ `
        vec3 objectNormal = airPart(vec4(normal.xyz, 0.0), aSkin.y);
        vAirPaint = aPaint.rgb / 255.0; vAirKind = vec2(aSkin.x, aPaint.w); vAirWear = aSkin.zw / 255.0; vAirUv = uv; vAirAt = position;`)
      .replace('#include <begin_vertex>', 'vec3 transformed = airPart(vec4(position, 1.0), aSkin.y);');
    shader.fragmentShader = define + shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${SKIN_HEAD_DECLARED()}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${SKIN_SURFACE}`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n#ifndef AIR_LITE\nnormal = matBump(normal, -vViewPosition, airHeight);\n#endif')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= 0.25 + diffuseColor.rgb;')
      .replace('#include <lights_phong_fragment>', `#include <lights_phong_fragment>
        material.specularColor = mix(vec3(airF0), airTone, airMetal);
        material.specularShininess = clamp(2.0 / max(pow(airRough, 4.0), 1e-4) - 2.0, 4.0, 700.0);
        material.specularStrength = airAo;`)
      .replace('#include <envmap_fragment>', `#include <envmap_fragment>\n${SKIN_REFLECT}`)
      .replace('#include <fog_fragment>', FOG_KEEP);
  };
  material.customProgramCacheKey = () => (isLite() ? 'aircraft-skin-lite' : 'aircraft-skin');
  return material;
}
// matSky and matEnvironment read the sky uniforms, so those are declared ahead of the shared helpers.
const SKIN_HEAD_DECLARED = () => SKIN_HEAD.replace('float airNoise(', `${MAT_PBR_GLSL}\n${environment()}\nfloat airNoise(`);

const FOG_KEEP = /* glsl */ `
  #ifdef USE_FOG
    float airFog = uAir.y * (1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth));
    gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, airFog);
  #endif`;

const CLEAR_VERTEX = /* glsl */ `
${VERTEX_HEAD}
uniform float uLamps[8];
uniform float uPixel;
varying vec3 vAirNormal, vAirView;
varying float vLampOn;
#include <fog_pars_vertex>
void main() {
  vAirPaint = aPaint.rgb / 255.0; vAirKind = vec2(aSkin.x, aPaint.w); vAirWear = aSkin.zw / 255.0; vAirUv = uv; vAirAt = position;
  vec3 at = airPart(vec4(position, 1.0), aSkin.y);
  vAirNormal = vec3(0.0); vLampOn = 0.0;
  vec4 mvPosition;
  if (aSkin.x > 1.5 && aSkin.x < 2.5) {
    // A lamp: a small bright card facing the eye. uv holds the way it looks (yaw) and the cosine of its half angle.
    mvPosition = modelViewMatrix * vec4(at, 1.0);
    float range = length(mvPosition.xyz), big = length(modelViewMatrix[0].xyz);
    vec3 to = normalize((inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz - at);
    float seen = uv.y < -0.99 ? 1.0 : smoothstep(uv.y - 0.12, uv.y + 0.06, dot(to, vec3(sin(uv.x), 0.0, -cos(uv.x))));
    float on = uLamps[int(aSkin.z + 0.5)] * seen;
    float size = max(aSkin.w / 255.0 * 4.0 * big * (0.35 + 0.65 * on), range * uPixel * 1.6 * step(0.02, on));
    mvPosition.xyz *= 1.0 - min(0.4 * big, range * 0.3) / max(range, 0.01);
    mvPosition.xy += normal.xy * size * step(0.004, on);
    vAirUv = normal.xy; vLampOn = on;
  } else {
    mvPosition = modelViewMatrix * vec4(at, 1.0);
    vAirNormal = normalMatrix * airPart(vec4(normal.xyz, 0.0), aSkin.y);
  }
  vAirView = -mvPosition.xyz;
  if (aSkin.x > 2.5 && aSkin.x < 3.5) vAirAt = (modelMatrix * vec4(at, 1.0)).xyz;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;

const CLEAR_FRAGMENT = () => /* glsl */ `
varying vec3 vAirPaint, vAirAt, vAirNormal, vAirView;
varying vec2 vAirUv, vAirWear;
varying float vLampOn;
flat varying vec2 vAirKind;
uniform vec3 uZenith, uHorizon;
uniform float uCloud, uRain, uWetness, uSnow, uNight, uCascadeReach, uFlame;
uniform vec3 uShade; // strength, and the sun's slant: metres east and south per metre of height
uniform vec4 uAir, uSpin, uAtt;
uniform sampler2D uArt;
uniform vec4 uShapes[${SHAPES * 3}];
#include <common>
#include <fog_pars_fragment>
${MAT_PBR_GLSL}
${environment()}
float airEdge(vec2 p, vec2 a, vec2 b, inout float s) {
  vec2 e = b - a, w = p - a, q = w - e * clamp(dot(w, e) / max(dot(e, e), 1e-6), 0.0, 1.0);
  bvec3 c = bvec3(p.y >= a.y, p.y < b.y, e.x * w.y > e.y * w.x);
  if (all(c) || all(not(c))) s = -s;
  return dot(q, q);
}
float airQuad(vec2 p, vec4 ab, vec4 cd) {
  float s = 1.0, d = dot(p - ab.xy, p - ab.xy);
  d = min(d, airEdge(p, ab.xy, ab.zw, s)); d = min(d, airEdge(p, ab.zw, cd.xy, s));
  d = min(d, airEdge(p, cd.xy, cd.zw, s)); d = min(d, airEdge(p, cd.zw, ab.xy, s));
  return s * sqrt(d);
}
vec3 airOut(vec3 c) { return linearToOutputTexel(vec4(c, 1.0)).rgb; }
void main() {
  float kind = vAirKind.x, a = 0.0;
  vec3 c = vec3(0.0); // already weighted: what this surface adds, over (1 - a) of what is behind it
  vec3 tone = vAirPaint * vAirPaint;
  if (kind < 0.5) {
    // Glass: what it mirrors, over what is behind it.
    vec3 eye = normalize(vAirView), n = normalize(vAirNormal);
    if (dot(n, eye) < 0.0) n = -n;
    float nv = clamp(dot(n, eye), 0.0, 1.0), f = 0.05 + 0.95 * pow(1.0 - nv, 5.0);
    vec3 ray = inverseTransformDirection(reflect(-eye, n), viewMatrix);
    vec3 env = matEnvironment(ray, 0.03, matSky(ray, 0.03));
    env = mix(env, vec3(0.30, 0.29, 0.27), smoothstep(0.0, 0.05, uAir.x));
    bool inner = vAirKind.y > 0.5 || uShade.x > 0.5; // seen from the seat: a faint image of the panel top, lighter toward the roof
    if (inner) { env = mix(uHorizon * 0.12, env, smoothstep(-0.1, 0.5, ray.y)); f *= 0.75; }
    float glint = pow(max(dot(ray, uGfxSun), 0.0), 900.0) * (1.0 - uGfxCloud) * (inner ? 0.25 : 1.0);
    float body = vAirWear.x * (1.0 - f) * (uShade.x > 0.5 ? 0.25 : 1.0); // the eye takes a tint for granted once it sits behind it
    a = body + f;
    c = airOut(tone * (0.2 + 0.8 * dot(uHorizon, vec3(0.33)))) * body + airOut(env) * f + airOut(uGfxSunLight * glint * 2.0);
    float wet = vAirKind.y > 1.5 ? 0.0 : uRain * max(uAir.w, inner ? 0.6 : 0.0); // 2: glass inside the cockpit
    if (wet > 0.02) {
      // drops: small lenses that turn the view upside down, ground above and sky below
      vec3 lie = abs(cross(dFdx(vAirAt), dFdy(vAirAt))); // laid out in metres on the side the pane faces
      vec2 q = (lie.x > max(lie.y, lie.z) ? vAirAt.zy : lie.y > lie.z ? vAirAt.xz : vAirAt.xy) * 46.0, id = floor(q), o = fract(q) - 0.5 - 0.2 * (matHash2(id) - 0.5);
      float big = 0.14 + 0.24 * matHash(id + 31.0), drop = step(1.0 - 0.34 * wet, matHash(id)) * (1.0 - smoothstep(big * 0.72, big, length(o))) * 0.62;
      c = mix(c, airOut(mix(uHorizon * 1.05, uHorizon * 0.16, smoothstep(-0.7, 0.7, o.y / big))), drop);
      a = mix(a, 1.0, drop);
    }
    if (inner) { float room = smoothstep(0.32, 0.62, length(vAirView)); c *= room; a *= room; } // the pane at the pilot's shoulder
  } else if (kind < 1.5) {
    // A turning propeller: uv is the fraction of the radius and the angle in turns.
    float r = vAirUv.x, blades = uSpin.z, phase = fract((vAirUv.y - uSpin.x / 6.2831853) * blades);
    float solid = 0.085 * mix(1.35, 0.75, smoothstep(0.2, 1.0, r)) * blades * 0.5;
    float sweep = 0.55 + 0.9 * exp(-phase * 3.2) + 0.45 * exp(-(1.0 - phase) * 9.0);
    a = clamp(uSpin.y * smoothstep(0.1, 0.17, r) * (1.0 - smoothstep(0.985, 1.0, r)) * solid * sweep, 0.0, 0.8);
    float tip = smoothstep(0.90, 0.915, r);
    vec3 blade = mix(tone, vAirWear.x > 0.5 ? vec3(0.72, 0.5, 0.05) : vec3(0.02), tip * 0.9);
    float nv = abs(dot(normalize(vAirNormal), normalize(vAirView)));
    c = airOut(blade * dot(mix(uHorizon, uZenith, 0.4), vec3(0.42)) + uHorizon * 0.2 * (1.0 - nv) * min(tone.g * 8.0, 1.0)) * a; // pale blades glint, black ones only darken
  } else if (kind < 2.5) {
    float r2 = dot(vAirUv, vAirUv);
    if (r2 >= 1.0 || vLampOn <= 0.003) discard;
    float core = exp(-r2 * 26.0), halo = (1.0 - r2) * (1.0 - r2) * exp(-r2 * 5.0);
    c = airOut((tone * (halo * mix(0.14, 0.42, uNight) + core * 1.6) + vec3(core * 0.9)) * vLampOn);
  } else if (kind < 3.5) {
    // The shadow on the ground: each wing, body and pod as a rounded quad, softer the higher it stands. Close to the
    // camera the city's own sun shadows take over when they are drawn.
    float sun = 0.0, under = 0.0;
    vec2 p = vAirAt.xz;
    for (int i = 0; i < ${SHAPES}; i++) {
      vec4 ab = uShapes[i * 3], cd = uShapes[i * 3 + 1], m = uShapes[i * 3 + 2];
      if (m.w < 0.5) break;
      float h = m.y, soft = 0.03 + h * 0.022;
      sun = max(sun, 1.0 - smoothstep(-soft, soft, airQuad(p, ab, cd) - m.x));
      float wide = 0.12 + h * 0.62, d = airQuad(p + uShade.yz * h, ab, cd) - m.x;
      under = max(under, (1.0 - smoothstep(-wide * 0.6, wide, d)) / (1.0 + 0.28 * h));
    }
    float far = length(vAirView), stand = uCascadeReach > 0.0 ? smoothstep(uCascadeReach * 0.82, uCascadeReach, far) : 1.0;
    float direct = (1.0 - 0.85 * uCloud) * (1.0 - 0.8 * uNight) * stand;
    a = uShade.x * (1.0 - (1.0 - 0.72 * sun * direct) * (1.0 - 0.45 * under));
    c = airOut(vec3(0.012, 0.015, 0.022)) * a;
  } else if (kind > 4.5) {
    // Head-up display: figures from the display sheet, and a pitch ladder that stays on the real horizon.
    vec2 p = (vAirUv - 0.5) * vec2(14.0, 14.0); // degrees seen from the seat
    float s = sin(uAtt.y), co = cos(uAtt.y), up = degrees(uAtt.x);
    vec2 q = vec2(co * p.x - s * p.y, s * p.x + co * p.y) + vec2(0.0, up);
    float fw = max(fwidth(p.y), 0.01), n = floor(q.y / 5.0 + 0.5), off = abs(q.y - n * 5.0), x = abs(q.x);
    float bar = step(abs(n), 0.5) > 0.5 ? step(1.3, x) * step(x, 5.4) : step(1.3, x) * step(x, 3.0) * (n < 0.0 ? step(0.5, fract(x * 2.2)) : 1.0);
    float ladder = bar * (1.0 - smoothstep(0.045, 0.045 + fw, off)) * step(abs(p.x), 4.1) * step(abs(p.y), 5.2);
    vec4 sheet = texture2D(uArt, vec2((3.0 + vAirUv.x) / 4.0, vAirUv.y));
    c = airOut(tone * clamp(sheet.r + ladder, 0.0, 1.0) * mix(1.15, 0.4, uNight)) ;
  } else {
    // Jet flame: hot core, shock diamonds, a skirt that thins out. uv.y runs from the tip (0) to the nozzle (1).
    float t = 1.0 - vAirUv.y, nv = abs(dot(normalize(vAirNormal), normalize(vAirView)));
    float ring = 0.55 + 0.45 * cos(t * 40.0) * (1.0 - t);
    c = airOut(tone * pow(1.0 - t, 1.6) * smoothstep(0.0, 0.65, nv) * (0.5 + 0.9 * ring) * uFlame);
  }
  #ifdef USE_FOG
    float fog = uAir.y * (1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth));
    c = mix(c, airOut(fogColor) * a, fog);
  #endif
  gl_FragColor = vec4(c, a);
}`;

/** The see-through surfaces of one airframe (glass, propeller discs, lamps, flames) or a ground shadow; one program for all. */
export function clearMaterial(state, { shade = false } = {}) {
  const uniforms = {
    ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...sky, ...state,
    uCascadeReach: CASCADE_REACH, uShade: { value: new THREE.Vector3(shade ? 1 : 0, 0, 0) }, uPixel: PIXEL, uFlame: { value: 0 },
    uShapes: { value: new Float32Array(SHAPES * 12) },
  };
  const material = new THREE.ShaderMaterial({
    name: 'aircraft glass', uniforms, vertexShader: CLEAR_VERTEX,
    fragmentShader: CLEAR_FRAGMENT(),
    fog: true, transparent: true, premultipliedAlpha: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
  });
  return material;
}
/** The size of one pixel at one metre, for lamps seen from miles away. */
export const PIXEL = { value: 0.0012 };
