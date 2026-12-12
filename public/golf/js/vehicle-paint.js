import * as THREE from 'three';

export const VEHICLE_LAMP = Object.freeze({ RUNNING: 1, BRAKE: 2, REVERSE: 4 });
export const VEHICLE_TRIM = 8;
export const VEHICLE_ROOF = 16;

// Body paint, livery and lamp lenses share the same instance.
export function markFinishes(geometry, { paint, glass, trim, headlamp, tailLamp, reverseLamp, stopLamp, stripe, accessories, roofPane }) {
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
    else if (matches(roofPane, r, g, b)) finishes[i] = 10;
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
      'attribute float aFinish;\nattribute vec2 aVehicleState;\nattribute vec3 aBuckle;\nattribute vec4 aDentZone;\nvarying vec4 vPanel;\nvarying vec3 vFinish;\n' +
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
      bool hasTrim=mod(flags,${VEHICLE_ROOF.toFixed(1)})>=${VEHICLE_TRIM.toFixed(1)};
      bool stripe=aFinish==8.0;
      vFinish=vec3(stripe ? 1.0 : aFinish,aVehicleState.x,lamp);
      vColor=vec4(color,1.0);
      #ifdef USE_INSTANCING_COLOR
        if(aFinish==10.0) {
          bool tinted=flags>=${VEHICLE_ROOF.toFixed(1)};
          vColor.rgb=tinted ? color.rgb*aVehicleState.x : instanceColor;
          vFinish.x=tinted ? 2.0 : 1.0;
        }
        else if(stripe && !hasTrim) vColor.rgb=instanceColor;
        else vColor.rgb *= aFinish==1.0 ? instanceColor : vec3(aVehicleState.x);
      #endif`
    );
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      float frontRear = aBuckle.z * (position.z<0.0 ? aDentZone.x : aDentZone.y);
      float side = aBuckle.x * (position.x<0.0 ? aDentZone.z : aDentZone.w);
      float stress=max(abs(frontRear),abs(side));
      transformed.x -= .194 * side;
      transformed.z -= .324 * frontRear;
      transformed.y += .142 * abs(frontRear) * aBuckle.y - .075 * abs(side);
      if(stress>0.0) {
        float rib=sin(9.6*position.x+11.0*position.z+2.0*position.y);
        transformed.y += .027*abs(frontRear)*rib;
        transformed.x += .041*side*rib;
      }
      vPanel=vec4(position,stress);
      if(aFinish==9.0 && !hasTrim) transformed=vec3(0.0);`
    );
    shader.fragmentShader = 'varying vec4 vPanel;\nvarying vec3 vFinish;\nuniform float uShowroom, uFinishCloud, uFinishWetness, uFinishNight;\n' + shader.fragmentShader;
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
      float horizon=smoothstep(.007,.185,ray.y);
      vec3 daylight=mix(vec3(.10,.13,.095),mix(vec3(.66,.78,.82),vec3(.32,.49,.70),smoothstep(.20,.90,ray.y)),horizon);
      vec3 overcast=mix(vec3(.11,.13,.14),mix(vec3(.46,.51,.56),vec3(.31,.36,.42),smoothstep(.20,.90,ray.y)),horizon);
      daylight=mix(daylight,overcast,uFinishCloud);
      // Inexpensive distant canopy and sky reflections. World coordinates
      // keep the horizon fixed as the camera circles a moving car.
      if(uShowroom<.5 && (vFinish.x==1.0 || vFinish.x==2.0 || vFinish.x==3.0) && dot(vViewPosition,vViewPosition)<1600.0) {
        vec3 point=cameraPosition - inverseTransformDirection(eye,viewMatrix)*length(vViewPosition);
        vec2 land=ray.xz+point.xz*.035;
        float canopy=.109+.059*sin(land.x*8.0+land.y*5.0)+.044*sin(land.y*14.0-land.x*13.0)
          +.028*sin(land.y*37.0+land.x*27.0);
        float openSky=smoothstep(canopy-.061,canopy+.051,ray.y);
        float streak=.55+.3*sin(ray.x*19.0+ray.z*8.0+ray.y*14.0)+.15*sin(ray.y*37.0-ray.x*23.0);
        float cloud=smoothstep(.42,.92,streak)*.29;
        vec3 skyLight=mix(daylight,vec3(.84,.87,.91),cloud*(1.0-uFinishCloud));
        vec3 leaves=mix(vec3(.061,.074,.055),vec3(.15,.18,.148),streak);
        vec3 envLight=mix(leaves,skyLight,openSky);
        daylight=mix(daylight,envLight,(1.0-smoothstep(23.0,40.0,length(vViewPosition)))*smoothstep(-.19,.008,ray.y));
      }
      vec3 midnight=mix(vec3(.015,.027,.037),vec3(.052,.078,.124),horizon);
      daylight=mix(daylight,midnight,uFinishNight);
      vec3 ceiling=mix(vec3(.16,.135,.095),vec3(.77,.72,.58),smoothstep(-.12,.65,ray.y));
      float angle=clamp(dot(normal,eye),0.0,1.0);
      float edge=pow(1.0-angle,3.0);
      float gloss=vFinish.x==2.0 ? .126+.39*edge : (vFinish.x==3.0 ? .23+.29*edge : (vFinish.x==1.0 ? .021+.16*edge : 0.0));
      // Thin horizon reflections accent the shoulder line. Windscreens pick
      // up daylight at grazing angles but keep the dark cabin visible.
      if(vFinish.x==2.0) {
        outgoingLight*=mix(.27,.72,smoothstep(.87,1.65,vPanel.y));
        gloss=(.139+.44*edge)*(.78+.22*smoothstep(.7,1.18,vPanel.y));
      }
      if(vFinish.x==1.0) {
        // Ground occlusion along the sill, even when parked on an unlit street.
        outgoingLight*=.70+.30*smoothstep(.146,.68,vPanel.y);
        gloss+=.027*smoothstep(.31,.88,vPanel.y);
      }
      if(vFinish.x==1.0) gloss+=.056*smoothstep(.075,.13,ray.y)*(1.0-smoothstep(.13,.36,ray.y));
      if(vFinish.x==1.0) gloss+=uFinishWetness*(1.0-uShowroom)*(.035+.063*edge);
      if(vFinish.x==4.0) gloss=.21+.28*edge;
      if(vFinish.x==5.0 || vFinish.x==7.0) gloss=.025+.10*edge;
      if(vFinish.x==6.0) gloss=.12+.20*edge;
      outgoingLight=mix(outgoingLight,mix(daylight,ceiling,uShowroom),gloss*vFinish.y);
      // Directional scuffing follows the local crushed panels, so it remains
      // locked to the body when the vehicle moves, pitches or turns.
      if(vPanel.w>.018) {
        float crease=sin(8.2*vPanel.x+6.7*vPanel.z+6.9*vPanel.y);
        float scrape=abs(vPanel.y-.579+.024*crease-.063*vPanel.z);
        vec3 cell=floor(vPanel.xyz*vec3(35.0,186.0,37.0));
        float chip=fract(52.982*fract(dot(cell,vec3(.06711,.00584,.03404))));
        float rub=smoothstep(.21,.88,vPanel.w+.14*crease)*(1.0-smoothstep(.006,.084,scrape));
        outgoingLight*=1.0-vPanel.w*(.328+.121*crease);
        if(vFinish.x==1.0) outgoingLight=mix(outgoingLight,vec3(.243,.233,.224),rub*chip);
      }
      if(vFinish.z>0.0) {
        vec3 emission=vec3(.69,.025,.016);
        if(vFinish.x==4.0) emission=vec3(.71,.69,.57);
        if(vFinish.x==6.0) emission=vec3(.83,.85,.88)*mix(.72,1.0,angle);
        if(vFinish.x==7.0) emission=vec3(.90,.024,.013)*mix(.68,1.0,angle);
        outgoingLight+=vFinish.z*emission*(1.0-smoothstep(.53,.88,vPanel.w));
      }
    `
      );
  };
  return material;
}
