// City goals in the running game: the guided start on the HUD (marker and GPS route to the next starter
// goal), landmark discoveries, rewards and rank-ups, texts from townspeople that point at the next fun
// thing, and the Goals page in the town guide. Rules are pure in city-goals.js; progress is in the
// wallet's town save (town-progress.js), so every payment goes through TownLife.update.
import { RIDERS, giftOpen } from './street-riders.js';
import { h } from './hud-roam.js';
import { distanceText, drivingInstruction } from './city-navigation.js';
import { GOALS, LANDMARKS, LANDMARK_FEE, RANKS, currentGoal, forDevice, goalPoints, landmarksNear, newlyDone, rankFor, suggestGoal } from './city-goals.js';
import { DAY_BONUS, dayCounts, dayNumber, dayProgress } from './town-tally.js';
import { streetJobCount } from './street-jobs.js';
import { streetJobStop } from './street-job-plans.js';
import { POSTCARDS } from './postcard-trail.js';
import { start as MOONLIGHT } from './moonlight-run.js';
import { SPOTS, placeAt, stuntCount, stuntName } from './stunt-jumps.js';

const COLOUR = '#f2c46d';
const POSTCARD_KEY = 'cta.postcard.v1.';
const btn = (text, onclick, disabled = false, primary = false) =>
  h('button', { type: 'button', class: 'btn' + (primary ? ' primary' : ''), text, disabled, onclick });

/** Short HUD instructions, per input device where the control differs. */
const TASKS = {
  phone: '{Phone} to take out your phone.',
  map: { keys: 'Press M to open the city map.', pad: 'Press Start, then City map.', touch: 'Tap the minimap to open the city map.' },
  fare: '{Use} beside Nora at the bay, or stop in it and {horn}.',
  slicedBread: { keys: 'Drive downtown to the welcome center, or press M, pick it and ride a cab.', pad: 'Drive downtown to the welcome center, or open the map, pick it and ride a cab.',
    touch: 'Drive downtown to the welcome center, or tap the minimap, pick it and ride a cab.' },
  townJob: 'Menu → Goals → Jobs lists the nearest job first.',
  golf: 'Play three holes from the first tee. The club pays by the hole.',
  escape: 'Get seen, get chased, get away. Alleys and lots hide you.',
  flight: 'Menu → Town guide → Airport, then Take off.',
  tape: 'Menu → Town guide → Story has June’s next chapter.',
  fastLane: 'Finish a game of bowling, pool or an arcade cabinet.',
  postcard: 'Menu → Postcard hunt, then frame the courthouse.',
  wheels: 'Buy a car at Randy’s lot or in the phone’s Autos app.',
  regular: 'Finish street fares. Each one unlocks longer routes.',
  trusted: 'Drive the same rider well two or three times.',
  story: 'Meet June Avery at Trader Jon’s.',
  circuit: 'Beat the bronze time on the Park Lane Circuit.',
  home: 'Buy a home in the phone’s Homes app or at Gaslight.',
  explorer: 'Find six real Chillicothe landmarks.',
  jobs5: 'Finish five town jobs at the Job Center.',
};

/** Who texts about the next starter goal once the previous one is done. */
const NUDGES = {
  phone: ['Cora · Park & Putt', 'Thanks for the save with the signs! Keep your phone handy. I’ll text you ideas, and Menu → Goals tracks your progress.'],
  map: ['Cora · Park & Putt', 'The city map shows the whole town. Pick any place and it draws the route for you, or calls a cab there.'],
  fare: ['Grand River Courier', 'New in town? We pay drivers. Nora needs a lift from the Country Club bay to Simpson Park. Smooth, quick trips earn a bonus.'],
  slicedBread: ['Cora · Park & Putt', 'Been downtown yet? The Home of Sliced Bread is where it all started in 1928. Landmarks like that pay a finder’s fee, too.'],
  townJob: ['Chillicothe Job Center', 'Paid town jobs are posted in Menu → Goals → Jobs and on our computers: deliveries, scorecards, a park passport and more. Each one shows you where to go.'],
  done: ['Cora · Park & Putt', 'You know your way around now! There is always something on the card at the top of your screen, and Menu → Goals has today’s list, your own car, a home and the Washington Street Tape.'],
};

/** Snapshot of the player's progress for GOALS[].done. Getters, so a goal only reads what it needs. */
export function goalSnapshot(goals, roam, town, session, found = []) {
  const t = town;
  return {
    get teeDone() { return !roam.teeFavor || !!roam.teeFavor.unlocked; },
    phoneOpened: !!session.phoneOpened,
    mapOpened: !!session.mapOpened,
    get streetTrips() { return streetJobCount(t.streetJobs); },
    // The Moonlight Bank heads the same list, so cracking it counts as a job (once).
    get townJobs() { return Object.values(t.jobs ?? {}).reduce((sum, n) => sum + (n || 0), 0) + (t.moonlight ? 1 : 0); },
    get gifts() { return Object.keys(RIDERS).filter((id) => giftOpen(t.streetJobs?.riders, id)).length; },
    get holes() { return t.tally?.holes ?? 0; },
    get flights() { return t.tally?.flights ?? 0; },
    get escapes() { return t.tally?.escapes ?? 0; },
    get best() { return t.best ?? {}; },
    get postcards() { return session.postcards ?? 0; },
    get carsOwned() { return (t.bays ?? []).filter(Boolean).length + (session.phoneCars?.() ?? 0); },
    get homesOwned() { return session.phoneHomes?.() ?? (t.property?.homes?.length ?? 0); },
    get circuits() { return Object.keys(t.circuits ?? {}).length; },
    get tapeChapter() { return Math.max(t.tape?.chapter ?? 0, t.tape?.resume ?? 0); },
    landmarks: new Set([...goals.landmarks, ...found]),
  };
}

/** [[strokes, par], ...] for the holes this player has finished themselves, the one just holed included. */
export function roundCard(round, me, hole) {
  const id = round.players?.some((p) => p.id === me) ? me : round.players?.[0]?.id;
  if (id == null || !round.list) return null;
  const card = [];
  round.list.forEach((h, i) => {
    const now = i === round.holeIndex ? round.current?.[id] : null;
    const strokes = now ? (now.holed ? now.strokes : null) : i < round.holeIndex ? round.cards?.[id]?.[i] : null;
    const par = h.par ?? hole?.par;
    if (Number.isInteger(strokes) && Number.isInteger(par)) card.push([strokes, par]);
  });
  return card;
}

export class CityGoals {
  constructor(town) {
    this.town = town;
    this.r = town.r;
    this.session = {
      phoneOpened: false,
      mapOpened: false,
      postcards: null,
      phoneCars: () => { try { return this.r.phone?.homes?.cars?.().length ?? 0; } catch { return 0; } },
      phoneHomes: () => { try { return this.r.phone?.homes?.ownedHomes?.().length; } catch { return undefined; } },
    };
    this.nextCheck = 0;
    this.busy = false;
    this.first = true;
    this.route = null;
    this.spots = this.landmarkSpots();
    this.skipped = new Set(); // suggestions passed over this session
    this.air = 0;
    // Flights and golf rounds step outside the town's own tick (roam.js), so they are watched from here.
    this.r.on?.('tick', (dt) => this.watch(dt));
  }

  /** Log a flight after twenty seconds in the air, and pay the club's purse when a round is left. */
  watch(dt) {
    const r = this.r;
    if (r.paused) return;
    if (r.flight?.active) {
      if (r.flight.state?.altitude > 25) this.air += dt;
    } else if (this.air) {
      if (this.air >= 20) void this.town.update({ type: 'flight-log' });
      this.air = 0;
    }
    if (r.player.mode === 'golf') {
      const round = r.game?.round;
      if (round && !r.game.practice) this.card = roundCard(round, r.game.session?.me, r.game.hole) ?? this.card;
    } else if (this.card) {
      const holes = this.card;
      this.card = null;
      if (holes.length) void this.purse(holes);
    }
  }

  async purse(holes) {
    const result = await this.town.update({ type: 'golf-purse', holes });
    if (result.status !== 'purse-paid') return;
    this.r.hud.showNotice('Club purse · ' + result.holes + (result.holes === 1 ? ' hole' : ' holes')
      + (result.pars ? ', ' + result.pars + ' at par or better' : '') + ' · +$' + result.delta, 5);
    this.r.game?.sound?.play?.('city-complete');
  }

  get state() { return this.town.state.goals; }

  /** Discovery rings: the routed atlas destination when there is one, else the mapped place. */
  landmarkSpots() {
    const out = new Map();
    const places = this.r.course?.places ?? [];
    for (const l of LANDMARKS) {
      let pos = l.atlas ? this.town.atlas?.place(l.atlas)?.pos : null;
      if (!pos && l.place) {
        const mapped = places.find((p) => p.name === l.place && (p.access ?? p.pos));
        pos = mapped ? (mapped.access ?? mapped.pos) : null;
      }
      if (pos && Number.isFinite(pos[0]) && Number.isFinite(pos[1])) out.set(l.id, [pos[0], pos[1], l.radius]);
    }
    return out;
  }

  postcardCount() {
    // Read the saved cards once (they hold whole photos); the trail keeps this session's cards in memory.
    if (this.session.postcards == null) {
      let n = 0;
      try { for (const s of POSTCARDS) if (globalThis.localStorage?.getItem(POSTCARD_KEY + s.id)) n++; } catch { /* storage off */ }
      this.savedPostcards = n;
    }
    this.session.postcards = Math.max(this.savedPostcards ?? 0, this.r.postcards?.cards?.size ?? 0);
    return this.session.postcards;
  }

  /** Called every simulation step from TownLife.tick. Checks twice a second. */
  tick() {
    const r = this.r;
    if (r.phone?.isOpen) this.session.phoneOpened = true;
    if (this.town.atlas?.active) this.session.mapOpened = true;
    if (r.time < this.nextCheck || this.busy || r.player.mode === 'golf') return;
    this.nextCheck = r.time + 0.5;
    const goals = this.state;
    if (!goals) return;
    const p = r.player;
    const found = p.mode === 'down' ? [] : landmarksNear(goals, this.spots, p.x, p.z);
    if (!goals.claimed.includes('postcard')) this.postcardCount();
    const done = newlyDone(goals, goalSnapshot(goals, r, this.town.state, this.session, found));
    if (found.length || done.length) void this.settle(found, done);
    else {
      this.first = false;
      void this.today();
    }
  }

  /** The starters are done: open the day's list, and pay each line as it is finished. */
  async today() {
    const state = this.town.state;
    if (currentGoal({ ...this.state, tracked: null })) return;
    const day = dayNumber();
    if (state.today.day !== day) {
      this.busy = true;
      try {
        if ((await this.town.update({ type: 'day-open', day })).status === 'day-opened') this.announceDay();
      } catch { /* storage is off: no list today */ } finally { this.busy = false; }
      return;
    }
    const line = dayProgress(state.today, dayCounts(state)).find((l) => !l.paid && l.have >= l.pick.need);
    if (!line) return;
    this.busy = true;
    try {
      const paid = await this.town.update({ type: 'day-claim', id: line.pick.id });
      if (paid.status !== 'day-paid') return;
      this.suggested = null;
      const say = () => {
        this.r.hud.showNotice(paid.all ? 'Today’s list finished · +$' + paid.delta + (paid.streak > 1 ? ' · ' + paid.streak + ' days running' : '')
          : 'Today · ' + line.pick.title + ' · +$' + paid.delta, 5);
        this.r.game?.sound?.play?.('city-complete');
      };
      setTimeout(say, 2600); // after the banner for the thing itself
    } catch { /* not saved: it is offered again */ } finally { this.busy = false; }
  }

  announceDay() {
    const lines = dayProgress(this.town.state.today, dayCounts(this.town.state)).map((l) => l.pick.title.charAt(0).toLowerCase() + l.pick.title.slice(1));
    const text = 'On today’s list: ' + lines.join(', ') + '. All three pays $' + DAY_BONUS + ' extra, and more every day you keep it up.';
    if (this.r.phone?.later) this.r.phone.later(12, () => this.r.phone.text('Cora · Park & Putt', text));
    else this.r.hud.toast('Today’s list is up in Goals', 'good');
  }

  /**
   * What the HUD offers when nothing else is going on: the rest of today's list and the next goals,
   * closest first; then a landmark nobody has shown you. It holds until it is done or passed over.
   */
  suggestion() {
    const state = this.town.state;
    const p = this.r.player;
    const held = this.suggested;
    if (held && this.r.time < held.check) return held; // the HUD asks every frame
    if (held && this.r.time < held.until && !this.suggestionDone(held)) { held.check = this.r.time + 0.5; return held; }
    const far = (goal) => {
      const at = this.where(goal);
      return at ? Math.hypot(at[0] - p.x, at[1] - p.z) : null;
    };
    const open = dayProgress(state.today, dayCounts(state)).filter((l) => !l.paid && !this.skipped.has('day:' + l.pick.id)).map((l) => l.pick);
    const daily = open.sort((a, b) => (far(a) ?? 4000) - (far(b) ?? 4000))[0];
    const goal = suggestGoal(this.state, far, this.skipped);
    let next = null;
    if (daily && (!goal || (far(daily) ?? 4000) <= (far(goal) ?? 4000) * 1.5)) next = { id: 'day:' + daily.id, day: daily.id, item: daily };
    else if (goal) next = { id: goal.id, item: goal };
    else if (daily) next = { id: 'day:' + daily.id, day: daily.id, item: daily };
    else {
      let near = Infinity;
      for (const l of LANDMARKS) {
        const at = this.spots.get(l.id);
        if (!at || this.state.landmarks.includes(l.id) || this.skipped.has('mark:' + l.id)) continue;
        const d = Math.hypot(at[0] - p.x, at[1] - p.z);
        if (d < near) { near = d; next = { id: 'mark:' + l.id, landmark: l.id, item: { title: 'Find a landmark', hint: l.clue, reward: LANDMARK_FEE, where: { landmark: l.id } } }; }
      }
    }
    this.suggested = next && { ...next, until: this.r.time + 240, check: this.r.time + 0.5 };
    return this.suggested;
  }

  suggestionDone(s) {
    if (s.landmark) return this.state.landmarks.includes(s.landmark);
    if (s.day) return this.town.state.today.paid.includes(s.day) || !dayProgress(this.town.state.today, dayCounts(this.town.state)).some((l) => l.pick.id === s.day);
    return this.state.claimed.includes(s.id);
  }

  /** "Something else": the HUD offers the next idea instead. */
  skip() {
    if (this.suggested) this.skipped.add(this.suggested.id);
    this.suggested = null;
    if (!this.suggestion()) { this.skipped.clear(); this.suggested = null; }
    this.route = null;
  }

  async settle(found, done) {
    this.busy = true;
    try {
      const before = rankFor(goalPoints(this.state)).index;
      const quiet = this.first && done.length > 2; // a returning player's earlier progress: one summary
      let back = 0;
      for (const id of found) {
        const res = await this.town.update({ type: 'landmark-found', id });
        if (res.status === 'landmark-paid') this.announceLandmark(id, res.delta);
      }
      for (const goal of done) {
        const res = await this.town.update({ type: 'goal-reward', id: goal.id });
        if (res.status !== 'goal-paid') continue;
        if (quiet) back += res.delta;
        else this.announceGoal(goal, res.delta);
      }
      if (quiet) this.r.hud.toast(done.length + ' goals already complete · +$' + back, 'good');
      const after = rankFor(goalPoints(this.state));
      if (after.index > before) {
        const say = () => {
          this.r.hud.showNotice('New rank · ' + after.name, 4.5);
          this.r.game?.sound?.play?.('city-complete');
        };
        if (quiet) say(); else setTimeout(say, 4200);
      }
      if (!quiet && done.some((goal) => goal.starter)) this.nudge();
      this.route = null;
    } catch {
      this.r.hud.toast('Goal progress could not be saved.', 'bad');
    } finally {
      this.busy = false;
      this.first = false;
    }
  }

  announceGoal(goal, delta) {
    const r = this.r;
    r.hud.showNotice('Goal complete · ' + goal.title + (delta ? ' · +$' + delta : ''), 4);
    r.game?.sound?.play?.('city-complete');
    r.mapClock = 0;
  }

  announceLandmark(id, delta) {
    const r = this.r;
    const l = LANDMARKS.find((x) => x.id === id);
    if (!l) return;
    r.hud.toast('Landmark discovered · ' + l.name + (delta ? ' · +$' + delta : ''), 'good');
    r.sfx?.('pickup', 0.6);
    r.phone?.text?.('Chillicothe Landmarks', l.name + ': ' + forDevice(l.fact, r.device), null, { silent: true });
  }

  /** Text about the next starter goal, from the person who would tell you about it. */
  nudge() {
    const next = currentGoal(this.state);
    const ph = this.r.phone;
    if (!ph?.text) return;
    if (!next) {
      if (this.state.claimed.length && GOALS.filter((g) => g.starter).every((g) => this.state.claimed.includes(g.id)) && !this.saidDone) {
        this.saidDone = true;
        const [from, text] = NUDGES.done;
        ph.later?.(5, () => ph.text(from, text));
      }
      return;
    }
    const nudge = NUDGES[next.id];
    if (!nudge) return;
    const [from, text] = nudge;
    const pos = this.where(next);
    const action = next.id === 'fare' ? { type: 'job', id: 'parkShuttle', label: 'Take the fare' }
      : pos ? { type: 'map', pos, name: next.title } : null;
    // A beat after the reward banner, so the two don't talk over each other.
    // Goals can be finished in any order: whoever has already said this does not say it again.
    const send = () => { if (!ph.messages?.some((m) => m.from === from && m.text === text)) ph.text(from, text, action); };
    if (ph.later) ph.later(4.5, send); else send();
  }

  /** The place a goal points to, or null. */
  where(goal) {
    const w = goal.where;
    if (!w) return null;
    if (w.landmark) {
      // One array per landmark: the route cache below compares positions by identity.
      this.marks ??= new Map();
      if (!this.marks.has(w.landmark)) this.marks.set(w.landmark, this.spots.get(w.landmark)?.slice(0, 2) ?? null);
      return this.marks.get(w.landmark);
    }
    if (w.stop) return streetJobStop(w.stop)?.pos ?? null;
    if (w.fare || w.job) {
      // The nearest one moves with the player; hold each answer a while so the marker does not hop about.
      const { fare, job } = this.nearest(w);
      return fare ? fare.stops[0].pos : job?.pos ?? null;
    }
    if (w.place === 'moonlight') return MOONLIGHT;
    if (w.place === 'circuit') return this.r.circuit?.plan?.gates?.[0]?.pos ?? null;
    // At the wheel, Randy’s customer bay; on foot, his desk.
    if (w.place === 'dealer' && this.r.player.mode === 'vehicle' && this.town.doors.dealer?.forecourt) return this.town.doors.dealer.forecourt;
    return this.town.atlas?.place(w.place)?.pos ?? null;
  }

  /** The nearest fare or town job a goal means, held a while: the marker and the words are about the same one. */
  nearest(w) {
    const key = w.fare ? 'fare:' + w.fare : 'job';
    this.near ??= {};
    const held = this.near[key], { x, z } = this.r.player, trips = streetJobCount(this.town.state.streetJobs);
    if (held && this.r.time < held.until && held.trips === trips && Math.hypot(held.x - x, held.z - z) < 400) return held;
    return this.near[key] = { x, z, trips, until: this.r.time + 45,
      ...(w.fare ? { fare: this.r.streetJobs?.nearestOffer?.(x, z, w.fare === 'rider') ?? null } : { job: this.town.nearestJob?.() ?? null }) };
  }

  task(goal) {
    if (goal.where?.job) {
      const { job } = this.nearest(goal.where);
      if (job) return 'Nearest: ' + job.name + ' at ' + job.place + ', $' + job.pay + '. Take it in Menu → Goals → Jobs.';
    }
    if (goal.where?.fare) {
      const { fare: plan } = this.nearest(goal.where);
      if (plan) {
        return 'Nearest: ' + (goal.where.fare === 'rider' ? plan.rider + ', ' : '') + plan.name + ' at ' + plan.stops[0].name + ', $' + this.r.streetJobs.pays(this.r.streetJobs.trip(plan)).join('–$')
          + forDevice('. Walk up and {use}, or stop in the bay and {horn}.', this.r.device);
      }
    }
    const t = TASKS[goal.id];
    return forDevice(!t ? goal.hint : typeof t === 'string' ? t : t[this.r.device] ?? t.keys, this.r.device);
  }

  progress(goal) {
    if (goal.id !== 'regular' && goal.id !== 'jobs5' && goal.id !== 'explorer') return null; // the HUD asks every frame
    const s = goalSnapshot(this.state, this.r, this.town.state, this.session);
    if (goal.id === 'regular') return Math.min(5, s.streetTrips) + ' / 5 fares';
    if (goal.id === 'jobs5') return Math.min(5, s.townJobs) + ' / 5 jobs';
    if (goal.id === 'explorer') return Math.min(6, s.landmarks.size) + ' / 6 found';
    return null;
  }

  /** The HUD objective for the guided start or a tracked goal; null leaves the HUD to other jobs. */
  objective() {
    const r = this.r, p = r.player;
    const goals = this.state;
    if (!goals || p.mode === 'golf' || p.mode === 'interior') return null;
    if (r.heatState?.level && r.chase?.getaway) return r.chase.getaway(); // police-chase.js: how to get away
    const idea = currentGoal(goals) ? null : this.suggestion();
    const goal = idea?.item ?? currentGoal(goals);
    if (!goal || (goal.id === 'cora' && r.teeFavor && !r.teeFavor.unlocked)) return null; // First Tee Favor guides itself
    const index = GOALS.indexOf(goal) + 1;
    const pos = this.where(goal);
    const base = { title: (idea ? (idea.day ? 'Today · ' : 'Next · ') : '') + goal.title, text: idea?.day || idea?.landmark ? (goal.where?.fare || goal.where?.job ? this.task(goal) : forDevice(goal.hint, r.device)) : this.task(goal),
      active: true, personalRoute: true, colour: COLOUR, goal: goal.id };
    if (!pos) return { ...base, detail: this.progress(goal) ?? (index ? 'Goal ' + index + ' · $' : '$') + goal.reward };
    const direct = Math.hypot(p.x - pos[0], p.z - pos[1]);
    const navigation = direct > 12 ? this.navigation(pos) : null;
    const v = p.mode === 'vehicle' ? r.myVehicle() : null;
    const guidance = v && v.kind !== 'heli' && !v.wrecked && navigation?.street ? drivingInstruction(navigation, p.x, p.z, v.heading) : null;
    return { ...base, pos, distance: direct, navigation, route: navigation?.route, guidance,
      detail: this.progress(goal) ?? distanceText(navigation?.distance ?? direct) };
  }

  /** The street route, recomputed when the player has moved on or once a second. */
  navigation(pos) {
    const r = this.r, p = r.player;
    const c = this.route;
    if (c && c.pos === pos && c.mode === p.mode && r.time - c.at < 1 && Math.hypot(c.x - p.x, c.z - p.z) < 6) return c.nav;
    const nav = this.town.atlas?.routeFor(p, pos) ?? null;
    this.route = { pos, mode: p.mode, at: r.time, x: p.x, z: p.z, nav };
    return nav;
  }

  async track(id) {
    await this.town.update({ type: 'goal-track', id });
    this.route = null;
    if (id) {
      const goal = GOALS.find((g) => g.id === id);
      this.town.waypoint = null;
      this.town.close();
      this.r.hud.toast('Tracking · ' + goal.title);
    } else this.town.guide();
  }

  /** Put one of today's lines on the HUD until it is done. */
  async show(id, item) {
    if (this.state.tracked) await this.town.update({ type: 'goal-track', id: null });
    this.skipped.delete(id);
    this.suggested = { id, day: item.id, item, until: Infinity, check: 0 };
    this.route = null;
    this.town.waypoint = null;
    this.town.close();
    this.r.hud.toast('Tracking · ' + item.title);
  }

  /** Stunt jumps: the town's own crests with a clue until they are found, then whatever else you have flown over. */
  stunts(content) {
    const { stunts } = this.town.state, roads = this.r.course?.roads;
    const row = (id, title, text, found) => h('article', { class: 'town-row', 'data-stunt': id },
      h('div', {}, h('strong', { text: title }), h('p', { text })),
      found ? btn('Mark', () => {
        this.town.waypoint = placeAt(id).slice();
        this.town.close();
        this.r.hud.toast('Marked · ' + stuntName(id, roads));
      }) : null);
    const best = (id) => 'Best ' + Math.round(stunts[id] * 3.28084) + ' ft';
    content.push(h('h2', { text: 'Stunt jumps · ' + stuntCount(stunts).spots + ' / ' + SPOTS.length }),
      h('p', { class: 'town-hint', text: 'Take a crest fast enough and land on your wheels. In the air the throttle lifts the nose, the brake drops it and steering turns the car.' }));
    for (const s of SPOTS) content.push(stunts[s.id] ? row(s.id, '✓ ' + s.name, best(s.id), true) : row(s.id, '? Not found yet', s.clue, false));
    for (const id of Object.keys(stunts)) if (!SPOTS.some((s) => s.id === id)) content.push(row(id, '✓ ' + stuntName(id, roads), 'Your own find. ' + best(id), true));
  }

  /** The Goals tab of the town guide. */
  page(content) {
    const goals = this.state;
    const points = goalPoints(goals);
    const rank = rankFor(points);
    const total = GOALS.length + LANDMARKS.length;
    const current = currentGoal(goals);
    const idea = current ? null : this.suggestion();
    const bar = h('progress', { max: String(total), value: String(points), 'aria-label': 'Goals and landmarks complete',
      style: 'width:100%;height:10px;accent-color:' + COLOUR });
    content.push(
      h('h2', { text: rank.name + ' · ' + points + ' / ' + total }),
      bar,
      h('p', { class: 'town-hint', text: rank.next ? rank.toNext + ' more to become ' + rank.next + '. Goals pay a reward once; landmarks pay a $' + LANDMARK_FEE + ' finder’s fee.'
        : points < total ? 'The top rank. ' + (total - points) + (total - points === 1 ? ' goal or landmark is' : ' goals and landmarks are') + ' still out there.' : 'Every goal and landmark found. Chillicothe is yours.' }));
    const { today } = this.town.state;
    const lines = dayProgress(today, dayCounts(this.town.state));
    if (lines.length) {
      content.push(h('h2', { text: 'Today’s list' + (today.streak > 1 ? ' · ' + today.streak + ' days running' : '') }));
      for (const { pick, paid, have } of lines) {
        const here = idea?.day === pick.id;
        content.push(h('article', { class: 'town-row', 'data-day': pick.id, style: paid ? 'opacity:.62' : '' },
          h('div', {}, h('strong', { text: (paid ? '✓ ' : '') + pick.title + ' · $' + pick.reward }), h('p', { text: pick.hint }),
            pick.need > 1 && !paid ? h('small', { text: have + ' / ' + pick.need }) : null),
          paid ? h('small', { text: 'Done' }) : here ? btn('Something else', () => { this.skip(); this.town.guide(); })
            : btn('Show on HUD', () => { void this.show('day:' + pick.id, pick); })));
      }
      content.push(h('p', { class: 'town-hint', text: 'A new list every day. Finish all three for $' + DAY_BONUS + ' more.' }), h('h2', { text: 'Goals' }));
    }
    for (const goal of GOALS) {
      const claimed = goals.claimed.includes(goal.id);
      const tracked = current?.id === goal.id;
      const progress = claimed ? null : this.progress(goal);
      const located = !!this.where(goal);
      content.push(h('article', { class: 'town-row', 'data-goal': goal.id, style: claimed ? 'opacity:.62' : '' },
        h('div', {},
          h('strong', { text: (claimed ? '✓ ' : '') + goal.title + ' · $' + goal.reward }),
          h('p', { text: forDevice(goal.hint, this.r.device) }),
          progress ? h('small', { text: progress }) : null),
        claimed ? h('small', { text: 'Done' })
          : idea?.id === goal.id ? btn('Something else', () => { this.skip(); this.town.guide(); })
          : tracked ? btn(goals.tracked === goal.id ? 'Stop tracking' : 'On your HUD', () => this.track(null), goals.tracked !== goal.id)
          : btn(located ? 'Track' : 'Show on HUD', () => this.track(goal.id))));
    }
    content.push(h('h2', { text: 'Landmarks · ' + goals.landmarks.length + ' / ' + LANDMARKS.length }));
    for (const l of LANDMARKS) {
      const seen = goals.landmarks.includes(l.id);
      const pos = this.spots.get(l.id);
      content.push(h('article', { class: 'town-row', 'data-landmark': l.id },
        h('div', {}, h('strong', { text: seen ? '✓ ' + l.name : '? Undiscovered' }), h('p', { text: seen ? forDevice(l.fact, this.r.device) : l.clue })),
        seen && pos ? btn('Mark', () => {
          this.town.waypoint = pos.slice(0, 2);
          this.town.close();
          this.r.hud.toast('Marked · ' + l.name);
        }) : null));
    }
    this.stunts(content);
    content.push(h('p', { class: 'town-hint', text: 'Ranks: ' + RANKS.map((x) => x.name).join(' → ') + '.' }));
    this.town.show('Goals & progress', content);
  }
}
