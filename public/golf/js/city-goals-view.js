// City goals in the running game: the guided start on the HUD (marker and GPS route to the next starter
// goal), landmark discoveries, rewards and rank-ups, texts from townspeople that point at the next fun
// thing, and the Goals page in the town guide. Rules are pure in city-goals.js; progress is in the
// wallet's town save (town-progress.js), so every payment goes through TownLife.update.
import { h } from './hud-roam.js';
import { distanceText, drivingInstruction } from './city-navigation.js';
import { GOALS, LANDMARKS, LANDMARK_FEE, RANKS, currentGoal, goalPoints, landmarksNear, newlyDone, rankFor } from './city-goals.js';
import { streetJobCount } from './street-jobs.js';
import { streetJobStop } from './street-job-plans.js';
import { POSTCARDS } from './postcard-trail.js';

const COLOUR = '#f2c46d';
const POSTCARD_KEY = 'cta.postcard.v1.';
const btn = (text, onclick, disabled = false, primary = false) =>
  h('button', { type: 'button', class: 'btn' + (primary ? ' primary' : ''), text, disabled, onclick });

/** Short HUD instructions, per input device where the control differs. */
const TASKS = {
  phone: { keys: 'Press N to take out your phone.', pad: 'Hold up on the D-pad to take out your phone.', touch: 'Tap the phone button to take out your phone.' },
  map: { keys: 'Press M to open the city map.', pad: 'Press Start, then City map.', touch: 'Tap the minimap to open the city map.' },
  fare: 'Take a Street job: Menu → Street jobs, or answer a courier text.',
  slicedBread: 'Head downtown to the Sliced Bread welcome center.',
  townJob: 'Menu → Goals → Jobs: take any job and follow its marker.',
  fastLane: 'Finish a game of bowling, pool or an arcade cabinet.',
  postcard: 'Menu → Postcard hunt, then frame the courthouse.',
  wheels: 'Buy a car at Randy’s lot or in the phone’s Autos app.',
  regular: 'Finish street fares. Each one unlocks longer routes.',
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
  done: ['Cora · Park & Putt', 'You know your way around now! Menu → Goals has the next steps: your own car, a home, the Washington Street Tape and landmarks to find.'],
};

/** Snapshot of the player's progress for GOALS[].done. Getters, so a goal only reads what it needs. */
export function goalSnapshot(goals, roam, town, session, found = []) {
  const t = town;
  return {
    get teeDone() { return !roam.teeFavor || !!roam.teeFavor.unlocked; },
    phoneOpened: !!session.phoneOpened,
    mapOpened: !!session.mapOpened,
    get streetTrips() { return streetJobCount(t.streetJobs); },
    get townJobs() { return Object.values(t.jobs ?? {}).reduce((sum, n) => sum + (n || 0), 0); },
    get best() { return t.best ?? {}; },
    get postcards() { return session.postcards ?? 0; },
    get carsOwned() { return (t.bays ?? []).filter(Boolean).length + (session.phoneCars?.() ?? 0); },
    get homesOwned() { return session.phoneHomes?.() ?? (t.property?.homes?.length ?? 0); },
    get circuits() { return Object.keys(t.circuits ?? {}).length; },
    get tapeChapter() { return t.tape?.chapter ?? 0; },
    landmarks: new Set([...goals.landmarks, ...found]),
  };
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
    else this.first = false;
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
      if (done.length && !quiet) this.nudge();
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
    r.phone?.text?.('Chillicothe Landmarks', l.name + ': ' + l.fact, null, { silent: true });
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
    const send = () => ph.text(from, text, action);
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
    if (w.place === 'circuit') return this.r.circuit?.plan?.gates?.[0]?.pos ?? null;
    return this.town.atlas?.place(w.place)?.pos ?? null;
  }

  task(goal) {
    const t = TASKS[goal.id];
    if (!t) return goal.hint;
    return typeof t === 'string' ? t : t[this.r.device] ?? t.keys;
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
    const goal = currentGoal(goals);
    if (!goal || (goal.id === 'cora' && r.teeFavor && !r.teeFavor.unlocked)) return null; // First Tee Favor guides itself
    const index = GOALS.indexOf(goal) + 1;
    const pos = this.where(goal);
    const base = { title: goal.title, text: this.task(goal), active: true, personalRoute: true, colour: COLOUR, goal: goal.id };
    if (!pos) return { ...base, detail: this.progress(goal) ?? 'Goal ' + index + ' · $' + goal.reward };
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

  /** The Goals tab of the town guide. */
  page(content) {
    const goals = this.state;
    const points = goalPoints(goals);
    const rank = rankFor(points);
    const total = GOALS.length + LANDMARKS.length;
    const current = currentGoal(goals);
    const bar = h('progress', { max: String(total), value: String(points), 'aria-label': 'Goals and landmarks complete',
      style: 'width:100%;height:10px;accent-color:' + COLOUR });
    content.push(
      h('h2', { text: rank.name + ' · ' + points + ' / ' + total }),
      bar,
      h('p', { class: 'town-hint', text: rank.next ? rank.toNext + ' more to become ' + rank.next + '. Goals pay a reward once; landmarks pay a $' + LANDMARK_FEE + ' finder’s fee.'
        : 'Every goal and landmark found. Chillicothe is yours.' }));
    for (const goal of GOALS) {
      const claimed = goals.claimed.includes(goal.id);
      const tracked = current?.id === goal.id;
      const progress = claimed ? null : this.progress(goal);
      const located = !!this.where(goal);
      content.push(h('article', { class: 'town-row', 'data-goal': goal.id, style: claimed ? 'opacity:.62' : '' },
        h('div', {},
          h('strong', { text: (claimed ? '✓ ' : '') + goal.title + ' · $' + goal.reward }),
          h('p', { text: goal.hint }),
          progress ? h('small', { text: progress }) : null),
        claimed ? h('small', { text: 'Done' })
          : tracked ? btn(goals.tracked === goal.id ? 'Stop tracking' : 'On your HUD', () => this.track(null), goals.tracked !== goal.id)
          : btn(located ? 'Track' : 'Show on HUD', () => this.track(goal.id))));
    }
    content.push(h('h2', { text: 'Landmarks · ' + goals.landmarks.length + ' / ' + LANDMARKS.length }));
    for (const l of LANDMARKS) {
      const seen = goals.landmarks.includes(l.id);
      const pos = this.spots.get(l.id);
      content.push(h('article', { class: 'town-row', 'data-landmark': l.id },
        h('div', {}, h('strong', { text: seen ? '✓ ' + l.name : '? Undiscovered' }), h('p', { text: seen ? l.fact : l.clue })),
        seen && pos ? btn('Mark', () => {
          this.town.waypoint = pos.slice(0, 2);
          this.town.close();
          this.r.hud.toast('Marked · ' + l.name);
        }) : null));
    }
    content.push(h('p', { class: 'town-hint', text: 'Ranks: ' + RANKS.map((x) => x.name).join(' → ') + '.' }));
    this.town.show('Goals & progress', content);
  }
}
