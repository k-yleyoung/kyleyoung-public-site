import { hasCalhounSite } from './calhoun-site.js';
import { buildCalhounTower } from './calhoun-tower.js';
import { buildHornetsTower } from './hornets-tower.js';
import { buildCityTower } from './city-water-tower.js';
import * as THREE from 'three';
import { ATMOSPHERE_GLSL, NOISE_GLSL, SKY, sunDirection } from './terrain.js';

function paintedSteel(tower, lighting) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uPaint: { value: new THREE.Color(tower.colour) },
      uDatum: { value: tower.datum },
      uSun: { value: sunDirection() },
      uFog: lighting?.ambient.uFogColor ?? { value: SKY.fog },
      uOutdoorTint: lighting?.ambient.uOutdoorTint ?? { value: new THREE.Color(1, 1, 1) },
      uFogDensity: lighting?.ambient.uFogDensity ?? { value: SKY.fogDensity },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorld, vNormal;
      void main() {
        vWorld = position;
        vNormal = normal;
        gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uPaint, uSun, uFog, uOutdoorTint;
      uniform float uDatum, uFogDensity;
      varying vec3 vWorld, vNormal;
      ${ATMOSPHERE_GLSL}
      ${NOISE_GLSL}
      float weld(float y, float level) {
        float pixel = max(fwidth(y), 0.001);
        return (1.0 - smoothstep(0.018, 0.018 + pixel, abs(y - level)))
          * (1.0 - smoothstep(0.048, 0.20, pixel));
      }
      void main() {
        float y = vWorld.y - uDatum;
        vec3 normal = normalize(vNormal);
        vec3 toEye = cameraPosition - vWorld;
        vec3 eyeDir = normalize(toEye);
        float sky = 0.5 + 0.5 * normal.y;
        float diffuse = max(dot(normal, uSun), 0.0);
        float specular = pow(max(dot(normal, normalize(uSun + eyeDir)), 0.0), 28.0);
        float seams = weld(y, 2.9) + weld(y, 11.8) + weld(y, 35.8) + weld(y, 43.65);
        float skirt = 1.0 - smoothstep(0.05, 2.2, y);
        float weather = vnoise(vWorld.xz * 1.45 + vec2(0.19, 0.37) * y);
        vec3 light = mix(vec3(0.49, 0.49, 0.47), vec3(0.63, 0.70, 0.80), sky);
        light += vec3(0.38, 0.35, 0.31) * diffuse;
        vec3 col = uPaint * light * (1.0 - 0.07 * seams - 0.12 * skirt * weather);
        col += vec3(0.09, 0.087, 0.077) * specular;
        col *= uOutdoorTint;
        vec3 haze = aerialHaze(length(toEye), cameraPosition.y, vWorld.y, uFogDensity);
        gl_FragColor = vec4(mix(col, uFog, haze), 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
}

export function buildWaterTowers(world, lighting) {
  const group = new THREE.Group();
  group.name = 'water-towers';
  if (hasCalhounSite(world.course)) group.add(buildCalhounTower(world, lighting), buildHornetsTower(world, lighting), buildCityTower(world, lighting));
  for (const tower of world.course.waterTowers ?? []) {
    const [x, z] = tower.center;
    const profile = tower.profile.map(([radius, height]) => new THREE.Vector2(radius, height));
    const geometry = new THREE.LatheGeometry(profile, 40);
    geometry.translate(x, tower.datum, z);
    const mesh = new THREE.Mesh(geometry, paintedSteel(tower, lighting));
    mesh.name = tower.name;
    group.add(mesh);
  }
  return group;
}
