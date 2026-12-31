import * as THREE from 'three';
import { sunDirection } from './terrain.js';
import { uploadPrefix } from './upload-prefix.js';
import { directSun, lowSunDirection } from './weather-light.js';
import { hourLight } from './hour-light.js';
import { weatherFraction } from './gfx-atmosphere.js';
import { CASCADE_REACH } from './canopy-shadows.js';
import { movers } from './gfx-movers.js';

const SUN = sunDirection();
// A soft print cannot follow kerbs and walls: it stops this many body heights from the body.
const LONGEST = 3.2;
// Added to a weight: a closed body on wheels, dark right up to its sills (see the shader).
const BODY = 2;
// The print of a vehicle reaches this much beyond its body.
const WIDER = 1.34, LONGER = 1.12;
const { clamp } = THREE.MathUtils;

// Ground-contact shading for nearby people and vehicles. A single batch serves the whole street.
export class GroundContacts {
  /** `light` is the shared weather uniforms (weather-light.js): with it the prints turn with the sun. */
  constructor(world, capacity = 176, cloud = null, night = null, light = null) {
    this.world = world;
    this.light = light;
    this.low = new THREE.Vector3();
    this.sun = SUN.clone();
    const geometry = new THREE.PlaneGeometry(1, 1);
    geometry.rotateX(-Math.PI / 2);
    const cast = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 3), 3);
    cast.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('aCast', cast);
    const material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uCloud: cloud ?? light?.uCloud ?? { value: 0 },
        uNight: night ?? light?.uNight ?? { value: 0 },
        uPrintStrength: { value: 1 }, uCascadeReach: CASCADE_REACH,
      },
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -2,
      vertexShader: `
        attribute vec3 aCast;
        varying vec2 vUv;
        varying vec3 vCast;
        varying float vPrint;
        uniform float uCascadeReach;
        void main() {
          vUv=vec2(uv.x,1.0-uv.y);
          vCast=aCast;
          vec4 seen=modelViewMatrix*instanceMatrix*vec4(position,1.0);
          // Where the WebGPU cascades cast the body's real shadow, a second soft one is wrong.
          vPrint=uCascadeReach>0. ? smoothstep(.8*uCascadeReach,uCascadeReach,length(seen.xyz)) : 1.;
          gl_Position=projectionMatrix*seen;
        }`,
      fragmentShader: `
        varying vec2 vUv;
        varying vec3 vCast;
        varying float vPrint;
        uniform float uPrintStrength;
        float roundedEdge(vec2 p) {
          return length(max(abs(p)-vec2(.18,.29),0.0)/vec2(.82,.71));
        }
        void main() {
          vec2 extent=1.0-abs(vCast.xy);
          vec2 base=(vUv*2.0-1.0+vCast.xy)/extent;
          vec2 shift=2.0*vCast.xy/extent;
          float centre=roundedEdge(base);
          float along=clamp(dot(base,shift)/max(dot(shift,shift),.0001),0.0,1.0);
          float edge=roundedEdge(base-shift*along);
          float body=step(1.5,vCast.z);
          float weight=vCast.z-body*${BODY.toFixed(1)};
          float contact=((1.0-smoothstep(.18,1.0,centre))*.28+(1.0-smoothstep(.1,.63,centre))*.17)*weight;
          // Hardly any sky reaches the road under a car: dark to the sills, gone a hand's width outside.
          // The body ends at ${(1 / WIDER).toFixed(2)} of the print's half width and ${(1 / LONGER).toFixed(2)} of its half length.
          float sill=length(max((abs(base)-vec2(.62,.84))/vec2(.38,.16),0.0));
          contact=mix(contact,(1.0-smoothstep(0.0,1.0,sill))*.70*weight,body);
          float daylight=(1.0-smoothstep(.44,.99,edge))*mix(.28,.20,along)*uPrintStrength*vPrint;
          // A negative weight is a tight ambient print underneath a planted
          // shoe. It travels with the foot and never projects another sun shadow.
          float occlusion=vCast.z<0. ? -contact : max(contact,daylight);
          // Shade takes a share of the light that is there. A colour of its own would light up the road at night.
          gl_FragColor=vec4(0.0,0.0,0.0,.81*occlusion);
        }`,
    });
    this.mesh = new THREE.InstancedMesh(geometry, material, capacity);
    this.mesh.name = 'Ground contact shadows';
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.mesh.renderOrder = 1;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.cast = cast;
    this.matrix = new THREE.Matrix4();
  }
  begin(x, z) {
    this.x = x;
    this.z = z;
    this.mesh.count = 0;
    movers.begin();
    const u = this.mesh.material.uniforms;
    const night = u.uNight.value, twilight = this.light?.uTwilight?.value ?? 0;
    const low = this.light?.uLowSun?.value ?? lowSunDirection(this.low, night);
    directSun(this.sun, SUN, low, twilight, night);
    // Keep the print's existing cloud response. Only the projected component
    // follows solar shade, so tyres and shoes stay grounded through blue hour.
    u.uPrintStrength.value = hourLight(night, twilight).shade * (1 - .83 * weatherFraction(u.uCloud.value));
  }
  person(p) {
    movers.note(p.id, p, 1.2, 1.2, 2.1);
    if (p.anim === 'swim' || p.anim === 'sit' || p.anim === 'passenger' || p.swing?.saddle) return;
    if (p.anim === 'down') this.place(p, 1.35, 2.1, 0.18, 39);
    else this.place(p, 0.86, 0.73, 1.34, 39);
  }
  sole(ankle, scale, lift) {
    if (this.mesh.count >= this.mesh.instanceMatrix.count) return;
    const m = ankle.elements;
    const x = m[12] - .06 * m[8], z = m[14] - .06 * m[10];
    const ground = this.world.heightAt(x, z, m[13]);
    const gap = m[13] - .077 * scale - lift - ground;
    if (gap > .19 || gap < -.08) return;
    const [nx, ny, nz] = this.world.normalAt(x, z, .24, m[13]);
    if (!(ny > .6)) return;
    const ax = .225*m[0], az = .225*m[2], bx = .455*m[8], bz = .455*m[10];
    this.matrix.set(
      ax, 0, bx, x,
      -(nx*ax + nz*az)/ny, 1, -(nx*bx + nz*bz)/ny, ground + Math.max(lift+.012,.099),
      az, 0, bz, z,
      0, 0, 0, 1
    );
    const i = this.mesh.count++;
    this.mesh.setMatrixAt(i, this.matrix);
    this.cast.setXYZ(i, 0, 0, -.88 * clamp(1 - gap / .19, 0, 1));
  }
  vehicle(v, spec) {
    // A hand's width more than the body: mirrors, bumpers and the edge pixels.
    movers.note(v.id, v, spec.width + .4, spec.length + .3, spec.height + .2);
    if (v.kind === 'heli') return;
    this.place(v, spec.width * WIDER, spec.length * LONGER, spec.height * 0.74, 105, BODY);
  }
  place(p, width, length, height, range, kind = 0) {
    if (
      Math.abs(p.x - this.x) > range ||
      Math.abs(p.z - this.z) > range ||
      this.mesh.count >= this.mesh.instanceMatrix.count
    )
      return;
    const ground = this.world.heightAt(p.x, p.z, p.y);
    const elevation = p.y - ground;
    if (Math.abs(elevation) > 1.6) return;
    const [nx, ny, nz] = this.world.normalAt(p.x, p.z, Math.max(0.45, width * 0.48), p.y);
    const co = Math.cos(p.heading || 0),
      si = Math.sin(p.heading || 0);
    const dx = -(nx * co + nz * si) / ny,
      dz = -(-nx * si + nz * co) / ny;
    // Project the body toward the ground along the light direction. Limit the
    // projection at sharp curbs where one tangent plane cannot follow the surface.
    const sun = this.sun;
    const sunHeight = Math.max(sun.y * 0.7, sun.y + (nx * sun.x + nz * sun.z) / ny);
    const projection = this.mesh.material.uniforms.uPrintStrength.value > 0
      ? Math.min((height + Math.max(0, elevation)) / sunHeight, LONGEST * height) : 0;
    const shiftX = -sun.x * projection, shiftZ = -sun.z * projection;
    const side = shiftX * co + shiftZ * si, rear = -shiftX * si + shiftZ * co;
    width += Math.abs(side);
    length += Math.abs(rear);
    this.matrix.set(
      co * width,
      0,
      -si * length,
      p.x + shiftX * 0.5,
      dx * width,
      1,
      dz * length,
      ground + 0.108 + (dx * side + dz * rear) * 0.5,
      si * width,
      0,
      co * length,
      p.z + shiftZ * 0.5,
      0,
      0,
      0,
      1
    );
    const i = this.mesh.count++;
    this.mesh.setMatrixAt(i, this.matrix);
    this.cast.setXYZ(i, side / width, rear / length, clamp(1.12 - elevation * 1.15, 0, 1) + kind);
  }
  end() {
    this.mesh.visible = this.mesh.count > 0;
    if (!this.mesh.visible) return;
    uploadPrefix(this.mesh.instanceMatrix, this.mesh.count);
    uploadPrefix(this.cast, this.mesh.count);
  }
}
