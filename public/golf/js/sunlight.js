// A local sun map complements the city-wide baked terrain and foliage lighting.
// Only upload positions and indices for nearby, streamed solid geometry. Instance
// transforms are compacted every frame by the existing crowd and traffic batches.
import * as THREE from 'three';
import { lowSunDirection, directSun } from './weather-light.js';
import { sunDirection } from './terrain.js';

const RESOLUTION = 1536;
const EXTENT = 25;
// Light-space depth spans the orthographic near/far range (metres).
const DEPTH_RANGE = 99.9;
// Penumbra width per metre of caster height. The sun disc alone gives ~.0093;
// skylight scattering in humid Missouri air widens it in practice.
const PENUMBRA_SLOPE = .016;
const MIN_PENUMBRA = .6;
const MAX_PENUMBRA = 3.4;

// Penumbra radius in shadow-map texels for a caster `height` metres above the
// receiver. Mirrors the WGSL in castShade for tests and tuning.
export function penumbraTexels(height) {
  const texels = height * PENUMBRA_SLOPE * RESOLUTION / (2 * EXTENT);
  return Math.min(MAX_PENUMBRA, Math.max(MIN_PENUMBRA, texels));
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
struct Sun { fromView: mat4x4f, power: f32, sx: f32, sy: f32, sz: f32 };
@group(0) @binding(5) var<uniform> sun: Sun;
@group(0) @binding(6) var sunlight: texture_depth_2d;
@group(0) @binding(7) var pcf: sampler_comparison;
// Integrate only the lit air between the camera and the first opaque
// surface. Sample the same moving leaf cutouts as the shadows on the street.
// Skip the work outside the sunward cone and during rain or darkness.
fn scatteredLight(pixel: vec2f, size: vec2f, z: f32) -> vec3f {
  let view = normalize(vec3f((pixel-size*.5) * vec2f(1.,-1.) * lens.z, -1.));
  let phase = dot(view,vec3f(sun.sx,sun.sy,sun.sz));
  if (phase < .65 || sun.power < .035) { return vec3f(0.); }
  let distance = min(26., z / max(.01,-view.z));
  let begin = (sun.fromView * vec4f(0.,0.,0.,1.)).xyz;
  let path = (sun.fromView * vec4f(view*distance,0.)).xyz;
  let jitter = fract(52.982 * fract(dot(pixel,vec2f(.06711,.00584))));
  var lit = 0.;
  for (var i=0; i<9; i++) {
    let clip = begin + path*((f32(i)+jitter)/9.);
    let fade = 1. - smoothstep(.79,.98,max(max(abs(clip.x),abs(clip.y)),abs(clip.z)));
    let uv = clip.xy * vec2f(.5,-.5) + .5;
    lit += fade * textureSampleCompareLevel(sunlight,pcf,uv,clip.z*.5+.5);
  }
  let glow = smoothstep(.65,1.,phase) * (.15 + .85*pow(max(phase,0.),12.));
  return vec3f(1.,.79,.53) * (glow * lit * distance * sun.power * .0034);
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
}`;

export async function sunlightPass(device) {
  const streams = [
    { arrayStride: 12, attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x3' }] },
    { arrayStride: 64, stepMode: 'instance', attributes: [0,1,2,3].map(i =>
      ({ shaderLocation: i + 1, offset: 16 * i, format: 'float32x4' })) },
  ];
  const depthStencil = { format: 'depth24plus', depthWriteEnabled: true, depthCompare: 'less',
    depthBias: 2, depthBiasSlopeScale: 2.5 };
  const foliage = device.createShaderModule({ code: canopy });
  const [pipeline, trees] = await Promise.all([
    device.createRenderPipelineAsync({
      layout: 'auto', depthStencil,
      vertex: { module: device.createShaderModule({ code: vertex }), entryPoint: 'projectLight', buffers: streams },
    }),
    device.createRenderPipelineAsync({
      layout: 'auto', depthStencil,
      vertex: { module: foliage, entryPoint: 'tree', buffers: [...streams,
        { arrayStride: 8, attributes: [{ shaderLocation: 5, offset: 0, format: 'float32x2' }] },
        { arrayStride: 4, attributes: [{ shaderLocation: 6, offset: 0, format: 'float32' }] },
      ] },
      fragment: { module: foliage, entryPoint: 'cutout', targets: [] },
    }),
  ]);
  const view = device.createTexture({ size: [RESOLUTION, RESOLUTION], format: 'depth24plus',
    usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING }).createView();
  const sampler = device.createSampler({ compare: 'less-equal', minFilter: 'linear', magFilter: 'linear' });
  const uniform = size => device.createBuffer({ size, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
  const matrix = uniform(64), sun = uniform(80), wind = uniform(80);
  const group = device.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries: [
    { binding: 0, resource: { buffer: matrix } },
  ] });
  const bindings = [{ binding: 5, resource: { buffer: sun } }, { binding: 6, resource: view }, { binding: 7, resource: sampler }];
  const lamp = new THREE.OrthographicCamera(-EXTENT, EXTENT, EXTENT, -EXTENT, .1, 100);
  const direction = sunDirection(), midday = direction.clone(), low = direction.clone();
  const focus = new THREE.Vector3(), eyeSun = new THREE.Vector3();
  const projection = new THREE.Matrix4();
  const frustum = new THREE.Frustum();
  const data = new Float32Array(20);
  const cache = new Map();
  let frame = 0;
  let leafTexture, leafBindings, leafData;
  const treeMatrix = new THREE.Matrix4();
  const crown = new THREE.Sphere();
  const windData = new Float32Array(20);
  const nearTrees = new Float32Array(16 * 160);
  function leafGroup(uniforms) {
    const { data, width, height } = uniforms.tLeaves.value.image;
    if (leafData !== data) {
      leafTexture?.destroy();
      leafTexture = device.createTexture({ size: [width, height], format: 'rgba8unorm',
        usage: GPUTextureUsage.COPY_DST | GPUTextureUsage.TEXTURE_BINDING });
      device.queue.writeTexture({ texture: leafTexture }, data, { bytesPerRow: width * 4 }, [width, height]);
      leafData = data;
      leafBindings = device.createBindGroup({ layout: trees.getBindGroupLayout(0), entries: [
        { binding: 0, resource: { buffer: wind } },
        { binding: 1, resource: leafTexture.createView() },
        { binding: 2, resource: device.createSampler({ magFilter: 'linear', minFilter: 'linear' }) },
      ] });
    }
    windData[16] = uniforms.uTime.value;
    device.queue.writeBuffer(wind, 0, windData);
    return leafBindings;
  }
  function upload(array, usage) {
    const buffer = device.createBuffer({ size: Math.ceil(array.byteLength / 4) * 4, usage, mappedAtCreation: true });
    new array.constructor(buffer.getMappedRange()).set(array);
    buffer.unmap();
    return buffer;
  }
  function cast(draw, mesh) {
    const { geometry, instanceMatrix } = mesh;
    const leaf = mesh.userData.leafShadow;
    let count = instanceMatrix ? mesh.count : 1;
    if (leaf) {
      // The visible batch spans hundreds of metres. Only submit crowns
      // that can cast onto this local light volume.
      count = 0;
      for (let i = 0; i < mesh.count && count * 16 < nearTrees.length; i++) {
        mesh.getMatrixAt(i, treeMatrix);
        crown.copy(geometry.boundingSphere).applyMatrix4(treeMatrix);
        if (!frustum.intersectsSphere(crown)) continue;
        treeMatrix.toArray(nearTrees, count++ * 16);
      }
    }
    if (!count || (!instanceMatrix && !frustum.intersectsObject(mesh))) return;
    let buffers = cache.get(mesh);
    if (!buffers) {
      const { position } = geometry.attributes;
      buffers = {
        position: upload(position.array, GPUBufferUsage.VERTEX),
        uv: leaf && upload(geometry.attributes.uv.array, GPUBufferUsage.VERTEX),
        kind: leaf && upload(geometry.attributes.aFoliage.array, GPUBufferUsage.VERTEX),
        index: geometry.index && upload(geometry.index.array, GPUBufferUsage.INDEX),
        transforms: device.createBuffer({ size: 64 * (instanceMatrix?.count ?? 1),
          usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST }),
      };
      cache.set(mesh, buffers);
    }
    buffers.used = frame;
    if (leaf) {
      draw.setPipeline(trees);
      draw.setBindGroup(0, leafGroup(mesh.material.uniforms));
      draw.setVertexBuffer(2, buffers.uv);
      draw.setVertexBuffer(3, buffers.kind);
    }
    if (instanceMatrix) device.queue.writeBuffer(buffers.transforms, 0, leaf ? nearTrees : instanceMatrix.array, 0, 16 * count);
    else device.queue.writeBuffer(buffers.transforms, 0, new Float32Array(mesh.matrixWorld.elements));
    draw.setVertexBuffer(0, buffers.position);
    draw.setVertexBuffer(1, buffers.transforms);
    if (buffers.index) {
      draw.setIndexBuffer(buffers.index, geometry.index.array instanceof Uint16Array ? 'uint16' : 'uint32');
      draw.drawIndexed(geometry.index.count, count);
    } else draw.draw(geometry.attributes.position.count, count);
    if (leaf) {
      draw.setPipeline(pipeline);
      draw.setBindGroup(0, group);
    }
  }
  function render(encoder, scene, camera, weather) {
    frame++;
    camera.getWorldDirection(focus).multiplyScalar(10).add(camera.position);
    lowSunDirection(low, weather?.night ?? 0, weather?.morning);
    directSun(direction, midday, low, weather?.twilight);
    lamp.position.copy(focus).addScaledVector(direction, 50);
    lamp.lookAt(focus);
    lamp.updateMatrixWorld();
    projection.multiplyMatrices(lamp.projectionMatrix, lamp.matrixWorldInverse);
    // Snap to the light texel grid to prevent crawling when walking.
    for (const i of [12, 13]) projection.elements[i] = Math.round(projection.elements[i] * RESOLUTION / 2) * 2 / RESOLUTION;
    frustum.setFromProjectionMatrix(projection);
    projection.toArray(data);
    projection.toArray(windData);
    device.queue.writeBuffer(matrix, 0, data, 0, 16);
    projection.multiply(camera.matrixWorld).toArray(data);
    data[16] = .31 * (1 - (weather?.night ?? 0)) * (1 - .93 * (weather?.cloud ?? 0));
    eyeSun.copy(direction).transformDirection(camera.matrixWorldInverse).toArray(data, 17);
    device.queue.writeBuffer(sun, 0, data);
    const draw = encoder.beginRenderPass({ colorAttachments: [], depthStencilAttachment: {
      view, depthLoadOp: 'clear', depthClearValue: 1, depthStoreOp: 'store',
    } });
    draw.setPipeline(pipeline);
    draw.setBindGroup(0, group);
    if (data[16] > .001) scene.traverseVisible(mesh => {
      if (mesh.isMesh && mesh.castShadow) cast(draw, mesh);
    });
    draw.end();
    for (const [mesh, buffers] of cache) {
      if (frame - buffers.used < 24) continue;
      buffers.position.destroy();
      buffers.transforms.destroy();
      buffers.index?.destroy();
      if (buffers.uv) { buffers.uv.destroy(); buffers.kind.destroy(); }
      cache.delete(mesh);
    }
  }
  return { render, bindings };
}
