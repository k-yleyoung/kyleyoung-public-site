// A local sun map complements the city-wide baked terrain and foliage lighting.
// Only upload positions and indices for nearby, streamed solid geometry. Instance
// transforms are compacted every frame by the existing crowd and traffic batches.
import * as THREE from 'three';
import { sunDirection } from './terrain.js';

const RESOLUTION = 1536;
const EXTENT = 25;
const vertex = /* wgsl */ `
@group(0) @binding(0) var<uniform> light: mat4x4f;
@vertex fn projectLight(@location(0) position: vec3f,
                @location(1) a: vec4f, @location(2) b: vec4f,
                @location(3) c: vec4f, @location(4) d: vec4f) -> @builtin(position) vec4f {
  let p = light * mat4x4f(a,b,c,d) * vec4f(position,1.);
  return vec4f(p.xy, p.z * .5 + .5, 1.);
}`;

export const sunShader = /* wgsl */ `
struct Sun { fromView: mat4x4f, power: f32 };
@group(0) @binding(5) var<uniform> sun: Sun;
@group(0) @binding(6) var sunlight: texture_depth_2d;
@group(0) @binding(7) var pcf: sampler_comparison;
fn castShade(pixel: vec2f, size: vec2f, z: f32) -> f32 {
  let xy = (pixel - size * .5) * vec2f(1., -1.) * lens.z * z;
  let clip = (sun.fromView * vec4f(xy, -z, 1.)).xyz;
  let strength = sun.power * (1. - smoothstep(.72, .99, max(max(abs(clip.x), abs(clip.y)), abs(clip.z))));
  if (strength < .001) { return 0.; }
  let uv = clip.xy * vec2f(.5,-.5) + .5;
  let d = clip.z * .5 + .5 - .00045;
  let tap = .64 / f32(textureDimensions(sunlight).x);
  let lit = textureSampleCompareLevel(sunlight, pcf, uv + vec2f(tap,tap), d)
          + textureSampleCompareLevel(sunlight, pcf, uv + vec2f(-tap,tap), d)
          + textureSampleCompareLevel(sunlight, pcf, uv + vec2f(tap,-tap), d)
          + textureSampleCompareLevel(sunlight, pcf, uv - vec2f(tap,tap), d);
  return strength * (1. - .25 * lit);
}`;

export async function sunlightPass(device) {
  const pipeline = await device.createRenderPipelineAsync({
    layout: 'auto',
    vertex: {
      module: device.createShaderModule({ code: vertex }), entryPoint: 'projectLight',
      buffers: [
        { arrayStride: 12, attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x3' }] },
        { arrayStride: 64, stepMode: 'instance', attributes: [0,1,2,3].map(i =>
          ({ shaderLocation: i + 1, offset: 16 * i, format: 'float32x4' })) },
      ],
    },
    depthStencil: { format: 'depth24plus', depthWriteEnabled: true, depthCompare: 'less',
      depthBias: 2, depthBiasSlopeScale: 2.5 },
  });
  const view = device.createTexture({ size: [RESOLUTION, RESOLUTION], format: 'depth24plus',
    usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING }).createView();
  const sampler = device.createSampler({ compare: 'less-equal', minFilter: 'linear', magFilter: 'linear' });
  const uniform = size => device.createBuffer({ size, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
  const matrix = uniform(64), sun = uniform(80);
  const group = device.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries: [
    { binding: 0, resource: { buffer: matrix } },
  ] });
  const bindings = [{ binding: 5, resource: { buffer: sun } }, { binding: 6, resource: view }, { binding: 7, resource: sampler }];
  const lamp = new THREE.OrthographicCamera(-EXTENT, EXTENT, EXTENT, -EXTENT, .1, 100);
  const direction = sunDirection();
  const focus = new THREE.Vector3();
  const projection = new THREE.Matrix4();
  const frustum = new THREE.Frustum();
  const data = new Float32Array(20);
  const cache = new Map();
  let frame = 0;
  function upload(array, usage) {
    const buffer = device.createBuffer({ size: Math.ceil(array.byteLength / 4) * 4, usage, mappedAtCreation: true });
    new array.constructor(buffer.getMappedRange()).set(array);
    buffer.unmap();
    return buffer;
  }
  function cast(draw, mesh) {
    const { geometry, instanceMatrix } = mesh;
    const count = instanceMatrix ? mesh.count : 1;
    if (!count || (!instanceMatrix && !frustum.intersectsObject(mesh))) return;
    let buffers = cache.get(mesh);
    if (!buffers) {
      const { position } = geometry.attributes;
      buffers = {
        position: upload(position.array, GPUBufferUsage.VERTEX),
        index: geometry.index && upload(geometry.index.array, GPUBufferUsage.INDEX),
        transforms: device.createBuffer({ size: 64 * (instanceMatrix?.count ?? 1),
          usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST }),
      };
      cache.set(mesh, buffers);
    }
    buffers.used = frame;
    if (instanceMatrix) device.queue.writeBuffer(buffers.transforms, 0, instanceMatrix.array, 0, 16 * count);
    else device.queue.writeBuffer(buffers.transforms, 0, new Float32Array(mesh.matrixWorld.elements));
    draw.setVertexBuffer(0, buffers.position);
    draw.setVertexBuffer(1, buffers.transforms);
    if (buffers.index) {
      draw.setIndexBuffer(buffers.index, geometry.index.array instanceof Uint16Array ? 'uint16' : 'uint32');
      draw.drawIndexed(geometry.index.count, count);
    } else draw.draw(geometry.attributes.position.count, count);
  }
  function render(encoder, scene, camera, weather) {
    frame++;
    camera.getWorldDirection(focus).multiplyScalar(10).add(camera.position);
    lamp.position.copy(focus).addScaledVector(direction, 50);
    lamp.lookAt(focus);
    lamp.updateMatrixWorld();
    projection.multiplyMatrices(lamp.projectionMatrix, lamp.matrixWorldInverse);
    // Snap to the light texel grid to prevent crawling when walking.
    for (const i of [12, 13]) projection.elements[i] = Math.round(projection.elements[i] * RESOLUTION / 2) * 2 / RESOLUTION;
    frustum.setFromProjectionMatrix(projection);
    projection.toArray(data);
    device.queue.writeBuffer(matrix, 0, data, 0, 16);
    projection.multiply(camera.matrixWorld).toArray(data);
    data[16] = .31 * (1 - (weather?.night ?? 0)) * (1 - .93 * (weather?.cloud ?? 0));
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
      cache.delete(mesh);
    }
  }
  return { render, bindings };
}
