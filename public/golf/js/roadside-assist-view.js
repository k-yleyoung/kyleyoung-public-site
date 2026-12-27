import * as THREE from 'three';
import { Mesher } from './vehicles-view.js';
import { ROADSIDE_DEPARTURE, ROADSIDE_REPAIR_TIME, ROADSIDE_TOOLS, RoadsideRun, roadsidePlans } from './roadside-assist.js';

const ACCENT = '#f0be73';
const RUBBER = [0.031, 0.034, 0.037];
const STEEL = [0.58, 0.62, 0.64];
const LEATHER = [0.12, 0.08, 0.047];
const WOOD = [0.51, 0.32, 0.16];
const PICKUP_RANGE = 14;
const VIEW_RANGE = 72;
const WHEEL_RADIUS = 0.32;
const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
const distance = (x, z, point) => Math.hypot(x - point.x, z - point.z);

function poseAt(group, { x, y, z }, heading = 0) {
  group.position.set(x, y, z);
  // World headings grow toward east from north. Three's positive yaw turns the other way.
  group.rotation.y = -heading;
}

function wheel(material) {
  const mesh = new Mesher();
  mesh.geometry(new THREE.TorusGeometry(WHEEL_RADIUS - 0.026, 0.028, 7, 28).rotateY(Math.PI / 2), RUBBER);
  mesh.geometry(new THREE.TorusGeometry(WHEEL_RADIUS - 0.049, 0.009, 5, 24).rotateY(Math.PI / 2), STEEL);
  for (let i = 0; i < 8; i++) {
    const angle = Math.PI * i / 4;
    mesh.beam([0, 0, 0], [0, Math.cos(angle) * 0.27, Math.sin(angle) * 0.27], 0.004, 0.004, STEEL, 4);
  }
  mesh.beam([-0.05, 0, 0], [0.05, 0, 0], 0.026, 0.026, STEEL, 6);
  return new THREE.Mesh(mesh.build(), material);
}

function buildCargoBike(material) {
  const group = new THREE.Group();
  const frame = new Mesher();
  const white = [1, 1, 1];
  const crank = [0, 0.34, 0.14], seat = [0, 0.78, 0.28], head = [0, 0.75, -0.50];
  const front = [0, WHEEL_RADIUS, -0.87], rear = [0, WHEEL_RADIUS, 0.76];
  for (const [a, b] of [[crank, seat], [seat, head], [head, crank], [rear, seat], [rear, crank], [head, front]]) {
    frame.beam(a, b, 0.023, 0.024, white, 7);
  }
  const paint = new THREE.MeshLambertMaterial({ vertexColors: true });
  group.add(new THREE.Mesh(frame.build(), paint));

  const fittings = new Mesher();
  fittings.beam(seat, [0, 0.91, 0.31], 0.018, 0.018, STEEL, 6);
  fittings.box(0.135, 0.053, 0.26, 0, 0.91, 0.30, LEATHER);
  fittings.beam(head, [0, 1.03, -0.64], 0.017, 0.016, STEEL, 6);
  fittings.beam([-0.29, 1.03, -0.64], [0.29, 1.03, -0.64], 0.012, 0.012, STEEL, 6);
  for (const side of [-1, 1]) {
    fittings.box(0.12, 0.028, 0.033, side * 0.25, 1.03, -0.64, LEATHER);
    fittings.beam([side * 0.055, 0.35, 0.76], [side * 0.17, 0.64, 0.77], 0.011, 0.012, STEEL, 5);
  }
  fittings.box(0.44, 0.026, 0.44, 0, 0.67, 0.72, STEEL);
  fittings.box(0.085, 0.048, 0.026, 0, 0.627, 0.95, [0.5, 0.026, 0.016]);
  group.add(new THREE.Mesh(fittings.build(), material));
  const cargo = new THREE.Group();
  const crate = new Mesher()
    .box(0.42, 0.24, 0.40, 0, 0, 0, WOOD)
    .box(0.45, 0.026, 0.43, 0, 0.124, 0, [0.65, 0.44, 0.24])
    .box(0.048, 0.021, 0.047, 0, 0.127, 0.16, STEEL);
  cargo.add(new THREE.Mesh(crate.build(), material));
  const yellow = [0.83, 0.50, 0.052];
  const band = new Mesher().box(0.46, 0.015, 0.055, 0, 0.145, 0, yellow);
  for (const side of [-1, 1]) band.box(0.012, 0.278, 0.055, side * 0.23, 0.007, 0, yellow);
  const strap = new THREE.Mesh(band.build(), material);
  cargo.add(strap);
  group.add(cargo);
  const frontWheel = wheel(material);
  frontWheel.position.set(...front);
  const rearWheel = new THREE.Mesh(frontWheel.geometry, material);
  rearWheel.position.set(...rear);
  group.add(frontWheel, rearWheel);
  return { group, paint, cargo, strap, frontWheel, rearWheel };
}

function toolMesh(id, material) {
  const model = new Mesher();
  const orange = [0.78, 0.13, 0.048];
  if (id === 'pump') {
    model.box(0.27, 0.035, 0.20, 0, 0.02, 0, RUBBER);
    model.beam([0, 0.035, 0], [0, 0.37, 0], 0.036, 0.031, orange, 8);
    model.beam([0, 0.36, 0], [0, 0.49, 0], 0.012, 0.012, STEEL, 6);
    model.box(0.215, 0.035, 0.035, 0, 0.49, 0, RUBBER);
    model.beam([0.035, 0.06, 0], [0.11, 0.27, 0.03], 0.011, 0.011, RUBBER, 5);
  } else if (id === 'wrench') {
    model.box(0.10, 0.036, 0.23, 0, 0.027, 0.07, orange);
    model.box(0.057, 0.030, 0.14, 0, 0.029, -0.08, STEEL);
    model.box(0.135, 0.032, 0.038, 0, 0.031, -0.13, STEEL);
    for (const side of [-1, 1]) model.box(0.032, 0.035, 0.067, side * 0.049, 0.031, -0.173, STEEL);
  } else {
    const coil = new THREE.CylinderGeometry(0.12, 0.12, 0.065, 16);
    coil.translate(0, 0.047, 0.015);
    model.geometry(coil, [0.92, 0.59, 0.07]);
    model.box(0.09, 0.04, 0.09, 0, 0.026, -0.12, STEEL);
    model.box(0.037, 0.02, 0.035, 0, 0.05, -0.12, RUBBER);
  }
  return new THREE.Mesh(model.build(), material);
}

export class RoadsideView {
  constructor(scene) {
    this.group = new THREE.Group();
    this.group.name = 'Roadside Assist';
    this.group.visible = false;
    const material = new THREE.MeshLambertMaterial({ vertexColors: true });
    this.bike = buildCargoBike(material);
    this.marker = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.27, 4), new THREE.MeshBasicMaterial({ color: ACCENT }));
    this.marker.rotation.z = Math.PI;
    this.kit = new THREE.Group();
    this.gear = new THREE.Group();
    const padGeo = new THREE.BoxGeometry(0.47, 0.022, 0.47);
    const padMat = new THREE.MeshLambertMaterial({ color: 0x25434b });
    const ringGeo = new THREE.RingGeometry(0.37, 0.40, 32).rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({ color: ACCENT, side: THREE.DoubleSide });
    this.items = ROADSIDE_TOOLS.map(({ id }) => {
      const pad = new THREE.Mesh(padGeo, padMat);
      const ring = new THREE.Mesh(ringGeo, ringMat);
      const tool = toolMesh(id, material);
      this.kit.add(pad, ring);
      this.gear.add(tool);
      return { id, tool, pad, ring };
    });
    this.group.add(this.bike.group, this.marker, this.kit, this.gear);
    scene.add(this.group);
  }

  update(run, people, r, available) {
    this.group.visible = Boolean(run);
    if (!run) return;
    const { plan, elapsed, helped, departure } = run;
    const work = run.phase === 'repair';
    const repair = helped ? 1 : work ? clamp(elapsed / ROADSIDE_REPAIR_TIME, 0, 1) : 0;
    const walk = helped && elapsed > 0.2 && departure < ROADSIDE_DEPARTURE;
    const bikePoint = helped ? plan.at(0, -departure) : plan.bike;
    const riderPoint = helped ? plan.at(-0.72, 0.5 - 0.82 * clamp((elapsed - 0.2) / 0.8, 0, 1) - departure)
      : work ? plan.at(-1.2 + 0.54 * clamp(elapsed / 0.3, 0, 1), 0.5) : plan.rider;
    const person = r.player;
    poseAt(this.bike.group, bikePoint, plan.heading);
    this.bike.paint.color.setHex(plan.colour);
    this.bike.frontWheel.rotation.x = this.bike.rearWheel.rotation.x = -departure / WHEEL_RADIUS;
    const deflection = plan.tool === 'pump' ? 1 - 0.13 * (1 - repair) : 1;
    this.bike.rearWheel.scale.y = deflection;
    this.bike.rearWheel.position.y = WHEEL_RADIUS * deflection;
    const loose = plan.tool === 'strap' ? 1 - repair : 0;
    this.bike.cargo.position.set(0.065 * loose, 0.80, 0.72);
    this.bike.cargo.rotation.y = 0.29 * loose;
    this.bike.cargo.rotation.z = plan.tool === 'wrench' && work ? Math.sin(elapsed * 17) * 0.07 * (1 - repair) : 0;
    this.bike.strap.visible = plan.tool === 'strap' && repair > 0.68;
    r.contacts.place({ ...bikePoint, heading: plan.heading }, 0.55, 2.2, 0.41, 32);
    this.kit.visible = this.gear.visible = !helped;
    this.marker.visible = available && !helped;
    this.marker.position.set(riderPoint.x, riderPoint.y + 2.12 + (r.reducedMotion?.matches ? 0 : 0.075 * Math.sin(r.time * 3)), riderPoint.z);
    const facing = helped && elapsed > 0.2 ? plan.heading : work
      ? Math.atan2(bikePoint.x - riderPoint.x, riderPoint.z - bikePoint.z)
      : Math.atan2(person.x - riderPoint.x, riderPoint.z - person.z);
    people.add({ id: plan.id, ...riderPoint, heading: facing, anim: walk ? 'push-bike' : work ? 'repair-bike' : 'idle',
      t: work ? elapsed : r.time, look: plan.look, floorAt: r.env.floorAt });

    if (helped) return;
    for (let i = 0; i < this.items.length; i++) {
      const { id, tool, pad, ring } = this.items[i];
      const { point } = plan.kit[i];
      const selected = run.tool === id;
      poseAt(pad, point, plan.heading);
      pad.position.y += 0.015;
      poseAt(ring, point);
      ring.position.y += 0.042;
      ring.visible = run.active && !work && !selected;
      poseAt(tool, point, plan.heading);
      tool.position.y += 0.032;
      if (selected) {
        const theta = person.heading;
        if (!work) {
          tool.position.set(person.x + Math.cos(theta) * 0.31 + Math.sin(theta) * 0.26,
            person.y + 0.74, person.z + Math.sin(theta) * 0.31 - Math.cos(theta) * 0.26);
          tool.rotation.y = -theta;
        } else {
          poseAt(tool, plan.at(-0.31, 0.64), plan.heading);
          tool.position.y += (id === 'pump' ? 0.14 : 0.70) + 0.036 * Math.sin(elapsed * 14);
        }
      }
    }
  }
}

export class RoadsideAssist {
  constructor(r) {
    this.r = r;
    this.runs = roadsidePlans(r.world, r.env).map(plan => new RoadsideRun(plan));
  }

  available() {
    const r = this.r;
    return !r.streetJobs?.active && !r.circuit?.active && !r.teeFavor?.active && !r.town?.state.active && !r.heatState.level;
  }

  nearest(x, z, range, includeHelped = false) {
    let closest = null;
    const saved = this.r.wallet.town.roadside;
    for (const run of this.runs) {
      if (run.phase === 'gone' || (run.helped ? !includeHelped : saved[run.plan.id])) continue;
      const gap = distance(x, z, run.plan.bike);
      if (gap < range) {
        range = gap;
        closest = run;
      }
    }
    return closest;
  }

  candidates() {
    const { player, avatar } = this.r;
    if (!avatar.onGround || !this.available()) return [];
    return this.nearest(player.x, player.z, 7)?.candidates(player) ?? [];
  }

  interact(id) {
    if (!this.available() || !this.r.avatar.onGround) return;
    const { r } = this;
    const run = this.nearest(r.player.x, r.player.z, 7);
    const event = run?.interact(id, r.player);
    if (!event) return;
    if (event === 'wrong') r.hud.toast(run.plan.hint);
    if (event === 'tool' || event === 'repair') r.sfx('pickup', 0.4);
    r.mapClock = 0;
  }

  step(dt) {
    const { r } = this;
    const unavailable = !this.available();
    for (const run of this.runs) {
      if (!run.active && run.phase !== 'leaving') continue;
      if (run.active && (r.hud.overlayOpen || r.homeAccountOpen || r.paused)) continue;
      const event = run.step(dt, r.player, r.avatar.onGround, unavailable || r.wallet.town.roadside[run.plan.id]);
      if (event === 'complete') void this.pay(run);
      else if (event === 'interrupted') r.hud.toast('Stay beside the bike to finish.');
    }
  }

  async pay(run) {
    const { r } = this;
    try {
      const result = await r.wallet.updateTown({ type: 'roadside-assist', id: run.plan.id });
      run.paid = result.delta;
      r.hud.setCash(r.wallet.cash);
      r.hud.toast(result.delta ? run.plan.name + ' tipped you $' + result.delta : 'Bike ready to go', 'good');
      r.sfx('pickup', 0.8);
    } catch {
      r.hud.toast('Bike ready to go. The tip could not be saved.');
    }
  }

  objective() {
    const { player } = this.r;
    if (!this.available() || (player.mode !== 'foot' && player.mode !== 'vehicle')) return null;
    const run = this.nearest(player.x, player.z, 26, true);
    if (!run || (run.helped && run.elapsed >= 6)) return null;
    const { plan, phase } = run;
    const gap = distance(player.x, player.z, plan.bike);
    if (Math.abs(player.y - plan.bike.y) > 4 || (phase === 'offer' && gap > PICKUP_RANGE)) return null;
    const detail = phase === 'offer' ? 'Nearby' : phase === 'tools' ? 'Choose a tool' : phase === 'carrying'
      ? 'Return to bike' : phase === 'repair' ? 'Working on bike' : run.paid ? '+$' + run.paid : 'Complete';
    const text = phase === 'offer' ? plan.name + ' could use a hand.'
      : phase === 'repair' ? 'Stay beside the bike.'
      : phase === 'leaving' ? plan.name + ' can get moving again.' : plan.clue;
    const meter = phase === 'repair' ? { key: 'Repair', value: Math.min(1, run.elapsed / ROADSIDE_REPAIR_TIME) * 100, tone: 'good' } : null;
    return { title: 'Roadside Assist', colour: ACCENT, active: run.active, result: run.helped,
      pos: [plan.bike.x, plan.bike.z], distance: gap, text, detail, meter };
  }

  footObstacle(a) {
    const run = this.nearest(a.x, a.z, 12, true);
    if (!run) return null;
    const point = run.helped ? run.plan.at(0, -run.departure) : run.plan.bike;
    if (distance(a.x, a.z, point) > 3.5) return null;
    return { x: point.x, z: point.z, heading: run.plan.heading, length: 2.32, width: 0.49, top: point.y + 0.94 };
  }

  render(people, x, z, visible) {
    const run = visible ? this.nearest(x, z, VIEW_RANGE, true) : null;
    if (run) this.view ??= new RoadsideView(this.r.scene);
    this.view?.update(run, people, this.r, this.available());
  }
}
