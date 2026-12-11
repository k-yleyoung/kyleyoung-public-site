import { SURFACE } from './config.js';

export const ROADSIDE_TOOLS = Object.freeze([
  { id: 'pump', label: 'Pump', offset: -1.3 },
  { id: 'wrench', label: 'Wrench', offset: 0 },
  { id: 'strap', label: 'Strap', offset: 1.3 },
]);
export const ROADSIDE_REPAIR_TIME = 1.7;
export const ROADSIDE_DEPARTURE = 9;

const SITES = {
  'club-bike': {
    name: 'Maya', look: [3, 8, 2, 4], colour: 0x3b8a7b, bay: [156, 199, 6], pay: 22, tool: 'pump',
    clue: 'My rear tire has gone soft. Can you help me get some air into it?',
    hint: 'The tire is soft. Look for something that moves air.',
  },
  'simpson-bike': {
    name: 'Rowan', look: [0, 5, 4, 2], colour: 0xbd6c40, bay: [-13, 334, 0], pay: 27, tool: 'strap',
    clue: 'The crate keeps sliding off the rack. I need something to hold it down.',
    hint: 'The crate needs something that wraps around it and holds it down.',
  },
  'locust-bike': {
    name: 'Tess', look: [5, 3, 1, 0], colour: 0x427ba6, bay: [219, 1586, 2], pay: 30, tool: 'wrench',
    clue: 'The rear rack is wobbling. That metal nut needs tightening.',
    hint: 'The nut has flat sides. Look for a tool with jaws that can grip it.',
  },
};

export function readRoadsideProgress(data) {
  return Object.fromEntries(Object.keys(SITES).filter(id => data?.[id] === true).map(id => [id, true]));
}

export function recordRoadsideAssist(progress, id, walletRoom) {
  if (!Object.hasOwn(SITES, id)) return { status: 'unavailable', delta: 0 };
  if (progress[id]) return { status: 'already-paid', delta: 0 };
  progress[id] = true;
  return { status: 'roadside-paid', delta: Math.max(0, Math.min(walletRoom, SITES[id].pay)) };
}

function stageAt(world, env, id, spec) {
  const [x, z, direction] = spec.bay;
  const heading = direction * Math.PI / 4;
  const c = Math.cos(heading), s = Math.sin(heading);
  const at = (u, v) => {
    const a = x + u * c - v * s;
    const b = z + u * s + v * c;
    return { x: a, z: b, y: env.floorAt(a, b) };
  };
  const bike = at(0, 0);
  const rider = at(-1.2, 0.5);
  const repair = at(0.85, 1.3);
  const kit = ROADSIDE_TOOLS.map(tool => ({ ...tool, point: at(tool.offset, 3.4) }));
  const samples = [bike, rider, repair, ...kit.map(tool => tool.point), at(-1, 2.3), at(0, 2.3), at(1, 2.3)];
  for (let step = 0; step <= ROADSIDE_DEPARTURE + 1; step++) samples.push(at(0, -step), at(-0.72, -step));
  const suitable = ({ x, y, z }) => {
    const surface = world.streetSurfaceAt(x, z);
    return (surface === SURFACE.ROAD || surface === SURFACE.PATH) && Math.abs(y - bike.y) <= 0.7 &&
      !env.blocked(x, z, 0.55, y) && !world.waterAt(x, z) && !world.safeZoneAt(x, z);
  };
  if (!samples.every(suitable)) return null;
  return { ...spec, id, bike, rider, repair, kit, heading, at };
}

export function roadsidePlans(world, env) {
  const origin = world.course.origin;
  if (origin?.e !== 452450 || origin.n !== 4406715) return [];
  return Object.entries(SITES).map(([id, spec]) => stageAt(world, env, id, spec)).filter(Boolean);
}

const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const reachable = (player, point, reach) => player.mode === 'foot' && player.health > 0 &&
  distance(player, point) <= reach && Math.abs(player.y - point.y) <= 1.1;

export class RoadsideRun {
  constructor(plan) {
    this.plan = plan;
    this.reset();
  }

  get active() { return this.phase !== 'offer' && !this.helped; }
  get helped() { return this.phase === 'leaving' || this.phase === 'gone'; }

  reset() {
    this.phase = 'offer';
    this.tool = null;
    this.elapsed = 0;
    this.departure = 0;
    this.paid = null;
  }

  candidates(player) {
    const { plan } = this;
    const target = (id, point, reach, label) => ({ kind: 'roadside', id, ...point, reach, label });
    let options = [];
    if (this.phase === 'offer') options = [target('speak', plan.rider, 2.2, 'Talk to ' + plan.name)];
    if (this.phase === 'tools' || this.phase === 'carrying') {
      options = plan.kit.filter(tool => tool.id !== this.tool)
        .map(tool => target(tool.id, tool.point, 1.28, 'Take ' + tool.label.toLowerCase()));
      if (this.tool) options.push(target('fit', plan.repair, 1.68, 'Give ' + plan.kit.find(tool => tool.id === this.tool).label.toLowerCase()));
    }
    return options.filter(item => reachable(player, item, item.reach));
  }

  interact(id, player) {
    if (!this.candidates(player).some(item => item.id === id)) return null;
    if (id === 'speak') {
      this.phase = 'tools';
      return 'clue';
    }
    if (id === 'fit') {
      if (this.tool !== this.plan.tool) {
        this.tool = null;
        this.phase = 'tools';
        return 'wrong';
      }
      this.phase = 'repair';
      this.elapsed = 0;
      return 'repair';
    }
    this.tool = id;
    this.phase = 'carrying';
    return 'tool';
  }

  step(dt, player, grounded, unavailable) {
    if (!Number.isFinite(dt) || dt <= 0) return null;
    if (this.phase === 'leaving') {
      this.elapsed += dt;
      const movingFor = Math.max(0, Math.min(dt, this.elapsed - 1));
      if (movingFor && this.departure < ROADSIDE_DEPARTURE) {
        const ahead = this.plan.at(0, -Math.min(this.departure + 1, ROADSIDE_DEPARTURE));
        if (!reachable(player, ahead, 0.9)) {
          this.departure = Math.min(ROADSIDE_DEPARTURE, this.departure + movingFor * 1.22);
        }
      }
      if (this.departure >= ROADSIDE_DEPARTURE && distance(player, this.plan.bike) >= 35) this.phase = 'gone';
      return null;
    }
    if (!this.active) return null;
    if (unavailable || player.mode !== 'foot' || player.health <= 0 || distance(player, this.plan.bike) >= 24) {
      this.reset();
      return null;
    }
    if (this.phase !== 'repair') return null;
    if (!grounded || !reachable(player, this.plan.repair, 2.15)) {
      this.phase = 'carrying';
      return 'interrupted';
    }
    this.elapsed += dt;
    if (this.elapsed < ROADSIDE_REPAIR_TIME) return null;
    this.phase = 'leaving';
    this.elapsed = 0;
    return 'complete';
  }
}
