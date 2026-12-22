// The round: players, carts, shots, scoring, cameras and network sync.
import * as THREE from 'three';
import { SURFACE, SURFACE_NAMES, YARD, graphicsQuality, saveGraphicsQuality } from './config.js';
import { BallSim, BALL } from './physics.js';
import { CLUBS, launchFor, suggestClub, powerForCarry, puttPower, fullCarry } from './clubs.js';
import { newRound, recordStroke, nextToPlay, scoreName, totals, roundLength } from './rules.js';
import { compactRound, restoreRound, roundFromRoom, advanceRound, cleanLaunch, cleanGolferRow } from './roundsync.js';
import { newCart, settle, cartStep, nearestPath, routeTo, followRoute, isBlocked, cartCanPullForward } from './cartmodel.js';
import { RoomSession, LocalSession, roomUrl, newKey, inviteLink } from './net.js';
import { makeBall, makeGolfer, makeCart, makeAimGuide, makeBeacon, makeLabel, makeSlopeGrid } from './actors.js';
import { GameCamera } from './camera.js';
import { createMeter, advanceMeter, tapMeter } from './swing-meter.js';
import { padMenuButtons } from './input.js';
import { COUNTRY_CLUB, golfWorld, teeSet } from './golf-courses.js';
import { practiceCourse } from './golf-practice.js';
import { GOLF_STAGE } from './golf-presence.js';
import { practiceShotFeedback, shotFeedback } from './shot-feedback.js';

const PALETTE = ['#ee6570', '#5aa9e6', '#f2c14e', '#7fd08a'];
const TEE_NAMES = ['Gold', 'Black'];
const PLAY_RADIUS = 32;
const WALK_RADIUS = 45;
const TEE_SPACING = 1.35;
const PUTTER = CLUBS.findIndex((c) => c.id === 'PT');
const yards = (m) => Math.round(m / YARD);
const dirOf = (a) => [Math.sin(a), -Math.cos(a)];
const puttPaceDistance = (d) => d + Math.min(0.35, Math.max(0.08, d * 0.20));
const headingTo = (from, to) => Math.atan2(to[0] - from[0], -(to[1] - from[1]));

function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const store = {
  get(key, fallback) {
    try { const v = localStorage.getItem(`golf.${key}`); return v == null ? fallback : JSON.parse(v); } catch { return fallback; }
  },
  set(key, value) { try { localStorage.setItem(`golf.${key}`, JSON.stringify(value)); } catch { /* private mode */ } },
};

/** A browser that used the old separate city mute (cta.mute) keeps its choice, once, as the game's sound setting. */
export function migrateMute() {
  try {
    const old = localStorage.getItem('cta.mute');
    if (old == null) return;
    if (old === '1') store.set('sound', false);
    localStorage.removeItem('cta.mute');
  } catch { /* private mode */ }
}

export class Game {
  /**
   * @param {object} deps
   * @param {{onExit: (message?: string) => void}} [deps.embedded] when the golf round is part of
   *   the free-roam game: no menu of its own; call begin() to start a round and onExit fires when
   *   the round is left or finished.
   */
  constructor({ world, scene, camera, scenery, hud, input, sound, tier, embedded = null }) {
    Object.assign(this, { world, scene, scenery, hud, input, sound, tier, embedded });
    this.atlasWorld = world;
    this.courseId = COUNTRY_CLUB;
    this.cam = new GameCamera(camera, world);
    this.camera = camera;
    this.players = new Map();
    this.observers = new Map();
    this.session = null;
    this.round = null;
    this.time = 0;
    this.meter = createMeter();
    migrateMute();
    this.settings = { sound: store.get('sound', true), skipDrive: store.get('skipDrive', false) };
    this.sound.setEnabled(this.settings.sound);
    this.guide = makeAimGuide(world);
    this.guide.setVisible(false);
    this.beacon = makeBeacon(0xffe36b);
    this.beacon.setVisible(false);
    this.slopes = makeSlopeGrid(world);
    scene.add(this.guide.group, this.beacon.group, this.slopes.group);
    this.orbit = { yaw: 0, pitch: 0.32, idle: 0 };
    this.highView = false;
    this.wind = [0, 0];
    this.slow = 0;
    this.bind();
    this.idleCamera();
    if (!embedded) this.showMenu();
  }

  /** True while a round is being played. */
  get active() { return !!this.round; }

  // ---------- menus ----------

  showMenu(error) {
    if (this.embedded) { this.hud.setMode('none'); this.embedded.onExit(error); return; }
    const room = new URLSearchParams(location.search).get('room');
    this.hud.setMode('none');
    this.hud.showMenu({ name: store.get('name', ''), room, error, credits: this.world.course.credits });
  }

  bind() {
    const { hud, input } = this;
    input.scorecardAvailable = () => Boolean(this.round && !this.practice);
    const unlock = () => this.sound.unlock();
    addEventListener('pointerdown', unlock, { passive: true });
    addEventListener('pointerup', unlock, { passive: true }); // for a finger, browsers count the lift as the tap
    addEventListener('keydown', unlock);
    hud.on('playSolo', (o) => { store.set('name', o.name); this.begin(new LocalSession([{ id: 'p1', name: o.name, color: PALETTE[0] }]), o.holes, Date.now() >>> 0); });
    hud.on('playLocal', (o) => {
      store.set('name', o.name);
      const list = o.names.slice(0, 4).map((name, i) => ({ id: `p${i + 1}`, name, color: PALETTE[i] }));
      this.begin(new LocalSession(list), o.holes, Date.now() >>> 0);
    });
    hud.on('createRoom', (o) => this.connect(o, null));
    hud.on('joinRoom', (o) => (o.code.length === 4 ? this.connect(o, o.code) : this.showMenu('Enter the four-letter room code.')));
    hud.on('startRoom', () => {
      if (!this.session?.isHost) return;
      const settings = { holes: this.lobbyHoles, seed: (Math.random() * 2 ** 31) >>> 0 };
      this.session.send('start', { settings });
      this.begin(this.session, settings.holes, settings.seed);
    });
    hud.on('leave', () => this.leave());
    hud.on('menu', () => this.togglePause());
    hud.on('resume', () => hud.closeOverlay());
    hud.on('card', () => this.openScorecard());
    hud.on('closeCard', () => hud.closeOverlay());
    hud.on('nextHole', () => this.requestNextHole());
    hud.on('again', () => this.leave(true));
    hud.on('setting', ({ key, value }) => {
      if (key === 'quality') { saveGraphicsQuality(value); return; }
      if (key === 'sound') { this.setSound(value); return; }
      this.settings[key] = value;
      store.set(key, value);
    });
    hud.on('swing', time => this.tap(time));
    addEventListener('blur', () => this.cancelSwing());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.cancelSwing(); });
    hud.on('clubPrev', () => this.changeClub(-1));
    hud.on('clubNext', () => this.changeClub(1));
    hud.on('view', () => { this.highView = !this.highView; });
    hud.on('cancel', () => this.backToCart());
    hud.on('playShot', () => this.playShot());
    hud.on('auto', () => this.toggleAuto());
    hud.on('resetCart', () => this.resetCart());
    input.on('action', time => { if (hud.overlayOpen) return; const p = this.me; if (p?.mode === 'cart') this.playShot(); else this.tap(time); });
    input.on('enter', () => { if (!hud.overlayOpen && this.me?.mode === 'cart') this.playShot(); });
    input.on('up', () => { if (this.me?.mode === 'address' && this.meter.phase === 0) this.changeClub(-1); });
    input.on('down', () => { if (this.me?.mode === 'address' && this.meter.phase === 0) this.changeClub(1); });
    input.on('clubPrev', () => this.changeClub(-1));
    input.on('clubNext', () => this.changeClub(1));
    input.on('view', () => { this.highView = !this.highView; });
    input.on('cancel', () => this.backToCart());
    input.on('auto', () => this.toggleAuto());
    input.on('reset', () => this.resetCart());
    input.on('map', () => { if (this.round && !hud.overlayOpen) hud.toggleMap(); });
    input.on('card', () => (hud.overlayOpen ? hud.closeOverlay() : this.openScorecard()));
    input.on('menu', () => this.togglePause());
    // Closing or reloading the page keeps the seat (the server holds it for ten minutes); only the
    // Leave button gives it up.
  }

  handlePad(pressed) {
    if (this.hud.overlayOpen) {
      if (pressed.has('b') || pressed.has('start') || (pressed.has('back') && this.hud.overlay.querySelector('.card'))) this.hud.closeOverlay();
      else padMenuButtons(this.hud.overlay, pressed);
    } else if (pressed.has('start')) this.togglePause();
    else if (pressed.has('back')) this.openScorecard();
    else if (this.me?.mode === 'cart') {
      if (pressed.has('a') || pressed.has('y')) this.playShot();
      else if (pressed.has('x')) this.toggleAuto();
    } else if (this.me?.mode === 'address') {
      if (pressed.has('a')) this.tap();
      else if (pressed.has('b')) this.backToCart();
      else if (pressed.has('lb') || pressed.has('rb')) this.changeClub(pressed.has('lb') ? -1 : 1);
    }
  }

  /** The game's one sound switch: golf and city menus both use it, and it is remembered (golf.sound). */
  setSound(on) {
    this.settings.sound = !!on;
    store.set('sound', !!on);
    this.sound.setEnabled(!!on);
  }

  togglePause() {
    if (!this.round) return;
    if (this.hud.overlayOpen) { this.hud.closeOverlay(); return; }
    this.cancelSwing();
    this.hud.showPause({ quality: graphicsQuality(this.tier), sound: this.settings.sound, skipDrive: this.settings.skipDrive,
      online: this.online, embedded: !!this.embedded, practice: !!this.practice });
  }

  async connect(o, code) {
    store.set('name', o.name);
    let key = store.get('key', null);
    if (!key) { key = newKey(); store.set('key', key); }
    try {
      const url = roomUrl();
      this.session = code ? await RoomSession.join(url, code, { name: o.name, key }) : await RoomSession.create(url, { name: o.name, key });
    } catch (err) {
      const why = { 'no-room': 'No room with that code.', full: 'That room is full.', 'too-many-rooms': 'The server is busy. Try again shortly.' }[err.reason]
        ?? 'Could not reach the game server. Check your connection and try again.';
      this.showMenu(why);
      return;
    }
    this.lobbyHoles = o.holes;
    const s = this.session;
    s.on('players', () => (this.round ? this.syncPlayers() : this.showLobby()));
    s.on('start', (m) => { if (!this.round && m.from === s.host && m.settings) this.begin(s, roundLength(m.settings.holes), Number(m.settings.seed) || 0); });
    s.on('pos', (m) => this.onRemotePos(m));
    s.on('shot', (m) => this.onRemoteShot(m));
    s.on('rest', (m) => this.onRemoteRest(m));
    s.on('state', (m) => this.onRemoteRoundState(m));
    s.on('hole', (m) => { if (m.from === s.host) this.gotoHole(m.index); });
    s.on('reconnecting', () => this.hud.toast('Connection lost. Reconnecting…', 'bad'));
    s.on('reconnected', () => { this.hud.toast('Back online', 'good'); this.restoreSnapshot(true); });
    s.on('closed', () => { if (this.session === s) { this.endRound(); this.showMenu('Disconnected from the room.'); } });
    const u = new URL(location.href);
    u.searchParams.set('room', s.code);
    history.replaceState(null, '', u.pathname + u.search);
    if (s.started && s.settings) { this.begin(s, roundLength(s.settings.holes), Number(s.settings.seed) || 0); this.restoreSnapshot(false); } else this.showLobby();
  }

  showLobby() {
    const s = this.session;
    this.hud.showLobby({ code: s.code, link: inviteLink(s.code), isHost: s.isHost, holes: s.settings?.holes ?? this.lobbyHoles,
      players: s.players.map((p) => ({ ...p, me: p.id === s.me, host: p.id === s.host })) });
  }

  leave(backToClubhouse = false) {
    const tee = backToClubhouse ? this.round?.list[0]?.tee : null;
    const { start, spawn } = this.world.course;
    const clubhouse = start ?? (this.courseId === COUNTRY_CLUB ? spawn?.pos : null);
    this.lastSpot = this.practice?.returnSpot ?? (tee && clubhouse ? [...clubhouse, headingTo(clubhouse, tee)] : this.whereAmI());
    this.session?.leave?.();
    this.endRound();
    if (!this.embedded) {
      const u = new URL(location.href);
      u.searchParams.delete('room');
      history.replaceState(null, '', u.pathname + u.search);
    }
    this.showMenu();
  }

  endRound() {
    for (const p of this.players.values()) this.removeActors(p);
    this.players.clear();
    this.round = null;
    this.session = null;
    this.practice = null;
    this.world = this.atlasWorld;
    this.courseId = COUNTRY_CLUB;
    this.cardShownFor = undefined;
    this.roundToken = (this.roundToken ?? 0) + 1;
    this.guide.setVisible(false);
    this.slopes.hide();
    this.beacon.setVisible(false);
    this.sound.cart(0);
    this.hud.closeOverlay();
    this.hud.clearToasts();
    this.hud.setPractice(null);
    this.hud.setMode('none');
    this.idleCamera();
  }

  // ---------- players ----------

  /** Where the local player is standing or parked right now: [x, z, heading], or null. */
  whereAmI() {
    const p = this.me;
    if (!p) return null;
    if (p.mode === 'cart' || p.mode === 'done') return [p.cart.x, p.cart.z, p.cart.heading];
    const at = p.stance ?? p.ballPos;
    return [at[0], at[2], p.aim];
  }

  get me() { return this.players.get(this.session?.me); }

  /** Any session shared with other people (a room or a match inside one), as opposed to one device. */
  get online() { return !!this.session && !(this.session instanceof LocalSession); }

  addPlayer(info, index) {
    const color = info.color || PALETTE[index % 4];
    const three = new THREE.Color(color);
    const p = {
      id: info.id, name: info.name, color, connected: info.connected !== false, teeRow: Math.floor(index / 2),
      cart: newCart([0, 0], 0), cartMesh: makeCart(three), golfer: makeGolfer(three, this.world), ball: makeBall(), label: makeLabel(info.name, three),
      ballPos: [0, 0, 0], mode: 'cart', sim: null, aim: 0, club: 0, from: [0, 0], net: null, route: null, swing: 0, swingT: -1,
      shotContact: null, stance: null, remoteSwing: 0,
    };
    p.golfer.setVisible(false);
    this.scene.add(p.cartMesh.group, p.golfer.group, p.ball.group, p.label.sprite);
    this.players.set(p.id, p);
    return p;
  }

  removeActors(p) {
    this.removeSceneObjects([p.cartMesh.group, p.golfer.group, p.ball.group, p.label.sprite]);
  }

  removeSceneObjects(objects) {
    this.scene.remove(...objects);
    const geometries = new Set(), materials = new Set();
    for (const object of objects) object.traverse(part => {
      // Three.js shares the sprite quad across all name labels.
      if (part.geometry && !part.isSprite) geometries.add(part.geometry);
      if (part.material) materials.add(part.material);
    });
    for (const geometry of geometries) geometry.dispose();
    for (const material of materials) { material.map?.dispose(); material.dispose(); }
  }

  /** Use the same golfer rig for the nearby rounds seen from the city. */
  drawObservedGolfers(rows, time) {
    const dt = Number.isFinite(time - this.observerTime) ? Math.max(0, time - this.observerTime) : 1 / 60;
    this.observerTime = time;
    const ease = 1 - Math.exp(-18 * dt);
    for (const [id, viewer] of this.observers) {
      if (rows.some((row) => row.id === id)) continue;
      this.removeSceneObjects([viewer.group]);
      this.observers.delete(id);
    }
    for (const row of rows) {
      let viewer = this.observers.get(row.id);
      if (!viewer) {
        viewer = makeGolfer(new THREE.Color(row.color), this.atlasWorld);
        this.scene.add(viewer.group);
        this.observers.set(row.id, viewer);
      }
      viewer.setClub(CLUBS[row.club].id);
      viewer.place([row.x, row.y, row.z], row.heading);
      viewer.setSwing(THREE.MathUtils.lerp(viewer.swingPose, row.swing, ease));
      viewer.setVisible(true);
    }
  }

  /** Bring the set of players in line with the room after someone joins, leaves or reconnects. */
  syncPlayers() {
    const s = this.session;
    const ids = new Set(s.players.map((x) => x.id));
    s.players.forEach((info, i) => {
      let p = this.players.get(info.id);
      if (!p) {
        p = this.addPlayer(info, i);
        if (!this.round.players.some((x) => x.id === p.id)) {
          this.round.players.push({ id: p.id, name: p.name });
          this.round.cards[p.id] = this.round.list.map(() => null);
          this.round.current[p.id] = { strokes: 0, lie: this.hole.tee.slice(), holed: false, pickedUp: false };
        }
        this.placeAtTee(p, this.players.size - 1);
        this.hud.toast(`${p.name} joined`);
      }
      p.connected = info.connected !== false;
    });
    for (const [id, p] of this.players) {
      if (ids.has(id)) continue;
      this.removeActors(p);
      this.players.delete(id);
      this.round.players = this.round.players.filter((x) => x.id !== id);
      this.hud.toast(`${p.name} left`);
    }
    // The host may have changed: if the hole is already over, redraw its card so the new host
    // gets the Next hole button.
    if (this.checkHoleDone() && this.hud.overlayOpen) this.showHoleCard();
    this.refreshPlayers();
  }

  // ---------- round flow ----------

  begin(session, holes, seed, courseId = COUNTRY_CLUB, teeId, practice = null) {
    const world = golfWorld(this.atlasWorld, courseId);
    if (!world || (practice && !(session instanceof LocalSession))) return false;
    this.endRoundKeepSession(session);
    this.world = world;
    this.courseId = courseId;
    this.roundTee = teeSet(world.course, teeId);
    this.practice = practice && { ...practice, shots: 0 };
    this.cardShownFor = undefined;
    this.roundToken = (this.roundToken ?? 0) + 1;
    const list = session.players;
    this.seed = seed >>> 0;
    const course = practice ? practiceCourse(practice) : world.course;
    this.round = newRound({ players: list.map((p) => ({ id: p.id, name: p.name })), holes, course, teeId: this.roundTee?.id });
    list.forEach((info, i) => this.addPlayer(info, i));
    this.hud.closeOverlay();
    this.hud.clearToasts();
    this.hud.setPractice(practice);
    if (practice) {
      this.setHoleWind(0);
      this.hud.setPlayers([]);
      this.hud.setStrokes('Ball 1');
      this.setBall(this.me, this.hole.tee);
      this.toAddress(this.me);
    } else this.setHole(0, true);
    return true;
  }

  endRoundKeepSession(session) {
    for (const p of this.players.values()) this.removeActors(p);
    this.players.clear();
    this.session = session;
  }

  get hole() { return this.round.list[this.round.holeIndex]; }

  setHoleWind(index) {
    const rng = seeded(this.seed + index * 7919);
    const speed = rng() ** 1.6 * 6.2;
    const dir = rng() * Math.PI * 2;
    this.wind = [Math.sin(dir) * speed, -Math.cos(dir) * speed];
    this.scenery.setWind?.(this.wind);
  }

  setHole(index, first = false) {
    const r = this.round;
    r.holeIndex = index;
    const hole = this.hole;
    this.scenery.setPins(hole.loop, this.courseId);
    this.setHoleWind(index);
    this.spreadTeeLies();
    let i = 0;
    for (const p of this.players.values()) {
      const cur = r.current[p.id];
      this.setBall(p, cur.lie);
      p.sim = null;
      p.shotContact = null;
      p.stance = null;
      p.net = null;
      p.remoteSwing = 0;
      p.swingT = -1;
      p.ball.clearTrail();
      p.golfer.setVisible(false);
      p.mode = cur.holed || cur.pickedUp ? 'done' : 'cart';
      if (first || this.settings.skipDrive || !this.isLocal(p)) this.placeAtTee(p, i);
      i += 1;
    }
    const tee = this.roundTee?.name ?? this.world.course.teeLabel ?? TEE_NAMES[hole.loop - 1];
    this.hud.setHole({ n: hole.n, par: hole.par, yards: hole.yards, tee: `${tee} tees`, hcp: hole.hcp });
    this.hud.toast(`Hole ${hole.n} · Par ${hole.par} · ${hole.yards} yd`);
    this.activate(this.online ? this.session.me : nextToPlay(r) ?? this.session.me);
    this.cam.cut();
  }

  spreadTeeLies() {
    if (!this.online || this.players.size < 2) return;
    const { tee, path, pin } = this.hole;
    const [dx, dz] = dirOf(headingTo(tee, path[1] ?? pin));
    const golfers = this.round.players.slice(0, 4);
    const places = (forward, lateral) => golfers.map((_, i) => {
      const side = (i % 2 ? 0.5 : -0.5) * TEE_SPACING + lateral;
      const along = forward - Math.floor(i / 2) * TEE_SPACING;
      return [tee[0] + dx * along - dz * side, tee[1] + dz * along + dx * side];
    });
    const valid = ([x, z]) => this.world.inBounds(x, z) && this.world.inProperty(x, z);
    // Nudge the formation onto the surveyed tee where the default back row reaches a turf edge.
    const surveyed = [[0, 0], [.30, 0], [-.30, 0], [.55, 0], [0, .25], [0, -.25], [.45, .25], [.45, -.25],
      [.70, .35], [.70, -.35]].map(([forward, lateral]) => places(forward, lateral))
      .find(lies => lies.every(lie => valid(lie) && this.world.surfaceAt(...lie) === SURFACE.TEE));
    const lies = surveyed ?? places(0, 0);
    for (const [i, { id }] of golfers.entries()) {
      const cur = this.round.current[id];
      if (!cur || cur.strokes || cur.holed || cur.pickedUp || cur.lie[0] !== tee[0] || cur.lie[1] !== tee[1]) continue;
      if (valid(lies[i])) cur.lie = lies[i];
    }
  }

  isLocal(p) { return !this.online || p.id === this.session.me; }

  /** In pass-and-play, hand the device to the player whose turn it is. */
  activate(id) {
    if (!this.online) this.session.setActive(id);
    const p = this.me;
    this.refreshPlayers();
    if (!p) return;
    this.meter.phase = 0;
    this.guide.setVisible(false);
    if (p.mode === 'done') { this.hud.setMode('wait'); return; }
    if (!this.online && this.players.size > 1) this.hud.toast(`${p.name} to play`);
    this.toCart(p);
  }

  placeAtTee(p, index) {
    const { tee, path, pin } = this.hole;
    const near = nearestPath(this.world, tee, 120) ?? tee;
    const away = headingTo(tee, near);
    const [fx, fz] = dirOf(away);
    const shoulder = [tee[0] + fx * 16, tee[1] + fz * 16];
    const target = path[1] ?? pin;
    const occupied = [...this.players.values()].filter(other => other !== p);
    let cart;
    // Prefer a bay beside the path, then search the drivable tee approach when the path lies farther out.
    search: for (const centre of [near, shoulder, tee]) {
      for (let ring = 0; ring < 8; ring++) {
        const d = 4 + ring * 2.2;
        for (let k = 0; k < 12; k++) {
          const a = away + (index - 1.5) * 0.9 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.5;
          const spot = [centre[0] + Math.sin(a) * d, centre[1] - Math.cos(a) * d];
          if (Math.hypot(spot[0] - tee[0], spot[1] - tee[1]) > PLAY_RADIUS - 2 || !this.world.inProperty(...spot)
            || occupied.some(other => Math.hypot(other.cart.x - spot[0], other.cart.z - spot[1]) <= 3.4)) continue;
          const towardsPlay = headingTo(spot, target);
          for (const offset of [0, .65, -.65, 1.3, -1.3, Math.PI]) {
            const heading = towardsPlay + offset;
            if (cartCanPullForward(this.world, ...spot, heading)) { cart = newCart(spot, heading); break search; }
          }
        }
      }
    }
    p.cart = cart ?? newCart(near, headingTo(near, target));
    settle(p.cart, this.world);
    p.route = null;
  }

  setBall(p, lie) {
    p.ballPos = [lie[0], this.world.heightAt(lie[0], lie[1]), lie[1]];
    p.ball.set(p.ballPos);
  }

  lieCode(p) {
    if (this.practice) return this.practice.kind === 'putting' ? SURFACE.GREEN : SURFACE.TEE;
    const cur = this.round.current[p.id];
    if (cur.strokes === 0 && Math.hypot(p.ballPos[0] - this.hole.tee[0], p.ballPos[2] - this.hole.tee[1]) < 2.2) return SURFACE.TEE;
    return this.world.surfaceAt(p.ballPos[0], p.ballPos[2]);
  }

  pinDistance(p) { return Math.hypot(p.ballPos[0] - this.hole.pin[0], p.ballPos[2] - this.hole.pin[1]); }

  // ---------- cart ----------

  toCart(p) {
    const returned = p.mode !== 'cart';
    p.mode = 'cart';
    p.stance = null;
    p.golfer.setVisible(false);
    if (p === this.me) { this.guide.setVisible(false); this.slopes.hide(); this.meter.phase = 0; }
    if (this.settings.skipDrive && this.cartDistance(p) > PLAY_RADIUS * 0.6) this.jumpCartToBall(p);
    if (p === this.me) { this.hud.setMode('cart'); this.orbit.yaw = 0; this.cam.cut(); }
    if (returned && this.players.size > 1) this.refreshPlayers();
  }

  cartDistance(p) { return Math.hypot(p.cart.x - p.ballPos[0], p.cart.z - p.ballPos[2]); }

  jumpCartToBall(p) {
    const b = [p.ballPos[0], p.ballPos[2]];
    const back = headingTo(this.hole.pin, b);
    for (let k = 0; k < 40; k++) {
      const a = back + (k % 2 ? 1 : -1) * Math.floor(k / 2) * 0.35;
      const d = 6 + Math.floor(k / 8) * 4;
      const c = [b[0] + Math.sin(a) * d, b[1] - Math.cos(a) * d];
      if (!isBlocked(this.world, c[0], c[1]) && this.world.inBounds(c[0], c[1])) {
        p.cart = newCart(c, headingTo(c, b));
        settle(p.cart, this.world);
        p.route = null;
        return;
      }
    }
  }

  toggleAuto() {
    const p = this.me;
    if (!p || p.mode !== 'cart') return;
    if (p.route) { p.route = null; return; }
    const route = routeTo(this.world, [p.cart.x, p.cart.z], [p.ballPos[0], p.ballPos[2]]);
    if (route && route.length > 1) p.route = route;
    else this.hud.toast('No clear route from here', 'bad');
  }

  resetCart() {
    const p = this.me;
    if (!p || p.mode !== 'cart') return;
    const spot = nearestPath(this.world, [p.cart.x, p.cart.z], 200);
    if (!spot) return;
    p.cart = newCart(spot, p.cart.heading);
    settle(p.cart, this.world);
    p.route = null;
    this.cam.cut();
  }

  playShot() {
    const p = this.me;
    if (!p || p.mode !== 'cart' || this.hud.overlayOpen) return;
    if (this.cartDistance(p) > PLAY_RADIUS || Math.abs(p.cart.speed) > 2) return;
    p.cart.speed = 0;
    p.route = null;
    this.sound.cart(0);
    this.toAddress(p);
  }

  backToCart() {
    const p = this.me;
    if (p?.mode !== 'address' || this.meter.phase !== 0) return;
    if (this.practice) this.leave();
    else this.toCart(p);
  }

  // ---------- address and swing ----------

  toAddress(p, repeat = false) {
    p.mode = 'address';
    p.swingT = -1;
    const lie = this.lieCode(p);
    const dist = this.pinDistance(p);
    const ball = [p.ballPos[0], p.ballPos[2]];
    const putting = lie === SURFACE.GREEN || (lie === SURFACE.FRINGE && dist < 12);
    if (!repeat) {
      p.club = putting ? PUTTER : CLUBS.findIndex((c) => c.id === suggestClub(dist, lie));
      // Sensible defaults: driver only from a tee, and nothing longer than a 5-iron out of sand.
      if (!putting && lie !== SURFACE.TEE) p.club = Math.max(p.club, lie === SURFACE.SAND ? 4 : 1);
      // Aim at the pin when it is in range, otherwise at the next turn of the hole.
      let target = this.hole.pin;
      if (!putting && dist > fullCarry(CLUBS[p.club].id, lie) * 1.12) {
        const path = this.hole.path;
        let best = Infinity;
        let at = 0;
        for (let i = 0; i < path.length - 1; i++) {
          const d = Math.hypot(path[i][0] - ball[0], path[i][1] - ball[1]);
          if (d < best) { best = d; at = i; }
        }
        target = path[Math.min(path.length - 1, at + 1)];
        if (Math.hypot(target[0] - ball[0], target[1] - ball[1]) < 60) target = path[Math.min(path.length - 1, at + 2)];
      }
      p.aim = headingTo(ball, target);
      if (putting && p === this.me && dist < 1.2) this.readTapIn(p, dist);
      if (!putting) p.aim = this.clearAim(p, p.aim, Math.min(dist, Math.hypot(target[0] - ball[0], target[1] - ball[1])));
    }
    p.stance = p.ballPos.slice();
    p.golfer.place(p.stance, p.aim);
    p.golfer.setClub(CLUBS[p.club].id);
    p.golfer.setSwing(0);
    p.golfer.setVisible(true);
    if (p === this.me) {
      this.highView = false;
      this.meter = createMeter();
      this.updateShotReadout(p, lie);
      this.hud.setMode('address');
      this.guide.setVisible(true);
      if (putting) this.slopes.show(ball, this.hole.pin); else this.slopes.hide();
      this.previewKey = '';
      this.paceSample = null;
      this.previewAt = -Infinity;
      this.cam.cut();
    }
    if (this.players.size > 1) this.refreshPlayers();
  }

  /** Find a playable starting line. On a screened tee, a higher-lofted club can clear the trees. */
  clearAim(p, aim, want) {
    const lie = this.lieCode(p);
    const tee = lie === SURFACE.TEE;
    const lastClub = tee ? Math.min(PUTTER - 1, p.club + 6) : p.club;
    const angles = tee ? [0, 0.055, -0.055, 0.11, -0.11, 0.175, -0.175]
      : [0, 0.035, -0.035, 0.07, -0.07, 0.105, -0.105, 0.14, -0.14, 0.20, -0.20, 0.245, -0.245];
    const [dx, dz] = dirOf(aim);
    let best = { club: p.club, heading: aim, distance: 0 };
    for (let index = p.club; index <= lastClub; index++) {
      const club = CLUBS[index];
      const power = Math.min(1, powerForCarry(club.id, tee ? this.pinDistance(p) : want, lie));
      const need = Math.min(want, fullCarry(club.id, lie)) * 0.82;
      for (const angle of angles) {
        const heading = aim + angle;
        const sim = new BallSim(this.world, { wind: this.wind, rng: () => 0.001 });
        sim.launch(this.launchOf({ ...p, club: index, aim: heading }, power, 0, () => 0.5));
        for (let t = 0; t < 25 && sim.state !== 'rest'; t += 1 / 30) {
          sim.step(1 / 30);
          if (sim.events.some(e => e.type === 'tree')) break;
        }
        // Score the resting lie: a clear carry can still run outside the course boundary.
        if (sim.result !== 'ok' || !this.world.inProperty(sim.pos[0], sim.pos[2])) continue;
        const distance = (sim.pos[0] - p.ballPos[0]) * dx + (sim.pos[2] - p.ballPos[2]) * dz;
        if (distance >= need) { p.club = index; return heading; }
        if (distance > best.distance) best = { club: index, heading, distance };
      }
    }
    p.club = best.club;
    return best.heading;
  }

  changeClub(step) {
    const p = this.me;
    if (!p || p.mode !== 'address' || this.meter.phase !== 0 || this.practice?.kind === 'putting') return;
    p.club = THREE.MathUtils.clamp(p.club + step, 0, CLUBS.length - 1);
    p.golfer.setClub(CLUBS[p.club].id);
    this.sound.play('tick');
  }

  /** What a full bar means for the putter: far enough to reach, short enough to be precise. */
  puttScale(p) {
    const d = this.pinDistance(p);
    return THREE.MathUtils.clamp(Math.max(d * 1.6, d + 3), 4, 48);
  }

  updateShotReadout(p, lie, chips = []) {
    const club = CLUBS[p.club];
    const carry = club.id === 'PT'
      ? `full bar ${Math.round(this.puttScale(p) * 3.281)} ft`
      : `carry ${yards(fullCarry(club.id, lie))} yd`;
    this.hud.setShot({ club: club.name, carry, chips });
  }

  launchOf(p, power, accuracy, rng) {
    const club = CLUBS[p.club];
    const lie = this.lieCode(p);
    const launch = club.id === 'PT'
      ? launchFor('PT', { power: puttPower(this.puttScale(p) * power), accuracy: accuracy * 0.35, aim: p.aim, lie: SURFACE.GREEN, rng })
      : launchFor(club.id, { power, accuracy, aim: p.aim, lie, rng });
    const tee = lie === SURFACE.TEE && club.id !== 'PT' ? 0.035 : 0;
    launch.pos = [p.ballPos[0], p.ballPos[1] + BALL.radius + tee, p.ballPos[2]];
    return launch;
  }

  /** Recompute the flight preview when aim, club or lie has changed. */
  preview(p, moving = false) {
    const club = CLUBS[p.club];
    const lie = this.lieCode(p);
    const dist = this.pinDistance(p);
    const key = `${p.club}|${p.aim.toFixed(4)}|${p.ballPos[0]}|${p.ballPos[2]}`;
    if (key === this.previewKey && (moving || !this.approximatePace)) return;
    const now = performance.now();
    if (moving && now - this.previewAt < 90) return;
    this.previewAt = now;
    this.previewKey = key;
    const putting = club.id === 'PT';
    const shortGame = putting || dist < 70;
    const carryPower = Math.min(1, powerForCarry(club.id, dist, lie));
    let power = carryPower;
    this.approximatePace = false;
    if (shortGame) {
      // Reuse a nearby estimate while dragging. Solve at the exact heading as soon as aim settles.
      const sample = this.paceSample;
      if (moving && sample?.club === p.club && Math.abs(p.aim - sample.aim) < 0.06) {
        power = sample.power;
        this.approximatePace = true;
      } else {
        power = putting ? this.paceFor(p, puttPaceDistance(dist)) ?? Math.min(1, dist / this.puttScale(p))
          : this.paceFor(p, dist, Math.min(1, carryPower + 0.05)) ?? carryPower;
        this.paceSample = { club: p.club, aim: p.aim, power };
      }
    }
    this.meter.target = power;
    const sim = new BallSim(this.world, { wind: this.wind, rng: () => 0.001 });
    if (shortGame && this.practice?.kind !== 'range') sim.setHole(this.hole.pin);
    sim.launch(this.launchOf(p, power, 0, () => 0.5));
    const flight = putting ? [] : [sim.pos.slice()];
    const roll = putting ? [sim.pos.slice()] : [];
    const limit = shortGame ? 30 : 14;
    for (let t = 0; t < limit && sim.state !== 'rest'; t += 1 / 30) {
      sim.step(1 / 30);
      if (!putting && !sim.carry) flight.push(sim.pos.slice());
      else {
        if (!putting && !roll.length) {
          const [x, z] = sim.carry;
          const touch = [x, this.world.heightAt(x, z) + BALL.radius, z];
          flight.push(touch);
          roll.push(touch);
        }
        if (!shortGame) break;
        roll.push(sim.pos.slice());
      }
    }
    const end = shortGame || !sim.carry ? [sim.pos[0], sim.pos[2]] : sim.carry;
    const ring = putting ? Math.max(0.085, Math.min(0.22, dist * 0.05)) : shortGame ? 0.75 : 2.5;
    this.guide.set(flight, p.ballPos, end, ring, shortGame ? roll : []);
    const carry = sim.carry ?? end;
    const carried = Math.hypot(carry[0] - p.ballPos[0], carry[1] - p.ballPos[2]);
    const drop = this.world.heightAt(this.hole.pin[0], this.hole.pin[1]) - p.ballPos[1];
    const destination = this.practice?.kind === 'range' ? 'the flag' : 'pin';
    const chips = putting
      ? [`${Math.round(dist * 3.281)} ft to the hole`, Math.abs(drop) < 0.03 ? 'Level' : `${drop > 0 ? 'Uphill' : 'Downhill'} ${Math.round(Math.abs(drop) * 39.37)} in`, this.breakHint(p, end)]
      : [`${yards(dist)} yd to ${destination}`, this.practice?.kind === 'range' ? this.practice.station : SURFACE_NAMES[lie],
        Math.abs(drop) < 0.6 ? 'Level' : `${drop > 0 ? 'Up' : 'Down'} ${Math.round(Math.abs(drop) * 3.281)} ft`];
    if (shortGame && !putting && sim.carry) {
      chips.push(`Carry ${yards(carried)} yd · roll ${yards(Math.hypot(end[0] - carry[0], end[1] - carry[1]))} yd`);
    }
    this.updateShotReadout(p, lie, chips.filter(Boolean));
    this.aimEnd = end;
    this.carried = carried;
  }

  /**
   * Bar position that finishes the ball `want` metres along the current aim, allowing for slope,
   * bounce and roll. Returns null when no power gets close (a tree in the way, or out of range).
   */
  paceFor(p, want, top = 1) {
    const [dx, dz] = dirOf(p.aim);
    const finish = (power) => {
      const sim = new BallSim(this.world, { wind: this.wind, rng: () => 0.5 });
      sim.launch(this.launchOf(p, power, 0, () => 0.5));
      for (let t = 0; t < 30 && sim.state !== 'rest'; t += 1 / 30) sim.step(1 / 30);
      return (sim.pos[0] - p.ballPos[0]) * dx + (sim.pos[2] - p.ballPos[2]) * dz;
    };
    let lo = 0.02;
    let hi = top;
    for (let i = 0; i < 9; i++) {
      const mid = (lo + hi) / 2;
      if (finish(mid) < want) lo = mid; else hi = mid;
    }
    const power = (lo + hi) / 2;
    return Math.abs(finish(power) - want) < Math.max(1.5, want * 0.12) ? power : null;
  }

  /** Read a tap-in once at address. The player can still change the line, pace and strike. */
  readTapIn(p, dist) {
    const [cx, cz] = this.hole.pin;
    const [dx, dz] = dirOf(p.aim);
    for (let attempt = 0; attempt < 3; attempt++) {
      const power = this.paceFor(p, puttPaceDistance(dist)) ?? Math.min(1, dist / this.puttScale(p));
      const sim = new BallSim(this.world, { wind: this.wind, rng: () => 0.5 });
      sim.setHole(this.hole.pin);
      sim.launch(this.launchOf(p, power, 0, () => 0.5));
      let closest = Infinity, miss = 0;
      for (let t = 0; t < 8 && sim.state !== 'rest'; t += 1 / 60) {
        sim.step(1 / 60);
        const x = sim.pos[0] - cx, z = sim.pos[2] - cz, distance = Math.hypot(x, z);
        if (distance < closest) { closest = distance; miss = x * -dz + z * dx; }
      }
      if (sim.result === 'holed' || Math.abs(miss) < 0.002) break;
      p.aim -= THREE.MathUtils.clamp(Math.atan2(miss, dist), -0.24, 0.24);
    }
  }

  /** How far a straight putt at the right pace finishes left or right of its line. */
  breakHint(p, end) {
    const [dx, dz] = dirOf(p.aim);
    const side = (end[0] - p.ballPos[0]) * -dz + (end[1] - p.ballPos[2]) * dx;
    const inches = Math.round(Math.abs(side) * 39.37);
    return inches < 2 ? 'Straight' : `Breaks ${inches} in ${side > 0 ? 'right' : 'left'}`;
  }

  cancelSwing() {
    if (this.me?.mode !== 'address' || this.meter.phase === 0) return;
    Object.assign(this.meter, createMeter(this.meter.target));
    this.me.golfer.setSwing(0);
    this.hud.meter(this.meter);
  }

  tap(time) {
    const p = this.me;
    if (!p || p.mode !== 'address' || this.hud.overlayOpen) return;
    if (this.meter.phase === 0) this.preview(p);
    const now = performance.now();
    const inputTime = time > 0 && time <= now + 1 && now - time < 5000 ? time : now;
    const shot = tapMeter(this.meter, inputTime, CLUBS[p.club].id === 'PT', this.input.touch);
    if (shot) this.strike(shot.power, shot.raw, shot.timing);
    else { this.sound.play('tick'); this.hud.meter(this.meter); }
  }

  strike(power, raw, timing) {
    const p = this.me;
    const a = THREE.MathUtils.clamp(raw, -1, 1);
    const accuracy = Math.sign(a) * Math.abs(a) ** 1.4;
    const seed = (Math.random() * 2 ** 31) >>> 0;
    const launch = this.launchOf(p, power, accuracy, seeded(seed));
    this.meter.phase = 0;
    this.guide.setVisible(false);
    const club = CLUBS[p.club];
    this.sound.play(club.id === 'PT' ? 'putt' : p.club < 3 ? 'drive' : 'iron', 0.4 + power * 0.6);
    this.fire(p, launch, seed, { timing, power });
    this.session.send('shot', { launch, seed, club: p.club, aim: p.aim, hole: this.round.holeIndex, stroke: this.round.current[p.id].strokes });
  }

  fire(p, launch, seed, contact = {}) {
    const club = CLUBS[p.club];
    p.swing = THREE.MathUtils.clamp(Math.hypot(...launch.vel) / club.speed, 0.12, 1);
    p.swingT = 0;
    p.golfer.setClub(club.id);
    p.golfer.setSwing(0);
    p.stance = [launch.pos[0], this.world.heightAt(launch.pos[0], launch.pos[2]), launch.pos[2]];
    p.from = [p.stance[0], p.stance[2]];
    p.golfer.place(p.stance, p.aim);
    p.golfer.setVisible(true);
    p.sim = new BallSim(this.world, { wind: this.wind, rng: seeded(seed + 1) });
    if (this.practice?.kind !== 'range') p.sim.setHole(this.hole.pin);
    p.sim.launch(launch);
    p.mode = 'flight';
    p.flightT = 0;
    p.ball.clearTrail();
    if (p === this.me) {
      p.shotContact = { player: this.players.size > 1 ? p.name : '', club: club.name, ...contact };
      const [dx, dz] = dirOf(p.aim);
      this.flightDir = new THREE.Vector3(dx, 0, dz);
      this.hud.setMode('flight');
      this.hud.setShotFeedback(p.shotContact);
      this.slopes.hide();
    }
    if (this.players.size > 1) this.refreshPlayers();
  }

  /** The shot has stopped: score it and decide what the player does next. */
  finish(p) {
    const sim = p.sim;
    const rest = [sim.pos[0], sim.pos[2]];
    const report = { result: sim.result ?? 'ok', rest, waterEntry: sim.waterEntry, from: p.from, carry: sim.carry };
    p.sim = null;
    if (this.practice) {
      this.finishPractice(p, report);
      return;
    }
    const stroke = this.round.current[p.id].strokes;
    this.applyResult(p, report, true);
    // `from` is reserved by the server for the sender's id, so the shot's origin travels as fromPos.
    this.session.send('rest', { result: report.result, rest, waterEntry: report.waterEntry, fromPos: report.from, hole: this.round.holeIndex, stroke });
    this.publishRound();
  }

  finishPractice(p, report) {
    const feedback = practiceShotFeedback(report, {
      putting: p.club === PUTTER, surface: this.world.surfaceAt(...report.rest), pin: this.hole.pin,
    });
    this.hud.setShotFeedback({ ...p.shotContact, ...feedback });
    this.hud.setStrokes(`Ball ${++this.practice.shots + 1}`);
    if (report.result === 'holed') this.sound.play('cup');
    p.shotContact = null;
    p.ball.clearTrail();
    this.setBall(p, this.hole.tee);
    this.toAddress(p, true);
  }

  applyResult(p, report, mine) {
    const hole = this.hole;
    const out = recordStroke(this.round, p.id, report, this.world);
    const finished = out.holed || out.pickedUp;
    this.setBall(p, out.holed ? hole.pin : out.lie);
    p.stance = null;
    p.ball.clearTrail();
    p.golfer.setVisible(false);
    if (mine) {
      const feedback = shotFeedback(report, out, { putting: p.club === PUTTER,
        surface: this.world.surfaceAt(...out.lie), pin: hole.pin, par: hole.par });
      this.hud.setShotFeedback({ ...p.shotContact, ...feedback });
      p.shotContact = null;
    } else {
      if (out.pickedUp) this.hud.toast(`${p.name}: picked up at ${out.strokes}`, 'bad');
      else if (out.holed) this.hud.toast(`${p.name}: ${scoreName(out.strokes, hole.par)}!`, 'good');
      else if (report.result === 'water') this.hud.toast(`${p.name}: in the water · 1 stroke penalty`, 'bad');
      else if (report.result === 'ob') this.hud.toast(`${p.name}: out of bounds · replay, 1 stroke penalty`, 'bad');
    }
    if (out.holed) this.sound.play(out.strokes <= hole.par ? 'cheer' : 'cup');
    else if (mine && out.penalty && !out.pickedUp) this.sound.play('bad');
    p.mode = finished ? 'done' : 'cart';
    if (this.checkHoleDone() || !this.isLocal(p)) { this.refreshPlayers(); return; }
    if (!this.online) {
      const next = nextToPlay(this.round);
      if (next && next !== p.id) { this.activate(next); return; }
    }
    this.refreshPlayers();
    if (p.mode === 'done') { if (p === this.me) this.hud.setMode('wait'); return; }
    const walked = Math.hypot(p.ballPos[0] - report.from[0], p.ballPos[2] - report.from[1]);
    const lie = this.world.surfaceAt(p.ballPos[0], p.ballPos[2]);
    if (walked < WALK_RADIUS || lie === SURFACE.GREEN) this.toAddress(p);
    else this.toCart(p);
  }

  checkHoleDone() {
    const r = this.round;
    const waiting = r.players.filter((x) => this.players.get(x.id)?.connected !== false && !r.current[x.id].holed && !r.current[x.id].pickedUp);
    if (waiting.length || !r.players.length) {
      if (this.cardShownFor === r.holeIndex) {
        this.cardShownFor = undefined;
        if (this.hud.overlay?.querySelector('.card')) this.hud.closeOverlay();
      }
      return false;
    }
    if (this.cardShownFor === r.holeIndex) return true;
    this.cardShownFor = r.holeIndex;
    const token = this.roundToken;
    setTimeout(() => {
      if (this.round === r && this.roundToken === token && this.cardShownFor === r.holeIndex) this.showHoleCard();
    }, 1700);
    return true;
  }

  /** The end-of-hole scorecard. Who may move on is decided each time it is drawn. */
  showHoleCard() {
    const r = this.round;
    const last = r.holeIndex >= r.list.length - 1;
    const canAdvance = !this.online || this.session.isHost;
    this.showCard({ title: last ? 'Final scores' : `Hole ${this.hole.n} complete`,
      action: last ? { label: 'Back to the clubhouse', event: 'again' } : canAdvance ? { label: 'Next hole', event: 'nextHole' } : null });
  }

  requestNextHole() {
    const next = this.round.holeIndex + 1;
    if (this.online) { if (!this.session.isHost) return; this.session.send('hole', { index: next }); }
    this.gotoHole(next);
  }

  gotoHole(index) {
    const r = this.round;
    if (!r || !Number.isInteger(index) || index <= r.holeIndex || index >= r.list.length) return;
    while (r.holeIndex < index && !r.finished) advanceRound(r);
    this.cardShownFor = undefined;
    this.hud.closeOverlay();
    this.setHole(r.holeIndex);
    this.publishRound();
  }

  openScorecard() {
    if (!this.round || this.practice) return;
    if (this.cardShownFor === this.round.holeIndex) this.showHoleCard();
    else this.showCard();
  }

  showCard(opts = {}) {
    this.cancelSwing();
    const r = this.round;
    if (!r) return;
    const rows = r.players.map((x) => {
      const p = this.players.get(x.id);
      const t = totals(r, x.id);
      const scores = r.cards[x.id].slice();
      const cur = r.current[x.id];
      if (scores[r.holeIndex] == null && (cur.holed || cur.pickedUp)) scores[r.holeIndex] = cur.strokes;
      const done = scores.reduce((s, v, i) => (v == null ? s : { strokes: s.strokes + v, par: s.par + r.list[i].par }), { strokes: 0, par: 0 });
      return { name: x.name, color: p?.color ?? '#888', scores, total: done.strokes || t.strokes, toPar: done.strokes ? done.strokes - done.par : t.toPar };
    });
    this.hud.showCard({ current: r.holeIndex, holes: r.list.map((x) => ({ n: x.n, par: x.par })), rows }, {
      ...opts, courseName: this.world.course.name,
    });
  }

  refreshPlayers() {
    const r = this.round;
    if (!r) return;
    this.hud.setPlayers(r.players.map((x) => {
      const p = this.players.get(x.id);
      const t = totals(r, x.id);
      const cur = r.current[x.id];
      const status = !p?.connected ? 'Away' : cur.holed ? `Holed in ${cur.strokes}` : cur.pickedUp ? 'Picked up'
        : p.mode === 'address' ? 'At address' : p.mode === 'flight' ? 'Ball in play' : `Shot ${cur.strokes + 1}`;
      return { name: x.name, color: p?.color ?? '#888', me: this.online && x.id === this.session.me, active: x.id === this.session.me, connected: p?.connected,
        status, toPar: t.toPar + (cur.holed || cur.pickedUp ? cur.strokes - this.hole.par : 0),
        thru: t.thru + (cur.holed || cur.pickedUp ? 1 : 0) };
    }));
    const me = this.me;
    if (me) {
      const cur = r.current[me.id];
      this.hud.setStrokes(cur.holed ? `Holed in ${cur.strokes}` : cur.pickedUp ? `Picked up at ${cur.strokes}` : `${this.players.size > 1 ? `${me.name} · ` : ''}Shot ${cur.strokes + 1}`);
    }
  }

  // ---------- network ----------

  publishRound() {
    if (!this.online || !this.round) return;
    const id = this.session.me;
    this.session.send('state', { k: 'golfer:' + id, v: { i: this.round.holeIndex, card: this.round.cards[id], current: this.round.current[id] } });
    this.session.send('state', { k: 'round', v: compactRound(this.round) });
  }

  /**
   * Catch up with the room. On a reconnect this client's own progress is kept, because the
   * server may not have heard its latest shot yet; on a fresh join everything comes from the room.
   */
  restoreSnapshot(reconnect) {
    const r = this.round;
    if (!r) return;
    const before = r.holeIndex;
    const strokes = Object.fromEntries(Object.entries(r.current).map(([id,c]) => [id,c.strokes]));
    const snapshot = this.session.snapshot;
    let applied = false;
    try {
      applied = restoreRound(r, roundFromRoom(r, snapshot), { keep: reconnect ? this.session.me : null });
    } catch (err) {
      console.warn('Ignoring a bad room snapshot', err);
    }
    if (!applied) {
      for (const [from, p] of Object.entries(snapshot?.pos ?? {})) this.onRemotePos({ from, p });
      return;
    }
    this.cardShownFor = undefined;
    if (!reconnect || r.holeIndex !== before) this.setHole(r.holeIndex, !reconnect);
    else {
      for (const p of this.players.values()) {
        if (p === this.me) continue;
        const cur = r.current[p.id];
        if (p.mode !== 'flight' || cur.strokes !== strokes[p.id] || cur.holed || cur.pickedUp) {
          p.sim = null; p.stance = null; p.ball.clearTrail(); p.golfer.setVisible(false);
          this.setBall(p, cur.lie); p.mode = cur.holed || cur.pickedUp ? 'done' : 'cart';
        }
      }
      this.refreshPlayers();
      this.checkHoleDone();
    }
    for (const [from, p] of Object.entries(snapshot?.pos ?? {})) this.onRemotePos({ from, p });
    if (reconnect) this.publishRound();
  }

  onRemotePos(m) {
    const p = this.players.get(m.from);
    if (!p || p === this.me || !Array.isArray(m.p)) return;
    const [x, z, heading, speed, mode, aim, steer, ballX, ballZ] = m.p;
    if (![x, z, heading].every(Number.isFinite) || !this.world.inBounds(x, z)) return;
    p.net = { x, z, heading, speed: Number.isFinite(speed) ? THREE.MathUtils.clamp(speed, -20, 20) : 0,
      steer: Number.isFinite(steer) ? THREE.MathUtils.clamp(steer, -.8, .8) : 0 };
    const cur = this.round?.current[p.id];
    if (p.sim || !cur || cur.holed || cur.pickedUp) return;
    if (mode === GOLF_STAGE.address || mode === GOLF_STAGE.flight) {
      const next = mode === GOLF_STAGE.address ? 'address' : 'flight';
      if (p.mode !== next) {
        p.mode = next;
        p.swingT = -1;
        p.remoteSwing = 0;
        p.golfer.setSwing(0);
        this.refreshPlayers();
      }
      const hasStance = Number.isFinite(ballX) && Number.isFinite(ballZ) && this.world.inBounds(ballX, ballZ);
      const bx = hasStance ? ballX : p.ballPos[0];
      const bz = hasStance ? ballZ : p.ballPos[2];
      const angle = Number.isFinite(aim) ? aim : p.aim;
      if (!p.stance || bx !== p.stance[0] || bz !== p.stance[2] || angle !== p.aim) {
        p.stance = [bx, this.world.heightAt(bx, bz), bz];
        p.aim = angle;
        p.golfer.place(p.stance, p.aim);
      }
      p.golfer.setVisible(true);
    } else if (mode === GOLF_STAGE.cart && (p.mode === 'address' || p.mode === 'flight')) {
      p.mode = 'cart';
      p.stance = null;
      p.golfer.setVisible(false);
      this.refreshPlayers();
    }
  }

  onRemoteGolfPose(id, pose) {
    const p = this.players.get(id);
    if (!p || p === this.me || p.sim || (p.mode !== 'address' && p.mode !== 'flight')) return;
    if (p.club !== pose.club) {
      p.club = pose.club;
      p.golfer.setClub(CLUBS[p.club].id);
    }
    p.remoteSwing = pose.swing;
  }

  onRemoteShot(m) {
    const p = this.players.get(m.from);
    const launch = cleanLaunch(m.launch);
    if (!p || p === this.me || p.sim || !launch || !this.world.inBounds(launch.pos[0], launch.pos[2])) return;
    const current = this.round?.current?.[p.id];
    if (!current || current.holed || current.pickedUp || (m.hole != null && m.hole !== this.round.holeIndex)
      || (m.stroke != null && m.stroke !== current.strokes)) return;
    const [x, , z] = launch.pos;
    p.ballPos = [x, this.world.heightAt(x, z), z];
    p.aim = Number.isFinite(m.aim) ? m.aim : 0;
    if (Number.isInteger(m.club) && m.club >= 0 && m.club < CLUBS.length) p.club = m.club;
    this.fire(p, launch, Number.isFinite(m.seed) ? m.seed >>> 0 : 0);
  }

  onRemoteRest(m) {
    const p = this.players.get(m.from);
    if (!this.round || !p || p === this.me || m.hole !== this.round.holeIndex) return;
    const cur = this.round.current[p.id];
    if (!cur || cur.holed || cur.pickedUp || (m.stroke != null && m.stroke !== cur.strokes)) return;
    const pair = (v) => Array.isArray(v) && v.length === 2 && v.every(Number.isFinite);
    if (!pair(m.rest)) return;
    p.sim = null;
    const report = { result: ['ok', 'water', 'ob', 'holed'].includes(m.result) ? m.result : 'ok', rest: m.rest,
      waterEntry: pair(m.waterEntry) ? m.waterEntry : null, from: pair(m.fromPos) ? m.fromPos : p.from };
    this.applyResult(p, report, false);
  }

  /** A golfer's saved score also covers the case where their rest event was missed. */
  onRemoteRoundState(m) {
    const r = this.round;
    const p = this.players.get(m.from);
    if (!r || !p || p === this.me || m.k !== `golfer:${p.id}`) return;
    const saved = cleanGolferRow(m.v, r.holeIndex, r.list.length);
    if (!saved || !this.world.inBounds(...saved.current.lie)) return;
    const cur = r.current[p.id];
    if (cur.holed || cur.pickedUp || saved.current.strokes <= cur.strokes) return;
    r.current[p.id] = saved.current;
    r.cards[p.id] = saved.card;
    p.sim = null;
    p.stance = null;
    p.ball.clearTrail();
    p.golfer.setVisible(false);
    this.setBall(p, saved.current.lie);
    p.mode = saved.current.holed || saved.current.pickedUp ? 'done' : 'cart';
    this.refreshPlayers();
    this.checkHoleDone();
  }

  // ---------- frame ----------

  idleCamera() {
    const c = this.world.course.holes[8].green.center;
    this.idle = { c, t: 0 };
  }

  update(dt) {
    this.time += dt;
    if (!this.round) { if (!this.embedded) this.updateIdle(dt); return; }
    const me = this.me;
    for (const p of this.players.values()) {
      if (p.mode === 'flight' && p.sim) this.updateFlight(p, dt);
      if (p.swingT >= 0) {
        p.swingT += dt;
        const k = Math.min(1, p.swingT / (p.club === PUTTER ? 0.20 : 0.32));
        p.golfer.setSwing(p.swing * (1 - (1 - k) ** 2));
        if (k === 1) p.swingT = -1;
      } else if (p !== me && !p.sim && (p.mode === 'address' || p.mode === 'flight')) {
        const pose = p.golfer.swingPose ?? 0;
        p.golfer.setSwing(THREE.MathUtils.lerp(pose, p.remoteSwing, 1 - Math.exp(-18 * dt)));
      }
      if (p !== me && p.net) {
        const k = 1 - Math.exp(-9 * dt);
        p.cart.x += (p.net.x - p.cart.x) * k;
        p.cart.z += (p.net.z - p.cart.z) * k;
        let d = p.net.heading - p.cart.heading;
        d = Math.atan2(Math.sin(d), Math.cos(d));
        p.cart.heading += d * k;
        p.cart.speed = p.net.speed;
        p.cart.steer += (p.net.steer - p.cart.steer) * k;
        settle(p.cart, this.world);
      }
      if (!this.practice) p.cartMesh.sync(p.cart, dt, p.mode === 'cart' || p.mode === 'done');
      p.cartMesh.group.visible = p.connected && !this.practice;
      p.ball.group.visible = p.connected;
      if (!p.connected) p.golfer.setVisible(false);
      p.ball.update(this.camera);
      p.label.sprite.visible = p.connected && p !== me && this.players.size > 1;
      if (p.label.sprite.visible) {
        if (p.stance) {
          const teeLift = this.online && this.round.current[p.id].strokes === 0 ? .36 * p.teeRow : 0;
          p.label.sprite.position.set(p.stance[0], p.stance[1] + 2.04 + teeLift, p.stance[2]);
        } else p.label.sprite.position.set(p.cart.x, p.cart.y + 2.7, p.cart.z);
        p.label.update(this.camera);
      }
    }
    if (me) {
      if (me.mode === 'cart' || me.mode === 'done') this.updateCart(me, dt);
      else if (me.mode === 'address') this.updateAddress(me, dt);
      else if (me.mode === 'flight') this.cameraFlight(me, dt);
      // The city sends embedded golf positions through its existing world position feed.
      if (this.online && !this.embedded) this.session.sendPos([me.cart.x, me.cart.z, me.cart.heading, me.cart.speed,
        me.mode === 'address' ? 1 : me.mode === 'flight' ? 2 : 0, me.aim, me.cart.steer].map((v) => Math.round(v * 100) / 100));
      const showBeacon = me.mode === 'cart' && this.cartDistance(me) > 12;
      this.beacon.setVisible(showBeacon);
      if (showBeacon) { this.beacon.set(me.ballPos[0], me.ballPos[1], me.ballPos[2]); this.beacon.update(this.camera, this.time); }
    }
    this.cam.update(dt);
    this.slow -= dt;
    if (this.slow <= 0) { this.slow = 0.2; this.updateSlow(); }
  }

  updateIdle(dt) {
    this.idle.t += dt * 0.05;
    const { c, t } = this.idle;
    const x = c[0] - 120 + Math.cos(t) * 150;
    const z = c[1] - 170 + Math.sin(t) * 120;
    const pos = new THREE.Vector3(x, this.world.heightAt(x, z) + 55, z);
    this.cam.aim(pos, new THREE.Vector3(c[0] - 150, this.world.heightAt(c[0], c[1]), c[1] - 200), 0.8);
    this.cam.update(dt);
  }

  updateSlow() {
    const me = this.me;
    if (!me) return;
    const hole = this.hole;
    const f = new THREE.Vector3();
    this.camera.getWorldDirection(f);
    const camHeading = Math.atan2(f.x, -f.z);
    const speed = Math.hypot(this.wind[0], this.wind[1]);
    this.hud.setWind(Math.atan2(this.wind[0], -this.wind[1]) - camHeading, speed * 2.237);
    const marks = [{ pos: hole.tee, color: '#ffffff', kind: 'tee' }, { pos: hole.pin, color: '#fff', kind: 'pin' }];
    for (const p of this.players.values()) {
      if (!p.connected) continue;
      if (!this.practice) marks.push({ pos: [p.cart.x, p.cart.z], color: p.color, kind: 'cart' });
      marks.push({ pos: [p.ballPos[0], p.ballPos[2]], color: p === me ? '#ffffff' : p.color, kind: 'ball' });
    }
    const aim = me.mode === 'address' && this.aimEnd ? { from: [me.ballPos[0], me.ballPos[2]], to: this.aimEnd } : null;
    this.hud.drawMap(this.world.course, { from: hole.tee, to: hole.pin }, marks, aim, me.route);
  }

  updateCart(p, dt) {
    const input = this.input.driving();
    if (this.hud.overlayOpen) { input.throttle = 0; input.steer = 0; input.brake = true; }
    let control = input;
    if (p.route) {
      if (input.throttle || input.steer || input.brake) p.route = null;
      else {
        const auto = followRoute(p.cart, p.route);
        if (auto.done) p.route = null;
        control = auto;
      }
    }
    cartStep(p.cart, control, this.world, dt);
    this.sound.cart(p.cart.speed);
    const dist = this.cartDistance(p);
    const canPlay = p.mode === 'cart' && dist <= PLAY_RADIUS && Math.abs(p.cart.speed) < 2;
    if (p.mode === 'cart') {
      this.hud.setDrive({ distance: yards(dist), speed: p.cart.speed, canPlay, auto: !!p.route, target: this.round.current[p.id].strokes === 0 ? 'Tee' : 'Your ball' });
      this.hud.setPrompt(canPlay ? (this.input.golfPad ? 'Press A to play your shot' : this.input.touch ? 'Tap Play shot' : 'Press E or Space to play your shot') : dist <= PLAY_RADIUS ? 'Stop the cart to play' : '');
    }
    const drag = this.input.takeDrag();
    this.input.takePinch();
    if (drag.dx || drag.dy) { this.orbit.yaw -= drag.dx * 0.006; this.orbit.pitch = THREE.MathUtils.clamp(this.orbit.pitch + drag.dy * 0.004, 0.08, 1.2); this.orbit.idle = 0; }
    this.orbit.idle += dt;
    if (this.orbit.idle > 1.2 && Math.abs(p.cart.speed) > 1) this.orbit.yaw *= Math.exp(-2.5 * dt);
    const a = p.cart.heading + this.orbit.yaw;
    const back = 8.2 * Math.cos(this.orbit.pitch);
    const pos = new THREE.Vector3(p.cart.x - Math.sin(a) * back, p.cart.y + 1.6 + 8.2 * Math.sin(this.orbit.pitch), p.cart.z + Math.cos(a) * back);
    this.cam.aim(pos, new THREE.Vector3(p.cart.x + Math.sin(a) * 2, p.cart.y + 1.5, p.cart.z - Math.cos(a) * 2), 6);
  }

  updateAddress(p, dt) {
    const m = this.meter;
    let moving = false;
    const putting = CLUBS[p.club].id === 'PT';
    if (m.phase === 0 && !this.hud.overlayOpen) {
      const { turn, fine } = this.input.aiming();
      const drag = this.input.takeDrag();
      const rate = putting ? 0.25 : 0.55;
      p.aim += turn * rate * (fine ? 0.2 : 1) * dt + drag.dx * (putting ? 0.0012 : 0.0028);
      moving = !!(turn || drag.dx);
      if (moving) p.golfer.place(p.ballPos, p.aim);
    } else this.input.takeDrag();
    this.input.takePinch();
    if (this.hud.overlayOpen) this.cancelSwing();
    const shot = advanceMeter(m, performance.now());
    if (shot) { this.strike(shot.power, shot.raw, shot.timing); return; }
    if (m.phase === 1) p.golfer.setSwing(-Math.min(1, m.cursor));
    if (m.phase === 2) p.golfer.setSwing(-Math.min(1, m.power) * (1 - Math.min(1, 1 + m.cursor) ** 2));
    this.preview(p, moving);
    this.hud.meter(m);
    this.hud.setPrompt('');
    const [dx, dz] = dirOf(p.aim);
    const b = p.ballPos;
    if (this.highView) {
      const reach = Math.max(30, this.carried || 60);
      this.cam.aim(new THREE.Vector3(b[0] - dx * reach * 0.25, b[1] + reach * 0.75 + 12, b[2] - dz * reach * 0.25), new THREE.Vector3(b[0] + dx * reach * 0.55, b[1], b[2] + dz * reach * 0.55), 4);
    } else if (putting) {
      this.cam.aim(new THREE.Vector3(b[0] - dx * 3.3 - dz * 0.25, b[1] + 1.55, b[2] - dz * 3.3 + dx * 0.25), new THREE.Vector3(b[0] + dx * 5, b[1] + 0.15, b[2] + dz * 5), 7);
    } else {
      this.cam.aim(new THREE.Vector3(b[0] - dx * 6.4 - dz * 0.9, b[1] + 2.5, b[2] - dz * 6.4 + dx * 0.9), new THREE.Vector3(b[0] + dx * 34, b[1] + 3.5, b[2] + dz * 34), 7);
    }
  }

  updateFlight(p, dt) {
    const sim = p.sim;
    p.flightT += dt;
    sim.step(dt);
    for (const e of sim.events.splice(0)) {
      if (e.type === 'splash') this.scenery.splash?.(e.pos[0], e.pos[2], e.speed);
      if (p !== this.me && e.type !== 'splash' && e.type !== 'cup') continue;
      this.sound.play(e.type, Math.min(1, (e.speed ?? 5) / 18));
    }
    p.ballPos = [sim.pos[0], sim.pos[1] - BALL.radius, sim.pos[2]];
    p.ball.set(p.ballPos);
    if (sim.state === 'flight') p.ball.trailPoint(p.ballPos);
    if ((sim.state === 'rest' && p.flightT >= 0.4) || p.flightT > 70) {
      if (this.isLocal(p)) this.finish(p);
      else if (p.flightT > 75) p.sim = null;
    }
  }

  cameraFlight(p, dt) {
    const sim = p.sim;
    if (!sim) return;
    const b = new THREE.Vector3(p.ballPos[0], p.ballPos[1], p.ballPos[2]);
    const v = new THREE.Vector3(sim.vel[0], 0, sim.vel[2]);
    const speed = v.length();
    if (CLUBS[p.club].id === 'PT') {
      const [dx, dz] = dirOf(p.aim);
      const follow = Math.max(0, Math.min(1, (Math.hypot(b.x - p.from[0], b.z - p.from[1]) - 2) / 6));
      const x = p.from[0] + (b.x - p.from[0]) * follow, z = p.from[1] + (b.z - p.from[1]) * follow;
      const y = this.world.heightAt(x, z);
      this.cam.aim(new THREE.Vector3(x - dx * 3.3 - dz * 0.25, y + 1.55, z - dz * 3.3 + dx * 0.25),
        new THREE.Vector3(x + dx * 5, y + 0.15, z + dz * 5), 6);
      return;
    }
    if (p.flightT < 0.55) { this.cam.aim(this.cam.wantPos, b, 9); return; }
    if (speed > 0.3) this.flightDir = v.normalize();
    const d = this.flightDir;
    const rolling = sim.state !== 'flight';
    const back = rolling ? 5.5 : 9 + Math.min(14, speed * 0.2);
    const up = rolling ? 2.1 : 3.2 + Math.min(10, (b.y - this.world.heightAt(b.x, b.z)) * 0.12);
    this.cam.aim(new THREE.Vector3(b.x - d.x * back, b.y + up, b.z - d.z * back), b, rolling ? 3 : 3.6);
  }
}
