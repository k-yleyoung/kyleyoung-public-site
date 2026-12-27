// Random moments on the street that the player can join or pass by: what they are, when and where they fit, and how
// each one runs. Pure: no DOM, no three.js, no town. Everything they touch goes through a `stage`
// (street-events-view.js in the game, a pretend one in the tests):
//
//   time, player {x, z, foot, speed, down}, car: the car the player drives or null, wanted
//   walk(min, max) → {x, z, tx, tz}      a clear spot on a sidewalk that far from the player, and which way it runs
//   road(min, max) → {x, z, heading}     the right edge of a street
//   shop(min, max) → {x, z, name}        in front of an invented shop
//   parked(min, max, from) → car         a parked car; with `from`, near there and able to pull out
//   curb(min, max) → {x, z, stop, y}     on a sidewalk, with the place beside it where a car stops
//   destination(kind, from) → {name, pos, distance}, standing(x, z, heading) → car with its owner next to it
//   chase() → {x, z, stopped, away}      a car running from the police
//   person(x, z, {heading, crowd}) → actor {x, z, heading, down, gone, cue(what, x, z, pace, anim), swing()}
//   knock(actor), stagger(actor, from), injure(actor, from), free(actor, from), say(text, at), sound(name, at),
//   police(x, z, nature), officer(x, z, r), ambulance(x, z), treated(actor), prop(kind, x, z) → {x, z, shown},
//   donor(car): another car right beside it, lend(car), depart(car, actor): gets in and drives off
//
// Short moments: nobody has a name, nobody comes back, and passing by is always all right. Everyone in them is an
// adult, nothing happens near a school (stage.walk and stage.road keep away), and no real business or person takes part.
import { areaAt } from './town-clock.js';
import { StreetJobRun } from './street-jobs.js';

const DAY = [7, 22], ALL = [0, 24];
/**
 * hours: from, to (over midnight when to < from). where: parts of town. weight: how often, against the others.
 * crowd: needs the people and police of this city to be run by this player's game (roam.js authority).
 */
export const STREET_EVENTS = Object.freeze(Object.fromEntries(Object.entries({
  purse: { title: 'Purse snatcher', hours: [9, 23], where: ['downtown', 'town'], pay: 45, weight: 3, crowd: true },
  robbery: { title: 'Robbery', hours: [10, 23], where: ['downtown', 'town'], pay: 110, weight: 5, crowd: true },
  vandal: { title: 'Car vandal', hours: [20, 4], where: ['downtown', 'town'], pay: 35, weight: 3, crowd: true },
  brawl: { title: 'Street argument', hours: [16, 3], where: ['downtown', 'town'], pay: 30, weight: 3, crowd: true },
  collapse: { title: 'Someone collapsed', hours: [7, 23], where: ['downtown', 'town'], pay: 40, weight: 2, crowd: true },
  getaway: { title: 'Police chase', hours: ALL, where: ['downtown', 'town', 'highway', 'country'], pay: 130, weight: 3, crowd: true },
  breakdown: { title: 'Dead battery', hours: ALL, where: ['town', 'highway', 'country'], pay: 45, weight: 3 },
  hospital: { title: 'Ride to the hospital', hours: ALL, where: ['downtown', 'town'], pay: 70, weight: 2 },
  lateRide: { title: 'Ride home', hours: [21, 4], where: ['downtown', 'town'], pay: 48, weight: 3 },
  hotCar: { title: 'Stolen car', hours: DAY, where: ['downtown', 'town'], pay: 90, weight: 2 },
  wallet: { title: 'Lost wallet', hours: DAY, where: ['downtown', 'town'], pay: 30, weight: 2 },
  spill: { title: 'Lost load', hours: [7, 20], where: ['town', 'highway', 'country'], pay: 38, weight: 2 },
}).map(([id, spec]) => [id, Object.freeze({ id, ...spec })])));

const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
/** Whether `hour` lies in [from, to), over midnight too. */
export const inHours = ([from, to], hour) => (from <= to ? hour >= from && hour < to : hour >= from || hour < to);
/** The part of town for events: areaAt, with open country where no sidewalk is near; null round the schools. */
export function partOfTown(x, z, sidewalk) {
  const area = areaAt(x, z);
  return area === 'school' ? null : area === 'town' && !sidewalk ? 'country' : area;
}

/** When the next moment comes, and which. Minutes apart; the last few kinds do not come again at once. */
export class EventClock {
  constructor(rng = Math.random) {
    this.rng = rng;
    this.wait = 90 + 90 * rng();
    this.recent = [];
  }

  /** Counts down while the player has nothing else on; true when something may happen. */
  tick(dt, free) {
    if (free) this.wait -= dt;
    else this.wait = Math.max(this.wait, 20); // not right after something else
    return free && this.wait <= 0;
  }

  /** Nothing fitted here: look again soon. */
  later() { this.wait = 6 + 6 * this.rng(); }

  /** @returns {string[]} the kinds that fit now, in the order to try them */
  order({ hour, part, host }) {
    const left = Object.values(STREET_EVENTS).filter((e) => part && e.where.includes(part) && inHours(e.hours, hour) && (host || !e.crowd) && !this.recent.includes(e.id));
    const out = [];
    while (left.length) {
      let roll = this.rng() * left.reduce((sum, e) => sum + e.weight, 0), n = 0;
      while (n < left.length - 1 && (roll -= left[n].weight) >= 0) n++;
      out.push(left.splice(n, 1)[0].id);
    }
    return out;
  }

  began(id) { this.recent = [...this.recent, id].slice(-4); }

  /** It is over: two and a half to six minutes until the next, a little longer after one the player took part in. */
  ended(joined) { this.wait = 150 + 180 * this.rng() + (joined ? 30 : 0); }
}

// ---------- the moments ----------

/** One of them. Its phases are methods named after them; `over` says how it ended. */
class Moment {
  constructor(stage, spec) {
    Object.assign(this, { stage, spec, phase: '', t: 0, age: 0, joined: false, over: null, at: null, text: '', meter: null, prompt: null, actors: [], culprits: [] });
  }

  go(phase, text) { this.phase = phase; this.t = 0; this.prompt = null; this.meter = null; if (text !== undefined) this.text = text; }
  cast(...actors) { this.actors.push(...actors.filter(Boolean)); return actors.every(Boolean); }
  step(dt) {
    this.t += dt;
    this.age += dt;
    if (!this.over) this[this.phase](dt);
  }

  /** Metres from the player. */
  far(o) { return dist(o, this.stage.player); }
  won(text, pay = this.spec.pay) { this.over = { won: true, pay, text }; }
  /** Over without a reward; said only to somebody who took part. */
  lost(text) { this.over = { won: false, pay: 0, text: this.joined ? text : '' }; }
  /** The player went on, or never came. */
  passed(o, metres, seconds) { return this.far(o) > metres || this.age > seconds; }
  horn() {}
}

/** Somebody who has done something and runs: a snatched bag, a robbed shop, a smashed window. */
class Runaway extends Moment {
  chase(danger) {
    const { stage, thief } = this, p = stage.player, gap = this.far(thief);
    const from = gap < 30 ? p : danger;
    thief.cue('flee', from.x, from.z, Math.max(3.5, 5.6 - 0.05 * this.t), 'run'); // out of breath in the end
    if (gap < 22 && this.t > 1) this.joined = true;
    if (p.foot && gap < 1.2 && p.speed > 3.3) stage.knock(thief); // run into them
    this.at = thief;
    if (thief.down) { this.joined = true; return 'caught'; }
    return thief.gone || this.passed(thief, 170, 100) ? 'away' : '';
  }
}

class Purse extends Runaway {
  begin() {
    const { stage } = this, s = stage.walk(32, 75);
    if (!s) return false;
    this.owner = stage.person(s.x, s.z, { crowd: true });
    this.thief = this.owner && stage.person(s.x + s.tx * 1.1, s.z + s.tz * 1.1, { crowd: true });
    if (!this.cast(this.owner, this.thief)) return false;
    this.culprits.push(this.thief);
    this.at = this.owner;
    this.go('grab', 'Somebody is being robbed.');
    return true;
  }

  grab() {
    const { owner, thief } = this;
    owner.cue('stand', thief.x, thief.z, 0, 'hands-up');
    thief.cue('stand', owner.x, owner.z);
    if (!thief.down && this.t < 1.6) return;
    this.stage.say('“Stop! That’s my bag!”', owner);
    this.go('run', 'Stop the thief: run into them, or knock them down.');
  }

  run() {
    this.owner.cue('stand', this.thief.x, this.thief.z, 0, 'gawk');
    const end = this.chase(this.owner);
    if (end === 'away') this.lost('The thief got away with the bag.');
    if (end !== 'caught') return;
    this.loot = this.stage.prop('bag', this.thief.x, this.thief.z);
    this.go('fetch', 'Pick up the bag.');
  }

  fetch() {
    this.at = this.loot;
    if (this.t > 60) { this.lost('Somebody else picked up the bag.'); return; }
    if (!this.stage.player.foot || this.far(this.loot) > 1.5) return;
    this.loot.shown = false;
    this.stage.sound('pickup');
    this.go('back', 'Take the bag back to its owner.');
  }

  back() {
    this.at = this.owner;
    if (this.owner.down || this.owner.gone) this.lost('The owner has gone.');
    else if (this.far(this.owner) < 2.6) this.won('“Thank you! Everything is still in it.”');
    else if (this.t > 150) this.lost('The owner has gone home without the bag.');
  }
}

class Robbery extends Runaway {
  begin() {
    const { stage } = this, s = stage.shop(25, 140);
    if (!s) return false;
    this.door = { x: s.x, z: s.z };
    this.thief = stage.person(s.x, s.z, { crowd: true });
    if (!this.cast(this.thief)) return false;
    this.culprits.push(this.thief);
    this.at = this.door;
    stage.police(s.x, s.z, 'holdup');
    stage.say('Somebody just robbed ' + s.name + '. The police are on their way.', this.door);
    this.go('run', 'Stop the robber before they get away.');
    return true;
  }

  run() {
    const { stage, thief } = this, end = this.chase(this.door);
    if (end === 'away') this.lost('The robber got away.');
    else if (end === 'caught') this.won('The shop has its money back, and thanks you.');
    else if (stage.officer(thief.x, thief.z, 13)) {
      thief.cue('stand', thief.x, thief.z, 0, 'hands-up');
      if (this.joined) this.won('The police have the robber. You helped to run them down.', Math.round(this.spec.pay / 2));
      else this.lost('');
    }
  }
}

class Vandal extends Runaway {
  begin() {
    const { stage } = this, car = stage.parked(28, 85);
    if (!car) return false;
    const side = [1, -1].map((k) => ({ x: car.x + Math.cos(car.heading) * 1.6 * k, z: car.z + Math.sin(car.heading) * 1.6 * k }));
    this.car = car;
    this.thief = stage.person(side[0].x, side[0].z, { crowd: true }) ?? stage.person(side[1].x, side[1].z, { crowd: true });
    if (!this.cast(this.thief)) return false;
    this.culprits.push(this.thief);
    this.at = this.thief;
    this.hit = 0.4;
    this.go('smash', 'Somebody is beating on a parked car.');
    return true;
  }

  smash(dt) {
    const { thief, car } = this;
    thief.cue('stand', car.x, car.z);
    if ((this.hit -= dt) <= 0) { this.hit = 1.1; thief.swing(); this.stage.sound('blow', thief); }
    if (this.far(thief) < 9 || thief.down) this.go('run', 'Do not let them get away.');
    else if (this.t > 45 || this.passed(thief, 170, 60)) this.lost('');
  }

  horn() { if (this.phase === 'smash' && this.far(this.thief) < 30) this.go('run', 'Do not let them get away.'); }

  run() {
    const end = this.chase(this.car);
    if (end === 'away') this.lost('They got away.');
    else if (end === 'caught') this.won('The owner of the car saw it all, and thanks you.');
  }
}

const QUARRELS = [
  ['“You took my parking space!”', '“It was nobody’s space!”'],
  ['“You still owe me for that lawnmower.”', '“It never even started!”'],
  ['“That was my turn at the light.”', '“Then learn to drive!”'],
  ['“You said Friday. It’s been three Fridays.”', '“I said a Friday.”'],
];

/** An argument that turns into a fight, unless somebody steps in. */
class Brawl extends Moment {
  begin() {
    const { stage } = this, s = stage.walk(26, 70);
    if (!s) return false;
    const [a, b] = [0.75, -0.75].map((k) => stage.person(s.x + s.tx * k, s.z + s.tz * k, { crowd: true }));
    if (!this.cast(a, b)) return false;
    this.pair = [a, b];
    this.culprits.push(a, b);
    this.at = { x: s.x, z: s.z };
    this.lines = QUARRELS[Math.floor(stage.rng() * QUARRELS.length)];
    this.go('argue', 'Two people are shouting at each other. Step in before it gets worse.');
    return true;
  }

  face(anim) {
    const [a, b] = this.pair;
    a.cue('stand', b.x, b.z, 0, anim);
    b.cue('stand', a.x, a.z, 0, anim);
    this.at.x = (a.x + b.x) / 2;
    this.at.z = (a.z + b.z) / 2;
  }

  offer(label) { this.prompt = { label, at: this.at, reach: 3, run: () => this.calm() }; }

  calm() { this.joined = true; this.go('calmed', ''); }
  horn() { if (this.phase === 'argue' && this.far(this.at) < 16) this.calm(); }

  hurt() {
    if (!this.pair.some((q) => q.down || q.gone)) return false;
    this.lost('');
    return true;
  }

  argue() {
    this.face('chat');
    if (this.hurt()) return;
    const near = this.far(this.at) < 22;
    if (near && !this.spoke) { this.spoke = this.t; this.stage.say(this.lines[0], this.at); }
    if (this.spoke && this.t > this.spoke + 2.6 && !this.answered) { this.answered = true; this.stage.say(this.lines[1], this.at); }
    this.offer('Step in');
    if (this.t > (near ? 14 : 26)) { this.blow = 0; this.turn = 0; this.go('fight', 'They are fighting. Pull them apart.'); }
    else if (this.passed(this.at, 170, 60)) this.lost('');
  }

  fight(dt) {
    this.face(null);
    if (this.hurt()) return;
    this.offer('Pull them apart');
    if (!this.told && this.t > 3) { this.told = true; this.stage.police(this.at.x, this.at.z, 'fight'); }
    if ((this.blow -= dt) <= 0) {
      this.blow = 0.85;
      const n = this.turn++ % 2, from = this.pair[n], to = this.pair[1 - n];
      from.swing();
      this.stage.sound('blow', from);
      if (this.turn % 3 === 0) this.stage.stagger(to, from);
    }
    if (this.t < 14) return;
    const [a, b] = this.pair;
    this.stage.injure(b, a); // the ambulance comes by itself (ems-system.js)
    this.stage.free(a, b);
    if (this.far(this.at) < 40) this.stage.say('One of them is hurt. An ambulance is on its way.', this.at);
    this.lost('');
  }

  calmed() {
    this.face(null);
    if (this.t > 1.8) this.won('“All right, all right. We’re done here.”');
  }
}

class Collapse extends Moment {
  begin() {
    const { stage } = this, s = stage.walk(24, 60);
    if (!s) return false;
    this.person = stage.person(s.x, s.z, { crowd: true });
    if (!this.cast(this.person)) return false;
    this.aim = { x: s.x + s.tx * 5, z: s.z + s.tz * 5 };
    this.at = this.person;
    this.go('walk', 'Somebody is unsteady on their feet.');
    return true;
  }

  walk() {
    this.person.cue('go', this.aim.x, this.aim.z, 0.8);
    if (this.t < 5 && !this.person.down) return;
    if (!this.person.down) this.stage.injure(this.person);
    this.go('lying', 'Somebody collapsed. See if you can help.');
  }

  lying() {
    this.prompt = { label: 'Help them', at: this.person, reach: 2.2, run: () => {
      this.joined = true;
      this.stage.ambulance(this.person.x, this.person.z);
      this.go('wait', 'Help is coming. Stay with them.');
    } };
    if (this.person.gone || this.stage.treated(this.person) || this.passed(this.person, 170, 150)) this.lost('');
  }

  wait() {
    this.left = this.far(this.person) > 26 ? (this.left ?? 0) + 1 : 0;
    if (this.stage.treated(this.person)) this.won('The ambulance crew takes over, and thanks you.');
    else if (this.person.gone || this.left > 600 || this.t > 200) this.lost('The ambulance found them without you.');
  }
}

/** The police after a car, on a way that crosses the player's. */
class Getaway extends Moment {
  begin() {
    this.car = this.stage.chase();
    if (!this.car) return false;
    this.at = this.car;
    this.go('run', 'The police are after that car. Stop it if you can.');
    return true;
  }

  run() {
    const { car, stage } = this, gap = this.far(car);
    if (gap < 40 && stage.car) this.joined = true;
    if (gap < 90 && !this.told) { this.told = true; stage.say('A car is running from the police, coming your way.', car); }
    if (car.stopped) {
      if (this.joined && gap < 60) this.won('The car is stopped. The police thank you.');
      else this.lost('The police stopped the car.');
    } else if (car.away || gap > 520 || this.t > 150) this.lost('The car got away.');
  }
}

/** A car that will not start: bring yours next to it, connect the cables. */
class Breakdown extends Moment {
  begin() {
    const { stage } = this, s = stage.road(38, 110);
    this.car = s && stage.standing(s.x, s.z, s.heading);
    if (!this.car) return false;
    const f = [Math.sin(s.heading), -Math.cos(s.heading)], r = [Math.cos(s.heading), Math.sin(s.heading)];
    this.hood = { x: s.x + f[0] * 2.9, z: s.z + f[1] * 2.9 };
    this.driver = stage.person(s.x + f[0] * 1.6 + r[0] * 1.7, s.z + f[1] * 1.6 + r[1] * 1.7, { heading: s.heading });
    if (!this.cast(this.driver)) return false;
    this.at = this.driver;
    this.go('stranded', 'Somebody’s car will not start.');
    return true;
  }

  gone() {
    if (!this.car.wrecked && !this.driver.gone && !this.passed(this.car, 240, this.joined ? 420 : 240)) return false;
    this.lost('They found somebody else to help.');
    return true;
  }

  look() { const p = this.stage.player; this.driver.cue('stand', this.far(this.driver) < 14 ? p.x : this.hood.x, this.far(this.driver) < 14 ? p.z : this.hood.z); }

  stranded() {
    this.look();
    if (this.gone()) return;
    this.prompt = { label: 'Ask what is wrong', at: this.driver, reach: 2.6, run: () => {
      this.joined = true;
      this.stage.say('“The battery is dead. I have cables, if you have a car.”', this.driver);
      this.go('bring', 'Park a car right next to it, then get out.');
    } };
  }

  bring() {
    this.look();
    this.at = this.car;
    if (this.gone() || !this.stage.player.foot || !this.stage.donor(this.car)) return;
    this.go('connect', 'Connect the cables.');
  }

  connect() {
    this.look();
    this.at = this.hood;
    if (this.gone()) return;
    if (!this.stage.donor(this.car)) { this.go('bring', 'Park a car right next to it, then get out.'); return; }
    this.prompt = { label: 'Connect the cables', at: this.hood, reach: 2.4, run: () => { this.stage.sound('pickup'); this.go('charge', 'Stay with it while it charges.'); } };
  }

  charge() {
    this.look();
    this.at = this.hood;
    this.meter = { key: 'Charge', value: Math.min(100, this.t / 5 * 100) };
    if (this.far(this.hood) > 7) { this.go('connect', 'Connect the cables.'); return; }
    if (this.t < 5) return;
    this.stage.depart(this.car, this.driver);
    this.won('“It runs! You saved my day.”');
  }
}

/** Somebody at the curb who needs to get somewhere: the street jobs' own run (street-jobs.js) with one fare. */
class Ride extends Moment {
  begin() {
    const { stage } = this, s = stage.curb(28, 80);
    this.to = s && stage.destination(this.spec.id, s);
    if (!this.to) return false;
    this.person = stage.person(s.x, s.z, {});
    if (!this.cast(this.person)) return false;
    this.person.wave = true;
    const hurry = this.spec.id === 'hospital';
    this.words = hurry ? ['“Please, I need to get to the hospital, fast!”', 'Take them to ' + this.to.name + ', fast.', '“We made it. Thank you!”', '“We got here. Thank you.”']
      : ['“I’ve had a few, so I’m not driving. Could you take me home?”', 'Take them home to ' + this.to.name + '.', '“Home safe. Thank you!”', '“Home at last. Thanks.”'];
    this.job = new StreetJobRun({ id: 'street-event', name: this.spec.title, type: 'ride', limit: this.to.distance / (hurry ? 13.5 : 10) + 20,
      stops: [{ name: 'the curb', pos: s.stop, y: s.y }, { name: this.to.name, pos: this.to.pos, y: this.to.y }] }, 'street-event');
    this.at = this.person;
    this.go('trip', hurry ? 'Somebody needs a fast ride to the hospital. Stop beside them.' : 'Somebody needs a ride home. Stop beside them.');
    return true;
  }

  get passenger() { return this.job.phase === 'driving' ? this.job.vehicleId : null; }

  trip(dt) {
    const { stage, job: run, person } = this, p = stage.player, waiting = run.phase === 'pickup';
    if (waiting) {
      person.cue('stand', p.x, p.z);
      if (person.down || person.gone || this.passed(person, 200, 150)) { this.lost(''); return; }
      if (!this.asked && this.far(person) < 16) { this.asked = true; stage.say(this.words[0], person); }
    }
    const event = run.step(dt, { mode: p.down ? 'down' : p.foot ? 'foot' : 'vehicle' }, stage.car, { wanted: stage.wanted });
    if (event?.type === 'loaded') {
      this.joined = true;
      person.board();
      this.text = this.words[1];
    }
    if (!waiting) {
      this.at = { x: this.to.pos[0], z: this.to.pos[1] };
      this.clock = run.secondsLeft;
      this.meter = { key: 'Ride comfort', value: Math.round(run.condition) };
    }
    if (event?.type === 'completed') {
      const onTime = run.secondsLeft >= 0;
      person.alight();
      this.won(onTime ? this.words[2] : this.words[3], Math.round(this.spec.pay * (onTime ? 1 : 0.5) * (0.7 + 0.3 * run.condition / 100) + this.to.distance * 0.008));
    } else if (event?.type === 'ended') this.lost('Your passenger got out and found another ride.');
  }
}

/** Somebody's stolen car, left standing a few streets away. */
class HotCar extends Moment {
  begin() {
    const { stage } = this, s = stage.curb(24, 70);
    this.car = s && stage.parked(200, 700, s);
    if (!this.car) return false;
    this.owner = stage.person(s.x, s.z, {});
    if (!this.cast(this.owner)) return false;
    this.at = this.owner;
    this.go('ask', 'Somebody’s car has been stolen.');
    return true;
  }

  ask() {
    const p = this.stage.player;
    this.owner.cue('stand', p.x, p.z, 0, this.far(this.owner) > 9 ? 'phone-call' : null);
    if (this.owner.gone || this.car.driver || this.car.wrecked || this.passed(this.owner, 200, 200)) { this.lost(''); return; }
    this.prompt = { label: 'Ask what happened', at: this.owner, reach: 2.6, run: () => {
      this.joined = true;
      this.stage.lend(this.car);
      this.stage.say('“Somebody took my car and left it a few streets away. Here’s the spare key. Would you bring it back?”', this.owner);
      this.go('fetch', 'Find the car.');
    } };
  }

  spoiled() {
    if (!this.car.wrecked && !this.owner.gone && this.t < 420) return false;
    this.lost(this.car.wrecked ? 'The car is a wreck. Its owner will not be happy.' : 'The owner has gone home.');
    return true;
  }

  fetch() {
    this.at = this.car;
    if (this.spoiled()) return;
    if (this.stage.car === this.car) this.go('back', 'Bring it back to its owner, in one piece.');
  }

  back() {
    if (this.spoiled()) return;
    const mine = this.stage.car === this.car;
    this.at = mine ? this.owner : this.car;
    this.meter = { key: 'Car', value: Math.round(Math.max(0, this.car.health)) };
    if (dist(this.car, this.owner) < 10 && Math.abs(this.car.speed) < 0.8) this.won('“My car! I thought I’d never see it again.”', Math.round(this.spec.pay * (0.35 + 0.65 * Math.min(1, this.car.health / 100))));
  }
}

/** A wallet drops from a pocket. Give it back, or walk away with it. */
class Wallet extends Moment {
  begin() {
    const { stage } = this, s = stage.walk(16, 40);
    if (!s) return false;
    this.owner = stage.person(s.x, s.z, { heading: Math.atan2(s.tx, -s.tz) });
    if (!this.cast(this.owner)) return false;
    this.aim = { x: s.x + s.tx * 70, z: s.z + s.tz * 70 };
    this.found = stage.prop('wallet', s.x, s.z);
    this.cash = 12 + Math.floor(stage.rng() * 14);
    this.at = this.found;
    this.go('dropped', 'Somebody dropped a wallet.');
    return true;
  }

  dropped() {
    this.owner.cue('go', this.aim.x, this.aim.z, 1.25);
    if (this.passed(this.found, 120, 90)) { this.lost(''); return; }
    this.prompt = { label: 'Pick up the wallet', at: this.found, reach: 1.7, run: () => {
      this.joined = true;
      this.found.shown = false;
      this.stage.sound('pickup');
      this.go('carry', 'Give it back to its owner, or walk away with it.');
    } };
  }

  carry() {
    this.owner.cue('go', this.aim.x, this.aim.z, 1.25);
    this.at = this.owner;
    if (!this.owner.gone && this.stage.player.foot && this.far(this.owner) < 2.4) this.won('“I hadn’t even noticed! Here, for your trouble.”');
    else if (this.owner.gone || this.far(this.owner) > 75 || this.t > 90) this.over = { won: false, pay: this.cash, text: 'You kept the wallet. There was $' + this.cash + ' in it.' };
  }
}

const BOXES = 5;
/** Boxes off a truck, all over the edge of the road. */
class Spill extends Moment {
  begin() {
    const { stage } = this, s = stage.road(34, 100);
    this.car = s && stage.standing(s.x, s.z, s.heading, 'truck');
    if (!this.car) return false;
    const f = [Math.sin(s.heading), -Math.cos(s.heading)], r = [Math.cos(s.heading), Math.sin(s.heading)];
    this.driver = stage.person(s.x - f[0] * 5 + r[0] * 1.2, s.z - f[1] * 5 + r[1] * 1.2, {});
    if (!this.cast(this.driver)) return false;
    this.boxes = Array.from({ length: BOXES }, (_, n) => {
      const back = 7 + n * 1.9 + stage.rng(), side = (n % 2 ? 1 : -1) * (0.3 + 0.9 * stage.rng()) + 0.6;
      return stage.prop('box', s.x - f[0] * back + r[0] * side, s.z - f[1] * back + r[1] * side);
    });
    this.at = this.driver;
    this.go('lying', 'A load came off a truck. Help pick it up.');
    return true;
  }

  lying() {
    const { stage, driver, boxes } = this, p = stage.player;
    driver.cue('stand', p.x, p.z);
    if (this.passed(this.car, 200, this.joined ? 1e9 : 200) || (this.joined && this.t > 75)) { this.lost('The driver picked up the rest alone.'); return; }
    let nearest = null;
    for (const box of boxes) {
      if (!box.shown) continue;
      if (p.foot && this.far(box) < 1.3) {
        box.shown = false;
        stage.sound('pickup');
        if (!this.joined) { this.joined = true; this.t = 0; }
        continue;
      }
      if (!nearest || this.far(box) < this.far(nearest)) nearest = box;
    }
    const left = boxes.filter((b) => b.shown).length;
    if (this.joined) { this.clock = 75 - this.t; this.text = left + (left === 1 ? ' box' : ' boxes') + ' left.'; }
    this.at = nearest ?? driver;
    if (left) return;
    stage.depart(this.car, driver);
    this.won('“That’s all of them. You’re a lifesaver.”');
  }
}

const KINDS = { purse: Purse, robbery: Robbery, vandal: Vandal, brawl: Brawl, collapse: Collapse, getaway: Getaway, breakdown: Breakdown,
  hospital: Ride, lateRide: Ride, hotCar: HotCar, wallet: Wallet, spill: Spill };

/** Start one, or null when nothing here suits it (whatever it had set up is put away by the stage). */
export function beginMoment(kind, stage) {
  const moment = new KINDS[kind](stage, STREET_EVENTS[kind]);
  return moment.begin() ? moment : null;
}
