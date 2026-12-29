// The shader programs rooms are drawn with, made before anyone walks in. Going through a door used to compile
// some twenty-five of them (the room, the shoppers' badges, and the glass, sparks, spills and marks of an
// indoor gunfight, all made afresh for each visit) and hold a frame for a fifth of a second.
//
// three.js makes a program for the number of lamps in the scene, so the same materials are needed again for each
// kind of room. The set nearly every room uses is made in small tasks once the city is showing (city.js loads this
// then); the few rooms with lamps of their own, and the supercenter, get theirs a program or two a frame
// once the player is near the door. A room that brings anything else (the hand-built ones have grain and tile of
// their own) is made ready as the player walks in: the street stays on screen for the moment that takes, while the
// game and the connection run on. program-guard.js stands behind all this: a program still linking is never waited for.
//
// Nothing of the sets is ever drawn: the materials are only kept, because three.js drops a program when the last
// material using it goes, and a room frees its own on the way out.
//
// A room too big to build in one frame (the library, the clubs, the supercenter) is built here as well, over the few
// street frames after its door is opened: see open(). Nothing is built for a player who only walks past.
import * as THREE from 'three';
import { BLACKWATER_ID } from './blackwater-interior.js';
import { BOJI_ID } from './boji-interior.js';
import { CULTURAL_CORNER_ID } from './cultural-corner-interior.js';
import { HitEffects } from './hit-effects.js';
import { InteriorFx } from './interior-fx.js';
import { LAMPS } from './interior-lights.js';
import { roomMaterials } from './interior-view.js';
import { KINGDOM_ID } from './kingdom-interior.js';
import { MAIN_LIBRARY_ID } from './main-library-interior.js';
import { MURRAYS_ID } from './murrays-interior.js';
import { placeMaterials } from './place-view.js';
import { instancePrograms } from './program-warmup.js';
import { ROLLER_ID } from './roller-interior.js';
import { StreamJob } from './stream-work.js';

const NEAR = 75; // m from a door at which its room's set is begun
const PASSING = 9; // m/s (20 mph): a car faster than this is driving past, and is spared the set's 26 programs
const SLICE_MS = 1.5; // a street frame's share of that work (one program at least)
const TASK_MS = 6; // the same between frames, for the common set
const PARTS = 5; // of RoomPrograms.shared
const AT_ONCE_MS = 14; // a room built within this is entered in the frame its door is opened
const WORK_MS = 8; // a street frame's share of building a bigger one
const LINK_MS = 1000; // the longest such a door waits for the driver; show() below holds the picture for the rest
const DRAWN_ONCE = 31; // the camera layer in which an object is drawn once ahead
const HOLD_MS = 1500; // the longest the street stays on screen for a room; then it is drawn as it is

const { DoubleSide } = THREE;
const lambert = (o) => new THREE.MeshLambertMaterial(o), basic = (o) => new THREE.MeshBasicMaterial(o), phong = (o) => new THREE.MeshPhongMaterial(o), standard = (o) => new THREE.MeshStandardMaterial(o);
const vertexColors = true, clear = { transparent: true, depthWrite: false };
const bulb = () => new THREE.PointLight(0xffffff, 0, 1, 2), spot = () => new THREE.SpotLight(0xffffff, 0);

// Rows are [material, geometry, drawn as instances ('coloured': each in a colour of its own)]. three.js keys a program on the normals and the alpha a
// geometry carries as well: 'bare' has no normals (the baked rooms), 'fade' has four-part colours.
/** What a player carries in from the street: the fire kit (fire-items.js). */
const kitRows = () => [[lambert({})], [lambert({ ...clear })], [lambert({ ...clear }), 'full', true]];
/** The photographed cafes, the rink, the library and the restaurants. */
const lampRows = (map) => [[basic({ map })], [basic({ map, ...clear })], [basic({ ...clear })], [basic({ vertexColors, ...clear })], [basic({ vertexColors })], [basic({ vertexColors, side: DoubleSide })],
  [lambert({ vertexColors })], [phong({ vertexColors })], [phong({ vertexColors, side: DoubleSide, ...clear })],
  [basic({ ...clear }), 'full', true], [basic({ vertexColors, ...clear }), 'fade', true], [lambert({ vertexColors }), 'full', true]]; // the shade under people, their badges

/**
 * Each set: the lamps its rooms add to the ones the room scene always has, its own materials, and whether
 * people and gunfights need it (the supercenter's are the common set's: it has no lamps of its own).
 */
const SETS = {
  common: { lamps: () => [], people: true, rows(map) {
    const { lit, over, shade } = placeMaterials(map), { ceiling, service } = roomMaterials();
    return [[lit, 'bare'], [over, 'bare'], [shade, 'bareFade'], [ceiling], [service],
      [basic({})], [basic({ map })], [basic({ map, ...clear })], [basic({ ...clear })], [basic({ ...clear }), 'full', true],
      [basic({ vertexColors })], [basic({ vertexColors, ...clear })], [basic({ vertexColors, ...clear }), 'fade', true], [lambert({ vertexColors })], [lambert({ vertexColors }), 'full', true]];
  } },
  few: { lamps: () => Array.from({ length: LAMPS[0] }, bulb), people: true, rows: lampRows },
  many: { lamps: () => Array.from({ length: LAMPS[1] }, bulb), people: true, rows: lampRows },
  // nightclub-view.js and revue.js, with the house lights interior-fray.js brings
  club: { lamps: () => [spot(), spot(), bulb(), new THREE.HemisphereLight(0xffffff, 0xffffff, 0)], people: true, rows: (map) => [
    [standard({ vertexColors })], [standard({ vertexColors, side: DoubleSide })], [standard({ map })], [standard({}), 'full', true], [standard({ ...clear }), 'full', true],
    [standard({ map, vertexColors })], [standard({ ...clear }), 'full', 'coloured'], // the walls, the glasses
    [basic({ vertexColors })], [basic({ map })], [basic({ map, ...clear })], [basic({ vertexColors, side: DoubleSide, ...clear })], [basic({ vertexColors, ...clear })],
    [basic({ vertexColors, side: DoubleSide, forceSinglePass: true, ...clear })], [basic({ vertexColors, ...clear }), 'bareFade'], [basic({ ...clear }), 'full', true]] }, // beams of light, the shade under things
  // supercenter-interior.js: the shelves, their labels and the sporting goods case
  market: { lamps: () => [], people: false, rows: (map) => [[roomMaterials().market], [basic({ map, alphaTest: 0.45 }), 'bare'], [standard({ vertexColors })], [standard({ ...clear })]] },
};
const SET_OF = new Map([[KINGDOM_ID, 'few'], [BOJI_ID, 'few'], [ROLLER_ID, 'few'], [MAIN_LIBRARY_ID, 'many'], [BLACKWATER_ID, 'many'], [MURRAYS_ID, 'many'], [CULTURAL_CORNER_ID, 'many']]);
/** Which set a building's room is drawn with. */
/** A home the player owns has its lamps (home-decor.js); home-life.js says which those are. */
export const roomSet = (building) => building?.lamplit ? 'few' : building?.nightclub ? 'club' : building?.venue === 'supercenter' ? 'market' : SET_OF.get(building?.id) ?? 'common';

function geometry(normals, colours) {
  const g = new THREE.BufferGeometry();
  for (const [name, size] of [['position', 3], ['uv', 2], ['color', colours], ...(normals ? [['normal', 3]] : [])]) g.setAttribute(name, new THREE.Float32BufferAttribute(new Float32Array(size * 3), size));
  return g;
}
const drawn = (root, out = []) => { root?.traverse((o) => { if (o.material) out.push(o); }); return out; };
/** The scene's lamps as one number. Fire indoors adds two (fire-fx.js), and every program is then needed again. */
function lampsIn(scene) {
  let n = 0;
  scene.traverseVisible((o) => { if (o.isLight) n += o.isPointLight ? 1 : o.isSpotLight ? 64 : 4096; });
  return n;
}

export class RoomPrograms {
  constructor(renderer, scene, camera, people = null, effects = null) {
    Object.assign(this, { renderer, scene, camera, people, effects });
    this.group = new THREE.Group(); // everything kept; never in a scene
    this.parts = [];
    this.sets = {}; // by name: { todo: objects still to do, waiting: programs still linking }
    this.linked = new WeakSet();
    this.drawnWith = new WeakSet(); // programs with a draw behind them
    // Without the extension asking whether a program has linked waits until it has, so it is never asked.
    this.parallel = !!renderer.extensions?.get('KHR_parallel_shader_compile');
    this.ms = 0; // spent in here so far
    this.look = 0;
  }

  /** Make the common set, a few programs a task, each task leaving the page free for frames in between. */
  start() {
    return this.ready ??= new Promise((resolve) => {
      const task = () => setTimeout(() => this.make('common', TASK_MS) && this.done(this.sets.common.waiting, TASK_MS) ? resolve(true) : task(), this.made('common') ? 25 : 0);
      task();
    });
  }

  /**
   * Objects any room may draw, built once, a part at a time: a gunfight's flashes, glass, sparks, spills and marks, the
   * shoppers with their wounds, and what a player carries in.
   */
  shared(part) {
    return this.parts[part] ??= [
      () => { this.people?.enableDetail?.(); return []; }, // otherwise made as the first room is drawn: a long frame
      () => { const g = new THREE.Group(); new InteriorFx(g, {}); this.group.add(g); return drawn(g); },
      () => drawn(this.effects), // the street's own: they come along into the room (combat-fx.js space)
      () => { const g = new THREE.Group(); new HitEffects(g, () => 0, { people: this.people }); this.group.add(g); return drawn(g); },
      // Keep one body part per shader variant. Each lamp set still compiles the list on its own stage.
      () => [...instancePrograms(drawn(this.people?.group)), ...this.meshes(kitRows())],
    ][part]();
  }

  meshes(rows) {
    this.shapes ??= { full: geometry(true, 3), fade: geometry(true, 4), bare: geometry(false, 3), bareFade: geometry(false, 4) };
    return rows.map(([m, shape = 'full', many = false]) => {
      const mesh = many ? new THREE.InstancedMesh(this.shapes[shape], m, 1) : new THREE.Mesh(this.shapes[shape], m);
      if (many === 'coloured') mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(3), 3);
      return mesh;
    });
  }

  begin(name) {
    if (!this.map) { this.map = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); this.map.colorSpace = THREE.SRGBColorSpace; this.map.needsUpdate = true; }
    const { people, rows } = SETS[name], kept = this.meshes(rows(this.map));
    this.group.add(...kept);
    return this.sets[name] = { stage: this.stage(name), part: people ? 0 : PARTS, todo: kept, waiting: new Set() };
  }

  /** An empty scene lit as the rooms of a set are. */
  stage(name) {
    const stage = new THREE.Scene();
    Object.assign(stage, { fog: this.scene.fog, environment: this.scene.environment });
    stage.add(...this.scene.children.filter((o) => o.isLight).map((o) => o.clone()), bulb(), ...SETS[name].lamps()); // the bulb: a gunfight's flash
    for (const lamp of stage.children) lamp.layers.enable(DRAWN_ONCE);
    return stage;
  }

  /** Hand programs of one set to the driver for about `ms`; true once it has them all. Never waits for a link. */
  make(name, ms = SLICE_MS) {
    const t0 = performance.now();
    try {
      const set = this.sets[name] ?? this.begin(name);
      while (set.todo.length && performance.now() - t0 < ms) this.compile(set.todo.pop(), set.stage, set.waiting);
      if (!set.todo.length && set.part < PARTS) set.todo.push(...this.shared(set.part++)); // building one is a slice of its own
      else if (!set.todo.length) set.stage = null;
    } catch (cause) {
      console.warn('Room warm-up skipped.', cause); // its rooms are made ready at the door instead
      this.sets[name] = { stage: null, part: PARTS, todo: [], waiting: new Set() };
    }
    this.ms += performance.now() - t0;
    return this.made(name);
  }

  /** Compile what `object` is drawn with under the lamps of `stage`, and add the programs not known to have linked. */
  compile(object, stage, waiting, camera = this.camera) {
    const { renderer } = this, { programs } = renderer.info, before = programs.length, target = renderer.getRenderTarget();
    renderer.setRenderTarget(null); // rooms are drawn straight to the canvas
    try {
      for (const material of renderer.compile(object, camera, stage)) {
        const program = renderer.properties.get(material).currentProgram;
        if (program && !this.linked.has(program)) waiting.add(program);
      }
      for (let i = before; i < programs.length; i++) waiting.add(programs[i]); // a two-sided glass has a second one
    } finally {
      renderer.setRenderTarget(target);
    }
  }

  /**
   * Put those of `waiting` that have linked to their first use, for about `ms`: three.js reads a program's uniforms
   * back from the driver then, which the room's first frame would otherwise do. True once none is left.
   */
  done(waiting, ms = SLICE_MS) {
    const end = performance.now() + ms;
    for (const program of waiting) {
      if (this.parallel) {
        if (!program.isReady() || performance.now() > end) return false;
        program.getUniforms();
      }
      this.linked.add(program);
      program.usedTimes++; // three.js deletes a program with its last material: a room's stay for the next visit
      waiting.delete(program);
    }
    return true;
  }

  /** Has the driver been handed all of a set? */
  made(name) { return this.sets[name]?.stage === null; }

  /** Has every program of a set linked? Asks for the driver's "finished" mark only, up to the first without it. */
  isReady(name = 'common') {
    if (!this.made(name)) return false;
    if (this.parallel) for (const program of this.sets[name].waiting) if (!program.isReady()) return false;
    return true;
  }

  /**
   * Open a building's door. `steps` builds the room (Roam.roomSteps) and `enter` puts the player in it. A small room is
   * entered at once. A bigger one is built over the next street frames, while the street goes on, and then drawn once
   * out of sight, so that neither building it nor its first picture is one long frame.
   * A lift supplies its starting group as `from` even before show() has seen that floor. Street entries use null.
   */
  open(building, steps, enter, from = null) {
    if (this.door) {
      if (this.door.building === building && this.door.from === from) return true;
      this.cancelDoor();
    }
    const door = this.door = { building, from, enter, room: null, left: null, waiting: new Set(), stage: null, until: 0 };
    door.job = new StreamJob('a room', function* () { door.room = yield* steps; });
    if (!door.job.run(performance.now() + AT_ONCE_MS)) return true;
    this.door = null;
    return !!door.room && enter(door.room);
  }

  cancelDoor() {
    const { door } = this;
    this.door = null;
    door.stage?.remove(door.room.group); // detach before Roam disposes the room
    door.enter(null, door.room);
  }

  /** A street frame's share of the door that is opening. */
  opening() {
    const { door } = this, end = performance.now() + WORK_MS;
    if (door.from && door.from.parent !== this.scene) return this.cancelDoor();
    if (!door.stage) {
      if (!door.job.run(end)) return;
      if (!door.room) { this.door = null; return; } // it could not be built, and StreamJob has said why
      this.eye ??= new THREE.OrthographicCamera();
      this.eye.layers.set(DRAWN_ONCE);
      door.stage = this.stage(roomSet(door.building));
      door.stage.add(door.room.group);
      door.left = drawn(door.room.group);
      door.until = performance.now() + LINK_MS;
      this.compile(door.room.group, door.stage, door.waiting, this.eye);
      return;
    }
    if (!this.done(door.waiting, WORK_MS) && performance.now() < door.until) return;
    for (let object, first = false; !first && performance.now() < end && (object = door.left.pop());) {
      first = this.isNew(object); // one new program a frame: its pipeline is the driver's work, and our clock does not see it
      this.drawOnce(object, door.stage);
    }
    if (door.left.length) return;
    this.door = null;
    door.stage.remove(door.room.group);
    queueMicrotask(() => door.enter(door.room)); // not in the middle of a street frame
  }

  /** Will the object be the first a room draws with one of its programs? */
  isNew(object) {
    const programs = [].concat(object.material).map((m) => this.renderer.properties.get(m).currentProgram).filter((p) => p && !this.drawnWith.has(p));
    for (const p of programs) this.drawnWith.add(p);
    return programs.length > 0;
  }

  /**
   * Draw one object of a room into a single pixel, which the street covers later in the same frame. The driver takes up
   * its shape and pictures and sets up its pipeline then, instead of the whole room's in the first frame inside.
   */
  drawOnce(object, stage) {
    if (object.onBeforeRender !== THREE.Object3D.prototype.onBeforeRender) return; // a mirror draws the room itself
    const { renderer } = this, { frustumCulled } = object, mask = object.layers.mask, target = renderer.getRenderTarget();
    const view = renderer.getViewport(new THREE.Vector4()), cut = renderer.getScissor(new THREE.Vector4()), cutting = renderer.getScissorTest();
    object.frustumCulled = false;
    object.layers.enable(DRAWN_ONCE);
    try {
      renderer.setRenderTarget(null);
      renderer.setViewport(0, 0, 2, 2); // points: at least one pixel on a low-resolution canvas
      renderer.setScissor(0, 0, 2, 2);
      renderer.setScissorTest(true);
      renderer.render(stage, this.eye);
    } finally {
      object.frustumCulled = frustumCulled;
      object.layers.mask = mask;
      renderer.setViewport(view);
      renderer.setScissor(cut);
      renderer.setScissorTest(cutting);
      renderer.setRenderTarget(target);
    }
  }

  /** Every street frame: a room with a set of its own is begun when its door is near and the player isn't just driving past. `doors` are Roam's. */
  near(x, z, doors, speed = 0) {
    this.room = this.hold = null;
    if (this.door) return void this.opening();
    if (this.making) { if (this.make(this.making) && this.done(this.sets[this.making].waiting)) this.making = null; return; }
    if (this.look++ % 15 || Math.abs(speed) > PASSING) return;
    if (!this.made('common')) return; // nearly every door needs that one
    this.special ??= doors.map((d) => ({ x: d.x, z: d.z, set: roomSet(d.b) })).filter((d) => d.set !== 'common');
    const wants = (d) => !this.sets[d.set] && Math.hypot(d.x - x, d.z - z) < NEAR;
    this.making = (this.special.find(wants) ?? this.homes?.find(wants))?.set ?? null; // `homes`: the player's own, from home-life.js
  }

  /**
   * Every room frame, before it is drawn: may it be? The first time (and when fire changes the lamps) everything in
   * the scene is compiled, and until the driver has linked it the answer is no, for HOLD_MS at most. The caller then
   * leaves the last picture up; nothing else waits.
   */
  show(room) {
    const lamps = lampsIn(this.scene);
    if (room !== this.room || lamps !== this.lamps) {
      const t0 = performance.now();
      this.room = room; this.lamps = lamps; this.hold = null;
      if (this.parallel) try { this.compile(this.scene, this.scene, this.hold = new Set()); } catch { this.hold = null; } // the draw reports it
      this.until = performance.now() + HOLD_MS;
      this.ms += performance.now() - t0;
    }
    if (this.hold && (this.done(this.hold, 4) || performance.now() > this.until)) this.hold = null;
    return !this.hold;
  }

  /** The player is in a room but still sees the street: nothing may hurt them (Roam.damage). */
  get holding() { return !!this.hold && performance.now() <= this.until; }
}

let current = null;
/** Has every program of a set of rooms (roomSet) linked? Costs next to nothing and never makes the driver finish one. */
export const interiorsReady = (name = 'common') => !!current?.isReady(name);

/**
 * Begin the common set. For city.js, once the city is showing; `ready` resolves when all of it has linked.
 * @param {THREE.WebGLRenderer} renderer
 * @param {THREE.Scene} scene the interior scene, with its lights and people
 * @param {THREE.Camera} camera
 * @param {object} [people] the interior people, whose wounds have materials of their own
 * @param {THREE.Object3D} [effects] what a gunfight draws, indoors as outdoors: muzzle flash, blood, a grenade's blast
 * @returns {RoomPrograms|null} Roam's interiorWarmup, kept for as long as the game runs
 */
export function warmInteriors(renderer, scene, camera, people = null, effects = null) {
  if (typeof renderer?.compile !== 'function' || typeof document === 'undefined') return null;
  current = new RoomPrograms(renderer, scene, camera, people, effects);
  current.start();
  return current;
}
