import { h } from './hud-roam.js';
import { approachTo } from './airshow-pilot.js';
import { hurtNote } from './flight-damage.js';
import { FIELD } from './municipal-ramp.js';

/**
 * Where the flight GPS can point: the runway at Chillicothe Municipal (course.airportMap, airport-ground-map.js)
 * and the town's spawn by the Country Club. Each is {name, x, z}.
 */
export function gpsDestinations(course) {
  const out = [];
  const air = course?.airportMap;
  const [a, b] = air?.runways?.[0]?.centre ?? [];
  const field = a && b ? [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] : air?.lot;
  if (field) out.push({ name: air.short ?? air.name ?? 'Airport', x: field[0], z: field[1] });
  const spawn = course?.spawn?.pos ?? [160, 215];
  out.push({ name: 'Town', x: spawn[0], z: spawn[1] });
  return out;
}

/** Distance and the turn to fly toward `goal` from (x, z) on `heading` (radians, 0 north, clockwise). */
export function gpsGuidance(x, z, heading, goal) {
  const away = Math.hypot(goal.x - x, goal.z - z);
  const bearing = Math.atan2(goal.x - x, z - goal.z);
  const turn = Math.round((Math.atan2(Math.sin(bearing - heading), Math.cos(bearing - heading)) * 180) / Math.PI);
  const miles = (away / 1609.344).toFixed(1);
  const steer = away < 120 ? 'overhead' : Math.abs(turn) < 6 ? 'straight ahead' : `turn ${turn > 0 ? 'right' : 'left'} ${Math.abs(turn)}°`;
  return { miles: +miles, turn, text: `GPS · ${goal.name} ${miles} mi · ${steer}` };
}

/** Of the GPS destinations, the farther one from (x, z): where a flight or a jump from here is probably going. */
export function gpsFirstGoal(goals, x, z) {
  let best = 0;
  goals.forEach((g, i) => { if (Math.hypot(g.x - x, g.z - z) > Math.hypot(goals[best].x - x, goals[best].z - z)) best = i; });
  return best;
}

export function instruments(trip, sights) {
  const button = (text, onclick) => h('button', { class: 'btn', type: 'button', text, onclick });
  const banner = h('strong'),
    label = h('span'),
    telemetry = h('div'),
    gps = h('div'),
    damage = h('div', { class: 'air-hint' }), // flight-damage.js
    hint = h('div', { class: 'air-hint' }),
    radio = h('div', { class: 'air-hint air-radio' }); // air traffic radio and short notes (airport-life.js)
  const camera = button('View', () => {
    trip.state.view = (trip.state.view + 1) % 4;
  });
  const land = button('Land', (e) => { trip.shortcut(); e?.currentTarget?.blur?.(); });
  // blur after the click so Space and the flight keys keep going to the plane, not to the focused button
  const assist = button('Assist', (e) => { trip.toggleAssist?.(); e?.currentTarget?.blur?.(); });
  const controls = button('Simple', (e) => { trip.toggleControls?.(); e?.currentTarget?.blur?.(); });
  const goals = gpsDestinations(trip.r.world?.course ?? trip.r.course);
  let goal = gpsFirstGoal(goals, trip.state?.x ?? 0, trip.state?.z ?? 0);
  const route = button('Route', (e) => { goal = (goal + 1) % goals.length; e?.currentTarget?.blur?.(); });
  route.hidden = goals.length < 2;
  const runs = trip.runs?.buttons(), task = h('strong', { class: 'air-task' }), score = h('div', { class: 'air-score' }); // flight-runs-view.js
  task.hidden = score.hidden = true;
  const ui = h(
    'aside',
    { class: 'air-strip' },
    label,
    banner,
    task,
    score,
    telemetry,
    gps,
    damage,
    hint,
    radio,
    h(
      'div',
      { class: 'air-buttons' },
      runs?.all ?? null,
      camera,
      land,
      assist,
      controls,
      route,
      button('End flight', () => trip.end())
    )
  );
  document.body.append(ui);
  let last = '';
  let said = -1e9;
  radio.hidden = damage.hidden = true;
  return {
    remove() {
      ui.remove();
    },
    /** One radio line (or a short note) under the hint; it clears after a few seconds. */
    radio(text, note = false) {
      radio.textContent = note ? text : `Radio · ${text}`;
      radio.hidden = false;
      said = performance.now();
    },
    quiet() { radio.hidden = true; },
    update(f, spec) {
      if (!radio.hidden && performance.now() - said > 6500) radio.hidden = true;
      // paused in the air (Esc): the strip sits above the HUD, so it steps aside for the menu
      const away = !!(trip.r.paused || trip.r.hud?.overlayOpen);
      if (ui.hidden !== away) ui.hidden = away;
      const mode = ['Chase', 'Cockpit', 'Overlook', 'Wing'][f.view];
      let closest = Infinity,
        current;
      for (const [x, z, name] of sights) {
        const d = (x - f.x) ** 2 + (z - f.z) ** 2;
        if (d < closest) {
          closest = d;
          current = name;
        }
      }
      if (f.x > 3120) current = 'East of town';
      if (f.x > 3980 && Math.abs(f.z - FIELD.z) < 980) current = 'Municipal airport';
      const course = (Math.round((f.heading * 180) / Math.PI) + 360) % 360;
      const guide = gpsGuidance(f.x, f.z, f.heading, goals[goal]);
      route.textContent = 'Route to ' + goals[(goal + 1) % goals.length].name;
      const full = !!f.manual && !!trip.full, coming = f.manual && f.phase === 'cruise' ? approachNote(f, trip.ground) : null;
      const lever = full && f.phase === 'cruise' ? Math.round((f.lever ?? 0.75) * 20) * 5 : null;
      const hurt = f.hurt ? hurtNote(f.hurt) : null;
      const now = [
        trip.runs?.stamp,
        full,
        hurt,
        coming,
        lever,
        f.stall > 0.3,
        f.load > 1.8 ? Math.round(f.load) : 0,
        guide.text,
        spec.id,
        f.phase,
        mode,
        current,
        Math.round(f.altitude * 3.281),
        Math.round(f.speed * 2.237),
        course,
        Math.round(f.side),
        f.score,
        f.returning,
        Math.min(8, Math.floor(f.elapsed ?? 0)),
        f.assist,
        trip.r.heatState?.level ?? 0,
      ].join();
      if (last === now) return;
      last = now;
      const words = trip.runs?.words() ?? null, on = !!words;
      runs?.update();
      task.hidden = score.hidden = !on;
      banner.hidden = gps.hidden = on;
      if (on) { task.textContent = words.head; score.textContent = words.line; }
      const wanted = Math.min(5, trip.r.heatState?.level ?? 0); // the HUD is hidden in flight: the stars ride on the strip
      label.textContent = spec.name + '  /  ' + mode + (wanted > 0 ? '  /  ' + '★'.repeat(wanted) + ' Wanted' : '');
      banner.textContent =
        {
          start: 'Engine start',
          taxi: 'Taxi to runway 32',
          roll: 'Takeoff roll',
          rotate: 'Climbing out',
          final: 'Line up with the stripe',
          brake: 'Touchdown',
          parked: 'Parked',
          ground: f.speed > 22 ? (f.touchdownAt !== undefined && (f.power ?? 1) < 0.6 ? 'Landing roll' : 'Takeoff roll') : 'Taxi · runway 14/32',
        }[f.phase] || current;
      telemetry.textContent =
        Math.round(f.altitude * 3.281) +
        ' ft · ' +
        Math.round(f.speed * 2.237) +
        ' mph · ' +
        String(course).padStart(3, '0') +
        '°' + (lever === null ? '' : ' · Power ' + lever + '%') + (f.load > 1.8 && f.phase === 'cruise' ? ` · ${Math.round(f.load)} g` : '');
      gps.textContent = guide.text;
      damage.hidden = !hurt;
      damage.textContent = hurt ?? '';
      land.hidden = (!['cruise', 'parked'].includes(f.phase) && !trip.atRest) || (f.manual && f.phase === 'parked');
      if (on) land.hidden = true;
      land.textContent = trip.atRest ? (trip.r.input?.touch ? 'Runway' : 'To the runway') : f.phase === 'parked' ? 'Again' : 'Land';
      assist.hidden = on || !f.spec || !['cruise', 'final'].includes(f.phase);
      controls.hidden = on || !f.manual || !!trip.r.input?.touch; // on a phone it is in the pause menu's control settings
      controls.textContent = full ? 'Full control' : 'Simple';
      assist.textContent = f.assist ? 'Assist on' : 'Assist off';
      camera.hidden = on || !!trip.r.input?.touch; // on a phone View is beside the pedals
      const touch = !!trip.r.input?.touch; // four buttons in one row there: Assist when coming in to land, Route otherwise
      if (touch && !coming && f.phase !== 'final') assist.hidden = true;
      route.hidden = on || goals.length < 2 || (touch && !assist.hidden);
      if (touch) route.textContent = 'Route';
      // a phone has the stick and the Up / Down pedals, not keys
      let note = touch ? 'Steer with the stick · Up / Down climb' : f.spec ? 'Bank A / D · Climb W / S' : 'Guided circuit · A / D and W / S';
      if (f.phase === 'roll') note = touch ? 'Assisted takeoff · Camera for cockpit' : 'Assisted takeoff · V for cockpit';
      if (f.phase === 'start') note = 'Master on · Clear prop · Starter';
      if (f.phase === 'taxi') note = touch ? 'Assisted taxi · Up faster · Down slower' : 'Assisted taxi · W faster · S slower · V for cockpit';
      if (f.manual && f.phase === 'start') note = touch ? 'Up starts it · Runway goes straight there' : 'W starts it · L straight to the runway';
      if (f.phase === 'ground' && f.apron) // airport-ground-roll.js onApron: W taxis here
        note = touch ? 'Runway goes straight there · Up rolls, the stick steers' : 'L straight to the runway · W taxi · Shift full power · A / D steer';
      else if (f.phase === 'ground')
        note = touch ? (f.speed > 22 ? 'Hold Up to lift off · Down brakes' : 'Hold Up for takeoff · Steer with the stick · Down brakes')
          : Math.abs(f.speed) < 1.2 ? 'Hold W or Shift to take off · A / D steer · E get out'
          : f.speed > 22 ? 'Hold W to lift off · Shift boost · S brakes' : 'Hold W for takeoff · A / D steer · S brakes';
      if (f.phase === 'cruise')
        note = f.returning
          ? 'Turning back toward town'
          : f.stall > 0.3 && f.altitude > 0.3 ? (touch ? 'Stalling · Nose down, Boost' : `Stalling · ${trip.r.comfort?.pitch === 'back' ? 'W' : 'S'} lowers the nose · Shift power`)
          : coming ? coming
          : full
            ? touch ? 'Stick rolls and pulls · Up / Down too · Boost and Slow set the power' : `A / D roll · W / S ${trip.r.comfort?.pitch === 'back' ? 'down / up' : 'up / down'} · Shift / Space power · H simple`
          : touch
            ? 'Steer with the stick · Pedals change altitude'
            : 'Bank A / D · Climb W / S · Shift fast · Space slow · L land · R challenges · H full control';
      if (f.phase === 'final')
        note = f.assist && Math.abs(f.side) >= 1 ? 'Landing assist · ' + Math.round(Math.abs(f.side)) + ' m to the stripe' : f.assist ? 'Landing assist · Centered' :
          Math.abs(f.side) < 1
            ? 'Centered · Hold steady'
            : Math.round(Math.abs(f.side)) + ' m ' + (f.side > 0 ? 'right · Move left' : 'left · Move right');
      if (f.phase === 'ground' && f.hurt?.engine <= 0) note = touch ? 'The engine is dead · Get out' : 'The engine is dead · E get out';
      else if (f.score !== null && f.score !== undefined) note = (f.arrived ? f.arrived + ' · ' : '') + 'Centerline ' + f.score + ' / 100';
      if (on && !(f.stall > 0.3)) note = (coming && !words.top && trip.runs.busy ? coming : words.hint) || '';
      hint.textContent = note;
    },
  };
}

/** Coming in to a strip by hand: which one, how far, and what to correct. Null away from an approach. */
export function approachNote(f, groundAt) {
  const a = f.climb < 2.5 && f.altitude < 220 && approachTo(f, groundAt);
  if (!a || a.to > 2600 || a.to < -a.strip.frame.length * 0.5) return null;
  const at = a.to > 60 ? ` · ${Math.round(a.to / 50) * 50} m` : '';
  const wide = Math.max(4, a.strip.width * 0.3 + Math.max(0, a.to) * 0.012);
  const fix = Math.abs(a.side) > wide ? `${a.side > 0 ? 'left' : 'right'} a little` : a.to > 150 && a.high > 12 + a.to * 0.02 ? 'too high' : a.to > 150 && a.high < -8 - a.to * 0.015 ? 'too low' : a.to > 150 ? 'on the path' : 'let it settle';
  return `${a.strip.grass ? 'Grass strip' : 'Runway'} ${a.strip.id}${at} · ${fix}`;
}

/** The flight strip for a parachute descent (parachute.js): height, sink rate, course and the GPS. */
export function chuteStrip(r, c) {
  const label = h('span', { text: 'Parachute' }),
    banner = h('strong'),
    telemetry = h('div'),
    gps = h('div'),
    hint = h('div', { class: 'air-hint' });
  const goals = gpsDestinations(r.world?.course ?? r.course);
  let goal = gpsFirstGoal(goals, c.x, c.z);
  const route = h('button', { class: 'btn', type: 'button', text: 'Route', onclick: (e) => { goal = (goal + 1) % goals.length; e?.currentTarget?.blur?.(); } });
  route.hidden = goals.length < 2;
  const ui = h('aside', { class: 'air-strip' }, label, banner, telemetry, gps, hint, h('div', { class: 'air-buttons' }, route));
  document.body.append(ui);
  let last = '';
  return {
    remove() { ui.remove(); },
    update(c, height) {
      const course = (Math.round((c.heading * 180) / Math.PI) + 360) % 360;
      const guide = gpsGuidance(c.x, c.z, c.heading, goals[goal]);
      const now = [c.open, c.auto, Math.round(height * 3.281 / 10), Math.round(-c.vy * 2.237), course, guide.text, goal].join();
      if (now === last) return;
      last = now;
      banner.textContent = c.open ? (c.auto ? 'Canopy open · automatic opener' : 'Canopy open') : 'Freefall';
      telemetry.textContent = Math.max(0, Math.round(height * 3.281)) + ' ft · ' + Math.round(-c.vy * 2.237) + ' mph down · ' + String(course).padStart(3, '0') + '°';
      gps.textContent = guide.text;
      route.textContent = 'Route to ' + goals[(goal + 1) % goals.length].name;
      hint.textContent = c.open
        ? (r.input?.touch ? 'Steer with the stick · Up glides faster, down slows you' : 'A / D steer · W glide faster · S slow down')
        : (r.input?.touch ? 'Tap Open canopy · Steer with the stick' : 'Space or E opens the canopy · A / D steer · W track forward');
    },
  };
}

/**
 * Propeller or jet, wind and wheels, through the game's own vehicle mixer (audio.js air), and what the airframe says for
 * itself: the stall horn and the shaking of the tail before the wing lets go.
 */
export function airSound(sound, spec) {
  const mix = sound?.air?.(spec) ?? null;
  if (!mix) return null;
  let horn = 0, shudder = 0, miss = 0;
  return {
    ...mix,
    update(f, dt = 1 / 60) {
      mix.update(f);
      const k = f.phase === 'cruise' && f.altitude > 0.3 ? f.stall ?? 0 : 0;
      const h = f.hurt;
      if (h && h.engine > 0 && h.engine < 0.72 && (miss -= dt) <= 0) { miss = 0.12 + Math.random() * h.engine * 0.7; sound.noise?.(0.09, { type: 'lowpass', freq: 260, q: 1.2, gain: 0.4 }); } // it misses
      horn = k > 0.2 ? horn - dt : 0;
      shudder = k > 0.4 ? shudder - dt : 0;
      if (k > 0.2 && horn <= 0) { horn = spec.prop ? 0.21 : 0.3; sound.tone?.(spec.prop ? 610 + 120 * k : 940, spec.prop ? 0.25 : 0.16, { type: spec.prop ? 'sawtooth' : 'square', gain: 0.03 + 0.03 * k }); }
      if (k > 0.4 && shudder <= 0) { shudder = 0.085 + 0.04 * Math.random(); sound.noise?.(0.13, { type: 'lowpass', freq: 130, q: 1.4, gain: 0.34 * k }); }
    },
  };
}
