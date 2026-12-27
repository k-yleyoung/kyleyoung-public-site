// Draws the trains: one instanced draw per car type and level of detail, trucks and turning wheelsets near the
// camera, couplers that meet between cars, containers, lights, and the engineer's cab. Nothing is allocated per
// frame; a 100-car train is about a dozen draw calls.
import * as THREE from 'three';
import {
  bodyGeometry, VARIANTS, truckGeometry, wheelsetGeometry, couplerGeometry, containerGeometry, eotGeometry,
  cabInteriorGeometry,
} from './train-geometry.js';
import { CAR } from './train-consist.js';
import { liveryAtlas, liveryPieces, wearOf, markSpot, locoPlate, ATLAS, SKIN_W, SKIN_H, SKIN_COLS, MARK_W, MARK_H, MARK_COLS, MARK_TOP } from './train-livery.js';

const NEAR = 160; // full detail: trucks, wheels, couplers
const FAR = 1700; // beyond this nothing is drawn
const GLOWS = 64;

/**
 * Lambert with vertex colours whose alpha is a tint mask: 1 takes the instance colour (the car's paint), 0 keeps
 * the painted colour (frames, trucks, glass, safety yellow).
 */
export function trainMaterial() {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <color_vertex>', `
#if defined( USE_COLOR_ALPHA )
  vColor = vec4( color.rgb, 1.0 );
  #ifdef USE_INSTANCING_COLOR
    vColor.rgb *= mix( vec3( 1.0 ), instanceColor.rgb, color.a );
  #endif
#else
  #include <color_vertex>
#endif`);
  };
  material.customProgramCacheKey = () => 'train-tint';
  return material;
}

/**
 * The car-body material: trainMaterial plus the livery atlas (train-livery.js) on the side faces. Per instance,
 * aSkin = (right + 64 * left skin tile or -1, mark plate or -1, paint fade, car length) and aSkin2 = (side height
 * (negative: measured from y 0, not the 0.85 m side sill), mark foot height, mark width (negative: centre in the car's
 * own frame, else from the viewer's left), mark centre).
 */
export function skinMaterial(atlas) {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  const f = (v) => v.toFixed(1);
  material.onBeforeCompile = (shader) => {
    shader.uniforms.trainAtlas = { value: atlas };
    shader.vertexShader = `attribute vec4 aSkin;
attribute vec4 aSkin2;
varying vec2 vSkinUv;
varying vec2 vMarkUv;
varying vec2 vMarkAt;
varying float vInk;
` + shader.vertexShader.replace('#include <color_vertex>', `
#if defined( USE_COLOR_ALPHA )
  vColor = vec4( color.rgb, 1.0 );
  vInk = 0.0;
  #ifdef USE_INSTANCING_COLOR
    float lum = dot( instanceColor.rgb, vec3( 0.2126, 0.7152, 0.0722 ) );
    vec3 paint = mix( instanceColor.rgb, vec3( lum * 1.18 + 0.07 ), aSkin.z );
    vColor.rgb *= mix( vec3( 1.0 ), paint, color.a );
    vInk = lum;
  #endif
#else
  #include <color_vertex>
#endif
  vSkinUv = vec2( -1.0 );
  vMarkUv = vec2( -1.0 );
  vMarkAt = vec2( -1.0 );
  float sideOf = abs( normal.x ) > 0.6 ? sign( normal.x ) : 0.0;
  if ( sideOf != 0.0 && aSkin.w > 0.0 ) {
    float along = -position.z;
    float u = sideOf > 0.0 ? along : -along;
    float base = aSkin2.x < 0.0 ? 0.0 : 0.85;
    float vc = clamp( ( position.y - base ) / max( 0.5, abs( aSkin2.x ) - base ), 0.0, 1.0 );
    if ( aSkin.x >= 0.0 ) {
      float tile = sideOf > 0.0 ? mod( aSkin.x, 64.0 ) : floor( aSkin.x / 64.0 );
      float col = mod( tile, ${f(SKIN_COLS)} ), row = floor( tile / ${f(SKIN_COLS)} );
      vSkinUv = vec2( ( col + u / aSkin.w + 0.5 ) * ${f(SKIN_W)} / ${f(ATLAS)}, ( row + 1.0 - vc ) * ${f(SKIN_H)} / ${f(ATLAS)} );
    }
    if ( aSkin.y >= 0.0 && aSkin2.z != 0.0 ) {
      float centre = aSkin2.z < 0.0 ? ( sideOf > 0.0 ? aSkin2.w : -aSkin2.w ) : aSkin2.w;
      float w = abs( aSkin2.z ), h = w * ${f(MARK_H)} / ${f(MARK_W)};
      vec2 at = vec2( ( u - centre ) / w + 0.5, ( position.y - aSkin2.y ) / h );
      float mcol = mod( aSkin.y, ${f(MARK_COLS)} ), mrow = floor( aSkin.y / ${f(MARK_COLS)} );
      vMarkUv = vec2( ( mcol + at.x ) * ${f(MARK_W)} / ${f(ATLAS)}, ( ${f(MARK_TOP)} + ( mrow + 1.0 - at.y ) * ${f(MARK_H)} ) / ${f(ATLAS)} );
      vMarkAt = at;
    }
  }`);
    shader.fragmentShader = `uniform sampler2D trainAtlas;
varying vec2 vSkinUv;
varying vec2 vMarkUv;
varying vec2 vMarkAt;
varying float vInk;
` + shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  if ( vSkinUv.x >= 0.0 ) {
    vec4 wear = texture2D( trainAtlas, vSkinUv );
    diffuseColor.rgb = mix( diffuseColor.rgb, wear.rgb, wear.a );
  }
  if ( vMarkAt.x > 0.0 && vMarkAt.x < 1.0 && vMarkAt.y > 0.0 && vMarkAt.y < 1.0 ) {
    float ink = texture2D( trainAtlas, vMarkUv ).a;
    diffuseColor.rgb = mix( diffuseColor.rgb, vInk > 0.3 ? vec3( 0.035 ) : vec3( 0.86, 0.85, 0.82 ), ink * 0.92 );
  }`);
  };
  material.customProgramCacheKey = () => 'train-skin';
  return material;
}

/** One instanced draw, filled each frame. */
class Batch {
  constructor(scene, geometry, material, cap, { colors = false, shadow = false, order = 0, skin = false } = {}) {
    this.cap = cap;
    this.mesh = new THREE.InstancedMesh(geometry, material, cap);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.matrixAutoUpdate = false;
    this.mesh.castShadow = shadow;
    this.mesh.renderOrder = order;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    if (colors) {
      this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3);
      this.mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    }
    this.m = this.mesh.instanceMatrix.array;
    this.c = this.mesh.instanceColor?.array ?? null;
    this.s = null;
    if (skin) {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4).fill(-1), 4), b = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
      a.setUsage(THREE.DynamicDrawUsage); b.setUsage(THREE.DynamicDrawUsage);
      geometry.setAttribute('aSkin', a);
      geometry.setAttribute('aSkin2', b);
      this.s = [a, b];
    }
    this.n = 0;
    scene.add(this.mesh);
  }

  /** Livery attributes for the instance just put (see skinMaterial). */
  skin(tiles, mark, fade, length, height, markY, markW, markC) {
    if (!this.s) return;
    const k = (this.n - 1) * 4, a = this.s[0].array, b = this.s[1].array;
    a[k] = tiles; a[k + 1] = mark; a[k + 2] = fade; a[k + 3] = length;
    b[k] = height; b[k + 1] = markY; b[k + 2] = markW; b[k + 3] = markC;
  }

  begin() { this.n = 0; }

  /** Add one instance from a basis (X right, Y up, Z back) and a position; returns false when full. */
  put(B, x, y, z, rgb = null) {
    if (this.n >= this.cap) return false;
    const m = this.m, o = this.n * 16;
    m[o] = B[0]; m[o + 1] = B[1]; m[o + 2] = B[2]; m[o + 3] = 0;
    m[o + 4] = B[3]; m[o + 5] = B[4]; m[o + 6] = B[5]; m[o + 7] = 0;
    m[o + 8] = B[6]; m[o + 9] = B[7]; m[o + 10] = B[8]; m[o + 11] = 0;
    m[o + 12] = x; m[o + 13] = y; m[o + 14] = z; m[o + 15] = 1;
    if (rgb && this.c) { const c = this.c, k = this.n * 3; c[k] = rgb[0]; c[k + 1] = rgb[1]; c[k + 2] = rgb[2]; }
    this.n++;
    return true;
  }

  end() {
    this.mesh.count = this.n;
    if (this.n) {
      this.mesh.instanceMatrix.needsUpdate = true;
      if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
      if (this.s) { this.s[0].needsUpdate = true; this.s[1].needsUpdate = true; }
    }
    this.mesh.visible = this.n > 0;
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.dispose();
  }
}

/** Basis from a heading (0 north, + east), pitch (+ nose up) and roll (+ left side up), into B (9 numbers). */
export function basis(h, pitch, roll, B, flip = false) {
  const ch = Math.cos(h), sh = Math.sin(h), cp = Math.cos(pitch), sp = Math.sin(pitch);
  const fx = sh * cp, fy = sp, fz = -ch * cp;
  const r0x = ch, r0z = sh; // right, level
  // up0 = right0 x forward
  const u0x = -r0z * fy, u0y = r0z * fx - r0x * fz, u0z = r0x * fy;
  const cr = Math.cos(roll), sr = Math.sin(roll);
  let rx = r0x * cr - u0x * sr, ry = -u0y * sr, rz = r0z * cr - u0z * sr;
  const ux = u0x * cr + r0x * sr, uy = u0y * cr, uz = u0z * cr + r0z * sr;
  let bx = -fx, by = -fy, bz = -fz;
  if (flip) { rx = -rx; ry = -ry; rz = -rz; bx = -bx; by = -by; bz = -bz; }
  B[0] = rx; B[1] = ry; B[2] = rz; B[3] = ux; B[4] = uy; B[5] = uz; B[6] = bx; B[7] = by; B[8] = bz;
  return B;
}

/** World point of model point (x right, y up, a forward) under basis B at (px, py, pz). */
export function place(B, px, py, pz, x, y, a, out) {
  out[0] = px + B[0] * x + B[3] * y - B[6] * a;
  out[1] = py + B[1] * x + B[4] * y - B[7] * a;
  out[2] = pz + B[2] * x + B[5] * y - B[8] * a;
  return out;
}

function glowTexture() {
  const size = 64, data = new Uint8Array(size * size * 4);
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const dx = (i + 0.5) / size * 2 - 1, dy = (j + 0.5) / size * 2 - 1, r = Math.min(1, Math.hypot(dx, dy));
    const core = Math.max(0, 1 - r * 3.2), halo = (1 - r) ** 2.4;
    const v = Math.min(1, core + 0.55 * halo);
    const k = (j * size + i) * 4;
    data[k] = data[k + 1] = data[k + 2] = 255;
    data[k + 3] = Math.round(255 * v);
  }
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  t.needsUpdate = true;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearFilter;
  return t;
}

/** Camera-facing additive glows for lamps (headlights, ditch lights, end-of-train markers, crossing flashers). */
class Glows {
  constructor(scene) {
    this.texture = glowTexture();
    this.sprites = [];
    for (let i = 0; i < GLOWS; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.texture, color: 0xffffff, blending: THREE.AdditiveBlending,
        transparent: true, depthWrite: false, toneMapped: false, fog: false }));
      s.visible = false;
      s.renderOrder = 5;
      s.frustumCulled = false;
      scene.add(s);
      this.sprites.push(s);
    }
    this.n = 0;
  }

  begin() { this.n = 0; }

  add(x, y, z, size, r, g, b, strength = 1) {
    if (this.n >= GLOWS || strength <= 0.01) return;
    const s = this.sprites[this.n++];
    s.position.set(x, y, z);
    s.scale.set(size, size, 1);
    s.material.color.setRGB(r * strength, g * strength, b * strength);
    s.visible = true;
  }

  end() {
    for (let i = this.n; i < GLOWS; i++) this.sprites[i].visible = false;
  }

  dispose() {
    for (const s of this.sprites) { s.removeFromParent(); s.material.dispose(); }
    this.texture.dispose();
  }
}

/** The light a locomotive's headlights throw on the track ahead at night: a ribbon that follows the rails. */
class Beam {
  constructor(scene) {
    this.segs = 28;
    const n = (this.segs + 1) * 3;
    this.geometry = new THREE.BufferGeometry();
    this.pos = new Float32Array(n * 3);
    this.col = new Float32Array(n * 3);
    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    this.geometry.setAttribute('color', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    const index = [];
    for (let i = 0; i < this.segs; i++) {
      for (let k = 0; k < 2; k++) {
        const a = i * 3 + k, b = a + 1, c = a + 3, d = b + 3;
        index.push(a, c, b, b, c, d);
      }
    }
    this.geometry.setIndex(index);
    this.mesh = new THREE.Mesh(this.geometry, new THREE.MeshBasicMaterial({ vertexColors: true, blending: THREE.AdditiveBlending,
      transparent: true, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.renderOrder = 4;
    scene.add(this.mesh);
    this._at = {};
  }

  /** Lay the beam from progress p ahead along the path, brightness `strength` (0 hides it). */
  set(path, dir, sFront, strength) {
    if (!(strength > 0.02)) { this.mesh.visible = false; return; }
    const at = this._at, pos = this.pos, col = this.col, len = 75;
    for (let i = 0; i <= this.segs; i++) {
      const t = i / this.segs, d = 2 + len * t;
      path.at(sFront + dir * d, at);
      const h = at.heading + (dir > 0 ? 0 : Math.PI), rx = Math.cos(h), rz = Math.sin(h);
      const w = 1.4 + 4.2 * t, y = at.y - 0.11;
      const fall = (1 - t) ** 2.4 * Math.min(1, t * 9 + 0.25);
      for (let k = 0; k < 3; k++) {
        const side = k - 1, o = (i * 3 + k) * 3, glow = strength * fall * (k === 1 ? 0.24 : 0.0);
        pos[o] = at.x + rx * side * w; pos[o + 1] = y + (k === 1 ? 0.04 : 0); pos[o + 2] = at.z + rz * side * w;
        col[o] = glow * 1.0; col[o + 1] = glow * 0.9; col[o + 2] = glow * 0.72;
      }
    }
    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.attributes.color.needsUpdate = true;
    this.mesh.visible = true;
  }

  dispose() {
    this.mesh.removeFromParent();
    this.geometry.dispose();
    this.mesh.material.dispose();
  }
}

const variantOf = (car) => car.type === 'gondola' && car.load ? `gondola-${car.load}` : car.type;
const FAR_CAP = { loco: 12, hopper: 130, boxcar: 110, tank: 100, well: 50, autorack: 50, gondola: 60, 'gondola-scrap': 50, 'gondola-coil': 50 };

export class TrainView {
  /** `addPicture` (worldview.js) takes the liveries' picture up; cars are plain without it. */
  constructor(scene, addPicture = null) {
    this.scene = scene;
    this.addPicture = addPicture;
    this.material = trainMaterial();
    this.atlas = liveryAtlas();
    this.skinned = skinMaterial(this.atlas);
    const shared = (cap, geometry, opts) => new Batch(scene, geometry, opts?.skin ? this.skinned : this.material, cap, opts);
    this.bodies = new Map();
    for (const v of VARIANTS) {
      this.bodies.set(v, [
        shared(v === 'loco' ? 10 : 26, bodyGeometry(v, 0), { colors: true, shadow: true, skin: true }),
        shared(FAR_CAP[v], bodyGeometry(v, 1), { colors: true, skin: true }),
      ]);
    }
    this.trucks = {
      2: [shared(64, truckGeometry(2, CAR.hopper.wheel, CAR.hopper.axleSpacing, 0)), shared(300, truckGeometry(2, CAR.hopper.wheel, CAR.hopper.axleSpacing, 1))],
      3: [shared(20, truckGeometry(3, CAR.loco.wheel, CAR.loco.axleSpacing, 0)), shared(24, truckGeometry(3, CAR.loco.wheel, CAR.loco.axleSpacing, 1))],
    };
    this.wheels = { 2: shared(128, wheelsetGeometry(CAR.hopper.wheel)), 3: shared(60, wheelsetGeometry(CAR.loco.wheel)) };
    this.couplers = shared(80, couplerGeometry());
    this.containers = [shared(56, containerGeometry(0), { colors: true, shadow: true, skin: true }), shared(100, containerGeometry(1), { colors: true, skin: true })];
    this.eot = shared(4, eotGeometry());
    this.all = [...[...this.bodies.values()].flat(), ...this.trucks[2], ...this.trucks[3], this.wheels[2], this.wheels[3],
      this.couplers, ...this.containers, this.eot];
    this.cab = new THREE.Mesh(cabInteriorGeometry(), this.material);
    this.cab.matrixAutoUpdate = false;
    this.cab.visible = false;
    this.cab.frustumCulled = false;
    scene.add(this.cab);
    this.glows = new Glows(scene);
    this.beams = [new Beam(scene), new Beam(scene)];
    this.frustum = new THREE.Frustum();
    this.projection = new THREE.Matrix4();
    this.sphere = new THREE.Sphere();
    this.B = new Float64Array(9);
    this.T = new Float64Array(9);
    this.W = new Float64Array(9);
    this.p = [0, 0, 0];
    this.q = [0, 0, 0];
    this.rgb = [1, 1, 1];
    this.stats = { cars: 0, near: 0, drawn: 0 };
  }

  /** Start a frame: clear the batches (crossing lamps may add glows before the trains are drawn). */
  begin(camera) {
    for (const b of this.all) b.begin();
    this.glows.begin();
    camera.updateMatrixWorld();
    this.projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this.projection);
    this.camera = camera;
    this.stats.cars = this.stats.near = this.stats.drawn = 0;
    this.cab.visible = false;
    this._beam = 0;
  }

  glow(x, y, z, size, r, g, b, strength) { this.glows.add(x, y, z, size, r, g, b, strength); }

  /**
   * Draw one train.
   * @param {import('./train-pose.js').TrainBody} body
   * @param {{night:number, flash:boolean, time:number, cab?:boolean}} look
   */
  draw(body, look) {
    const cars = body.consist.cars, cam = this.camera.position, B = this.B, T = this.T, W = this.W, rgb = this.rgb;
    for (let i = 0; i < body.count; i++) {
      const car = cars[i], spec = CAR[car.type];
      const x = body.x[i], y = body.y[i], z = body.z[i];
      const d = Math.hypot(x - cam.x, y - cam.y, z - cam.z);
      this.stats.cars++;
      if (this.addPicture && d < FAR + 150) { // the liveries, before the first train is in view
        this.addPicture(this.atlas, liveryPieces(), d);
        this.addPicture = null;
      }
      if (d > FAR + car.length) continue;
      this.sphere.center.set(x, y + 2.4, z);
      this.sphere.radius = car.length / 2 + 2;
      if (!this.frustum.intersectsSphere(this.sphere)) continue;
      this.stats.drawn++;
      const near = d < NEAR + car.length / 2 ? 0 : 1;
      if (!near) this.stats.near++;
      basis(body.heading[i], body.pitch[i], body.roll[i], B, car.type === 'loco' && car.reverse);
      const shade = 0.78 + 0.22 * (1 - car.grime);
      const c = car.colour;
      rgb[0] = ((c >> 16) & 255) / 255 * shade; rgb[1] = ((c >> 8) & 255) / 255 * shade; rgb[2] = (c & 255) / 255 * shade;
      // sRGB paint to the linear working space, as THREE.Color does.
      for (let k = 0; k < 3; k++) rgb[k] = rgb[k] <= 0.04045 ? rgb[k] / 12.92 : ((rgb[k] + 0.055) / 1.055) ** 2.4;
      const batch = this.bodies.get(variantOf(car))[near];
      if (batch.put(B, x, y, z, rgb)) {
        const wear = car.wear ??= wearOf(car);
        const spot = car.markSpot ??= markSpot(car);
        const mark = car.type === 'loco' ? locoPlate(car) : wear.mark;
        batch.skin(wear.right + 64 * wear.left, spot[1] ? mark : -1, wear.fade, car.length, spec.height, spot[0], spot[1], spot[2]);
      }
      if (car.type === 'well' && car.boxes) {
        for (let k = 0; k < 2; k++) {
          const box = car.boxes[k];
          if (box == null) continue;
          rgb[0] = ((box >> 16) & 255) / 255; rgb[1] = ((box >> 8) & 255) / 255; rgb[2] = (box & 255) / 255;
          for (let j = 0; j < 3; j++) rgb[j] = rgb[j] <= 0.04045 ? rgb[j] / 12.92 : ((rgb[j] + 0.055) / 1.055) ** 2.4;
          place(B, x, y, z, 0, 0.34 + k * 2.9, 0, this.p);
          if (this.containers[near].put(B, this.p[0], this.p[1], this.p[2], rgb)) {
            const wear = (car.boxWear ??= [])[k] ??= wearOf({ type: 'well', grime: (car.grime * 7.31 + k * 0.377) % 1 });
            this.containers[near].skin(Math.min(wear.right, 31) + 64 * Math.min(wear.left, 31), 48 + ((wear.right * 5 + k) % 8), wear.fade * 0.6,
              16.15, -2.9, 2.18, 2.3, 16.15 / 2 - 1.75);
          }
        }
      }
      // Trucks (with turning wheelsets up close).
      const axles = spec.axles;
      for (let k = 0; k < 2; k++) {
        const j = i * 2 + k;
        basis(body.th[j], body.pitch[i], body.tr[j], T);
        this.trucks[axles][near].put(T, body.tx[j], body.ty[j], body.tz[j]);
        if (near) continue;
        const r = spec.wheel / 2, angle = -body.ts[j] * body.dir / r;
        const ca = Math.cos(angle), sa = Math.sin(angle);
        W[0] = T[0]; W[1] = T[1]; W[2] = T[2];
        W[3] = T[3] * ca + T[6] * sa; W[4] = T[4] * ca + T[7] * sa; W[5] = T[5] * ca + T[8] * sa;
        W[6] = -T[3] * sa + T[6] * ca; W[7] = -T[4] * sa + T[7] * ca; W[8] = -T[5] * sa + T[8] * ca;
        const span = (axles - 1) * spec.axleSpacing / 2;
        for (let w = 0; w < axles; w++) {
          place(T, body.tx[j], body.ty[j], body.tz[j], 0, r, -span + w * spec.axleSpacing, this.p);
          this.wheels[axles].put(W, this.p[0], this.p[1], this.p[2]);
        }
      }
      if (!near) this.couple(body, i);
      if (i === 0) this.leadLights(body, look);
      if (i === body.count - 1 && car.type !== 'loco') this.rearMarker(body, look, near);
      if (i === 0 && look.cab) {
        // The cab interior goes with the lead engine.
        const e = this.cab.matrix.elements;
        e[0] = B[0]; e[1] = B[1]; e[2] = B[2]; e[3] = 0; e[4] = B[3]; e[5] = B[4]; e[6] = B[5]; e[7] = 0;
        e[8] = B[6]; e[9] = B[7]; e[10] = B[8]; e[11] = 0; e[12] = x; e[13] = y; e[14] = z; e[15] = 1;
        this.cab.matrixWorldNeedsUpdate = true;
        this.cab.visible = true;
      }
    }
  }

  /** Couplers at both ends of car i, each pointing at the middle of the joint with its neighbour. */
  couple(body, i) {
    const p = this.p, q = this.q, B = this.B;
    for (const end of [1, -1]) {
      body.couplerPivot(i, end, p);
      const j = i - end; // the neighbour on that side (front neighbour is i - 1)
      let mx, my, mz;
      if (j >= 0 && j < body.count) {
        body.couplerPivot(j, -end, q);
        mx = (p[0] + q[0]) / 2; my = (p[1] + q[1]) / 2; mz = (p[2] + q[2]) / 2;
      } else {
        // Free end: straight out along the car.
        const h = body.heading[i], c = Math.cos(body.pitch[i]);
        mx = p[0] + Math.sin(h) * c * 0.94 * end; my = p[1] + Math.sin(body.pitch[i]) * 0.94 * end; mz = p[2] - Math.cos(h) * c * 0.94 * end;
      }
      let ax = mx - p[0], ay = my - p[1], az = mz - p[2];
      const len = Math.hypot(ax, ay, az) || 1;
      ax /= len; ay /= len; az /= len;
      // Z back (model +A is -Z): Z = -dir * stretch; X = up x Z, Y = Z x X.
      const k = Math.min(1.25, Math.max(0.7, len / 0.94));
      let xx = az, xz = -ax; // up(0,1,0) x (-a)
      const xl = Math.hypot(xx, xz) || 1; xx /= xl; xz /= xl;
      const zx = -ax, zy = -ay, zz = -az;
      B[0] = xx; B[1] = 0; B[2] = xz;
      B[3] = zy * xz - zz * 0; B[4] = zz * xx - zx * xz; B[5] = zx * 0 - zy * xx;
      B[6] = zx * k; B[7] = zy * k; B[8] = zz * k;
      this.couplers.put(B, p[0], p[1], p[2]);
    }
  }

  leadLights(body, look) {
    const car = body.consist.cars[0];
    if (car.type !== 'loco') return;
    const B = this.B, p = this.p, x = body.x[0], y = body.y[0], z = body.z[0];
    // Model front: the cab end. A reversed engine leads with its long hood and its rear headlight.
    const half = car.length / 2 - 0.5, night = look.night, cam = this.camera.position;
    basis(body.heading[0], body.pitch[0], body.roll[0], B, false);
    const fx = Math.sin(body.heading[0]), fz = -Math.cos(body.heading[0]);
    const facing = (px, pz) => {
      const dx = cam.x - px, dz = cam.z - pz, l = Math.hypot(dx, dz) || 1;
      const c = (dx * fx + dz * fz) / l;
      return 0.18 + 0.82 * Math.max(0, c) ** 2;
    };
    const headY = car.reverse ? 3.85 : 2.51, headA = car.reverse ? half - 0.42 : half - 0.53;
    const big = 1 + 1.6 * night;
    for (const side of [-1, 1]) {
      place(B, x, y, z, side * 0.21, headY, headA + 0.05, p);
      this.glows.add(p[0], p[1], p[2], 0.75 * big, 1, 0.93, 0.78, (0.55 + 0.45 * night) * facing(p[0], p[2]));
    }
    if (!car.reverse) {
      // Ditch lights: steady, or flashing alternately while the horn is sounded for a crossing.
      const phase = Math.floor(look.time * 1.5) % 2;
      for (const side of [-1, 1]) {
        const on = !look.flash || (side < 0 ? phase === 0 : phase === 1);
        place(B, x, y, z, side * 1.2, 1.37, half + 0.04, p);
        this.glows.add(p[0], p[1], p[2], 0.6 * big, 1, 0.92, 0.75, on ? (0.5 + 0.5 * night) * facing(p[0], p[2]) : 0.04);
      }
    }
    if (night > 0.05 && this._beam < this.beams.length) {
      const sFront = body.ts[0] + body.dir * (CAR.loco.trucks / 2 + 3.6);
      this.beams[this._beam++].set(body.path, body.dir, sFront, night);
    }
  }

  rearMarker(body, look, near) {
    const i = body.count - 1, p = this.p;
    body.couplerPivot(i, -1, p);
    const h = body.heading[i], fx = Math.sin(h), fz = -Math.cos(h);
    const x = p[0] - fx * 0.85, z = p[2] - fz * 0.85, y = p[1] - 0.876 + 1.0;
    if (!near) {
      basis(h, body.pitch[i], body.roll[i], this.T);
      this.eot.put(this.T, x, y - 0.35, z);
    }
    // The marker flashes about once a second.
    const on = (look.time % 1.1) < 0.18;
    this.glows.add(x, y + 0.4, z, 0.5 + 0.6 * look.night, 1, 0.08, 0.04, on ? 0.9 : 0.05);
  }

  end() {
    for (const b of this.all) b.end();
    this.glows.end();
    for (let k = this._beam ?? 0; k < this.beams.length; k++) this.beams[k].mesh.visible = false;
  }

  dispose() {
    for (const b of this.all) b.dispose();
    this.cab.removeFromParent();
    this.cab.geometry.dispose();
    this.glows.dispose();
    for (const b of this.beams) b.dispose();
    this.material.dispose();
    if (this.skinned !== this.material) this.skinned.dispose();
    this.atlas.dispose();
  }
}
