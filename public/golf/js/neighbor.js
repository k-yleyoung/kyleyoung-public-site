// A short, local exchange that never blocks either person's path or changes
// a shared pedestrian's destination, timers or ownership.
import { streetSeed } from './street-gestures.js';
const names = [
  'Sam',
  'Lou',
  'Casey',
  'Jordan',
  'Jamie',
  'Lee',
  'Kelly',
  'Drew',
  'Avery',
  'Terry',
  'Chris',
  'Charlie',
  'Morgan',
  'Alex',
  'Jesse',
  'Frankie',
];
const downtown = [
  'The big painted storefronts? Look for the bread mural at Washington and Webster.',
  'Try the steps at City Hall. You can see the whole row of shops from up there.',
  'You can see the Business College mural across the parking lot on Washington.',
  'I always look for the red roof at Donut Palace when I turn onto Webster.',
];
const tips = [
  'The best part of my bowling night at Fast Lane is the food at Jerseys.',
  'I like the walk past the old houses on Walnut. Look for the wraparound porch.',
  'Going up to the clubhouse? Try the putting green while you’re there.',
  'You can start the postcard hunt from the menu. Save some room for the courthouse!',
  'I’d take the long way past the houses on Third. There are some great porches.',
  'If you’re looking for a game, try basketball at the Y.',
];
const rain = [
  'Good day to be indoors. I’m thinking about a game at Fast Lane.',
  'Watch those wet corners out there.',
  'Should’ve gone bowling before this rain set in.',
];
const evening = [
  'Have a good evening!',
  'The old storefronts on Washington look great at sunset.',
  'Night like this, I’d head for Fast Lane.',
];

export function neighborLine(ped, weather, visit) {
  const n = streetSeed(ped.id);
  const local = Math.hypot(ped.x - 149, ped.z - 1644) < 245;
  const lines =
    weather?.rain > 0.35 ? rain : weather?.night > 0.32 ? evening : local && visit % 2 === 0 ? downtown : tips;
  return names[(n >>> 5) % names.length] + '  “' + lines[((n >>> 16) + visit) % lines.length] + '”';
}

export function neighborInView(player, yaw, walkers, world) {
  if (player.mode !== 'foot') return null;
  const dx = Math.sin(yaw),
    dz = -Math.cos(yaw);
  let closest = 4.6,
    pick = null;
  for (const p of walkers) {
    if (
      (p.state !== 'walk' && p.state !== 'stand') ||
      p.memorySeconds ||
      p._hurry > 0 ||
      p.robbed ||
      Math.abs(p.y - player.y) > 1.15
    )
      continue;
    const x = p.x - player.x,
      z = p.z - player.z;
    if (Math.abs(x) > closest || Math.abs(z) > closest) continue;
    const d = Math.hypot(x, z);
    if (d < 0.45 || d >= closest || x * dx + z * dz < 0.59 * d) continue;
    if (x * Math.sin(p.heading) - z * Math.cos(p.heading) > 0.55 * d) continue;
    let blocked = false;
    for (let j = 0.4; j < d; j += 0.45) {
      if (world.buildingAt(player.x + (x * j) / d, player.z + (z * j) / d)) {
        blocked = true;
        break;
      }
    }
    if (!blocked) {
      closest = d;
      pick = p;
    }
  }
  return pick;
}

const wave = (seconds) => Math.max(0, Math.min(1, seconds * 4, (1.36 - seconds) * 3));
export class NeighborGreeting {
  constructor() {
    this.start = -Infinity;
    this.elapsed = Infinity;
    this.visits = new Map();
  }
  update(roam, input) {
    const { player, time, hud, systems, world, cam } = roam;
    this.elapsed = time - this.start;
    if (this.pending && this.elapsed > 0.32) {
      const p = systems.peds.peds.find((p) => p.id === this.pending);
      this.pending = null;
      if (
        p &&
        player.mode === 'foot' &&
        (p.state === 'walk' || p.state === 'stand') &&
        Math.hypot(player.x - p.x, player.z - p.z) < 7 &&
        !hud.overlayOpen
      ) {
        const visit = this.visits.get(p.id) || 0;
        hud.showNotice(neighborLine(p, roam.visibleWeather, visit), 4);
        this.visits.set(p.id, visit + 1);
        if (this.visits.size > 64) this.visits.delete(this.visits.keys().next().value);
      }
    }
    const can =
      this.elapsed > 4.7 &&
      !hud.overlayOpen &&
      !roam.socialOpen &&
      !roam.postcards?.lens &&
      !input.fire &&
      !input.aim &&
      !input.interact &&
      !input.pause &&
      (roam.loadout.holstered || roam.loadout.weapon === 'fist');
    const p = can && neighborInView(player, cam.yaw, systems.peds.peds, world);
    this.available = !!p;
    if (p && (input.greet || this.tapped)) {
      this.start = time;
      this.elapsed = 0;
      this.pending = this.id = p.id;
      this.available = false;
    }
    this.tapped = false;
  }
  weight(ped) {
    if (!ped) return wave(this.elapsed);
    return ped.id === this.id ? wave(this.elapsed - 0.32) : 0;
  }
}
