// The town's street lamps seen from far off: down a long street, or from the air at dusk, when lamps are what makes a
// town look like a town. street-lights.js draws the halos of the nearest lamps and fades them out with distance; this
// draws every other lamp as a small point where that halo fades. One draw call, filled once, nothing by day.
import * as THREE from 'three';
import { ATMOSPHERE_GLSL } from './terrain.js';

// Radius as a share of the distance: about 1.5 pixels on a phone, 3 on a large screen. Smaller ones would flicker.
const ANGLE = 0.0046;

export class FarLamps {
  /** `lights` is the StreetLights whose lamps these are; `weather` the shared weather uniforms. */
  constructor(lights, weather) {
    this.lights = lights;
    this.heads = [...lights.index.values()].flat();
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.setIndex([0, 1, 2, 0, 2, 3]);
    geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    this.lamps = new THREE.InstancedBufferAttribute(new Float32Array(4 * this.heads.length), 4);
    geometry.setAttribute('aLamp', this.lamps);
    this.mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
      uniforms: {
        uStreetNight: lights.uniforms.uStreetNight, uFogDensity: weather.uFogDensity,
        uNear: { value: lights.range },
      },
      vertexShader: /* glsl */ `
        attribute vec4 aLamp;
        uniform float uNear, uFogDensity;
        varying vec2 vLocal;
        varying vec4 vLight;
        ${ATMOSPHERE_GLSL}
        void main() {
          vec4 view = viewMatrix * vec4(aLamp.xyz, 1.0);
          float d = length(view.xyz);
          // The near halo fades over this same stretch.
          float strength = smoothstep(uNear * 0.48, uNear, d) * (1.0 - aerialHaze(d, cameraPosition.y, aLamp.y, uFogDensity).g);
          vLocal = position.xy;
          vLight = vec4(mix(vec3(0.76, 0.86, 1.0), vec3(1.0, 0.54, 0.24), aLamp.w), strength);
          view.xy += vLocal * d * ${ANGLE};
          gl_Position = projectionMatrix * view;
          // Nothing to add: no pixels either.
          if (strength < 0.004) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform float uStreetNight;
        varying vec2 vLocal;
        varying vec4 vLight;
        void main() {
          float r = dot(vLocal, vLocal);
          gl_FragColor = vec4(vLight.rgb, 0.85 * exp(-3.6 * r) * (1.0 - smoothstep(0.6, 1.0, r)) * vLight.a * uStreetNight);
          #include <colorspace_fragment>
        }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    }));
    this.mesh.name = 'far street lamps';
    this.mesh.frustumCulled = false;
    this.mesh.matrixAutoUpdate = false;
    this.mesh.visible = false;
    this.fill();
  }

  // Lit lamps first; a lamp whose post is down has no light.
  fill() {
    let n = 0;
    for (const head of this.heads) if (!head.off) this.lamps.setXYZW(n++, head.x, head.y, head.z, head.warm ? 1 : 0);
    this.lamps.needsUpdate = true;
    this.mesh.geometry.instanceCount = n;
    this.field = this.lights.uniforms.tStreetLights.value.version;
  }

  /** After StreetLights.update: that sets the night, and redraws its light field when a post falls or stands again. */
  update() {
    this.mesh.visible = this.heads.length > 0 && this.lights.uniforms.uStreetNight.value > 0.001;
    if (this.field !== this.lights.uniforms.tStreetLights.value.version) this.fill();
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.mesh.removeFromParent();
  }
}
