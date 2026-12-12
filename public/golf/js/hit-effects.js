import * as THREE from 'three';

export const HIT_EFFECTS = Object.freeze({ off: 'Off', reduced: 'Reduced', full: 'Blood and gore' });
const STORAGE_KEY = 'golf.hitEffects';
const MAX_DROPS = 192;
const MAX_MARKS = 112;
const TRAIL_STEP = .3;
const TRAIL_DRIPS = 6;
const hash = n => { const s = Math.sin(n * 12.9898) * 43758.5453; return s - Math.floor(s); };

const validPosition = (point) => Array.isArray(point) && point.length === 3 && point.every(Number.isFinite);

export function hitEffectsPreference() {
  try {
    const value = globalThis.localStorage?.getItem(STORAGE_KEY);
    if (Object.hasOwn(HIT_EFFECTS, value)) return value;
  } catch { /* storage can be unavailable */ }
  return 'reduced';
}

function stainTexture() {
  const side = 128;
  const beads = Array.from({ length: 32 }, (_, i) => {
    const angle = i * 2.39996;
    const dist = .72 + .22 * Math.sin(i * 7.1);
    return [dist * Math.cos(angle), dist * Math.sin(angle), .018 + .047 * Math.cos(i * 2.1) ** 4];
  });
  const pixels = new Uint8Array(side * side * 4);
  for (let row = 0; row < side; row++) {
    for (let col = 0; col < side; col++) {
      const x = (col + 0.5 - side / 2) / (side / 2);
      const z = (row + 0.5 - side / 2) / (side / 2);
      const angle = Math.atan2(z, x);
      const edge = .61 + .076 * Math.cos(angle * 5 + .6) + .086 * Math.sin(angle * 9)
        + .047 * Math.sin(angle * 21) + .029 * Math.cos(angle * 56 + .5);
      const distance = Math.hypot(x, z * 1.22);
      const core = Math.max(0, Math.min(1, (edge - distance) * 40));
      let spots = 0;
      for (const [cx, cz, r] of beads) {
        const coverage = (r * r - (x - cx) ** 2 - (z - cz) ** 2) * 970;
        spots = Math.max(spots, Math.min(1, coverage));
      }
      const gloss = 186 + 58 * Math.exp(-((distance - edge + .07) ** 2) * 115);
      pixels.set([gloss, gloss, gloss, Math.round(249 * Math.max(core, spots))], (row * side + col) * 4);
    }
  }
  const texture = new THREE.DataTexture(pixels, side, side);
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

function instanceBatch(geometry, material, capacity) {
  const mesh = new THREE.InstancedMesh(geometry, material, capacity);
  mesh.count = 0;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  return mesh;
}

export class HitEffects {
  constructor(parent, heightAt, { level = hitEffectsPreference(), random = Math.random } = {}) {
    this.level = Object.hasOwn(HIT_EFFECTS, level) ? level : 'reduced';
    this.heightAt = heightAt;
    this.random = random;
    this.drops = [];
    this.marks = [];
    this.settling = [];
    this.direction = new THREE.Vector3();
    this.up = new THREE.Vector3(0, 1, 0);
    this.euler = new THREE.Euler();
    this.transform = new THREE.Object3D();
    this.color = new THREE.Color();
    this.droplets = instanceBatch(new THREE.IcosahedronGeometry(1, 0),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.26 }), MAX_DROPS);
    this.stains = instanceBatch(new THREE.PlaneGeometry(1, 1),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .47, map: stainTexture(), transparent: true, opacity: .94,
        depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }), MAX_MARKS);
    parent.add(this.droplets, this.stains);
  }

  setLevel(level) {
    if (!Object.hasOwn(HIT_EFFECTS, level) || this.level === level) return;
    this.level = level;
    try { globalThis.localStorage?.setItem(STORAGE_KEY, level); } catch { /* storage can be unavailable */ }
    this.marks.length = this.settling.length = this.drops.length = 0;
    this.stains.count = this.droplets.count = 0;
  }

  burst(point, from, time, { intense = false, body = null, light = false } = {}) {
    if (this.level === 'off' || !validPosition(point) || !Number.isFinite(time)) return;
    const full = this.level === 'full';
    const random = this.random;
    const [x, y, z] = point;
    const heading = validPosition(from) ? Math.atan2(z - from[2], x - from[0]) : random() * Math.PI * 2;
    if (full) return this.fullBurst(x, y, z, heading, from, time, intense, body, light);
    const count = 4;
    for (let i = 0; i < count; i++) {
      const angle = heading + (random() - .5) * (i % 3 ? 1.46 : 4.2);
      const size = random() ** 2;
      const speed = (.44 + random() * (intense ? 5.1 : 3.3)) * (1 - size * .42) * (light ? .54 : 1);
      const radius = full ? (.009 + size * .028) * (light ? .72 : 1) : .022 + .016 * size;
      this.drops.push({ x, y, z, vx: speed * Math.cos(angle), vz: speed * Math.sin(angle),
        vy: -.8 + random() * (intense ? 4.5 : 3), radius, born: time, drag: 2.7 - 2 * size,
        dark: random(), until: time + (full ? 1.55 : .16 + .1 * random()), mark: full && (size > .15 || i % 5 === 0) });
    }
    this.capDrops();
  }

  capDrops() {
    if (this.drops.length > MAX_DROPS) this.drops.splice(0, this.drops.length - MAX_DROPS);
  }

  // Full mode: a tight directional jet, a wider mist and a ring of quick small specks.
  fullBurst(x, y, z, heading, from, time, intense, body, light) {
    const random = this.random;
    let rise = 0;
    if (validPosition(from)) {
      const reach = Math.max(.5, Math.hypot(x - from[0], z - from[2]));
      rise = Math.max(-.6, Math.min(.6, (y - from[1]) / reach));
    }
    if (intense) {
      // Delay until after the slide. A reference only lives for the first second.
      const bx = Number.isFinite(body?.x) ? body.x : x, bz = Number.isFinite(body?.z) ? body.z : z;
      this.settling.push({ x, y, z, heading, body, at: time + .82, lastX: bx, lastZ: bz, drips: 0,
        seed: Math.floor(random() * 997) });
      if (this.settling.length > 12) this.settling.shift();
    }
    const scale = light ? .54 : 1;
    const count = intense ? 30 : light ? 6 : 16;
    for (let i = 0; i < count; i++) {
      const jet = i % 4 !== 3;
      const angle = heading + (random() - .5) * (jet ? .72 : 3.6);
      const size = random() ** 2;
      const speed = (jet ? 1.3 + random() * (intense ? 4.4 : 3) : .4 + random() * 1.6) * (1 - size * .42) * scale;
      this.drops.push({ x, y, z, vx: speed * Math.cos(angle), vz: speed * Math.sin(angle),
        vy: -.5 + random() * (intense ? 3.4 : 2.4) + rise * speed, radius: (.009 + size * .028) * (light ? .72 : 1),
        born: time, drag: 2.7 - 2 * size, dark: random(), until: time + 1.55, mark: size > .15 || i % 5 === 0 });
    }
    const specks = intense ? 12 : light ? 2 : 6;
    for (let i = 0; i < specks; i++) {
      const angle = heading + (random() - .5) * 1.2;
      const speed = (2 + random() * 3) * scale;
      this.drops.push({ x, y, z, vx: speed * Math.cos(angle), vz: speed * Math.sin(angle),
        vy: -1.2 + random() * 1.4 + rise * speed, radius: .004 + .004 * random(), born: time, drag: 3.2,
        dark: random(), until: time + 1.2, mark: true, speck: true });
    }
    this.capDrops();
  }

  // Fits a mark to the floor under it. Large marks shrink until they sit on one plane, so a
  // pool never hangs over a curb, step or interior floor edge; water and steep ground reject it.
  stain(x, y, z, angle, size, born, pool = false, { stretch = 1, kind = pool ? 'pool' : 'drop', flowing = false } = {}) {
    if (!Number.isFinite(y) || !Number.isFinite(x) || !Number.isFinite(z)) return null;
    let normal = null;
    for (let attempt = 0; attempt < 3 && !normal; attempt++) {
      const sample = Math.max(.08, size * .26);
      const dx = this.heightAt(x + sample, z, y);
      const dz = this.heightAt(x, z + sample, y);
      let fits = Number.isFinite(dx) && Number.isFinite(dz);
      const n = fits && new THREE.Vector3(y - dx, sample, y - dz).normalize();
      fits = fits && n.y >= .75;
      if (fits && size > .14) {
        const r = size * .42;
        for (const [ox, oz] of [[r, 0], [-r, 0], [0, r], [0, -r]]) {
          const h = this.heightAt(x + ox, z + oz, y);
          if (!Number.isFinite(h) || Math.abs(h - (y - (n.x * ox + n.z * oz) / n.y)) > .05) { fits = false; break; }
        }
      }
      if (fits) normal = n;
      else if (size <= .14) return null;
      else size *= .62;
    }
    if (!normal) return null;
    const slope = Math.hypot(normal.x, normal.z) / normal.y;
    let flow = 0, fx = 0, fz = 0;
    if (flowing && slope > .04) {
      // Pools creep downhill and lengthen along the fall line.
      fx = normal.x / Math.hypot(normal.x, normal.z);
      fz = normal.z / Math.hypot(normal.x, normal.z);
      angle = Math.atan2(fz, fx);
      flow = Math.min(.9, slope * 3.2) * size;
    }
    const rotation = new THREE.Quaternion().setFromUnitVectors(this.up, normal);
    rotation.multiply(this.transform.quaternion.setFromEuler(this.euler.set(-Math.PI / 2, 0, -angle)));
    if (this.marks.length >= MAX_MARKS) {
      const firstDrop = this.marks.findIndex(m => !m.pool);
      this.marks.splice(Math.max(0, firstDrop), 1);
    }
    const mark = { x, y: y + .026, z, rotation, pool, size, born, until: born + (pool ? 39 : 22), kind,
      stretch: Math.max(1, Math.min(2.8, stretch)), aspect: pool ? .87 : .6, flow, fx, fz, slope,
      dry: kind === 'pool' || kind === 'lobe' ? .045 : kind === 'speck' ? .2 : .12 };
    this.marks.push(mark);
    return mark;
  }

  // Drips follow a sliding body at a fixed spacing along its path, so the trail is the
  // same at any frame rate. Each drip falls a short way and leaves its own mark.
  trail(p, time) {
    const body = p.body;
    if (!body || body.state !== 'down' || p.drips >= TRAIL_DRIPS || !Number.isFinite(body.x) || !Number.isFinite(body.z)) return;
    let dx = body.x - p.lastX, dz = body.z - p.lastZ, dist = Math.hypot(dx, dz);
    while (dist >= TRAIL_STEP && p.drips < TRAIL_DRIPS) {
      const ux = dx / dist, uz = dz / dist;
      p.lastX += ux * TRAIL_STEP;
      p.lastZ += uz * TRAIL_STEP;
      const n = hash(p.seed + ++p.drips), side = (hash(p.seed * 3 + p.drips) - .5) * .16;
      const x = p.lastX - uz * side, z = p.lastZ + ux * side;
      const floor = this.heightAt(x, z, p.y);
      if (Number.isFinite(floor)) {
        this.drops.push({ x, y: floor + .3, z, vx: ux * .35, vz: uz * .35, vy: 0, radius: .011 + .01 * n,
          born: time, drag: 2, dark: n, until: time + 1, mark: true, trail: true, angle: Math.atan2(uz, ux) });
      }
      dx = body.x - p.lastX; dz = body.z - p.lastZ; dist = Math.hypot(dx, dz);
    }
    this.capDrops();
  }

  pool(p) {
    const x = (p.body?.x ?? p.x) + .17 * Math.cos(p.heading);
    const z = (p.body?.z ?? p.z) + .17 * Math.sin(p.heading);
    const size = .89 + .33 * this.random();
    const main = this.stain(x, this.heightAt(x, z, p.y), z, p.heading, size, p.at, true, { flowing: true });
    if (!main) return;
    // Two offset lobes that spread a little later make an irregular outline.
    for (let i = 0; i < 2; i++) {
      const a = p.heading + (this.random() - .5) * 2.8, d = main.size * (.26 + .2 * this.random());
      const lx = x + d * Math.cos(a), lz = z + d * Math.sin(a);
      this.stain(lx, this.heightAt(lx, lz, p.y), lz, this.random() * Math.PI * 2,
        main.size * (.36 + .22 * this.random()), p.at + .25 + .5 * this.random(), true, { kind: 'lobe', flowing: true });
    }
  }

  draw(time) {
    if (!Number.isFinite(time)) return;
    let live = 0;
    for (const p of this.settling) {
      if (time < p.at) { this.trail(p, time); this.settling[live++] = p; continue; }
      if (time > p.at + 1.5 || (p.body && p.body.state !== 'down')) continue;
      this.trail(p, time);
      this.pool(p);
    }
    this.settling.length = live;
    live = 0;
    for (const p of this.drops) {
      const age = time - p.born;
      if (p.until <= time || age < 0) continue;
      // Solve linear drag and gravity analytically. Bisection finds the contact
      // point even for a fast droplet that crossed grade between two frames.
      const terminal = 9.81 / p.drag;
      const position = t => {
        const interval = -Math.expm1(-p.drag * t) / p.drag;
        return this.transform.position.set(p.x + p.vx * interval,
          p.y + (p.vy + terminal) * interval - terminal * t, p.z + p.vz * interval);
      };
      const pos = position(age);
      let floor = this.heightAt(pos.x, pos.z, p.y);
      if (Number.isFinite(floor) && pos.y <= floor + .012) {
        if (p.mark && this.level === 'full') {
          let lo = 0, hi = age;
          for (let i = 0; i < 6; i++) {
            const mid = (lo + hi) / 2;
            position(mid);
            floor = this.heightAt(pos.x, pos.z, p.y);
            if (Number.isFinite(floor) && pos.y <= floor + .012) hi = mid;
            else lo = mid;
          }
          position(hi);
          // Shallow, fast arrivals leave longer streaks than drops that land straight down.
          const fade = Math.exp(-p.drag * hi);
          const along = Math.hypot(p.vx, p.vz) * fade;
          const down = Math.abs((p.vy + terminal) * fade - terminal);
          const kind = p.speck ? 'speck' : p.trail ? 'trail' : 'drop';
          this.stain(pos.x, this.heightAt(pos.x, pos.z, p.y), pos.z, p.angle ?? Math.atan2(p.vz, p.vx),
            p.speck ? .03 + 4 * p.radius : .047 + 5.6 * p.radius, p.born + hi, false,
            { kind, stretch: 1 + .7 * along / Math.max(.6, down) });
        }
        continue;
      }
      const speed = Math.exp(-p.drag * age);
      const direction = this.direction.set(p.vx * speed, (p.vy + terminal) * speed - terminal, p.vz * speed);
      const r = p.radius * Math.min(1, (p.until - time) * 12);
      this.transform.scale.set(.74 * r, r * (1 + direction.length() * .3), .74 * r);
      this.transform.quaternion.setFromUnitVectors(this.up, direction.normalize());
      this.transform.updateMatrix();
      this.droplets.setMatrixAt(live, this.transform.matrix);
      this.color.setRGB(.23 + .26 * p.dark + (p.speck ? .06 : 0), .006 + .009 * p.dark, .011);
      this.droplets.setColorAt(live, this.color);
      this.drops[live++] = p;
    }
    this.drops.length = this.droplets.count = live;
    if (live) {
      this.droplets.instanceMatrix.needsUpdate = true;
      this.droplets.instanceColor.needsUpdate = true;
    }
    live = 0;
    for (const mark of this.marks) {
      if (mark.until <= time) continue;
      const age = Math.max(0, time - mark.born);
      // A lobe waits for its parent pool to reach it.
      const shown = time >= mark.born || !mark.pool ? 1 : 0;
      const growth = mark.pool ? 1 - .84 * Math.exp(-age * .92) : Math.min(1, .52 + age * 8);
      const scale = shown * mark.size * growth * Math.min(1, (mark.until - time) / 4);
      // Downhill creep: the uphill edge stays put while the pool lengthens along the slope.
      const run = mark.flow * (1 - Math.exp(-age * .3));
      const half = run * .5 * growth;
      this.transform.position.set(mark.x + mark.fx * half, mark.y - mark.slope * half, mark.z + mark.fz * half);
      this.transform.quaternion.copy(mark.rotation);
      this.transform.scale.set(scale * mark.stretch + run * growth * shown, scale * mark.aspect / Math.sqrt(mark.stretch), 1);
      this.transform.updateMatrix();
      this.stains.setMatrixAt(live, this.transform.matrix);
      // Fresh glossy crimson ages into a dark, browner dried tone; small marks dry first.
      const dry = 1 - Math.exp(-age * mark.dry), wet = Math.exp(-age * .9);
      this.color.setRGB((.29 + .07 * wet) * (1 - dry) + .1 * dry, .006 * (1 - dry) + .03 * dry, .011 * (1 - dry) + .019 * dry);
      this.stains.setColorAt(live, this.color);
      this.marks[live++] = mark;
    }
    this.marks.length = this.stains.count = live;
    if (live) {
      this.stains.instanceMatrix.needsUpdate = true;
      this.stains.instanceColor.needsUpdate = true;
    }
  }

  dispose() {
    for (const mesh of [this.stains, this.droplets]) {
      mesh.removeFromParent();
      mesh.dispose();
      mesh.geometry.dispose();
      mesh.material.map?.dispose();
      mesh.material.dispose();
    }
  }
}
