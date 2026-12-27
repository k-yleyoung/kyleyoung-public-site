// Local-only: architectural replica of the World Trade Center Twin Towers (1 WTC & 2 WTC)
// with Austin J. Tobin Plaza, Fritz Koenig's Sphere fountain, Gothic trident base arches,
// instanced silver perimeter columns, rooftop observation deck, helipad, and express elevator.
import * as THREE from 'three';
import { SURFACE } from './config.js';
import { newHeli } from './vehicle.js';
import { ignoreKey, screenBusy, show } from './local-gate.js';
import { joinStill } from './still-meshes.js';

export const WTC = [-100, 600];
const NORTH = [WTC[0] - 25, WTC[1]];
const SOUTH = [WTC[0] + 25, WTC[1]];
const ELEVATOR = [SOUTH[0], SOUTH[1] + 19]; // Plaza lobby door on South Tower south face
const HALF = 15.6; // 31.2 m x 31.2 m tower plan (1:2 architectural scale of 63.4 m original)
const CHAMFER = 1.4;
const NORTH_H = 208;
const SOUTH_H = 206;
const SPIRE_H = 52;
const PLAZA_W = 54;
const PLAZA_D = 42;
const APRON = 68;
const REACH_X = APRON, REACH_Z = PLAZA_D + APRON - PLAZA_W; // how far from its centre the plaza changes the ground
export const WTC_NORTH = NORTH;
export const WTC_SOUTH = SOUTH;
export const WTC_HALF = HALF;
export const WTC_HEIGHTS = Object.freeze({ north: NORTH_H, south: SOUTH_H });
export const WTC_PLAZA = Object.freeze({ width: PLAZA_W, depth: PLAZA_D });

function chamferPoly(cx, cz, h = HALF, c = CHAMFER) {
  return [
    [cx - h + c, cz - h], [cx + h - c, cz - h],
    [cx + h, cz - h + c], [cx + h, cz + h - c],
    [cx + h - c, cz + h], [cx - h + c, cz + h],
    [cx - h, cz + h - c], [cx - h, cz - h + c],
  ];
}

// Chamfered square cross-section extruded vertically (low draw count, exact architectural corners).
function towerCoreGeo(height, width = HALF * 2, chamfer = CHAMFER) {
  const s = new THREE.Shape(), h = width / 2, c = chamfer;
  s.moveTo(-h + c, -h); s.lineTo(h - c, -h);
  s.lineTo(h, -h + c); s.lineTo(h, h - c);
  s.lineTo(h - c, h); s.lineTo(-h + c, h);
  s.lineTo(-h, h - c); s.lineTo(-h, -h + c); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: height, bevelEnabled: false, steps: 1 });
  g.rotateX(-Math.PI / 2);
  return g;
}

/** Flatten the plaza terrace and register 1 WTC & 2 WTC solid collision footprints on the world. */
export function wtcBase(world) {
  const floor = wtcGround(world);
  const list = world.course?.buildings;
  if (Array.isArray(list)) {
    if (!list.some(b => b?.id === 'wtc:north')) {
      list.push(
        { id: 'wtc:north', name: 'One World Trade Center (North Tower)', kind: 'civic', custom: true, poly: chamferPoly(NORTH[0], NORTH[1]), height: NORTH_H, ridge: NORTH_H },
        { id: 'wtc:south', name: 'Two World Trade Center (South Tower)', kind: 'civic', custom: true, poly: chamferPoly(SOUTH[0], SOUTH[1]), height: SOUTH_H, ridge: SOUTH_H },
      );
    }
  }
  return floor;
}

/**
 * The plaza terrace's ground: its floor height, and the world's height, surface and walking queries flattened to it.
 * Fixed arguments, no rest arrays: these run for every query in the game. city.js installs them at load, before any
 * object uses the world as a prototype, so the queries' optimised code stays valid.
 */
export function wtcGround(world) {
  if (world.wtcFloor != null) return world.wtcFloor;
  const ground = world.heightAt.bind(world), surface = world.surfaceAt.bind(world);
  let high = -Infinity, low = Infinity;
  for (let x = -PLAZA_W; x <= PLAZA_W; x += 4) {
    for (let z = -PLAZA_D; z <= PLAZA_D; z += 4) {
      const y = ground(WTC[0] + x, WTC[1] + z);
      high = Math.max(high, y);
      low = Math.min(low, y);
    }
  }
  const floor = high + 1.2;
  world.wtcFloor = floor;
  world.wtcLow = low - 0.8;

  const boxDist = (x, z) => Math.max(Math.abs(x - WTC[0]) - PLAZA_W, Math.abs(z - WTC[1]) - PLAZA_D);
  // Every height and surface query in the game comes through here, and nearly all are elsewhere in town. Comparing with
  // fixed edges, instead of subtracting, leaves no number behind for the collector.
  const x0 = WTC[0] - REACH_X, x1 = WTC[0] + REACH_X, z0 = WTC[1] - REACH_Z, z1 = WTC[1] + REACH_Z;
  const elsewhere = (x, z) => x >= x1 || x <= x0 || z >= z1 || z <= z0;
  (world.reshaped ??= []).push([x0, z0, x1, z1]); // roam-map.js reads the raster itself everywhere else
  const flat = (before) => (x, z, e) => {
    if (elsewhere(x, z)) return before(x, z, e);
    const d = boxDist(x, z), y = before(x, z, e);
    if (d <= 0) return floor;
    const radial = Math.hypot(Math.max(0, Math.abs(x - WTC[0]) - PLAZA_W), Math.max(0, Math.abs(z - WTC[1]) - PLAZA_D));
    const margin = APRON - PLAZA_W;
    if (radial >= margin) return y;
    const t = radial / margin, ease = t * t * (3 - 2 * t);
    return floor + (y - floor) * ease;
  };
  for (const name of ['heightAt', 'terrainHeightAt']) if (world[name]) world[name] = flat(world[name].bind(world));
  world.surfaceAt = (x, z) => !elsewhere(x, z) && boxDist(x, z) < 2 ? SURFACE.ROAD : surface(x, z);
  world.surfaceAt.pavedOver = true; // still the map's raster, with pavement on top (vehicle.js openGround)

  const inTower = (cx, cz, x, z, pad = 0) => Math.abs(x - cx) <= HALF + pad && Math.abs(z - cz) <= HALF + pad;
  const prevWalk = world.walkHeightAt?.bind(world);
  world.walkHeightAt = (x, z, y) => {
    if (y > floor + SOUTH_H - 8 && inTower(SOUTH[0], SOUTH[1], x, z, -0.15)) return floor + SOUTH_H;
    if (y > floor + NORTH_H - 8 && inTower(NORTH[0], NORTH[1], x, z, -0.15)) return floor + NORTH_H;
    return prevWalk ? prevWalk(x, z, y) : world.heightAt(x, z, y);
  };
  return floor;
}

function buildComplex(base, low, world) {
  const g = new THREE.Group();
  g.name = 'wtc-replica';
  const lambert = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, ...extra });
  const phong = (color, specular = 0x99b3cc, shininess = 75) => new THREE.MeshPhongMaterial({ color, specular, shininess });
  const m4 = new THREE.Matrix4(), p3 = new THREE.Vector3(), q4 = new THREE.Quaternion(), s3 = new THREE.Vector3();

  // ---- Austin J. Tobin Plaza terrace, retaining apron & perimeter approach steps ----
  const slabH = Math.max(2.5, base - low + 0.4);
  const plaza = new THREE.Mesh(new THREE.BoxGeometry(PLAZA_W * 2, slabH, PLAZA_D * 2), lambert(0xa7a39b));
  plaza.position.set(WTC[0], base - slabH / 2 + 0.02, WTC[1]);
  plaza.receiveShadow = true;
  g.add(plaza);

  // Granite grid inlay + central circular fountain plaza apron
  const courtyard = new THREE.Mesh(new THREE.BoxGeometry(PLAZA_W * 2 - 4, 0.05, PLAZA_D * 2 - 4), lambert(0xbcb7ae));
  courtyard.position.set(WTC[0], base + 0.025, WTC[1]);
  courtyard.receiveShadow = true;
  g.add(courtyard);

  // Gentle approach ramps on South & North sides connecting Tobin Plaza seamlessly to terrain
  for (const side of [-1, 1]) {
    const ramp = new THREE.Mesh(new THREE.BoxGeometry(24, 0.3, 14), lambert(0x9a968e));
    const edgeZ = WTC[1] + side * (PLAZA_D + 6.5);
    const outerY = world.heightAt(WTC[0], WTC[1] + side * (PLAZA_D + 13));
    const dy = base - outerY;
    ramp.position.set(WTC[0], (base + outerY) / 2 - 0.1, edgeZ);
    ramp.rotation.x = side * Math.atan2(dy, 13);
    ramp.receiveShadow = true;
    g.add(ramp);
  }

  // ---- Fritz Koenig's Sphere Fountain at plaza center ----
  const fountain = new THREE.Group();
  fountain.position.set(WTC[0], base, WTC[1]);
  const basin = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 7.8, 0.65, 32), lambert(0x6e6a64));
  basin.position.y = 0.32;
  const water = new THREE.Mesh(new THREE.CylinderGeometry(6.6, 6.6, 0.08, 32), phong(0x3a92a8, 0xd8f6ff, 95));
  water.position.y = 0.56;
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 2.2, 1.3, 24), lambert(0x524f4b));
  plinth.position.y = 0.85;
  const sphere = new THREE.Mesh(new THREE.IcosahedronGeometry(2.1, 2), phong(0xc49545, 0xffe4a8, 100));
  sphere.position.y = 3.2;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.18, 0.16, 8, 32), phong(0xa67c37, 0xffdc96, 90));
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 3.2;
  fountain.add(basin, water, plinth, sphere, ring);
  g.add(fountain);

  // ---- Shared Materials for 1 WTC & 2 WTC ----
  const glass = phong(0x283647, 0xa8c8e6, 95);
  const mechBand = lambert(0x1b2129);
  const columnMat = phong(0xd0d6dc, 0xf4f8ff, 80);
  const lobbyGlow = new THREE.MeshBasicMaterial({ color: 0xf4d89a });
  const roofDark = lambert(0x35393e);
  const spireMat = phong(0xe2e6eb, 0xffffff, 85);

  const beacons = [];
  const towers = {};

  for (const [cx, cz, height, north] of [[NORTH[0], NORTH[1], NORTH_H, true], [SOUTH[0], SOUTH[1], SOUTH_H, false]]) {
    const key = north ? 'north' : 'south';
    const tower = new THREE.Group();
    tower.name = 'wtc-' + key;
    tower.userData = { tower: key, cx, cz, height, base, half: HALF };
    towers[key] = tower;
    g.add(tower);
    const columns = []; // [x, y, z, sx, sy, sz] per tower so either can fall alone
    const addCol = (x, y, z, sx, sy, sz) => columns.push([x, y, z, sx, sy, sz]);

    const core = new THREE.Mesh(towerCoreGeo(height - 0.8, HALF * 2 - 0.6, CHAMFER), glass);
    core.position.set(cx, base, cz);
    core.castShadow = true;
    core.receiveShadow = true;
    tower.add(core);

    // Warm cathedral lobby glow behind the 18m Gothic arch colonnade
    const lobby = new THREE.Mesh(towerCoreGeo(15.5, HALF * 2 - 1.4, CHAMFER), lobbyGlow);
    lobby.position.set(cx, base + 0.5, cz);
    tower.add(lobby);

    // Two authentic dark mechanical equipment bands + rooftop crown mechanical/restaurant band
    for (const frac of [0.39, 0.72]) {
      const band = new THREE.Mesh(towerCoreGeo(7.5, HALF * 2 + 0.25, CHAMFER), mechBand);
      band.position.set(cx, base + height * frac, cz);
      tower.add(band);
    }
    if (north) {
      // Windows on the World warm illuminated upper restaurant floor band
      const wotw = new THREE.Mesh(towerCoreGeo(4.8, HALF * 2 - 0.2, CHAMFER), lobbyGlow);
      wotw.position.set(cx, base + height - 12, cz);
      tower.add(wotw);
    }

    // Parapet hat & rooftop slab
    const roof = new THREE.Mesh(towerCoreGeo(0.9, HALF * 2 + 0.4, CHAMFER), roofDark);
    roof.position.set(cx, base + height - 0.9, cz);
    roof.receiveShadow = true;
    tower.add(roof);

    // Perimeter columns: 15 tight vertical silver pinstripes per face + 7 Gothic Vierendeel lobby arches
    const nCols = 15, span = HALF * 2 - 3.6;
    for (let face = 0; face < 4; face++) {
      const fx = face === 1 ? 1 : face === 3 ? -1 : 0;
      const fz = face === 0 ? 1 : face === 2 ? -1 : 0;
      const tx = fz !== 0 ? 1 : 0, tz = fx !== 0 ? 1 : 0;
      for (let i = 0; i < nCols; i++) {
        const u = (i / (nCols - 1) - 0.5) * span;
        const px = cx + fx * (HALF - 0.05) + tx * u;
        const pz = cz + fz * (HALF - 0.05) + tz * u;
        addCol(px, base + 17 + (height - 17) / 2, pz, fx ? 0.48 : 0.42, height - 17, fz ? 0.48 : 0.42);
      }
      // 6 iconic heavy Gothic arch base tridents (triple-merged piers supporting upper mullions)
      for (let i = 0; i < 6; i++) {
        const u = ((i + 0.5) / 6 - 0.5) * span;
        const px = cx + fx * (HALF + 0.15) + tx * u;
        const pz = cz + fz * (HALF + 0.15) + tz * u;
        addCol(px, base + 9, pz, fx ? 0.85 : 0.78, 18, fz ? 0.85 : 0.78);
        // Trident upper fork cross-brace at y = 16.5 m
        addCol(px, base + 16.6, pz, fx ? 0.75 : 4.2, 1.3, fz ? 0.75 : 4.2);
      }
    }
    // Corner chamfer vertical structural pilasters
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      addCol(cx + sx * (HALF - 0.3), base + height / 2, cz + sz * (HALF - 0.3), 1.3, height, 1.3);
    }

    if (north) {
      // North Tower (1 WTC): octagonal stepped pedestal + 52m broadcast spire & blinking aviation beacons
      const ped = new THREE.Mesh(new THREE.BoxGeometry(8.5, 4.5, 8.5), roofDark);
      ped.position.set(cx, base + height + 2.2, cz);
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 3.6, 8, 8), spireMat);
      collar.position.set(cx, base + height + 6, cz);
      const mast1 = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.8, 26, 8), spireMat);
      mast1.position.set(cx, base + height + 22, cz);
      const mast2 = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.75, 22, 8), spireMat);
      mast2.position.set(cx, base + height + 44, cz);
      const redRing = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 1.6, 12), lambert(0xd62828));
      redRing.position.set(cx, base + height + 34, cz);
      const tipLight = new THREE.Mesh(new THREE.SphereGeometry(0.8, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff2a2a }));
      tipLight.position.set(cx, base + height + SPIRE_H + 3.2, cz);
      beacons.push(tipLight);
      tower.add(ped, collar, mast1, mast2, redRing, tipLight);
    } else {
      // South Tower (2 WTC): Top of the World Observation Deck + painted H Helipad + corner beacons
      const obs = new THREE.Mesh(new THREE.RingGeometry(10.5, 13.8, 4), lambert(0x888d94, { side: THREE.DoubleSide }));
      obs.rotation.x = -Math.PI / 2; obs.rotation.z = Math.PI / 4;
      obs.position.set(cx, base + height + 0.08, cz);
      const circle = new THREE.Mesh(new THREE.RingGeometry(6.2, 6.9, 36), new THREE.MeshBasicMaterial({ color: 0xf4f0d8, side: THREE.DoubleSide }));
      circle.rotation.x = -Math.PI / 2;
      circle.position.set(cx, base + height + 0.11, cz);
      const barMat = new THREE.MeshBasicMaterial({ color: 0xf4f0d8 });
      for (const sx of [-2.2, 2.2]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.06, 6.2), barMat);
        leg.position.set(cx + sx, base + height + 0.11, cz);
        tower.add(leg);
      }
      const cross = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.06, 0.9), barMat);
      cross.position.set(cx, base + height + 0.11, cz);
      tower.add(obs, circle, cross);
      const corners = new THREE.Group();
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        const b = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff2a2a }));
        b.position.set(cx + sx * (HALF - 1.2), base + height + 0.6, cz + sz * (HALF - 1.2));
        corners.add(b);
      }
      joinStill(corners); // the four blink together
      beacons.push(corners);
      tower.add(corners);
    }

    // Batch this tower's silver exterior mullions & Gothic arch columns into one InstancedMesh draw call.
    const inst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), columnMat, columns.length);
    inst.castShadow = true;
    inst.receiveShadow = true;
    inst.name = 'wtc-columns-' + key;
    for (let i = 0; i < columns.length; i++) {
      const [x, y, z, sx, sy, sz] = columns[i];
      m4.compose(p3.set(x, y, z), q4, s3.set(sx, sy, sz));
      inst.setMatrixAt(i, m4);
    }
    inst.instanceMatrix.needsUpdate = true;
    tower.add(inst);
    joinStill(tower, beacons);
  }
  g.userData.beacons = beacons;
  g.userData.towers = towers;
  return g;
}

export class WorldTradeCenter {
  constructor(roam) {
    this.roam = roam;
    this.model = null;
    this.nearDoor = false;
    this.onRoof = false;
    // The elevator prompt is also a button, so a tap or a click rides it as G does.
    this.hint = document.createElement('button');
    this.hint.type = 'button';
    this.hint.style.cssText = 'position:fixed;left:50%;bottom:calc(130px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:1002;display:none;padding:10px 18px;background:#0f1c17ee;color:#f3efe2;border:1px solid #f7cf78aa;border-radius:20px;font:700 15px system-ui;max-width:calc(100vw - 24px);box-sizing:border-box;cursor:pointer;touch-action:manipulation';
    this.hint.onclick = () => { if (this.nearDoor || this.onRoof) this.rideElevator(); this.hint.blur(); };
    document.body.append(this.hint);
    addEventListener('keydown', e => {
      if (e.repeat || e.code !== 'KeyG' || ignoreKey(this.roam, e)) return;
      if (this.nearDoor || this.onRoof) { e.preventDefault(); this.rideElevator(); } // ahead of the fire kit's G
    }, true);
    setInterval(() => this.tick(), 200);
  }

  init() {
    const w = this.roam.world;
    const base = wtcBase(w);
    const inTower = (cx, cz, x, z, r = 0) => Math.abs(x - cx) < HALF + r && Math.abs(z - cz) < HALF + r;
    const env = this.roam.env;
    if (env && !env._wtcWrapped) {
      env._wtcWrapped = true;
      const baseBlocked = env.blocked.bind(env);
      env.blocked = (x, z, radius, y) => {
        if (y > base + SOUTH_H - 8 && inTower(SOUTH[0], SOUTH[1], x, z, -0.35)) return false;
        if (y > base + NORTH_H - 8 && inTower(NORTH[0], NORTH[1], x, z, -0.35)) return false;
        if (!(y > base + SOUTH_H - 8) && (inTower(NORTH[0], NORTH[1], x, z, radius) || inTower(SOUTH[0], SOUTH[1], x, z, radius))) return true;
        return baseBlocked(x, z, radius, y);
      };
    }
    if (this.roam.vehicles && !this.roam.vehicles.has('wtc:heli')) {
      this.roam.addVehicle(newHeli([SOUTH[0], SOUTH[1]], Math.PI, { id: 'wtc:heli' }));
      const hv = this.roam.vehicles.get('wtc:heli');
      if (hv) hv.y = base + SOUTH_H + 0.05;
    }
    const marks = (globalThis.localMapMarks ??= []);
    if (!marks.some(m => m.name === 'Twin Towers')) {
      marks.push({ kind: 'place', name: 'Twin Towers', pos: WTC, colour: '#7fd4ff', mark: 'WT', priority: 2 });
    }
    if (!this.roam.hud?.mapLabels?.some(l => l.text === 'Twin Towers (WTC)')) {
      this.roam.hud?.mapLabels?.push({ pos: WTC, text: 'Twin Towers (WTC)' });
    }
  }

  async rideElevator() {
    const r = this.roam, p = r.player;
    if (p.mode !== 'foot') return;
    const base = r.world.wtcFloor ?? r.world.heightAt(...WTC);
    if (this.onRoof) {
      await r.teleport(ELEVATOR[0], ELEVATOR[1], 0);
      r.hud?.toast('Express elevator down to Austin J. Tobin Plaza', 'good');
    } else {
      const destY = base + SOUTH_H + 0.05;
      await r.teleport(SOUTH[0] + 10, SOUTH[1] + 10, Math.PI * 0.25);
      p.y = destY;
      if (r.avatar) { r.avatar.y = destY; r.avatar.onGround = true; }
      r.cam.fresh = true;
      r.hud?.toast('Top of the World Observation Deck · 2 WTC Roof', 'good');
    }
  }

  tick() {
    const scene = this.roam.vviews?.group.parent;
    if (scene && !this.model) {
      const base = wtcBase(this.roam.world);
      this.model = buildComplex(base, this.roam.world.wtcLow, this.roam.world);
      scene.add(this.model);
    }
    if (this.model?.userData?.beacons) {
      const on = Math.floor(Date.now() / 650) % 2 === 0;
      for (const b of this.model.userData.beacons) b.visible = on;
    }
    const p = this.roam.player;
    const base = this.roam.world.wtcFloor ?? 230;
    this.nearDoor = p?.mode === 'foot' && Math.hypot(p.x - ELEVATOR[0], p.z - ELEVATOR[1]) < 6 && Math.abs(p.y - base) < 4;
    this.onRoof = p?.mode === 'foot' && Math.hypot(p.x - SOUTH[0], p.z - SOUTH[1]) < HALF && p.y > base + SOUTH_H - 4;
    const press = this.roam.input?.touch ? 'Tap' : 'Press G';
    const text = this.nearDoor ? press + ' for Express Sky-Lobby Elevator (2 WTC Roof)' : this.onRoof ? press + ' for Express Elevator to Plaza' : '';
    if (text && this.hint.textContent !== text) this.hint.textContent = text;
    show(this.hint, !!text && !screenBusy(this.roam)); // not over the City menu or the phone
  }
}
