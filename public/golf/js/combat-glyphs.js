import * as THREE from 'three';

export const COMBAT_GLYPH_CAPACITY = 6;

// Colours and shapes distinguish the three fictional equipment classes at normal camera distance.
const STYLES = {
  pistol: { size: 0.20, life: 0.15, spokes: 4, color: new THREE.Color(0x77ded9) },
  shotgun: { size: 0.27, life: 0.16, spokes: 6, color: new THREE.Color(0xffbf78) },
  rifle: { size: 0.22, life: 0.14, spokes: 5, color: new THREE.Color(0xe2ef9d) },
};

const VERTEX = /* glsl */ `
attribute vec3 burstOrigin, burstColor;
attribute vec4 burstStyle;
attribute float burstTurn;
uniform float uNow, uQuiet;
varying vec3 vColor;
varying vec4 vShape;
void main() {
  float age = clamp((uNow - burstStyle.x) * burstStyle.y, 0.0, 1.0);
  float size = burstStyle.z * mix(0.88 + 0.40 * age, 0.68, uQuiet);
  float rot = burstTurn + age * 0.27 * (1.0 - uQuiet);
  vec4 eye = modelViewMatrix * vec4(burstOrigin, 1.0);
  eye.xy += position.xy * size;
  vColor = burstColor;
  vShape = vec4(mat2(cos(rot), -sin(rot), sin(rot), cos(rot)) * position.xy, age, burstStyle.w);
  gl_Position = projectionMatrix * eye;
}
`;

const FRAGMENT = /* glsl */ `
uniform float uQuiet;
varying vec3 vColor;
varying vec4 vShape;
void main() {
  float r = length(vShape.xy);
  float age = vShape.z;
  float angle = atan(vShape.y + 0.00001, vShape.x);
  float ray = pow(0.5 + 0.5 * cos(vShape.w * angle), 5.0);
  float outline = mix(0.23 + 0.54 * ray, 0.49, uQuiet);
  float glyph = 1.0 - smoothstep(outline - 0.045, outline + 0.025, r);
  float core = 1.0 - smoothstep(0.05, 0.27 + 0.11 * uQuiet, r);
  float glow = 1.0 - smoothstep(0.31, 0.94, r);
  float alpha = (0.68 * glyph + 0.24 * core + 0.17 * glow) * (1.0 - age) * (1.0 - age);
  vec3 hue = mix(vColor, vec3(1.0, 0.94, 0.75), 0.53 * core);
  gl_FragColor = vec4(hue, alpha * mix(1.0, 0.70, uQuiet));
  #include <colorspace_fragment>
}
`;

export class CombatGlyphs {
  constructor(parent) {
    this.pending = [];
    this.turn = 0;
    this.dirty = false;
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.setIndex([0, 1, 2, 0, 2, 3]);
    geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    this.origins = new THREE.InstancedBufferAttribute(new Float32Array(COMBAT_GLYPH_CAPACITY * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.colors = new THREE.InstancedBufferAttribute(new Float32Array(COMBAT_GLYPH_CAPACITY * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.styles = new THREE.InstancedBufferAttribute(new Float32Array(COMBAT_GLYPH_CAPACITY * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this.turns = new THREE.InstancedBufferAttribute(new Float32Array(COMBAT_GLYPH_CAPACITY), 1).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('burstOrigin', this.origins);
    geometry.setAttribute('burstColor', this.colors);
    geometry.setAttribute('burstStyle', this.styles);
    geometry.setAttribute('burstTurn', this.turns);
    geometry.instanceCount = 0;
    const material = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT,
      uniforms: { uNow: { value: 0 }, uQuiet: { value: 0 } }, transparent: true, depthWrite: false, toneMapped: false });
    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.name = 'Fictional equipment glyphs';
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    parent.add(this.mesh);
  }

  burst(at, time, weapon, variation) {
    if (!Array.isArray(at) || at.length !== 3 || !at.every(Number.isFinite) || !Number.isFinite(time)) return;
    const style = Object.hasOwn(STYLES, weapon) ? STYLES[weapon] : STYLES.pistol;
    const [x, y, z] = at;
    this.turn = Number.isFinite(variation) ? THREE.MathUtils.clamp(variation, 0, 1) * Math.PI * 2 : (this.turn + 0.73) % (2 * Math.PI);
    if (this.pending.length >= COMBAT_GLYPH_CAPACITY) this.pending.shift();
    this.pending.push({ x, y, z, time, style, turn: this.turn });
    this.dirty = true;
  }

  update(time, reducedMotion = false) {
    if (!Number.isFinite(time)) return;
    const { pending, mesh } = this;
    const uniforms = mesh.material.uniforms;
    uniforms.uNow.value = time;
    uniforms.uQuiet.value = reducedMotion ? 1 : 0;
    let active = 0;
    for (const pulse of pending) {
      if (time >= pulse.time && time - pulse.time < pulse.style.life) pending[active++] = pulse;
    }
    if (active !== pending.length) { pending.length = active; this.dirty = true; }
    if (!this.dirty) return;
    this.dirty = false;
    mesh.geometry.instanceCount = active;
    mesh.visible = active > 0;
    if (!active) return;
    for (const [i, pulse] of pending.entries()) {
      const { color, size, life, spokes } = pulse.style;
      this.origins.setXYZ(i, pulse.x, pulse.y, pulse.z);
      this.colors.setXYZ(i, color.r, color.g, color.b);
      this.styles.setXYZW(i, pulse.time, 1 / life, size, spokes);
      this.turns.setX(i, pulse.turn);
    }
    for (const attribute of [this.origins, this.colors, this.styles, this.turns]) {
      attribute.clearUpdateRanges();
      attribute.addUpdateRange(0, active * attribute.itemSize);
      attribute.needsUpdate = true;
    }
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.pending.length = 0;
  }
}
