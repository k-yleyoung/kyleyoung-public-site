import * as THREE from 'three';
import { PARTICLE_LIGHT_GLSL } from './particle-light.js';

// A local sky never writes into the shared clock, wind or traffic simulation.
export const SKY_OPTIONS = {
  auto: 'Shared forecast',
  dawn: 'Sunrise',
  clear: 'Afternoon',
  dusk: 'Sunset',
  night: 'After dark',
  rain: 'Rain shower',
  snow: 'Snowfall',
  funnel: 'Tornado',
};

/** Cover on the local driver's road. Accumulation and thaw also drive the surface shader. */
export function snowCover(previous, falling, dt) {
  const cover = Number.isFinite(previous) ? Math.max(0, Math.min(1, previous)) : 0;
  if (!Number.isFinite(dt) || dt <= 0) return cover;
  const target = falling ? 1 : 0;
  if (cover === target) return cover;
  const remaining = (cover - target) * Math.exp(-dt * (falling ? 1.15 : 1.65));
  return Math.abs(remaining) < 0.001 ? target : target + remaining;
}

export function localForecast(actual, setting) {
  if (setting === 'auto' || !Object.hasOwn(SKY_OPTIONS, setting)) return actual;
  if (setting === 'rain') return { time: actual.time, night: 0, twilight: 0, rain: .78, wetness: .96, cloud: .91, mist: .23, windX: 2.7, windZ: .84 };
  const lowSun = setting === 'dawn' || setting === 'dusk';
  const snow = setting === 'snow',
    storm = setting === 'funnel';
  return {
    time: actual.time,
    night: setting === 'night' ? 1 : lowSun ? 0.42 : 0,
    twilight: lowSun ? 1 : 0,
    rain: storm ? 0.54 : 0,
    wetness: storm ? 0.9 : snow ? 0.12 : 0,
    cloud: storm ? 1 : snow ? 0.81 : 0.05,
    mist: storm ? 0.29 : snow ? 0.54 : 0,
    windX: storm ? 7 : 1.6,
    windZ: storm ? 3 : 0.4,
  };
}

// One seeded point batch. Flakes tile in world space. The funnel stays anchored
// to the ground ahead of where the player was looking when the storm began.
export function weatherParticles(r, funnel) {
  const count = r.tier === 'low' ? 1800 : r.tier === 'high' ? 6800 : 3800;
  const geometry = new THREE.BufferGeometry();
  let seed = 8266;
  const rnd = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  geometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(Float32Array.from({ length: count * 3 }, rnd), 3)
  );
  const sky = r.view?.textures?.weatherUniforms, lit = sky?.uStreetNight && sky.uNight ? sky : null;
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    defines: { ...(funnel && { FUNNEL: 1 }), ...(lit && { WEATHER_LIGHTING: 1 }) },
    uniforms: { ...lit, clock: { value: 0 }, scale: { value: 1 } },
    vertexShader: `
      uniform float clock,scale;
      varying float alpha;
      varying vec3 tint;
      ${PARTICLE_LIGHT_GLSL}
      void main(){
        vec3 s=position;
        #ifdef FUNNEL
          float h=fract(s.x+clock*.043);
          float phase=6.283*s.y+clock*(2.8-h*1.65)+h*7.;
          float radius=(6.+h*14.+pow(h,5.)*54.+8.*exp(-25.*h))*(.62+.51*s.z);
          vec3 center=vec3(cos(phase)*radius + sin(h*5.+clock*.41)*6.*h,
            144.*h-2.,sin(phase)*radius+14.*h*h);
          vec4 eye=modelViewMatrix*vec4(center,1.);
          alpha=(.21+.13*s.z)*(1.-smoothstep(.85,1.,h))*smoothstep(.0,.045,h);
          tint=mix(vec3(.19,.142,.11),vec3(.082,.095,.112),smoothstep(0.,.18,h))*(.70+.41*cos(phase)+.45*s.z);
          float size=5.+h*16.;
          tint*=particleLight(vec3(modelMatrix*vec4(center,1.)));
        #else
          vec3 field=vec3(34.,20.,34.);
          vec3 wind=vec3(clock*1.2+sin(s.z*30.+clock)*.65,-clock*(1.+floor(2.6*s.z)),clock*.38);
          vec3 local=mod(s*field+wind-cameraPosition+field*.5,field)-field*.5;
          vec4 eye=viewMatrix*vec4(cameraPosition+local,1.);
          float d=length(local);
          alpha=(1.-smoothstep(9.,16.,d))*(1.-smoothstep(7.,10.,abs(local.y)))*smoothstep(.55,2.,d)*.94;
          tint=vec3(.92,.95,1.);
          float size=.018+.042*s.x;
          tint*=particleLight(cameraPosition+local);
        #endif
        gl_Position=projectionMatrix*eye;
        gl_PointSize=clamp(size*scale/max(.4,-eye.z),1.,128.);
      }`,
    fragmentShader: `
      varying float alpha;
      varying vec3 tint;
      void main(){
        vec2 uv=gl_PointCoord*2.-1.;
        float a=alpha*(1.-smoothstep(.03,1.,dot(uv,uv)));
        if(a<.003) discard;
        gl_FragColor=vec4(tint,a);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Points(geometry, material);
  mesh.name = funnel ? 'Storm funnel' : 'Snowfall';
  mesh.frustumCulled = false;
  mesh.renderOrder = 30;
  if (funnel) {
    const [x, z] = r.focusXZ(),
      yaw = r.cam.yaw;
    const px = x + Math.sin(yaw) * 195,
      pz = z - Math.cos(yaw) * 195;
    mesh.position.set(px, r.world.heightAt(px, pz), pz);
  }
  r.scene.add(mesh);
  return {
    update(dt, display) {
      mesh.visible = display;
      if (!display) return;
      material.uniforms.clock.value += Math.min(dt, 0.1) * (r.reducedMotion?.matches ? 0.17 : 1);
      material.uniforms.scale.value = r.drawnHeight * r.camera.projectionMatrix.elements[5] * 0.5;
      geometry.setDrawRange(0, Math.round(count * (r.weatherFrame.graphicsRung >= 2 ? 0.48 : 1)));
    },
    dispose() {
      mesh.removeFromParent();
      geometry.dispose();
      material.dispose();
    },
  };
}
