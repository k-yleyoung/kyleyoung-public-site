import * as THREE from 'three';
import { MAT_PBR_GLSL, matEnvironmentGLSL } from './mat-pbr.js';
import { CAR_DRIVER_GLSL } from './car-driver.js';
import { CAR_LENS_GLSL } from './car-lens.js';

export const VEHICLE_LAMP = Object.freeze({ RUNNING: 1, BRAKE: 2, REVERSE: 4 });
export const VEHICLE_TRIM = 8;
export const VEHICLE_ROOF = 16;
/** Someone is at the wheel: the glass shader draws a driver silhouette behind the windscreen. */
export const VEHICLE_DRIVER = 32;
/** A charred shell after a fire: no paint, no glass, dead lamps. */
export const VEHICLE_BURNT = 64;
/** Burning now: scorch spreads from the engine bay and embers glow. */
export const VEHICLE_FIRE = 128;
/** Fixed-colour clearcoat livery (police doors, contrast roofs): glossy paint that ignores the instance tint. */
export const LIVERY_FINISH = 11;
/** Door-mirror glass. */
export const MIRROR_FINISH = 12;

/** Finishes only the shader knows, given by a body's own details (car-parts.js FINE): white livery paint, grilles, plates. */
const WHITE_FINISH = 13, GRILLE_FINISH = 14, PLATE_FINISH = 15;

// Body paint, livery and lamp lenses share the same instance.
export function markFinishes(geometry, { paint, glass, trim, headlamp, tailLamp, reverseLamp, stopLamp, stripe, accessories, roofPane, livery, mirror }) {
  const colours = geometry.getAttribute('color'),
    finishes = new Uint8Array(colours.count);
  const matches = (a, r, g, b) => a && Math.abs(a[0] - r) + Math.abs(a[1] - g) + Math.abs(a[2] - b) < 0.001;
  const finishOf = (r, g, b) => {
    if (paint.some((a) => matches(a, r, g, b))) return 1;
    if (matches(glass, r, g, b)) return 2;
    if (matches(trim, r, g, b)) return 3;
    if (matches(headlamp, r, g, b)) return 4;
    if (matches(tailLamp, r, g, b)) return 5;
    if (matches(reverseLamp, r, g, b)) return 6;
    if (matches(stopLamp, r, g, b)) return 7;
    if (matches(stripe, r, g, b)) return 8;
    if (matches(roofPane, r, g, b)) return 10;
    if (accessories?.some((a) => matches(a, r, g, b))) return 9;
    if (livery?.some((a) => matches(a, r, g, b))) return LIVERY_FINISH;
    return matches(mirror, r, g, b) ? MIRROR_FINISH : 0;
  };
  // A part's vertices share one colour, so it is looked up where the colour changes, not per vertex.
  let last = -1;
  for (let i = 0; i < colours.count; i++) {
    if (last < 0 || colours.getX(i) !== colours.getX(last) || colours.getY(i) !== colours.getY(last) || colours.getZ(i) !== colours.getZ(last)) {
      last = i;
      finishes[i] = finishOf(colours.getX(i), colours.getY(i), colours.getZ(i));
    } else finishes[i] = finishes[last];
  }
  // Parts drawn by the shader (car-parts.js FINE) name their finish, and their details travel in the vertex colour.
  const detail = geometry.getAttribute('aDetail');
  if (detail) {
    for (let i = 0; i < finishes.length; i++) {
      if (!detail.getX(i)) continue;
      finishes[i] = detail.getX(i);
      colours.setXYZ(i, detail.getY(i), detail.getZ(i), detail.getW(i));
    }
    geometry.deleteAttribute('aDetail');
  }
  geometry.setAttribute('aFinish', new THREE.Uint8BufferAttribute(finishes, 1));
}

/**
 * Glass vertices carry the cabin layout instead of a colour (the shader knows the tint), so one shared material
 * can draw seats, headrests, a wheel and a driver behind every kind's windows. `cabin` is
 * {front, rear, cushion, half}: seat row z (rear null when there is one row), cushion height and inner half width.
 */
export function packCabin(geometry, { front, rear, cushion, half }) {
  const finish = geometry.getAttribute('aFinish'), colour = geometry.getAttribute('color');
  const packed = Math.floor(THREE.MathUtils.clamp(half, 0.3, 1.5) * 100) + THREE.MathUtils.clamp(cushion, 0.05, 2.4) * 0.4;
  const back = Number.isFinite(rear) ? rear : 99;
  for (let i = 0; i < finish.count; i++) if (finish.getX(i) === 2) colour.setXYZ(i, front, back, packed);
  colour.needsUpdate = true;
}

// Analytic surroundings for reflections: the live sky colours, a broken skyline of trees and buildings, the road
// below the horizon and, after dark, passing street lamps. World space keeps the horizon level on a moving car.
export const CAR_SKY_GLSL = /* glsl */ `
  uniform vec3 uCarZenith, uCarHorizon;
  float carDay() { return clamp(dot(uCarHorizon, vec3(.2126,.7152,.0722)) / .76, 0.0, 1.0); }
  vec3 carSky(vec3 r, vec3 at, float blur, float night, float cloud) {
    float up = r.y;
    float az = atan(r.z, r.x);
    vec2 off = at.xz * .021;
    vec3 sky = mix(uCarHorizon, uCarZenith, smoothstep(.03, .62, up));
    sky = mix(sky, uCarHorizon * 1.06, (1.0 - smoothstep(0.0, .13, up)) * .45);
    float streak = .55 + .3 * sin(r.x * 9.0 + r.z * 5.0 + up * 11.0) + .15 * sin(up * 29.0 - r.x * 17.0);
    sky = mix(sky, vec3(.86, .89, .93) * (.3 + .7 * carDay()), smoothstep(.45, .95, streak) * .32 * (1.0 - cloud) * (1.0 - blur * 2.0) * smoothstep(.08, .3, up));
    // Roofs and trees on the horizon. Where a panel's curve squeezes them together they melt into one line.
    float squeeze = length(fwidth(r)), calm = max(0.0, 1.0 - blur * 11.0) * (1.0 - smoothstep(.012, .06, squeeze));
    float ridge = .06 + .03 * sin(az * 5.0 + off.x) + (.014 * sin(az * 13.0 - off.y * 1.7 + 1.3) + .007 * sin(az * 37.0 + off.x * 2.3 + off.y)) * calm;
    float width = .014 + blur * .5 + squeeze;
    float open = smoothstep(ridge - width, ridge + width, up);
    vec3 skyline = mix(vec3(.034, .043, .034), uCarHorizon * .26, .3 + .2 * sin(az * 23.0 + off.y * 3.0)) * (.25 + .75 * carDay());
    vec3 above = mix(skyline, sky, open);
    vec3 road = mix(vec3(.13, .127, .12) * (.08 + .92 * carDay()), uCarHorizon * .34, exp(min(up, 0.0) * 16.0) * .7);
    vec3 env = mix(road, above, smoothstep(-width, width, up));
    // Street lamps sweep across the body at night.
    float lamps = pow(max(0.0, sin(az * 9.0 + off.x * 4.0 + off.y * 2.0)), 90.0) * smoothstep(.07, .12, up) * (1.0 - smoothstep(.2, .3, up));
    env += night * lamps * vec3(1.6, 1.18, .72) * (1.0 - blur * 1.6);
    return env;
  }
  vec3 carStudio(vec3 r) {
    vec3 room = mix(vec3(.16, .135, .095), vec3(.77, .72, .58), smoothstep(-.12, .65, r.y));
    float panel = smoothstep(.93, .97, .5 + .5 * sin(r.z * 7.0)) * smoothstep(.35, .55, r.y);
    return room + panel * vec3(.55, .54, .5);
  }
`;
const ENV_GLSL = CAR_SKY_GLSL + /* glsl */ `
  // Ray and box: entry distance, or a large number when missed.
  float carBox(vec3 o, vec3 d, vec3 lo, vec3 hi) {
    vec3 s = sign(d) + (1.0 - abs(sign(d)));
    vec3 inv = s / max(abs(d), vec3(1e-5));
    vec3 a = (lo - o) * inv, b = (hi - o) * inv;
    vec3 n = min(a, b), f = max(a, b);
    float t0 = max(max(n.x, n.y), n.z), t1 = min(min(f.x, f.y), f.z);
    return t1 >= max(t0, 0.0) ? max(t0, 0.0) : 1e5;
  }
  // The same with its corners rounded off, for seats: the ray's place on the middle plane has to lie in a squircle.
  float carPad(vec3 o, vec3 d, vec3 mid, vec3 size) {
    float t = carBox(o, d, mid - size, mid + size);
    if (t > 1e4) return t;
    bool side = abs(d.x) > abs(d.z);
    vec3 q = (o + d * (side ? (mid.x - o.x) / d.x : (mid.z - o.z) / d.z) - mid) / size;
    vec2 k = side ? q.zy : q.xy;
    k *= k; k *= k;
    return k.x + k.y > 1.1 ? 1e5 : t;
  }
  ${CAR_DRIVER_GLSL}
  ${CAR_LENS_GLSL}
  float carBall(vec3 o, vec3 d, vec3 c, float r) {
    vec3 m = o - c;
    float b = dot(m, d), q = dot(m, m) - r * r, h = b * b - q;
    return h < 0.0 ? 1e5 : max(-b - sqrt(h), 0.0);
  }
  // What the windows show: seats, headrests, the wheel, the dash, a driver when occupied and, through the
  // far windows, the street beyond. Model space: x right, y up, forward -z.
  vec3 carCabin(vec3 P, vec3 E, vec3 cab, float driver, vec3 through, float light, float seed, out float clear) {
    vec3 d = normalize(P - E);
    float hw = floor(cab.z + 1e-4) / 100.0;
    float c = fract(cab.z + 1e-4) / .4;
    float zF = cab.x, zR = cab.y;
    float belt = c + .36, roofY = c + .93;
    float back = zR > 50.0 ? zF + .78 : zR + .64, nose = zF - 1.05;
    float tEnd = carBox(P + d * 6.0, -d, vec3(-hw, c - .12, nose), vec3(hw, roofY, back));
    // A ray that misses the cabin (through an open door's window, away from the car) sees the street.
    clear = 1.0;
    if (tEnd > 1e4) return through;
    tEnd = 6.0 - tEnd;
    vec3 Q = P + d * tEnd;
    vec3 col = vec3(.03, .03, .032) * light;
    clear = 0.0;
    if (Q.y > roofY - .02) col = vec3(.15, .145, .138) * light;
    else if (Q.y > belt + .04 && Q.y < roofY - .07 && tEnd > .3) { col = through; clear = 1.0; }
    float best = tEnd > .05 ? tEnd : 1e5;
    vec3 fabric = mix(vec3(.05, .048, .046), vec3(.13, .115, .095), step(.72, fract(seed * 5.3)));
    vec3 mid = vec3(0.0), size = vec3(0.0); // the box in view
    float t;
    #define CAR_SOLID(M, S, C) t = carBox(P, d, (M) - (S), (M) + (S)); if (t < best) { best = t; mid = M; size = S; col = C; clear = 0.0; pad = false; }
    // Seats lean back: the ray is sheared instead.
    vec3 Ps = vec3(P.xy, P.z - .2 * (P.y - c)), ds = vec3(d.xy, d.z - .2 * d.y);
    bool pad = false;
    #define CAR_SEAT(M, S, C) t = carPad(Ps, ds, M, S); if (t < best) { best = t; mid = M; size = S; col = C; clear = 0.0; pad = true; }
    for (int row = 0; row < 2; row++) {
      float z = row == 0 ? zF : zR;
      if (z > 50.0) continue;
      for (int side = 0; side < 2; side++) {
        float x = side == 0 ? -.42 : .42;
        CAR_SEAT(vec3(x, c + .27, z + .17), vec3(.25, .34, .085), fabric * light)
        CAR_SEAT(vec3(x, c - .03, z - .07), vec3(.25, .09, .27), fabric * light)
        CAR_SEAT(vec3(x, c + .73, z + .15), vec3(.14, .1, .055), fabric * light * 1.2)
      }
    }
    // Dash with its instrument hood and screen, console, then the steering wheel rim in front of the driver.
    CAR_SOLID(vec3(0.0, c + .165, (nose + zF - .6) * .5), vec3(hw, .265, (zF - .6 - nose) * .5), vec3(.03, .03, .032) * light)
    CAR_SOLID(vec3(-.42, c + .46, zF - .68), vec3(.17, .035, .09), vec3(.024) * light)
    CAR_SOLID(vec3(.0, c + .45, zF - .62), vec3(.13, .075, .012), vec3(.012, .016, .024) * light)
    CAR_SOLID(vec3(0.0, c - .02, zF - .1), vec3(.1, .12, .5), vec3(.028) * light)
    if (size.x > 0.0) {
      // Daylight falls on what faces up; backs and sides sit in the shade of the roof.
      vec3 q = ((pad ? Ps + ds * best : P + d * best) - mid) / size, a = abs(q);
      float up = a.y > max(a.x, a.z) ? sign(q.y) : 0.0;
      col *= up > .5 ? 1.75 : up < -.5 ? .35 : a.x > a.z ? 1.05 : .8;
      col *= .72 + .28 * smoothstep(c - .1, c + .5, P.y + d.y * best);
    }
    t = carBox(P, d, vec3(-.62, c + .25, zF - .6), vec3(-.22, c + .6, zF - .52));
    if (t < best) {
      vec3 H = P + d * t;
      float r = length(vec2(H.x + .42, (H.y - c - .43) * 1.12));
      if (abs(r - .165) < .016 || r < .05 || (r < .165 && abs(H.y - c - .43) < .014)) { best = t; col = vec3(.02) * light * (H.y > c + .56 ? 1.8 : 1.0); clear = 0.0; }
    }
    if (driver > .5 && vDriver.w > 0.) {
      carDriver(P-vec3(-.42,c,zF),d,vDriver,light,best,col,clear);
    } else if (driver > .5) {
      vec3 skin = driverSkin(vDriver.x);
      vec3 shirt = driverShirt(vDriver.y);
      t = carBall(P, d, vec3(-.42, c + .723, zF - .048), .11);
      if (t < best) {
        vec3 H = P + d * t;
        best = t; clear = 0.0;
        col = (H.y > c + .78 || H.z > zF - .045 ? vec3(.025, .018, .014) : skin) * light * 1.3;
      }
      t = carBox(P, d, vec3(-.62, c + .08, zF - .085), vec3(-.22, c + .62, zF + .1));
      if (t < best) { best = t; col = shirt * light * 1.2; clear = 0.0; }
    }
    return col;
  }
  float carHash(vec3 p) {
    return fract(sin(dot(floor(p), vec3(127.1, 311.7, 74.7))) * 43758.5453);
  }
  float carNoise(vec3 p) {
    return .5 + .25 * sin(p.x * 3.1 + sin(p.z * 2.3)) + .25 * sin(p.z * 5.7 + p.y * 4.1 + sin(p.x * 1.7));
  }
`;

/**
 * Moving parts of a motorcycle or bicycle (bike-body.js bikeTags, packed by bike-view.js packStance). `point` is 1 for a
 * position, 0 for a normal. 10 turns with the bars about the raked steering axis, 11 also slides up with the fork, 12
 * swings with the rear wheel, 13 is the stand, 14 and 15 are the chain's top and bottom runs. On a bicycle 16 turns with
 * the cranks, 17 is a pedal that stays level on them, 18 and 19 are its chain, which does not swing.
 */
const BIKE_PARTS = /* glsl */ `
vec3 bikePart(vec3 p, float id, float point) {
  vec4 at=floor(aDoorOpen*255.0+.5);
  if(id<11.5) {
    float a=(128.0-at.x)*.8/127.0;
    vec3 axis=normalize(vec3(0.0,1.0,aDoor.z)), foot=vec3(0.0,0.0,aDoor.y*point);
    p-=foot;
    p=p*cos(a)+cross(axis,p)*sin(a)+axis*dot(axis,p)*(1.0-cos(a));
    if(id>10.5) p+=axis*(at.y-96.0)*.0016*point;
    return p+foot;
  }
  float a=(128.0-at.z)*.6/127.0;
  if(id>12.5 && id<13.5) a=at.w>127.5 ? -1.45 : (at.w/127.0-1.0)*1.45;
  if(id>13.5 && (id<15.5 || id>17.5) && at.w>127.5) p.yz+=vec2(sin(aDoor.w),cos(aDoor.w))*((at.w-128.0)/127.0)*.03175*(mod(id,2.0)<.5 ? -point : point);
  if(id>15.5) {
    if(id>17.5) return p;
    a=-at.z*6.2831853/256.0;
    if(id>16.5) return p+vec3(0.0,1.0-cos(a),-sin(a))*aDoor.w*point; // a pedal stays level as it goes round
  }
  vec2 pivot=aDoor.yz*point, arm=p.yz-pivot;
  p.yz=pivot+vec2(cos(a)*arm.x-sin(a)*arm.y,sin(a)*arm.x+cos(a)*arm.y);
  return p;
}
`;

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
    shader.uniforms.uCarZenith = weather?.uZenith ?? { value: new THREE.Color(0x548df0) };
    shader.uniforms.uCarHorizon = weather?.uHorizon ?? { value: new THREE.Color(0xd0e5fa) };
    // The city's shared environment hook (mat-pbr.js) reads the same sky.
    shader.uniforms.uZenith = shader.uniforms.uCarZenith;
    shader.uniforms.uHorizon = shader.uniforms.uCarHorizon;
    shader.vertexShader =
      // Per car: health and state flags.
      'attribute vec2 aVehicleState;\nattribute vec4 aBuckle;\nattribute vec4 aDentZone;\n' +
      'attribute vec4 aDriver;\nvarying vec4 vDriver;\n' +
      // Doors and glass (vehicles-view.js): per vertex [door, hinge x, hinge z, pane + 1]; per car the four door
      // swings and the latest blow [along the side, side, door-pane levels, broken panes and lenses].
      'attribute vec4 aDoor;\nattribute vec4 aDoorOpen;\nattribute vec4 aCarHit;\n' +
      'varying vec4 vPanel;\nvarying vec3 vFinish;\nvarying vec3 vCabin;\nvarying vec3 vCarEye;\nvarying vec4 vCarSeed;\nvarying float vLampDamage;\nvarying vec4 vGlassHit;\n' +
      BIKE_PARTS + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <color_vertex>',
      `
      float aFinish=floor(aBuckle.w*127.0+0.5);
      // The paint colour in ten bits a channel; the car's own seed and its age (0 new, 1 old) travel below them.
      #ifdef USE_INSTANCING_COLOR
        vec3 carTint=floor(instanceColor*1024.0)/1024.0;
        float carOwn=fract(instanceColor.x*1024.0), carAge=fract(instanceColor.y*1024.0);
      #else
        vec3 carTint=vec3(1.0);
        float carOwn=.37, carAge=.25;
      #endif
      float flags=floor(aVehicleState.y*255.0+0.5);
      float running=mod(flags,2.0);
      float braking=mod(floor(flags*.5),2.0);
      float reverse=mod(floor(flags*.25),2.0);
      bool hasTrim=mod(floor(flags/${VEHICLE_TRIM.toFixed(1)}),2.0)>.5;
      bool roofGlass=mod(floor(flags/${VEHICLE_ROOF.toFixed(1)}),2.0)>.5;
      float driver=mod(floor(flags/${VEHICLE_DRIVER.toFixed(1)}),2.0);
      float burnt=mod(floor(flags/${VEHICLE_BURNT.toFixed(1)}),2.0);
      float burning=mod(floor(flags/${VEHICLE_FIRE.toFixed(1)}),2.0);
      // High nibble of the glass byte: a pair of bits per end. Left 1, right 2.
      float carLost=floor((aCarHit.w*255.0+.5)/16.0);
      float endLoss=position.z<0.0 ? mod(carLost,4.0) : floor(carLost*.25);
      float lamp=0.0;
      vLampDamage=0.0;
      if(aFinish>=4.0 && aFinish<=7.0) {
        if(aFinish==4.0) lamp=running;
        else if(aFinish==5.0) lamp=max(running*.27,braking);
        else if(aFinish==6.0) lamp=reverse;
        else lamp=braking;
        // The centre brake light survives a single torn-off corner. With
        // only panel damage available, fall back to the entire end.
        float panel=aFinish==4.0 ? aDentZone.x : aDentZone.y;
        bool lost=aFinish==7.0 ? endLoss>2.5 : (position.x<0.0 ? mod(endLoss,2.0)>.5 : endLoss>1.5);
        vLampDamage=endLoss<.5 ? panel : (lost ? 1.0 : 0.0);
        if(vLampDamage>.35 || burnt>.5) lamp=0.0;
      }
      // Door swing: the door this vertex hangs on (1-4 hinged, 5-8 sliding) and how far it is open.
      float carDoorId=floor(aDoor.x+.5);
      float carOpen=0.0;
      // A semi's trailer (id 9) swings about its kingpin (aDoor.z) by the hitch angle in aDoorOpen.w (.5 straight).
      float carHitch=carDoorId>8.5 && carDoorId<9.5 ? (aDoorOpen.w-.5)*2.2 : 0.0;
      if(carDoorId>.5 && carDoorId<8.5) {
        float slot=mod(carDoorId-1.0,4.0);
        carOpen=slot<.5 ? aDoorOpen.x : slot<1.5 ? aDoorOpen.y : slot<2.5 ? aDoorOpen.z : aDoorOpen.w;
      }
      float carSwing=carDoorId<4.5 ? sign(aDoor.y)*carOpen*1.18 : 0.0;
      // The latest blow: side 1 front, 2 rear, 3 left, 4 right, and where along that side it landed.
      float hitSide=floor(aCarHit.y*5.0+.5);
      float hitAlong=(aCarHit.x-.5)*10.0;
      float carPane=floor(aDoor.w+.5)-1.0;
      // Which pane a glass vertex belongs to and how hard that side was hit: windscreen and
      // backlight face along z, side glass along x. y keeps the pane's in-plane axis choice;
      // w is where a crack starts along the pane, when the blow landed on that side.
      vGlassHit=vec4(0.0,0.0,0.0,99.0);
      if(aFinish==2.0) {
        // A tagged pane knows its side: a windscreen that wraps round the corner stays a windscreen there.
        bool sidePane=carPane>1.5 || (carPane<-.5 && abs(normal.x)>.55);
        float hit=sidePane ? (normal.x<0.0 ? aDentZone.z : aDentZone.w) : (normal.z<0.0 ? aDentZone.x : aDentZone.y);
        hit=max(hit,.6*max(max(aDentZone.x,aDentZone.y),max(aDentZone.z,aDentZone.w))-.15);
        // Glass broken by gunfire or a thief: door windows by stage (cracked, crazed, gone), others whole or broken.
        if(carPane>-.5) {
          if(carPane>1.5 && carPane<5.5) {
            float stage=mod(floor(floor(aCarHit.z*255.0+.5)/pow(4.0,carPane-2.0)),4.0);
            hit=max(hit,stage<.5 ? 0.0 : stage<1.5 ? .45 : stage<2.5 ? .56 : 1.0);
          } else {
            float bit=carPane<.5 ? 0.0 : carPane<1.5 ? 1.0 : carPane<6.5 ? 2.0 : 3.0;
            if(mod(floor(floor(aCarHit.w*255.0+.5)/pow(2.0,bit)),2.0)>.5) hit=max(hit,carPane<.5 ? .62 : 1.0);
          }
        }
        float strike=99.0;
        if(!sidePane && hitSide>.5 && hitSide<1.5 && normal.z<0.0) strike=hitAlong;
        if(sidePane && hitSide>2.5 && (hitSide<3.5)==(normal.x<0.0)) strike=hitAlong;
        vGlassHit=vec4(hit,sidePane ? 1.0 : 0.0,normal.z<0.0 ? 1.0 : 0.0,strike);
      }
      bool stripe=aFinish==8.0;
      bool livery=aFinish==${LIVERY_FINISH.toFixed(1)};
      bool white=aFinish==${WHITE_FINISH.toFixed(1)};
      vFinish=vec3(stripe || livery || white ? 1.0 : aFinish,aVehicleState.x,lamp);
      vColor=vec4(color,1.0);
      // Paint: how far off a shut line (-1 to 1 across it, 1 clear of any), and the car's age. Lamps, grilles and
      // plates: the place on the part and its style (car-lens.js). Shapes without these keep their plain colours.
      bool detailed=aFinish>=4.0 && aFinish<=7.0 ? color.b>1.5 : aFinish>=${WHITE_FINISH.toFixed(1)} || (aFinish==1.0 && color.b>.999);
      vCabin=vFinish.x==1.0 ? vec3(detailed ? color.r : 1.0,1.0,carAge) : detailed ? color : vec3(0.0);
      if(detailed) vColor.rgb=white ? vec3(.8,.82,.83) : aFinish==4.0 ? vec3(.24,.28,.31) : aFinish==5.0 ? vec3(.33,.025,.034) :
        aFinish==6.0 ? vec3(.214,.229,.236) : aFinish==7.0 ? vec3(.185,.018,.026) : vec3(1.0);
      vCarEye=vec3(0.0);
      vCarSeed=vec4(carOwn,driver,burnt,burning);
      vDriver=aDriver;
      if(aFinish==${MIRROR_FINISH.toFixed(1)}) {
        vFinish.x=2.0;
        vCabin=vec3(0.0,0.0,-1.0);
      }
      else if(aFinish==2.0) {
        // Glass vertices carry the cabin layout; the tint is fixed here.
        vCabin=color;
        vColor.rgb=vec3(.035,.045,.06);
        #ifdef USE_INSTANCING
          vCarEye=(inverse(modelMatrix*instanceMatrix)*vec4(cameraPosition,1.0)).xyz;
        #else
          vCarEye=(inverse(modelMatrix)*vec4(cameraPosition,1.0)).xyz;
        #endif
      }
      #ifdef USE_INSTANCING_COLOR
        if(aFinish==10.0) {
          vColor.rgb=roofGlass ? color.rgb*aVehicleState.x : carTint;
          vFinish.x=roofGlass ? 2.0 : 1.0;
          if(!roofGlass) vCabin=vec3(1.0,1.0,carAge);
        }
        else if(stripe && !hasTrim) vColor.rgb=carTint;
        else vColor.rgb *= aFinish==1.0 ? carTint : vec3(aVehicleState.x);
      #endif`
    );
    shader.vertexShader = shader.vertexShader.replace(
      '#include <beginnormal_vertex>',
      `#include <beginnormal_vertex>
      if(carOpen>0.0 && carDoorId<4.5) {
        float cs=cos(carSwing), sn=sin(carSwing);
        objectNormal.xz=vec2(cs*objectNormal.x+sn*objectNormal.z,-sn*objectNormal.x+cs*objectNormal.z);
      }
      if(carHitch!=0.0) {
        float cs=cos(carHitch), sn=sin(carHitch);
        objectNormal.xz=vec2(cs*objectNormal.x+sn*objectNormal.z,-sn*objectNormal.x+cs*objectNormal.z);
      }
      if(carDoorId>9.5) objectNormal=bikePart(objectNormal,carDoorId,0.0);`
    );
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      // A dent is deepest where the blow landed and eases off along that side.
      float endFocus=1.0, sideFocus=1.0;
      bool endHit=hitSide>.5 && hitSide<2.5 && (hitSide<1.5)==(position.z<0.0);
      // A buckled corner stays folded there even after a later scrape elsewhere.
      float torn=endLoss==1.0 ? -1.0 : endLoss==2.0 ? 1.0 : 0.0;
      if(endHit || torn!=0.0) {
        float centre=torn!=0.0 && (!endHit || hitAlong*torn<.25) ? torn*.62 : hitAlong;
        float dx=(position.x-centre)/.7;
        endFocus=mix(.45,1.35,exp(-dx*dx));
      }
      if(hitSide>2.5 && (hitSide<3.5)==(position.x<0.0)) {
        float dz=position.z-hitAlong;
        sideFocus=mix(.35,1.4,exp(-dz*dz));
      }
      float frontRear = aBuckle.z * (position.z<0.0 ? aDentZone.x : aDentZone.y) * endFocus;
      float side = aBuckle.x * (position.x<0.0 ? aDentZone.z : aDentZone.w) * sideFocus;
      float stress=max(abs(frontRear),abs(side));
      transformed.x -= .194 * side;
      transformed.z -= .324 * frontRear;
      transformed.y += .142 * abs(frontRear) * aBuckle.y - .075 * abs(side);
      if(stress>0.0) {
        float rib=sin(9.6*position.x+11.0*position.z+2.0*position.y);
        transformed.y += .027*abs(frontRear)*rib;
        transformed.x += .041*side*rib;
      }
      // A heavy blow at either end tears the bumper cover off one clip, so it hangs and gapes.
      float endDent=position.z<0.0 ? aDentZone.x : aDentZone.y;
      float hang=smoothstep(.45,.9,endDent)*smoothstep(.8,.97,abs(aBuckle.z))*(1.0-smoothstep(.48,.7,position.y));
      if(hang>0.0) {
        float hinge=torn!=0.0 ? torn : (fract(vCarSeed.x*5.3)>.5 ? 1.0 : -1.0);
        float lean=clamp(.5+.6*hinge*position.x,0.0,1.0);
        transformed.y-=min(hang*(.04+.24*lean),max(position.y-.035,0.0));
        transformed.z+=sign(position.z)*hang*.08*lean;
        stress=max(stress,hang*.6);
      }
      vPanel=vec4(position,stress);
      if(aFinish==9.0 && !hasTrim) transformed=vec3(0.0);
      // Doors swing about their front hinge line; sliding doors step out, then run back along the body.
      if(carOpen>0.0) {
        if(carDoorId<4.5) {
          vec2 arm=transformed.xz-aDoor.yz;
          float cs=cos(carSwing), sn=sin(carSwing);
          transformed.xz=aDoor.yz+vec2(cs*arm.x+sn*arm.y,-sn*arm.x+cs*arm.y);
        } else {
          transformed.x+=aDoor.y*smoothstep(0.0,.2,carOpen);
          transformed.z+=aDoor.z*smoothstep(.12,1.0,carOpen);
        }
        // An open door's window looks into the cabin from where it now stands.
        if(aFinish==2.0) vPanel.xyz=transformed;
      }
      if(carHitch!=0.0) {
        vec2 arm=transformed.xz-vec2(0.0,aDoor.z);
        float cs=cos(carHitch), sn=sin(carHitch);
        transformed.xz=vec2(0.0,aDoor.z)+vec2(cs*arm.x+sn*arm.y,-sn*arm.x+cs*arm.y);
      }
      if(carDoorId>9.5) transformed=bikePart(transformed,carDoorId,1.0);`
    );
    shader.fragmentShader = 'varying vec4 vDriver;\nvarying vec4 vPanel;\nvarying vec3 vFinish;\nvarying vec3 vCabin;\nvarying vec3 vCarEye;\nvarying vec4 vCarSeed;\nvarying float vLampDamage;\nvarying vec4 vGlassHit;\n' +
      'uniform float uShowroom, uFinishCloud, uFinishWetness, uFinishNight;\nuniform vec3 uZenith;\nuniform vec3 uHorizon;\n' +
      MAT_PBR_GLSL + matEnvironmentGLSL() + ENV_GLSL + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
      // Crushed panels ripple: bent normals break up the reflections across a dent.
      // Accordion creases run across the crushed metal: a height field bump-mapped from screen derivatives.
      {
        float crush=smoothstep(.22,.8,vPanel.w);
        // Panel edges roll into their shut lines.
        float seamPx=fwidth(vCabin.x);
        float roll=vFinish.x==1.0 ? 1.0-smoothstep(.05,.13,seamPx) : 0.0;
        float crease=roll*.0022*smoothstep(.1,.55,abs(vCabin.x))+crush*.011*sin(vPanel.z*19.0+2.2*sin(vPanel.x*3.7+vPanel.y*4.3))*(.6+.4*sin(vPanel.y*23.0+vPanel.x*7.0));
        vec3 sx=dFdx(-vViewPosition), sy=dFdy(-vViewPosition);
        vec3 r1=cross(sy,normal), r2=cross(normal,sx);
        float det=dot(sx,r1);
        if((crush>0.0 || roll>0.0) && abs(det)>1e-12) normal=normalize(abs(det)*normal-sign(det)*(dFdx(crease)*r1+dFdy(crease)*r2));
      }`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
      // Road film collects along the sills and behind the wheels; some cars are cleaner than others.
      float carGrime=0.0, partMirror=0.0, partGlow=1.0;
      float carCls=vFinish.x, partPx=length(fwidth(vPanel.xyz))*.7;
      if(carCls>=4.0 && vCabin.z>.5 && carCls!=9.0) {
        // Lamps and grilles are looked into: the place seen lies behind the lens, along the line of sight.
        vec3 P1=dFdx(-vViewPosition), P2=dFdy(-vViewPosition), N=normalize(vNormal), toEye=normalize(vViewPosition);
        vec2 u1=dFdx(vCabin.xy), u2=dFdy(vCabin.xy);
        vec3 r1=cross(P2,N), r2=cross(N,P1);
        float det=dot(P1,r1), square=max(abs(dot(N,toEye)),.3);
        vec2 slope=abs(det)>1e-12 ? vec2(dot(r1*u1.x+r2*u2.x,toEye),dot(r1*u1.y+r2*u2.y,toEye))/det/square : vec2(0.0);
        slope=clamp(slope,vec2(-1.5),vec2(1.5))*(gl_FrontFacing ? 1.0 : -1.0);
        float code=floor(vCabin.z+.5)-2.0, style=mod(code,8.0);
        vec2 size=vec2(mod(floor(code/8.0),64.0),floor(code/512.0))*.01;
        if(carCls==${PLATE_FINISH.toFixed(1)}) diffuseColor.rgb=carPlate(vCabin.xy,vCarSeed.x,partPx);
        else if(carCls==${GRILLE_FINISH.toFixed(1)}) carGrille(vCabin.xy-slope*.004,vCabin.xy-slope*.05,size,style,partPx,diffuseColor.rgb,partMirror);
        else {
          vec2 p=vCabin.xy-slope*(carCls==4.0 ? .03 : .014);
          // The rim of the lens stays where it is.
          p=mix(p,vCabin.xy,smoothstep(-.012,0.0,carRect(vCabin.xy,size)));
          carLamp(p,size,style,carCls,vFinish.z,partPx,diffuseColor.rgb,partMirror,partGlow);
        }
        diffuseColor.rgb*=vFinish.y;
      }
      if((carCls==1.0 || carCls==0.0 || carCls>=${GRILLE_FINISH.toFixed(1)}) && uShowroom<.5) {
        float age=carCls==1.0 ? vCabin.z : .3;
        float amount=.08+.4*fract(vCarSeed.x*7.31)+.3*age;
        float low=1.0-smoothstep(.1,.62,vPanel.y);
        float film=carNoise(vPanel.xyz*vec3(7.0,13.0,6.0));
        carGrime=clamp(amount*low*(.45+.7*film)+.05*amount,0.0,.8);
        if(carCls==1.0 && age>.45) {
          // Old clearcoat goes chalky on the panels the sun reaches, and the sills rust from the inside out.
          float top=smoothstep(.45,.9,inverseTransformDirection(normalize(vNormal),viewMatrix).y);
          float worn=smoothstep(.45,1.0,age)*top*(.35+.65*smoothstep(.35,.75,carNoise(vPanel.xyz*vec3(1.9,1.0,1.4)+vCarSeed.x*31.0)));
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.3,.5,.2)))*.8+.09,worn*.45);
          carGrime=max(carGrime,worn*.7);
          float bite=carNoise(vPanel.xyz*vec3(17.0,23.0,19.0)+vCarSeed.x*47.0)*.6+carNoise(vPanel.zyx*vec3(41.0,53.0,37.0))*.4;
          float rust=smoothstep(.6,.72,bite+.5*(age-.8))*(1.0-smoothstep(.24,.46,vPanel.y+.1*bite))*smoothstep(.62,.8,age);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.13,.05,.022)*(.6+.8*bite),rust);
          carGrime=max(carGrime,rust*.95);
        }
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.15,.132,.108),carGrime*(carCls==1.0 ? .5 : .4));
      }
      if(carCls==1.0) {
        // Shut lines: a dark gap 4.5 mm wide, fading to its share of a pixel in the distance.
        float seamW=max(fwidth(vCabin.x),1e-4);
        float gap=clamp((.16+.5*seamW-abs(vCabin.x))/seamW,0.0,1.0)*min(1.0,.32/seamW);
        diffuseColor.rgb*=1.0-.94*gap;
        carGrime=max(carGrime,gap);
      }
      // Fire: scorch spreads back from the engine bay while burning; a burnt shell is bare,
      // blistered metal in black, rust and grey ash.
      float broad=carNoise(vPanel.xyz*vec3(1.3,1.7,1.1)+vCarSeed.x*9.0);
      float fine=carNoise(vPanel.zxy*vec3(4.3,6.1,3.7));
      float carChar=vCarSeed.z>.5 ? 1.0 : vCarSeed.w>.5 ? .9*(1.0-smoothstep(-1.9,.2,vPanel.z+.9*(broad-.5))) : 0.0;
      if(carChar>0.0 && uShowroom<.5) {
        // Soot over everything, burnt paint gone to powdery grey on the flanks, rusting bare steel on top.
        float top=smoothstep(.72,1.05,vPanel.y);
        vec3 burnt=mix(vec3(.03,.029,.027),vec3(.2,.19,.175),smoothstep(.5,.78,broad*.65+fine*.35)*(1.0-.6*top));
        burnt=mix(burnt,vec3(.19,.09,.045),clamp(smoothstep(.45,.75,broad)*top*.85+smoothstep(.72,.92,fine)*.2,0.0,1.0));
        diffuseColor.rgb=mix(diffuseColor.rgb,burnt,carChar);
        carGrime=max(carGrime,carChar);
      }`
      )
      .replace(
        '#include <lights_phong_fragment>',
        `
      #include <lights_phong_fragment>
      float carClass=vFinish.x;
      bool carLens=carClass>=4.0 && carClass<=7.0;
      // A hard clearcoat glint from the sun, crisp highlights on glass and chrome, soft sheen on plastics.
      float carSpec=carClass==0.0 ? .09 : carClass==1.0 ? .9 : carClass==2.0 ? 1.6 : carClass==3.0 ? 1.5 : carLens ? 1.3 : .3;
      material.specularShininess=carClass==0.0 ? 14.0 : carClass==1.0 ? 140.0 : carClass==2.0 ? 1500.0 : carClass==3.0 ? 260.0 : carLens ? 160.0 : 40.0;
      material.specularStrength*=carSpec*vFinish.y*(1.0-.75*carGrime);
    `
      )
      .replace(
        '#include <envmap_fragment>',
        `
      #include <envmap_fragment>
      vec3 eye=normalize(vViewPosition);
      vec3 view=inverseTransformDirection(eye,viewMatrix);
      vec3 ray=inverseTransformDirection(reflect(-eye,normal),viewMatrix);
      float carDist=length(vViewPosition);
      float carPx=length(fwidth(vPanel.xyz));
      vec3 point=cameraPosition-view*carDist;
      // A smoothed normal can point away from a face that is plainly in view; that must not turn it into a mirror.
      float facing=clamp(max(dot(normal,eye),.55*abs(dot(normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition))),eye))),0.0,1.0);
      float grazing=pow(1.0-facing,5.0);
      float cls=vFinish.x;
      bool lens=cls>=4.0 && cls<=7.0;
      float wet=uFinishWetness*(1.0-uShowroom);
      float blur=cls==1.0 ? .07 : cls==2.0 ? .02 : cls==3.0 ? .035 : lens ? .025 : .3;
      blur=blur*(1.0-.6*wet)+carGrime*.25;
      // Outdoors the analytic street goes through the lighting pass's environment probe when one is registered.
      vec3 env=uShowroom>.5 ? carStudio(ray) : matEnvironment(ray,clamp(blur*1.6,0.0,1.0),carSky(ray,point,blur,uFinishNight,uFinishCloud));
      float fresnel=.04+.96*grazing*(1.0-blur*1.5);
      if(cls==1.0) {
        // Clearcoat over a solid or metallic base. Metallics tint their own reflection and darken off-axis.
        float metal=fract(vCarSeed.x*3.7)>.36 && carChar<.5 ? 1.0 : 0.0;
        vec3 base=vColor.rgb;
        outgoingLight*=.70+.30*smoothstep(.146,.68,vPanel.y);
        outgoingLight*=1.0-metal*.28*(1.0-facing);
        outgoingLight+=env*clamp(base*1.7,0.0,1.0)*metal*.16*facing*(1.0-carGrime);
        if(metal>.5 && carDist<13.0 && uShowroom<.5) {
          // Metallic flake: a fine shimmer around the sun's highlight, fading out before it can alias.
          vec3 cell=floor(vPanel.xyz*420.0);
          float flake=fract(sin(dot(cell,vec3(127.1,311.7,74.7)))*43758.5453);
          vec3 tilt=normalize(normal+.22*(vec3(fract(flake*13.1),fract(flake*7.7),fract(flake*3.3))-.5));
          #if NUM_DIR_LIGHTS > 0
            float glint=pow(max(dot(tilt,normalize(directionalLights[0].direction+eye)),0.0),160.0);
            outgoingLight+=directionalLights[0].color*base*glint*step(.6,flake)*.45*(1.0-smoothstep(5.5,13.0,carDist));
          #endif
        }
        // Real clearcoat mirrors 4-5 percent face on; more, with the zenith's full blue, turned red roofs pink.
        float coat=(.04+.96*grazing)*(1.0+.6*wet)*(1.0-.7*carGrime)*(1.0-carChar)*vFinish.y;
        env=mix(env,vec3(dot(env,vec3(.2126,.7152,.0722)))*vec3(1.04,1.0,.94),.5)*1.1;
        outgoingLight=mix(outgoingLight,env,clamp(coat,0.0,1.0));
      } else if(cls==2.0) {
        // Glass: reflections over the cabin, with the street visible through the far windows.
        float light=mix(.012,.5,carDay())*(1.0-uShowroom*.3)+uShowroom*.18;
        vec3 inside=vec3(.012,.014,.017)*light*4.0;
        float hw=floor(vCabin.z+1e-4)/100.0;
        float transmit=.74;
        if(hw>.3 && carDist<70.0) {
          vec3 seen=uShowroom>.5 ? carStudio(-view) : matEnvironment(-view,.1,carSky(-view,point,.06,uFinishNight,uFinishCloud));
          float clear;
          inside=carCabin(vPanel.xyz,vCarEye,vCabin,vCarSeed.y,seen*.62,light,vCarSeed.x,clear);
          float c=fract(vCabin.z+1e-4)/.4;
          if(c>.7 && c<1.05 && vPanel.z>vCabin.x+.45) transmit=.3;
          inside=mix(inside,vec3(.01,.012,.014)*light,smoothstep(45.0,70.0,carDist));
        }
        if(vCabin.z<0.0) {
          inside=env*.8; // door mirror
          transmit=1.0;
        }
        float reflectGlass=.85*vFinish.y;
        if(vCabin.z>=0.0 && uShowroom<.5 && (vGlassHit.x>.2 || carChar>.5)) {
          // Damage: a laminated windscreen crazes into a spider web round the strike and stays put;
          // toughened side and rear glass crumbles out of the frame. Fire takes every pane.
          vec2 pane=vGlassHit.y>.5 ? vPanel.zy : vPanel.xy;
          float seat=floor(vCabin.z+1e-4)>30.0 ? fract(vCabin.z+1e-4)/.4 : .5;
          vec2 strike=vec2((fract(vCarSeed.x*11.3)-.5)*.9,seat+.5+.25*fract(vCarSeed.x*5.9));
          if(vGlassHit.y>.5) strike.x=vCabin.x+.2+fract(vCarSeed.x*17.1)*.6;
          if(vGlassHit.w<50.0) strike.x=vGlassHit.w;
          bool tempered=vGlassHit.y>.5 || vGlassHit.z<.5;
          bool gone=carChar>.5 || (tempered && vGlassHit.x>.62);
          float web=0.0, frost=0.0;
          if(!tempered && !gone) {
            // A bumper corner can be wider than the windscreen. Keep the star
            // inside the pane, allowing for its slope in the projected y axis.
            float reach=hw>.3 ? .7*hw : .5;
            strike.x=clamp(strike.x,-reach,reach);
            vec2 d=(pane-strike)*vec2(1.0,1.7);
            float r=max(length(d),1e-4);
            float spokes=16.0;
            float a=atan(d.y,d.x)/6.283185*spokes;
            float id=floor(a), f=fract(a)-.5;
            float seed=vCarSeed.x*31.0;
            float run=.07+(.2+.86*step(.69,carHash(vec3(id,seed,1.0))))*smoothstep(.2,.8,vGlassHit.x);
            // Vary direction by spoke, then kink it at irregular short
            // segments. The offset is in metres so long cracks stay narrow.
            float stepAt=r*28.0+carHash(vec3(id,seed,2.0));
            vec3 key=vec3(id,floor(stepAt),seed);
            float kink=mix(carHash(key),carHash(key+vec3(0.0,1.0,0.0)),fract(stepAt))-.5;
            float ray=(f+.58*(carHash(vec3(id,seed,3.0))-.5))*6.283185/spokes*r;
            float offset=ray+kink*min(.013,r*.1);
            float lineW=clamp(carPx*.38,.0011,.005);
            web=(1.0-smoothstep(.0,lineW*1.45,abs(offset)))*(1.0-smoothstep(run*.8,run,r));
            for(int k=0;k<4;k++) {
              float R=.023+.012*float(k)*float(k+1);
              float rr=r*cos(f*6.283185/spokes)*(1.0+.26*(carHash(vec3(id,float(k),seed))-.5));
              web=max(web,.73*(1.0-smoothstep(.0,lineW*1.2,abs(rr-R)))*step(R,run));
            }
            frost=(1.0-smoothstep(.005,.034,r))*smoothstep(.25,.5,vGlassHit.x);
          } else if(!gone) {
            float r=length(pane-strike);
            // Toughened glass never spider-webs: it crazes into a mesh of small cubes, then drops out.
            vec2 g=pane*42.0, cell=floor(g);
            float near=9.0, next=9.0;
            for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++) {
              vec2 c=cell+vec2(i,j);
              vec2 o=c+vec2(carHash(vec3(c,3.0)),carHash(vec3(c,7.0)))-g;
              float q=dot(o,o);
              if(q<near) { next=near; near=q; } else if(q<next) next=q;
            }
            float edge=1.0-smoothstep(.0,.06+carPx*30.0,sqrt(next)-sqrt(near));
            web=edge*smoothstep(.38,.55,vGlassHit.x)*(1.0-smoothstep(.0,1.2,r)*.6);
            frost=0.0;
          }
          if(gone) {
            // An empty frame: a ragged rim of crumbs, then straight into the cabin.
            float rim=carHash(vec3(pane*40.0,2.0));
            inside=carChar>.5 ? vec3(.012,.01,.009) : inside;
            transmit=1.0;
            reflectGlass*=step(.93,rim)*.4;
            outgoingLight*=.2;
          } else {
            vec3 crack=vec3(.6,.63,.65)*mix(.12,.9,carDay())+env*.2;
            float broken=clamp(web*.8+frost*.85,0.0,1.0);
            inside=mix(inside,crack,broken);
            transmit=mix(transmit,1.0,broken);
            reflectGlass*=1.0-.5*broken;
          }
        }
        outgoingLight=outgoingLight*(1.0-fresnel)+inside*transmit*(1.0-fresnel)+env*fresnel*reflectGlass;
      } else if(cls==3.0) {
        outgoingLight=outgoingLight*.3+env*vColor.rgb*1.55*(.8+.2*grazing);
      } else if(lens) {
        // Clear lenses over a silvered reflector; red lenses keep their colour under the reflection.
        float smash=smoothstep(.3,.45,vLampDamage)*(1.0-uShowroom);
        smash=max(smash,carChar);
        if(vCabin.z>.5) {
          // Silver behind the lens gathers light from all round.
          vec3 round=mix(uCarHorizon,uCarZenith,.35)*.55+env*.45;
          outgoingLight+=round*(cls==5.0 || cls==7.0 ? vec3(.9,.1,.09) : vec3(.95,.97,1.0))*partMirror*(1.0-uFinishNight*.6)*(1.0-smash);
        } else if(cls==4.0 || cls==6.0) outgoingLight+=env*vColor.rgb*.9*(1.0-uFinishNight*.7)*(1.0-smash);
        outgoingLight=mix(outgoingLight,env,fresnel*(1.0-smash));
        if(smash>0.0) {
          // Broken lens: shards round a dark hole into the bare reflector bowl.
          vec2 cut=mat2(.87,.43,-.64,1.15)*vPanel.xy*77.0+vPanel.z*13.0;
          float shard=carHash(vec3(floor(cut),step(1.0,fract(cut.x)+fract(cut.y))));
          outgoingLight=mix(outgoingLight,shard>.62 ? outgoingLight*.45+env*(.07+.28*step(.94,shard)) : vec3(.023,.023,.026),smash);
        }
      } else if(cls==${GRILLE_FINISH.toFixed(1)}) {
        outgoingLight+=env*partMirror*(1.0-.7*carGrime);
      } else {
        outgoingLight=mix(outgoingLight,env,fresnel*(cls==9.0 ? .5 : .32));
      }
      // Directional scuffing follows the local crushed panels, so it remains
      // locked to the body when the vehicle moves, pitches or turns.
      if(vPanel.w>.018) {
        float crease=sin(8.2*vPanel.x+6.7*vPanel.z+6.9*vPanel.y);
        // Broken streaks of exposed primer along the drag direction. Stagger
        // each row so neighbouring scratches don't form a regular grid.
        float scrape=vPanel.y-.579+.024*crease-.063*vPanel.z;
        float row=floor(scrape*310.0);
        float along=(vPanel.x+.83*vPanel.z)*8.0+fract(row*.618);
        float chip=carHash(vec3(along,row,vCarSeed.x*16.0));
        float rub=smoothstep(.21,.88,vPanel.w+.14*crease)*(1.0-smoothstep(.006,.075,abs(scrape)));
        outgoingLight*=1.0-vPanel.w*(.328+.121*crease);
        if(vFinish.x==1.0) outgoingLight=mix(outgoingLight,vec3(.28,.26,.23)*mix(.08,1.0,carDay()),rub*mix(smoothstep(.42,.97,chip),.29,smoothstep(.005,.022,carPx)));
      }
      if(vFinish.z>0.0) {
        // Lit lamps: a hot core that clips white, falling to the lens colour at the rim.
        vec3 emission=vec3(1.18,.04,.025);
        if(vFinish.x==4.0) emission=vec3(2.35,2.28,2.05)*mix(.58,1.0,facing);
        if(vFinish.x==6.0) emission=vec3(1.85,1.88,1.92)*mix(.62,1.0,facing);
        if(vFinish.x==7.0) emission=vec3(2.05,.055,.03)*mix(.62,1.0,facing);
        if(vFinish.x==5.0) emission*=mix(.8,1.45,facing);
        outgoingLight+=vFinish.z*partGlow*emission*(1.0-smoothstep(.53,.88,vPanel.w));
      }
    `
      );
  };
  return material;
}
