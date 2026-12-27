// Wheels: one plan for every style. The mesh holds only what changes the outline (tyre, barrel, spokes, dish);
// tread, sidewall, brake scoring, the caliper and the lug nuts are drawn by the shader, so a close wheel costs
// about half the triangles it did. The outboard face is +X, the tyre's radius 1 and its width 1.
import * as THREE from 'three';
import { MAT_PBR_GLSL, matEnvironmentGLSL } from './mat-pbr.js';
import { CAR_SKY_GLSL } from './vehicle-paint.js';

const TAU = Math.PI * 2;
/** The brake behind the spokes (which reach back to x = .419 at the lip): friction ring, hat, and how far out the ring stands. */
export const BRAKE_DISC = [.46, .47, .485], BRAKE_HAT = [.16, .165, .172], DISC_X = .395;
/** What a vertex belongs to, for the shader (aWheel). A hub adds its number of lug nuts to HUB. */
export const WHEEL_PART = Object.freeze({ PLAIN: 0, TYRE: 1, DISC: 2, METAL: 3, DISH: 4, HUB: 16 });
/** Added to a part's number on a motorcycle's or bicycle's wheel (bike-wheels.js). */
export const CYCLE = 64;

const TYRE = [.014, .0145, .0155], BARREL = [.2, .205, .215], GAP = [.03, .032, .035], BACK = [.012, .012, .013];
const SILVER = [.5, .515, .535], FACED = [.62, .635, .65], GUNMETAL = [.12, .125, .135], GREY = [.2, .21, .222], BLACK = [.022, .023, .026];

/**
 * rim: rim radius over tyre radius; spokes: how many; lugs; face and side: spoke colours; dish: how far the hub
 * sits behind the lip; w: half width at hub and rim in radians; twin: how far a pair parts; lean: twist.
 */
export const WHEEL_STYLES = {
  touring: { rim: .69, spokes: 10, lugs: 5, face: SILVER, side: GREY, dish: .035, w: [.105, .075] },
  sport: { rim: .775, spokes: 5, lugs: 5, face: GUNMETAL, side: BLACK, dish: .06, w: [.26, .17] },
  split: { rim: .74, spokes: 10, lugs: 5, face: FACED, side: BLACK, dish: .03, w: [.085, .06], twin: .125 },
  blade: { rim: .735, spokes: 10, lugs: 5, face: FACED, side: GUNMETAL, dish: .03, w: [.08, .07], lean: .22 },
  trail: { rim: .625, spokes: 6, lugs: 6, face: SILVER, side: GREY, dish: .05, w: [.2, .165] },
  offroad: { rim: .56, spokes: 6, lugs: 6, face: BLACK, side: BLACK, dish: .09, w: [.22, .2], blocks: true },
  steel: { rim: .58, spokes: 8, lugs: 5, face: GREY, side: GREY, dish: .05, steel: true },
  hubcap: { rim: .6, spokes: 10, lugs: 0, face: SILVER, side: BLACK, dish: .02, steel: true, cover: true },
};

/** Tyre outline, inboard edge to rim: [radius, x]. */
const TYRE_LINE = [[.6, -.46], [.9, -.5], [.988, -.405], [1, -.3], [1, .3], [.988, .405], [.915, .497], [0, .5]];

/** Build a wheel into mesher `m`; `part(n)` hears which part the triangles added since the last call belong to. */
export function buildWheel(m, style, part, seg = 24) {
  const S = WHEEL_STYLES[style], rim = S.rim, out = [1, 0, 0];
  const at = (x, r, a) => [x, r * Math.cos(a), r * Math.sin(a)];
  const ring = (r0, r1, x0, x1, shade, n = seg, facing = null) => {
    for (let i = 0; i < n; i++) {
      const a = i * TAU / n, b = (i + 1) * TAU / n, c = (a + b) / 2;
      const want = facing ?? [r1 - r0 || 0, -(x1 - x0) * Math.cos(c), -(x1 - x0) * Math.sin(c)];
      if (!r0) m.tri([x0, 0, 0], at(x1, r1, a), at(x1, r1, b), shade, want);
      else m.quad(at(x0, r0, a), at(x1, r1, a), at(x1, r1, b), at(x0, r0, b), shade, want);
    }
  };
  // Tyre, smooth over tread and shoulders. The back is closed by a plain disc.
  const line = TYRE_LINE.map(([r, x], i) => new THREE.Vector2(i === TYRE_LINE.length - 1 ? rim + .012 : r, i === TYRE_LINE.length - 1 ? .474 : x));
  m.geometry(new THREE.LatheGeometry(line, seg), TYRE, new THREE.Matrix4().makeRotationZ(-Math.PI / 2));
  part(WHEEL_PART.TYRE);
  for (let i = 0; i < 12; i++) m.tri([-.45, 0, 0], at(-.45, .62, i * TAU / 12), at(-.45, .62, (i + 1) * TAU / 12), BACK, [-1, 0, 0]);
  part(WHEEL_PART.PLAIN);

  const lip = rim - .03;
  ring(lip, rim + .014, .472, .488, S.steel ? S.face : S.face === BLACK ? GUNMETAL : S.face, seg, out);
  part(WHEEL_PART.METAL);
  const hubX = .488 - S.dish, hubR = S.cover ? .2 : .24;
  if (S.steel) {
    // A pressed dish: down from the lip, up again to the hub. A cap covers nearly all of it.
    if (S.cover) {
      ring(hubR, lip, .5, .474, S.face, seg, out);
      ring(0, hubR, .512, .5, S.face, 12, out);
      part(WHEEL_PART.DISH);
    } else {
      ring(rim * .68, lip, .43, .472, S.face, seg);
      ring(.3, rim * .68, .455, .43, S.face, seg);
      part(WHEEL_PART.DISH);
      ring(.13, .3, .455, .455, S.face, 16, out);
      part(WHEEL_PART.HUB + S.lugs);
      ring(.1, .13, .5, .455, S.face, 12);
      ring(0, .1, .505, .5, S.face, 12, out);
      part(WHEEL_PART.METAL);
    }
    return m;
  }
  // The barrel runs back to a shield round the disc.
  ring(lip - .012, lip, .34, .472, BARREL, seg);
  part(WHEEL_PART.METAL);
  const disc = rim * .8;
  ring(disc, lip, .35, .35, GAP, 16, out);
  part(WHEEL_PART.PLAIN);
  ring(.2, disc, DISC_X, DISC_X, BRAKE_DISC, 20, out);
  part(WHEEL_PART.DISC);
  ring(0, .2, DISC_X + .012, DISC_X + .002, BRAKE_HAT, 8, out);
  part(WHEEL_PART.PLAIN);
  // Spokes: a face from hub to lip and a flank on either side.
  const r0 = hubR - .03, r1 = lip + .004, back = .055;
  for (let i = 0; i < S.spokes; i++) {
    const side = i % 2 ? 1 : -1;
    const a = S.twin ? (Math.floor(i / 2) + .5) * TAU / (S.spokes / 2) + side * .062 : i * TAU / S.spokes;
    const b = a + (S.twin ? side * S.twin : S.lean ?? 0), [w0, w1] = S.w, mid = (a + b) / 2;
    const A = at(hubX, r0, a - w0), B = at(.474, r1, b - w1), C = at(.474, r1, b + w1), D = at(hubX, r0, a + w0);
    m.quad(A, B, C, D, S.face, out);
    part(WHEEL_PART.METAL);
    const A2 = at(hubX - back, r0, a - w0 * 1.3), B2 = at(.474 - back, r1, b - w1 * 1.35), C2 = at(.474 - back, r1, b + w1 * 1.35), D2 = at(hubX - back, r0, a + w0 * 1.3);
    m.quad(A2, B2, B, A, S.side, [.25, Math.sin(mid), -Math.cos(mid)]);
    m.quad(D, C, C2, D2, S.side, [.25, -Math.sin(mid), Math.cos(mid)]);
    part(WHEEL_PART.PLAIN);
  }
  ring(.08, hubR, hubX + .006, hubX, S.face, 16, out);
  part(WHEEL_PART.HUB + S.lugs);
  ring(0, .085, hubX + .026, hubX + .012, S.side, 10, out);
  part(WHEEL_PART.METAL);
  return m;
}

/** Give a built wheel its aWheel attribute from the parts reported while building. */
export function wheelGeometryOf(Mesher, style, seg = 24) {
  const m = new Mesher(), runs = [];
  let from = 0;
  buildWheel(m, style, (n) => { runs.push([from, m.p.length / 3, n]); from = m.p.length / 3; }, seg);
  const g = m.build(), parts = new Uint8Array(m.p.length / 3);
  for (const [a, b, n] of runs) parts.fill(n + (n === WHEEL_PART.TYRE && WHEEL_STYLES[style].blocks ? 7 : 0), a, b);
  g.setAttribute('aWheel', new THREE.Uint8BufferAttribute(parts, 1));
  return g;
}

/** How bright a style's rim is next to a plain alloy, for the far wheel that every style shares. */
export const rimShade = (style) => { const S = WHEEL_STYLES[style]; return !S ? 1 : S.face === BLACK ? .3 : S.face === GUNMETAL ? .55 : S.steel && !S.cover ? .6 : 1; };

/** Rubber, brakes and rims in one material. Shapes without aWheel (tracks) are drawn as plain metal. */
export function wheelPaint(weather = null, indoor = false) {
  const material = new THREE.MeshPhongMaterial({ vertexColors: true, specular: 0x33373d, shininess: 46 });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uFinishNight = weather?.uNight ?? { value: 0 };
    shader.uniforms.uFinishCloud = weather?.uCloud ?? { value: 0 };
    shader.uniforms.uFinishWetness = weather?.uWetness ?? { value: 0 };
    shader.uniforms.uCarZenith = shader.uniforms.uZenith = weather?.uZenith ?? { value: new THREE.Color(0x548df0) };
    shader.uniforms.uCarHorizon = shader.uniforms.uHorizon = weather?.uHorizon ?? { value: new THREE.Color(0xd0e5fa) };
    shader.uniforms.uShowroom = { value: indoor ? 1 : 0 };
    shader.vertexShader = 'attribute float aWheel;\nvarying vec4 vWheel;\nvarying vec2 vWheelFore;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      vWheel=vec4(position,aWheel);
      // Level and to one side, as the turning wheel sees it: where the caliper stays put.
      vWheelFore=vec2(1.0,0.0);
      #ifdef USE_INSTANCING
        vec3 wheelLevel=normalize(cross(instanceMatrix[0].xyz,vec3(0.0,1.0,0.0)));
        vWheelFore=normalize(vec2(dot(instanceMatrix[1].xyz,wheelLevel),dot(instanceMatrix[2].xyz,wheelLevel))+vec2(1e-6,0.0));
      #endif`);
    shader.fragmentShader = 'varying vec4 vWheel;\nvarying vec2 vWheelFore;\nuniform float uShowroom, uFinishNight, uFinishCloud, uFinishWetness;\nuniform vec3 uZenith;\nuniform vec3 uHorizon;\n' +
      MAT_PBR_GLSL + matEnvironmentGLSL() + CAR_SKY_GLSL + shader.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
      float wheelPart=floor(vWheel.w+.5), wheelR=length(vWheel.yz), wheelMetal=0.0, wheelGloss=1.0;
      bool wheelCycle=wheelPart>${(CYCLE - .5).toFixed(1)};
      if(wheelCycle) wheelPart-=${CYCLE.toFixed(1)};
      float wheelCrown=wheelCycle ? .84 : .962; // a bike's tread runs down over its round shoulders
      float wheelPx=max(length(fwidth(vWheel.yz)),1e-4);
      bool wheelBlocks=wheelPart==${(WHEEL_PART.TYRE + 7).toFixed(1)};
      if(wheelPart==${WHEEL_PART.TYRE.toFixed(1)} || wheelBlocks) {
        float turn=atan(vWheel.z,vWheel.y)/6.2831853, x=abs(vWheel.x);
        if(wheelR>wheelCrown) {
          // Tread: four grooves round the tyre, sipes across the ribs, open blocks at the shoulder.
          float px=max(fwidth(vWheel.x),1e-4);
          float wide=wheelBlocks ? .03 : .021, pitch=wheelBlocks ? 34.0 : 64.0;
          float groove=1.0-smoothstep(wide-px,wide+px,min(abs(x-.075),abs(x-.225)));
          float along=turn*pitch+(wheelCycle ? x*3.6 : vWheel.x*(wheelBlocks ? 1.4 : 2.6))+(x>.225 ? .5 : 0.0);
          float apx=max(wheelPx*pitch*.16,1e-3);
          float lug=abs(fract(along)-.5), width=x>.225 ? (wheelBlocks ? .2 : .1) : wheelBlocks ? .11 : .05;
          float sipe=(1.0-smoothstep(width-apx,width+apx,lug))*min(1.0,width*2.5/apx);
          float cut=max(groove*min(1.0,wide/px),sipe*(x>.225 ? 1.0 : .8));
          diffuseColor.rgb*=vec3(1.55,1.5,1.42)*(1.0-.8*cut);
          wheelGloss=.25;
        } else {
          // Sidewall: a rim guard, fine ribs near the shoulder and a band of raised lettering, all in black on black.
          float band=smoothstep(.0,wheelPx,wheelR-.9)-smoothstep(.0,wheelPx,wheelR-.912);
          float ribs=.5+.5*sin(wheelR*900.0);
          float fade=1.0-smoothstep(.002,.006,wheelPx);
          float text=step(.45,fract(sin(floor(turn*150.0)*12.9898+floor((wheelR-.8)*70.0)*4.1)*43758.5453))*step(.795,wheelR)*step(wheelR,.858)*step(.3,fract(turn*2.0))*step(fract(turn*2.0),.62);
          diffuseColor.rgb*=1.0+.35*band+fade*(.18*ribs*step(.925,wheelR)+.32*text);
          wheelGloss=.55+.5*band+.3*text*fade;
        }
        // Road dust, thickest low on the sidewall and worn off the tread.
        float dust=.5+.25*sin(turn*31.0+wheelR*9.0)+.25*sin(turn*75.0-wheelR*31.0);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.085,.075,.062),(wheelR>wheelCrown ? .1 : .2)*(.4+.6*dust)*(1.0-uShowroom)*(1.0-.8*uFinishWetness));
      } else if(wheelPart==${WHEEL_PART.DISC.toFixed(1)}) {
        // Turned iron with rust where the pads don't reach, and the caliper over one side of it.
        float score=.5+.5*sin(wheelR*1400.0);
        float fade=1.0-smoothstep(.0015,.005,wheelPx);
        float worn=smoothstep(.245,.262,wheelR);
        diffuseColor.rgb=mix(vec3(.13,.062,.032),vec3(.36,.355,.35)*(1.0-.2*score*fade),worn);
        wheelMetal=.4*worn;
        float round=dot(vWheel.yz,vWheelFore)/max(wheelR,1e-3);
        float edge=max(wheelPx*2.0,.01);
        float caliper=smoothstep(.82-edge,.82+edge,round)*smoothstep(.36-wheelPx,.36+wheelPx,wheelR);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.085,.083,.08)*(.75+.5*smoothstep(.36,.42,wheelR)*(1.0-smoothstep(.52,.6,wheelR))),caliper);
        wheelMetal*=1.0-caliper;
      } else if(wheelPart==${WHEEL_PART.METAL.toFixed(1)}) wheelMetal=.55;
      else if(wheelPart==${WHEEL_PART.DISH.toFixed(1)}) {
        // Vents: slots through a wheel cover, round holes through a pressed dish.
        bool cover=vWheel.x>.4735;
        float n=cover ? 10.0 : 8.0, a=(fract(atan(vWheel.z,vWheel.y)/6.2831853*n)-.5)/n*6.2831853;
        float across=abs(a)*wheelR, r0=cover ? .43 : .435, stretch=cover ? .07 : .0;
        float hole=length(vec2(across,max(abs(wheelR-r0)-stretch,0.0)))-(cover ? .035+.12*(wheelR-r0) : .045);
        float open=1.0-smoothstep(-wheelPx,wheelPx,hole);
        diffuseColor.rgb*=1.0-.93*open;
        wheelMetal=(cover ? .45 : .12)*(1.0-open);
      } else if(wheelPart>=${WHEEL_PART.HUB.toFixed(1)}) {
        float n=wheelPart-${WHEEL_PART.HUB.toFixed(1)};
        wheelMetal=.4;
        if(n>.5) {
          float a=(fract(atan(vWheel.z,vWheel.y)/6.2831853*n+.5)-.5)/n*6.2831853;
          float ring=n>5.5 ? .175 : .16;
          float d=length(vec2(wheelR*sin(a),wheelR*cos(a)-ring));
          float well=1.0-smoothstep(.033-wheelPx,.033+wheelPx,d), nut=1.0-smoothstep(.02-wheelPx,.02+wheelPx,d);
          diffuseColor.rgb=mix(diffuseColor.rgb*(1.0-.85*well),vec3(.42,.43,.44),nut);
          wheelMetal*=1.0-well+nut;
        }
      }
      if(wheelMetal>0.0) {
        // Brake dust settles in the corners of the barrel and spokes.
        float soot=wheelCycle ? 0.0 : (1.0-smoothstep(.41,.47,vWheel.x))*.5*(1.0-uShowroom);
        diffuseColor.rgb*=1.0-soot;
        wheelMetal*=1.0-soot;
      }`)
      .replace('#include <lights_phong_fragment>', `#include <lights_phong_fragment>
      material.specularStrength*=wheelMetal>0.0 ? 1.0+2.0*wheelMetal : wheelGloss;
      if(wheelMetal<=0.0 && wheelPart>.5) material.specularShininess=18.0;`)
      .replace('#include <envmap_fragment>', `#include <envmap_fragment>
      if(wheelMetal>0.0) {
        vec3 wheelEye=normalize(vViewPosition), wheelSee=inverseTransformDirection(wheelEye,viewMatrix);
        vec3 wheelRay=inverseTransformDirection(reflect(-wheelEye,normal),viewMatrix);
        vec3 wheelAt=cameraPosition-wheelSee*length(vViewPosition);
        vec3 seen=uShowroom>.5 ? carStudio(wheelRay) : matEnvironment(wheelRay,.4,carSky(wheelRay,wheelAt,.22,uFinishNight,uFinishCloud));
        outgoingLight=mix(outgoingLight,seen*(.25+.75*diffuseColor.rgb*1.6),wheelMetal*.6);
      }`);
  };
  material.customProgramCacheKey = () => 'car-wheel' + (indoor ? '|indoor' : '');
  return material;
}
