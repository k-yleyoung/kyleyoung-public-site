// Hybrid path for the existing GLSL city. Transfer the resolved colour and depth on
// the GPU, without reading pixels into JS. Keep the original canvas as the input
// surface and as the immediately available fallback after device loss.
import * as THREE from 'three';
import { sunlightPass, sunShader } from './sunlight.js';
import { preferGPU } from './gallery-renderer.js';

export const lighting = /* wgsl */ `
@group(0) @binding(0) var scene: texture_2d<f32>;
@group(0) @binding(1) var depth: texture_2d<f32>;
@group(0) @binding(2) var<uniform> lens: vec4f; // near, far, inverse focal length in pixels, pixel scale

@group(0) @binding(3) var occlusion: texture_2d<f32>;
@group(0) @binding(4) var storeAO: texture_storage_2d<rgba16float, write>;

${sunShader}
@vertex fn vertex(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
  let p = vec2f(f32((i << 1u) & 2u), f32(i & 2u));
  return vec4f(p * 2. - 1., 0., 1.);
}

fn distanceAt(pixel: vec2i, limit: vec2i) -> f32 {
  let packed = textureLoad(depth, clamp(pixel, vec2i(0), limit), 0);
  let d = dot(packed.rgb, vec3f(1., 1./255., 1./65025.));
  return lens.x / max(lens.x / lens.y, 1. - d * (1. - lens.x / lens.y));
}

// A pair of horizons cancels the slope of a flat road or roof. Ignore samples
// across deep silhouettes and taper from centimetre-scale trim to whole porches.
fn horizon(p: vec2i, limit: vec2i, delta: vec2i, z: f32, reach: f32) -> f32 {
  let gap = z - distanceAt(p + delta, limit);
  let radius = max(length(vec2f(delta)) * lens.z * z, .001);
  // A drop behind a silhouette must cancel its opposite horizon too.
  let weight = select(1., 1. - smoothstep(.15 * reach, reach, gap), gap > 0.);
  return gap * inverseSqrt(radius * radius + gap * gap) * weight;
}

@compute @workgroup_size(8, 8)
fn contact(@builtin(global_invocation_id) id: vec3u) {
  let p = vec2i(id.xy) * 2;
  let limit = vec2i(textureDimensions(depth)) - 1;
  if (any(p > limit)) { return; }
  let z = distanceAt(p, limit);
  var ao = 0.;
  if (z < 75.) {
    let span = clamp(.4 / (lens.z * z), 4., 24. * lens.w);
    let angle = 3.14159 * fract(52.982 * fract(dot(vec2f(p), vec2f(.06711,.00584))));
    let dir = vec2f(cos(angle),sin(angle));
    let rotation = mat2x2f(dir,vec2f(-dir.y,dir.x));
    let axis = array<vec2f, 8>(
      vec2f(.12,0.), vec2f(0.,.12), vec2f(.24,.24), vec2f(-.24,.24),
      vec2f(.55,.12), vec2f(-.12,.55), vec2f(.84,.54), vec2f(-.54,.84));
    for (var i = 0; i < 8; i++) {
      let delta = vec2i(round(rotation * axis[i] * span));
      let pair = horizon(p, limit, delta, z, .78) + horizon(p, limit, -delta, z, .78);
      ao += clamp(pair - .065, 0., 1.);
    }
    ao *= .069;
    // Wider grounding ring (~1.4 m): darkens pavement and lawn where it meets
    // walls, porches, kerbs, parked cars and tree trunks, so assets sit on the
    // ground instead of floating. Directions bisect the near ring.
    let wide = clamp(1.4 / (lens.z * z), 10., 64. * lens.w);
    let ring = array<vec2f, 4>(vec2f(.92,.38), vec2f(-.38,.92), vec2f(.66,-.75), vec2f(.75,.66));
    var ground = 0.;
    for (var i = 0; i < 4; i++) {
      let delta = vec2i(round(rotation * ring[i] * wide));
      let pair = horizon(p, limit, delta, z, 2.4) + horizon(p, limit, -delta, z, 2.4);
      ground += clamp(pair - .1, 0., 1.);
    }
    ao = min(ao + .052 * ground, .6) * (1. - smoothstep(30.,75.,z));
  }
  textureStore(storeAO, vec2i(id.xy), vec4f(ao, z, 0., 1.));
}

@fragment fn shade(@builtin(position) pos: vec4f) -> @location(0) vec4f {
  let p = vec2i(pos.xy);
  let limit = vec2i(textureDimensions(scene)) - 1;
  let colour = textureLoad(scene, p, 0).rgb;
  let z = distanceAt(p, limit);
  var ao = 0.;
  // Depth-aware upsampling preserves window frames and avoids dark outlines
  // behind people or vehicles. Odd viewport dimensions share the last texel.
  if (z < 75.) {
    var total = .12;
    let step = max(.035, z * lens.z * 3.);
    for (var y = -1; y <= 1; y++) {
      for (var x = -1; x <= 1; x++) {
        let q = clamp(p / 2 + vec2i(x,y), vec2i(0), limit / 2);
        let tap = textureLoad(occlusion, q, 0).rg;
        let delta = vec2f(q * 2 - p);
        let weight = (1. - smoothstep(step, 3. * step, abs(tap.y-z))) / (1. + .22 * dot(delta,delta));
        ao += tap.x * weight;
        total += weight;
      }
    }
    ao /= total;
  }
  // Gently roll off the brightest surfaces, and cool sheltered areas.
  let shadow = castShade(pos.xy, vec2f(limit + 1), z);
  // Shadow tint is a mild skylight fill, kept close to neutral so shaded
  // paint and lawns keep their hue rather than turning blue.
  let light = colour * (1. - ao * vec3f(1.,.95,.87)) * (1. - shadow * vec3f(1.,.93,.80));
  // Restrained local contrast brings out distant clapboard, road grain and
  // foliage. Clamp to the existing colour range to avoid bright silhouette halos.
  var detail = vec3f(0.);
  if (z < 95.) {
    let x = vec2i(1,0);
    let y = vec2i(0,1);
    let around = .25 * (textureLoad(scene, max(p-x,vec2i(0)), 0).rgb
                      + textureLoad(scene, min(p+x,limit), 0).rgb
                      + textureLoad(scene, max(p-y,vec2i(0)), 0).rgb
                      + textureLoad(scene, min(p+y,limit), 0).rgb);
    let high = colour - around;
    let taper = 1. - smoothstep(.085,.27,max(max(abs(high.r),abs(high.g)),abs(high.b)));
    detail = .43 * high * taper * (1. - smoothstep(45.,95.,z));
  }
  let air = scatteredLight(pos.xy,vec2f(limit+1),z);
  let local = clamp(light + detail + air*(1.-light), vec3f(0.), vec3f(1.));
  let contrast = local + .51 * local * (local - .435) * (1. - local);
  let luma = dot(contrast, vec3f(.2126,.7152,.0722));
  return vec4f(mix(vec3f(luma), contrast, .94), 1.);
}`;

function transferPass() {
  const target = new THREE.WebGLRenderTarget(1, 1, {
    colorSpace: THREE.SRGBColorSpace, samples: 4, depthTexture: new THREE.DepthTexture(1, 1),
  });
  const material = new THREE.ShaderMaterial({
    uniforms: { colour: { value: target.texture }, depth: { value: target.depthTexture }, pack: { value: false } },
    depthWrite: false, depthTest: false,
    vertexShader: 'varying vec2 coord; void main(){ coord = uv; gl_Position = vec4(position.xy,0.,1.); }',
    fragmentShader: `
      varying vec2 coord;
      uniform sampler2D colour, depth;
      uniform bool pack;
      void main() {
        if (pack) {
          // Three 8-bit channels keep far surfaces stable as the camera moves.
          float d = texture2D(depth,coord).r;
          vec3 bits = vec3(d,fract(d*255.),fract(d*65025.));
          gl_FragColor = vec4(bits - vec3(bits.yz/255.,0.), 1.);
        } else {
          gl_FragColor = vec4(texture2D(colour,coord).rgb,1.);
          #include <colorspace_fragment>
        }
      }`,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  quad.frustumCulled = false;
  return { target, quad, material, camera: new THREE.Camera() };
}

async function startLighting(renderer) {
  const adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
  if (!adapter || adapter.info?.isFallbackAdapter) return null;
  const device = await adapter.requestDevice();
  const source = renderer.domElement;
  const output = document.createElement('canvas');
  output.setAttribute('aria-hidden', 'true');
  output.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none';
  const context = output.getContext('webgpu');
  const format = navigator.gpu.getPreferredCanvasFormat();
  let active = true, colour, depth, ao, bindings, computeBindings, pass, lens;
  function dispose() {
    if (!active) return;
    active = false;
    output.remove();
    source.dataset.renderer = 'webgl';
    pass?.target.dispose();
    pass?.quad.geometry.dispose();
    pass?.material.dispose();
    context?.unconfigure();
    device.destroy();
  }
  device.lost.then(dispose);
  device.addEventListener('uncapturederror', event => {
    console.warn('City lighting disabled.', event.error);
    dispose();
  });
  try {
    const module = device.createShaderModule({ code: lighting });
    const sunlight = await sunlightPass(device);
    const contact = await device.createComputePipelineAsync({
      layout: 'auto', compute: { module, entryPoint: 'contact' },
    });
    const pipeline = await device.createRenderPipelineAsync({
      layout: 'auto', vertex: { module, entryPoint: 'vertex' },
      fragment: { module, entryPoint: 'shade', targets: [{ format }] },
    });
    if (!active) return null;
    context.configure({ device, format, alphaMode: 'opaque' });
    pass = transferPass();
    lens = device.createBuffer({ size: 16, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
    const params = new Float32Array(4);
    function resize(width, height) {
      const size = { width, height };
      pass.target.setSize(width, height);
      output.width = width;
      output.height = height;
      colour?.destroy();
      depth?.destroy();
      ao?.destroy();
      ao = device.createTexture({
        size: [Math.ceil(width / 2), Math.ceil(height / 2)], format: 'rgba16float',
        usage: GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING,
      });
      const usage = GPUTextureUsage.COPY_DST | GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.RENDER_ATTACHMENT;
      colour = device.createTexture({ size, format: 'rgba8unorm', usage });
      depth = device.createTexture({ size, format: 'rgba8unorm', usage });
      computeBindings = device.createBindGroup({ layout: contact.getBindGroupLayout(0), entries: [
        { binding: 1, resource: depth.createView() }, { binding: 2, resource: { buffer: lens } },
        { binding: 4, resource: ao.createView() },
      ] });
      bindings = device.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries: [
        { binding: 0, resource: colour.createView() }, { binding: 1, resource: depth.createView() },
        { binding: 2, resource: { buffer: lens } }, { binding: 3, resource: ao.createView() }, ...sunlight.bindings,
      ] });
    }
    function hide() {
      output.hidden = true;
      source.dataset.renderer = 'webgl';
    }
    function render(scene, camera, weather) {
      const { width, height } = source;
      if (!active || !width || !height || Math.max(width, height) > device.limits.maxTextureDimension2D) {
        hide();
        return renderer.render(scene, camera);
      }
      const autoReset = renderer.info.autoReset;
      try {
        if (!bindings || width !== output.width || height !== output.height) resize(width, height);
        renderer.setRenderTarget(pass.target);
        renderer.render(scene, camera);
        renderer.setRenderTarget(null);
        renderer.info.autoReset = false;
        for (const texture of [depth, colour]) {
          pass.material.uniforms.pack.value = texture === depth;
          renderer.render(pass.quad, pass.camera);
          device.queue.copyExternalImageToTexture({ source }, { texture }, { width, height });
        }
        params[0] = camera.near;
        params[1] = camera.far;
        params[2] = 2 / (camera.projectionMatrix.elements[5] * height);
        params[3] = renderer.getPixelRatio();
        device.queue.writeBuffer(lens, 0, params);
        const encoder = device.createCommandEncoder();
        sunlight.render(encoder, scene, camera, weather);
        const compute = encoder.beginComputePass();
        compute.setPipeline(contact);
        compute.setBindGroup(0, computeBindings);
        compute.dispatchWorkgroups(Math.ceil(width / 16), Math.ceil(height / 16));
        compute.end();
        const draw = encoder.beginRenderPass({ colorAttachments: [{
          view: context.getCurrentTexture().createView(), loadOp: 'clear', storeOp: 'store',
        }] });
        draw.setPipeline(pipeline);
        draw.setBindGroup(0, bindings);
        draw.draw(3);
        draw.end();
        device.queue.submit([encoder.finish()]);
        if (!output.isConnected) source.after(output);
        output.hidden = false;
        source.dataset.renderer = 'webgl+webgpu';
      } catch (error) {
        renderer.setRenderTarget(null);
        dispose();
        console.warn('Switching back to direct WebGL rendering.', error);
        renderer.render(scene, camera);
      } finally {
        renderer.info.autoReset = autoReset;
      }
    }
    return { render, hide, dispose, canvas: output };
  } catch (error) {
    dispose();
    throw error;
  }
}

export async function cityLighting(renderer, tier) {
  renderer.domElement.dataset.renderer = 'webgl';
  if (!preferGPU() || (tier !== 'high' && new URLSearchParams(globalThis.location?.search).get('renderer') !== 'webgpu')) return null;
  try { return await startLighting(renderer); }
  catch (error) {
    console.warn('City lighting will use WebGL.', error);
    return null;
  }
}
