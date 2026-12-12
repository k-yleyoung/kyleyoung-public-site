// Model coordinates keep the weave and worn patches attached to each joint.
// This shader is shared across all the instanced body parts. The avatar
// preview on native WebGPU also has the baked colours and sculpted seams.
import * as THREE from 'three';

const cloth = new Set([
  'hoodie',
  'vest',
  'jacket',
  'daypack',
  'sleeve',
  'cuff',
  'torso',
  'upperArm',
  'bag',
  'cap',
  'thigh',
  'shin',
]);
export function dressMaterial(material, parts, rain) {
  for (const [name, mesh] of Object.entries(parts)) {
    const kind = cloth.has(name)
      ? 1
      : name.includes('skin') || /^(forearm|grip|fingers|wave)/.test(name)
        ? 2
        : name.includes('hair') || name.includes('beard')
          ? 3
          : name === 'umbrella'
            ? 4
            : 0;
    const n = mesh.geometry.attributes.position.count;
    mesh.geometry.setAttribute('aTextile', new THREE.BufferAttribute(new Uint8Array(n).fill(kind), 1));
  }
  const compile = material.onBeforeCompile,
    key = material.customProgramCacheKey();
  material.customProgramCacheKey = () => key + '|street-weave';
  material.onBeforeCompile = function (shader, renderer) {
    compile.call(this, shader, renderer);
    shader.vertexShader =
      'attribute float aTextile; varying vec4 vCloth;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvCloth=vec4(position, aTextile);',
      );
    shader.uniforms.uClothRain = rain ?? { value: 0 };
    shader.fragmentShader =
      'uniform float uClothRain; varying vec4 vCloth;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
      vec3 seam = vCloth.xyz;
      float thread = fwidth(seam.y)+fwidth(seam.x)+fwidth(seam.z);
      vec3 fibreNormal=normalize(vNormal);
      float edgeLight = pow(max(0.,1.-abs(dot(normalize(vViewPosition),fibreNormal))),3.);
      float exposed = smoothstep(-.15,.87,inverseTransformDirection(fibreNormal,viewMatrix).y);
      float damp = uClothRain * (.32 + .68 * exposed);
      if(vCloth.w > .5 && vCloth.w < 1.5) {
        float x = seam.x + .78 * seam.z;
        float y = seam.y;
        float fleck = sin(1365.*x + 367.*y) * sin(1134.*y-405.*x);
        float nap = sin(166.*x + 19.*sin(18.*y)) * sin(319.*y + 27.*x);
        float weave = .085*fleck*(1.-smoothstep(.0008,.0037,thread))+
          .038*nap*(1.-smoothstep(.003,.015,thread));
        float scuff = .036*sin(x*61.+y*30.)*sin(y*92.+6.*x);
        diffuseColor.rgb *= (1. + weave + scuff) * (1. - .32*damp);
        diffuseColor.rgb += damp * edgeLight * vec3(.09,.115,.14);
        diffuseColor.rgb += (vec3(.035)+.08*diffuseColor.rgb)*edgeLight;
      } else if(vCloth.w > 1.5 && vCloth.w < 2.5) {
        diffuseColor.rgb *= vec3(1.018,.965,.945);
        diffuseColor.rgb += vec3(.048,.017,.009)*edgeLight;
      } else if(vCloth.w > 3.5) {
        diffuseColor.rgb = diffuseColor.rgb * (1. - .29*damp) + .088*damp*vec3(.78,.9,1.);
      } else if(vCloth.w > 2.5) {
        float lock = sin((seam.x+seam.z*.52)*964.+18.*sin(seam.y*19.));
        diffuseColor.rgb *= .97+.12*lock*(1.-smoothstep(.001,.006,thread));
        diffuseColor.rgb += vec3(.045,.04,.034)*edgeLight;
      }`,
      );
  };
  material.needsUpdate = true;
}
