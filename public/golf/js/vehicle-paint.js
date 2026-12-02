import * as THREE from 'three';

// Body finishes share the body instance. Upholstery, brightwork and glass keep their authored colour.
export function markFinishes(geometry, { paint, glass, trim }) {
  const colours = geometry.getAttribute('color'),
    finishes = new Uint8Array(colours.count);
  const matches = (a, r, g, b) => Math.abs(a[0] - r) + Math.abs(a[1] - g) + Math.abs(a[2] - b) < 0.001;
  for (let i = 0; i < colours.count; i++) {
    const r = colours.getX(i),
      g = colours.getY(i),
      b = colours.getZ(i);
    finishes[i] = paint.some((a) => matches(a, r, g, b))
      ? 1
      : matches(glass, r, g, b)
        ? 2
        : matches(trim, r, g, b)
          ? 3
          : 0;
  }
  geometry.setAttribute('aFinish', new THREE.Uint8BufferAttribute(finishes, 1));
}
export function vehiclePaint(indoor = false) {
  const material = new THREE.MeshPhongMaterial({
    vertexColors: true,
    specular: 0xabaeaf,
    shininess: 58,
  });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uShowroom = { value: indoor ? 1 : 0 };
    shader.vertexShader =
      'attribute float aFinish;\nattribute float aCondition;\nvarying vec2 vFinish;\n' +
      shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <color_vertex>',
      `
      vFinish=vec2(aFinish,aCondition);
      vColor=vec4(color,1.0);
      #ifdef USE_INSTANCING_COLOR
        vColor.rgb *= aFinish==1.0 ? instanceColor : vec3(aCondition);
      #endif`
    );
    shader.fragmentShader = 'varying vec2 vFinish;\nuniform float uShowroom;\n' + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <lights_phong_fragment>',
        `
      #include <lights_phong_fragment>
      float coat = vFinish.x == 0.0 ? .07 : (vFinish.x == 1.0 ? .61 : .95);
      material.specularStrength *= coat * vFinish.y;
    `
      )
      .replace(
        '#include <envmap_fragment>',
        `
      #include <envmap_fragment>
      vec3 eye=normalize(vViewPosition);
      vec3 ray=inverseTransformDirection(reflect(-eye,normal),viewMatrix);
      float horizon=smoothstep(-.12,.32,ray.y);
      vec3 daylight=mix(vec3(.10,.13,.095),mix(vec3(.66,.78,.82),vec3(.32,.49,.70),smoothstep(.20,.90,ray.y)),horizon);
      vec3 ceiling=mix(vec3(.16,.135,.095),vec3(.77,.72,.58),smoothstep(-.12,.65,ray.y));
      float edge=pow(1.0-clamp(dot(normal,eye),0.0,1.0),3.0);
      float gloss=vFinish.x==2.0 ? .32+.31*edge : (vFinish.x==3.0 ? .23+.29*edge : (vFinish.x==1.0 ? .018+.14*edge : 0.0));
      outgoingLight=mix(outgoingLight,mix(daylight,ceiling,uShowroom),gloss*vFinish.y);
    `
      );
  };
  return material;
}
