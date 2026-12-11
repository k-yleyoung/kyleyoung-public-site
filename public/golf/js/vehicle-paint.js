import * as THREE from 'three';

export const VEHICLE_LAMP = Object.freeze({ RUNNING: 1, BRAKE: 2, REVERSE: 4 });
export const VEHICLE_TRIM = 8;

// Body paint, livery and lamp lenses share the same instance.
export function markFinishes(geometry, { paint, glass, trim, headlamp, tailLamp, reverseLamp, stopLamp, stripe, accessories }) {
  const colours = geometry.getAttribute('color'),
    finishes = new Uint8Array(colours.count);
  const matches = (a, r, g, b) => a && Math.abs(a[0] - r) + Math.abs(a[1] - g) + Math.abs(a[2] - b) < 0.001;
  for (let i = 0; i < colours.count; i++) {
    const r = colours.getX(i),
      g = colours.getY(i),
      b = colours.getZ(i);
    if (paint.some((a) => matches(a, r, g, b))) finishes[i] = 1;
    else if (matches(glass, r, g, b)) finishes[i] = 2;
    else if (matches(trim, r, g, b)) finishes[i] = 3;
    else if (matches(headlamp, r, g, b)) finishes[i] = 4;
    else if (matches(tailLamp, r, g, b)) finishes[i] = 5;
    else if (matches(reverseLamp, r, g, b)) finishes[i] = 6;
    else if (matches(stopLamp, r, g, b)) finishes[i] = 7;
    else if (matches(stripe, r, g, b)) finishes[i] = 8;
    else if (accessories?.some((a) => matches(a, r, g, b))) finishes[i] = 9;
  }
  geometry.setAttribute('aFinish', new THREE.Uint8BufferAttribute(finishes, 1));
}
export function vehiclePaint(indoor = false, weather = null) {
  const material = new THREE.MeshPhongMaterial({
    vertexColors: true,
    specular: 0xabaeaf,
    shininess: 58,
  });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uShowroom = { value: indoor ? 1 : 0 };
    shader.uniforms.uFinishCloud = weather?.uCloud ?? { value: 0 };
    shader.uniforms.uFinishWetness = weather?.uWetness ?? { value: 0 };
    shader.uniforms.uFinishNight = weather?.uNight ?? { value: 0 };
    shader.vertexShader =
      'attribute float aFinish;\nattribute vec2 aVehicleState;\nvarying vec3 vFinish;\n' +
      shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <color_vertex>',
      `
      float flags=floor(aVehicleState.y*255.0+0.5);
      float lamp=0.0;
      if(aFinish>=4.0 && aFinish<=7.0) {
        float running=mod(flags,2.0);
        float braking=mod(floor(flags*0.5),2.0);
        float reverse=mod(floor(flags*0.25),2.0);
        if(aFinish==4.0) lamp=running;
        else if(aFinish==5.0) lamp=max(running*.27,braking);
        else if(aFinish==6.0) lamp=reverse;
        else lamp=braking;
      }
      bool stripe=aFinish==8.0;
      vFinish=vec3(stripe ? 1.0 : aFinish,aVehicleState.x,lamp);
      vColor=vec4(color,1.0);
      #ifdef USE_INSTANCING_COLOR
        if(stripe && flags<${VEHICLE_TRIM.toFixed(1)}) vColor.rgb=instanceColor;
        else vColor.rgb *= aFinish==1.0 ? instanceColor : vec3(aVehicleState.x);
      #endif`
    );
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      if(aFinish==9.0 && flags<${VEHICLE_TRIM.toFixed(1)}) transformed=vec3(0.0);`
    );
    shader.fragmentShader = 'varying vec3 vFinish;\nuniform float uShowroom, uFinishCloud, uFinishWetness, uFinishNight;\n' + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <lights_phong_fragment>',
        `
      #include <lights_phong_fragment>
      float coat = vFinish.x == 0.0 ? .07 : (vFinish.x == 1.0 ? .54 : (vFinish.x == 2.0 ? .19 : .80));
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
      vec3 overcast=mix(vec3(.11,.13,.14),mix(vec3(.46,.51,.56),vec3(.31,.36,.42),smoothstep(.20,.90,ray.y)),horizon);
      daylight=mix(daylight,overcast,uFinishCloud);
      vec3 midnight=mix(vec3(.015,.027,.037),vec3(.052,.078,.124),horizon);
      daylight=mix(daylight,midnight,uFinishNight);
      vec3 ceiling=mix(vec3(.16,.135,.095),vec3(.77,.72,.58),smoothstep(-.12,.65,ray.y));
      float angle=clamp(dot(normal,eye),0.0,1.0);
      float edge=pow(1.0-angle,3.0);
      float gloss=vFinish.x==2.0 ? .24+.41*edge : (vFinish.x==3.0 ? .23+.29*edge : (vFinish.x==1.0 ? .021+.16*edge : 0.0));
      if(vFinish.x==1.0) gloss+=uFinishWetness*(1.0-uShowroom)*(.035+.063*edge);
      if(vFinish.x==4.0) gloss=.21+.28*edge;
      if(vFinish.x==5.0 || vFinish.x==7.0) gloss=.025+.10*edge;
      if(vFinish.x==6.0) gloss=.12+.20*edge;
      outgoingLight=mix(outgoingLight,mix(daylight,ceiling,uShowroom),gloss*vFinish.y);
      if(vFinish.z>0.0) {
        vec3 emission=vec3(.69,.025,.016);
        if(vFinish.x==4.0) emission=vec3(.71,.69,.57);
        if(vFinish.x==6.0) emission=vec3(.83,.85,.88)*mix(.72,1.0,angle);
        if(vFinish.x==7.0) emission=vec3(.90,.024,.013)*mix(.68,1.0,angle);
        outgoingLight+=vFinish.z*emission;
      }
    `
      );
  };
  return material;
}
