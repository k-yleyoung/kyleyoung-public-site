// Work done a little per frame while the city streams in around a moving player: building in slices, and handing the
// finished geometry to the graphics chip in portions.
//
// A piece of building work is a generator. It pauses at every `yield`, and each stretch between two of them is kept to
// about a millisecond, so a frame's time budget is held whatever the block looks like.
import * as THREE from 'three';

/** Runs a piece of work to its end at once and returns its result. */
export function finish(steps) {
  let step;
  do step = steps.next(); while (!step.done);
  return step.value;
}

/**
 * One unit of streaming work (a building cell, a tile's distant buildings, its street furniture), done over as many
 * frames as it needs. `start()` returns the generator; `priority` is set by the plan.
 */
export class StreamJob {
  constructor(name, start) {
    this.name = name;
    this.start = start;
    this.steps = null;
    this.priority = 0;
    this.needed = false; // in range now, rather than built ahead of the player
    this.spent = 0;      // ms so far
    this.failed = false; // gave up: not tried again until reset()
  }

  /** Whether there is anything to reset. */
  get begun() { return this.steps !== null || this.failed; }

  /** Works until `deadline` (at least one step). False while there is more to do. */
  run(deadline, limit = JOB_LIMIT) {
    if (this.failed) return true;
    this.steps ??= this.start();
    let from = performance.now(), now = from;
    try {
      do {
        if (this.steps.next().done) {
          this.steps = null;
          this.spent = 0;
          return true;
        }
        now = performance.now();
        this.spent += Math.min(now - from, 250); // no more, for a computer that went to sleep half way
        from = now;
        // A block that never gets finished must not take the game with it: what is there now stays.
        if (this.spent > limit) throw new Error(`still not built after ${limit} ms`);
      } while (now < deadline);
    } catch (error) {
      console.error(`Streaming ${this.name} stopped.`, error);
      this.reset();
      this.failed = true;
      return true;
    }
    return false;
  }

  /** Forget unfinished work (the block went out of range, or what it is made of changed). */
  reset() {
    this.steps = null;
    this.spent = 0;
    this.failed = false;
  }
}
const JOB_LIMIT = 10000; // ms of work on one block; the dearest takes about 0.1 s on a desktop

/**
 * Where the followed point will be shortly, so blocks are ready before they come into range. The lead grows with speed
 * and is dropped at once by a jump (fast travel).
 */
export class Lead {
  constructor(seconds = 2, limit = 120) {
    this.seconds = seconds;
    this.limit = limit;
    this.vx = this.vz = 0;
    this.lastX = this.lastZ = NaN;
    this.x = this.z = 0;
    this.jumped = false; // in the latest update
  }

  update(x, z, dt) {
    const dx = x - this.lastX, dz = z - this.lastZ;
    this.lastX = x;
    this.lastZ = z;
    this.jumped = !(Math.hypot(dx, dz) < 30); // also on the first call
    if (this.jumped) this.vx = this.vz = 0;
    else if (dt > 0) {
      const k = Math.min(1, dt * 3);
      this.vx += (dx / dt - this.vx) * k;
      this.vz += (dz / dt - this.vz) * k;
    }
    const speed = Math.hypot(this.vx, this.vz);
    const reach = speed > 2 ? Math.min(this.seconds, this.limit / speed) : 0;
    this.x = x + this.vx * reach;
    this.z = z + this.vz * reach;
  }
}

const bytesIn = attribute => attribute.array.byteLength;
const UNPACK = ['UNPACK_ROW_LENGTH', 'UNPACK_IMAGE_HEIGHT', 'UNPACK_SKIP_PIXELS', 'UNPACK_SKIP_ROWS', 'UNPACK_SKIP_IMAGES'];
const bytesOf = texture => (texture.image?.width * texture.image?.height * 4) || 0;
const still = new THREE.Sphere(new THREE.Vector3(), 0), corner = new THREE.Vector2();

function meshEntry(mesh, group, priority) {
  const { index, attributes } = mesh.geometry;
  const map = mesh.material.map;
  return { mesh, group, priority, attributes: Object.values(attributes), sent: [], texture: map?.isCanvasTexture ? map : null, rest: index ? bytesIn(index) : 0 };
}

function unwatch(group) {
  if (!group.onDispose) return;
  for (const mesh of group.members) mesh.geometry.removeEventListener('dispose', group.onDispose);
  group.onDispose = null;
}

/**
 * Hands finished meshes and textures to the graphics chip a portion per frame, whether or not the camera looks at them.
 * three.js uploads a mesh the first time it is in view: whole blocks at once at speed, and everything behind the player
 * on turning round. A mesh added here stays hidden; its attributes go up first, carried by a mesh that draws nothing,
 * then its index and textures with one empty draw of its own. Then `done` is called, and it can be shown at no cost.
 *
 * Uploads happen while the scene is drawn, so nothing advances while it isn't (loading screen, a room). Without a
 * renderer (tests, tools) everything is done at once.
 */
export class UploadFeed {
  constructor(renderer, { bytes = 1e6 } = {}) {
    this.renderer = renderer?.initTexture ? renderer : null;
    this.bytes = bytes; // per frame
    this.queue = [];
    this.primed = [];   // meshes whose empty draw is due in this frame
    this.carrying = new Map(); // attribute -> original upload hook, until uploaded or cancelled
    this.up = new WeakSet(); // attributes that are there: the wires of a street share those of its mesh
    this.pictures = new Map(); // textures painted here (addPicture)
    this.stalled = 0;   // frames in a row without a draw
    // No material: nothing is drawn, and no shader program is made for it.
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), []);
    this.mesh.name = 'upload feed';
    this.mesh.geometry.boundingSphere = still;
    this.mesh.frustumCulled = false;
    this.mesh.matrixAutoUpdate = false;
  }

  get pending() { return this.queue.length + this.primed.length; }
  get waiting() { return this.carrying.size; }

  /** Whether something with a priority under `limit` is still on its way. */
  waits(limit) { return this.queue.some(e => e.priority < limit) || this.primed.some(e => e.priority < limit); }

  /** Take `meshes` (in the scene, not visible) up, nearest `priority` first; `done` is called once they all are. */
  add(meshes, priority, done) {
    const list = meshes.filter(Boolean);
    if (!this.renderer || !list.length) { done(); return; }
    const group = { left: list.length, done };
    if (list.length > 1) {
      // The cell and its signs stay hidden together. A sibling can leave the queue long
      // before the reveal, so keep the original order until the last empty draw retires.
      group.members = list;
      group.onDispose = () => { if (group.onDispose) this.drop(...list); };
      for (const mesh of list) mesh.geometry.addEventListener('dispose', group.onDispose);
    }
    for (const mesh of list) this.push(meshEntry(mesh, group, priority));
  }

  /** Take a loaded texture up in a frame of its own. */
  addTexture(texture, priority, done) {
    if (!this.renderer) { done(); return; }
    this.push({ mesh: null, group: { left: 1, done }, priority, attributes: [], sent: [], texture, rest: 0 });
  }

  /** Hand over something else in portions: [{ bytes, send() }], a frame's share at a time and in order. */
  addPortions(portions, priority, done) {
    if (!this.renderer) { for (const portion of portions) portion.send(); done(); return; }
    this.push({ mesh: null, group: { left: 1, done }, priority, attributes: [], sent: [], texture: null, rest: 0, portions });
  }

  /**
   * Replace part of a texture, with RGBA bytes, now. The rest of its picture isn't sent again. The smaller copies the
   * graphics chip makes of the whole follow with the `last` part.
   */
  patch(texture, data, x, y, width, height, last = true) {
    if (!this.renderer) return;
    this.renderer.initTexture(texture); // with all its sizes, if it isn't there yet
    this.copy(new THREE.DataTexture(data, width, height), texture, x, y, last);
  }

  // All of `from` to x, y in `texture`, counted from the top left of its picture.
  copy(from, texture, x, y, last) {
    // three.js asks the browser for settings it hasn't made itself, and the browser asks the graphics chip: 41 ms, once.
    const { state } = this.renderer, gl = state && this.renderer.getContext();
    if (state) for (const setting of UNPACK) state.pixelStorei(gl[setting], 0);
    texture.mipmapsAutoUpdate = last;
    this.renderer.copyTextureToTexture(from, texture, null, corner.set(x, texture.flipY ? texture.image.height - y - from.image.height : y));
    texture.mipmapsAutoUpdate = true;
  }

  /** A canvas of signs bigger than a frame's share, in rows. */
  sheet(texture) {
    const { width, height } = texture.image, rows = Math.max(1, Math.floor(this.bytes / (4 * width))), pieces = [];
    for (let y = 0; y < height; y += rows) {
      const count = Math.min(rows, height - y);
      pieces.push({ x: 0, y, width, height: count, paint: ctx => ctx.drawImage(texture.image, 0, y, width, count, 0, 0, width, count) });
    }
    return this.painted(texture, pieces);
  }

  /** The portions of a picture made of pieces: [{ x, y, width, height, paint(ctx) }], each painted from 0, 0. */
  painted(texture, pieces) {
    let band = null;
    return pieces.map(({ x, y, width, height, paint }, i) => ({ bytes: width * height * 4, send: () => {
      if (!band) { // room for the whole picture first, without what is on it
        const { source } = texture, ready = source.dataReady;
        source.dataReady = false;
        this.renderer.initTexture(texture);
        source.dataReady = ready;
        band = new THREE.CanvasTexture(document.createElement('canvas'));
      }
      // By way of a small canvas: some browsers copy the whole source, however little of it is asked for.
      Object.assign(band.image, { width, height }); // clears it, too
      paint(band.image.getContext('2d'));
      const last = i === pieces.length - 1;
      this.copy(band, texture, x, y, last);
      if (last) band.image.width = band.image.height = 0;
    } }));
  }

  /**
   * A picture nobody holds: its pieces (see painted) are painted as they go up, a frame's share at a time, and again
   * after lost graphics. The texture's image is its size alone, { width, height }, with source.dataReady false.
   */
  addPicture(texture, pieces, priority) {
    if (!this.renderer) return;
    if (!this.pictures.has(texture)) texture.addEventListener('dispose', () => this.pictures.delete(texture));
    this.pictures.set(texture, { pieces, priority });
    // Painting takes about as long as sending: half as much per frame.
    const portions = this.painted(texture, pieces).map(({ bytes, send }) => ({ bytes: bytes * 2, send }));
    this.push({ mesh: null, group: { left: 1, done() {} }, priority, attributes: [], sent: [], texture: null, rest: 0, portions, picture: true });
  }

  push(entry) {
    // Never ahead of the one that is part way up.
    let i = this.queue.length;
    while (i > (this.queue[0]?.sent.length ? 1 : 0) && this.queue[i - 1].priority > entry.priority) i--;
    this.queue.splice(i, 0, entry);
  }

  /** Dropping any member cancels its joint reveal, even if that member already drew. */
  drop(...items) {
    if (!items.some(Boolean)) return;
    const dropped = item => items.includes(item);
    for (const list of [this.queue, this.primed]) {
      for (let i = list.length - 1; i >= 0; i--) {
        const entry = list[i], item = entry.mesh || entry.texture;
        if (!item || (!dropped(item) && !entry.group.members?.some(dropped))) continue;
        list.splice(i, 1);
        unwatch(entry.group);
        entry.restore?.();
        if (!entry.drawn) this.free(entry.sent);
      }
    }
  }

  forget(attribute) {
    this.up.delete(attribute);
    if (!this.carrying.has(attribute)) return;
    attribute.onUpload(this.carrying.get(attribute));
    this.carrying.delete(attribute);
  }

  clearCarrier() {
    for (const attribute of this.carrying.keys()) this.forget(attribute);
    this.mesh.geometry.attributes = {};
  }

  // Attributes that are up but whose own mesh was never drawn: three.js frees them with the carrier's geometry.
  free(attributes) {
    if (!attributes.length) return;
    for (const attribute of attributes) this.forget(attribute);
    const { geometry } = this.mesh;
    // A primed mesh can be dropped while the carrier already holds the next block.
    const current = geometry.attributes;
    geometry.attributes = { ...attributes };
    geometry.dispose();
    geometry.attributes = this.waiting ? current : {};
  }

  /** Once per frame, before the scene is drawn. `rush` for an arrival: the whole view is new, so sooner beats smoother. */
  step(rush = 1) {
    if (this.waiting > 0 || (this.primed.length && !this.primed.some(e => e.drawn))) {
      // No frame has been drawn since. If none is coming (a script stepping the game), don't hold anything back.
      if (++this.stalled > 90) this.flush();
      return;
    }
    this.stalled = 0;
    this.mesh.geometry.attributes = {};
    for (let i = this.primed.length - 1; i >= 0; i--) {
      const entry = this.primed[i];
      if (!entry?.drawn) continue; // a preceding callback may have dropped a whole group
      this.primed.splice(i, 1);
      this.complete(entry);
    }
    if (this.primed.length) return;
    let room = this.bytes * rush;
    const full = room;
    while (this.queue.length && room > 0) {
      const entry = this.queue[0];
      if (entry.texture && !entry.portions && entry.mesh && bytesOf(entry.texture) > this.bytes) entry.portions = this.sheet(entry.texture);
      if (entry.portions || entry.texture) {
        const [portion] = entry.portions ?? [{ bytes: bytesOf(entry.texture), send: () => this.renderer.initTexture(entry.texture) }];
        if (portion && portion.bytes > room && room < full) return;
        portion?.send();
        room -= portion?.bytes ?? 0;
        entry.portions?.shift();
        if (entry.portions?.length) continue;
        entry.portions = entry.texture = null;
        if (entry.mesh) continue;
        this.queue.shift();
        this.complete(entry);
        continue;
      }
      entry.attributes = entry.attributes.filter(attribute => !this.up.has(attribute));
      let left = entry.rest;
      for (const attribute of entry.attributes) left += bytesIn(attribute);
      if (left > room && entry.attributes.length) {
        // Too much for this frame's share: as many whole attributes as fit, at least one.
        while (entry.attributes.length && (room === full || bytesIn(entry.attributes[0]) <= room)) {
          const attribute = entry.attributes.shift();
          this.carry(attribute);
          entry.sent.push(attribute);
          room -= bytesIn(attribute);
        }
        return;
      }
      if (left > room && room < full) return;
      this.queue.shift();
      this.prime(entry);
      room -= left;
    }
  }

  carry(attribute) {
    if (this.carrying.has(attribute)) return;
    const { geometry } = this.mesh;
    geometry.attributes['up' + this.waiting] = attribute;
    this.up.add(attribute);
    const { onUploadCallback } = attribute;
    this.carrying.set(attribute, onUploadCallback);
    const uploaded = () => {
      if (attribute.onUploadCallback !== uploaded) return; // a cancelled or earlier attempt
      this.carrying.delete(attribute);
      attribute.onUpload(onUploadCallback);
      onUploadCallback.call(attribute);
    };
    attribute.onUpload(uploaded);
  }

  // One draw of nothing: takes up the index and whatever is left, and sets up the material and vertex layout.
  prime(entry) {
    const { mesh } = entry;
    const { onBeforeRender, onAfterRender, frustumCulled, castShadow, visible } = mesh;
    entry.restore = () => {
      entry.restore = null;
      Object.assign(mesh, { onBeforeRender, onAfterRender, frustumCulled, castShadow, visible });
      mesh.geometry.setDrawRange(0, Infinity);
    };
    mesh.onBeforeRender = () => { if (entry.restore) mesh.geometry.setDrawRange(0, 0); };
    mesh.onAfterRender = () => {
      if (!entry.restore) return; // a delayed callback must not mark a new context's buffers resident
      entry.drawn = true;
      for (const attribute of Object.values(mesh.geometry.attributes)) this.up.add(attribute);
    };
    mesh.frustumCulled = false;
    mesh.castShadow = false; // the shadow pass doesn't look at the draw range
    mesh.visible = true;
    this.primed.push(entry);
  }

  complete(entry) {
    entry.restore?.();
    if (--entry.group.left === 0) {
      unwatch(entry.group);
      entry.group.done();
    }
  }

  /** The graphics chip has forgotten everything: what was part way up starts again. */
  lost() {
    this.clearCarrier();
    this.up = new WeakSet();
    this.stalled = 0;
    // Empty draws, including those already retired from an unfinished group, belong
    // to the old context. Rebuild each joint reveal once, in its original order.
    const pending = this.primed.concat(this.queue);
    const rebuilt = new Set();
    this.primed.length = this.queue.length = 0;
    for (const entry of pending) {
      if (entry.picture) continue; // repainted below, including already finished pictures
      entry.restore?.();
      const { mesh, group, priority } = entry;
      if (!group.members) {
        this.queue.push(mesh ? meshEntry(mesh, group, priority) : entry);
      } else if (!rebuilt.has(group)) {
        rebuilt.add(group);
        group.left = group.members.length;
        for (const member of group.members) this.queue.push(meshEntry(member, group, priority));
      }
    }
    // No partial block needs to stay pinned in front of nearer arrivals now. Keep ties in order.
    this.queue.sort((a, b) => a.priority - b.priority);
    for (const [texture, { pieces, priority }] of this.pictures) this.addPicture(texture, pieces, priority);
  }

  /**
   * Everything that is left counts as done; it goes up when it is first in view, as three.js does by itself. Textures
   * go up here: `done` may close their picture (tiles.js), and a closed one would be black. With `pictures` false they
   * stay in line instead, a share for each of the frames to come (city.js draws some behind the loading screen).
   */
  flush(pictures = true) {
    this.clearCarrier();
    this.stalled = 0;
    const entries = [...this.primed.splice(0), ...this.queue.splice(0)];
    for (const entry of entries) {
      if (!pictures && (entry.portions || entry.texture)) { this.queue.push(entry); continue; }
      if (entry.portions) for (const portion of entry.portions) portion.send();
      else if (entry.texture) this.renderer?.initTexture(entry.texture);
      entry.portions = entry.texture = null;
      this.complete(entry);
    }
  }

  dispose() {
    this.clearCarrier();
    for (const entry of [...this.queue.splice(0), ...this.primed.splice(0)]) {
      unwatch(entry.group);
      entry.restore?.();
      if (!entry.drawn) this.free(entry.sent);
    }
  }
}
