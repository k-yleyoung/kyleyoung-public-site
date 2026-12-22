// Local-only: board the Starship, a Dragon-style cockpit, countdown, launch to orbit and come home.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { ignoreKey, menuOpen, screenBusy, show } from './local-gate.js';
const EXOTICS_BASE = globalThis.document?.querySelector?.('meta[name="golf-exotics"]')?.content || '/golf/exotics/'; // set the meta tag to a bucket address to host the models elsewhere

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const GAME_KEYS = /^(?:Escape|Tab|Key[PMNO])$/; // pause, map, phone and social stay the game's (the phone binds its own key)
const STARS = Array.from({ length: 260 }, () => [Math.random(), Math.random(), Math.random() * 1.6 + .4]);

export class Launch {
  constructor(roam, extras, pad) {
    this.roam = roam; this.extras = extras; this.pad = pad;
    this.state = null;
    const make = (tag, css, text, run) => {
      const e = document.createElement(tag);
      e.style.cssText = css; if (text) e.textContent = text;
      if (run) { e.type = 'button'; e.onclick = () => { run(); e.blur(); }; }
      document.body.append(e); return e;
    };
    const btn = 'position:fixed;z-index:1101;display:none;padding:12px 26px;border-radius:30px;border:2px solid #fff;font:700 16px system-ui;color:#fff;cursor:pointer;';
    this.boardBtn = make('button', btn + 'left:50%;bottom:90px;transform:translateX(-50%);background:#10261d', 'Board Starship (E)', () => this.board());
    this.canvas = make('canvas', 'position:fixed;inset:0;width:100vw;height:100vh;z-index:1100;display:none');
    this.launchBtn = make('button', btn + 'left:50%;bottom:3vh;transform:translateX(-50%);background:#c8102e', 'LAUNCH (Space)', () => this.start());
    this.ejectBtn = make('button', btn + 'left:50%;bottom:3vh;transform:translateX(-50%);background:#e07800', 'EJECT DRAGON (J)', () => this.eject());
    this.chuteBtn = make('button', btn + 'left:50%;bottom:3vh;transform:translateX(-50%);background:#c8102e', 'DEPLOY PARACHUTES (K)', () => this.deploy());
    this.help = make('div', 'position:fixed;left:20px;top:20px;z-index:1101;display:none;color:#fff;font:600 14px system-ui;background:#000a;padding:8px 12px;border-radius:8px;white-space:pre');
    this.exitBtn = make('button', btn + 'right:20px;top:20px;background:#222c', 'Exit capsule', () => this.leave());
    this.keys = new Set();
    // A touch screen has no keys: hold buttons press the same keys the flight reads (climb, dive, speed, turn).
    this.touch = !!roam.input?.touch;
    if (this.touch) {
      // no key letters on the buttons, so EJECT DRAGON stays one line on a phone and clears the flight buttons
      for (const b of [this.boardBtn, this.launchBtn, this.ejectBtn, this.chuteBtn]) b.textContent = b.textContent.replace(/ \(\w+\)$/, '');
      this.touchPad = make('div', 'position:fixed;z-index:1101;display:none;left:12px;right:12px;bottom:calc(96px + env(safe-area-inset-bottom));justify-content:space-between;pointer-events:none');
      const group = () => { const g = document.createElement('div'); g.style.cssText = 'display:grid;grid-template-columns:repeat(2,64px);gap:8px;pointer-events:auto'; this.touchPad.append(g); return g; };
      const pad = (parent, label, code, tap) => {
        const b = document.createElement('button');
        b.type = 'button'; b.textContent = label;
        b.style.cssText = 'height:56px;border-radius:14px;border:2px solid #fff;background:#000a;color:#fff;font:700 15px system-ui;touch-action:none;user-select:none;-webkit-user-select:none';
        if (tap) b.onclick = tap;
        else {
          const up = () => this.keys.delete(code);
          b.onpointerdown = e => { e.preventDefault(); this.keys.add(code); b.setPointerCapture?.(e.pointerId); };
          b.onpointerup = b.onpointercancel = b.onlostpointercapture = up;
        }
        parent.append(b);
      };
      const left = group(), right = group();
      pad(left, '◀', 'KeyA'); pad(left, '▶', 'KeyD'); pad(left, 'Faster', 'KeyW'); pad(left, 'Slower', 'KeyS');
      pad(right, 'Up', 'Space'); pad(right, 'Down', 'ShiftLeft');
      pad(right, 'View', null, () => { if (this.state && this.state !== 'eject') this.outside = !this.outside; });
    }
    addEventListener('keyup', e => this.keys.delete(e.code));
    addEventListener('keydown', e => {
      this.keys.add(e.code);
      if (this.state && ['Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
      if (e.repeat || ignoreKey(roam, e)) return; // not behind the City menu, the map or the phone, nor while typing
      if (e.code === 'KeyK' && this.state === 'eject') this.deploy();
      if (e.code === 'KeyL' && this.state && this.state !== 'eject') this.outside = !this.outside;
      if (!this.state && this.near && e.code === 'KeyE') this.board();
      else if (this.state === 'ready' && e.code === 'Space') { e.preventDefault(); this.start(); }
      else if (e.code === 'KeyJ' && (this.state === 'fly' || this.state === 'orbit')) this.eject();
    });
    // In the capsule the keys fly the Starship: the game behind must not also jump, use a door or a car on the ground
    // under the craft (E), tip (J), pick a weapon or flash the lamps. Menu keys and browser shortcuts still get through.
    addEventListener('keydown', e => {
      if (!this.state || this.hidden || e.metaKey || e.ctrlKey || e.altKey || GAME_KEYS.test(e.code) || ignoreKey(roam, e)) return;
      e.preventDefault();
    }, true);
    setInterval(() => {
      const p = roam.player;
      this.near = !!extras.rocket && p.mode === 'foot' && Math.hypot(p.x - pad[0], p.z - pad[1]) < 11
        && ![...roam.vehicles.values()].some(v => Math.hypot(v.x - p.x, v.z - p.z) < 4.5);
      show(this.boardBtn, this.near && !this.state && !screenBusy(roam));
    }, 200);
  }

  board() {
    this.state = 'ready'; this.t = 0; this.alt = 0; this.vel = 0; this.speed = 0; this.outside = false; this.open = false;
    this.x = this.pad[0]; this.z = this.pad[1]; this.heading = Math.PI / 2;
    this.roam.wantLock = false; this.roam.input.unlock();
    this.base = this.extras.rocket.position.y;
    this.far = this.roam.camera.far; this.roam.camera.far = 30000; this.roam.camera.updateProjectionMatrix();
    for (const e of [this.canvas, this.launchBtn, this.exitBtn]) e.style.display = 'block';
    this.roam.hud.visible = false; // the minimap and cash otherwise show through the cockpit windows (the menu still opens)
    if (this.roam.touch) this.roam.touch.visible = false; // the Starship's own pad flies it, not the walking stick
  }

  start() {
    if (this.state !== 'ready') return;
    this.state = 'count'; this.t = 10; this.launchBtn.style.display = 'none';
    // Engine rumble: looped noise through a low-pass filter, into the game's master gain so the Sound switch
    // (audio.js) silences it too.
    const sound = this.roam.game?.sound, master = sound?.ctx && sound.master;
    const ctx = master ? sound.ctx : (this.audio = new AudioContext());
    const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0, last = 0; i < d.length; i++) d[i] = last = (last + .03 * (Math.random() * 2 - 1)) / 1.03;
    const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    const low = ctx.createBiquadFilter(); low.type = 'lowpass'; low.frequency.value = 420;
    this.gain = ctx.createGain(); this.gain.gain.value = 0;
    src.connect(low).connect(this.gain).connect(master || ctx.destination); src.start();
    this.rumble = src;
  }

  // A plain capsule with three parachutes; exotics/dragon.glb replaces the capsule if present.
  capsule() {
    if (this.pod) return this.pod;
    const pod = this.pod = new THREE.Group(), body = new THREE.Group(), chutes = this.chutes = new THREE.Group();
    const part = (geo, colour, y, to = body) => { const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: colour, side: THREE.DoubleSide })); m.position.y = y; to.add(m); return m; };
    part(new THREE.CylinderGeometry(1.1, 2, 2.6, 32), 0xf2f4f6, 1.6);
    part(new THREE.SphereGeometry(1.1, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), 0xf2f4f6, 2.9);
    part(new THREE.CylinderGeometry(2, 1.7, .4, 32), 0x1b1d21, .2);
    for (let i = 0; i < 4; i++) part(new THREE.CircleGeometry(.22, 16), 0x10161f, 1.8).position.set(Math.sin(i * .5 - .75) * 1.68, 1.8, Math.cos(i * .5 - .75) * 1.68);
    for (let i = 0; i < 3; i++) {
      const a = i * Math.PI * 2 / 3, x = Math.sin(a) * 5, z = Math.cos(a) * 5;
      part(new THREE.SphereGeometry(4.2, 24, 8, 0, Math.PI * 2, 0, Math.PI / 2.4), i ? 0xff6a00 : 0xf4f4f4, 13, chutes).position.set(x, 13, z);
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 3.5, 0), new THREE.Vector3(x, 15, z)]), new THREE.LineBasicMaterial({ color: 0x333333 }));
      chutes.add(line);
    }
    pod.add(body, chutes);
    new GLTFLoader().load(EXOTICS_BASE + 'dragon.glb', ({ scene }) => {
      const box = new THREE.Box3().setFromObject(scene), size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3()), k = 4 / Math.max(size.x, size.z);
      scene.scale.setScalar(k); scene.position.set(-mid.x * k, -box.min.y * k, -mid.z * k);
      body.clear(); body.add(scene);
    }, undefined, () => {});
    this.extras.rocket.parent.add(pod);
    return pod;
  }

  eject() {
    this.state = 'eject'; this.t = 0; this.open = false;
    this.vel = -Math.max(0, this.vel) * .02;
    this.alt = Math.max(150, Math.min(this.alt + 30, 6000));
    this.capsule().visible = true;
    this.ejectBtn.style.display = 'none';
    if (this.gain) this.gain.gain.value = .2;
  }

  deploy() {
    if (this.state !== 'eject' || this.open) return;
    this.open = true; this.chuteBtn.style.display = 'none';
  }

  axis(plus, minus) { return (plus.some(k => this.keys.has(k)) ? 1 : 0) - (minus.some(k => this.keys.has(k)) ? 1 : 0); }

  // Carry the player under the craft so the city loads wherever it flies.
  follow() {
    const b = this.roam.world.course.bounds;
    this.x = clamp(this.x, b.minX + 5, b.maxX - 5); this.z = clamp(this.z, b.minZ + 5, b.maxZ - 5);
    const y = this.roam.world.heightAt(this.x, this.z);
    Object.assign(this.roam.avatar, { x: this.x, z: this.z, y, stuck: false });
    Object.assign(this.roam.player, { x: this.x, z: this.z, y });
    return y;
  }

  /** Show or hide the cockpit screen and its buttons (frame() shows the eject, parachute and help as they apply). */
  cockpit(on) {
    show(this.canvas, on);
    show(this.exitBtn, on);
    show(this.launchBtn, on && this.state === 'ready');
    show(this.touchPad, on && ['fly', 'orbit', 'eject'].includes(this.state), 'flex');
    if (!on) for (const e of [this.ejectBtn, this.chuteBtn, this.help]) show(e, false);
  }

  leave() {
    this.state = null;
    if (this.pod) this.pod.visible = false;
    this.ejectBtn.style.display = 'none';
    this.rumble?.stop(); this.rumble = null;
    this.audio?.close(); this.audio = null;
    this.extras.rocket.position.set(this.pad[0], this.base, this.pad[1]);
    this.extras.rocket.rotation.set(0, 0, 0);
    this.chuteBtn.style.display = this.help.style.display = 'none';
    show(this.touchPad, false);
    this.keys.clear();
    this.roam.camera.far = this.far; this.roam.camera.updateProjectionMatrix();
    this.roam.cam.fresh = true;
    for (const e of [this.canvas, this.launchBtn, this.exitBtn]) e.style.display = 'none';
    this.roam.hud.visible = true;
    if (this.roam.touch) this.roam.touch.visible = true;
  }

  // Called by the game in place of its own camera. Returns true while flying.
  frame(dt) {
    if (!this.state) return false;
    // Paused or a menu in front: the flight waits with the game and the cockpit steps aside, so the menu is
    // visible and clickable (the cockpit canvas covers the whole screen above the HUD). With the phone out
    // the flight carries on behind it.
    this.hidden = screenBusy(this.roam);
    this.cockpit(!this.hidden);
    if (menuOpen(this.roam)) {
      if (this.gain) this.gain.gain.value = 0; // the engines go quiet with the rest of the game
      return true;
    }
    this.roam.input.keys.clear();
    dt = Math.min(dt, .1);
    if (this.state === 'count') {
      this.t -= dt;
      this.gain.gain.value = this.t < 3 ? (3 - this.t) * .5 : 0;
      if (this.t <= 0) { this.state = 'fly'; this.t = 0; }
    }
    const turn = this.axis(['KeyD', 'ArrowRight'], ['KeyA', 'ArrowLeft']);
    show(this.ejectBtn, !this.hidden && (this.state === 'fly' || this.state === 'orbit'));
    show(this.help, !this.hidden);
    this.help.textContent = this.touch ? (this.state === 'eject' ? 'Up slows the fall · Down dives\n◀ ▶ steer · Faster / Slower' : 'Up climb · Down descend\n◀ ▶ turn · Faster / Slower')
      : this.state === 'eject' ? 'Space thrusters (slow the fall)   Shift down\nW forward   S brake   A/D steer   K parachutes'
      : 'Space climb   Shift descend   W/S speed   A/D turn\nJ eject Dragon   L outside view';
    if (this.state === 'eject') return this.descend(dt, turn);
    if (this.state === 'fly' || this.state === 'orbit') {
      this.t += dt;
      const lift = this.axis(['Space'], ['ShiftLeft', 'ShiftRight']);
      // Climb or sink while a key is held; let go and the engines hold you there.
      const want = this.t < 4 ? 30 : lift * Math.max(60, this.alt * .35);
      this.vel += (want - this.vel) * Math.min(1, dt * 1.5);
      this.alt = clamp(this.alt + this.vel * dt, 0, 250000);
      this.speed = clamp(this.speed + this.axis(['KeyW', 'ArrowUp'], ['KeyS', 'ArrowDown']) * 80 * dt, 0, 400);
      this.heading += turn * 1.1 * dt;
      this.x += Math.sin(this.heading) * this.speed * dt;
      this.z -= Math.cos(this.heading) * this.speed * dt;
      this.state = this.alt > 120000 ? 'orbit' : 'fly';
      this.gain.gain.value = this.state === 'orbit' ? 0 : lift > 0 ? 1.5 : .7;
      if (this.alt <= 0 && this.t > 4 && this.vel < -25) { this.roam.hud.toast('Hard landing!'); this.vel = 0; }
    }
    const ground = this.follow(), height = Math.min(this.alt, 4000), y = ground + height;
    const rocket = this.extras.rocket;
    rocket.position.set(this.x, y, this.z);
    rocket.rotation.set(0, -this.heading, 0);
    rocket.rotateX(-this.speed / 400 * .9);
    const shake = this.state === 'fly' ? (this.t < 8 ? .35 : .08) : this.state === 'count' && this.t < 3 ? .12 : 0;
    const j = () => (Math.random() - .5) * shake;
    const cam = this.roam.camera, fx = Math.sin(this.heading), fz = -Math.cos(this.heading);
    cam.up.set(0, 1, 0);
    if (this.outside) {
      cam.position.set(this.x - fx * 110 + j(), y + 55, this.z - fz * 110 + j());
      cam.lookAt(this.x, y + 30, this.z);
    } else {
      cam.position.set(this.x + fx * 6 + j(), y + 62 + j(), this.z + fz * 6 + j());
      cam.lookAt(this.x + fx * 100, y + 48 - height * .05, this.z + fz * 100);
    }
    this.roam.setRoamFov(72);
    this.draw(shake);
    return true;
  }

  // You fly the capsule down. Parachutes are yours to open; forget them and you hit hard.
  descend(dt, turn) {
    this.t += dt;
    // Thrusters: Space brakes the fall (and can lift you), Shift drives you down.
    const thrust = this.axis(['Space'], ['ShiftLeft', 'ShiftRight']);
    if (thrust > 0) this.vel = Math.min(12, this.vel + 35 * dt);
    else if (thrust < 0) this.vel = Math.max(this.vel - 30 * dt, -120);
    else if (this.open) this.vel += (-9 - this.vel) * Math.min(1, dt * 2);
    else this.vel = Math.max(this.vel - 9.8 * dt, -120);
    this.alt = Math.max(0, this.alt + this.vel * dt);
    this.speed = clamp(this.speed + this.axis(['KeyW', 'ArrowUp'], ['KeyS', 'ArrowDown']) * 25 * dt, 0, this.open ? 30 : 90);
    this.heading += turn * 1.2 * dt;
    this.x += Math.sin(this.heading) * this.speed * dt;
    this.z -= Math.cos(this.heading) * this.speed * dt;
    const y = this.follow() + this.alt;
    // The empty rocket flies itself back to the pad.
    this.extras.rocket.position.set(this.pad[0], this.base, this.pad[1]);
    this.extras.rocket.rotation.set(0, 0, 0);
    this.pod.position.set(this.x, y, this.z);
    this.pod.rotation.set(0, -this.heading, this.open ? Math.sin(this.t * 1.3) * .08 : Math.sin(this.t * 6) * .12);
    this.chutes.visible = this.open && this.alt > .5;
    show(this.chuteBtn, !this.open && !this.hidden);
    if (this.gain) this.gain.gain.value = thrust > 0 ? .9 : this.open ? .05 : .4;
    const cam = this.roam.camera, fx = Math.sin(this.heading), fz = -Math.cos(this.heading);
    cam.position.set(this.x - fx * 30, y + 12, this.z - fz * 30);
    cam.lookAt(this.x, y + 6, this.z);
    this.roam.setRoamFov(60);
    this.canvas.width = innerWidth; this.canvas.height = innerHeight;
    const g = this.canvas.getContext('2d');
    g.fillStyle = '#fff'; g.font = '700 22px ui-monospace,monospace'; g.textAlign = 'center'; g.shadowColor = '#000'; g.shadowBlur = 6;
    g.fillText(`DRAGON ${this.open ? 'CHUTES OPEN' : 'FALLING'} · ${Math.round(this.alt).toLocaleString()} m · ${Math.round(-this.vel * 2.23694)} mph`, innerWidth / 2, 110);
    if (this.alt <= 0) {
      const hard = -this.vel > 25, x = this.x, z = this.z, heading = this.heading;
      this.leave();
      this.roam.teleport(x, z, heading);
      this.roam.hud.toast(hard ? 'SPLAT. Open the parachutes next time.' : 'Touchdown.', hard ? undefined : 'good');
    }
    return true;
  }

  draw(shake) {
    const c = this.canvas, W = c.width = innerWidth, H = c.height = innerHeight, g = c.getContext('2d');
    if (this.outside) return;
    // Sky fades to space, then the Earth curves away below.
    const space = clamp((this.alt - 3000) / 30000, 0, 1);
    g.globalAlpha = space;
    g.fillStyle = '#01030a'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#fff';
    for (const [x, y, r] of STARS) g.fillRect((x * W + (this.state === 'orbit' ? this.t * 4 : 0)) % W, y * H, r, r);
    const R = W * 1.1, ey = H * .5 + R + clamp(1 - this.alt / 200000, 0, 1) * H * .3;
    const earth = g.createRadialGradient(W / 2, ey, R * .9, W / 2, ey, R * 1.03);
    earth.addColorStop(0, '#0b3a7a'); earth.addColorStop(.93, '#2f86d6'); earth.addColorStop(.975, '#9fd8ff'); earth.addColorStop(1, '#9fd8ff00');
    g.fillStyle = earth; g.beginPath(); g.arc(W / 2, ey, R * 1.03, 0, 7); g.fill();
    g.globalAlpha = 1;
    // Cabin shell with windows cut out.
    const box = (x, y, w, h, r) => g.roundRect(x * W, y * H, w * W, h * H, r);
    // A phone held upright: shorter windows, the screens raised clear of the flight buttons and smaller type.
    const tall = H > W * 1.2;
    const windows = tall ? [[.05, .08, .2, .27, 36], [.29, .05, .42, .3, 44], [.75, .08, .2, .27, 36]]
      : [[.05, .08, .2, .42, 60], [.29, .05, .42, .44, 70], [.75, .08, .2, .42, 60]];
    g.save(); g.translate((Math.random() - .5) * shake * 30, (Math.random() - .5) * shake * 30);
    const wall = g.createLinearGradient(0, 0, 0, H); wall.addColorStop(0, '#d9dde2'); wall.addColorStop(1, '#8f969f');
    g.fillStyle = wall; g.beginPath(); g.rect(-40, -40, W + 80, H + 80);
    for (const w of windows) box(...w);
    g.fill('evenodd');
    g.lineWidth = 12; g.strokeStyle = '#2a2f36';
    for (const w of windows) { g.beginPath(); box(...w); g.stroke(); }
    // Three touchscreens.
    if (tall) g.translate(0, -.18 * H);
    g.fillStyle = '#15181d'; g.beginPath(); box(.08, .55, .84, .34, 26); g.fill();
    g.fillStyle = '#05101c'; g.beginPath(); box(.1, .575, .25, .29, 10); box(.375, .575, .25, .29, 10); box(.65, .575, .25, .29, 10); g.fill();
    const px = Math.max(tall ? 8 : 11, Math.min(H / 48, W / 60));
    const text = (s, x, y, size = 1, colour = '#7fd6ff', align = 'center') => { g.fillStyle = colour; g.font = `600 ${px * size}px ui-monospace,monospace`; g.textAlign = align; g.fillText(s, x * W, y * H); };
    const stage = this.state === 'ready' ? 'PRELAUNCH' : this.state === 'count' ? 'TERMINAL COUNT' : this.state === 'orbit' ? 'ORBIT' : this.t < 40 ? 'ASCENT' : 'UPPER STAGE';
    text('ALTITUDE', .225, .62); text((this.alt / 1000).toFixed(1) + ' km', .225, .71, 2.4, '#fff');
    text('VELOCITY', .225, .77); text(Math.round(Math.hypot(this.vel, this.speed) * 2.23694).toLocaleString() + ' mph', .225, .83, 1.6, '#fff');
    text(stage, .5, .62);
    text(this.state === 'count' ? 'T-' + Math.ceil(this.t) : this.state === 'ready' ? 'READY' : 'T+' + Math.floor(this.t) + 's', .5, .74, 3, this.state === 'count' && this.t < 4 ? '#ffb020' : '#fff');
    g.strokeStyle = '#2b7fb8'; g.lineWidth = 2; g.beginPath(); g.moveTo(.4 * W, .84 * H); g.quadraticCurveTo(.47 * W, .77 * H, .6 * W, .78 * H); g.stroke();
    const k = clamp(this.alt / 200000, 0, 1);
    g.fillStyle = '#ffb020'; g.beginPath(); g.arc((.4 + .2 * k) * W, (.84 - .06 * Math.sqrt(k)) * H, 6, 0, 7); g.fill();
    text('SYSTEMS', .775, .62);
    (W < 500 ? ['CABIN', 'LIFE SPT', 'ENGINES', 'NAV'] : ['CABIN PRESSURE', 'LIFE SUPPORT', 'ENGINES', 'NAVIGATION']).forEach((n, i) => {
      text(n, .665, .675 + i * .05, .85, '#cfe6f5', 'left');
      text(n === 'ENGINES' ? (this.state === 'fly' ? 'BURN' : 'IDLE') : W < 500 ? 'OK' : 'NOMINAL', .885, .675 + i * .05, .85, '#54e08a', 'right');
    });
    g.restore();
  }
}
