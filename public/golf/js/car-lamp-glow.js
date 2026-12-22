// Lamp glow: camera-facing additive halos over lit head, tail, brake, reverse and indicator lamps.
// One instanced draw per batch. Each halo faces along its lamp, so it fades as the camera moves
// round to the side and vanishes from behind, and it dims in daylight (uNight) without changing size.
import * as THREE from 'three';
import { FOG_FACTOR_GLSL } from './gfx-post.js';
import { uploadPrefix } from './upload-prefix.js';

const VERT = /* glsl */ `
  uniform float uNight;
  varying vec2 vUv;
  varying vec3 vTint;
  varying float vFar;
  #include <fog_pars_vertex>
  void main() {
    vUv = position.xy * 2.0;
    #ifdef USE_INSTANCING
      mat4 world = modelMatrix * instanceMatrix;
    #else
      mat4 world = modelMatrix;
    #endif
    vec3 centre = (world * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
    vec3 axis = normalize((world * vec4(0.0, 0.0, 1.0, 0.0)).xyz);
    float size = length((world * vec4(1.0, 0.0, 0.0, 0.0)).xyz);
    vec3 toEye = cameraPosition - centre;
    float dist = max(length(toEye), 1e-3);
    toEye /= dist;
    float facing = smoothstep(-.08, .6, dot(axis, toEye));
    vTint = vec3(1.0);
    #ifdef USE_INSTANCING_COLOR
      vTint = instanceColor;
    #endif
    vTint *= facing * mix(.16, 1.0, uNight);
    // Lift the sprite off the lens towards the eye and keep a few pixels of halo at range.
    // Close to, the lens itself is seen shining and the halo is only a haze round it.
    vFar = smoothstep(2.0, 15.0, dist);
    float grow = size * (mix(.6, 1.0, vFar) + dist * .01);
    vec4 mvPosition = viewMatrix * vec4(centre + toEye * min(.32, dist * .4), 1.0);
    mvPosition.xy += position.xy * grow;
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }`;

const FRAG = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vTint;
  varying float vFar;
  #include <fog_pars_fragment>
  void main() {
    float r = length(vUv);
    if (r > 1.0) discard;
    float glow = exp(-r * r * 16.0) * mix(.12, 1.15, vFar) + exp(-r * 3.8) * mix(.2, .3, vFar);
    glow += exp(-abs(vUv.y) * 34.0) * exp(-abs(vUv.x) * 2.6) * mix(.06, .22, vFar);
    glow *= 1.0 - smoothstep(.7, 1.0, r);
    vec3 colour = vTint * glow;
    #ifdef USE_FOG
      #ifdef FOG_EXP2
        vec3 fogged = ${FOG_FACTOR_GLSL};
      #else
        vec3 fogged = vec3(smoothstep(fogNear, fogFar, vFogDepth));
      #endif
      colour *= 1.0 - fogged;
    #endif
    gl_FragColor = vec4(colour, 1.0);
  }`;

/** Lamp types: halo colour (linear, pre-intensity) and diameter in metres. */
export const LAMP_GLOW = Object.freeze({
  head: Object.freeze({ colour: [1, .93, .8], size: .95 }),
  tail: Object.freeze({ colour: [.55, .025, .012], size: .55 }),
  brake: Object.freeze({ colour: [1, .05, .02], size: .72 }),
  reverse: Object.freeze({ colour: [.75, .78, .85], size: .5 }),
  signal: Object.freeze({ colour: [1, .46, .04], size: .55 }),
});

const UP = new THREE.Vector3(0, 1, 0);
const AHEAD = new THREE.Quaternion().setFromAxisAngle(UP, Math.PI), BEHIND = new THREE.Quaternion().setFromAxisAngle(UP, 0);

export class LampGlow {
  /**
   * @param {number} cap halos per frame
   * @param {{value: number}|null} night shared night uniform (0 day .. 1 night)
   * @param {string} name mesh name
   */
  constructor(cap, night = null, name = 'vehicle-lamp-glow') {
    const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uNight: { value: 1 } }]);
    if (night) uniforms.uNight = night;
    this.material = new THREE.ShaderMaterial({
      uniforms, vertexShader: VERT, fragmentShader: FRAG, fog: true,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    });
    this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), this.material, cap);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
    this.mesh.name = name;
    this.mesh.count = 0;
    this.cap = cap;
    this.count = 0;
    this._t = new THREE.Matrix4();
    this._m = new THREE.Matrix4();
    this._p = new THREE.Vector3();
    this._s = new THREE.Vector3();
  }

  begin() { this.count = 0; }

  /**
   * One halo at model point (x, y, z) of `parent`, facing forward (-Z) or back (+Z).
   * @returns {boolean} false once the batch is full
   */
  add(parent, x, y, z, forward, type, strength = 1) {
    if (this.count >= this.cap || !(strength > 0)) return this.count < this.cap;
    const look = LAMP_GLOW[type];
    this._t.compose(this._p.set(x, y, z), forward ? AHEAD : BEHIND, this._s.setScalar(look.size));
    const i = this.count++;
    this.mesh.setMatrixAt(i, this._m.multiplyMatrices(parent, this._t));
    const rgb = look.colour, to = this.mesh.instanceColor.array;
    to[i * 3] = rgb[0] * strength; to[i * 3 + 1] = rgb[1] * strength; to[i * 3 + 2] = rgb[2] * strength;
    return true;
  }

  /** Publish this frame's halos; `visible` false draws none (the dark half of an indicator flash). */
  end(visible = true) {
    const n = visible ? this.count : 0;
    this.mesh.count = n;
    uploadPrefix(this.mesh.instanceMatrix, n);
    uploadPrefix(this.mesh.instanceColor, n);
  }
}
