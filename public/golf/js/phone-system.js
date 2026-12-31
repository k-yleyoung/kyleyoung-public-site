// The player's smartphone, GTA style: N (or hold D-pad up, or the touch button) takes it out; the avatar
// raises it in hand; the screen has a home screen of apps, an internet browser with a car dealer, a realty
// site and a bank, calls (911, the mechanic, a cab), messages, maps, a camera, the radio and settings.
// roam.js calls four hooks: intent() while gathering input, frame() after the camera, ringPose and
// placeHand() for the local avatar. Everything else hangs off events and DOM listeners owned here.
import * as THREE from 'three';
import { APPS, SHORTCUTS, CONTACTS, EMERGENCY, PHONE_KEY, PAD_HOLD, phoneAllowed, gameClock, signalBars, batteryStep, phoneIntent,
  pushMessage, unreadCount, ledgerEntry, money, stamp, taxiFare, PHOTO_LIMIT, keepPhoto, photosFrom, exoticName } from './phone-core.js';
import { PhoneView, glyph } from './phone-view.js';
import { PhoneAudio } from './phone-audio.js';
import { PhoneHand } from './phone-hand.js';
import { PhoneHomes, succeeded } from './phone-homes.js';
import { PhoneBrowser } from './phone-web.js';
import * as apps from './phone-apps.js';
import { h } from './hud-roam.js';
import { CarRadio, PROGRAMS } from './town-radio.js';
import { canTuneRadio } from './town-tape.js';
import { nearestRoadSpot } from './roam-core.js';
import { selectWeapon } from './roam-combat.js';
import { streetJobPlans } from './street-job-plans.js';
import { streetJobOpen } from './street-jobs.js';
import { riderCall, riderContacts } from './street-riders.js';
import { LOOKS } from './people.js';
import { EmsSystem } from './ems-system.js';
import { CabRide } from './phone-taxi.js';
import { trade } from './phone-stocks.js';
import { closeLegacyBank } from './roam-economy.js';
import { browserProgress, readProgress, writeProgress } from './progress-session.js';
import { vehicleStep } from './vehicle.js';

const SAVE_KEY = 'cta.phone.v1';
const VALET_SECONDS = 8; // Dale's valet driving a car down from the Dale Drive tower
const AIRPORT_LOT = [5152, 3414.6]; // the KCHT terminal car park (airport-ground-map.js), when the atlas has no airport
const PASS_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft', 'ShiftRight', 'ControlLeft', 'ControlRight', 'AltLeft', 'AltRight', 'MetaLeft', 'MetaRight', 'F5', 'F11', 'F12']);
const DEFAULT_PREFS = { sounds: true, vibrate: true, appearance: 'auto', wallpaper: 'river', ringtone: 'riverside', station: 'county' };
const COLOURS = ['linear-gradient(#7aa0c8,#3c5f86)', 'linear-gradient(#f28a3d,#c4521a)', 'linear-gradient(#2c7a6f,#1f5f56)', 'linear-gradient(#a78bfa,#6d28d9)', 'linear-gradient(#5fd16f,#2aa44a)'];
const DIRS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };
const TILES = APPS.map((x) => x.tile[1]);
const SKINS = LOOKS.skin.map((c) => '#' + c.toString(16).padStart(6, '0'));
const _v = new THREE.Vector3();
const _t = new THREE.Vector3();

// Rows can move or lose an unread badge while their detail page is open.
const rowKey = (el) => el.dataset.playerRow ? null :
  el.querySelector('strong')?.textContent ?? el.querySelector('img')?.src ?? el.textContent;

export class PhoneSystem {
  constructor(roam) {
    this.r = roam;
    this.storage = browserProgress();
    this.load();
    this.isOpen = false;
    this.stack = [];
    this.loadPhotos();
    this.cameraMode = null;
    this.activeCall = null;
    this.onTick = null;
    this.timers = [];
    this.drawOpts = { tiles: TILES, time: '', dim: false };
    this.placeOpts = { x: 0, y: 0, z: 0, look: null, camera: null, hidden: false };
    this.deliveries = new Map(); // vehicle id -> { by, status }: transient, to notice arrivals (not ownership)
    this.needs = new Set();
    this.holdUp = 0;
    this.padOpened = false;
    this.lastCash = null;
    this.nextLabel = null;
    this.walkPhase = 0;
    this.offerClock = 75;
    this.secondClock = 0;
    this.savePending = false;
    this.homes = new PhoneHomes(roam);
    this.homes.onChange((e) => this.homesChanged(e));
    this.audio = new PhoneAudio(roam.game?.sound);
    this.view = new PhoneView({ onApp: (id) => this.launch(id), onHome: () => this.home(), onBack: () => this.back(), onTap: () => this.tap(), onIsland: () => this.showCall() });
    this.hand = new PhoneHand();
    this.ringPose = this.hand.hold;
    this.browser = new PhoneBrowser(this);
    // The ambulance service answers the phone's 911 and witnesses' calls (ems-system.js); the cab is a real car.
    try { roam.ems ??= new EmsSystem(roam); } catch (err) { console.error('Ambulances are off:', err); }
    this.cab = new CabRide(this);
    this.applyPrefs();
    this.badge = h('span', { class: 'ph-badge', hidden: true });
    this.touchBtn = h('button', { type: 'button', class: 'ph-touch', 'aria-label': 'Phone', onclick: () => this.toggle('touch') }, glyph('phone', '#f5f2e5'), this.badge);
    this.touchBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
    document.body.append(this.touchBtn);
    this.onKey = (e) => this.key(e);
    this.onClick = (e) => this.click(e);
    addEventListener('keydown', this.onKey, true);
    addEventListener('click', this.onClick, true);
    this.bindCameraDrag();
    roam.on?.('down', () => this.close());
    roam.on?.('golf-start', () => this.close());
    roam.on?.('busted', () => this.close());
    if (!this.messages.length) {
      this.text('Bluestem Wireless', 'Welcome to your new phone. ' + (roam.input?.touch ? 'Tap the phone button' : 'Press N or hold up on the D-pad') + ' to take it out anytime.', null, { silent: true });
      this.text('Grand River Autos', 'Our whole showroom is online. Pick a car, choose the paint and options, and we deliver it to your garage.',
        { type: 'site', site: 'autos', label: 'Visit the showroom' }, { silent: true });
    }
    this.updateBadge();
    // Brett's separate bank is gone: its savings (less any card debt) were paid into this account once.
    Promise.resolve(closeLegacyBank(roam.wallet, this.storage)).then((paid) => {
      if (!(paid > 0)) return;
      roam.hud?.setCash?.(roam.wallet.cash);
      this.text('Bluestem Savings', `Your old savings account is closed. ${money(paid)} was moved into your checking account.`);
    }).catch(() => {});
  }

  // ---------- persistence (phone-owned: settings, texts, call log, observed bank history) ----------

  load() {
    let saved = null;
    try { saved = JSON.parse(readProgress(this.storage, SAVE_KEY) ?? 'null'); } catch { saved = null; }
    const ok = saved && typeof saved === 'object' && saved.v === 1;
    this.prefs = { ...DEFAULT_PREFS, ...(ok && saved.prefs && typeof saved.prefs === 'object' ? saved.prefs : {}) };
    this.messages = ok && Array.isArray(saved.messages) ? saved.messages.filter((m) => m && typeof m.text === 'string').slice(-60) : [];
    this.ledger = ok && Array.isArray(saved.ledger) ? saved.ledger.filter((t) => t && Number.isFinite(t.delta)).slice(0, 40) : [];
    this.recents = ok && Array.isArray(saved.recents) ? saved.recents.slice(0, 12) : [];
    this.battery = ok && Number.isFinite(saved.battery) ? Math.min(100, Math.max(3, saved.battery)) : 86;
  }

  save() {
    this.savePending = false;
    try {
      return writeProgress(this.storage, SAVE_KEY, JSON.stringify({ v: 1, prefs: this.prefs, messages: this.messages, ledger: this.ledger, recents: this.recents,
        battery: Math.round(this.battery) }));
    } catch { return false; } // the phone keeps working in memory
  }

  saveSoon() { this.savePending = true; }

  applyPrefs() {
    this.audio.volume = this.prefs.sounds ? 1 : 0;
    this.audio.enabled = !!this.prefs.sounds;
    this.audio.vibrate = !!this.prefs.vibrate;
    this.view.setWallpaper(this.prefs.wallpaper);
  }

  // ---------- state ----------

  clock() {
    const r = this.r;
    return gameClock(r.visibleWeather?.time ?? r.weatherClock ?? r.time ?? 0, r.sky ?? 'auto');
  }

  /** Whether the phone may be used now, and why not. */
  allowed() {
    const r = this.r, p = r.player;
    const v = p.mode === 'vehicle' ? r.myVehicle?.() : null;
    return phoneAllowed({
      mode: p.mode, seat: p.seat ?? 0, speed: v?.speed ?? 0,
      paused: r.paused, overlay: !!(r.hud?.overlayOpen || r.socialOpen || r.homeAccountOpen || r.town?.atlas?.active || r.hud?.shopOpen),
      flying: !!(r.flight?.active || r.boat?.active || (v?.kind === 'heli' && !(p.seat > 0))), swimming: !!r.avatar?.swimming,
    });
  }

  dark() {
    const a = this.prefs.appearance;
    return a === 'dark' || (a === 'auto' && (this.r.visibleWeather?.night ?? 0) > 0.5);
  }

  /** A snapshot for tests and tools. */
  state() {
    const top = this.stack.at(-1);
    return { open: this.isOpen, app: top?.id ?? 'home', site: top?.id === 'browser' ? this.browser.history[this.browser.index]?.site ?? null : null,
      call: this.activeCall ? { id: this.activeCall.contact.id, state: this.activeCall.state } : null, unread: unreadCount(this.messages),
      battery: Math.round(this.battery), cameraMode: this.cameraMode, homesApi: this.homes.live, needs: [...this.needs], hand: this.hand.weight,
      handVisible: this.hand.mesh.visible, messages: this.messages.slice(-6).map((m) => m.from + ': ' + m.text) };
  }

  // ---------- open, close, navigation ----------

  toggle(source) { return this.isOpen ? (this.close(), false) : this.open(source); }

  // Input ignores keys aimed at buttons and fields, even after the phone slides away.
  releaseFocus() {
    const active = this.touchBtn.ownerDocument?.activeElement;
    if (active && (active === this.touchBtn || this.view.device.contains(active) || this.view.full.contains(active))) {
      this.r.input?.surface?.focus({ preventScroll: true });
    }
  }

  open(source = 'key') {
    if (this.isOpen) return true;
    this.releaseFocus();
    const ok = this.allowed();
    if (!ok.ok) {
      if (ok.reason) this.view.showHint(ok.reason);
      return false;
    }
    const r = this.r;
    this.homes.connect();
    this.isOpen = true;
    this.source = source;
    if (r.input?.locked) { r.wantLock = false; r.input.unlock(); }
    const l = r.loadout;
    if (l && l.weapon !== 'fist' && r.player.mode === 'foot') {
      this.stowed = l.weapon;
      selectWeapon(l, 'fist');
    } else this.stowed = null;
    this.audio.unlock();
    this.watchWallet();
    if (!this.stack.length || performance.now() - (this.closedAt ?? 0) > 45000) this.home();
    else this.resumePage(false);
    this.view.setOpen(true);
    this.touchBtn.setAttribute('aria-label', 'Put the phone away');
    this.hand.setUse(this.activeCall?.state === 'live' ? 'call' : 'text');
    r.emit?.('phone', { open: true });
    return true;
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.rememberPage();
    this.releaseFocus();
    this.closedAt = performance.now();
    if (this.activeCall) this.activeCall.hangup();
    this.setCameraMode(null);
    this.browser.cleanup();
    this.onTick = null;
    this.view.setOpen(false);
    this.touchBtn.setAttribute('aria-label', 'Phone');
    this.audio.lock();
    const l = this.r.loadout;
    if (this.stowed && l?.weapon === 'fist') selectWeapon(l, this.stowed);
    this.stowed = null;
    if (this.stack.at(-1)?.id === 'call') this.stack.pop();
    if (this.savePending) this.save();
    this.r.emit?.('phone', { open: false });
  }

  tap() { this.audio.tap(); }

  home() {
    if (this.activeCall?.state === 'ringing') this.activeCall.hangup();
    this.browser.cleanup();
    this.setCameraMode(null);
    this.onTick = null;
    this.stack = [];
    this.render(true);
  }

  launch(id, opts = {}) {
    if (!this.isOpen && !this.open('app')) return false;
    if (SHORTCUTS[id]) return this.launch('browser', { site: SHORTCUTS[id] });
    const builders = {
      browser: () => this.browser.page(opts.site ?? 'start', opts.params ?? {}),
      messages: () => apps.messagesPage(this), phone: () => apps.phonePage(this), contacts: () => apps.contactsPage(this),
      maps: () => apps.mapsPage(this), camera: () => apps.cameraPage(this), music: () => apps.musicPage(this), photos: () => apps.galleryPage(this, { app: true }),
      clock: () => apps.clockPage(this), settings: () => apps.settingsPage(this), stocks: () => apps.stocksPage(this),
    };
    if (!builders[id]) return false;
    if (this.activeCall?.state === 'ringing') this.activeCall.hangup();
    this.browser.cleanup();
    this.onTick = null;
    this.stack = [{ id, build: builders[id] }];
    if (id === 'camera') this.setCameraMode(opts.mode ?? 'photo');
    else this.setCameraMode(null);
    this.render(false);
    return true;
  }

  // Back and a quick reopen both rebuild the page. Keep its place only for the life of that stack entry.
  rememberPage() {
    const top = this.stack.at(-1);
    if (!top) return;
    if (top.id === 'camera') top.mode = this.cameraMode;
    const body = this.view.page?.querySelector('.ph-body');
    if (!body) return;
    const focus = this.view.focusEl;
    top.position = { scrollTop: body.scrollTop, selection: body.contains(focus) ? rowKey(focus) : null };
  }

  resumePage(back) {
    const top = this.stack.at(-1);
    this.setCameraMode(top.id === 'camera' ? top.mode ?? 'photo' : null);
    this.render(back);
    if (!top.position) return;
    const { scrollTop, selection } = top.position;
    top.position = null;
    const body = this.view.page.querySelector('.ph-body');
    if (!body) return;
    body.scrollTop = scrollTop;
    if (selection) {
      const matches = this.view.focusables().filter(el => body.contains(el) && rowKey(el) === selection);
      if (matches.length === 1) this.view.setFocus(matches[0]);
    }
  }

  push(build, id = 'page') {
    this.rememberPage();
    if (id !== 'camera') this.setCameraMode(null);
    this.onTick = null;
    this.stack.push({ id, build });
    this.render(false);
  }

  back() {
    const top = this.stack.at(-1);
    if (!top) return this.close();
    if (top.id === 'call' && this.activeCall) return this.activeCall.hangup(); // B, Esc: decline or hang up
    if (top.id === 'browser' && this.stack.length === 1 && this.browser.back()) return;
    this.onTick = null;
    this.stack.pop();
    if (top.id === 'browser') this.browser.cleanup();
    if (!this.stack.length) return this.home();
    this.resumePage(true);
  }

  /** Rebuild the current page (after a change), keeping its scroll. */
  refresh() {
    if (!this.isOpen) return;
    const box = this.view.page?.querySelector('.ph-body');
    const top = box?.scrollTop ?? 0;
    if (this.stack.at(-1)?.id === 'browser') return this.browser.render(true);
    this.render(false, true);
    const next = this.view.page?.querySelector('.ph-body');
    if (next) next.scrollTop = top;
  }

  render(back = false, quiet = false) {
    const top = this.stack.at(-1);
    this.onTick = null;
    let page;
    if (!top) {
      page = this.view.home({ ...this.homeInfo(), badges: { messages: unreadCount(this.messages) + (this.socialUnread ?? 0), phone: this.recents.filter((x) => x.missed && !x.seen).length } });
    } else page = top.el && top.id === 'call' ? top.el : top.build();
    if (top) top.el = page;
    const dark = this.dark();
    if (dark && top && top.id !== 'call') page.classList.add('ph-dark');
    if (top) page.classList.toggle('ph-lit', this.prefs.appearance === 'light'); // chosen, not just daytime
    const has = (sel) => page.matches(sel) || !!page.querySelector(sel);
    const light = !!top && ((!page.classList.contains('ph-dark') && has('.ph-appbar')) || has('.ph-browser'));
    const full = top?.id === 'camera' && page.classList.contains('ph-cam');
    this.view.show(page, { back: back && !quiet, ink: light, full });
    if (quiet) page.style.animation = 'none';
    this.screenKind = !top ? 'home' : top.id === 'call' ? 'call' : top.id === 'camera' ? 'camera' : light ? 'light' : 'dark';
  }

  /** The widget's forecast from the live sky: cooler at night and in rain, cold under a snow sky. */
  weatherText() {
    const w = this.r.visibleWeather ?? {};
    const sky = String(this.r.sky ?? '');
    const night = w.night ?? 0, rain = w.rain ?? 0, cloud = w.cloud ?? 0;
    const snow = /snow|winter/.test(sky);
    const temp = Math.round(snow ? 29 - 4 * night : 61 + 13 * (1 - night) - 7 * rain - 3 * cloud) + '°';
    const text = snow ? 'Snow' : rain > 0.5 ? 'Rain' : rain > 0.1 ? 'Showers' : /fog/.test(sky) ? 'Fog' : cloud > 0.6 ? 'Cloudy'
      : night > 0.5 ? (cloud > 0.3 ? 'Partly cloudy' : 'Clear') : cloud > 0.3 ? 'Partly sunny' : 'Sunny';
    return [temp, text];
  }

  homeInfo() {
    const c = this.clock();
    const [temp, weather] = this.weatherText();
    return { time: c.text, suffix: c.suffix, date: 'Day ' + (c.day + 1) + ' · Chillicothe, MO', weather, temp };
  }

  // ---------- input ----------

  canListen() {
    const r = this.r;
    return !r.paused && r.player?.mode !== 'golf' && !r.hud?.overlayOpen && !r.socialOpen;
  }

  click(e) {
    if (!this.isOpen) return;
    // A tap supersedes the keyboard selection. Virtual activation uses click() with detail 0.
    if (e.detail && this.view.page?.contains(e.target)) this.view.setFocus(null);
    const surface = this.r.input?.surface;
    if (surface && (e.target === surface || surface.contains?.(e.target))) e.stopPropagation();
  }

  key(e) {
    const t = e.target;
    if (t?.closest?.('input, textarea, select, [contenteditable="true"]')) return;
    const code = e.code;
    if (code === PHONE_KEY && !e.ctrlKey && !e.metaKey && !e.altKey) {
      if (e.repeat) return this.swallow(e);
      if (this.isOpen) { this.close(); return this.swallow(e); }
      if (this.canListen() && this.open('key')) this.swallow(e);
      return;
    }
    if (!this.isOpen || PASS_KEYS.has(code)) return;
    this.swallow(e);
    if (e.repeat && !DIRS[code]) return;
    const top = this.stack.at(-1);
    if (DIRS[code]) {
      if (top?.id === 'camera' && !this.view.focusEl) return this.look(DIRS[code]);
      return this.view.move(DIRS[code]);
    }
    if (code === 'Escape') return this.back();
    if (code === 'Backspace') return this.keypad && top?.id === 'keypad' ? this.keypad('Backspace') : this.back();
    if (code === 'Home' || code === 'KeyH') return this.home();
    if (code === 'Tab') return this.view.move(e.shiftKey ? 'up' : 'down');
    if (code === 'Enter' || code === 'NumpadEnter' || code === 'Space') {
      if (top?.id === 'camera' && !this.view.focusEl) return this.shoot();
      if (top?.id === 'keypad' && !this.view.focusEl) return this.keypad?.('Enter');
      return this.view.activate();
    }
    const digit = /^(Digit|Numpad)(\d)$/.exec(code)?.[2];
    if (digit != null) {
      if (top?.id === 'keypad') return this.keypad?.(digit);
      const choice = this.view.page?.querySelectorAll('.ph-choices button')[Number(digit) - 1];
      if (choice) return choice.click();
    }
  }

  swallow(e) {
    e.preventDefault();
    e.stopImmediatePropagation();
  }

  /** roam.js gatherIntent hook. Returns the filtered intent while the phone is out, or null. */
  intent(i, { pad, padPressed, dt }) {
    this.cab.filter(i); // getting in, riding, skipping the ride (phone-taxi.js)
    if (!this.isOpen) {
      if (pad?.up && this.canListen() && !this.padOpened) {
        this.holdUp += dt;
        if (this.holdUp >= PAD_HOLD) { this.padOpened = true; this.open('pad'); }
      } else if (!pad?.up) { this.holdUp = 0; this.padOpened = false; }
      return this.isOpen ? phoneIntent(i, { driving: this.r.player.mode === 'vehicle' }) : null;
    }
    if (padPressed?.size) {
      const top = this.stack.at(-1);
      if (pad?.up && this.padOpened) { /* still holding the button that opened it */ }
      else for (const dir of ['up', 'down', 'left', 'right']) if (padPressed.has(dir)) {
        if (top?.id === 'camera' && !this.view.focusEl) this.look(dir); else this.view.move(dir);
      }
      if (padPressed.has('a')) { if (top?.id === 'camera' && !this.view.focusEl) this.shoot(); else this.view.activate(); }
      if (padPressed.has('b')) this.back();
      if (padPressed.has('y')) this.home();
      if (padPressed.has('back')) this.close();
      if (padPressed.has('start')) {
        this.close();
        // Roam steps the vehicle and checks interaction before applying pause.
        const filtered = phoneIntent(i, { driving: this.r.player.mode === 'vehicle' });
        filtered.pause = true;
        return filtered;
      }
    }
    if (!pad?.up) this.padOpened = false;
    return phoneIntent(i, { driving: this.r.player.mode === 'vehicle' });
  }

  look(dir) {
    const cam = this.r.cam;
    if (!cam) return;
    if (dir === 'left') cam.yaw -= 0.09;
    if (dir === 'right') cam.yaw += 0.09;
    if (dir === 'up') cam.pitch = Math.max(-0.9, cam.pitch - 0.06);
    if (dir === 'down') cam.pitch = Math.min(1.1, cam.pitch + 0.06);
  }

  bindCameraDrag() {
    let last = null;
    this.view.full.addEventListener('pointerdown', (e) => {
      if (!e.target.closest('.ph-cam-view')) return;
      last = [e.clientX, e.clientY];
      e.target.setPointerCapture?.(e.pointerId);
    });
    this.view.full.addEventListener('pointermove', (e) => {
      if (!last || !this.r.cam) return;
      const dx = e.clientX - last[0], dy = e.clientY - last[1];
      last = [e.clientX, e.clientY];
      this.r.cam.yaw += dx * 0.0042;
      this.r.cam.pitch = Math.max(-0.9, Math.min(1.1, this.r.cam.pitch + dy * 0.0036));
    });
    const end = () => { last = null; };
    this.view.full.addEventListener('pointerup', end);
    this.view.full.addEventListener('pointercancel', end);
  }

  // ---------- per frame ----------

  /** roam.js render hook, after the camera is placed: game rules, status bar, the camera app's viewpoint. */
  frame(dt) {
    const r = this.r;
    const step = Math.min(Math.max(dt || 0, 0), 0.1);
    this.tick(step);
    this.cab.camera(step);
    this.cab.render();
    this.r.ems?.render(step);
    if (this.isOpen && this.cameraMode) this.placeCamera();
  }

  tick(dt) {
    const r = this.r, p = r.player;
    if (this.isOpen) {
      const ok = this.allowed();
      if (!ok.ok) {
        if (ok.reason) this.view.showHint(ok.reason);
        this.close();
      }
    }
    const walking = p.mode === 'foot' ? Math.min(1, Math.hypot(r.avatar?.vx ?? 0, r.avatar?.vz ?? 0) / 2.2) : 0;
    this.hand.walking = walking;
    this.hand.step(dt, this.isOpen && p.mode !== 'vehicle');
    this.battery = batteryStep(this.battery, dt, { screen: this.isOpen, charging: p.mode === 'vehicle' || p.mode === 'interior' });
    this.secondClock += dt;
    this.offerClock -= dt;
    let due = false;
    for (let i = 0; i < this.timers.length; i++) if ((this.timers[i].at -= dt) <= 0) due = true;
    if (due) {
      const ready = this.timers.filter((t) => t.at <= 0);
      this.timers = this.timers.filter((t) => t.at > 0);
      for (const t of ready) t.fn();
    }
    if (this.secondClock >= 0.5) {
      this.secondClock = 0;
      this.watchWallet();
      this.watchDeliveries();
      this.syncRadio();
      this.watchSocial();
      if (this.offerClock <= 0) this.offerJob();
      this.touchBtn.hidden = !this.canListen() || p.mode === 'golf';
      if (this.savePending && !this.isOpen) this.save();
    }
    if (!this.isOpen) return;
    // Status bar (four times a second), island and the hand-held sway.
    this.statusClock = (this.statusClock ?? 0) - dt;
    if (this.statusClock <= 0) {
      this.statusClock = 0.25;
      const c = this.clock();
      this.clockText = c.text;
      this.view.setStatus({ time: c.text, bars: signalBars(p.x, p.z, p.mode === 'interior'), battery: this.battery,
        charging: p.mode === 'vehicle' || p.mode === 'interior', ink: this.screenKind === 'light', dim: (r.visibleWeather?.night ?? 0) > 0.5 && !this.dark() });
      if (!this.stack.length) this.view.updateHome(this.homeInfo());
    }
    this.activeCall?.tick();
    this.onTick?.();
    const fp = !!r.cam?.hideAvatar && p.mode !== 'vehicle' && !this.cab.riding;
    this.view.setFirstPerson(fp, SKINS[((r.cityLook?.[0] | 0) % SKINS.length + SKINS.length) % SKINS.length], 1 - (r.visibleWeather?.night ?? 0));
    if (walking > 0.05 && !r.reducedMotion?.matches) {
      this.walkPhase += dt * (6.4 + walking * 3);
      const a = walking * (fp ? 7 : 3.2);
      this.view.setSway(Math.sin(this.walkPhase * 0.5) * a * 0.8, Math.abs(Math.sin(this.walkPhase)) * a, Math.sin(this.walkPhase * 0.5) * walking * 0.8);
    } else this.view.setSway(0, 0, 0);
  }

  /** The 3D handset in the avatar's hand. roam.js calls this right after adding the local avatar. */
  placeHand(people, scene) {
    const r = this.r, a = r.avatar;
    if (!a || !this.hand.weight) { if (this.hand.mesh.visible) this.hand.hide(); return; }
    if (this.hand.mesh.visible || this.hand.weight > 0.5) {
      const d = this.drawOpts;
      d.time = this.clockText ?? ''; d.dim = this.dark();
      this.hand.picture.draw(this.screenKind ?? 'home', d);
    }
    this.hand.setUse(this.activeCall?.state === 'live' ? 'call' : this.cameraMode === 'selfie' ? 'selfie' : this.cameraMode ? 'camera' : 'text');
    const o = this.placeOpts;
    o.x = a.x; o.y = a.y; o.z = a.z; o.look = r.cityLook; o.camera = r.camera.position; o.hidden = !!r.cam?.hideAvatar || !!this.cameraMode;
    this.hand.place(people, scene, o);
  }

  // ---------- camera app ----------

  setCameraMode(mode) {
    if (mode === this.cameraMode) return;
    this.cameraMode = mode;
    document.body.classList.toggle('ph-camera-on', !!mode);
  }

  /** The live-activity pill returns to a call in progress. */
  showCall() {
    const call = this.activeCall;
    if (!call || this.stack.at(-1)?.el === call.el) return;
    this.setCameraMode(null);
    this.browser.cleanup();
    this.stack.push({ id: 'call', build: () => call.el, el: call.el });
    this.render(false);
  }

  /** Photo: from the phone held up in front of the eyes. Selfie: arm's length in front of the face. */
  placeCamera() {
    const r = this.r, a = r.avatar, cam = r.camera;
    if (!a || !cam) return;
    const eye = (a.y ?? 0) + (a.crouch ? 1.05 : 1.6);
    if (this.cameraMode === 'selfie') {
      const fx = Math.sin(a.heading), fz = -Math.cos(a.heading);
      const rx = Math.cos(a.heading), rz = Math.sin(a.heading);
      cam.position.set(a.x + fx * 0.95 + rx * 0.22, eye + 0.12, a.z + fz * 0.95 + rz * 0.22);
      _t.set(a.x + rx * 0.04, eye - 0.16, a.z + rz * 0.04);
      cam.lookAt(_t);
    } else {
      const yaw = r.cam.yaw, pitch = r.cam.pitch ?? 0;
      const fx = Math.sin(yaw), fz = -Math.cos(yaw);
      cam.position.set(a.x + fx * 0.42, eye - 0.06, a.z + fz * 0.42);
      _v.set(fx * Math.cos(pitch), -Math.sin(pitch), fz * Math.cos(pitch));
      cam.lookAt(_t.copy(cam.position).add(_v));
    }
    cam.updateMatrixWorld();
  }

  shoot() {
    const r = this.r;
    if (!this.cameraMode) return;
    let src = '';
    try {
      r.render?.(0);
      const lit = r.lighting?.canvas;
      const source = lit && !lit.hidden && lit.isConnected ? lit : r.renderer.domElement;
      // Small enough to keep a dozen on the device (localStorage), sharp enough for the phone's screen.
      const w = 420, hgt = Math.round(w * source.height / Math.max(1, source.width));
      const out = document.createElement('canvas');
      out.width = w; out.height = hgt;
      out.getContext('2d').drawImage(source, 0, 0, w, hgt);
      src = out.toDataURL('image/jpeg', 0.74);
    } catch { src = ''; }
    this.audio.shutter();
    this.view.flashScreen();
    if (!src) return this.view.showHint('Could not save that photo. Try again.');
    const c = this.clock();
    const street = r.hud?.street?.(r.player.x, r.player.z, r.cam?.yaw ?? 0) || 'Chillicothe';
    this.keepPhoto({ url: src, at: stamp(c), place: (this.cameraMode === 'selfie' ? 'Selfie' : 'Photo') + ' · ' + street + ' · ' + stamp(c) });
    if (this.cameraThumb) this.cameraThumb.style.backgroundImage = `url(${src})`;
    r.emit?.('phone-photo', { selfie: this.cameraMode === 'selfie', x: r.player.x, z: r.player.z });
  }

  // ---------- the camera roll (saved on the device, capped: phone-core.js PHOTO_LIMIT) ----------

  loadPhotos() {
    let text = null;
    try { text = this.storage?.getItem(PHOTO_LIMIT.key) ?? null; } catch { text = null; }
    this.roll = photosFrom(text);
    this.syncPhotos();
  }

  /** Newest first for the gallery. */
  syncPhotos() {
    this.photos = this.roll.map((p) => ({ id: p.id, src: p.url, at: p.at, label: p.place })).reverse();
  }

  saveRoll() {
    // A full disk drops the oldest photos until the rest fit.
    for (;;) {
      try { this.storage?.setItem(PHOTO_LIMIT.key, JSON.stringify(this.roll)); return true; }
      catch { if (!this.roll.length) return false; this.roll.shift(); }
    }
  }

  keepPhoto(photo) {
    this.roll = keepPhoto(this.roll, photo);
    const saved = this.saveRoll();
    this.syncPhotos();
    if (!saved) this.view.showHint('Storage is full: this photo is kept until you close the game.');
  }

  deletePhoto(id) {
    this.roll = this.roll.filter((p) => p.id !== id);
    this.saveRoll();
    this.syncPhotos();
  }

  // ---------- messages, notices, money ----------

  text(from, text, action = null, { silent = false } = {}) {
    const m = pushMessage(this.messages, { from, text, at: stamp(this.clock()), action });
    this.saveSoon();
    this.updateBadge();
    if (silent) { m.read = true; return m; }
    this.notify('messages', from, text, () => this.launch('messages') && this.push(() => apps.threadPage(this, from)));
    if (this.isOpen && !this.stack.length) this.render(false, true);
    return m;
  }

  notify(app, title, text, action) {
    this.audio.buzz(true);
    if (this.isOpen && this.stack.at(-1)?.id !== 'camera') this.view.notify(app, title, text, this.clock().text, action);
    else this.view.showHint(title + ': ' + text.slice(0, 80) + (text.length > 80 ? '…' : '') + '  ·  ' + (this.r.input?.touch ? 'tap the phone' : 'N'), 4.5);
  }

  /** The multiplayer chat (player-social.js on roam-net.js), when this build has it. */
  social() {
    const s = this.r.net?.social;
    return s && s.supported ? s : null;
  }

  /** Twice a second: notice players' new messages (the social code keeps them; nothing is copied here). */
  watchSocial() {
    const s = this.social();
    if (this.friendThread != null && this.stack.at(-1)?.id !== 'friend') { s?.open(null); this.friendThread = null; }
    if (!s) return;
    const counts = (this.socialSeen ??= new Map());
    let unread = 0;
    for (const c of s.conversations()) {
      unread += c.unread;
      const list = s.messages(c.id);
      const before = counts.get(c.id);
      counts.set(c.id, list.length);
      if (before == null || list.length <= before || !c.unread) continue;
      const last = list.at(-1);
      if (last && !last.mine) this.notify('messages', c.name, last.text, () => this.launch('messages') && this.push(() => apps.friendPage(this, c.id), 'friend'));
    }
    if (unread !== this.socialUnread) { this.socialUnread = unread; this.updateBadge(); }
  }

  updateBadge() {
    const n = unreadCount(this.messages) + (this.socialUnread ?? 0);
    this.badge.hidden = !n;
    this.badge.textContent = String(n);
  }

  colourFor(name) {
    let h = 0;
    for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    return COLOURS[h % COLOURS.length];
  }

  actionButton(action) {
    const label = action.label ?? { job: 'Accept job', map: 'Show on map', site: 'Open', call: 'Call back' }[action.type] ?? 'Open';
    const go = () => {
      if (action.type === 'job') this.acceptJob(action.id);
      else if (action.type === 'map') this.markOnMap(action.pos, action.name ?? 'Place', action.id);
      else if (action.type === 'site') this.launch('browser', { site: action.site, params: action.params ?? {} });
      else if (action.type === 'call') this.call(action.id);
    };
    return h('button', { type: 'button', class: 'ph-pill', tabindex: -1, text: label, onclick: go, style: 'display:block' });
  }

  /** Observe the wallet so the bank shows what came in and went out (labelled when the phone made the payment). */
  watchWallet() {
    const w = this.r.wallet;
    if (!w) return;
    const cash = w.cash;
    if (this.lastCash != null && cash !== this.lastCash) {
      ledgerEntry(this.ledger, cash - this.lastCash, this.nextLabel ?? (cash > this.lastCash ? 'Deposit · cash' : 'Card payment'), stamp(this.clock()));
      this.nextLabel = null;
      this.saveSoon();
    }
    this.lastCash = cash;
  }

  later(seconds, fn) { this.timers.push({ at: seconds, fn }); }

  // ---------- purchases (through phone-homes.js, never stored here) ----------

  async buyCar(order) {
    this.watchWallet();
    this.nextLabel = 'Grand River Autos · ' + order.model.name;
    const res = await this.homes.buyCar(order);
    this.r.wallet?.refresh?.();
    this.r.hud?.setCash?.(this.r.wallet?.cash ?? 0);
    this.watchWallet();
    this.nextLabel = null;
    if (!res.ok) return res;
    const v = res.vehicle ?? {};
    const where = res.garage?.curb ? (v.home ? 'the curb outside ' + (this.homes.homePlace(v.home) ?? 'your home') : 'the curb near you') : 'the garage at ' + (res.garage?.place ?? 'your home');
    res.order = String(1000 + ((Date.now() / 1000) | 0) % 9000);
    this.audio.buzz(true);
    this.text('Grand River Autos', `Receipt #${res.order}: ${order.model.name}, ${order.paint?.name ?? 'Factory'} paint${order.options?.length ? ', ' + order.options.length + ' option' + (order.options.length > 1 ? 's' : '') : ''}. Paid ${money(res.paid || order.quote?.total || 0)}.${v.plate ? ' Plate ' + v.plate + '.' : ''} ${v.status === 'garage' ? 'Parked in' : 'Delivering to'} ${where}.`, null, { silent: this.isOpen });
    if (v.id && v.status === 'delivering') this.deliveries.set(v.id, { by: 'dealer', status: v.status, name: order.model.name });
    else {
      // Already parked in the bay: the delivery driver texts once the paperwork is done.
      this.later(12, () => this.delivered({ id: v.id, name: order.model.name, where: res.garage?.place ?? 'your garage', bays: res.garage?.capacity, bay: v.bay, pos: res.garage?.pos ?? null }, 'dealer'));
    }
    return res;
  }

  async buyHome(listing) {
    this.watchWallet();
    this.nextLabel = 'Hearthline Realty · ' + listing.name;
    const res = await this.homes.buyHome(listing);
    this.r.wallet?.refresh?.();
    this.r.hud?.setCash?.(this.r.wallet?.cash ?? 0);
    this.watchWallet();
    this.nextLabel = null;
    if (res.ok) {
      this.text('Hearthline Realty', `Congratulations! ${listing.name} is yours. ${listing.garage ? 'Its garage can take deliveries from Grand River Autos.' : 'Your keys are under the mat.'}`,
        { type: 'map', pos: [listing.x, listing.z], id: listing.id, name: listing.name }, { silent: this.isOpen });
    }
    return res;
  }

  /** Sell an owned home back to Hearthline (home-life.js sellHome); the ledger labels the payment. */
  async sellHome(listing) {
    this.watchWallet();
    this.nextLabel = 'Hearthline Realty · sold ' + listing.name;
    const res = await this.homes.sellHome(listing);
    this.r.wallet?.refresh?.();
    this.r.hud?.setCash?.(this.r.wallet?.cash ?? 0);
    this.watchWallet();
    this.nextLabel = null;
    if (res.ok) this.text('Hearthline Realty', res.message || `${listing.name} is sold.`, null, { silent: this.isOpen });
    return res;
  }

  /** Buy or sell shares (phone-stocks.js trade, under the wallet lock); the ledger labels the payment. */
  async tradeStock(order) {
    const w = this.r.wallet;
    this.watchWallet();
    this.nextLabel = 'Stocks · ' + (order.side === 'buy' ? 'bought ' : 'sold ') + String(order.symbol ?? '').toUpperCase();
    const res = await trade(w, this.storage, order);
    this.r.hud?.setCash?.(w?.cash ?? 0);
    this.watchWallet();
    this.nextLabel = null;
    return res;
  }

  homesChanged(e) {
    if (e?.kind === 'vehicle' || e?.kind === 'delivery') this.watchDeliveries();
  }

  watchDeliveries() {
    const api = this.homes.api;
    if (!api?.vehicle || !this.deliveries.size) return;
    for (const [id, d] of this.deliveries) {
      const v = api.vehicle(id);
      if (!v) { this.deliveries.delete(id); continue; }
      if (v.status === 'delivering') continue;
      this.deliveries.delete(id);
      const home = v.status === 'garage' && v.home ? this.homes.homePlace(v.home) : null;
      this.delivered({ id, name: v.name ?? d.name, where: home, bay: v.bay, pos: v.pos, status: v.status }, d.by);
    }
  }

  delivered(car, by) {
    const where = car.status === 'street' || (!car.where && car.pos) ? 'parked at the curb'
      : (car.bay != null && car.bays !== 1 ? 'in bay ' + (car.bay + 1) + ' of the garage at ' : 'in the garage at ') + (car.where ?? 'your home');
    const action = car.pos ? { type: 'map', pos: car.pos, id: car.id, name: car.name } : null;
    if (by === 'mechanic') {
      this.text('Mechanic · Dale', `Your ${car.name} is ${car.status === 'street' ? 'parked right near you' : where}. Keys are in it.`, action);
      return;
    }
    this.text('Grand River Autos', `Delivered: your ${car.name} is ${where}. Enjoy the drive!`, action);
    this.incoming('dealer', (call) => {
      call.say(`Hi, Grand River Autos here. Your new ${car.name} is ${where}. Thanks for buying online!`);
      call.choose([...(car.pos || car.id ? [['Show me on the map', () => { call.say('Route is on your map.'); this.markOnMap(car.pos, car.name, car.id); call.end(1.2); }]] : []),
        ['Thanks!', () => { call.say('Drive safe.'); call.end(1); }]]);
    });
  }

  // ---------- calls ----------

  /** The fixed numbers, then the riders who gave you theirs (street-riders.js). */
  contacts() { return [...CONTACTS, ...riderContacts(this.r.wallet?.town)]; }

  call(id) {
    const contact = this.contacts().find((c) => c.id === id) ?? { id: 'unknown', name: String(id), number: String(id), note: '' };
    return this.startCall(contact, { script: apps.callScript(this, contact.id) });
  }

  dial(number) {
    const digits = String(number).replace(/\D/g, '');
    if (!digits) return false;
    const contact = this.contacts().find((c) => c.number.replace(/\D/g, '') === digits);
    if (contact) return this.call(contact.id);
    return this.startCall({ id: 'unknown', name: number, number, note: '' }, { script: apps.callScript(this, 'unknown') });
  }

  startCall(contact, { incoming = false, script = null } = {}) {
    if (this.activeCall) return false;
    if (!this.isOpen && !this.open('call')) return false;
    const call = new apps.Call(this, contact, { incoming, script });
    this.activeCall = call;
    this.recents.unshift({ id: contact.id, name: contact.name, at: stamp(this.clock()), outgoing: !incoming, missed: false });
    if (this.recents.length > 12) this.recents.length = 12;
    this.saveSoon();
    this.browser.cleanup();
    this.setCameraMode(null);
    this.view.hideBanner();
    this.stack.push({ id: 'call', build: () => call.el, el: call.el });
    this.render(false);
    call.begin();
    if (incoming) this.callTimeout = setTimeout(() => { if (call.state === 'ringing') call.hangup(); }, 15000);
    return true;
  }

  incoming(id, script) {
    const contact = this.contacts().find((c) => c.id === id);
    if (!contact || this.activeCall) return false;
    if (!this.isOpen && !this.allowed().ok) {
      this.recents.unshift({ id, name: contact.name, at: stamp(this.clock()), missed: true });
      this.view.showHint('Missed call · ' + contact.name, 3.5);
      return false;
    }
    return this.startCall(contact, { incoming: true, script });
  }

  callEnded(call, { missed }) {
    clearTimeout(this.callTimeout);
    if (this.activeCall === call) this.activeCall = null;
    this.view.setLive('');
    this.hand.setUse('text');
    if (missed) {
      const rec = this.recents.find((x) => x.id === call.contact.id);
      if (rec) rec.missed = true;
      this.saveSoon();
    }
    setTimeout(() => {
      if (this.stack.at(-1)?.el !== call.el) return;
      this.stack.pop();
      if (this.isOpen) this.stack.length ? this.render(true) : this.home();
    }, 1100);
  }

  /** 911: dispatch through the police and fire systems when they offer a way; otherwise say so honestly. */
  emergency(call, service, nature = null) {
    const res = this.dispatch(service, nature);
    call.say(res.line);
    if (res.handled && res.eta) call.say('They should be there in about ' + Math.max(1, Math.round(res.eta)) + ' seconds. Stay on the line if it is safe.');
    call.end(res.handled ? 3.6 : 3);
  }

  dispatch(service, nature = null) {
    const r = this.r, p = r.player;
    const street = (r.hud?.street?.(p.x, p.z, r.cam?.yaw ?? 0) || '').split(' · ').pop();
    const place = /^Near /.test(street) ? 'near ' + street.slice(5) : street ? 'on ' + street : 'at your location';
    const request = { service, nature, x: p.x, z: p.z, place, at: stamp(this.clock()), from: 'phone', handled: false, units: [], eta: null, line: '' };
    // Listeners answer it: the police (police-chase.js), the ambulance service (ems-system.js).
    try { r.emit?.('emergency-call', request); } catch (err) { console.error(err); }
    if (!request.handled && service === 'police') this.callPolice(request);
    if (!request.handled && service === 'fire') this.callFire(request);
    if (request.handled) return { handled: true, eta: request.eta, line: request.line || EMERGENCY[service].line };
    this.needs.add(EMERGENCY[service].need);
    const line = service === 'fire' ? 'We have no fire reported ' + place + '. If you see smoke or flames, get clear and call back.'
      : service === 'police' ? 'I have logged your call ' + place + '. Every unit is committed right now; stay somewhere safe.'
      : 'I have logged a medical call ' + place + '. No ambulance is free right now. If you can, get to Hedrick Medical Center.';
    return { handled: false, line };
  }

  /** Police calls for service straight to the police code when nothing answered the event (an older build). */
  callPolice(request) {
    const chase = this.r.chase;
    if (typeof chase?.dispatchCall !== 'function') return;
    let res = null;
    try { res = chase.dispatchCall(request.x, request.z, { nature: request.nature }); } catch (err) { console.error(err); return; }
    if (!res || res.status === 'ignored') { if (res?.line) request.line = res.line; return; }
    Object.assign(request, { handled: true, units: res.callsign ? [res.callsign] : [], eta: res.eta, line: res.line });
  }

  /** The nearest burning building or car within a few blocks: send the brigade now. */
  callFire(request) {
    const sys = this.r.blaze;
    const brigade = sys?.brigade;
    if (!brigade?.dispatch) return;
    let best = null, bestD = 420;
    const consider = (inc) => {
      if (!inc || !sys.incidentActive?.(inc)) return;
      const d = Math.hypot(inc.x - request.x, inc.z - request.z);
      if (d < bestD) { bestD = d; best = inc; }
    };
    try {
      for (const rec of sys.structures?.values?.() ?? []) if (rec.s?.burning) consider(rec.incident ??= { key: `s:${rec.id}`, kind: 'structure', rec, x: rec.cx, z: rec.cz, age: 0, power: 1 });
      for (const c of sys.cars?.values?.() ?? []) if (c.p?.flame > 0.05) consider(c.incident ??= { key: `c:${c.id}`, kind: 'car', car: c, x: c.v.x, z: c.v.z, age: 0, power: 1 });
    } catch { best = null; }
    if (!best) return;
    if (brigade.called?.has(best.key)) {
      Object.assign(request, { handled: true, units: ['engine'], line: 'Fire crews are already on their way to that fire. Stay well back.' });
      return;
    }
    const engine = brigade.dispatch(best, 0);
    if (!engine) return;
    brigade.called?.set(best.key, 1);
    Object.assign(request, { handled: true, units: ['engine'], eta: engine.total ? engine.total / 11 : null,
      line: 'The fire department is responding ' + request.place + '. Get everyone out and stay clear.' });
  }

  deliver(call, car) {
    const r = this.r, p = r.player;
    call.say('Let me check…');
    Promise.resolve(this.homes.deliverCar(car.id, { x: p.x, z: p.z, heading: r.avatar?.heading ?? r.cam?.yaw ?? 0 })).then((res) => {
      if (!res?.ok) { call.say(res?.message || 'I can’t get to it right now. Try me again later.'); call.end(2.2); return; }
      if (res.eta > 0) {
        this.deliveries.set(car.id, { by: 'mechanic', status: 'delivering', name: car.name });
        call.say(res.message || `On my way with your ${car.name}. Give me about ${Math.round(res.eta)} seconds.`);
      } else {
        call.say(`Done. Your ${car.name} is parked right beside you.`);
        if (res.pos) this.markOnMap(res.pos, car.name, null, true);
      }
      call.end(2.4);
    });
  }

  // ---------- valet: the downloaded cars in the Dale Drive parking tower ----------

  /** The tower's cars nobody is driving: [{id, name}]. */
  valetCars() {
    const out = [];
    for (const v of this.r.vehicles?.values?.() ?? []) {
      if (typeof v.id === 'string' && v.id.startsWith('exotic:') && !v.driver && !v.wrecked) out.push({ id: v.id, name: exoticName(v.id) });
    }
    return out;
  }

  valetReason() {
    const r = this.r, p = r.player;
    if (r.heatState?.level) return 'Not with the police around. Call me when it’s quiet.';
    if (p.mode === 'interior') return 'Head outside to the street and call me again.';
    if (p.mode === 'vehicle') return 'Park and step out, and I’ll bring it to you.';
    if (p.mode !== 'foot') return 'I can’t get a car to you there.';
    return '';
  }

  valet(call, car) {
    const reason = this.valetReason();
    if (reason) { call.say(reason); call.end(2.2); return; }
    call.say(`Sure thing. My valet will bring the ${car.name} down from the tower on Dale Drive and park it near you.`);
    call.end(2.4);
    this.later(VALET_SECONDS, () => this.valetArrive(car.id));
  }

  /** A safe place for the car near the player: a clear parking spot in front (walls, water, other cars), else the nearest clear road. */
  valetSpot(v) {
    const r = this.r, p = r.player;
    const heading = p.heading ?? r.avatar?.heading ?? r.cam?.yaw ?? 0;
    let spot = null;
    try { spot = r.town?.parkingSpot?.({ x: p.x, z: p.z, heading: heading + Math.PI }, 'coupe', v) ?? null; } catch { spot = null; }
    if (!spot) { try { spot = r.homes?.roadSpot?.(p.x, p.z, 'coupe', 120) ?? null; } catch { spot = null; } }
    return spot;
  }

  valetArrive(id, tries = 0) {
    const r = this.r, v = r.vehicles?.get(id), name = exoticName(id);
    if (!v || v.driver) { this.text('Mechanic · Dale', `Someone has the ${name} out right now. Try another car.`); return; }
    if (r.player.mode !== 'foot') {
      if (tries < 6) this.later(5, () => this.valetArrive(id, tries + 1));
      else this.text('Mechanic · Dale', `I couldn’t find you to hand over the ${name}. Call me again from the street.`);
      return;
    }
    const spot = this.valetSpot(v);
    if (!spot) { this.text('Mechanic · Dale', `I couldn’t find a safe place to leave the ${name} near you. Walk to an open street and call me again.`); return; }
    const [x, z, heading] = spot;
    Object.assign(v, { x, z, heading, y: r.world?.heightAt?.(x, z) ?? v.y, speed: 0, lat: 0, steer: 0, pitch: 0, roll: 0, air: 0, tip: 0, tipRate: 0, moved: true });
    try { vehicleStep(v, {}, r.world, 1 / 60); } catch { /* settles on the next step */ }
    v.speed = 0;
    this.text('Mechanic · Dale', `Your ${name} is parked near you. Keys are in it.`, { type: 'map', pos: [x, z], name });
  }

  // ---------- cab ----------

  taxiReason() {
    const r = this.r, p = r.player;
    if (r.heatState?.level) return 'Grand River Cab. Sorry, we don’t pick up near police activity.';
    if (r.streetJobs?.active) return 'Grand River Cab. Finish the job you are on first, then call us.';
    if (p.mode === 'vehicle') return 'Grand River Cab. Park and step out, and we’ll come get you.';
    if (p.mode === 'interior') return 'Grand River Cab. Head outside to the street and call again.';
    if (p.mode !== 'foot') return 'Grand River Cab. We can’t reach you there.';
    return '';
  }

  taxiDestinations() {
    const r = this.r, p = r.player;
    const out = [];
    const wp = this.waypointPos();
    if (wp) out.push({ name: 'My waypoint', pos: wp });
    for (const l of this.homes.ownedHomes().slice(0, 2)) out.push({ name: 'Home · ' + l.name, pos: l.pos });
    const places = (r.town?.atlas?.places ?? []).filter((x) => x.pos && Math.hypot(x.pos[0] - p.x, x.pos[1] - p.z) > 220);
    // The airport: Livingston County's KCHT, out past the east edge of town (the terminal car park).
    const airport = places.find((x) => x.id === 'airport');
    out.push({ name: 'Airport · KCHT', pos: airport?.pos ?? AIRPORT_LOT });
    const wanted = ['dealer', 'garage', 'realty', 'park', 'courthouse', 'hospital', 'club'];
    places.sort((a, b) => (wanted.findIndex((w) => String(a.id).toLowerCase().includes(w)) + 1 || 99) - (wanted.findIndex((w) => String(b.id).toLowerCase().includes(w)) + 1 || 99) || a.name.localeCompare(b.name));
    for (const pl of places) if (out.length < 6 && pl !== airport && !out.some((o) => o.name === pl.name)) out.push({ name: pl.name, pos: pl.pos });
    return out.filter((d) => Math.hypot(d.pos[0] - p.x, d.pos[1] - p.z) > 60);
  }

  /** Book Grand River Cab to `dest` ({name, pos}) from the phone or the city map. Returns {ok, message}. */
  bookCab(dest) {
    const reason = this.taxiReason();
    if (reason) return { ok: false, reason: true, message: reason };
    const res = this.cab.book(dest);
    if (!res.ok) return res;
    const est = taxiFare(Math.hypot(dest.pos[0] - this.r.player.x, dest.pos[1] - this.r.player.z) * 1.3);
    return { ...res, message: res.message + ` About ${money(est)} to ${dest.name} on the meter, charged to your card when you get out.` };
  }

  taxi(call, dest) {
    const res = this.bookCab(dest);
    call.say(res.message);
    call.end(res.ok ? 2.4 : res.reason ? 2 : 2.2);
  }

  /** The meter at the end of a ride, charged to the card (the wallet is the game's, not the phone's). */
  chargeCab(fare, where) {
    const r = this.r, w = r.wallet;
    if (!(fare > 0)) return;
    this.watchWallet();
    this.nextLabel = 'Grand River Cab';
    const pay = w?.lock ? w.lock(() => {
      if (w.refresh() === false) return 0;
      const paid = Math.min(fare, Math.max(0, w.cash));
      w.cash -= paid;
      if (w.save() === false) { w.cash += paid; return 0; }
      return paid;
    }) : Promise.resolve(0);
    Promise.resolve(pay).then((paid) => {
      r.hud?.setCash?.(w?.cash ?? 0);
      this.watchWallet();
      this.nextLabel = null;
      if (paid >= fare) this.text('Grand River Cab', `Thanks for riding. ${money(fare)} charged for your trip to ${where}.`);
      else this.text('Grand River Cab', `Your card covered ${money(paid)} of the ${money(fare)} fare to ${where}. Please call us to settle up.`);
    });
  }

  // ---------- maps ----------

  waypointPos() {
    const wp = this.r.town?.waypoint;
    if (Array.isArray(wp) && wp.length === 2) return wp;
    if (wp != null) return this.r.town?.atlas?.place?.(wp)?.pos ?? null;
    return null;
  }

  markOnMap(pos, name, id = null, quiet = false) {
    const ok = this.homes.waypoint(id, pos);
    if (ok && !quiet) this.view.showHint('Route set · ' + name, 2.4);
    return ok;
  }

  clearWaypoint() {
    if (this.r.town) this.r.town.waypoint = null;
  }

  openAtlas() {
    const town = this.r.town;
    this.close();
    town?.atlas?.open?.();
  }

  pins() {
    const out = [];
    for (const l of this.homes.ownedHomes()) out.push({ pos: l.pos, mark: 'H', colour: '#1f8f6a' });
    for (const c of this.homes.cars()) if (c.pos && c.status !== 'garage') out.push({ pos: c.pos, mark: 'C', colour: '#e8742b' });
    const doors = this.r.town?.doors ?? {};
    if (doors.dealer) out.push({ pos: [doors.dealer.x, doors.dealer.z], mark: 'A', colour: '#c4521a' });
    if (doors.garage) out.push({ pos: [doors.garage.x, doors.garage.z], mark: 'G', colour: '#3c5f86' });
    if (doors.realty) out.push({ pos: [doors.realty.x, doors.realty.z], mark: 'R', colour: '#1f5f56' });
    return out;
  }

  mapPlaces() {
    const r = this.r, p = r.player;
    const list = [];
    const near = (pos) => Math.hypot(pos[0] - p.x, pos[1] - p.z);
    for (const c of this.homes.cars()) if (c.pos && c.status !== 'garage') list.push({ id: c.id, name: c.name, sub: c.where, pos: c.pos, icon: 'Car', colour: 'linear-gradient(#f28a3d,#c4521a)' });
    for (const l of this.homes.ownedHomes()) list.push({ id: l.id, name: l.name, sub: 'Your home', pos: l.pos, icon: 'Home', colour: 'linear-gradient(#2c7a6f,#1f5f56)' });
    const doors = r.town?.doors ?? {};
    if (doors.dealer) list.push({ name: 'Randy’s Auto Sales', sub: 'Car lot and test drives', pos: [doors.dealer.x, doors.dealer.z], icon: 'Autos', colour: 'linear-gradient(#f28a3d,#c4521a)' });
    if (doors.garage) list.push({ name: 'Prenger’s garage', sub: 'Workshop and storage', pos: [doors.garage.x, doors.garage.z], icon: 'Garage', colour: 'linear-gradient(#7aa0c8,#3c5f86)' });
    if (doors.realty) list.push({ name: 'Gaslight Real Estate', sub: 'Home tours and listings', pos: [doors.realty.x, doors.realty.z], icon: 'Realty', colour: 'linear-gradient(#2c7a6f,#1f5f56)' });
    for (const x of list) x.metres = near(x.pos);
    return list;
  }

  // ---------- radio ----------

  carRadio() {
    const r = this.r;
    return r.player.mode === 'vehicle' && !!r.town?.radioCar?.();
  }

  radioStation() {
    if (this.carRadio()) return this.r.town?.state?.radio ?? 'off';
    return this.playing ? this.prefs.station : 'off';
  }

  async tune(id) {
    const r = this.r, t = r.town;
    r.game?.sound?.unlock?.();
    if (this.carRadio()) {
      const result = await t.update?.({ type: 'radio', id }, () => !!t.radioCar());
      if (result?.status === 'tuned') { t.radio.retry(); t.radio.sync(id, true); }
    } else if (id === 'off') this.playing = false;
    else if (!t?.state?.tape || canTuneRadio(id, t.state.tape)) {
      this.prefs.station = id;
      this.playing = true;
      this.saveSoon();
      this.radio ??= new CarRadio(r.game?.sound);
      this.radio.retry();
      this.syncRadio();
    }
    this.refresh();
  }

  tuneStep(d) {
    const tape = this.r.town?.state?.tape;
    const ids = Object.keys(PROGRAMS).filter((id) => !tape || canTuneRadio(id, tape));
    const cur = ids.indexOf(this.radioStation());
    this.tune(ids[(cur + d + ids.length) % ids.length] ?? 'county');
  }

  /** The phone speaker plays on foot; in a car the car radio takes over. */
  syncRadio() {
    if (!this.radio) return;
    this.radio.sync(this.prefs.station, !!this.playing && !this.carRadio() && !document.hidden && !this.r.paused);
  }

  // ---------- street job offers ----------

  offerJob() {
    const r = this.r, jobs = r.streetJobs;
    this.offerClock = 150 + Math.random() * 120;
    if (!jobs?.available || jobs.active || jobs.startReason?.() || this.activeCall) return;
    if (this.messages.some((m) => m.action?.type === 'job' && !m.read)) return;
    let plans;
    try { plans = jobs.plans ??= streetJobPlans(r.world, r.env); } catch { return; }
    r.wallet?.refresh?.();
    const open = (plans ?? []).filter((plan) => streetJobOpen(plan, r.wallet?.town?.streetJobs ?? { records: {} }));
    if (!open.length) return;
    const plan = open[Math.floor(Math.random() * open.length)];
    const trip = jobs.trip(plan), pays = jobs.pays(trip).map(money).join('–');
    const known = riderCall(plan, trip.visit, r.wallet?.town); // riders who gave you their number ask you themselves
    if (known) this.text(known.from, `${known.text} From ${trip.stops[0].name}. It pays ${pays}.`, { type: 'job', id: plan.id });
    else this.text('Grand River Courier', `${plan.type === 'ride' ? 'Passenger waiting' : 'Delivery ready'}: ${plan.name}, ${trip.stops.map((s) => s.name).join(' → ')}. Pays ${pays}.`,
      { type: 'job', id: plan.id });
  }

  acceptJob(id) {
    const jobs = this.r.streetJobs;
    if (jobs?.available) try { jobs.plans ??= streetJobPlans(this.r.world, this.r.env); } catch { /* no stops in this build */ }
    const plan = jobs?.plans?.find((p) => p.id === id);
    if (!plan) return this.view.showHint('That job has been taken.');
    const reason = jobs.active ? 'You are already on a job.' : jobs.startReason?.();
    if (reason) return this.view.showHint(reason);
    this.close();
    jobs.start(plan);
  }

  // ---------- test and tool access ----------

  get debug() {
    const ph = this;
    return {
      openModel(i = 0) {
        const m = ph.homes.models()[i];
        if (m) ph.browser.open('autos', { view: 'model', id: m.id, paint: m.paints[Math.min(2, m.paints.length - 1)]?.id ?? 'factory', options: m.options.slice(0, 1).map((o) => o.id), angle: 0 });
        return m?.name ?? null;
      },
      checkout() {
        const cur = ph.browser.history[ph.browser.index];
        ph.browser.open('autos', { ...cur.params, view: 'checkout', garage: null });
      },
      async buySelected() {
        const cur = ph.browser.history[ph.browser.index];
        if (cur.params.view !== 'checkout') this.checkout();
        const btn = ph.view.page?.querySelector('.gra-buy');
        btn?.click();
        for (let k = 0; k < 40 && ph.browser.history[ph.browser.index]?.params.view !== 'done'; k++) await new Promise((r) => setTimeout(r, 50));
        return ph.browser.history[ph.browser.index]?.params.result ?? null;
      },
      openListing(i = 0) {
        const l = ph.homes.listings(8)[i];
        if (l) ph.browser.open('homes', { view: 'listing', id: l.id });
        return l?.name ?? null;
      },
      call(id) { return ph.call(id); },
      choose(n) { ph.view.page?.querySelectorAll('.ph-choices button')[n]?.click(); },
      choose911(service) { const i = ['police', 'ambulance', 'fire'].indexOf(service); this.choose(i); },
      chooseText(text) { [...(ph.view.page?.querySelectorAll('.ph-choices button') ?? [])].find((b) => b.textContent.includes(text))?.click(); },
      choices() { return [...(ph.view.page?.querySelectorAll('.ph-choices button') ?? [])].map((b) => b.textContent); },
      answer() { ph.activeCall?.answer(); },
      deliveredNow() { const t = ph.timers.splice(0); for (const x of t) x.fn(); },
      offerJob() { ph.offerClock = 0; ph.offerJob(); },
      text: (from, text) => ph.text(from, text),
    };
  }

  dispose() {
    removeEventListener('keydown', this.onKey, true);
    removeEventListener('click', this.onClick, true);
    this.close();
    this.hand.dispose();
    this.view.dispose();
    this.touchBtn.remove();
    this.radio?.pause();
  }
}

export { succeeded };
