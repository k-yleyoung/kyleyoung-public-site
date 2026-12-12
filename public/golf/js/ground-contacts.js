import * as THREE from 'three';
import { sunDirection } from './terrain.js';

const SUN = sunDirection();
const { clamp } = THREE.MathUtils;

// Ground-contact shading for nearby people and vehicles. A single batch serves the whole street.
export class GroundContacts {
  constructor(world, capacity = 176, cloud = null, night = null) {
    this.world = world;
    const geometry = new THREE.PlaneGeometry(1, 1);
    geometry.rotateX(-Math.PI / 2);
    const cast = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 3), 3);
    cast.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('aCast', cast);
    const material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uCloud: cloud ?? { value: 0 }, uNight: night ?? { value: 0 } },
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -2,
      vertexShader: `
        attribute vec3 aCast;
        varying vec2 vUv;
        varying vec3 vCast;
        void main() {
          vUv=vec2(uv.x,1.0-uv.y);
          vCast=aCast;
          gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.0);
        }`,
      fragmentShader: `
        varying vec2 vUv;
        varying vec3 vCast;
        uniform float uCloud, uNight;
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
          float contact=((1.0-smoothstep(.18,1.0,centre))*.28+(1.0-smoothstep(.1,.63,centre))*.17)*vCast.z;
          float daylight=(1.0-smoothstep(.44,.99,edge))*mix(.28,.20,along)*(1.0-.83*uCloud)*(1.0-uNight);
          // A negative weight is a tight ambient print underneath a planted
          // shoe. It travels with the foot and never projects another sun shadow.
          float occlusion=vCast.z<0. ? -contact : max(contact,daylight);
          gl_FragColor=vec4(.046,.060,.054,occlusion);
          #include <colorspace_fragment>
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
  }
  person(p) {
    if (p.anim === 'swim' || p.anim === 'sit' || p.anim === 'passenger') return;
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
    if (v.kind === 'heli') return;
    this.place(v, spec.width * 1.34, spec.length * 1.12, spec.height * 0.74, 105);
  }
  place(p, width, length, height, range) {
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
    const sunHeight = Math.max(SUN.y * 0.7, SUN.y + (nx * SUN.x + nz * SUN.z) / ny);
    const projection = (height + Math.max(0, elevation)) / sunHeight;
    const shiftX = -SUN.x * projection, shiftZ = -SUN.z * projection;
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
    this.cast.setXYZ(i, side / width, rear / length, clamp(1.12 - elevation * 1.15, 0, 1));
  }
  end() {
    this.mesh.visible = this.mesh.count > 0;
    if (!this.mesh.visible) return;
    for (const attribute of [this.mesh.instanceMatrix, this.cast]) {
      attribute.clearUpdateRanges();
      attribute.addUpdateRange(0, this.mesh.count * attribute.itemSize);
      attribute.needsUpdate = true;
    }
  }
}
