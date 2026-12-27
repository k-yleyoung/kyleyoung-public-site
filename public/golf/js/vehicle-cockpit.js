import * as THREE from 'three';
import { VEHICLES } from './vehicle.js';
import { Mesher } from './vehicles-view.js';
import { CABIN_PART, HARD_RUBBER, bonnet, centreScreen, dashboard, driverHand, screenCase, steeringWheel, windshieldAndDoors } from './cabin-parts.js';
import { CAR_DRIVER_GLSL } from './car-driver.js';
import { buildRainWindshield } from './cockpit-rain.js';
import { ATLAS_W, ATLAS_H, FACE_H, GEARS, buildReadouts, paintReadouts } from './dash-cluster.js';

// Model coordinates match the exterior fleet. Each windshield is [lower Z, lower Y,
// header Z, header Y, lower half width, header half width]. All sizes are in metres.
const SEDAN = { ref: [4.5, 1.8, 1.47], eye: [-.40, 1.23, .125], glass: [-.98, .823, -.42, 1.398, .802, .646],
  hood: .689, speed: 120, revs: 7, theme: 'sedan' };
const COCKPITS = {
  car: SEDAN,
  police: { ...SEDAN, ref: [4.5, 1.8, 1.6], speed: 140, theme: 'service' },
  suv: { ref: [4.8, 1.95, 1.86], eye: [-.423, 1.506, .068], glass: [-1.151, 1.044, -.494, 1.710, .873, .768],
    hood: .882, speed: 120, revs: 7, theme: 'touring' },
  pickup: { ref: [5.7, 2, 1.94], eye: [-.425, 1.627, -.477], glass: [-1.40, 1.078, -.925, 1.815, .894, .771],
    hood: .882, speed: 120, revs: 6, theme: 'utility' },
  truck: { ref: [8, 2.45, 3.4], eye: [-.503, 2.350, -2.244], glass: [-3.276, 1.617, -2.815, 2.525, 1.025, .947],
    hood: 1.482, speed: 80, revs: 4, theme: 'utility', noMirror: true, wideWheel: true },
  coupe: { ref: [4.48, 1.88, 1.26], eye: [-.419, 1.059, .234], glass: [-.924, .716, -.229, 1.215, .768, .691],
    hood: .570, speed: 160, revs: 8, theme: 'sport' },
  rally: { ref: [4.08, 1.8, 1.49], eye: [-.401, 1.269, .005], glass: [-.920, .832, -.39, 1.408, .784, .732],
    hood: .632, speed: 140, revs: 8, theme: 'rally' },
  roadster: { ref: [4.02, 1.76, 1.30], eye: [-.392, 1.134, .271], glass: [-.938, .707, -.501, 1.221, .730, .635],
    hood: .550, speed: 140, revs: 8, theme: 'open', open: true },
};
const LONG_TRUCK = { ...COCKPITS.truck, ref: [15.2, 2.5, 4], eye: [-.504, 2.720, -4.960],
  glass: [-5.964, 1.904, -5.708, 2.836, 1.097, .989], hood: 1.652 };

const THEMES = {
  sedan: { vinyl: [.055, .057, .060], lower: [.09, .083, .075], accent: [.29, .22, .133], ink: '#f1ce9a', needle: 0xff8566 },
  service: { vinyl: [.050, .061, .073], lower: [.093, .101, .108], accent: [.17, .206, .231], ink: '#abd8f2', needle: 0xff7568 },
  touring: { vinyl: [.068, .076, .077], lower: [.098, .13, .113], accent: [.33, .296, .241], ink: '#cbe8d7', needle: 0x85f0ad },
  utility: { vinyl: [.064, .074, .091], lower: [.114, .121, .128], accent: [.24, .28, .313], ink: '#f0d499', needle: 0xffa651 },
  sport: { vinyl: [.051, .056, .070], lower: [.071, .074, .097], accent: [.29, .30, .33], ink: '#bee7ff', needle: 0xff704d },
  rally: { vinyl: [.069, .071, .081], lower: [.094, .100, .115], accent: [.23, .219, .20], ink: '#ffffc1', needle: 0xff8e39 },
  open: { vinyl: [.055, .058, .061], lower: [.158, .092, .064], accent: [.346, .258, .161], ink: '#ffe2a9', needle: 0xff794d },
};
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const safe = (value, fallback = 0) => Number.isFinite(value) ? value : fallback;

function definition(kind, dims) {
  if (!Object.hasOwn(COCKPITS, kind)) return null;
  const size = dims?.[kind] ?? VEHICLES[kind];
  const spec = kind === 'truck' && size.length > 11 ? LONG_TRUCK : COCKPITS[kind];
  return { spec, size, scale: [size.width / spec.ref[1], size.height / spec.ref[2], size.length / spec.ref[0]] };
}

/** Driver eye in the model's x-right, y-up, z-back space, already scaled to the actual vehicle. */
export function vehicleCockpitMount(kind, dims = VEHICLES) {
  const setup = definition(kind, dims);
  return setup ? setup.spec.eye.map((value, axis) => value * setup.scale[axis]) : null;
}

const SPEED_CENTER = [.264 * ATLAS_W, .476 * FACE_H];
const TACH_CENTER = [.738 * ATLAS_W, .476 * FACE_H];
const GAUGE_START = Math.PI * 1.22, GAUGE_SWEEP = Math.PI * 1.44;
const GAUGE_RADIUS = 132;
const GEAR_BANDS = [0, .16, .30, .52, .76, 1];

function drawDial(ctx, centre, max, step, units, ink, warning = false) {
  const [x, y] = centre, r = GAUGE_RADIUS;
  const point = (distance, angle) => [x + distance * Math.cos(angle), y - distance * Math.sin(angle)];
  const g = ctx.createRadialGradient(x, y, r * .32, x, y, r);
  g.addColorStop(0, '#1d2933');
  g.addColorStop(1, '#0a0e12');
  ctx.fillStyle = g;
  const bezel = ctx.createLinearGradient(x, y - r, x, y + r);
  bezel.addColorStop(0, '#a6b2b8');
  bezel.addColorStop(.34, '#59636b');
  bezel.addColorStop(.65, '#2b373e');
  bezel.addColorStop(1, '#748087');
  ctx.strokeStyle = bezel;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.lineCap = 'round';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (warning) {
    ctx.strokeStyle = '#bc4a39';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(x, y, r - 10, GAUGE_SWEEP * .80 - GAUGE_START, GAUGE_SWEEP - GAUGE_START);
    ctx.stroke();
  }
  const small = step / 4;
  for (let tick = 0; tick <= max + 1e-5; tick += small) {
    const major = Math.abs(tick / step - Math.round(tick / step)) < 1e-5;
    const a = GAUGE_START - GAUGE_SWEEP * tick / max;
    ctx.strokeStyle = warning && tick >= max * .80 ? '#f38d65' : major ? ink : '#71828a';
    ctx.lineWidth = major ? 3 : 1.8;
    ctx.beginPath();
    ctx.moveTo(...point(r - (major ? 26 : 19), a));
    ctx.lineTo(...point(r - 10, a));
    ctx.stroke();
    if (major) {
      ctx.font = '650 25px system-ui, sans-serif';
      ctx.fillStyle = ink;
      ctx.fillText(String(tick), ...point(r - 45, a));
    }
  }
  ctx.font = '600 17px system-ui, sans-serif';
  ctx.fillStyle = '#aab9bc';
  ctx.fillText(units, x, y + 82);
  ctx.fillStyle = '#606b71';
  ctx.beginPath();
  ctx.arc(x, y, 8, 0, 2 * Math.PI);
  ctx.fill();
}

function paintInstruments(spec, theme) {
  const canvas = globalThis.document?.createElement('canvas');
  if (!canvas) return null;
  canvas.width = ATLAS_W;
  canvas.height = ATLAS_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const board = ctx.createLinearGradient(0, 0, 0, FACE_H);
  board.addColorStop(0, '#293139');
  board.addColorStop(.32, '#151f26');
  board.addColorStop(1, '#080e12');
  ctx.fillStyle = board;
  ctx.fillRect(0, 0, ATLAS_W, FACE_H);
  ctx.strokeStyle = '#6d7880';
  ctx.lineWidth = 4;
  ctx.strokeRect(12, 12, ATLAS_W - 24, FACE_H - 24);
  drawDial(ctx, SPEED_CENTER, spec.speed, 20, 'MPH', theme.ink);
  drawDial(ctx, TACH_CENTER, spec.revs, 1, 'RPM ×1000', theme.ink, true);
  paintReadouts(ctx, theme.ink);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 2;
  return texture;
}

function gaugeNeedles(w, h, colour) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([-.14, -.027, 0, .88, -.016, 0, 1, 0, 0,
    -.14, -.027, 0, 1, 0, 0, -.14, .027, 0], 3));
  const material = new THREE.MeshBasicMaterial({ color: colour, toneMapped: false, side: THREE.DoubleSide });
  const needles = new THREE.InstancedMesh(geometry, material, 2);
  needles.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  needles.frustumCulled = false;
  const mat = new THREE.Matrix4();
  const radius = w * (GAUGE_RADIUS - 29) / ATLAS_W;
  const mark = (i, centre, fraction) => {
    const angle = GAUGE_START - GAUGE_SWEEP * fraction;
    const c = Math.cos(angle) * radius, s = Math.sin(angle) * radius;
    mat.set(c, -s, 0, (centre[0] / ATLAS_W - .5) * w, s, c, 0, (.5 - centre[1] / FACE_H) * h,
      0, 0, 1, .003, 0, 0, 0, 1);
    needles.setMatrixAt(i, mat);
  };
  return { mesh: needles, update(speed, revs) {
    mark(0, SPEED_CENTER, speed);
    mark(1, TACH_CENTER, revs);
    needles.instanceMatrix.needsUpdate = true;
  } };
}

/** Where the wheel sits before the driver, and how it leans. */
const WHEEL_LEAN = -.235;
const wheelAt = ({ eye: [x, y, z], wideWheel }) => [x, y - (wideWheel ? .401 : .371), z - .466];

/** All fixed trim with the driver's hands as one mesh; `aCabin` says what each vertex is and how it follows the wheel. */
function cabinMesh(m, spec) {
  const parts = [], mark = (kind, weight = 0) => { parts.push([m.p.length / 3, kind, weight]); };
  mark(CABIN_PART.TRIM);
  centreScreen(m, spec);
  mark(CABIN_PART.LIT);
  const lean = new THREE.Matrix4().makeRotationX(WHEEL_LEAN).setPosition(...wheelAt(spec));
  for (const side of [-1, 1]) {
    const hand = new Mesher(), from = m.p.length / 3, marks = [];
    driverHand(hand, spec, side, (kind, weight) => marks.push([hand.p.length / 3, kind, weight]));
    m.geometry(hand.build(), null, lean);
    const at = hand.p;
    for (const [end, kind, weight] of marks) parts.push([from + end, kind, typeof weight === 'function' ? (i) => { const k = (i - from) * 3; return side * weight(at[k], at[k + 1], at[k + 2]); } : side * weight]);
  }
  const g = m.build(), cabin = new Float32Array(m.p.length / 3 * 2);
  let from = 0;
  for (const [end, kind, weight] of parts) {
    for (let i = from; i < end; i++) { cabin[i * 2] = kind; cabin[i * 2 + 1] = typeof weight === 'function' ? weight(i) : weight; }
    from = end;
  }
  g.setAttribute('aCabin', new THREE.BufferAttribute(cabin, 2));
  return g;
}

/**
 * Trim: grained vinyl, a screen that shines by itself and hands that hold the wheel. The hood's paint is the same shader
 * with nothing but its colour, so a cabin brings one program for all its solid parts.
 */
function cabinPaint(spec) {
  const uniforms = { uGrip: { value: new THREE.Vector2() }, uWheelAt: { value: new THREE.Vector3(...wheelAt(spec)) }, uDriver: { value: new THREE.Vector2(.2, .7) }, uScreen: { value: 1 } };
  const material = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 18, specular: 0x343b41 }), paint = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 46, specular: 0x373d47 });
  material.onBeforeCompile = paint.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = `attribute vec2 aCabin;
      uniform vec2 uGrip;
      uniform vec3 uWheelAt;
      varying vec3 vCabinAt;
      varying float vCabinPart;
      // A hand goes round the wheel's axis; the forearm stretches from there to an elbow that stays put.
      vec3 cabinGrip(vec3 p) {
        float a = aCabin.y < 0.0 ? uGrip.x : uGrip.y;
        const float cl = ${Math.cos(WHEEL_LEAN).toFixed(6)}, sl = ${Math.sin(WHEEL_LEAN).toFixed(6)};
        vec3 q = vec3(p.x, cl * p.y + sl * p.z, cl * p.z - sl * p.y);
        q.xy = vec2(cos(a) * q.x - sin(a) * q.y, sin(a) * q.x + cos(a) * q.y);
        return mix(p, vec3(q.x, cl * q.y - sl * q.z, sl * q.y + cl * q.z), abs(aCabin.y));
      }
      ${shader.vertexShader}`
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n      if (aCabin.y != 0.0) objectNormal = cabinGrip(objectNormal);')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vCabinPart = aCabin.x;
      vCabinAt = position;
      if (aCabin.y != 0.0) transformed = cabinGrip(transformed - uWheelAt) + uWheelAt;`);
    shader.fragmentShader = `uniform vec2 uDriver;
      uniform float uScreen;
      varying vec3 vCabinAt;
      varying float vCabinPart;
      ${CAR_DRIVER_GLSL.slice(CAR_DRIVER_GLSL.indexOf('  vec3 driverSkin('), CAR_DRIVER_GLSL.indexOf('  vec3 driverFace('))}
      ${shader.fragmentShader}`
      .replace('#include <color_fragment>', `#include <color_fragment>
      float cabinPart = floor(vCabinPart + .5);
      if (cabinPart == ${CABIN_PART.SKIN.toFixed(1)}) diffuseColor.rgb *= driverSkin(uDriver.x);
      else if (cabinPart == ${CABIN_PART.SLEEVE.toFixed(1)}) {
        // Cloth: a fine weave and soft folds round the arm.
        float fold = sin(vCabinAt.z * 95.0 + 4.0 * sin(vCabinAt.y * 40.0)) * .5 + .5;
        diffuseColor.rgb *= driverShirt(uDriver.y) * (.8 + .25 * fold);
      } else if (cabinPart == 0.0) {
        // Moulded grain, fading before it can shimmer.
        vec3 g = vCabinAt * 620.0;
        float px = length(fwidth(vCabinAt)) * 620.0;
        float grain = sin(g.x + 1.7 * sin(g.z * .7)) * sin(g.y + g.z + 1.3 * sin(g.x * .6));
        diffuseColor.rgb *= 1.0 + .16 * grain * (1.0 - smoothstep(.8, 2.4, px));
      }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      if (cabinPart == ${CABIN_PART.LIT.toFixed(1)}) { totalEmissiveRadiance += diffuseColor.rgb * 1.5 * uScreen; diffuseColor.rgb *= .12; }`);
  };
  material.customProgramCacheKey = paint.customProgramCacheKey = () => 'cabin-trim';
  return { material, paint, uniforms };
}

/** How far a hand has gone round with the wheel: it holds on for a while, then lets go and takes a new grip. */
const REACH = 2;
const gripAt = (turn, lead) => turn - REACH * Math.round((turn - lead) / REACH);

function reflectiveFace(name, center, width, height) {
  const geometry = new THREE.PlaneGeometry(width, height);
  const uv = geometry.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i));
  const material = new THREE.MeshBasicMaterial({ color: 0x40586b, toneMapped: false });
  const face = new THREE.Mesh(geometry, material);
  face.name = name;
  face.position.fromArray(center);
  return face;
}

function rearMirror(m, spec, theme) {
  if (spec.noMirror) return null;
  const [x, y, z] = spec.eye;
  const mx = x + .138, my = y + (spec.open ? .059 : .152), mz = z - .772;
  const width = .213, height = .053;
  // The stalk angles back into the header. Its face uses the supplied rear-camera texture, reversed in U.
  m.beam([x + .138 * (z - spec.glass[2]) / .772, spec.glass[3] + .012, spec.glass[2] + .004], [mx, my + .021, mz - .012], .008, .011, theme.vinyl, 4);
  m.box(width + .018, height + .016, .026, mx, my, mz, HARD_RUBBER);
  return reflectiveFace('cockpit rear mirror', [mx, my, mz + .014], width, height);
}

function bindReflection(face, map, tint) {
  const next = map ?? null;
  const material = face.material;
  if (material.map !== next) {
    const changed = !!material.map !== !!next;
    material.map = next;
    material.color.setHex(next ? tint : 0x40586b);
    if (changed) material.needsUpdate = true;
  }
}

function engineRevs(mps, speedLimit, throttle, reverse, max) {
  const ratio = clamp(mps / speedLimit, 0, 1.03);
  const gear = reverse ? 0 : ratio > .76 ? 4 : ratio > .52 ? 3 : ratio > .30 ? 2 : ratio > .16 ? 1 : 0;
  const band = reverse ? clamp(mps / 8, 0, 1) : clamp((ratio - GEAR_BANDS[gear]) / (GEAR_BANDS[gear + 1] - GEAR_BANDS[gear]), 0, 1);
  return clamp((.82 + band * max * .58 + throttle * max * .27 + gear * .11) / max, .06, 1);
}

/** A single local driver's cabin. Add `group` to the foreground scene and apply the vehicle transform.
 * `update` accepts signed speed (m/s), wheel steer (radians) and paint, plus optional throttle and gear.
 * The view retains ownership of the render targets supplied to `setMirror` and `setDriverMirror`.
 */
export function buildVehicleCockpit(kind, dims = VEHICLES) {
  const setup = definition(kind, dims);
  if (!setup) return null;
  const { spec, size, scale } = setup;
  const theme = THEMES[spec.theme];
  const [ex, ey, ez] = spec.eye;
  const w = spec.wideWheel ? .420 : .390, h = w * FACE_H / ATLAS_W;
  const panelPoint = [ex + .010, ey - .228, ez - .673];
  const frame = new Mesher();
  const driverGlass = windshieldAndDoors(frame, spec, theme);
  dashboard(frame, spec, theme, [w, h], panelPoint);
  screenCase(frame, spec);
  const rear = rearMirror(frame, spec, theme);
  const side = reflectiveFace('cockpit driver-side mirror', driverGlass.center, driverGlass.width, driverGlass.height);
  side.visible = false;

  const group = new THREE.Group();
  group.name = `driver cockpit ${kind}`;
  const shell = new THREE.Group();
  shell.scale.set(...scale);
  group.add(shell);
  const { material: trim, paint: hoodPaint, uniforms: hands } = cabinPaint(spec);
  const cabin = new THREE.Mesh(cabinMesh(frame, spec), trim);
  cabin.name = 'cockpit trim';
  const hood = new THREE.Mesh(bonnet(spec), hoodPaint);
  hood.name = 'cockpit hood';
  shell.add(cabin, hood);
  if (rear) shell.add(rear);
  shell.add(side);
  const windshield = buildRainWindshield(spec.glass);
  shell.add(windshield.mesh);

  const wheelBase = new THREE.Group();
  wheelBase.position.set(...wheelAt(spec));
  wheelBase.rotation.x = WHEEL_LEAN;
  const wheel = new THREE.Mesh(steeringWheel(spec, theme), trim);
  wheel.name = 'cockpit steering wheel';
  wheelBase.add(wheel);
  shell.add(wheelBase);

  const gauges = new THREE.Group();
  gauges.name = 'cockpit instruments';
  gauges.position.set(...panelPoint);
  gauges.rotation.x = -.20;
  shell.add(gauges);
  const readouts = buildReadouts(w, h, size.health);
  const texture = paintInstruments(spec, theme);
  const faceMaterial = new THREE.MeshBasicMaterial({ map: texture, color: texture ? 0xffffff : 0x263038, alphaTest: .04, toneMapped: false });
  const backlight = { value: 0 };
  const instrumentTint = { value: new THREE.Color(theme.ink) };
  faceMaterial.onBeforeCompile = shader => {
    shader.uniforms.uCabinBacklight = backlight;
    shader.uniforms.uInstrumentTint = instrumentTint;
    shader.fragmentShader = 'uniform float uCabinBacklight; uniform vec3 uInstrumentTint;\n' + shader.fragmentShader.replace(
      '#include <map_fragment>', /* glsl */ `
        #include <map_fragment>
        vec3 instrument = diffuseColor.rgb;
        float luminous = smoothstep(0.08, 0.45, max(instrument.r, max(instrument.g, instrument.b)));
        vec3 lit = min(instrument * 1.08 + 0.075 * uInstrumentTint, vec3(1.0));
        diffuseColor.rgb = mix(instrument, mix(instrument * 0.27, lit, luminous), uCabinBacklight);
      `);
  };
  const panel = new THREE.Mesh(readouts.geometry, faceMaterial);
  panel.name = 'cockpit instrument atlas';
  const needles = gaugeNeedles(w, h, theme.needle);
  needles.mesh.name = 'cockpit needles';
  const daylightNeedle = needles.mesh.material.color.clone();
  const litNeedle = daylightNeedle.clone().lerp(new THREE.Color(0xffe8cf), .2);
  gauges.add(panel, needles.mesh);

  const parts = [cabin, hood, wheel, panel, needles.mesh, rear, side].filter(Boolean);
  const matteWhite = new THREE.Color(0xffffff);
  let lastPaint = -1, disposed = false, lastTime = NaN;
  function update(v, telemetry = {}) {
    if (disposed) return;
    windshield.update(telemetry, v?.speed);
    const darkness = THREE.MathUtils.smoothstep(safe(telemetry.night), .07, .91);
    backlight.value = Math.max(darkness, telemetry.headlights ? .22 : 0);
    needles.mesh.material.color.copy(daylightNeedle).lerp(litNeedle, backlight.value);
    const speed = safe(v?.speed);
    const throttle = clamp(safe(telemetry?.throttle), -1, 1);
    const steered = clamp(safe(v?.steer) / Math.max(.01, safe(size.maxSteer, .52)), -1, 1);
    wheel.rotation.z = steered ? -steered * (spec.wideWheel ? 1.70 : 1.54) * Math.PI : 0;
    // Hands follow the wheel, each letting go in turn on a long one.
    const since = safe(telemetry.time) - lastTime, ease = since >= 0 && since < .3 ? 1 - Math.exp(-since * 14) : 1, grip = hands.uGrip.value;
    lastTime = safe(telemetry.time);
    grip.x += (gripAt(wheel.rotation.z, .25) - grip.x) * ease;
    grip.y += (gripAt(wheel.rotation.z, -.25) - grip.y) * ease;
    if (telemetry.look) hands.uDriver.value.set((telemetry.look[0] % 6) / 5, (telemetry.look[1] % 10) / 10);
    hands.uScreen.value = 1 - .72 * darkness;
    const fallbackGear = speed < -.30 || (Math.abs(speed) < .20 && throttle < -.12) ? 'R' : 'D';
    const shownGear = String(v?.driveGear ?? telemetry?.gear ?? fallbackGear).charAt(0).toUpperCase();
    const gear = shownGear && GEARS.includes(shownGear) ? shownGear : fallbackGear;
    const mph = clamp(Math.abs(speed) * 2.236936, 0, 999);
    readouts.update(v, telemetry, Math.round(mph), gear);
    const load = speed * throttle < -.15 || telemetry?.braking ? 0 : Math.abs(throttle);
    needles.update(clamp(mph / spec.speed, 0, 1), v?.wrecked ? 0 : v?.engineRate ?? engineRevs(Math.abs(speed), size.topSpeed || 40, load, gear === 'R', spec.revs));
    const paint = kind === 'police' ? 0x30343a : safe(v?.colour, 0x9ba6b0);
    if (paint !== lastPaint) {
      hoodPaint.color.setHex(paint);
      if (kind === 'truck') hoodPaint.color.lerp(matteWhite, .4);
      lastPaint = paint;
    }
  }
  update(null);

  return {
    group, update, hasMirror: Boolean(rear), driverMirrorMount: driverGlass.center.map((n, axis) => n * scale[axis]),
    setMirror(map) {
      if (!rear || disposed) return false;
      bindReflection(rear, map, 0xf5f8ff);
      return true;
    },
    setDriverMirror(map) {
      if (disposed) return false;
      side.visible = !!map;
      bindReflection(side, map, 0xeef5ff);
      return true;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      windshield.dispose();
      group.removeFromParent();
      for (const mesh of parts) mesh.geometry.dispose();
      for (const material of new Set(parts.map(mesh => mesh.material))) material.dispose();
      needles.mesh.dispose();
      texture?.dispose();
    },
  };
}
