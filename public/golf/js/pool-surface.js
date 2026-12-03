import * as THREE from 'three';
import { NOISE_GLSL } from './terrain.js';

export function poolSurfaceMaterial({ transparent = false } = {}) {
  const time = { value: 0 };
  const material = new THREE.MeshPhongMaterial({
    color: 0x64bace, emissive: 0x11343c, shininess: 106, specular: 0xc1dbe2,
    side: THREE.DoubleSide, transparent, opacity: transparent ? 0.57 : 1, depthWrite: !transparent,
  });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uPoolTime = time;
    shader.vertexShader = 'varying vec2 vPoolXZ;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\nvPoolXZ = position.xz;',
    );
    shader.fragmentShader = `varying vec2 vPoolXZ;
uniform float uPoolTime;
${NOISE_GLSL}
float poolRipple(float phase) {
  return sin(phase) * (1.0 - smoothstep(0.55, 2.3, fwidth(phase)));
}
` + shader.fragmentShader.replace(
      '#include <normal_fragment_maps>',
      `#include <normal_fragment_maps>
      float drift = 4.1 * vnoise(vPoolXZ * 0.73 + vec2(0.09, -0.07) * uPoolTime);
      float gust = 3.6 * vnoise(vPoolXZ * 0.46 - vec2(0.04, 0.07) * uPoolTime);
      float a = poolRipple(dot(vPoolXZ, vec2(5.7, 3.6)) + uPoolTime * 2.2 + drift + gust);
      float b = poolRipple(dot(vPoolXZ, vec2(-4.4, 6.1)) - uPoolTime * 1.6 - drift * 0.66 + gust);
      float c = poolRipple(dot(vPoolXZ, vec2(11.6, -8.5)) + uPoolTime * 3.0 + drift * 1.32);
      float clarity = 1.0 - smoothstep(28.0, 104.0, length(vViewPosition));
      vec3 ripple = mat3(viewMatrix) * vec3((a + c * 0.33) * 0.034, 0.0, (b + c * 0.36) * 0.032);
      normal = normalize(normal + ripple * clarity);
      float grazing = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 4.6);
      float shimmer = clarity * (0.035 * a * b + 0.023 * c);
      diffuseColor.rgb *= 1.0 + shimmer;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.28, 0.45, 0.58), grazing * 0.64);
      diffuseColor.a = mix(diffuseColor.a, max(diffuseColor.a, 0.94), grazing * 0.78);`,
    );
  };
  return { material, time };
}
