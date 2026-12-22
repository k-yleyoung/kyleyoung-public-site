// On-screen controls for phones and tablets in free roam: a left virtual stick, context buttons
// for jumping, running, interacting and driving, with a headlamp switch beside the steering pad, combat buttons
// (fire, aim, reload, weapon) beside them and a pause button.
// Looking around is a drag on the 3D view (Input.takeDrag). Plain DOM; no game logic.

import { TOUCH_STICK, shapeStick } from './control-feel.js';

const PEDALS = ['gas', 'brake', 'handbrake'];

/** Stick value for a thumb offset (px) from the stick centre; steering reads only x. */
export function touchStick(dx, dy, radius, steerOnly) {
  return shapeStick(dx / radius, steerOnly ? 0 : dy / radius, steerOnly ? TOUCH_STICK.steer : TOUCH_STICK.move);
}
const STEER_KEYS = ['ArrowLeft', 'ArrowRight'];

function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
}

function setLabel(button, label) {
  if (button.textContent === label) return;
  button.textContent = label;
  button.setAttribute('aria-label', label);
}

export class TouchControls {
  /** @param {HTMLElement} root container (the free-roam HUD) */
  constructor(root) {
    this.stick = { x: 0, y: 0 };
    this.steerOnly = false;
    this.held = new Set();
    this.pressed = new Set();
    this.clickHeld = new Set(); // A click without a pointer applies a held control for one frame.
    this.pedalPointers = new Map();
    this.steerKeys = new Set();
    this.box = el('div', 'tc');
    this.box.setAttribute('role', 'group');
    this.box.setAttribute('aria-label', 'Free-roam controls');
    this.base = el('div', 'tc-stick');
    this.nub = el('div', 'tc-nub');
    this.steeringMarks = el('div', 'tc-steering-marks');
    this.steeringMarks.setAttribute('aria-hidden', 'true');
    this.steeringMarks.append(el('span', '', '‹'), el('span', '', '›'));
    this.base.append(this.steeringMarks, this.nub);
    this.buttons = {};
    this.resetButton = {};
    const pad = this.pad = el('div', 'tc-pad');
    this.combat = el('div', 'tc-combat');
    const add = (name, label, hold, parent = pad, toggle = false) => {
      const b = el('button', `tc-btn tc-${name}`, label);
      b.type = 'button';
      b.setAttribute('aria-label', label);
      if (toggle) b.setAttribute('aria-pressed', 'false');
      const pedal = PEDALS.includes(name);
      if (pedal) b.dataset.pedal = name;
      let pointer = null;
      let key = null;
      const press = () => {
        if (toggle) {
          // Aim is a toggle on touch: one thumb looks and the other fires.
          const on = !this.held.has(name);
          if (on) this.held.add(name); else this.held.delete(name);
          b.classList.toggle('on', on);
          b.setAttribute('aria-pressed', String(on));
        } else {
          b.classList.add('on');
          if (hold) this.held.add(name);
        }
        this.pressed.add(name);
      };
      const release = () => {
        if (pointer != null || key != null || toggle) return;
        this.held.delete(name);
        // A tap shorter than a frame still counts as held for the next take().
        if (hold && this.pressed.has(name)) this.clickHeld.add(name);
        if (pedal) this.paintPedals();
        else b.classList.remove('on');
      };
      if (!pedal) {
        b.addEventListener('pointerdown', (e) => {
          if (e.button !== 0 || pointer != null) return;
          e.preventDefault();
          pointer = e.pointerId;
          try { b.setPointerCapture?.(pointer); } catch { /* not a live pointer */ }
          if (key == null) press();
        });
        const up = (e) => {
          if (e.pointerId !== pointer) return;
          e.preventDefault();
          pointer = null;
          release();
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
        const releaseKey = () => { key = null; release(); };
        b.addEventListener('keyup', (e) => {
          if (e.key !== key) return;
          e.preventDefault();
          releaseKey();
        });
        b.addEventListener('blur', releaseKey);
      }
      b.addEventListener('click', (e) => {
        // Pointer activation already happened on contact. Keyboard and assistive clicks have no click count.
        if (e.detail !== 0) return;
        if (toggle) press();
        else {
          if (hold) this.clickHeld.add(name);
          this.pressed.add(name);
        }
      });
      this.resetButton[name] = () => {
        const id = pointer;
        pointer = key = null;
        if (id != null && b.hasPointerCapture?.(id)) b.releasePointerCapture(id);
        b.classList.remove('on');
        if (toggle) b.setAttribute('aria-pressed', 'false');
        this.held.delete(name);
        this.pressed.delete(name);
        this.clickHeld.delete(name);
      };
      b.addEventListener('contextmenu', (e) => e.preventDefault());
      this.buttons[name] = b;
      parent.append(b);
      return b;
    };
    add('interact', 'Use', false);
    add('jump', 'Jump', true);
    add('run', 'Walk', true);
    add('gas', 'Gas', true);
    add('brake', 'Brake / Reverse', true);
    add('handbrake', 'Handbrake', true);
    add('horn', 'Horn', false);
    add('emote', 'Emote', false);
    add('camera', 'Camera', false).setAttribute('aria-label', 'Change driving camera');
    add('beams', 'High beams', false, this.box).setAttribute('aria-pressed', 'false');
    add('fire', 'Punch', true, this.combat);
    add('aim', 'Aim', false, this.combat, true);
    add('reload', 'Reload', false, this.combat);
    add('weapon', 'Gear', false, this.combat).setAttribute('aria-label', 'Choose equipment');
    this.pauseBtn = el('button', 'tc-pause', 'II');
    this.pauseBtn.type = 'button';
    this.pauseBtn.setAttribute('aria-label', 'Pause');
    this.pauseBtn.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      this.pressed.add('pause');
    });
    this.pauseBtn.addEventListener('click', (e) => { if (e.detail === 0) this.pressed.add('pause'); });
    this.box.append(this.base, pad, this.combat, this.pauseBtn);
    injectStyle();
    root.append(this.box);
    this.bindStick();
    this.bindPedals();
    this.bindSteeringKeys();
    this.setMode('foot', null);
    addEventListener('blur', () => this.release());
    addEventListener('pagehide', () => this.release());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.release(); });
    globalThis.matchMedia?.('(orientation: landscape)').addEventListener?.('change', () => this.release());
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
      if (name) this.pressed.add(name);
      this.paintPedals();
    };
    this.pad.addEventListener('pointerdown', (e) => {
      const name = nameAt(e.target);
      if (!name || e.button !== 0) return;
      e.preventDefault();
      try { this.pad.setPointerCapture?.(e.pointerId); } catch { /* not a live pointer */ }
      moveTo(e.pointerId, name);
    });
    this.pad.addEventListener('pointermove', (e) => {
      if (!this.pedalPointers.has(e.pointerId)) return;
      moveTo(e.pointerId, nameAt(document.elementFromPoint(e.clientX, e.clientY)));
    });
    const up = (e) => {
      const name = this.pedalPointers.get(e.pointerId);
      if (!this.pedalPointers.delete(e.pointerId)) return;
      if (name && this.pressed.has(name)) this.clickHeld.add(name); // keep sub-frame taps
      this.paintPedals();
    };
    for (const ev of ['pointerup', 'pointercancel']) this.pad.addEventListener(ev, up);
    this.pad.addEventListener('lostpointercapture', (e) => { if (e.target === this.pad) up(e); });
  }

  paintPedals() {
    const active = Array.from(this.pedalPointers.values());
    for (const name of PEDALS) this.buttons[name].classList.toggle('on', this.held.has(name) || active.includes(name));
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
    let cx = 0;
    let cy = 0;
    const R = 46;
    this.resetStick = () => {
      const pointer = id;
      id = null;
      this.stick = { x: 0, y: 0 };
      this.nub.style.transform = '';
      if (pointer != null && this.base.hasPointerCapture?.(pointer)) this.base.releasePointerCapture(pointer);
    };
    const move = (e) => {
      const { x, y } = touchStick(e.clientX - cx, e.clientY - cy, R, this.steerOnly);
      this.stick = { x, y };
      this.nub.style.transform = `translate(${x * R}px, ${y * R}px)`;
    };
    this.base.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || id != null) return;
      e.preventDefault();
      id = e.pointerId;
      try { this.base.setPointerCapture?.(id); } catch { /* not a live pointer */ }
      const b = this.base.getBoundingClientRect();
      cx = b.left + b.width / 2;
      cy = b.top + b.height / 2;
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

  /**
   * Show the buttons that make sense now.
   * @param {string} mode player mode
   * @param {string|null} prompt the interact prompt, or null when there is nothing to use
   * @param {string|null} vehicleKind 'heli' relabels gas / brake as up / down
   * @param {boolean|null} highBeams current switch position, or null if the headlamps are unavailable
   */
  setMode(mode, prompt, vehicleKind = null, highBeams = null) {
    const show = (name, on) => this.showButton(name, on);
    const inVehicle = mode === 'vehicle';
    const heli = vehicleKind === 'heli', plane = vehicleKind === 'plane';
    const steerOnly = inVehicle && !heli;
    if (mode !== this.mode || vehicleKind !== this.vehicleKind) {
      this.release();
      this.mode = mode;
      this.vehicleKind = vehicleKind;
      this.steerOnly = steerOnly;
      this.box.classList.toggle('tc-driving', steerOnly);
      this.steeringMarks.hidden = !steerOnly;
    }
    show('jump', mode === 'foot' || mode === 'interior');
    show('run', mode === 'foot' || mode === 'interior');
    show('gas', inVehicle);
    show('brake', inVehicle);
    show('handbrake', steerOnly);
    show('horn', steerOnly);
    show('emote', mode === 'foot' && this.emotes === true);
    show('camera', steerOnly || mode === 'interior' || mode === 'rider');
    const cameraName = mode==='interior' ? 'Change indoor camera' : plane ? 'Change flight camera' : 'Change driving camera';
    if (this.buttons.camera.getAttribute('aria-label') !== cameraName) this.buttons.camera.setAttribute('aria-label',cameraName);
    setLabel(this.buttons.handbrake, plane ? 'Slow' : 'Handbrake');
    show('beams', steerOnly && highBeams !== null);
    const beamPosition = String(steerOnly && highBeams === true);
    if (this.buttons.beams.getAttribute('aria-pressed') !== beamPosition) this.buttons.beams.setAttribute('aria-pressed', beamPosition);
    show('interact', !!prompt);
    if (prompt) setLabel(this.buttons.interact, prompt);
    setLabel(this.buttons.gas, heli || plane ? 'Up' : 'Gas');
    setLabel(this.buttons.brake, heli || plane ? 'Down' : 'Brake / Reverse');
    this.base.hidden = mode === 'down' || mode === 'golf' || mode === 'rider';
  }

  /**
   * Combat buttons: fire whenever fighting is possible (it punches with fists), aim, reload and
   * weapon only with a gun. `label` is the fire button's text.
   * @param {{show: boolean, guns: boolean, label?: string}} c
   */
  setCombat({ show, guns, label = 'Fire' }) {
    this.showButton('fire', show);
    this.showButton('aim', show && guns);
    this.showButton('reload', show && guns);
    this.showButton('weapon', guns);
    this.combat.hidden = !show && !guns;
    setLabel(this.buttons.fire, label);
  }

  /** This frame's touch state for roam-core intentFrom; clears the presses. */
  take() {
    const stick = { ...this.stick };
    const keySteer = Number(this.steerKeys.has('ArrowRight')) - Number(this.steerKeys.has('ArrowLeft'));
    if (this.steerOnly && keySteer) stick.x = keySteer;
    const held = new Set([...this.held, ...this.clickHeld]);
    for (const name of this.pedalPointers.values()) if (name) held.add(name);
    const out = { stick, held, pressed: this.pressed, look: { dx: 0, dy: 0 } };
    this.pressed = new Set();
    this.clickHeld.clear();
    return out;
  }

  /** Let go of everything when play is interrupted. */
  release() {
    this.resetStick();
    const ids = [...this.pedalPointers.keys()];
    this.pedalPointers.clear();
    for (const id of ids) if (this.pad.hasPointerCapture?.(id)) this.pad.releasePointerCapture(id);
    this.steerKeys.clear();
    for (const reset of Object.values(this.resetButton)) reset();
    this.pressed.clear();
  }
}

let styled = false;
/** Additional touch layouts for combat. */
function injectStyle() {
  if (styled || typeof document === 'undefined') return;
  styled = true;
  const st = document.createElement('style');
  st.textContent = `
.tc-combat { position: absolute; right: calc(174px + var(--safe-r, 0px)); bottom: calc(24px + var(--safe-b, 0px)); display: grid;
  grid-template-columns: repeat(2, 56px); grid-auto-rows: 56px; gap: 8px; pointer-events: none; }
.tc-combat > * { pointer-events: auto; }
.tc-combat .tc-btn { font-size: 12px; }
.tc-fire { grid-column: span 2; border-radius: 28px; background: rgba(240, 168, 64, .62); color: #120d05; font-size: 14px; }
.tc-aim.on { background: rgba(120, 200, 255, .55); }
.tc-reload, .tc-weapon { font-size: 11px; }
@media (orientation: portrait) {
  .tc-combat { right: calc(18px + var(--safe-r, 0px)); bottom: calc(178px + var(--safe-b, 0px)); }
}
@media (max-height: 420px) and (orientation: landscape) {
  .tc-combat { right: calc(150px + var(--safe-r, 0px)); bottom: calc(12px + var(--safe-b, 0px)); grid-template-columns: repeat(2, 50px); grid-auto-rows: 50px; }
}`;
  document.head.append(st);
}
