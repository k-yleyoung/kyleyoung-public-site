// Short, browser-local scene at the fictional, player-built Adam Drive lot.
// No persistent property, city simulation or network state is modified.
import * as THREE from 'three';
import { PLANS } from './property.js';

const vertex = /* glsl */ `
  varying vec2 local;
  varying float seed;
  varying float age;
  varying float heat;
  uniform float clock;
  uniform float strength;
  uniform vec2 wind;
  uniform float width;
  uniform float eave;
  uniform float ridge;
  attribute vec3 randoms;
  void main(){
    local = uv * 2. - 1.;
    seed = randoms.x;
    float band = floor(randoms.y * 3.);
    float spread = (band - 1.) * .22 * width;
    float dormer = step(.66, randoms.z);
    vec3 origin = vec3(spread + (seed - .5) * 1.38, eave - 1.58 + .48 * seed, -.25 + randoms.z * .56);
    float cycle = clock * (.44 + .17 * seed);
    age = fract(cycle + randoms.z);
    heat = strength;
    vec2 radius = vec2(.51,1.31);
    #ifdef PLUME
      age = fract(clock * (.112 + .043 * seed) + randoms.z);
      origin.y = mix(eave - .83, ridge + 10., age);
      origin.xz += (age * age * 4. + age) * wind;
      origin.x += sin(seed * 23. + age * 8.) * (.4 + 1.6 * age);
      origin.z -= age * width * .125;
      radius = vec2(.88 + 3.8 * age) * (.8 + seed * .61);
    #elif defined(CINDERS)
      age = fract(clock * (.36 + seed * .36) + randoms.z);
      origin.y += age * 6.2;
      origin.xz += wind * age * age + vec2(sin(age * 12. + seed * 32.), cos(age * 5.7)) * age;
      radius = vec2(.008 + seed * .013,.034 + seed * .045);
    #else
      float surge = .68 + .21 * sin(6. * clock + randoms.z * 13.) + .17 * seed;
      radius *= vec2(1.35 + .14 * sin(clock + seed * 20.), surge * (1.1 + .35 * band)) * sqrt(strength);
      origin.y += radius.y + .58 * (randoms.y - .5) + 1.71 * dormer;
      origin.z -= 1.24 * dormer;
      origin.x += .12 * sin(3.1 * clock + 38. * seed);
      origin.xz += .19 * wind * (local.y + 1.);
    #endif
    vec4 center = modelViewMatrix * vec4(origin,1.);
    center.xy += local * radius;
    gl_Position = projectionMatrix * center;
  }`;
const fragment = /* glsl */ `
  varying vec2 local;
  varying float seed;
  varying float age;
  varying float heat;
  uniform float clock;
  float hash(vec2 p) {
    vec3 h = fract(vec3(p.xyx) * .1031);
    h += dot(h, h.yzx + 33.33);
    return fract((h.x + h.y) * h.z);
  }
  float noise(vec2 v) {
    vec2 a = floor(v), b = fract(v);
    b *= b * (3. - 2. * b);
    return mix(mix(hash(a), hash(a + vec2(1.,0.)), b.x),
      mix(hash(a + vec2(0.,1.)), hash(a + 1.), b.x), b.y);
  }
  void main() {
    #ifdef CINDERS
      float coverage = max(0.,1. - dot(local,local)) * heat * (1. - age);
      gl_FragColor = vec4(1., .35 + .5 * seed, .035, coverage);
    #else
      vec2 uv = local * vec2(2.8, 2.) + vec2(seed * 57., -clock * 1.8);
      uv.x += .49 * sin(uv.y * 2.5 + clock + seed * 31.);
      uv.y += .29 * sin(uv.x * 1.54 + clock + seed * 6.);
      float a = noise(uv);
      float fb = a * .57 + .28 * noise(uv * 2.46 + vec2(2.7, a)) + .15 * noise(uv * 5.9 + a * 2.);
      #ifdef PLUME
        float shape = 1. - smoothstep(.12,1.,length(local) + (fb - .5) * .48);
        float rise = smoothstep(.0,.13,age) * (1. - smoothstep(.46,.98,age));
        float density = shape * rise * (.19 + .33 * fb) * heat;
        vec3 soot = mix(vec3(.026,.024,.022),vec3(.34,.329,.32),age + .34 * (fb - .5));
        soot += vec3(.52,.12,.026) * pow(1. - age, 14.);
        gl_FragColor = vec4(soot,density);
      #else
        float height = local.y * .5 + .5;
        float sweep = local.x + (fb - .5) * height * 1.45;
        float rim = abs(sweep) * (.67 + height) + height - .75 * (fb - .5);
        float fade = smoothstep(.015,.38,height + .27 * (fb - .5)) * smoothstep(0.,.14,height)
          * (1. - smoothstep(.76,.99,height)) * (1. - smoothstep(.59,.99,abs(local.x)));
        vec3 color = mix(vec3(1.,.086,.009), vec3(1.,.79,.18), 1. - smoothstep(.16,.77,rim));
        float alpha = fade * heat * (1. - smoothstep(.42, .94, rim));
        gl_FragColor = vec4(color,alpha);
      #endif
    #endif
    #include <colorspace_fragment>
  }`;

function batch(n, defines, uniforms) {
  const geo = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(2,2));
  const values = new Float32Array(3 * n);
  for (let i = 0; i < values.length; i++) values[i] = ((i + 3) * .754877666 * (i + 7)) % 1;
  geo.setAttribute('randoms', new THREE.InstancedBufferAttribute(values, 3));
  geo.instanceCount = n;
  const material = new THREE.ShaderMaterial({ defines, uniforms, vertexShader: vertex, fragmentShader: fragment,
    transparent: true, depthWrite: false, blending: defines.CINDERS ? THREE.AdditiveBlending : THREE.NormalBlending });
  const mesh = new THREE.Mesh(geo, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = defines.PLUME ? 3 : 4;
  return mesh;
}

export function houseFire(r, lot, plan) {
  const { width, depth, height } = PLANS[plan[0]];
  const group = new THREE.Group();
  const start = r.time;
  const uniforms = {
    clock: { value: 0 }, strength: { value: 0 }, wind: { value: new THREE.Vector2() },
    width: { value: width }, eave: { value: height }, ridge: { value: lot.b.ridge },
  };
  group.add(batch(60, { PLUME: 1 }, uniforms), batch(28, {}, uniforms), batch(110, { CINDERS: 1 }, uniforms));
  group.position.set(-95, r.world.heightAt(-95,-870), -870 + depth / 2 + .29);
  r.scene.add(group);
  let stopped = false;
  const dispose = () => {
    if (stopped) return;
    stopped = true;
    group.removeFromParent();
    for (const mesh of group.children) {
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
  };
  function update() {
    const t = r.time - start;
    if (stopped || t > 32 || t < 0) { dispose(); return false; }
    group.visible = r.player.mode !== 'interior' && Math.hypot(r.player.x + 95, r.player.z + 870) < 250;
    const { windX, windZ } = r.visibleWeather;
    uniforms.clock.value = t * (r.reducedMotion?.matches ? .28 : 1);
    uniforms.strength.value = Math.max(0, Math.min(t * .5, 1, (32 - t) / 4));
    uniforms.wind.value.set(windX * .35, windZ * .35).clampLength(0, 2.1);
    return true;
  }
  return { update, dispose };
}
