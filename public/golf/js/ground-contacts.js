import * as THREE from 'three';

// Ground-contact shading for nearby people and vehicles. A single batch serves the whole street.
export class GroundContacts {
  constructor(world, capacity = 176) {
    this.world = world;
    const geometry = new THREE.PlaneGeometry(1, 1);
    geometry.rotateX(-Math.PI / 2);
    const material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -2,
      vertexShader: `varying vec2 vUv;
        void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.0); }`,
      fragmentShader: `varying vec2 vUv;
        void main(){
          vec2 q=abs(vUv*2.0-1.0);
          float r=length(max(q-vec2(.18,.29),0.0)/vec2(.82,.71));
          float occlusion=(1.0-smoothstep(.18,1.0,r))*.28+(1.0-smoothstep(.1,.63,r))*.17;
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
    this.matrix = new THREE.Matrix4();
  }
  begin(x, z) {
    this.x = x;
    this.z = z;
    this.mesh.count = 0;
  }
  person(p) {
    if (p.anim === 'swim' || p.anim === 'sit') return;
    this.place(p, p.anim === 'down' ? 1.35 : 0.9, p.anim === 'down' ? 2.1 : 0.78, 39);
  }
  vehicle(v, spec) {
    if (v.kind === 'heli') return;
    this.place(v, spec.width * 1.48, spec.length * 1.2, 105);
  }
  place(p, width, length, range) {
    if (
      Math.abs(p.x - this.x) > range ||
      Math.abs(p.z - this.z) > range ||
      this.mesh.count >= this.mesh.instanceMatrix.count
    )
      return;
    const ground = this.world.heightAt(p.x, p.z, p.y);
    if (Math.abs(p.y - ground) > 1.6) return;
    const [nx, ny, nz] = this.world.normalAt(p.x, p.z, Math.max(0.45, width * 0.48), p.y);
    const co = Math.cos(p.heading || 0),
      si = Math.sin(p.heading || 0);
    const dx = -(nx * co + nz * si) / ny,
      dz = -(-nx * si + nz * co) / ny;
    this.matrix.set(
      co * width,
      0,
      -si * length,
      p.x,
      dx * width,
      1,
      dz * length,
      ground + 0.108,
      si * width,
      0,
      co * length,
      p.z,
      0,
      0,
      0,
      1
    );
    this.mesh.setMatrixAt(this.mesh.count++, this.matrix);
  }
  end() {
    this.mesh.visible = this.mesh.count > 0;
    if (this.mesh.visible) this.mesh.instanceMatrix.needsUpdate = true;
  }
}
