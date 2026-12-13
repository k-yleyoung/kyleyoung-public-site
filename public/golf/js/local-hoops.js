// Local-only: real shooting in the YMCA gym. First person; walk with WASD, aim with the mouse,
// hold the mouse button or Space to set power, let go to shoot.
import * as THREE from 'three';

const RIM = 3.05, RIM_R = 0.23, BALL_R = 0.12, G = 9.81, ARC = 52 * Math.PI / 180, SWEET = 0.5;

export class Hoops {
  constructor(roam) {
    this.roam = roam; this.active = false; this.made = 0; this.shots = 0; this.streak = 0; this.points = 0;
    this.panel = document.createElement('div');
    this.panel.style.cssText = 'position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:1005;display:none;width:360px;padding:12px 16px;background:#0f1c17ee;color:#f3efe2;border-radius:12px;font:600 14px system-ui;text-align:center';
    this.panel.innerHTML = '<div data-score></div><div style="position:relative;height:14px;margin:8px 0;background:#26332d;border-radius:7px;overflow:hidden"><div style="position:absolute;left:44%;width:12%;top:0;bottom:0;background:#2fd07a"></div><div data-mark style="position:absolute;width:4px;top:0;bottom:0;left:0;background:#ffd45e"></div></div><div data-note style="font-weight:400;color:#b9c4bd"></div>';
    this.mark = this.panel.querySelector('[data-mark]');
    this.cross = document.createElement('div');
    this.cross.style.cssText = 'position:fixed;left:50%;top:50%;width:8px;height:8px;margin:-4px;border:2px solid #fff;border-radius:50%;z-index:1005;display:none';
    document.body.append(this.panel, this.cross);
    addEventListener('keydown', e => {
      if (!this.active) { if (e.code === 'KeyB' && !e.repeat && this.gym() && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName)) this.start(); return; }
      if (e.code === 'Space') { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) this.press(); }
      if (e.code === 'KeyQ' || e.code === 'Escape') this.stop();
    }, true);
    addEventListener('keyup', e => { if (this.active && e.code === 'Space') { e.stopImmediatePropagation(); this.release(); } }, true);
    addEventListener('mousedown', e => { if (this.active && e.button === 0 && e.target.tagName === 'CANVAS') this.press(); });
    addEventListener('mouseup', e => { if (this.active && e.button === 0) this.release(); });
    addEventListener('mousemove', e => {
      if (!this.active) return;
      this.aim = document.pointerLockElement ? Math.max(-.3, Math.min(.3, this.aim + e.movementX * .0007)) : (e.clientX / innerWidth - .5) * .5;
    });
  }

  gym() { return this.roam.inside?.layout?.profile === 'ymca' && this.roam.inside.layout.props.some(p => p.kind === 'basketball-hoop'); }

  // Where the rim of the nearest hoop is, and which way its backboard faces.
  hoop() {
    const a = this.roam.avatar;
    const p = this.roam.inside.layout.props.filter(q => q.kind === 'basketball-hoop').sort((u, v) => Math.hypot(u.x - a.x, u.z - a.z) - Math.hypot(v.x - a.x, v.z - a.z))[0];
    const rot = p.rot || 0, back = [-Math.sin(rot), Math.cos(rot)]; // from the court toward the board
    return { x: p.x + back[0] * -.138, z: p.z + back[1] * -.138, back };
  }

  start() {
    if (!this.gym() || this.active) return;
    this.active = true; this.aim = 0; this.power = null; this.ball = null;
    this.rim = this.hoop();
    if (!this.mesh) {
      const c = document.createElement('canvas'); c.width = 128; c.height = 64;
      const g = c.getContext('2d'); g.fillStyle = '#d9691f'; g.fillRect(0, 0, 128, 64);
      g.strokeStyle = '#1c130c'; g.lineWidth = 2;
      for (const x of [0, 32, 64, 96]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 64); g.stroke(); }
      g.beginPath(); g.moveTo(0, 32); g.lineTo(128, 32); g.stroke();
      const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
      this.mesh = new THREE.Mesh(new THREE.SphereGeometry(BALL_R, 24, 16), new THREE.MeshBasicMaterial({ map }));
      this.mesh.name = 'Local basketball';
    }
    this.roam.interiorScene.add(this.mesh);
    this.panel.style.display = this.cross.style.display = 'block';
    this.score('Aim with the mouse. Hold click or Space, let go in the green. Q to stop.');
  }

  stop() {
    this.active = false;
    this.mesh?.removeFromParent();
    this.panel.style.display = this.cross.style.display = 'none';
    this.roam.cam.hideAvatar = false; this.roam.cam.fresh = true;
  }

  score(note) {
    this.panel.querySelector('[data-score]').textContent = `${this.made}/${this.shots} made · ${this.points} points · streak ${this.streak}`;
    if (note) this.panel.querySelector('[data-note]').textContent = note;
  }

  press() { if (!this.ball && this.power === null) { this.power = 0; this.held = 0; } }

  release() {
    if (this.power === null) return;
    let power = this.power; this.power = null;
    if (Math.abs(power - SWEET) < .045) power = SWEET;
    const a = this.roam.avatar, from = new THREE.Vector3(a.x, a.y + 2.05, a.z);
    const dx = this.rim.x - a.x, dz = this.rim.z - a.z, dist = Math.hypot(dx, dz);
    const rise = dist * Math.tan(ARC) - (RIM - from.y);
    if (dist < .5 || rise <= 0) return this.score('Step back from under the hoop.');
    const speed = Math.sqrt(G * dist * dist / (2 * Math.cos(ARC) ** 2 * rise)) * (1 + (power - SWEET) * .24);
    const heading = Math.atan2(dx, -dz) + this.aim, flat = speed * Math.cos(ARC);
    this.ball = { p: from, v: new THREE.Vector3(Math.sin(heading) * flat, speed * Math.sin(ARC), -Math.cos(heading) * flat), age: 0, scored: false, worth: dist > 6.75 ? 3 : 2 };
    this.shots++;
    this.score(power === SWEET ? 'Good release.' : power < SWEET ? 'Short of the green.' : 'Past the green.');
  }

  step(h) {
    const b = this.ball, { p, v } = b, y0 = p.y;
    v.y -= G * h; p.addScaledVector(v, h);
    const rx = p.x - this.rim.x, rz = p.z - this.rim.z, flat = Math.hypot(rx, rz);
    // Rim: the closest point on the ring pushes the ball away.
    if (flat > 1e-4) {
      const n = new THREE.Vector3(p.x - (this.rim.x + rx / flat * RIM_R), p.y - RIM, p.z - (this.rim.z + rz / flat * RIM_R)), d = n.length();
      if (d < BALL_R + .012 && d > 1e-4) {
        n.divideScalar(d); const into = v.dot(n);
        if (into < 0) v.addScaledVector(n, -1.55 * into);
        p.addScaledVector(n, BALL_R + .012 - d);
      }
    }
    // Backboard: a flat pane just behind the rim.
    const [bx, bz] = this.rim.back, behind = rx * bx + rz * bz, side = rx * -bz + rz * bx, face = .32;
    if (behind > face - BALL_R && behind < face && Math.abs(side) < .78 && p.y > 2.7 && p.y < 3.65) {
      const into = v.x * bx + v.z * bz;
      if (into > 0) { v.x -= 1.65 * into * bx; v.z -= 1.65 * into * bz; }
    }
    if (!b.scored && y0 >= RIM && p.y < RIM && flat < RIM_R - BALL_R * .4) {
      b.scored = true; this.made++; this.streak++; this.points += b.worth;
      v.x *= .25; v.z *= .25;
      this.score(b.worth === 3 ? 'Three!' : 'Bucket!');
    }
    if (p.y < BALL_R) { p.y = BALL_R; v.y = Math.abs(v.y) * .68; v.x *= .8; v.z *= .8; b.age += .35; }
  }

  // Called from the camera update while indoors. Returns true when it has set the camera.
  update(dt) {
    if (!this.active) return false;
    if (!this.gym()) { this.stop(); return false; }
    const r = this.roam, a = r.avatar, c = r.cam;
    this.rim = this.ball ? this.rim : this.hoop();
    const yaw = Math.atan2(this.rim.x - a.x, -(this.rim.z - a.z)) + this.aim;
    c.yaw = yaw; c.hideAvatar = true; c.fresh = true;
    r.camera.position.set(a.x, a.y + 1.85, a.z);
    r.camera.rotation.set(Math.min(.5, Math.atan2(RIM - a.y - 1.85, Math.hypot(this.rim.x - a.x, this.rim.z - a.z) + .5) * .7), -yaw, 0, 'YXZ');
    r.setRoamFov(r.camera.aspect < 1 ? 78 : 64);
    if (this.power !== null) { this.held += dt; this.power = 1 - Math.abs((this.held * .9) % 2 - 1); }
    this.mark.style.left = (this.power ?? 0) * 98 + '%';
    if (this.ball) {
      const n = Math.max(1, Math.ceil(Math.min(dt, .05) / .004));
      for (let i = 0; i < n; i++) this.step(Math.min(dt, .05) / n);
      this.mesh.position.copy(this.ball.p);
      this.mesh.rotation.x -= dt * 7;
      if ((this.ball.age += dt) > 3) {
        if (!this.ball.scored) { this.streak = 0; this.score('Miss.'); }
        this.ball = null;
      }
    } else {
      // Ball in your hands, low and to the right of the view.
      const lift = this.power ?? 0;
      this.mesh.position.set(a.x + Math.sin(yaw) * .7 + Math.cos(yaw) * .22, a.y + 1.45 + lift * .35, a.z - Math.cos(yaw) * .7 + Math.sin(yaw) * .22);
    }
    return true;
  }
}
