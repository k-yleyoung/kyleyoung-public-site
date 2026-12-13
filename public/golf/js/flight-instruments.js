import { h } from './hud-roam.js';
import { drawPanel } from './flight-panel.js';
import { lineUp, takeoff } from './airshow-pilot.js';
import { FIELD } from './municipal-ramp.js';

export function instruments(trip, sights) {
  const button = (text, onclick) => h('button', { class: 'btn', type: 'button', text, onclick });
  const banner = h('strong'),
    label = h('span'),
    telemetry = h('div'),
    hint = h('div', { class: 'air-hint' }),
    radio = h('div', { class: 'air-hint air-radio' }); // air traffic radio and short notes (airport-life.js)
  const panel = h('canvas', { class: 'air-instruments', 'aria-hidden': 'true' });
  const camera = button('View', () => {
    trip.state.view = (trip.state.view + 1) % 4;
  });
  const land = button('Land', () => {
    if (trip.state.phase === 'parked') trip.state = takeoff(trip.state.spec);
    else lineUp(trip.state);
  });
  // blur after the click so Space and the flight keys keep going to the plane, not to the focused button
  const assist = button('Assist', (e) => { trip.toggleAssist?.(); e?.currentTarget?.blur?.(); });
  const ui = h(
    'aside',
    { class: 'air-strip' },
    label,
    banner,
    telemetry,
    hint,
    radio,
    h(
      'div',
      { class: 'air-buttons' },
      camera,
      land,
      assist,
      button('End flight', () => trip.end())
    )
  );
  document.body.append(panel, ui);
  let last = '';
  let said = -1e9;
  radio.hidden = true;
  return {
    remove() {
      panel.remove();
      ui.remove();
    },
    /** One radio line (or a short note) under the hint; it clears after a few seconds. */
    radio(text, note = false) {
      radio.textContent = note ? text : `Radio · ${text}`;
      radio.hidden = false;
      said = performance.now();
    },
    update(f, spec, night, still) {
      if (!radio.hidden && performance.now() - said > 6500) radio.hidden = true;
      const cockpit = f.view === 1;
      panel.hidden = !cockpit;
      if (cockpit) drawPanel(panel, f, spec, night, still);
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
      const now = [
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
          ground: f.speed > 22 ? 'Takeoff roll' : 'Taxi · runway 14/32',
        }[f.phase] || current;
      telemetry.textContent =
        Math.round(f.altitude * 3.281) +
        ' ft · ' +
        Math.round(f.speed * 2.237) +
        ' mph · ' +
        String(course).padStart(3, '0') +
        '°';
      land.hidden = !['cruise', 'parked'].includes(f.phase) || (f.manual && f.phase === 'parked');
      land.textContent = f.phase === 'parked' ? 'Again' : 'Land';
      assist.hidden = !f.spec || !['cruise', 'final'].includes(f.phase);
      assist.textContent = f.assist ? 'Assist on' : 'Assist off';
      let note = f.spec ? 'Bank A / D · Climb W / S' : 'Guided circuit · A / D and W / S';
      if (f.phase === 'roll') note = 'Assisted takeoff · V for cockpit';
      if (f.phase === 'start') note = 'Master on · Clear prop · Starter';
      if (f.phase === 'taxi') note = 'Assisted taxi · W faster · S slower · V for cockpit';
      if (f.phase === 'ground')
        note = Math.abs(f.speed) < 1.2 ? 'W taxi · A / D steer · Shift takeoff power · E get out'
          : f.speed > 22 ? 'Hold Shift · W to lift off · S brakes' : 'W taxi · A / D steer · S brakes · Shift takeoff power';
      if (f.phase === 'cruise')
        note = f.returning
          ? 'Turning back toward town'
          : trip.r.input.touch
            ? 'Steer with the stick · Pedals change altitude'
            : 'Shift faster · Space slower · L to land · B landing assist';
      if (f.phase === 'final')
        note = f.assist && Math.abs(f.side) >= 1 ? 'Landing assist · ' + Math.round(Math.abs(f.side)) + ' m to the stripe' : f.assist ? 'Landing assist · Centered' :
          Math.abs(f.side) < 1
            ? 'Centered · Hold steady'
            : Math.round(Math.abs(f.side)) + ' m ' + (f.side > 0 ? 'right · Move left' : 'left · Move right');
      if (f.score !== null && f.score !== undefined) note = 'Centerline score  ' + f.score + ' / 100';
      hint.textContent = note;
    },
  };
}

// A low propeller pulse or turbine chord over filtered wind. Use the existing
// master gain so the game's mute control and the browser's audio policy apply.
export function airSound(sound, spec) {
  const c = sound?.ctx;
  if (!c || !sound.master || !sound.enabled) return null;
  const master = c.createGain(),
    cut = c.createBiquadFilter();
  master.gain.value = 0;
  cut.type = 'lowpass';
  cut.frequency.value = 900;
  cut.Q.value = 0.32;
  cut.connect(master);
  master.connect(sound.master);
  const voices = (spec.prop ? [1, 2.031, 3.97] : [1, 1.41, 5.08]).map((ratio, i) => {
    const o = c.createOscillator(),
      v = c.createGain();
    o.type = i === 0 ? 'triangle' : 'sine';
    v.gain.value = [0.062, 0.031, 0.012][i];
    o.connect(v);
    v.connect(cut);
    o.start();
    return { o, ratio };
  });
  const buff = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
  const samples = buff.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() - 0.5;
  const wind = c.createBufferSource();
  wind.buffer = buff;
  wind.loop = true;
  wind.connect(cut);
  wind.start();
  return {
    update(f) {
      // silent until the engine catches after the starter (municipal-ramp.js engineStart), then it runs up
      const run = f.engine ?? 1;
      const power = (f.power ?? 0.74) * run,
        now = c.currentTime;
      const pitch = spec.prop ? 31 + power * 43 : 56 + power * 80;
      for (const { o, ratio } of voices) o.frequency.setTargetAtTime(ratio * pitch, now, 0.097);
      cut.frequency.setTargetAtTime((f.view === 1 ? 245 : 430) + f.speed * 6, now, 0.12);
      master.gain.setTargetAtTime(document.hidden ? 0 : (f.view === 1 ? 0.26 : 0.43) * (0.19 + power) * run, now, run < 1 ? 0.03 : 0.093);
    },
    stop() {
      const now = c.currentTime;
      master.gain.setTargetAtTime(0, now, 0.035);
      for (const { o } of voices) o.stop(now + 0.19);
      wind.onended = () => master.disconnect();
      wind.stop(now + 0.2);
    },
  };
}
