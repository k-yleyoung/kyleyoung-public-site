// Local-only: set any building on fire (I while standing next to it). It spreads, smokes and burns out.
import * as THREE from 'three';

function puff(stops) {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), fill = g.createRadialGradient(32, 32, 2, 32, 32, 30);
  for (const [at, colour] of stops) fill.addColorStop(at, colour);
  g.fillStyle = fill; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const BURN = 120;

export class Fires {
  constructor(roam) { this.roam = roam; this.list = []; }

  nearest(x, z) {
    let best = null, d = 6;
    for (const b of this.roam.course.buildings) {
      const poly = b.poly;
      if (!poly || Math.abs(poly[0][0] - x) > 150 || Math.abs(poly[0][1] - z) > 150) continue;
      for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const [ax, az] = poly[j], dx = poly[i][0] - ax, dz = poly[i][1] - az;
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
        const k = Math.hypot(x - ax - dx * t, z - az - dz * t);
        if (k < d) { d = k; best = { b, from: [ax + dx * t, az + dz * t] }; }
      }
    }
    return best;
  }

  light() {
    const p = this.roam.player, hit = this.nearest(p.x, p.z);
    if (!hit) return this.roam.hud.toast('Stand next to a building to light it.');
    if (this.list.some(f => f.b === hit.b)) return this.roam.hud.toast('That one is already burning.');
    if (this.list.length >= 4) return this.roam.hud.toast('Four fires are already going.');
    this.flameTex ??= puff([[0, 'rgba(255,250,200,1)'], [0.35, 'rgba(255,160,30,.95)'], [0.75, 'rgba(220,50,0,.5)'], [1, 'rgba(120,0,0,0)']]);
    this.smokeTex ??= puff([[0, 'rgba(40,38,36,.75)'], [1, 'rgba(40,38,36,0)']]);
    const poly = hit.b.poly, top = (hit.b.height ?? hit.b.eave ?? 5), spots = [];
    const ground = this.roam.world.heightAt(...hit.from);
    // Walls and roof edge, then points across the roof.
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const n = Math.max(1, Math.round(Math.hypot(poly[i][0] - poly[j][0], poly[i][1] - poly[j][1]) / 2.2));
      for (let k = 0; k < n; k++) {
        const x = poly[j][0] + (poly[i][0] - poly[j][0]) * k / n, z = poly[j][1] + (poly[i][1] - poly[j][1]) * k / n;
        spots.push([x, ground + Math.random() * top * .6 + .4, z], [x, ground + top, z]);
      }
    }
    const mid = poly.reduce((m, [x, z]) => [m[0] + x / poly.length, m[1] + z / poly.length], [0, 0]);
    for (let i = 0; i < 40; i++) { const e = poly[i % poly.length], t = Math.random(); spots.push([mid[0] + (e[0] - mid[0]) * t, ground + top + .3, mid[1] + (e[1] - mid[1]) * t]); }
    // The fire starts where you lit it and creeps outward.
    spots.sort((a, b) => Math.hypot(a[0] - hit.from[0], a[2] - hit.from[1]) - Math.hypot(b[0] - hit.from[0], b[2] - hit.from[1]));
    const group = new THREE.Group(), flames = [], smoke = [];
    const step = Math.max(1, Math.ceil(spots.length / 140));
    for (let i = 0; i < spots.length; i += step) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.flameTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      s.userData = { at: spots[i], seed: Math.random() * 10, size: 1.6 + Math.random() * 2 }; s.visible = false; group.add(s); flames.push(s);
    }
    for (let i = 0; i < 40; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.smokeTex, transparent: true, depthWrite: false }));
      s.userData = { at: spots[Math.floor(Math.random() * spots.length)], age: Math.random() * 6 }; group.add(s); smoke.push(s);
    }
    this.roam.scene.add(group);
    this.list.push({ b: hit.b, group, flames, smoke, age: 0, top: ground + top });
    this.roam.reportHeat('kill', [p.x, p.z]);
    this.roam.hud.toast('It is on fire. The police have noticed.', 'good');
  }

  update(dt) {
    this.list = this.list.filter(f => {
      f.age += dt;
      const power = Math.min(1, f.age / 8) * Math.max(0, Math.min(1, (BURN - f.age) / 25));
      const lit = Math.ceil(f.flames.length * Math.min(1, f.age / 25));
      f.flames.forEach((s, i) => {
        const u = s.userData, wob = Math.sin(f.age * 9 + u.seed) * .25 + Math.sin(f.age * 15 + u.seed * 3) * .12;
        s.visible = i < lit && power > 0;
        const size = u.size * (1 + wob) * power;
        s.scale.set(size, size * 1.6, 1);
        s.position.set(u.at[0], u.at[1] + size * .45, u.at[2]);
      });
      for (const s of f.smoke) {
        const u = s.userData; u.age = (u.age + dt) % 6;
        s.position.set(u.at[0] + u.age * 1.1, f.top + 1 + u.age * 3, u.at[2] + u.age * .5);
        s.scale.setScalar(2 + u.age * 1.8); s.material.opacity = power * (1 - u.age / 6);
      }
      if (f.age < BURN) return true;
      f.group.removeFromParent(); for (const s of [...f.flames, ...f.smoke]) s.material.dispose();
      return false;
    });
  }
}
