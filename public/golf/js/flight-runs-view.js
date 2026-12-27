// Starting, showing and restarting the things to do in the air (flight-runs.js has the rules). It works from whatever the
// player is in: a hand-flown aircraft (river-air.js), the helicopter, or a parachute. The list opens with R in an
// aircraft and L in the helicopter (X and Back on a pad, the Challenges button on a phone); R starts a run again at any
// moment. While a run is on, a crash costs only the attempt. The next point is marked by one small label on the screen:
// nothing is put into the town.
import * as THREE from 'three';
import { h } from './hud-roam.js';
import { onApproach } from './airshow-pilot.js';
import { fieldLevel } from './municipal-ramp.js';
import { VEHICLES } from './vehicle.js';
import { Bests, beginRun, runsFor, showValue } from './flight-runs.js';
import { lostParts, soundAirframe, stopEngine } from './flight-damage.js';

const FT = 3.281, P = new THREE.Vector3();
const FAR = 500; // farther than this the town there has to load first

export class FlightRuns {
  constructor(r, air) {
    Object.assign(this, { r, air, best: new Bests(), run: null, open: false, pick: 0, hold: 0, loading: false, result: null, crashAt: null, turn: 0, wait: 0, said: null });
    r.on?.('draw-people', () => this.mark()); // once the camera of this frame stands
  }
  /** What the player is flying now: {kind, id, speed, height, span}, or null. After a jump it is still the parachute until they walk away. */
  get craft() {
    const { r, air } = this;
    // boarded on foot, or started from the menu and off the ground (the first challenge makes it an ordinary flight by hand)
    if (air.active) return air.state?.manual || (air.state?.phase === 'cruise' && !air.state.tour) ? (this._plane?.id === air.spec.id ? this._plane : (this._plane = { kind: 'plane', id: air.spec.id, speed: air.spec.speed, height: air.spec.height, span: air.spec.span })) : null;
    if (air.chute.active) return CHUTE;
    const v = r.player.mode === 'vehicle' ? r.myVehicle?.() : null;
    if (v?.kind === 'heli' && !v.wrecked) return HELI;
    return this.landedAt && r.player.mode === 'foot' && Math.hypot(r.player.x - this.landedAt[0], r.player.z - this.landedAt[1]) < 14 ? CHUTE : null;
  }
  get touch() { return !!this.r.input?.touch; }
  /** A run is under way (or just crashed): a crash must not end the flight and the controls may be forced. */
  get busy() { return !!this.run && !this.run.over; }
  /** Nothing moves: the list is open over an aircraft, the place is still loading, or the aircraft has just crashed. */
  get holds() { return this.hold > 0 || this.loading || this.crashAt !== null || (this.open && this.air.active); }
  /** The run asks for full control (loops), whatever the setting says. */
  get full() { return this.busy && !!this.run.full; }

  /** Every frame before the craft moves: the keys, the run itself. Returns the intent the craft should get. */
  step(dt, i) {
    const c = this.craft;
    if (!c) { if (this.run || this.open || this.panel) this.leave(); return i; }
    if (this.open && i.pause) { this.hide(); return { ...i, pause: false }; } // Esc closes the list first
    if (this.r.paused || this.r.hud?.overlayOpen || i.pause) return i;
    if (this.wanted) { if (this.run || this.open) { this.leave(); this.r.hud?.toast?.('Challenges are off while the police are after you'); } return i; }
    const key = c.kind === 'heli' ? i.beams || (this.run && i.reload) : i.reload;
    if (this.open) return this.choose(i, c, key);
    if (key) {
      if (this.run) this.begin(this.run.def.id);
      else this.show();
      i = { ...i, reload: false, beams: c.kind === 'heli' ? false : i.beams };
    } else if (this.run?.over && i.weaponSlot) { // after one: straight on to another
      const next = runsFor(c)[i.weaponSlot - 1];
      if (next) this.begin(next.id);
    }
    if (this.crashAt !== null) {
      this.crashAt += dt;
      if (this.crashAt > 1.1 && (Math.abs(i.forward) > 0.4 || Math.abs(i.strafe) > 0.4 || i.throttle > 0.4 || i.jump)) this.begin(this.run.def.id);
    } else if (this.loading) this.place();
    else if (this.hold > 0) { this.hold -= dt; if (this.run.craft.kind !== 'plane') this.place(); }
    else if (this.busy) this.score(dt);
    else if (this.run && (this.wait -= dt) < 0 && !(c === CHUTE && !this.air.chute.active)) this.run = this.result = null; // seen it
    this.draw(c);
    return i;
  }
  get wanted() { return (this.r.heatState?.level ?? 0) > 0; }

  // ---- the list ----
  show() { this.open = true; this.pick = Math.max(0, runsFor(this.craft).findIndex((d) => d.id === (this.run?.def.id ?? this.lastId))); this.moved = true; this.r.input?.keys?.clear?.(); this.r.touch?.release?.(); this.sheet(); }
  hide() { this.open = false; this.list?.remove(); this.list = null; }
  choose(i, c, key) {
    const all = runsFor(c), cols = 2, x = Math.abs(i.strafe) > 0.5 ? Math.sign(i.strafe) : Math.sign(i.dpadSteer), y = Math.abs(i.forward) > 0.5 ? -Math.sign(i.forward) : i.device === 'pad' ? Math.sign(i.zoom) : 0;
    if (!x && !y) this.moved = false;
    else if (!this.moved) { this.moved = true; this.pick = Math.max(0, Math.min(all.length - 1, this.pick + x + y * cols)); this.sheet(); }
    if (key || i.interact || i.horn) this.hide();
    else if (i.weaponSlot && all[i.weaponSlot - 1]) this.begin(all[i.weaponSlot - 1].id);
    else if (i.jump) this.begin(all[this.pick].id);
    // the helicopter hovers by itself meanwhile
    return { ...i, forward: 0, strafe: 0, dpadSteer: 0, throttle: 0, brake: 0, roll: 0, run: false, jump: false, jumpHeld: false, interact: false, beams: false, horn: false, greet: false, reload: false, weaponSlot: 0, zoom: 0, camera: false };
  }
  sheet() {
    if (!globalThis.document) return;
    this.list?.remove();
    const c = this.craft, all = runsFor(c), row = (d, n) => {
      const best = this.best.get(d.id, c.id);
      return h('button', { class: `btn${n === this.pick ? ' on' : ''}`, type: 'button', onclick: () => this.begin(d.id) },
        h('b', { text: `${this.touch ? '' : `${n + 1}  `}${d.name}` }), h('small', { text: best === null ? d.brief : `Best ${showValue(d, best)}` }));
    };
    const pad = this.r.device === 'pad';
    this.list = h('aside', { class: 'air-choice', 'aria-label': 'Challenges' }, h('strong', { text: 'Challenges' }), h('div', {}, all.map(row)),
      h('p', { class: 'air-hint', text: this.touch ? '' : pad ? 'Stick or D-pad to pick · A starts · X closes' : `1 – ${all.length} starts one · ${c.kind === 'heli' ? 'L' : 'R'} closes` }),
      h('button', { class: 'btn', type: 'button', text: 'Close', onclick: () => this.hide() }));
    document.body.append(this.list);
  }

  // ---- a run ----
  begin(id) {
    const r = this.r;
    let c = this.craft;
    if (!c || this.wanted) return false;
    this.hide();
    if (id === 'drop' && c.kind === 'plane') { this.air.end(); c = CHUTE; }
    const run = beginRun(id, c);
    if (!run) return false;
    Object.assign(this, { run, result: null, crashAt: null, said: null, lastId: id, landedAt: null, fallen: null });
    const at = this.place(), [x, z] = at, token = ++this.turn, near = this.stood && Math.hypot(x - this.stood[0], z - this.stood[1]) < FAR;
    this.stood = at;
    this.hold = 0.35;
    this.loading = false;
    if (!near && r.view?.ready) { // the first time: the town there has to be on the map before the clock starts
      this.loading = true;
      const go = () => { if (token === this.turn) this.loading = false; };
      Promise.race([Promise.resolve(r.view.ready(x, z)), new Promise((ok) => setTimeout(ok, 6000))]).then(go, go);
    }
    this.air.display?.quiet?.(); // nothing left on screen from the run before
    r.input?.keys?.clear?.();
    r.touch?.release?.();
    return true;
  }
  /** Put the craft where the run begins, whole and moving. Returns [x, z]. */
  place() {
    const { r, air, run } = this, a = run.from, c = run.craft;
    if (c.kind === 'plane') {
      const f = air.state;
      if (a.approach) onApproach(f, air.ground, a.approach, a.out);
      else {
        air.wheels = Infinity;
        const y = r.world.terrainHeightAt(a.x, a.z) + a.height;
        Object.assign(f, { phase: 'cruise', x: a.x, z: a.z, y, altitude: a.height, heading: a.heading, bank: 0, pitch: 0.02, climb: 0, speed: a.speed, side: 0, lateral: 0, orbit: 0, orbitHold: 0, returning: false, air: null, score: null });
      }
      Object.assign(f, { manual: true, engine: 1, power: 0.75, lever: 0.75, stall: 0, load: 1, crashed: false, touchdownAt: undefined, arrived: null, tilt: 0 });
      f.hurt = soundAirframe();
      if (run.dead) { stopEngine(f.hurt); f.engine = 0; f.power = f.lever = 0; }
      const rig = air.bird?.rig;
      if (rig) { lostParts(f.hurt, rig.lost); rig.dirty = true; }
      f.assist = false; // these are flown by hand
      air.wheels = fieldLevel(f, air.ground) + f.altitude;
      air.cut = true;
      return [f.x, f.z];
    }
    const y = r.world.heightAt(a.x, a.z) + a.height;
    if (c.kind === 'heli') {
      const v = r.myVehicle(), jump = Math.hypot(v.x - a.x, v.z - a.z) > 5;
      Object.assign(v, { x: a.x, z: a.z, y, heading: a.heading, vx: 0, vy: 0, vz: 0, speed: 0, pitch: 0, roll: 0, yawRate: 0, rotor: 1, landed: a.height === 0, health: VEHICLES.heli.health });
      Object.assign(r.player, { x: v.x, z: v.z });
      Object.assign(r.cam, { yaw: a.heading, fresh: true });
      if (jump) r.net?.vehicleMoved?.();
    } else {
      if (!air.chute.active) air.chute.landed = null;
      air.chute.start(a.x, y, a.z, a.heading, a.speed);
    }
    return [a.x, a.z];
  }
  /** One step of the run with what the craft does now. */
  score(dt) {
    const { r, air, run } = this, c = run.craft, m = M;
    Object.assign(m, { touch: null, under: false, roof: false, q: null });
    if (c.kind === 'plane') {
      const f = air.state;
      Object.assign(m, { x: f.x, z: f.z, height: f.altitude, speed: f.speed, q: f.air?.q ?? null, landed: f.phase === 'ground', touch: this.met ?? null });
      m.under = f.altitude < 12 && r.world.bridgeCeilingAt?.(f.x, f.z, air.wheels + 0.3) != null;
    } else if (c.kind === 'heli') {
      const v = r.myVehicle(), ground = r.world.heightAt(v.x, v.z, v.y + 0.6);
      Object.assign(m, { x: v.x, z: v.z, height: v.y - ground, speed: v.speed, landed: v.landed, roof: v.landed && v.y > ground + 2.5 });
      m.under = r.world.bridgeCeilingAt?.(v.x, v.z, v.y + 0.3) != null;
      if (v.wrecked) return this.finish(null, 'The helicopter is wrecked');
    } else {
      const j = air.chute.c, down = !j && air.chute.landed;
      if (!j && !down) return;
      Object.assign(m, { x: (j ?? down).x, z: (j ?? down).z, height: j ? j.y - r.world.heightAt(j.x, j.z) : 0, speed: 0, landed: !!down });
      if (down) this.landedAt = [down.x, down.z];
    }
    this.met = null;
    const over = run.step(m, dt);
    if (run.said !== this.said && run.said) { this.said = run.said; r.sfx?.('pickup', 0.5); if (c.kind === 'plane') air.tell(run.said); else r.hud?.showNotice?.(run.said, 1.8); }
    if (over) this.finish(run.value, run.note);
  }
  finish(value, note) {
    const { run, r } = this, first = this.best.get(run.def.id, run.craft.id);
    Object.assign(run, { over: true, value, note, aim: null });
    const top = value !== null && this.best.offer(run.def, run.craft.id, value);
    this.result = { title: value === null ? note : showValue(run.def, value), note: value === null ? '' : note, best: top ? (first === null ? 'First one on the board' : `New best · was ${showValue(run.def, first)}`) : first !== null ? `Best ${showValue(run.def, first)}` : '', top };
    this.wait = 14;
    if (value !== null) r.sfx?.('pickup', top ? 0.8 : 0.5);
    this.shown = null;
  }
  /** The wheels met the ground by hand (river-air.js touchdown). */
  touched(sink) { if (this.busy && !this.holds) this.met = { sink }; }
  /** The aircraft crashed: during a run it breaks up where it is and the run can start again. True when it was dealt with here. */
  crashed(hit) {
    if (!this.busy || !this.air.active) return false;
    const { air, r } = this, f = air.state, y = fieldLevel(f, air.ground) + f.altitude;
    f.crashed = true;
    this.crashAt = 0;
    this.finish(null, { bridge: 'Into the bridge', tree: 'Into a tree', building: 'Into a building', tower: 'Into the water tower', midair: 'Hit another aircraft' }[hit.kind] ?? 'Into the ground');
    for (let k = 0; k < 3; k++) air.fx?.burst(f.x, y + 1 + k, f.z, Math.sin(f.heading) * f.speed, -Math.cos(f.heading) * f.speed, 1.4);
    r.game?.sound?.noise?.(0.9, { type: 'lowpass', freq: 240, q: 0.8, gain: 0.9 });
    r.game?.sound?.noise?.(0.4, { type: 'bandpass', freq: 900, q: 0.6, gain: 0.5 });
    return true;
  }
  /** Go on flying without the run, in a whole aircraft clear of everything. */
  flyOn() {
    const c = this.run?.craft, f = this.air.state;
    if (c?.kind === 'plane' && f && (f.crashed || this.run.dead)) {
      const y = Math.max(f.y ?? 0, this.r.world.terrainHeightAt(f.x, f.z) + 160);
      this.run.dead = false;
      this.run.from = { x: f.x, z: f.z, heading: f.heading, height: y - this.r.world.terrainHeightAt(f.x, f.z), speed: this.air.spec.speed };
      this.place();
    }
    this.leave();
  }
  leave() {
    this.hide();
    if (this.air.state && this.run) Object.assign(this.air.state, { crashed: false, assist: this.air.assist });
    Object.assign(this, { run: null, result: null, crashAt: null, loading: false, hold: 0, landedAt: null, met: null, said: null });
    this.turn++;
    this.panel?.remove();
    this.panel = null;
    if (this.label) this.label.hidden = true;
  }

  // ---- on the screen ----
  /** Two lines about the run, for whichever strip shows them: {head, line, hint, top}. */
  words() {
    const { run, result } = this, keys = this.touch ? '' : this.r.device === 'pad' ? 'X again' : 'R again';
    if (!run) return null;
    if (result) return { head: `${run.def.name} · ${result.title}`, line: [result.note, result.best].filter(Boolean).join(' · '), top: result.top,
      hint: this.touch ? '' : this.crashAt !== null ? `${keys}, or just fly` : this.r.device === 'pad' ? keys : `${keys} · 1 – ${runsFor(run.craft).length} another` };
    const best = this.best.get(run.def.id, run.craft.id);
    return { head: run.def.name, line: this.loading ? 'Getting there…' : run.time > 0 ? run.line : 'Ready', hint: run.time < 5 ? run.def.brief : best !== null ? `Best ${showValue(run.def, best)}` : '', top: false };
  }
  /** Changes whenever the flight strip has something new to show. */
  get stamp() { const w = this.words(); return w ? `${w.head}|${w.line}|${w.hint}` : this.wanted; }
  /** The buttons that do something now, for either strip: at most three. */
  buttons() {
    const small = (text, fn) => { const b = h('button', { class: 'btn', type: 'button', text, onclick: (e) => { fn(); e?.currentTarget?.blur?.(); } }); return b; };
    const list = small('Challenges', () => (this.open ? this.hide() : this.show())), again = small('Restart', () => this.run && this.begin(this.run.def.id)), next = small('Next', () => {
      const all = runsFor(this.run?.craft ?? this.craft), at = all.findIndex((d) => d.id === (this.run?.def.id ?? this.lastId));
      this.begin(all[(at + 1) % all.length].id);
    }), stop = small('Fly on', () => this.flyOn());
    return { all: [list, again, next, stop], update: () => {
      const on = !!this.run;
      list.hidden = on || this.wanted;
      if (this.touch && list.textContent !== 'Challenge') list.textContent = 'Challenge';
      again.hidden = !on;
      next.hidden = !this.result;
      stop.hidden = !on || this.run.craft === CHUTE;
    } };
  }
  /** The helicopter's and the jumper's own small strip; an aircraft has its flight strip (flight-instruments.js). */
  draw(c) {
    if (!globalThis.document) return;
    const own = c.kind !== 'plane' && (this.run || (c.kind === 'heli' && this.r.myVehicle()?.landed));
    if (!own) { if (this.panel) { this.panel.remove(); this.panel = null; } return; }
    if (!this.panel) {
      const row = this.buttons(), head = h('strong'), line = h('div'), hint = h('div', { class: 'air-hint' });
      this.panel = h('aside', { class: 'air-strip air-runs' }, head, line, hint, h('div', { class: 'air-buttons' }, row.all));
      Object.assign(this, { row, head, line, hint, shown: null });
      document.body.append(this.panel);
    }
    const w = this.words() ?? { head: 'Helicopter', line: '', hint: this.touch ? '' : this.r.device === 'pad' ? 'Back: challenges' : 'L: challenges' }, now = `${w.head}|${w.line}|${w.hint}|${!!this.result}|${this.wanted}`;
    if (now === this.shown) return;
    this.shown = now;
    this.head.textContent = w.head;
    this.line.textContent = w.line;
    this.hint.textContent = w.hint;
    this.panel.classList.toggle('top', !!w.top);
    this.row.update();
  }
  /** The label on the next point: over it when it is in view, else at the edge it lies behind. */
  mark() {
    if (!globalThis.document) return;
    const away = !!(this.r.paused || this.r.hud?.overlayOpen); // the pause menu has the screen to itself
    for (const box of [this.panel, this.list]) if (box && box.hidden !== away) box.hidden = away;
    const aim = this.busy && !this.open && !away && this.craft ? this.run.aim : null;
    if (!aim || Math.hypot(aim.x - M.x, aim.z - M.z) < 14) { if (this.label && !this.label.hidden) this.label.hidden = true; return; } // right above it the label says nothing more
    this.label ??= document.body.appendChild(h('div', { class: 'air-mark', 'aria-hidden': 'true' }, h('i'), h('span')));
    const { camera, world } = this.r, m = M, wide = innerWidth, tall = innerHeight;
    const ground = aim.ground ??= aim.y === null ? world.roofHeightAt?.(aim.x, aim.z) ?? world.heightAt(aim.x, aim.z) : world.terrainHeightAt(aim.x, aim.z) + aim.y;
    camera.updateMatrixWorld?.();
    P.set(aim.x, ground, aim.z).applyMatrix4(camera.matrixWorldInverse);
    const behind = P.z > -0.1;
    if (behind) P.z = -P.z || -0.1;
    P.applyMatrix4(camera.projectionMatrix);
    let x = P.x, y = P.y;
    if (behind) { const k = Math.max(Math.abs(x), Math.abs(y), 0.01); x /= k; y /= k; if (y > -0.2) y = -0.6; }
    const ex = 1 - 84 / wide, ey = 1 - 120 / tall, off = behind || Math.abs(x) > ex || Math.abs(y) > ey, k = off ? Math.min(ex / Math.max(Math.abs(x), 1e-3), ey / Math.max(Math.abs(y), 1e-3)) : 1;
    x = (x * k * 0.5 + 0.5) * wide;
    y = (0.5 - y * k * 0.5) * tall;
    const el = this.label, d = Math.hypot(aim.x - m.x, aim.z - m.z), text = !aim.name ? '' : `${aim.name} · ${d > 1500 ? `${(d / 1609.344).toFixed(1)} mi` : `${Math.round((d * FT) / 10) * 10} ft`}`;
    if (el.hidden) el.hidden = false;
    el.classList.toggle('off', off);
    el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    if (off) el.firstChild.style.transform = `rotate(${Math.atan2(y - tall / 2, x - wide / 2).toFixed(2)}rad)`;
    else if (el.firstChild.style.transform) el.firstChild.style.transform = '';
    if (el.lastChild.textContent !== text) el.lastChild.textContent = text;
  }
}
const HELI = Object.freeze({ kind: 'heli', id: 'heli', speed: 58, height: 3.2, span: 10 }), CHUTE = Object.freeze({ kind: 'chute', id: 'chute', speed: 50 });
const M = { x: 0, z: 0, height: 0, speed: 0, q: null, under: false, landed: false, touch: null, roof: false };
