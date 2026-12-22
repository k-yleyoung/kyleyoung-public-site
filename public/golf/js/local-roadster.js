// Local-only: the Roadster's thrusters. Boost, hover, fly and flip.
import { ignoreKey, padButton, screenBusy, show } from './local-gate.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const FLIPS = ['back', 'front', 'roll'];
// About 5 s of full thrust per tank (Tesla's figure). The real refill takes 2-6 hours; here it is 20 s.
const TANK = 5, REFILL_SECONDS = 20, GRAVITY = 9.81, LIFT = 18, HOVER_DRAIN = .55;

export class Roadster {
  constructor(roam) {
    this.roam = roam; this.keys = new Set(); this.hover = 0; this.climb = 0; this.tank = TANK; this.flip = null; this.flips = 0; this.car = null;
    addEventListener('keyup', e => this.keys.delete(e.code));
    // Capture, so that in the Roadster X boosts without also flashing the hazards, and 1 2 3 flip without also
    // picking a weapon (the game's input skips keys whose default was prevented).
    addEventListener('keydown', e => {
      if (ignoreKey(roam, e)) return;
      this.keys.add(e.code);
      const kind = { Digit1: 'back', Digit2: 'front', Digit3: 'roll' }[e.code];
      const mine = this.driving();
      if (mine && (e.code === 'KeyX' || (kind && this.hover > 3))) e.preventDefault();
      if (kind && !e.repeat && mine) this.turnOver(kind);
    }, true);
    addEventListener('blur', () => this.keys.clear());
    this.help = document.createElement('div');
    this.help.style.cssText = 'position:fixed;left:50%;top:calc(14px + env(safe-area-inset-top));transform:translateX(-50%);z-index:1001;display:none;padding:7px 14px;background:#000a;color:#fff;border-radius:8px;font:600 13px system-ui;text-align:center;max-width:calc(100vw - 200px);box-sizing:border-box;pointer-events:none';
    document.body.append(this.help);
    // A touch screen has no keys: Lift, Hold and Boost press the same ones, in a row above the driving buttons.
    if (roam.input?.touch) {
      this.pad = document.createElement('div');
      // Taps between the buttons go to what lies under the row: the Radio button on a phone held sideways.
      this.pad.style.cssText = 'position:fixed;z-index:1001;display:none;gap:6px;pointer-events:none';
      this.pad.append(this.help); // what is left in the tank, over the buttons
      Object.assign(this.help.style, { position: 'static', transform: 'none', gridColumn: '1 / -1', maxWidth: 'none' });
      for (const [label, press] of [['Lift', 'Space'], ['Hold', 'ShiftLeft'], ['Boost', 'KeyX'], ['Flip', () => this.turnOver(FLIPS[this.flips++ % FLIPS.length])]]) {
        this.pad.append(padButton(label, press, this.keys));
      }
      document.body.append(this.pad);
    }
    setInterval(() => {
      const on = this.driving();
      show(this.help, on && !screenBusy(this.roam)); // not over the City menu or the phone
      const gas = `${this.pad ? 'THRUST' : 'THRUSTERS'} ${this.tank.toFixed(1)} s`;
      if (this.pad) this.placePad(on);
      if (on && this.pad) this.help.textContent = this.sideways ? `${this.tank.toFixed(1)} s ${this.hover > 0 ? `· ${Math.round(this.hover)} m` : 'left'}`
        : this.hover > 0 ? `${gas}  ·  ${Math.round(this.hover)} m up` : gas;
      else if (on) this.help.textContent = this.hover > 0 ? `${gas}  ·  ${Math.round(this.hover)} m up  ·  Space thrust  Shift hold height  X boost  ·  1 2 3 flips`
        : `${gas}  ·  Space lift off  X boost`;
      // Getting out drops the car back onto the ground.
      else if (this.hover > 0 && this.car) this.land(this.car);
    }, 150);
  }

  driving() { return this.roam.myVehicle()?.id === 'exotic:tesla'; }

  /** One flip in the air; the next waits until this one is over. */
  turnOver(kind) {
    if (!this.flip && this.hover > 3) this.flip = { kind, t: 0 };
  }

  /** The touch row: just above the thumb's buttons, and away while a handgun is aimed (Fire goes there). */
  placePad(on) {
    const { touch } = this.roam, plan = touch?.plan;
    const up = on && !!plan && !screenBusy(this.roam) && !touch.held.has('aim');
    if (!up && this.pad.style.display === 'grid') this.keys.clear(); // hidden under a finger
    show(this.pad, up, 'grid');
    if (!up) return;
    const { x, w } = plan.buttons.gas, { dash } = plan; // the outermost pedal: the row starts at the same edge
    // Beside the dash where that leaves four fingers' room, else two by two.
    const room = dash.up > plan.top / 2 ? (touch.lefty ? dash.x - x : x + w - dash.x - dash.w) - 6 : Infinity;
    const wide = Math.min(58, Math.floor((room - 18) / 4)), four = wide >= 44;
    this.sideways = innerWidth > innerHeight; // short of room: the street's name is beside it
    Object.assign(this.help.style, { justifySelf: this.sideways && !touch.lefty ? 'start' : '', padding: this.sideways ? '7px 8px' : '7px 14px' }); // the Radio button is at the other end
    Object.assign(this.pad.style, { gridTemplateColumns: four ? `repeat(4,${wide}px)` : 'repeat(2,58px)', bottom: `${Math.round(plan.top)}px`, left: touch.lefty ? `${Math.round(x)}px` : 'auto', right: touch.lefty ? 'auto' : `calc(100% - ${Math.round(x + w)}px)` });
  }

  land(v) {
    this.hover = 0; this.climb = 0; this.flip = null;
    Object.assign(v, { y: this.roam.world.heightAt(v.x, v.z), pitch: 0, roll: 0 });
  }

  // Returns true when the thrusters are flying the car, so the road physics is skipped.
  step(v, control, dt) {
    if (v.id !== 'exotic:tesla') return false;
    this.car = v;
    const k = this.keys, hold = k.has('ShiftLeft') || k.has('ShiftRight');
    const up = k.has('Space') && this.tank > 0, boost = k.has('KeyX') && this.tank > 0;
    if (this.hover <= 0) this.tank = Math.min(TANK, this.tank + dt * TANK / REFILL_SECONDS);
    if (boost) this.tank = Math.max(0, this.tank - dt);
    if (this.hover <= 0 && !up) {
      if (boost) v.speed = Math.min(111, v.speed + 22 * dt);
      return false;
    }
    // Gravity always pulls; the thrusters fight it while there is gas.
    if (up) { this.climb += (LIFT - GRAVITY) * dt; this.tank = Math.max(0, this.tank - dt); }
    else if (hold && this.tank > 0) { this.climb *= Math.exp(-6 * dt); this.tank = Math.max(0, this.tank - HOVER_DRAIN * dt); }
    else this.climb -= GRAVITY * dt;
    // A last puff of gas cushions the landing.
    if (this.climb < -5 && this.hover < -this.climb * .7) this.climb = Math.min(-4, this.climb + 45 * dt);
    this.hover = Math.max(0, this.hover + this.climb * dt);
    if (this.hover <= 0 && !up) { this.land(v); return false; }
    const gas = clamp(control.throttle ?? 0, -1, 1);
    v.speed = clamp(v.speed + (gas * 8 + (boost ? 45 : 0)) * dt, -20, 111);
    if (!gas && !boost) v.speed *= Math.exp(-.1 * dt);
    v.heading += clamp(control.steer ?? 0, -1, 1) * 1.7 * dt;
    v.lat = 0; v.steer = 0;
    const b = this.roam.world.course.bounds;
    const nx = v.x + Math.sin(v.heading) * v.speed * dt, nz = v.z - Math.cos(v.heading) * v.speed * dt;
    v.x = clamp(nx, b.minX + 5, b.maxX - 5);
    v.z = clamp(nz, b.minZ + 5, b.maxZ - 5);
    v.y = this.roam.world.heightAt(v.x, v.z) + this.hover;
    v.pitch = -.15 * gas; v.roll = .25 * (control.steer ?? 0);
    if (this.flip) {
      this.flip.t += dt / 1.1;
      const a = Math.min(1, this.flip.t) * Math.PI * 2;
      if (this.flip.kind === 'roll') v.roll = a; else v.pitch = this.flip.kind === 'back' ? a : -a;
      if (this.flip.t >= 1) this.flip = null;
    }
    return true;
  }
}
