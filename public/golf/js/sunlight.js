// Cascaded sun shadows for the WebGPU city pass. A sharp near map follows the camera with
// contact hardening; a wider far map carries building and tree shadows across the street
// and down the block. Both snap to their texel grids so nothing crawls while walking or
// driving. Only positions and indices of nearby, streamed solid geometry are uploaded.
// Instance transforms are compacted every frame by the existing crowd and traffic batches.
import * as THREE from 'three';
import { lowSunDirection, directSun } from './weather-light.js';
import { shadowBatch } from './city-batches.js';
import { sunDirection } from './terrain.js';
import { CAST_SHADE } from './photo-light.js';
import { hourLight } from './hour-light.js';
import { weatherFraction } from './gfx-atmosphere.js';

const RESOLUTION = 2048;
const EXTENT = 25;
// Light-space depth spans the orthographic near/far range (metres).
const DEPTH_RANGE = 99.9;
// The far cascade: 280 m square, centred ahead of the camera.
export const FAR_RESOLUTION = 1536;
export const FAR_EXTENT = 140;
const FAR_DEPTH = 420;
const FAR_AHEAD = 95;
// Penumbra width per metre of caster height. The sun disc alone gives ~.0093;
// skylight scattering in humid Missouri air widens it in practice.
const PENUMBRA_SLOPE = .016;
const MIN_PENUMBRA = .6;
const MAX_PENUMBRA = 3.4;
// Light a clear sun's shadow takes from level ground (red; SHADOW_TINT gives the others): what the
// street photos show under trees and beside houses (photo-light.js CAST_SHADE). The city
// materials already shade surfaces turned away from the sun, so only lit faces darken
// (steep walls less, city-lighting.js SUN_SHARE); near the camera these cascades are the
// only tree shade. Snow lights its own shadows.
export const SHADOW_STRENGTH = +(1 - CAST_SHADE[0]).toFixed(3);
/** Loss per channel relative to red: shade keeps more of the blue. */
export const SHADOW_TINT = Object.freeze(CAST_SHADE.map(v => +((1 - v) / (1 - CAST_SHADE[0])).toFixed(3)));
const SNOW_BOUNCE = .13;

// Penumbra radius in shadow-map texels for a caster `height` metres above the
// receiver. Mirrors the WGSL in castShade for tests and tuning.
export function penumbraTexels(height) {
  const texels = height * PENUMBRA_SLOPE * RESOLUTION / (2 * EXTENT);
  return Math.min(MAX_PENUMBRA, Math.max(MIN_PENUMBRA, texels));
}

/**
 * Shadow strength for the weather: none once the sun has set or under overcast, softer in haze. A clear
 * golden-hour sun still outshines the sky: its shadows stay deep until it touches the horizon (hour-light.js).
 */
export function sunPower(weather) {
  const cloud = weatherFraction(weather?.cloud), mist = weatherFraction(weather?.mist), snow = weatherFraction(weather?.snow);
  return SHADOW_STRENGTH * hourLight(weather?.night, weather?.twilight).shade * (1 - .93 * cloud) * (1 - .35 * mist) * (1 - SNOW_BOUNCE * snow);
}

const vertex = /* wgsl */ `
@group(0) @binding(0) var<uniform> light: mat4x4f;
@vertex fn projectLight(@location(0) position: vec3f,
                @location(1) a: vec4f, @location(2) b: vec4f,
                @location(3) c: vec4f, @location(4) d: vec4f) -> @builtin(position) vec4f {
  let p = light * mat4x4f(a,b,c,d) * vec4f(position,1.);
  return vec4f(p.xy, p.z * .5 + .5, 1.);
}`;

// Alpha-test the same leaf clusters as the street renderer. Treating those
// cards as opaque quads would stamp rectangles on the sidewalk.
const canopy = /* wgsl */ `
struct SunFrame { light: mat4x4f, time: f32 };
@group(0) @binding(0) var<uniform> frame: SunFrame;
@group(0) @binding(1) var leaves: texture_2d<f32>;
@group(0) @binding(2) var linearSample: sampler;
struct Branch {
  @builtin(position) clip: vec4f,
  @location(0) uv: vec2f,
  @location(1) @interpolate(flat) kind: f32,
};
@vertex fn tree(@location(0) position: vec3f, @location(1) a: vec4f,
    @location(2) b: vec4f, @location(3) c: vec4f, @location(4) d: vec4f,
    @location(5) uv: vec2f, @location(6) kind: f32) -> Branch {
  var p = mat4x4f(a,b,c,d) * vec4f(position,1.);
  let lift = smoothstep(-.9,1.,position.y);
  let phase = dot(p.xz,vec2f(.19,.23));
  p.x += (sin(frame.time * 1.1 + phase) * .09 + sin(frame.time * 2.7 + phase * 3.) * .03) * lift;
  p.z += cos(frame.time * .9 + phase) * .07 * lift;
  let clip = frame.light * p;
  return Branch(vec4f(clip.xy,clip.z*.5+.5,1.), uv, kind);
}
@fragment fn cutout(input: Branch) {
  let mask = textureSampleLevel(leaves, linearSample, input.uv, 0.);
  if (input.kind > .5 && select(mask.r,mask.b,input.kind > 1.5) < .47) { discard; }
}`;

export const sunShader = /* wgsl */ `
struct Sun { fromView: mat4x4f, farView: mat4x4f, power: f32, sx: f32, sy: f32, sz: f32, tint: vec4f };
@group(0) @binding(5) var<uniform> sun: Sun;
@group(0) @binding(6) var sunlight: texture_depth_2d;
@group(0) @binding(7) var pcf: sampler_comparison;
@group(0) @binding(8) var farlight: texture_depth_2d;
fn boxEdge(p: vec3f) -> f32 { return max(max(abs(p.x), abs(p.y)), abs(p.z)); }
// Lit air between the camera and the first opaque surface: shafts through leaves near the
// camera from the sharp map, and between buildings down the block from the far map.
// Skip the work outside the sunward cone and during rain or darkness.
fn scatteredLight(pixel: vec2f, size: vec2f, z: f32) -> vec3f {
  let view = normalize(vec3f((pixel-size*.5) * vec2f(1.,-1.) * lens.z, -1.));
  let phase = dot(view,vec3f(sun.sx,sun.sy,sun.sz));
  if (phase < .6 || sun.power < .03) { return vec3f(0.); }
  let distance = min(120., z / max(.01,-view.z));
  let jitter = fract(52.982 * fract(dot(pixel,vec2f(.06711,.00584))));
  var lit = 0.;
  for (var i=0; i<8; i++) {
    let t = distance * pow((f32(i)+jitter)/8., 1.6);
    let p = vec4f(view * t, 1.);
    let clip = (sun.fromView * p).xyz;
    if (boxEdge(clip) < .97) {
      lit += textureSampleCompareLevel(sunlight,pcf,clip.xy * vec2f(.5,-.5) + .5,clip.z*.5+.5);
    } else {
      let far = (sun.farView * p).xyz;
      let fade = 1. - smoothstep(.85,.99,boxEdge(far));
      lit += fade * textureSampleCompareLevel(farlight,pcf,far.xy * vec2f(.5,-.5) + .5,far.z*.5+.5);
    }
  }
  let glow = smoothstep(.6,1.,phase) * (.12 + .88*pow(max(phase,0.),10.));
  return sun.tint.rgb * (glow * lit / 8. * min(distance, 120.) * sun.power * .0054);
}
// Contact-hardening shade: a four-texel blocker search estimates how far the
// caster sits above the receiver, so a tyre or wall base stays crisp while
// canopy and eave shadows widen into a soft penumbra. The disk is fixed per
// pixel (no jitter) so there is no shimmering noise as the camera moves.
fn castShade(pixel: vec2f, size: vec2f, z: f32) -> f32 {
  let xy = (pixel - size * .5) * vec2f(1., -1.) * lens.z * z;
  let clip = (sun.fromView * vec4f(xy, -z, 1.)).xyz;
  let strength = sun.power * (1. - smoothstep(.72, .99, max(max(abs(clip.x), abs(clip.y)), abs(clip.z))));
  if (strength < .001) { return 0.; }
  let uv = clip.xy * vec2f(.5,-.5) + .5;
  let d = clip.z * .5 + .5 - .00045;
  let res = textureDimensions(sunlight);
  let texel = 1. / f32(res.x);
  let centre = vec2i(uv * vec2f(res));
  let edge = vec2i(res) - 1;
  var blocker = 0.;
  var found = 0.;
  for (var i = 0; i < 4; i++) {
    let o = vec2i(select(-3, 3, (i & 1) == 1), select(-3, 3, i > 1));
    let b = textureLoad(sunlight, clamp(centre + o, vec2i(0), edge), 0);
    let hit = select(0., 1., b < d);
    blocker += (d - b) * hit;
    found += hit;
  }
  var radius = ${MIN_PENUMBRA.toFixed(2)};
  if (found > 0.) {
    radius = clamp(blocker / found * ${(DEPTH_RANGE * PENUMBRA_SLOPE * RESOLUTION / (2 * EXTENT)).toFixed(3)}, ${MIN_PENUMBRA.toFixed(2)}, ${MAX_PENUMBRA.toFixed(2)});
  }
  let r = radius * texel;
  let disk = array<vec2f, 8>(
    vec2f(.98,.17), vec2f(-.17,.98), vec2f(-.98,-.17), vec2f(.17,-.98),
    vec2f(.38,.38), vec2f(-.38,.38), vec2f(-.38,-.38), vec2f(.38,-.38));
  var lit = 0.;
  for (var i = 0; i < 8; i++) {
    lit += textureSampleCompareLevel(sunlight, pcf, uv + disk[i] * r, d);
  }
  return strength * (1. - .125 * lit);
}
// The far cascade: a fixed soft kernel (about 25 cm) for buildings, trees and poles.
fn farShade(view: vec4f) -> f32 {
  let clip = (sun.farView * view).xyz;
  let fade = 1. - smoothstep(.82, .99, boxEdge(clip));
  if (fade < .001) { return 0.; }
  let uv = clip.xy * vec2f(.5,-.5) + .5;
  let d = clip.z * .5 + .5 - .00012;
  let r = 1.35 / ${FAR_RESOLUTION.toFixed(1)};
  let disk = array<vec2f, 4>(
    vec2f(.92,.38), vec2f(-.38,.92), vec2f(-.92,-.38), vec2f(.38,-.92));
  var lit = 0.;
  for (var i = 0; i < 4; i++) {
    lit += textureSampleCompareLevel(farlight, pcf, uv + disk[i] * r, d);
  }
  return sun.power * fade * (1. - .25 * lit);
}
// Blend the cascades across the edge of the sharp map.
fn cascadeShade(pixel: vec2f, size: vec2f, z: f32) -> f32 {
  let xy = (pixel - size * .5) * vec2f(1., -1.) * lens.z * z;
  let view = vec4f(xy, -z, 1.);
  let near = 1. - smoothstep(.72, .99, boxEdge((sun.fromView * view).xyz));
  var shade = 0.;
  if (near > 0.) { shade = castShade(pixel, size, z); }
  if (near < 1.) { shade += (1. - near) * farShade(view); }
  return shade;
}`;

// Both cascades see the same moving batches, but only a fraction of those
// people, wheels and trees can shadow each one. Use light space (offscreen
// objects can still cast onto the street), never the player's view frustum.
// writeBuffer copies the selected prefix immediately, so reuse one scratch
// array across mesh types and across cascades.
export class ShadowInstances {
  constructor() {
    this.data = new Float32Array(16 * 64);
    this.matrix = new THREE.Matrix4();
    this.identity = new THREE.Matrix4();
    this.sphere = new THREE.Sphere();
  }
  select(mesh, frustum, limit = Infinity, padding = 0) {
    const { geometry, matrixWorld } = mesh;
    const n = Math.min(mesh.count, mesh.instanceMatrix.count);
    const capacity = Math.min(limit, n);
    if (capacity * 16 > this.data.length) this.data = new Float32Array(16 * 2 ** Math.ceil(Math.log2(capacity)));
    if (!geometry.boundingSphere) geometry.computeBoundingSphere();
    const local = !matrixWorld.equals(this.identity);
    const { matrix, sphere } = this;
    let count = 0;
    for (let i = 0; i < n && count < capacity; i++) {
      mesh.getMatrixAt(i, matrix);
      sphere.copy(geometry.boundingSphere).applyMatrix4(matrix);
      if (local) sphere.applyMatrix4(matrixWorld);
      sphere.radius += padding;
      if (!frustum.intersectsSphere(sphere)) continue;
      if (local) matrix.premultiply(matrixWorld);
      matrix.toArray(this.data, count++ * 16);
    }
    return count;
  }
}

/**
 * Visible shadow-casting meshes of a scene, as `scene.traverseVisible` would find them, without
 * walking the whole scene every frame (that cost 0.1-0.26 ms). The candidate list is rebuilt
 * when any object in the scene gains or loses a child (tiles streaming in, buildings built,
 * props added or removed); visibility and castShadow are read every call.
 * Returns collect(scene, out): appends the casters to `out`.
 */
export function casterCache() {
  let cachedScene = null, list = [], stale = true;
  const changed = () => { stale = true; };
  const shown = (mesh, scene) => {
    for (let o = mesh; o; o = o.parent) {
      if (!o.visible) return false;
      if (o === scene) return true;
    }
    return false;
  };
  return (scene, out) => {
    if (stale || cachedScene !== scene) {
      list = [];
      scene.traverse(object => {
        object.addEventListener('childadded', changed);
        object.addEventListener('childremoved', changed);
        if (object.isMesh) list.push(object);
      });
      cachedScene = scene;
      stale = false;
    }
    for (const mesh of list) if (mesh.castShadow && shown(mesh, scene)) out.push(mesh);
    return out;
  };
}

export async function sunlightPass(device) {
  const streams = [
    { arrayStride: 12, attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x3' }] },
    { arrayStride: 64, stepMode: 'instance', attributes: [0,1,2,3].map(i =>
      ({ shaderLocation: i + 1, offset: 16 * i, format: 'float32x4' })) },
  ];
  const depthStencil = (bias, slope) => ({ format: 'depth24plus', depthWriteEnabled: true, depthCompare: 'less',
    depthBias: bias, depthBiasSlopeScale: slope });
  const foliage = device.createShaderModule({ code: canopy });
  const solid = device.createShaderModule({ code: vertex });
  const solidPipeline = (bias, slope) => device.createRenderPipelineAsync({
    layout: 'auto', depthStencil: depthStencil(bias, slope),
    vertex: { module: solid, entryPoint: 'projectLight', buffers: streams },
  });
  const treePipeline = (bias, slope) => device.createRenderPipelineAsync({
    layout: 'auto', depthStencil: depthStencil(bias, slope),
    vertex: { module: foliage, entryPoint: 'tree', buffers: [...streams,
      { arrayStride: 8, attributes: [{ shaderLocation: 5, offset: 0, format: 'float32x2' }] },
      { arrayStride: 4, attributes: [{ shaderLocation: 6, offset: 0, format: 'float32' }] },
    ] },
    fragment: { module: foliage, entryPoint: 'cutout', targets: [] },
  });
  const [pipeline, trees, farPipeline, farTrees] = await Promise.all([
    solidPipeline(2, 2.5), treePipeline(2, 2.5), solidPipeline(3, 3.2), treePipeline(3, 3.2),
  ]);
  const depthTexture = size => device.createTexture({ size: [size, size], format: 'depth24plus',
    usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING });
  const nearMap = depthTexture(RESOLUTION), farMap = depthTexture(FAR_RESOLUTION);
  const view = nearMap.createView(), farView = farMap.createView();
  const sampler = device.createSampler({ compare: 'less-equal', minFilter: 'linear', magFilter: 'linear' });
  const uniform = size => device.createBuffer({ size, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
  const sun = uniform(160);
  const cascades = [
    { key: 'near', pipeline, trees, view, matrix: uniform(64), wind: uniform(80), resolution: RESOLUTION,
      lamp: new THREE.OrthographicCamera(-EXTENT, EXTENT, EXTENT, -EXTENT, .1, 100), lift: 50, ahead: 10, limit: 160 },
    { key: 'far', pipeline: farPipeline, trees: farTrees, view: farView, matrix: uniform(64), wind: uniform(80),
      resolution: FAR_RESOLUTION, lamp: new THREE.OrthographicCamera(-FAR_EXTENT, FAR_EXTENT, FAR_EXTENT, -FAR_EXTENT, .1, FAR_DEPTH),
      lift: FAR_DEPTH / 2, ahead: FAR_AHEAD, limit: 1200 },
  ];
  for (const c of cascades) {
    c.group = device.createBindGroup({ layout: c.pipeline.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: c.matrix } }] });
    c.projection = new THREE.Matrix4();
    c.frustum = new THREE.Frustum();
    c.windData = new Float32Array(20);
    c.leafBindings = null;
  }
  const bindings = [{ binding: 5, resource: { buffer: sun } }, { binding: 6, resource: view },
    { binding: 7, resource: sampler }, { binding: 8, resource: farView }];
  const direction = sunDirection(), midday = direction.clone(), low = direction.clone();
  const focus = new THREE.Vector3(), eyeSun = new THREE.Vector3(), forward = new THREE.Vector3();
  const relative = new THREE.Matrix4();
  const data = new Float32Array(40);
  const cache = new Map();
  let frame = 0;
  let leafTexture, leafData;
  const instances = new ShadowInstances();
  const leafSampler = device.createSampler({ magFilter: 'linear', minFilter: 'linear' });
  function leafGroup(uniforms, c) {
    const { data, width, height } = uniforms.tLeaves.value.image;
    if (leafData !== data) {
      leafTexture?.destroy();
      leafTexture = device.createTexture({ size: [width, height], format: 'rgba8unorm',
        usage: GPUTextureUsage.COPY_DST | GPUTextureUsage.TEXTURE_BINDING });
      device.queue.writeTexture({ texture: leafTexture }, data, { bytesPerRow: width * 4 }, [width, height]);
      leafData = data;
      for (const k of cascades) k.leafBindings = null;
    }
    c.leafBindings ??= device.createBindGroup({ layout: c.trees.getBindGroupLayout(0), entries: [
      { binding: 0, resource: { buffer: c.wind } },
      { binding: 1, resource: leafTexture.createView() },
      { binding: 2, resource: leafSampler },
    ] });
    c.windData[16] = uniforms.uTime.value;
    device.queue.writeBuffer(c.wind, 0, c.windData);
    return c.leafBindings;
  }
  function upload(array, usage) {
    const buffer = device.createBuffer({ size: Math.ceil(array.byteLength / 4) * 4, usage, mappedAtCreation: true });
    new array.constructor(buffer.getMappedRange()).set(array);
    buffer.unmap();
    return buffer;
  }
  function cast(draw, mesh, c) {
    const { geometry, instanceMatrix } = mesh;
    if (instanceMatrix && !mesh.count) return;
    // Leaf cards need their atlas coordinates; anything else casts as solid geometry.
    const leaf = mesh.userData.leafShadow && geometry.attributes.uv && geometry.attributes.aFoliage;
    // The 280 m far map (~14 cm/texel) skips tiny instanced body/wheel pieces that vanish below a texel.
    if (c.key === 'far' && instanceMatrix && !leaf) {
      if (!geometry.boundingSphere) geometry.computeBoundingSphere();
      if ((geometry.boundingSphere?.radius ?? 1) < 0.45) return;
    }
    // Allow for the vertex shader's wind sway at the light volume edge.
    const count = instanceMatrix ? instances.select(mesh, c.frustum, leaf ? c.limit : Infinity, leaf ? .15 : 0) : 1;
    if (!count || (!instanceMatrix && !c.frustum.intersectsObject(mesh))) return;
    const range = !instanceMatrix && geometry.index ? shadowBatch(mesh, c.frustum) : null;
    if (range?.count === 0) return;
    let buffers = cache.get(mesh);
    if (!buffers) {
      const { position } = geometry.attributes;
      buffers = {
        position: upload(position.array, GPUBufferUsage.VERTEX),
        uv: leaf && upload(geometry.attributes.uv.array, GPUBufferUsage.VERTEX),
        kind: leaf && upload(geometry.attributes.aFoliage.array, GPUBufferUsage.VERTEX),
        index: geometry.index && upload(geometry.index.array, GPUBufferUsage.INDEX),
        transforms: {},
        staticMatrix: instanceMatrix ? null : new Float32Array(16),
      };
      cache.set(mesh, buffers);
    }
    buffers.used = frame;
    // Both depth passes execute after all queue writes. A shared instance
    // buffer would leave the near pass reading the far pass's transforms.
    const key = instanceMatrix ? c.key : 'static';
    let transforms = buffers.transforms[key];
    const fresh = !transforms || transforms.size < 64 * count;
    if (fresh) {
      transforms?.destroy();
      const capacity = 2 ** Math.ceil(Math.log2(count));
      transforms = buffers.transforms[key] = device.createBuffer({
        size: 64 * capacity, usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST,
      });
    }
    if (instanceMatrix) {
      device.queue.writeBuffer(transforms, 0, instances.data, 0, count * 16);
    } else {
      const el = mesh.matrixWorld.elements, cached = buffers.staticMatrix;
      let changed = fresh;
      for (let i = 0; i < 16 && !changed; i++) changed = cached[i] !== Math.fround(el[i]);
      if (changed) {
        cached.set(el);
        device.queue.writeBuffer(transforms, 0, cached);
      }
    }
    if (leaf) {
      draw.setPipeline(c.trees);
      draw.setBindGroup(0, leafGroup(mesh.material.uniforms, c));
      draw.setVertexBuffer(2, buffers.uv);
      draw.setVertexBuffer(3, buffers.kind);
    }
    draw.setVertexBuffer(0, buffers.position);
    draw.setVertexBuffer(1, transforms);
    if (buffers.index) {
      draw.setIndexBuffer(buffers.index, geometry.index.array instanceof Uint16Array ? 'uint16' : 'uint32');
      draw.drawIndexed(range?.count ?? geometry.index.count, count, range?.start ?? 0);
    } else draw.draw(geometry.attributes.position.count, count);
    if (leaf) {
      draw.setPipeline(c.pipeline);
      draw.setBindGroup(0, c.group);
    }
  }
  function place(c, camera) {
    camera.getWorldDirection(forward);
    if (c.key === 'far') { forward.y = 0; forward.normalize(); }
    focus.copy(camera.position).addScaledVector(forward, c.ahead);
    c.lamp.position.copy(focus).addScaledVector(direction, c.lift);
    c.lamp.lookAt(focus);
    c.lamp.updateMatrixWorld();
    c.projection.multiplyMatrices(c.lamp.projectionMatrix, c.lamp.matrixWorldInverse);
    // Snap to the light texel grid to prevent crawling when walking.
    for (const i of [12, 13]) c.projection.elements[i] = Math.round(c.projection.elements[i] * c.resolution / 2) * 2 / c.resolution;
    c.frustum.setFromProjectionMatrix(c.projection);
    c.projection.toArray(c.windData);
    device.queue.writeBuffer(c.matrix, 0, c.windData, 0, 16);
  }
  const casters = [];
  const collectCasters = casterCache();
  let farEvery = 1;
  function render(encoder, scene, camera, weather, tint) {
    frame++;
    lowSunDirection(low, weather?.night ?? 0, weather?.morning);
    directSun(direction, midday, low, weather?.twilight, weather?.night);
    const power = sunPower(weather);
    const [near, far] = cascades;
    // The wide map refreshes every other frame under load; its matrix stays with its depth.
    const farFrame = frame % farEvery === 0 || far.stale;
    place(near, camera);
    if (farFrame) { place(far, camera); far.stale = false; }
    relative.multiplyMatrices(near.projection, camera.matrixWorld).toArray(data, 0);
    relative.multiplyMatrices(far.projection, camera.matrixWorld).toArray(data, 16);
    data[32] = power;
    eyeSun.copy(direction).transformDirection(camera.matrixWorldInverse).toArray(data, 33);
    data[36] = tint?.x ?? 1; data[37] = tint?.y ?? .79; data[38] = tint?.z ?? .53; data[39] = 1;
    device.queue.writeBuffer(sun, 0, data);
    casters.length = 0;
    if (power > .001) collectCasters(scene, casters);
    for (const c of farFrame ? cascades : [near]) {
      const draw = encoder.beginRenderPass({ colorAttachments: [], depthStencilAttachment: {
        view: c.view, depthLoadOp: 'clear', depthClearValue: 1, depthStoreOp: 'store',
      } });
      draw.setPipeline(c.pipeline);
      draw.setBindGroup(0, c.group);
      for (const mesh of casters) cast(draw, mesh, c);
      draw.end();
    }
    for (const [mesh, buffers] of cache) {
      if (frame - buffers.used < 24) continue;
      buffers.position.destroy();
      buffers.index?.destroy();
      for (const b of Object.values(buffers.transforms)) b.destroy();
      if (buffers.uv) { buffers.uv.destroy(); buffers.kind.destroy(); }
      cache.delete(mesh);
    }
  }
  return {
    render, bindings, direction,
    set farInterval(n) { farEvery = Math.max(1, n | 0); },
    invalidate() { cascades[1].stale = true; },
    stats: () => ({ casters: casters.length, cached: cache.size }),
  };
}
