// The fire kit: a gas can to pour a trail, Molotov cocktails to throw and a lighter. G cycles the item (gas can,
// Molotov, lighter, put away); with an item out and the mouse captured, the left button uses it (hold to pour,
// click to throw or flick) and the right button shows a Molotov's arc. These are not weapons in the loadout
// (combat.js, roam-combat.js); the kit consumes its own clicks while it is out so a gun does not fire as well.
// The can refills at Waystop Fuel and the Molotovs restock at Rogers Pawn & Gun; both start stocked.
import * as THREE from 'three';
import { h } from './hud-roam.js';
import { noCombatZoneAt } from './combat.js';
import { storefrontFor } from './storefronts.js';

export const KIT = Object.freeze({
  can: 10,          // litres in a full can
  pour: 0.6,        // litres per second
  molotovs: 5,
  throwSpeed: 17,   // m/s
  gravity: 9.8,
  items: ['gas', 'molotov', 'lighter'],
});

const LABEL = { gas: 'Gas can', molotov: 'Molotov', lighter: 'Lighter' };
const HINT = {
  gas: 'Hold left click to pour · G next item',
  molotov: 'Right click to aim · left click to throw · G next',
  lighter: 'Left click to light it · G put away',
};

/** Ballistic position after t seconds. */
export function arcPoint(o, v, t, out = [0, 0, 0]) {
  out[0] = o[0] + v[0] * t;
  out[1] = o[1] + v[1] * t - 0.5 * KIT.gravity * t * t;
  out[2] = o[2] + v[2] * t;
  return out;
}

export class FireKit {
  constructor(sys) {
    this.sys = sys;
    this.roam = sys.roam;
    this.item = null;
    this.stock = { gas: KIT.can, molotov: KIT.molotovs };
    this.primary = false;
    this.primaryPressed = false;
    this.aiming = false;
    this.pouring = false;
    this.flame = 0; // the lighter's flame, seconds left
    this.projectiles = [];
    this.lastToast = 0;
    this.buildHud();
    this.buildMeshes();
    this.listen();
  }

  // ---------- input ----------

  listen() {
    if (typeof addEventListener !== 'function') return;
    const surface = this.roam.input?.surface;
    this.onKey = (e) => {
      if (e.repeat || e.defaultPrevented || e.code !== 'KeyG' || !this.ready()) return; // G at a lift or elevator is theirs
      const control = e.target instanceof Element && e.target.closest('button, input, select, textarea, [contenteditable="true"]');
      if (control) return;
      this.cycle();
    };
    this.onDigit = (e) => { if (/^Digit[1-4]$/.test(e.code) && this.item) this.select(null); };
    this.onDown = (e) => {
      if (!this.item || !this.ready() || (e.button !== 0 && e.button !== 2)) return;
      if (!surface || document.pointerLockElement !== surface) return;
      // Ours while the kit is out: the loadout never sees the click.
      e.stopPropagation();
      if (e.button === 0) { this.primary = true; this.primaryPressed = true; } else this.aiming = true;
    };
    this.onUp = (e) => {
      if (e.button === 0) this.primary = false;
      if (e.button === 2) this.aiming = false;
    };
    addEventListener('keydown', this.onKey);
    addEventListener('keydown', this.onDigit, true);
    addEventListener('mousedown', this.onDown, true);
    addEventListener('mouseup', this.onUp, true);
  }

  /** On foot in the city or inside a building (fire-interior.js), outside protected places. */
  ready() {
    const r = this.roam, p = r.player;
    return p && (p.mode === 'foot' || (p.mode === 'interior' && !!r.inside)) && !p.protected && !r.paused && !r.hud?.overlayOpen;
  }

  get indoors() { return this.roam.player?.mode === 'interior' && !!this.roam.inside; }

  blocked() {
    const p = this.roam.player;
    if (this.indoors && this.roam.inside.layout?.noWeapons) return true; // schools
    return !!noCombatZoneAt(this.roam.world, p.x, p.z);
  }

  cycle() {
    const order = [null, ...KIT.items];
    let i = order.indexOf(this.item);
    for (let n = 0; n < order.length; n++) {
      i = (i + 1) % order.length;
      const it = order[i];
      if (it === 'gas' && this.stock.gas <= 0.05) continue;
      if (it === 'molotov' && this.stock.molotov <= 0) continue;
      break;
    }
    this.select(order[i]);
  }

  select(item) {
    this.item = item;
    this.primary = this.primaryPressed = this.aiming = false;
    this.flame = 0;
    if (item) this.sys.audio.play('lighter', 0, item === 'lighter' ? 0.4 : 0.15);
    this.updateHud();
  }

  restock(kind) {
    if (kind === 'fuel' && this.stock.gas < KIT.can - 0.5) {
      this.stock.gas = KIT.can;
      this.roam.hud?.toast?.('Gas can filled · 10 L');
    } else if (kind === 'armory' && this.stock.molotov < KIT.molotovs) {
      this.stock.molotov = KIT.molotovs;
      this.roam.hud?.toast?.(`Molotovs restocked · ${KIT.molotovs}`);
    }
    this.updateHud();
  }

  onEnter(e) {
    if (e?.building == null) return;
    const b = this.roam.view?.buildings?.get?.(e.building);
    const store = storefrontFor(b);
    if (store) this.restock(store.kind);
  }

  // ---------- use ----------

  /** The hand: right side, chest high, a little forward. */
  hand(out = [0, 0, 0]) {
    const a = this.roam.avatar;
    const hd = a.heading ?? 0;
    const fx = Math.sin(hd), fz = -Math.cos(hd);
    out[0] = a.x + fx * 0.32 + Math.cos(hd) * 0.28;
    out[1] = (a.y ?? 0) + 1.05;
    out[2] = a.z + fz * 0.32 + Math.sin(hd) * 0.28;
    return out;
  }

  /** Where the kit acts on the ground in front of the player. */
  front(reach = 1.1) {
    const a = this.roam.avatar;
    const hd = a.heading ?? 0;
    const x = a.x + Math.sin(hd) * reach, z = a.z - Math.cos(hd) * reach;
    return [x, this.indoors ? 0 : this.roam.world.heightAt(x, z), z];
  }

  throwVelocity() {
    const r = this.roam;
    const yaw = r.cam?.yaw ?? r.avatar.heading ?? 0;
    const pitch = Math.max(-0.4, Math.min(0.9, -(r.cam?.pitch ?? 0.2) + 0.32));
    const c = Math.cos(pitch);
    return [Math.sin(yaw) * c * KIT.throwSpeed, Math.sin(pitch) * KIT.throwSpeed, -Math.cos(yaw) * c * KIT.throwSpeed];
  }

  step(dt) {
    const use = this.primary;
    const pressed = this.primaryPressed;
    this.primaryPressed = false;
    this.pouring = false;
    if (this.flame > 0) this.flame = Math.max(0, this.flame - dt);
    if (this.item && !this.ready()) { const m = this.roam.player.mode; if (m !== 'foot' && m !== 'interior') this.select(null); }
    else if (this.item && (use || pressed)) {
      if (this.blocked()) {
        if (pressed && this.roam.time - this.lastToast > 3) {
          this.lastToast = this.roam.time;
          this.roam.hud?.toast?.('Not here · protected place');
        }
      } else if (this.item === 'gas' && use) this.pour(dt);
      else if (this.item === 'molotov' && pressed) this.throwMolotov();
      else if (this.item === 'lighter' && pressed) this.flick();
    }
    this.stepProjectiles(dt);
  }

  pour(dt) {
    if (this.stock.gas <= 0) { this.select(this.stock.molotov > 0 ? 'molotov' : 'lighter'); return; }
    const litres = Math.min(this.stock.gas, KIT.pour * dt);
    this.stock.gas -= litres;
    this.pouring = true;
    // The can swings at the right hand, so the trail runs beside and behind you as you walk.
    const h = this.hand(this._at ??= [0, 0, 0]);
    if (this.indoors) this.sys.indoor.pour(h[0], h[2], litres);
    else {
      h[1] = this.roam.world.heightAt(h[0], h[2]);
      this.sys.pourAt(h, litres, 'me');
    }
    if (Math.random() < dt * 5) this.sys.audio.play('glug', 0, 1);
    this.hudDirty = true;
  }

  flick() {
    this.flame = 2.2;
    this.sys.audio.play('lighter', 0, 1);
    const at = this.front(0.95);
    if (this.indoors) this.sys.indoor.ignite(at[0], at[2], 0.45, 'me');
    else this.sys.igniteAt(at, 0.45, 'me', 'lighter');
  }

  throwMolotov() {
    if (this.stock.molotov <= 0) return;
    this.stock.molotov--;
    const o = this.hand();
    o[1] += 0.45;
    const v = this.throwVelocity();
    if (this.indoors) this.sys.indoor.launch(o, v, 'me');
    else this.launch(o, v, 'me');
    this.sys.audio.play('whoosh', 0, 0.25);
    this.hudDirty = true;
    if (this.stock.molotov <= 0) this.select(this.stock.gas > 0.05 ? 'gas' : 'lighter');
  }

  /** A burning bottle in flight (also used by scripted throws). */
  launch(o, v, owner = 'me') {
    const p = { x: o[0], y: o[1], z: o[2], vx: v[0], vy: v[1], vz: v[2], t: 0, owner, spin: Math.random() * 6 };
    this.projectiles.push(p);
    return p;
  }

  stepProjectiles(dt) {
    const world = this.roam.world;
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      const steps = 3;
      let hit = null;
      for (let k = 0; k < steps && !hit; k++) {
        const h = dt / steps;
        p.vy -= KIT.gravity * h;
        p.x += p.vx * h; p.y += p.vy * h; p.z += p.vz * h;
        p.t += h;
        hit = this.sys.projectileHit(p);
        if (!hit && p.y <= world.heightAt(p.x, p.z) + 0.05) hit = { kind: 'ground' };
        if (!hit && p.t > 6) hit = { kind: 'ground' };
      }
      if (hit) {
        this.projectiles.splice(i, 1);
        this.sys.molotovAt([p.x, Math.max(p.y, world.heightAt(p.x, p.z)), p.z], hit, p.owner, [p.vx, p.vy, p.vz]);
      }
    }
  }

  // ---------- drawing ----------

  buildMeshes() {
    const group = new THREE.Group();
    group.name = 'fire kit';
    const lambert = (c) => new THREE.MeshLambertMaterial({ color: c });
    // A red plastic can with a yellow spout.
    const can = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.28, 0.12), lambert(0xb3261e));
    const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.02, 0.16, 6), lambert(0xe2b52c));
    spout.position.set(0.08, 0.17, 0); spout.rotation.z = -0.7;
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.03, 0.03), lambert(0x8e1d17));
    handle.position.set(-0.02, 0.16, 0);
    can.add(body, spout, handle);
    // A bottle with a rag in the neck.
    const bottle = new THREE.Group();
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.2, 8), new THREE.MeshLambertMaterial({ color: 0x3f6b35, transparent: true, opacity: 0.85 }));
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.035, 0.08, 8), glass.material);
    neck.position.y = 0.14;
    const rag = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.08, 0.03), lambert(0xd8cfb8));
    rag.position.y = 0.21;
    bottle.add(glass, neck, rag);
    const lighter = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.07, 0.012), lambert(0x2b56a6));
    this.held = { gas: can, molotov: bottle, lighter };
    for (const m of Object.values(this.held)) { m.visible = false; group.add(m); }
    // Bottles in flight share one small instanced mesh.
    const fly = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.04, 0.04, 0.26, 6), glass.material, 8);
    fly.count = 0;
    fly.frustumCulled = false;
    this.flying = fly;
    group.add(fly);
    this.roam.scene.add(group);
    this.group = group;
    this._m = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._e = new THREE.Euler();
    this._s = new THREE.Vector3(1, 1, 1);
    this._p = new THREE.Vector3();
    this._hand = [0, 0, 0];
    this._arc = [0, 0, 0];
  }

  render(fx, time) {
    const r = this.roam;
    const show = this.item && (r.player.mode === 'foot' || this.indoors);
    for (const [k, m] of Object.entries(this.held)) m.visible = !!show && k === this.item;
    if (show) {
      const m = this.held[this.item];
      const hp = this.hand(this._hand);
      m.position.set(hp[0], hp[1] + (this.item === 'gas' ? -0.12 : 0), hp[2]);
      m.rotation.set(this.pouring ? 0 : 0, -(r.avatar.heading ?? 0), this.pouring ? -1.1 : 0, 'YXZ');
      // The rag burns on a held Molotov; the lighter burns after a flick.
      if (this.item === 'molotov') fx.spawnFlame(hp[0], hp[1] + 0.24, hp[2], 0.12, 0.08, time, 0.5);
      if (this.item === 'lighter' && this.flame > 0) fx.spawnFlame(hp[0], hp[1] + 0.06, hp[2], 0.05, 0.04, time, 0.6);
      if (this.pouring) {
        const sx = hp[0] + Math.sin(r.avatar.heading) * 0.22, sz = hp[2] - Math.cos(r.avatar.heading) * 0.22;
        for (let i = 0; i < 2; i++) {
          fx.water.spawn(sx, hp[1] - 0.05, sz, time - Math.random() * 0.016, Math.sin(r.avatar.heading) * 1.2 + (Math.random() - .5) * .2,
            -0.4, -Math.cos(r.avatar.heading) * 1.2 + (Math.random() - .5) * .2, 0.45, 0.025, 0.02, Math.random(), 1);
        }
      }
      // The Molotov's arc while aiming.
      if (this.item === 'molotov' && this.aiming) {
        const o = [hp[0], hp[1] + 0.45, hp[2]];
        const v = this.throwVelocity();
        for (let i = 1; i <= 22; i++) {
          const t = i * 0.07;
          const p = arcPoint(o, v, t, this._arc);
          if (p[1] < r.world.heightAt(p[0], p[2])) break;
          fx.glows.add(p[0], p[1], p[2], 0.07, 1, 0.85, 0.55, 0.9, 0, 0, 0, i * 0.1);
        }
      }
    }
    // Bottles in flight, with the rag burning.
    const fly = this.flying;
    fly.count = 0;
    for (const p of this.projectiles) {
      if (fly.count >= 8) break;
      this._q.setFromEuler(this._e.set(p.t * 9 + p.spin, Math.atan2(p.vx, p.vz), 0));
      this._m.compose(this._p.set(p.x, p.y, p.z), this._q, this._s);
      fly.setMatrixAt(fly.count++, this._m);
      fx.spawnFlame(p.x, p.y + 0.1, p.z, 0.22, 0.12, time, 0.8);
      if (Math.random() < 0.3) fx.embers.spawn(p.x, p.y, p.z, time, (Math.random() - .5), 0.5, (Math.random() - .5), 0.8, 0.03, 0.015, Math.random(), 0);
    }
    fly.instanceMatrix.needsUpdate = true;
    if (this.hudDirty) { this.hudDirty = false; this.updateHud(); }
  }

  // ---------- HUD ----------

  buildHud() {
    const hud = this.roam.hud;
    if (!hud?.combatBox || typeof document === 'undefined') return;
    this.nameEl = h('span', { class: 'rh-wname' });
    this.countEl = h('span', { class: 'rh-wammo' });
    this.hintEl = h('div', { class: 'rh-firehint' });
    this.hintEl.style.cssText = 'margin-top:4px;font:500 10px/1.3 var(--sans, system-ui);color:#e8d2b0;letter-spacing:.02em';
    this.card = h('div', { class: 'rh-weapon rh-firekit', hidden: true, role: 'status', 'aria-label': 'Fire kit' },
      h('div', { class: 'rh-wrow' }, this.nameEl, this.countEl), this.hintEl);
    this.card.style.borderLeftColor = '#e0552b';
    hud.combatBox.append(this.card);
  }

  updateHud() {
    if (!this.card) return;
    this.card.hidden = !this.item;
    if (!this.item) return;
    this.nameEl.textContent = LABEL[this.item];
    this.countEl.textContent = this.item === 'gas' ? `${this.stock.gas.toFixed(1)} L` : this.item === 'molotov' ? `× ${this.stock.molotov}` : '';
    this.hintEl.textContent = this.blocked() ? 'Not usable in protected places' : HINT[this.item];
  }

  dispose() {
    if (typeof removeEventListener === 'function' && this.onKey) {
      removeEventListener('keydown', this.onKey);
      removeEventListener('keydown', this.onDigit, true);
      removeEventListener('mousedown', this.onDown, true);
      removeEventListener('mouseup', this.onUp, true);
    }
    this.card?.remove();
    this.group?.removeFromParent();
    this.group?.traverse(o => { o.geometry?.dispose?.(); });
  }
}
