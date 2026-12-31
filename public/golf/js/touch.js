// On-screen controls for phones and tablets in free roam: a virtual stick under one thumb, the buttons that matter
// now under the other (touch-layout.js says which and where, for every screen and either hand) and a pause button.
// Looking around is a drag on the 3D view (Input.takeDrag) or a thumb sliding on Fire or Aim. Plain DOM; no game logic.

import { TOUCH_STICK, shapeStick } from './control-feel.js';
import { TOUCH_BUTTONS, buttonShown, steersOnly, touchLayout, touchScheme } from './touch-layout.js';

const PEDALS = ['gas', 'brake', 'handbrake'];
const STICK_REACH = 0.36; // of the stick's width: thumb travel for full tilt
const SPRINT_REACH = 1.55; // pushing this far past full tilt sprints
const HOLD_MS = 350; // Sprint: a shorter press stays on, a longer one ends when it is let go
const GUARD_MS = 550; // a button that cannot be taken back (jumping out of an aircraft) is held this long
const AIM_LOOK = 0.55; // finer looking while aiming

/**
 * Stick value for a thumb offset (px) from the stick centre. Steering reads only x, unless up and down mean something
 * too: 'lean' (a rider's weight on a motorcycle, which leaves the steering as it is) or 'fly' (full control of a plane).
 */
export function touchStick(dx, dy, radius, steerOnly, upDown = null) {
  const profile = steerOnly ? TOUCH_STICK.steer : TOUCH_STICK.move;
  if (!steerOnly || upDown === 'fly') return shapeStick(dx / radius, dy / radius, profile);
  return { x: shapeStick(dx / radius, 0, profile).x, y: upDown === 'lean' ? shapeStick(0, dy / radius, profile).y : 0 };
}
const STEER_KEYS = ['ArrowLeft', 'ArrowRight'];

function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
}

function setLabel(button, label, name = label) {
  if (button.textContent !== label) button.textContent = label;
  if (button.getAttribute('aria-label') !== name) button.setAttribute('aria-label', name);
}

// A rejected capture means the contact may already be gone, with no up event to follow.
function capture(element, id) {
  try { element.setPointerCapture?.(id); return true; } catch { return false; }
}

function clearSlide(slide) {
  slide.dx = slide.dy = slide.beforeX = slide.beforeY = 0;
}

function putAt(element, box, height, tall = true) {
  const st = element.style;
  st.left = `${Math.round(box.x)}px`;
  st.width = `${Math.round(box.w)}px`;
  st.bottom = `${Math.round(box.up ?? height - box.y - box.h)}px`;
  if (tall) st.height = `${Math.round(box.h)}px`;
}

export class TouchControls {
  /** @param {HTMLElement} root container (the free-roam HUD) */
  constructor(root) {
    this.stick = { x: 0, y: 0 };
    this.steerOnly = false;
    this.upDown = null; // what up and down on the stick do while it steers (touchStick)
    this.held = new Set();
    this.pressed = new Set();
    this.clickHeld = new Set(); // A click without a pointer applies a held control for one frame.
    this.pedalPointers = new Map();
    this.pendingPedals = new Map(); // presses since take(), keyed by pointer ID or the keyboard's button
    this.steerKeys = new Set();
    this.state = { scheme: 'foot', prompt: null, beams: false, turbo: false, fire: false, guns: false, drawn: false, canReload: false, seatGun: false, aiming: false, emotes: false, block: false };
    this.lefty = false;
    this.guard = false;
    this.reach = 46;
    // Either thumb can lose capture without cancelling the other one's camera movement.
    this.slide = { fire: {}, aim: {} };
    clearSlide(this.slide.fire);
    clearSlide(this.slide.aim);
    this.sum = { dx: 0, dy: 0 };
    this.root = root;
    this.box = el('div', 'tc');
    this.box.setAttribute('role', 'group');
    this.box.setAttribute('aria-label', 'Free-roam controls');
    this.base = el('div', 'tc-stick');
    this.nub = el('div', 'tc-nub');
    this.steeringMarks = el('div', 'tc-steering-marks');
    this.steeringMarks.setAttribute('aria-hidden', 'true');
    this.steeringMarks.append(el('span', '', '‹'), el('span', '', '›'), el('span', 'tc-up', '‹'), el('span', 'tc-down', '›'));
    this.base.append(this.steeringMarks, this.nub);
    this.buttons = {};
    this.resetButton = {};
    const pad = this.pad = el('div', 'tc-pad');
    this.combat = el('div', 'tc-combat');
    const bindButton = (b, name, hold, toggle = false) => {
      b.type = 'button';
      if (toggle) b.setAttribute('aria-pressed', 'false');
      const pedal = PEDALS.includes(name);
      if (pedal) b.dataset.pedal = name;
      let pointer = null;
      let completed = false; // another owner may have finished a tap in this same frame
      let key = null;
      let since = 0;
      let timer = null;
      const slide = this.slide[name];
      const flips = () => toggle && !(name === 'aim' && this.state.block); // a block is up only while the thumb is down
      let sx = 0;
      let sy = 0;
      const disarm = () => {
        if (timer == null) return;
        clearTimeout(timer);
        timer = null;
        b.classList.remove('arming');
      };
      const press = () => {
        if (!this.pressed.has(name)) completed = false;
        if (flips()) {
          // Aim is a toggle on touch: one thumb looks and the other fires.
          const on = !this.held.has(name);
          if (on) this.held.add(name); else this.held.delete(name);
          b.classList.toggle('on', on);
          b.setAttribute('aria-pressed', String(on));
        } else {
          b.classList.add('on');
          if (hold || toggle) this.held.add(name);
        }
        if (pedal) this.pendingPedals.set(b, name);
        this.pressed.add(name);
      };
      const release = (cancelled = false) => {
        const pending = pedal ? this.pendingPedals.delete(b) : this.pressed.has(name);
        if (!cancelled) {
          completed = true;
          // A tap shorter than a frame still counts, even if a second owner cancels.
          if ((hold || toggle) && !flips() && pending) this.clickHeld.add(name);
        }
        if (pointer != null || key != null) return;
        if (cancelled && !completed && !pedal) this.pressed.delete(name);
        if (flips() && !cancelled) return;
        this.held.delete(name);
        if (toggle) b.setAttribute('aria-pressed', 'false');
        disarm();
        if (pedal) this.paintPedals();
        else b.classList.remove('on');
      };
      if (!pedal) {
        b.addEventListener('pointerdown', (e) => {
          if (e.button !== 0 || pointer != null) return;
          e.preventDefault();
          if (!capture(b, e.pointerId)) return;
          pointer = e.pointerId;
          // Opening the menu on contact would consume Pause before cancellation can arrive.
          if (name === 'pause') return;
          since = e.timeStamp;
          if (name === 'run') this.runHeld = true;
          sx = e.clientX;
          sy = e.clientY;
          if (slide) {
            // Another contact on this button may already have finished since look().
            slide.beforeX = slide.dx;
            slide.beforeY = slide.dy;
          }
          if (name === 'interact' && this.guard) {
            b.classList.add('arming');
            timer = setTimeout(() => { disarm(); if (pointer != null && this.guard) press(); }, GUARD_MS);
          } else if (key == null) press();
        });
        if (slide) {
          b.addEventListener('pointermove', (e) => {
            if (e.pointerId !== pointer) return;
            slide.dx += e.clientX - sx;
            slide.dy += e.clientY - sy;
            sx = e.clientX;
            sy = e.clientY;
          });
        }
        const up = (e) => {
          if (e.pointerId !== pointer) return;
          const cancelled = e.type !== 'pointerup';
          if (!cancelled) e.preventDefault();
          pointer = null;
          if (name === 'pause' && !cancelled) this.pressed.add(name);
          if (cancelled && slide) {
            slide.dx = slide.beforeX;
            slide.dy = slide.beforeY;
          }
          if (name === 'run') {
            this.runHeld = false;
            if (!cancelled && (this.mode === 'vehicle' || e.timeStamp - since > HOLD_MS)) {
              if (this.held.has('run') && this.pressed.has('run')) this.clickHeld.add('run'); // keep sub-frame taps
              this.stopSprint();
            }
          }
          release(cancelled);
        };
        for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(ev, up);
      }
      if (hold) {
        b.addEventListener('keydown', (e) => {
          if (e.key !== ' ' && e.key !== 'Enter') return;
          e.preventDefault();
          if (e.repeat || key != null) return;
          key = e.key;
          if (pointer == null) press();
        });
        b.addEventListener('keyup', (e) => {
          if (e.key !== key) return;
          e.preventDefault();
          key = null;
          release();
        });
        b.addEventListener('blur', () => {
          if (key == null) return;
          key = null;
          release(true);
        });
      }
      b.addEventListener('click', (e) => {
        // Pointer activation is handled above. Keyboard and assistive clicks have no click count.
        if (e.detail !== 0) return;
        if (flips()) press();
        else {
          if (hold || toggle) this.clickHeld.add(name);
          this.pressed.add(name);
        }
        completed = true;
      });
      this.resetButton[name] = () => {
        const id = pointer;
        pointer = key = null;
        if (slide) clearSlide(slide);
        if (name === 'run') this.runHeld = false;
        disarm();
        if (id != null && b.hasPointerCapture?.(id)) b.releasePointerCapture(id);
        b.classList.remove('on');
        if (toggle) b.setAttribute('aria-pressed', 'false');
        this.held.delete(name);
        this.pressed.delete(name);
        this.clickHeld.delete(name);
      };
      b.addEventListener('contextmenu', (e) => e.preventDefault());
    };
    const add = (name, label, hold, parent = pad, toggle = false) => {
      const b = el('button', `tc-btn tc-${name}`, label);
      b.setAttribute('aria-label', label);
      bindButton(b, name, hold, toggle);
      this.buttons[name] = b;
      parent.append(b);
      return b;
    };
    add('interact', 'Use', false);
    add('jump', 'Jump', true);
    add('run', 'Sprint', false, pad, true);
    add('crouch', 'Crouch', false);
    add('gas', 'Gas', true);
    add('brake', 'Brake / Reverse', true);
    add('handbrake', 'Handbrake', true);
    add('horn', 'Horn', false);
    add('emote', 'Emote', false);
    add('camera', 'View', false).setAttribute('aria-label', 'Change driving camera');
    const beams = add('beams', 'Beams', false);
    beams.setAttribute('aria-label', 'High beams');
    beams.setAttribute('aria-pressed', 'false');
    add('fire', 'Punch', true, this.combat);
    add('aim', 'Aim', false, this.combat, true);
    add('reload', 'Reload', false, this.combat);
    add('weapon', 'Gear', false, this.combat).setAttribute('aria-label', 'Choose equipment');
    this.pauseBtn = el('button', 'tc-pause', 'II');
    this.pauseBtn.setAttribute('aria-label', 'Pause');
    bindButton(this.pauseBtn, 'pause', false);
    this.box.append(this.base, pad, this.combat, this.pauseBtn);
    // A press can open a menu before the finger lifts. The browser would then click whatever the menu put
    // under the finger, so a touch that began on a control never becomes a click.
    this.box.addEventListener('touchend', (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });
    root.append(this.box);
    this.bindStick();
    this.bindPedals();
    this.bindSteeringKeys();
    this.setMode('foot', null);
    addEventListener('blur', () => this.release());
    addEventListener('pagehide', () => this.release());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.release(); });
    globalThis.matchMedia?.('(orientation: landscape)').addEventListener?.('change', () => this.release());
    // Turning the phone: some browsers report the new size, or its notch, a moment after the event.
    const refit = () => {
      this.place();
      clearTimeout(this.refitTimer);
      this.refitTimer = setTimeout(() => this.place(), 350);
    };
    addEventListener('resize', refit);
    addEventListener('orientationchange', () => { this.release(); refit(); });
    this.unplaced = true;
  }

  /** player-comfort.js: which hand has the stick, and whether full tilt already sprints. */
  setComfort({ hand, run }) {
    this.fullStride = run === 'auto';
    if (this.lefty === (hand === 'left')) return;
    this.release();
    this.lefty = hand === 'left';
    this.place();
  }

  /** Put everything where touch-layout.js wants it for this screen, this hand and what the player is doing. */
  place() {
    this.unplaced = false;
    const width = this.root.clientWidth || innerWidth, height = this.root.clientHeight || innerHeight;
    const pad = getComputedStyle(this.box); // .tc is padded by the notch and home bar
    const inset = (side) => parseFloat(pad[`padding${side}`]) || 0;
    const plan = this.plan = touchLayout({ width, height, scheme: this.state.scheme, round: this.upDown === 'fly', lefty: this.lefty,
      safe: { t: inset('Top'), r: inset('Right'), b: inset('Bottom'), l: inset('Left') } });
    this.box.classList.toggle('tc-lefty', this.lefty);
    if (plan.stick) {
      putAt(this.base, plan.stick, height);
      // A resize can move the stick under a held thumb. Measure again on its next move.
      this.stickRect = null;
      this.reach = plan.stick.w * STICK_REACH;
    }
    for (const name of TOUCH_BUTTONS) if (plan.buttons[name]) putAt(this.buttons[name], plan.buttons[name], height);
    // The parts of the HUD that share the thumbs' space.
    for (const [cls, box] of [['.rh-dash', plan.dash], ['.rh-greet', plan.greet], ['.rh-reply', plan.reply]]) {
      const part = this.root.querySelector?.(cls);
      if (part) putAt(part, box, height, false);
    }
  }

  stopSprint() {
    if (!this.held.delete('run')) return;
    this.buttons.run.classList.remove('on');
    this.buttons.run.setAttribute('aria-pressed', 'false');
  }

  // Capture on the group so one thumb can move between the pedals without lifting.
  bindPedals() {
    const nameAt = (element) => {
      const button = element?.closest?.('button[data-pedal]');
      return button && !button.hidden && this.pad.contains(button) ? button.dataset.pedal : null;
    };
    const moveTo = (id, name) => {
      if (this.pedalPointers.get(id) === name) return;
      this.pedalPointers.set(id, name);
      this.pendingPedals.set(id, name);
      this.paintPedals();
    };
    this.pad.addEventListener('pointerdown', (e) => {
      const name = nameAt(e.target);
      if (!name || e.button !== 0) return;
      e.preventDefault();
      if (!capture(this.pad, e.pointerId)) return;
      moveTo(e.pointerId, name);
    });
    this.pad.addEventListener('pointermove', (e) => {
      if (!this.pedalPointers.has(e.pointerId)) return;
      moveTo(e.pointerId, nameAt(document.elementFromPoint(e.clientX, e.clientY)));
    });
    const up = (e) => {
      const name = this.pedalPointers.get(e.pointerId);
      if (!this.pedalPointers.delete(e.pointerId)) return;
      // A held thumb lifting must never complete another thumb's unsampled tap.
      const pending = this.pendingPedals.delete(e.pointerId);
      if (e.type === 'pointerup' && name && pending) this.clickHeld.add(name);
      this.paintPedals();
    };
    for (const ev of ['pointerup', 'pointercancel']) this.pad.addEventListener(ev, up);
    this.pad.addEventListener('lostpointercapture', (e) => { if (e.target === this.pad) up(e); });
  }

  paintPedals() {
    const active = Array.from(this.pedalPointers.values());
    const pending = Array.from(this.pendingPedals.values());
    for (const name of PEDALS) {
      const on = this.held.has(name) || active.includes(name);
      this.buttons[name].classList.toggle('on', on);
      if (pending.includes(name) || this.clickHeld.has(name)) this.pressed.add(name);
      else this.pressed.delete(name);
    }
  }

  // Let a keyboard user steer while keeping focus and Space/Enter on a pedal.
  bindSteeringKeys() {
    this.box.addEventListener('keydown', (e) => {
      if (!this.steerOnly || !STEER_KEYS.includes(e.key) || e.altKey || e.metaKey || e.ctrlKey) return;
      e.preventDefault();
      this.steerKeys.add(e.key);
    });
    this.box.addEventListener('keyup', (e) => this.steerKeys.delete(e.key));
    this.box.addEventListener('focusout', (e) => {
      if (!this.box.contains(e.relatedTarget)) this.steerKeys.clear();
    });
  }

  bindStick() {
    let id = null;
    this.resetStick = () => {
      const pointer = id;
      id = null;
      this.stickRect = null;
      this.stick = { x: 0, y: 0 };
      this.pushed = false;
      this.base.classList.remove('sprint');
      if (!this.runHeld) this.stopSprint(); // a new walk starts at the normal pace
      this.nub.style.transform = '';
      if (pointer != null && this.base.hasPointerCapture?.(pointer)) this.base.releasePointerCapture(pointer);
    };
    const move = (e) => {
      const R = this.reach;
      const b = this.stickRect ??= this.base.getBoundingClientRect();
      const dx = e.clientX - (b.left + b.width / 2), dy = e.clientY - (b.top + b.height / 2);
      const { x, y } = touchStick(dx, dy, R, this.steerOnly, this.upDown);
      this.stick = { x, y };
      this.nub.style.transform = `translate(${x * R}px, ${y * R}px)`;
      const pushed = !this.steerOnly && !this.fullStride && Math.hypot(dx, dy) > R * (this.pushed ? SPRINT_REACH - 0.2 : SPRINT_REACH);
      if (pushed !== this.pushed) this.base.classList.toggle('sprint', this.pushed = pushed);
    };
    this.base.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || id != null) return;
      e.preventDefault();
      if (!capture(this.base, e.pointerId)) return;
      id = e.pointerId;
      move(e);
    });
    this.base.addEventListener('pointermove', (e) => { if (e.pointerId === id) move(e); });
    const up = (e) => {
      if (e.pointerId !== id) return;
      this.resetStick();
    };
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) this.base.addEventListener(ev, up);
  }

  set visible(v) {
    if (!v && !this.box.hidden) this.release();
    this.box.hidden = !v;
  }

  showButton(name, show) {
    const button = this.buttons[name];
    if (button.hidden === !show) return;
    button.hidden = !show;
    if (!show) this.resetButton[name]();
  }

  /** Show the buttons that are useful now, and move them if the player is doing something else. */
  arrange() {
    const s = this.state;
    s.aiming = this.held.has('aim');
    s.emotes = this.emotes === true; // together.js: somebody is near enough to see one
    for (const name of TOUCH_BUTTONS) this.showButton(name, buttonShown(name, s));
    if (this.unplaced) this.place();
  }

  /**
   * What the player is doing now.
   * @param {string} mode player mode, 'chute' under a parachute, or 'rider' in a car somebody else drives
   * @param {string|null} prompt the interact prompt, or null when there is nothing to use
   * @param {string|null} vehicleKind 'heli' and 'plane' relabel gas / brake as up / down
   * @param {boolean|null} highBeams current switch position, or null if the headlamps are unavailable
   * @param {{turbo?: boolean, test?: boolean, guard?: boolean, fullFlight?: boolean, leans?: boolean}} [more] turbo: the car has it; test: a test car, whose
   *   spare button is the handbrake; guard: the interact button cannot be taken back, so it has to be held;
   *   fullFlight: the stick flies the nose as well; leans: up and down shift the rider's weight on a motorcycle
   */
  setMode(mode, prompt, vehicleKind = null, highBeams = null, { turbo = false, test = false, guard = false, fullFlight = false, leans = false } = {}) {
    const s = this.state, upDown = fullFlight ? 'fly' : leans ? 'lean' : null;
    const heli = vehicleKind === 'heli', plane = vehicleKind === 'plane', boat = vehicleKind === 'boat';
    if (mode !== this.mode || vehicleKind !== this.vehicleKind || upDown !== this.upDown) {
      this.release();
      this.upDown = upDown;
      this.mode = mode;
      this.vehicleKind = vehicleKind;
      s.scheme = touchScheme(mode, vehicleKind);
      this.steerOnly = steersOnly(s.scheme);
      this.box.classList.toggle('tc-driving', this.steerOnly);
      this.box.classList.toggle('tc-updown', !!upDown);
      this.box.classList.toggle('tc-round', upDown === 'fly');
      this.steeringMarks.hidden = !this.steerOnly;
      this.base.hidden = s.scheme === 'none' || s.scheme === 'rider';
      if (s.scheme !== 'foot' && s.scheme !== 'interior') s.fire = s.guns = false; // until setCombat says otherwise
      this.unplaced = true;
    }
    s.prompt = prompt;
    s.beams = highBeams !== null;
    s.turbo = turbo || test;
    this.guard = guard;
    const b = this.buttons;
    const cameraName = mode === 'interior' ? 'Change indoor camera' : plane ? 'Change flight camera' : boat ? 'Change boat camera' : 'Change driving camera';
    if (b.camera.getAttribute('aria-label') !== cameraName) b.camera.setAttribute('aria-label', cameraName);
    // A test car's Space is a brake and its Shift the handbrake (roam.js stepVehicle).
    setLabel(b.handbrake, plane ? 'Slow' : test ? 'Full brake' : 'Hand\u00adbrake', plane ? 'Slow' : test ? 'Full brake' : 'Handbrake');
    setLabel(b.run, plane ? 'Boost' : test ? 'Hand\u00adbrake' : mode === 'vehicle' ? 'Turbo' : 'Sprint', test ? 'Handbrake' : plane ? 'Boost' : mode === 'vehicle' ? 'Turbo' : 'Sprint');
    const beamPosition = String(highBeams === true);
    if (b.beams.getAttribute('aria-pressed') !== beamPosition) b.beams.setAttribute('aria-pressed', beamPosition);
    if (prompt) setLabel(b.interact, prompt, guard ? `${prompt} (hold)` : prompt);
    b.interact.classList.toggle('hold', guard);
    setLabel(b.gas, heli || plane ? 'Up' : 'Gas');
    setLabel(b.brake, heli || plane ? 'Down' : boat ? 'Reverse' : 'Brake / Reverse');
    this.arrange();
  }

  /**
   * Combat buttons: fire whenever fighting is possible (it punches with fists); aim and reload only with a weapon
   * out that can use them; gear when there is something to choose. `label` is the fire button's text.
   * @param {{show: boolean, guns?: boolean, label?: string, drawn?: boolean, canReload?: boolean, seatGun?: boolean, block?: boolean}} c
   *   seatGun: a handgun can be used from the driver's window; block: the aim button blocks blows
   */
  setCombat({ show, guns = false, label = 'Fire', drawn = guns, canReload = drawn, seatGun = false, block = false }) {
    const s = this.state;
    s.fire = show;
    s.guns = guns;
    s.drawn = drawn;
    s.canReload = canReload;
    s.seatGun = seatGun;
    if (s.block !== block) this.resetButton.aim(); // a held block lets go when the button turns back into Aim, and the other way round
    s.block = block;
    setLabel(this.buttons.fire, label);
    setLabel(this.buttons.aim, block ? 'Block' : 'Aim');
    this.buttons.fire.classList.toggle('armed', drawn || seatGun);
    this.arrange();
  }

  /** What the two buttons do now: Crouch, Stand, Slide, Cover or Leave; Jump, Vault or Climb (foot-moves.js moveLabels). */
  setMoves({ crouch, jump }) {
    setLabel(this.buttons.crouch, crouch, crouch === 'Cover' ? 'Take cover' : crouch === 'Leave' ? 'Leave cover' : crouch);
    setLabel(this.buttons.jump, jump, jump);
  }

  /** This frame's view drag: the 3D view plus a thumb sliding on Fire or Aim, and finer while aiming. */
  look(drag) {
    const k = this.held.has('aim') ? AIM_LOOK : 1;
    const { fire, aim } = this.slide;
    this.sum.dx = (drag.dx + fire.dx + aim.dx) * k;
    this.sum.dy = (drag.dy + fire.dy + aim.dy) * k;
    clearSlide(fire);
    clearSlide(aim);
    return this.sum;
  }

  /** This frame's touch state for roam-core intentFrom; clears the presses. */
  take() {
    const stick = { ...this.stick };
    const keySteer = Number(this.steerKeys.has('ArrowRight')) - Number(this.steerKeys.has('ArrowLeft'));
    if (this.steerOnly && keySteer) stick.x = keySteer;
    const held = new Set([...this.held, ...this.clickHeld]);
    for (const name of this.pedalPointers.values()) if (name) held.add(name);
    if (this.pushed) held.add('run');
    const out = { stick, held, pressed: this.pressed, look: { dx: 0, dy: 0 } };
    this.pressed = new Set();
    this.clickHeld.clear();
    this.pendingPedals?.clear();
    return out;
  }

  /** Let go of everything when play is interrupted. */
  release() {
    this.resetStick();
    const ids = [...this.pedalPointers.keys()];
    this.pedalPointers.clear();
    this.pendingPedals.clear();
    for (const id of ids) if (this.pad.hasPointerCapture?.(id)) this.pad.releasePointerCapture(id);
    this.steerKeys.clear();
    for (const reset of Object.values(this.resetButton)) reset();
    this.pressed.clear();
  }
}
