import * as THREE from 'three';

// Airborne rubber travels briefly with the rear contact patches, drifts out
// and dissipates. A fixed ring of billboards shares the tire-trail clock.
export class TireHaze {
  constructor(clock, capacity) {
    this.capacity = capacity;
    this.next = 0;
    this.last = -Infinity;
    this.reduced = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
    const geo = new THREE.InstancedBufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([-1,-1,0, 1,-1,0, 1,1,0, -1,1,0],3));
    geo.setIndex([0,1,2,0,2,3]);
    geo.instanceCount = 0;
    for (const name of ['origin','drift']) {
      const attribute = new THREE.InstancedBufferAttribute(new Float32Array(capacity*4),4);
      this[name] = attribute.setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute(name, attribute);
    }
    this.mesh = new THREE.Mesh(geo,new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { clock },
      vertexShader: /* glsl */ `
        attribute vec4 origin, drift;
        uniform float clock;
        varying float density, seed, above;
        varying vec2 uvLocal;
        void main() {
          float age = max(0.,clock-origin.w);
          float t = clamp(age*.8,0.,1.);
          seed = drift.w;
          density = drift.z * (1.-t)*(1.-t) * smoothstep(0.,.084,t);
          vec3 center = origin.xyz;
          center.xz += drift.xy*(1.-exp(-3.*age));
          center.y += .075 + t*(.80+.42*seed);
          vec4 eye = modelViewMatrix*vec4(center,1.);
          float r = (.36 + t*1.24) * (.81+.46*seed);
          vec2 off = position.xy*vec2(1.27,.83)*r;
          eye.xy += off;
          // Height over the road: the puff thins out toward it, or the road would slice the picture off in a hard line.
          above = center.y - origin.y + off.x*modelViewMatrix[1][0] + off.y*modelViewMatrix[1][1];
          gl_Position = projectionMatrix*eye;
          uvLocal = position.xy;
        }`,
      fragmentShader: /* glsl */ `
        varying float density, seed, above;
        varying vec2 uvLocal;
        void main() {
          vec2 p=uvLocal;
          float d=dot(p,p) + .064*sin(12.3*p.x+seed*9.)*sin(9.7*p.y-3.*seed);
          float coverage=1.-smoothstep(.008,.94,d);
          float haze=density*coverage*(.90+.10*sin(6.7*p.y+seed*31.));
          gl_FragColor=vec4(.70,.74,.76,.42*haze*smoothstep(-.07,.34,above));
          #include <colorspace_fragment>
        }`,
    }));
    this.mesh.name = 'Rear tire haze';
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 8;
    this.mesh.visible = false;
  }

  emit(points,v,time,strength,wetness) {
    const density = Math.max(0,strength-.21)*Math.max(0,1-1.55*wetness);
    if (this.reduced?.matches || density < .06 || time-this.last < .028) return;
    const cos = Math.cos(v.heading), sin = Math.sin(v.heading);
    for (let j=0; j<2; j++) {
      const pair=points[j];
      if (!pair) continue;
      const index = this.next;
      const seed = ((index*137+43)%97)/97;
      const forward = v.speed*.034, lateral = (j?1:-1)*(.18+.53*seed) + (v.lat||0)*.071;
      const [a,b] = pair;
      this.origin.setXYZW(index,(a[0]+b[0])*.5,(a[1]+b[1])*.5,(a[2]+b[2])*.5,time);
      this.drift.setXYZW(index,sin*forward+cos*lateral, -cos*forward+sin*lateral,density,seed);
      this.next = (this.next+1)%this.capacity;
      this.mesh.geometry.instanceCount = Math.min(this.capacity,this.mesh.geometry.instanceCount+1);
      this.last = time;
    }
    this.origin.needsUpdate = this.drift.needsUpdate = true;
  }

  update(time) {
    this.mesh.visible = time - this.last < 1.25;
    if (!this.mesh.visible) {
      this.mesh.geometry.instanceCount = 0;
      this.next = 0;
    }
  }
}
