// On-screen controls for phones and tablets in free roam: a left virtual stick, context buttons
// on the right (jump, run, interact on foot; gas, brake, handbrake, horn and get out when driving), combat buttons
// (fire, aim, reload, weapon) beside them and a pause button.
// Looking around is a drag on the 3D view (Input.takeDrag). Plain DOM; no game logic.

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
    this.box = el('div', 'tc');
    this.base = el('div', 'tc-stick');
    this.nub = el('div', 'tc-nub');
    this.base.append(this.nub);
    this.buttons = {};
    this.resetButton = {};
    const pad = this.pad = el('div', 'tc-pad');
    this.combat = el('div', 'tc-combat');
    const add = (name, label, hold, parent = pad, toggle = false) => {
      const b = el('button', `tc-btn tc-${name}`, label);
      b.type = 'button';
      b.setAttribute('aria-label', label);
      if (toggle) b.setAttribute('aria-pressed', 'false');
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
        b.classList.remove('on');
        this.held.delete(name);
      };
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
    add('run', 'Run', true);
    add('gas', 'Gas', true);
    add('brake', 'Brake / Reverse', true);
    add('handbrake', 'Handbrake', true);
    add('horn', 'Horn', false, this.box);
    add('camera', 'Camera', false, this.box).setAttribute('aria-label', 'Change driving camera');
    add('fire', 'Punch', true, this.combat);
    add('aim', 'Aim', false, this.combat, true);
    add('reload', 'Reload', false, this.combat);
    add('weapon', 'Weapon', false, this.combat);
    this.buttons.weapon.setAttribute('aria-label', 'Next weapon');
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
    this.setMode('foot', null);
    addEventListener('blur', () => this.release());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.release(); });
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
      let x = (e.clientX - cx) / R;
      let y = this.steerOnly ? 0 : (e.clientY - cy) / R;
      const l = Math.hypot(x, y);
      if (l > 1) { x /= l; y /= l; }
      this.stick = { x, y };
      this.nub.style.transform = `translate(${x * R}px, ${y * R}px)`;
    };
    this.base.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (id != null) return;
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

  set visible(v) { this.box.hidden = !v; }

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
   */
  setMode(mode, prompt, vehicleKind = null) {
    const show = (name, on) => this.showButton(name, on);
    const inVehicle = mode === 'vehicle';
    const heli = vehicleKind === 'heli';
    const steerOnly = inVehicle && !heli;
    const handbrake = steerOnly && vehicleKind !== 'cart';
    if (steerOnly !== this.steerOnly) {
      this.steerOnly = steerOnly;
      this.stick = { x: 0, y: 0 };
      this.nub.style.transform = '';
    }
    this.pad.classList.toggle('tc-road-car', handbrake);
    show('jump', mode === 'foot' || mode === 'interior');
    show('run', mode === 'foot' || mode === 'interior');
    show('gas', inVehicle);
    show('brake', inVehicle);
    show('handbrake', handbrake);
    show('horn', steerOnly);
    show('camera', steerOnly);
    show('interact', !!prompt);
    if (prompt) setLabel(this.buttons.interact, prompt);
    setLabel(this.buttons.gas, heli ? 'Up' : 'Gas');
    setLabel(this.buttons.brake, heli ? 'Down' : 'Brake / Reverse');
    this.base.hidden = mode === 'down' || mode === 'golf';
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
    const out = { stick: { ...this.stick }, held: new Set([...this.held, ...this.clickHeld]), pressed: this.pressed, look: { dx: 0, dy: 0 } };
    this.pressed = new Set();
    this.clickHeld.clear();
    return out;
  }

  /** Let go of everything when play is interrupted. */
  release() {
    this.resetStick();
    for (const reset of Object.values(this.resetButton)) reset();
    this.pressed.clear();
  }
}

let styled = false;
/** Additional touch layouts for driving and combat. */
function injectStyle() {
  if (styled || typeof document === 'undefined') return;
  styled = true;
  const st = document.createElement('style');
  st.textContent = `
.tc-pad.tc-road-car .tc-interact { grid-column: 1; grid-row: 1; font-size: 12px; padding: 0 5px; }
.tc-pad.tc-road-car .tc-handbrake { grid-column: 2; grid-row: 1; align-self: end; height: 48px; border-radius: 24px; font-size: 11px; }
.tc-pad.tc-road-car .tc-gas { grid-column: 1; grid-row: 2; }
.tc-pad.tc-road-car .tc-brake { grid-column: 2; grid-row: 2; }
.tc-horn, .tc-camera { position: absolute; right: calc(178px + var(--safe-r, 0px)); bottom: calc(28px + var(--safe-b, 0px));
  width: 50px; height: 50px; font-size: 12px; }
.tc-camera { bottom: calc(88px + var(--safe-b, 0px)); }
.tc-combat { position: absolute; right: calc(174px + var(--safe-r, 0px)); bottom: calc(24px + var(--safe-b, 0px)); display: grid;
  grid-template-columns: repeat(2, 56px); grid-auto-rows: 56px; gap: 8px; pointer-events: none; }
.tc-combat > * { pointer-events: auto; }
.tc-combat .tc-btn { font-size: 12px; }
.tc-fire { grid-column: span 2; border-radius: 28px; background: rgba(240, 168, 64, .62); color: #120d05; font-size: 14px; }
.tc-aim.on { background: rgba(120, 200, 255, .55); }
.tc-reload, .tc-weapon { font-size: 11px; }
@media (orientation: portrait) {
  .tc-horn { right: calc(18px + var(--safe-r, 0px)); bottom: calc(178px + var(--safe-b, 0px)); }
  .tc-camera { right: calc(78px + var(--safe-r, 0px)); bottom: calc(178px + var(--safe-b, 0px)); }
  .tc-combat { right: calc(18px + var(--safe-r, 0px)); bottom: calc(178px + var(--safe-b, 0px)); }
}
@media (max-height: 460px) and (orientation: landscape) {
  .tc-horn { right: calc(153px + var(--safe-r, 0px)); bottom: calc(16px + var(--safe-b, 0px)); }
  .tc-camera { right: calc(153px + var(--safe-r, 0px)); bottom: calc(76px + var(--safe-b, 0px)); }
}
@media (max-height: 420px) and (orientation: landscape) {
  .tc-combat { right: calc(150px + var(--safe-r, 0px)); bottom: calc(12px + var(--safe-b, 0px)); grid-template-columns: repeat(2, 50px); grid-auto-rows: 50px; }
}`;
  document.head.append(st);
}
