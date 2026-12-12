// A short, local exchange that never blocks either person's path or changes
// a shared pedestrian's destination, timers or ownership.
import { streetSeed } from './street-gestures.js';
import { VENUES } from './town-progress.js';
import { phaseAt } from './street-rhythm.js';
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

// A conversation can lead to a real, open destination. Prefer a short trip
// and rotate the choices so a second conversation can reveal somewhere new.
const leads = [
  ['coffee', 'morning', 'I’m going to Missouri Coffee. They could use a hand with deliveries.'],
  ['drivein', 'morning', 'Try Hicks for a shake. Have you seen that old recorder at the counter?'],
  ['welcomeCenter', 'morning', 'Ever seen the old bread slicer? It’s at the Welcome Center.'],
  ['gallery', 'midday', 'Walk through Cultural Corner sometime. My favorite prints are in the gallery.'],
  ['dealer', 'midday', 'I’d take the Wren out for a spin. Ask at Randy’s.'],
  ['careers', 'midday', 'The Job Center has a passport for Simpson Park. Four stamps and you’re done.'],
  ['resale', 'rain', 'Trader Jon’s has some old tapes. Listen to the one from June Avery.'],
  ['ymca', 'rain', 'I’m heading to the Y to shoot hoops. Want directions?'],
  ['library', 'rain', 'Wait out the rain with me at the library. Look for the local history shelves.'],
  ['lanes', 'evening', 'We’re meeting at Jerseys for sparring. It’s inside The Fast Lane.'],
  ['cinema', 'evening', 'You can catch a short film at the Grand 6. I’ll point you there.'],
  ['pizza', 'evening', 'Hungry? Try the carryout counter at Domino’s.'],
];

function freeToRoute(r) {
  const t = r.town;
  return t?.doors && !t.state?.active && !t.heist?.run && t.waypoint == null && !r.postcards?.tracked &&
    !r.teeFavor?.active && !r.streetJobs?.active && !r.circuit?.active && !r.roadside?.run;
}

export function localTip(r, ped, visit) {
  if (!freeToRoute(r)) return null;
  const weather = r.visibleWeather;
  const phase = phaseAt(weather?.time ?? 0);
  const preferred = weather?.rain > .35 ? 'rain' : weather?.night > .35 || phase === 'night' ? 'evening' :
    weather?.morning ? 'morning' : phase;
  const choices = [];
  for (const [id, period, text] of leads) {
    const door = r.town.doors[id];
    if (!door || door.allowed === false || (period === 'rain' && preferred !== 'rain')) continue;
    const distance = Math.hypot(door.x - ped.x, door.z - ped.z);
    if (!(distance > 36 && distance < 3500)) continue;
    choices.push({ id, text, rank: distance - (period === preferred ? 850 : 0) });
  }
  choices.sort((a, b) => a.rank - b.rank);
  return choices.length ? choices[((streetSeed(ped.id) >>> 16) + visit) % Math.min(3, choices.length)] : null;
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
        this.tip = localTip(roam, p, visit);
        const name = names[(streetSeed(p.id) >>> 5) % names.length];
        hud.showNotice(this.tip ? name + '  “' + this.tip.text + '”' : neighborLine(p, roam.visibleWeather, visit), this.tip ? 6 : 4);
        this.visits.set(p.id, visit + 1);
        if (this.visits.size > 64) this.visits.delete(this.visits.keys().next().value);
      }
    }
    const can =
      player.mode === 'foot' &&
      !hud.overlayOpen &&
      !roam.socialOpen &&
      !roam.postcards?.lens &&
      !input.fire &&
      !input.aim &&
      !input.interact &&
      !input.pause &&
      (roam.loadout.holstered || roam.loadout.weapon === 'fist');
    // Directions stay available as the walker passes. Never overwrite a
    // route taken from the map or a job started during the reply.
    if (this.tip && (!can || this.elapsed > 6.32 || !freeToRoute(roam))) this.tip = null;
    if (this.tip) {
      this.available = this.elapsed > .72;
      if (this.available && (input.greet || this.tapped)) {
        const { id } = this.tip;
        if (roam.town.doors[id]?.allowed !== false && roam.town.doors[id]) {
          roam.town.waypoint = id;
          hud.showNotice('Route to ' + VENUES[id].name, 2.6);
        }
        this.tip = null;
        this.available = false;
      }
      this.tapped = false;
      return;
    }
    const p = can && this.elapsed > 4.7 && neighborInView(player, cam.yaw, systems.peds.peds, world);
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
