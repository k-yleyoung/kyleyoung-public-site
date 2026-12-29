// A short, local exchange that never blocks either person's path or changes
// a shared pedestrian's destination, timers or ownership.
import { streetSeed } from './street-gestures.js';
import { VENUES } from './town-progress.js';
import { phaseAt } from './street-rhythm.js';
import { readProgress, writeProgress } from './progress-session.js';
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
  ['dealer', 'midday', 'I’d take the MX-5 out for a spin. Ask at Randy’s.'],
  ['careers', 'midday', 'The Job Center has a passport for Simpson Park. Four stamps and you’re done.'],
  ['resale', 'rain', 'Trader Jon’s has some old tapes. Listen to the one from June Avery.'],
  ['ymca', 'rain', 'I’m heading to the Y to shoot hoops. Want directions?'],
  ['library', 'rain', 'Wait out the rain with me at the library. Look for the local history shelves.'],
  ['lanes', 'evening', 'We’re meeting at Jerseys for sparring. It’s inside The Fast Lane.'],
  ['cinema', 'evening', 'You can catch a short film at the Grand 6. I’ll point you there.'],
  ['pizza', 'evening', 'Hungry? Try the carryout counter at Domino’s.'],
];

// A visit says nothing about which activities the player finished. Ask
// about the place, then point out a related stop if it is open and new.
const followUps = {
  coffee: ['How was Missouri Coffee?', 'cinema', 'Those matinee posters are for the Grand 6.'],
  drivein: ['Hear the order bell at Hicks?', 'pizza', 'June picks up recordings at Domino’s.'],
  welcomeCenter: ['See the old slicer at the Welcome Center?', 'gallery', 'Try the print rack at Cultural Corner.'],
  gallery: ['Find a favorite print at Cultural Corner?', 'welcomeCenter', 'The Welcome Center has the old bread slicer.'],
  dealer: ['Get a look at the MX-5 at Randy’s?', 'lanes', 'The test drive takes you to The Fast Lane.'],
  careers: ['How’d it go at the Job Center?', 'dealer', 'Randy’s has a test drive you can get paid for.'],
  resale: ['Meet June at Trader Jon’s?', 'drivein', 'She records the order bell at Hicks.'],
  ymca: ['How was the Y?', 'careers', 'The Job Center takes those basketball scorecards.'],
  library: ['Find anything good at the library?', 'welcomeCenter', 'I like the bakery exhibit at the Welcome Center.'],
  lanes: ['How was The Fast Lane?', 'cinema', 'You can see it from the air on screen one at the Grand 6.'],
  cinema: ['Catch a short at the Grand 6?', 'dealer', 'Randy’s has a Roma like the one in Sunday Run.'],
  pizza: ['Find the carryout shelf at Domino’s?', 'cinema', 'June plays her tapes in the Grand 6 lobby.'],
};

// Only reorder screened options. If the related stop is closed or already
// known, prefer another discovery over an immediate return trip.
function replyAfterVisit(id, options, visited) {
  const [question, related, hint] = followUps[id];
  if (!options.length) return question;
  const next = (!visited.has(related) && options.find(o => o.id === related))
    || options.find(o => !visited.has(o.id)) || options.find(o => o.id !== id);
  if (!next) return question + ' I can point you back there.';
  options.splice(options.indexOf(next), 1);
  options.unshift(next);
  if (next.id === related) return question + ' ' + hint;
  // Keep the opening short and ask just one question.
  return question + ' I’d try ' + VENUES[next.id].name + ' next.';
}

function freeToRoute(r) {
  const t = r.town;
  return t?.doors && !t.state?.active && !t.heist?.run && t.waypoint == null && !r.postcards?.tracked &&
    !r.teeFavor?.active && !r.streetJobs?.active && !r.circuit?.active && !r.roadside?.run;
}

// A recommendation is only recorded once the player actually visits.
// Keep discoveries local, separate from the shared wallet and jobs.
const stops = new Set(leads.map(([id]) => id));
const stampKey = 'cta.localFavorites.v1';
function readStops(storage) {
  try {
    const list = JSON.parse(readProgress(storage(), stampKey) ?? '[]');
    if (Array.isArray(list)) return new Set(list.filter(id=>stops.has(id)));
  } catch { /* Browser storage is optional. */ }
  return new Set();
}
function suggestions(r, ped, visit, visited) {
  if (!freeToRoute(r)) return [];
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
    choices.push({ id, text, distance, rank: distance - (period === preferred ? 850 : 0) + (visited?.has(id) ? 1200 : 0) });
  }
  choices.sort((a, b) => a.rank - b.rank);
  if (choices.length < 2) return choices;
  const offset = ((streetSeed(ped.id) >>> 16) + visit) % Math.min(3, choices.length);
  return [...choices.slice(offset), ...choices.slice(0, offset)];
}

export function localTip(r, ped, visit) {
  return suggestions(r,ped,visit)[0] ?? null;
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
  constructor(storage = () => globalThis.localStorage) {
    this.storage = storage;
    this.start = -Infinity;
    this.elapsed = Infinity;
    this.visits = new Map();
    this.visited = readStops(storage);
    this.route = null;
    this.choices = [];
  }
  get progress() { return { count:this.visited.size, total:stops.size }; }

  favorites(roam) {
    const canRoute = freeToRoute(roam) && ['foot','vehicle'].includes(roam.player.mode);
    const list = Array.from(this.visited,id=>{
      const door = roam.town?.doors?.[id];
      return {id, name:VENUES[id].name, enabled:!!(canRoute && door && door.allowed!==false),
        distance:door ? Math.hypot(roam.player.x-door.x,roam.player.z-door.z) : null};
    });
    return { ...this.progress, list };
  }

  revisit(roam,id) {
    if (!this.favorites(roam).list.some(item=>item.id===id && item.enabled)) return false;
    roam.town.waypoint=id;
    this.route=null;
    return true;
  }

  arrive(roam, id) {
    if (!this.route || id !== this.route.id || roam.town.waypoint !== id || !stops.has(id)) return;
    const speaker = this.visits.get(this.route.speakerId);
    this.route = null;
    if (this.visited.has(id)) return;
    if (speaker) speaker.followUp = id;
    this.visited.add(id);
    let saved;
    try {
      const storage = this.storage();
      saved = !!storage && writeProgress(storage, stampKey, JSON.stringify([...this.visited]));
    } catch { saved = false; }
    const prefix = this.visited.size === stops.size ? 'All local favorites found' : 'Local favorites ' + this.visited.size + '/' + stops.size;
    roam.hud.toast(prefix + ' · ' + VENUES[id].name + (saved ? '' : ' · This session only'));
  }

  // The current conversation is presentation only. Never take over the
  // simulation of a walker, and never replace an objective that won priority.
  offer(roam, opening) {
    const option = this.choices[this.choice];
    if (!option) return;
    this.tip = { ...option, text:opening || option.text, name:this.speaker, number:this.choice+1, total:this.choices.length,
      venue:VENUES[option.id].name, visited:this.visited.has(option.id) };
    this.expires = roam.time + 8;
    if (!roam.hud.showConversation) roam.hud.showNotice(this.speaker + '  “' + this.tip.text + '”',6);
  }
  cancel() {
    this.tip = this.pending = null;
    if (this.choices.length) this.choices = [];
    this.tapped = this.more = this.available = false;
  }
  update(roam, input) {
    const { player, time, hud, systems, world, cam } = roam;
    this.elapsed = time - this.start;
    if (this.route && (roam.town?.waypoint !== this.route.id || roam.town?.state?.active)) this.route = null;
    const can = player.mode === 'foot' && !hud.overlayOpen && !roam.paused && !roam.socialOpen &&
      !roam.postcards?.lens && !input.fire && !input.aim && !input.interact && !input.pause &&
      (roam.loadout.holstered || roam.loadout.weapon === 'fist');
    if (!can) { this.cancel(); return; }
    if (this.pending != null && this.elapsed > 0.32) {
      const p = systems.peds.peds.find((p) => p.id === this.pending);
      this.pending = null;
      if (
        p &&
        player.mode === 'foot' &&
        (p.state === 'walk' || p.state === 'stand') && !p.robbed && !p.memorySeconds &&
        Math.hypot(player.x - p.x, player.z - p.z) < 7 &&
        !hud.overlayOpen
      ) {
        const { count: visit = 0, followUp } = this.visits.get(p.id) || {};
        this.speaker = names[(streetSeed(p.id) >>> 5) % names.length];
        const options = suggestions(roam, p, visit, this.visited);
        const opening = followUp && replyAfterVisit(followUp, options, this.visited);
        this.choices = options.slice(0,3);
        this.choice = 0;
        if (this.choices.length) {
          this.offer(roam, opening);
          this.expires = this.start + 6.32;
        } else hud.showNotice(opening ? this.speaker + '  “' + opening + '”' : neighborLine(p,roam.visibleWeather,visit),4);
        this.visits.delete(p.id);
        this.visits.set(p.id, { count: visit + 1 });
        if (this.visits.size > 64) this.visits.delete(this.visits.keys().next().value);
      }
    }
    if (this.tip && (time > this.expires || !freeToRoute(roam))) {
      this.cancel();
      return;
    }
    if (this.tip) {
      this.available = this.elapsed > .72;
      if (this.available && (input.greet || this.tapped)) {
        const { id } = this.tip;
        const door = roam.town.doors[id];
        if (door && door.allowed !== false) {
          roam.town.waypoint = id;
          this.route = { id, speakerId: this.id };
          if (!roam.touch) hud.showNotice('Route to ' + VENUES[id].name,2.6);
        }
        this.cancel();
      } else if (this.available && (input.anotherTip || this.more) && this.choices.length > 1) {
        this.choice = (this.choice+1)%this.choices.length;
        this.offer(roam);
      }
      this.tapped = this.more = false;
      return;
    }
    this.more = false;
    const p = this.elapsed > 4.7 && neighborInView(player, cam.yaw, systems.peds.peds, world);
    this.available = !!p;
    if (p && (input.greet || this.tapped)) {
      this.start = time;
      this.elapsed = 0;
      roam.together?.greeted(); // other players see the wave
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
