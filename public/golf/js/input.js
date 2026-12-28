// Keyboard, mouse and touch, reduced to what the game cares about.
import { isModifier } from './control-feel.js';

const KEY_ACTIONS = {
  Space: 'action', Enter: 'action', KeyE: 'enter', KeyG: 'auto', KeyV: 'view', KeyC: 'cancel', Escape: 'menu',
  Tab: 'card', KeyM: 'map', KeyR: 'reset', BracketLeft: 'clubPrev', BracketRight: 'clubNext',
};

/** Move between the current sheet's buttons with the D-pad, then activate with A. */
export function padMenuButtons(sheet, pressed) {
  const dir = Number(pressed.has('right') || pressed.has('down')) - Number(pressed.has('left') || pressed.has('up'));
  if (!dir && !pressed.has('a')) return;
  const active = document.activeElement;
  if (active instanceof HTMLSelectElement && sheet.contains(active) && (pressed.has('left') || pressed.has('right') || pressed.has('a'))) {
    const step = pressed.has('left') ? -1 : 1;
    active.selectedIndex = (active.selectedIndex + step + active.length) % active.length;
    active.dispatchEvent(new Event('change', { bubbles: true }));
    return;
  }
  const buttons = [...sheet.querySelectorAll('button:not(:disabled), summary, select:not(:disabled), input:not(:disabled)')].filter(b => b.getClientRects().length);
  if (!buttons.length) return;
  const current = buttons.indexOf(document.activeElement);
  const initial = Math.max(0, buttons.findIndex(b => b.classList.contains('primary')));
  const index = ((current < 0 ? initial : current) + dir + buttons.length) % buttons.length;
  buttons[index].focus();
  if (pressed.has('a')) buttons[index].click();
}

/** Drop non-modifier keys and mouse buttons from `keys` when Command is released (see keyup). */
export function releaseAfterMeta(keys) {
  for (const k of [...keys]) if (!isModifier(k) && !k.startsWith('Mouse')) keys.delete(k);
  return keys;
}

export class Input {
  /** @param {HTMLElement} surface element that receives drags (the canvas) */
  constructor(surface) {
    this.keys = new Set();
    this.handlers = new Map();
    this.drag = { dx: 0, dy: 0 };
    this.pinch = 0;
    this.stick = { x: 0, y: 0, active: false };
    this.pedal = { go: false, back: false, brake: false };
    this.touch = matchMedia('(pointer: coarse)').matches;
    /** Key codes pressed since the last takePressed() (free roam reads edges from these). */
    this.pressed = new Set();
    /** Wheel since the last takeWheel(): pixels and whole notches (free-roam weapon switching). */
    this.wheel = { pixels: 0, notches: 0, acc: 0 };
    /** Mouse movement while the pointer is locked to the surface (free-roam mouse look). */
    this.look = { dx: 0, dy: 0 };
    this.surface = surface;
    this.golfPad = null;
    if (!surface.hasAttribute('tabindex')) surface.tabIndex = 0;
    const pointers = new Map();
    // Keep unpolled motion with its owners until a normal up. Completed drags and
    // wheel zoom must survive cancellation of another contact in the same frame.
    const gesture = this.gesture = { multi: false, dx: 0, dy: 0, pinch: 0 };
    let dragOwner = null;
    let pinchA = null, pinchB = null;
    let pinchDist = 0;
    const pair = () => {
      [pinchA, pinchB] = pointers.values();
      pinchDist = Math.hypot(pinchA.x - pinchB.x, pinchA.y - pinchB.y);
    };
    this.release = () => {
      gesture.multi = false;
      gesture.dx = gesture.dy = gesture.pinch = 0;
      dragOwner = pinchA = pinchB = null;
      this.keys.clear();
      this.pressed.clear();
      this.drag = { dx: 0, dy: 0 };
      this.look = { dx: 0, dy: 0 };
      this.pinch = 0;
      this.wheel = { pixels: 0, notches: 0, acc: 0 };
      this.stick = { x: 0, y: 0, active: false };
      this.pedal = { go: false, back: false, brake: false };
      this.golfPad = null;
      for (const id of pointers.keys()) {
        if (surface.hasPointerCapture?.(id)) surface.releasePointerCapture(id);
      }
      pointers.clear();
      pinchDist = 0;
    };

    // The social panel stops polling input while open. Don't queue the next frame behind it.
    const blocked = () => this.enabled === false || document.hidden || this.controlsBlocked?.();
    addEventListener('keydown', (e) => {
      if (blocked() || e.defaultPrevented) return;
      const control = e.target instanceof Element && e.target.closest('button, input, select, textarea, summary, a[href], [contenteditable="true"]');
      if (control && e.code !== 'Escape') return;
      if (e.code === 'Tab' && (!this.scorecardAvailable?.() || e.shiftKey || (e.target !== surface && e.target !== document.body && !this.locked))) return;
      if (e.code === 'Tab' || e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
      // A repeat still restores a key that was held down while focus was elsewhere, without a new press.
      if (e.repeat) { if (e.code !== 'Tab') this.keys.add(e.code); return; }
      this.keys.add(e.code);
      this.pressed.add(e.code);
      const action = KEY_ACTIONS[e.code];
      if (action) this.emit(action, e.timeStamp);
      if (e.code === 'ArrowUp' || e.code === 'KeyW') this.emit('up');
      if (e.code === 'ArrowDown' || e.code === 'KeyS') this.emit('down');
    });
    addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
      // macOS drops keyups for keys released while Command is held, which would leave them stuck.
      if (e.code === 'MetaLeft' || e.code === 'MetaRight') releaseAfterMeta(this.keys);
    });
    addEventListener('blur', this.release);
    addEventListener('pagehide', this.release);
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.release(); });
    const rotated = () => { if (this.touch) this.release(); };
    addEventListener('orientationchange', rotated);
    matchMedia('(orientation: landscape)').addEventListener?.('change', rotated);

    const releaseMouse = () => {
      // Mouseup may already have cleared the button, leaving its shot queued until the next frame.
      for (const k of this.keys) if (k.startsWith('Mouse')) this.keys.delete(k);
      for (const k of this.pressed) if (k.startsWith('Mouse')) this.pressed.delete(k);
      this.look.dx = this.look.dy = 0;
    };

    surface.addEventListener('pointerdown', (e) => {
      if (blocked()) return;
      // Chrome rejects explicit pointer capture while a mouse is already pointer-locked.
      if (!this.locked) {
        try { surface.setPointerCapture?.(e.pointerId); } catch { return; }
      }
      const p = { x: e.clientX, y: e.clientY };
      if (!pointers.size) dragOwner = p;
      pointers.set(e.pointerId, p);
      if (pointers.size === 2) {
        gesture.multi = true;
        pair();
      }
    });
    surface.addEventListener('pointermove', (e) => {
      const p = pointers.get(e.pointerId);
      if (!p || blocked()) return;
      // After a pinch, the finger left behind would swing the camera; wait until all lift.
      if (pointers.size === 1 && !gesture.multi) {
        gesture.dx += e.clientX - p.x;
        gesture.dy += e.clientY - p.y;
      }
      p.x = e.clientX;
      p.y = e.clientY;
      if (pointers.size === 2) {
        const d = Math.hypot(pinchA.x - pinchB.x, pinchA.y - pinchB.y);
        gesture.pinch += d - pinchDist;
        pinchDist = d;
      }
    });
    const end = (e) => {
      if (e.type === 'pointercancel' && e.pointerType === 'mouse') releaseMouse();
      const p = pointers.get(e.pointerId);
      if (!p) return; // includes lost capture after a successful up
      pointers.delete(e.pointerId);
      if (p === dragOwner) {
        if (e.type === 'pointerup') {
          this.drag.dx += gesture.dx;
          this.drag.dy += gesture.dy;
        }
        gesture.dx = gesture.dy = 0;
        dragOwner = null;
      }
      if (p === pinchA || p === pinchB) {
        if (e.type === 'pointerup') this.pinch += gesture.pinch;
        gesture.pinch = 0;
        pinchA = pinchB = null;
      }
      if (pointers.size === 2) pair(); // rebase after a third finger without a zoom jump
      if (!pointers.size) gesture.multi = false;
    };
    surface.addEventListener('pointerup', end);
    surface.addEventListener('pointercancel', end);
    surface.addEventListener('lostpointercapture', end);
    surface.addEventListener('wheel', (e) => {
      if (blocked()) return;
      this.pinch -= e.deltaY * 0.4;
      // Also counted as notches for weapon switching (free roam decides which use applies).
      this.wheel.pixels += e.deltaY;
      this.wheel.acc += e.deltaY;
      while (Math.abs(this.wheel.acc) >= 50) { const s = Math.sign(this.wheel.acc); this.wheel.notches += s; this.wheel.acc -= 50 * s; }
      e.preventDefault();
    }, { passive: false });
    // Mouse buttons count as keys 'Mouse0' (left) and 'Mouse2' (right), only while the pointer is captured.
    surface.addEventListener('mousedown', (e) => {
      if (document.pointerLockElement !== surface || blocked()) return;
      this.keys.add(`Mouse${e.button}`);
      this.pressed.add(`Mouse${e.button}`);
    });
    addEventListener('mouseup', (e) => this.keys.delete(`Mouse${e.button}`));
    document.addEventListener('pointerlockchange', () => {
      if (!this.locked) releaseMouse();
    });
    surface.addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('mousemove', (e) => {
      if (document.pointerLockElement !== surface || blocked()) return;
      this.look.dx += e.movementX || 0;
      this.look.dy += e.movementY || 0;
    });
  }

  /** Key codes newly pressed since the last call. */
  takePressed() {
    const p = this.pressed;
    this.pressed = new Set();
    return p;
  }

  /** Pointer-locked mouse movement since the last call, in pixels. */
  takeLook() {
    const l = this.look;
    this.look = { dx: 0, dy: 0 };
    return l;
  }

  get locked() { return document.pointerLockElement === this.surface; }

  lock() {
    if (this.touch || this.locked) return;
    try { const r = this.surface.requestPointerLock?.(); r?.catch?.(() => {}); } catch { /* not allowed here */ }
  }

  unlock() {
    if (this.locked) document.exitPointerLock?.();
  }

  on(name, fn) {
    if (!this.handlers.has(name)) this.handlers.set(name, new Set());
    this.handlers.get(name).add(fn);
    return () => this.handlers.get(name).delete(fn);
  }

  emit(name, value) {
    for (const fn of this.handlers.get(name) ?? []) fn(value);
  }

  /** Drag since the last call, in pixels. */
  takeDrag() {
    const d = this.drag;
    d.dx += this.gesture.dx;
    d.dy += this.gesture.dy;
    this.gesture.dx = this.gesture.dy = 0;
    this.drag = { dx: 0, dy: 0 };
    return d;
  }

  /** Wheel movement since the last call: {pixels, notches} (+ toward the user). */
  takeWheel() {
    const w = { pixels: this.wheel.pixels, notches: this.wheel.notches };
    this.wheel.pixels = 0;
    this.wheel.notches = 0;
    return w;
  }

  takePinch() {
    const p = this.pinch + this.gesture.pinch;
    this.pinch = this.gesture.pinch = 0;
    return p;
  }

  /** Driving inputs from keys, the on-screen stick and pedals. */
  driving() {
    const k = this.keys;
    const pad = this.golfPad;
    const stickY = this.stick.active && Math.abs(this.stick.y) > 0.25 ? this.stick.y : 0;
    const forward = Math.max(Number(k.has('KeyW') || k.has('ArrowUp') || this.pedal.go), -stickY, pad?.rt ?? 0);
    const reverse = Math.max(Number(k.has('KeyS') || k.has('ArrowDown') || this.pedal.back), stickY, pad?.lt ?? 0);
    const keysSteer = Number(k.has('KeyD') || k.has('ArrowRight')) - Number(k.has('KeyA') || k.has('ArrowLeft'));
    const steer = this.stick.active ? this.stick.x : keysSteer || pad?.lx || 0;
    const brake = k.has('Space') || this.pedal.brake || !!pad?.b || (forward > 0.01 && reverse > 0.01);
    return { throttle: brake ? 0 : forward - reverse, steer, brake };
  }

  /** Left/right aim from keys, -1..1, and whether fine control is held. */
  aiming() {
    const k = this.keys;
    return {
      turn: ((k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0)) || this.golfPad?.lx || 0,
      fine: k.has('ShiftLeft') || k.has('ShiftRight') || (this.golfPad?.lt ?? 0) > 0.25,
    };
  }
}
