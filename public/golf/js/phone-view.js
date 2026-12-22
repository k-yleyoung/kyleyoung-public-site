// The phone's screen: device frame, status bar, island, home screen, banners and navigation that works
// with keys, mouse, touch and a game controller. Plain DOM; game rules live in phone-system.js.
import { PhoneHand3D, HAND_BOX } from './phone-fphand.js';
import { h } from './hud-roam.js';
import { APPS } from './phone-core.js';
import { PHONE_CSS } from './phone-style.js';

const NS = 'http://www.w3.org/2000/svg';
/** White pictograms on a 32-unit grid. */
const GLYPHS = {
  phone: 'M9.5 4.5c1-.6 2.2-.3 2.8.7l2 3.4c.5.9.3 2-.5 2.6l-1.6 1.2c1.2 2.6 3.3 4.7 5.9 5.9l1.2-1.6c.6-.8 1.7-1 2.6-.5l3.4 2c1 .6 1.3 1.8.7 2.8l-1.2 2c-.9 1.5-2.7 2.2-4.4 1.7C13.7 22.8 9.2 18.3 7.5 11.6c-.5-1.7.2-3.5 1.7-4.4z',
  messages: 'M16 5C9.4 5 4 9.4 4 14.8c0 3 1.6 5.6 4.2 7.4-.2 1.6-1 3.1-2.2 4.3 2.4-.1 4.6-1 6.2-2.3 1.2.3 2.5.5 3.8.5 6.6 0 12-4.4 12-9.9S22.6 5 16 5z',
  browser: 'M16 4a12 12 0 1 0 0 24 12 12 0 0 0 0-24zm0 2.2a9.8 9.8 0 0 1 9.6 7.8l-6.9 2.7-2.7 6.9a9.8 9.8 0 0 1 0-17.4zM13.3 13.3l7.2-3.8-3.8 7.2-7.2 3.8z',
  music: 'M23 5v14.2a3.6 3.6 0 1 1-2-3.2V9.3l-9 2v10.9a3.6 3.6 0 1 1-2-3.2V8.6z',
  maps: 'M16 3.5c-4.4 0-8 3.4-8 7.8 0 5.6 8 15.2 8 15.2s8-9.6 8-15.2c0-4.4-3.6-7.8-8-7.8zm0 11a3.2 3.2 0 1 1 0-6.4 3.2 3.2 0 0 1 0 6.4z',
  camera: 'M12 7l-1.8 2.5H7a3 3 0 0 0-3 3V22a3 3 0 0 0 3 3h18a3 3 0 0 0 3-3v-9.5a3 3 0 0 0-3-3h-3.2L20 7zm4 5.2a5 5 0 1 1 0 10 5 5 0 0 1 0-10zm0 2.2a2.8 2.8 0 1 0 0 5.6 2.8 2.8 0 0 0 0-5.6z',
  autos: 'M8.6 9.5c.5-1.3 1.7-2.1 3.1-2.1h8.6c1.4 0 2.6.8 3.1 2.1l1.7 4.4c1.3.4 2.3 1.6 2.3 3V22h-2v2a1.5 1.5 0 0 1-3 0v-2H9.6v2a1.5 1.5 0 0 1-3 0v-2h-2v-5.1c0-1.4 1-2.6 2.3-3zm2.4 4.2h10l-1.4-3.5a1 1 0 0 0-.9-.6h-5.4a1 1 0 0 0-.9.6zM8.5 18.5a1.6 1.6 0 1 0 3.2 0 1.6 1.6 0 0 0-3.2 0zm11.8 0a1.6 1.6 0 1 0 3.2 0 1.6 1.6 0 0 0-3.2 0z',
  homes: 'M16 4.5 3.5 15.2l1.4 1.6 1.6-1.4V26h7v-7h5v7h7V15.4l1.6 1.4 1.4-1.6L24 12.4V6h-3v3.8z',
  bank: 'M16 3.8 4 10v2.6h24V10zM6.5 14.5v8h3v-8zm6.3 0v8h3v-8zm6.4 0v8h3v-8zm5.3 0v8h3v-8zM4 24.5V27h24v-2.5z',
  stocks: 'M4.5 25.5h23V28h-23zM6 21.2l6.2-6.6 4.6 4 6.4-7.8-2.6-2.1 7.4-1.7-.9 7.5-2.2-1.9-8 9.7-4.6-4-4.4 4.7z',
  contacts: 'M16 5a5.4 5.4 0 1 1 0 10.8A5.4 5.4 0 0 1 16 5zm0 12.6c5.8 0 10 2.9 10 6.6V27H6v-2.8c0-3.7 4.2-6.6 10-6.6z',
  photos: 'M3.5 25 11 14.5l5.2 6.8 3.6-4.6L28.5 25zM21.5 6a3.2 3.2 0 1 1 0 6.4 3.2 3.2 0 0 1 0-6.4z',
  clock: 'M16 4a12 12 0 1 0 0 24 12 12 0 0 0 0-24zm1.2 5v6.5l4.6 2.7-1.2 2-5.8-3.4V9z',
  settings: 'M14.2 3.5h3.6l.6 3.2 2.2.9 2.7-1.9 2.5 2.5-1.9 2.7.9 2.2 3.2.6v3.6l-3.2.6-.9 2.2 1.9 2.7-2.5 2.5-2.7-1.9-2.2.9-.6 3.2h-3.6l-.6-3.2-2.2-.9-2.7 1.9-2.5-2.5 1.9-2.7-.9-2.2-3.2-.6v-3.6l3.2-.6.9-2.2-1.9-2.7 2.5-2.5 2.7 1.9 2.2-.9zM16 11.6a4.4 4.4 0 1 0 0 8.8 4.4 4.4 0 0 0 0-8.8z',
  end: 'M4.4 17.4c-.8-.8-.9-2-.2-2.9C7 11.3 11.3 9.6 16 9.6s9 1.7 11.8 4.9c.7.9.6 2.1-.2 2.9l-1.6 1.6c-.7.7-1.8.8-2.6.2l-2.6-1.9c-.5-.4-.8-1-.7-1.7l.2-1.8c-2.8-.9-5.8-.9-8.6 0l.2 1.8c.1.7-.2 1.3-.7 1.7l-2.6 1.9c-.8.6-1.9.5-2.6-.2z',
};

export function glyph(id, colour = '#fff') {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 32 32');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(NS, 'path');
  path.setAttribute('d', GLYPHS[id] ?? GLYPHS.settings);
  path.setAttribute('fill', colour);
  path.setAttribute('fill-rule', 'evenodd');
  svg.append(path);
  return svg;
}

export function appIcon(app, size) {
  const tile = h('span', { class: 'ph-icon' }, glyph(app.id, app.id === 'contacts' || app.id === 'camera' || app.id === 'settings' ? '#fdfdfd' : '#fff'));
  tile.style.background = `linear-gradient(160deg, ${app.tile[0]}, ${app.tile[1]})`;
  if (size) { tile.style.width = tile.style.height = size + 'px'; }
  return tile;
}

let styled = false;
function injectStyle() {
  if (styled) return;
  styled = true;
  document.head.append(h('style', { id: 'phone-style', text: PHONE_CSS }));
}

export class PhoneView {
  /** @param {{onApp: (id) => void, onHome: () => void, onBack: () => void, onTap: () => void}} hooks */
  constructor(hooks) {
    injectStyle();
    this.hooks = hooks;
    this.wall = h('div', { class: 'ph-wall' });
    this.statusTime = h('span', { class: 'ph-status-time' });
    this.bars = h('span', { class: 'ph-bars', 'aria-hidden': 'true' }, h('i'), h('i'), h('i'), h('i'));
    this.net = h('span', { text: '5G' });
    this.battFill = h('b');
    this.batt = h('span', { class: 'ph-batt', 'aria-hidden': 'true' }, this.battFill);
    this.battText = h('span', { class: 'ph-batt-pc' });
    this.status = h('div', { class: 'ph-status' }, this.statusTime, h('span', { class: 'ph-status-right' }, this.bars, this.net, this.battText, this.batt));
    this.liveText = h('span', { class: 'ph-live-text' });
    this.island = h('div', { class: 'ph-island', onclick: () => hooks.onIsland?.() }, this.liveText);
    this.view = h('div', { class: 'ph-view' });
    this.bannerTitle = h('strong');
    this.bannerText = h('span');
    this.bannerIcon = h('span', { class: 'ph-icon' });
    this.banner = h('button', { type: 'button', class: 'ph-banner', tabindex: -1, 'aria-live': 'polite', onclick: () => this.bannerAction?.() },
      this.bannerIcon, this.bannerTitle, this.bannerText);
    this.homebar = h('button', { type: 'button', class: 'ph-homebar', tabindex: -1, 'aria-label': 'Home', onclick: () => hooks.onHome() });
    this.screen = h('div', { class: 'ph-screen' }, this.wall, this.view, this.status, this.island, this.banner);
    this.device = h('div', { class: 'ph-device', role: 'dialog', 'aria-label': 'Phone', 'aria-hidden': 'true' }, this.screen, this.homebar);
    this.fpBack = h('div', { class: 'ph-fp ph-fp-back', 'aria-hidden': 'true' });
    this.fpFront = h('div', { class: 'ph-fp ph-fp-front', 'aria-hidden': 'true' });
    this.holder = h('div', { class: 'ph-holder' }, this.fpBack, this.device, this.fpFront);
    this.el = h('div', { class: 'ph-root' }, this.holder);
    this.full = h('div', { class: 'ph-full' });
    this.flash = h('div', { class: 'ph-flash' });
    this.hint = h('div', { class: 'ph-hint', role: 'status' });
    this.fade = h('div', { class: 'ph-fade', 'aria-hidden': 'true' });
    document.body.append(this.el, this.full, this.flash, this.hint, this.fade);
    this.full.addEventListener('mousedown', (e) => e.preventDefault());
    this.full.addEventListener('click', (e) => { if (e.target.closest('button')) hooks.onTap?.(); }, true);
    this.firstPerson = false;
    this.sway = [0, 0, 0];
    this.skin = '';
    this.page = null;
    this.focusEl = null;
    // Keep keyboard focus on the game surface: clicks on the phone must not move focus into its buttons,
    // or the walking keys would stop reaching the game.
    this.device.addEventListener('mousedown', (e) => { if (!e.target.closest('input, textarea')) e.preventDefault(); });
    this.device.addEventListener('contextmenu', (e) => { e.preventDefault(); hooks.onBack(); });
    this.device.addEventListener('click', (e) => { if (e.target.closest('button, [data-nav]')) hooks.onTap?.(); }, true);
    let swipe = null;
    this.screen.addEventListener('pointerdown', (e) => { swipe = { y: e.clientY, x: e.clientX, t: performance.now(), bottom: e.clientY > this.screen.getBoundingClientRect().bottom - 40 }; });
    this.screen.addEventListener('pointerup', (e) => {
      if (swipe?.bottom && swipe.y - e.clientY > 40 && performance.now() - swipe.t < 600) hooks.onHome();
      swipe = null;
    });
    this.fit();
    addEventListener('resize', () => this.fit());
  }

  /** Scale the 300 x 640 device to the window: most of the height on a laptop, all of a real phone's screen. */
  fit() {
    const touch = document.body.classList.contains('touch');
    const vh = innerHeight, vw = innerWidth;
    // Turn a real phone sideways and this one turns too, so its text and buttons keep their size.
    const side = this.side = touch && vw > vh && vh < 560;
    const deep = side ? Math.min(vw * 0.72, 660) / 0.9 : 300;
    const s = side ? 0.9 : Math.max(0.42, Math.min(1.12, (vh * (touch ? 0.86 : 0.8)) / 640, (vw * 0.92) / 300));
    this.scale = s;
    this.el.style.setProperty('--ph-grow', Math.max(1, Math.min(1.25, 1.0125 / s)).toFixed(3)); // small print on a phone drawn small
    this.el.classList.toggle('ph-side', side);
    this.holder.style.width = side ? deep + 'px' : '';
    this.holder.style.height = side ? (vh - 14) / s + 'px' : '';
    const portrait = vw < 700 && vh > vw;
    this.portrait = portrait;
    this.holder.style.right = touch && !portrait ? (vw * 0.5 - deep / 2 * s) + 'px' : this.firstPerson && !portrait ? (vw * 0.1) + 'px' : '';
    this.holder.style.bottom = side ? '7px' : this.firstPerson && !portrait ? (vh * 0.07) + 'px' : '';
    this.makeRoom(vw, vh, s, touch, side, portrait);
    this.place();
  }

  /**
   * Where the city's banner can stand while the phone is out (golf.css, gta-ui.css): on a computer it ends left of
   * the phone, `--ph-beside` from the window's right side; on a touch screen it goes above, if it fits (`ph-above`).
   */
  makeRoom(vw, vh, s, touch, side, portrait) {
    const css = globalThis.getComputedStyle?.(document.body), safe = (edge) => parseFloat(css?.getPropertyValue('--safe-' + edge)) || 0;
    const held = this.firstPerson && !portrait, lean = held ? 0.1 : 0.03; // the phone leans: its top reaches further left
    const right = held ? vw * 0.1 : 26 + safe('r'), bottom = held ? vh * 0.07 : 18 + safe('b');
    document.body.style.setProperty('--ph-beside', Math.ceil(right + s * (300 + 640 * lean) + 16) + 'px');
    const free = vh - bottom - s * (640 + (held ? 24 : 0)) - safe('t');
    document.body.classList.toggle('ph-above', touch && !side && free >= (vw >= 700 ? 44 : vw >= 380 ? 62 : 80)); // one line, two or three
  }

  /** Hand-held sway while walking (pixels and degrees); cheap: only rewritten when it moves. */
  setSway(x, y, deg) {
    const [ox, oy, od] = this.sway;
    if (Math.abs(x - ox) < 0.25 && Math.abs(y - oy) < 0.25 && Math.abs(deg - od) < 0.05) return;
    this.sway[0] = x; this.sway[1] = y; this.sway[2] = deg;
    this.place();
  }

  place() {
    const [x, y, deg] = this.sway;
    const tilt = this.firstPerson ? -4 + deg : deg;
    const base = this.portrait ? 'translateX(50%) ' : '';
    this.holder.style.transform = `${base}translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${tilt.toFixed(2)}deg) scale(${this.scale})`;
  }

  /** First person: the phone is held up in the player's own hand, in their skin tone. */
  setFirstPerson(on, skin, light = 1) {
    if (on && this.openNow) {
      // A modelled hand (phone-fphand.js); the drawn one if WebGL is unavailable.
      if (!this.hand3d && !this.hand2d) {
        this.hand3d = new PhoneHand3D();
        this.fpBack.replaceChildren(this.hand3d.back);
        this.fpFront.replaceChildren(this.hand3d.front);
        for (const el of [this.fpBack, this.fpFront]) {
          Object.assign(el.style, { left: HAND_BOX.left + 'px', top: HAND_BOX.top + 'px', width: HAND_BOX.width + 'px', height: HAND_BOX.height + 'px' });
        }
        this.el.classList.add('ph-fp3d');
      }
      if (this.hand3d && !this.hand3d.paint(skin, light)) {
        this.hand3d = null;
        this.hand2d = true;
        this.el.classList.remove('ph-fp3d');
        for (const el of [this.fpBack, this.fpFront]) el.removeAttribute('style');
        this.skin = null;
      }
      if (this.hand2d && skin !== this.skin) {
        this.skin = skin;
        const [back, front] = handArt(skin);
        this.fpBack.innerHTML = back;
        this.fpFront.innerHTML = front;
      }
    }
    if (on === this.firstPerson) return;
    this.firstPerson = on;
    this.el.classList.toggle('ph-firstperson', on);
    this.fit();
  }

  setOpen(on) {
    this.openNow = on;
    this.el.classList.toggle('ph-open', on);
    document.body.classList.toggle('ph-out', on); // golf.css: on a touch screen the game's controls step aside
    this.device.setAttribute('aria-hidden', String(!on));
    if (!on) {
      this.setFocus(null);
      this.full.classList.remove('ph-on');
      this.el.classList.remove('ph-camera-full');
    }
  }

  setStatus({ time, bars, battery, charging, ink, dim }) {
    if (this.statusTime.textContent !== time) this.statusTime.textContent = time;
    const n = Math.round(bars);
    [...this.bars.children].forEach((b, i) => b.classList.toggle('on', i < n));
    const pc = Math.round(battery);
    if (this.battText.textContent !== pc + '%') {
      this.battText.textContent = pc + '%';
      this.battFill.style.width = Math.max(8, pc) + '%';
    }
    this.batt.classList.toggle('ph-low', pc <= 20 && !charging);
    this.batt.classList.toggle('ph-charge', !!charging);
    this.status.classList.toggle('ph-ink', !!ink);
    this.screen.classList.toggle('ph-light', !!ink);
    this.el.classList.toggle('ph-dim', !!dim);
  }

  setWallpaper(id) { this.wall.dataset.wall = id; }

  setLive(text) {
    this.island.classList.toggle('ph-live', !!text);
    this.liveText.textContent = text || '';
  }

  /** Replace the current page. `full` pages (the camera) fill the game view instead of the phone screen. */
  show(page, { back = false, ink = false, full = false } = {}) {
    if (!full) page.classList.add('ph-page');
    if (back && !full) page.classList.add('ph-back');
    if (full) { this.full.replaceChildren(page); this.view.replaceChildren(); }
    else { this.view.replaceChildren(page); this.full.replaceChildren(); }
    this.full.classList.toggle('ph-on', full);
    this.el.classList.toggle('ph-camera-full', full);
    this.page = page;
    this.setFocus(null);
    this.status.classList.toggle('ph-ink', ink);
  }

  setFade(on, text = '') {
    this.fade.textContent = text;
    this.fade.classList.toggle('ph-on', on);
  }

  /** The home screen: widget, app grid, page dots and dock. */
  home({ time, suffix, date, weather, temp, badges }) {
    const tile = (app) => {
      const badge = badges[app.id] ? h('span', { class: 'ph-badge', text: String(badges[app.id]) }) : null;
      const icon = appIcon(app);
      if (badge) icon.append(badge);
      return h('button', { type: 'button', class: 'ph-app', tabindex: -1, 'data-app': app.id, 'aria-label': app.name + (badges[app.id] ? ', ' + badges[app.id] + ' new' : ''),
        onclick: () => this.hooks.onApp(app.id) }, icon, h('span', { text: app.name }));
    };
    const grid = h('div', { class: 'ph-grid' }, APPS.filter((a) => !a.dock).map(tile));
    const dock = h('div', { class: 'ph-dock' }, APPS.filter((a) => a.dock).map(tile));
    this.wTime = h('span', { text: time });
    this.wSuffix = h('small', { text: suffix });
    this.wTemp = h('strong', { text: temp });
    this.wSky = h('span', { text: weather });
    this.wDate = h('div', { class: 'ph-w-date', text: date });
    const widget = h('div', { class: 'ph-widget', 'aria-label': 'Clock and weather' },
      h('div', { class: 'ph-w-time' }, this.wTime, this.wSuffix), this.wDate,
      h('div', { class: 'ph-w-wx' }, this.wTemp, this.wSky));
    return h('div', { class: 'ph-home' }, widget, grid, h('div', { class: 'ph-dots', 'aria-hidden': 'true' }, h('i'), h('i')), dock);
  }

  /** Keep the home-screen widget live without rebuilding the page. */
  updateHome({ time, suffix, date, weather, temp }) {
    if (!this.wTime?.isConnected) return;
    if (this.wTime.textContent !== time) this.wTime.textContent = time;
    if (this.wSuffix.textContent !== suffix) this.wSuffix.textContent = suffix;
    if (this.wTemp.textContent !== temp) this.wTemp.textContent = temp;
    if (this.wSky.textContent !== weather) this.wSky.textContent = weather;
    if (this.wDate.textContent !== date) this.wDate.textContent = date;
  }

  /** A banner notification slides down from the island. */
  notify(app, title, text, at, action) {
    const meta = APPS.find((a) => a.id === app) ?? APPS[1];
    this.bannerIcon.replaceChildren(glyph(meta.id));
    this.bannerIcon.style.background = `linear-gradient(160deg, ${meta.tile[0]}, ${meta.tile[1]})`;
    this.bannerTitle.replaceChildren(document.createTextNode(title), h('small', { text: at || 'now' }));
    this.bannerText.textContent = text;
    this.bannerAction = action;
    this.banner.classList.add('ph-show');
    clearTimeout(this.bannerTimer);
    this.bannerTimer = setTimeout(() => this.banner.classList.remove('ph-show'), 4200);
  }

  hideBanner() {
    clearTimeout(this.bannerTimer);
    this.banner.classList.remove('ph-show');
  }

  flashScreen() {
    this.flash.classList.add('ph-on');
    requestAnimationFrame(() => requestAnimationFrame(() => this.flash.classList.remove('ph-on')));
  }

  showHint(text, seconds = 2.6) {
    this.hint.textContent = text;
    this.hint.classList.add('ph-show');
    clearTimeout(this.hintTimer);
    this.hintTimer = setTimeout(() => this.hint.classList.remove('ph-show'), seconds * 1000);
  }

  // ---------- virtual focus (keys and controller) ----------

  focusables() {
    if (!this.page) return [];
    const screen = this.screen.getBoundingClientRect();
    const list = [...this.page.querySelectorAll('button:not(:disabled), [data-nav]')];
    if (this.banner.classList.contains('ph-show')) list.unshift(this.banner);
    return list.filter((el) => {
      if (!el.getClientRects().length) return false;
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.bottom > screen.top - 400 && r.top < screen.bottom + 4000;
    });
  }

  setFocus(el) {
    this.focusEl?.classList.remove('ph-focus');
    this.focusEl = el;
    if (!el) return;
    el.classList.add('ph-focus');
    el.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  }

  /** Spatial move to the nearest control in a direction; scroll when there is none. */
  move(dir) {
    const list = this.focusables();
    if (!list.length) return this.scrollBy(dir);
    const cur = list.includes(this.focusEl) ? this.focusEl : null;
    if (!cur) return this.setFocus(list.find((el) => el.dataset.primary != null) ?? list.find((el) => el.classList.contains('ph-app')) ?? list[0]);
    const a = cur.getBoundingClientRect();
    const ax = a.left + a.width / 2, ay = a.top + a.height / 2;
    let best = null, score = Infinity;
    for (const el of list) {
      if (el === cur) continue;
      const b = el.getBoundingClientRect();
      const dx = b.left + b.width / 2 - ax, dy = b.top + b.height / 2 - ay;
      const along = dir === 'down' ? dy : dir === 'up' ? -dy : dir === 'right' ? dx : -dx;
      const across = dir === 'down' || dir === 'up' ? Math.abs(dx) : Math.abs(dy);
      if (along < 4) continue;
      const s = along + across * 2.2;
      if (s < score) { score = s; best = el; }
    }
    if (best) this.setFocus(best);
    else this.scrollBy(dir);
  }

  scrollBy(dir) {
    const box = this.page?.querySelector('.ph-body, .ph-site, .ph-stations') ?? null;
    if (box && (dir === 'down' || dir === 'up')) box.scrollBy({ top: dir === 'down' ? 120 : -120, behavior: 'smooth' });
  }

  activate() {
    const el = this.focusEl;
    if (!el || !el.isConnected) return this.move('down');
    el.classList.add('ph-press');
    setTimeout(() => el.classList.remove('ph-press'), 120);
    el.click();
  }

  dispose() {
    for (const el of [this.el, this.full, this.flash, this.hint, this.fade]) el.remove();
  }
}

/** The player's right hand around the phone: palm and wrist behind it, four fingertips over the left edge, the thumb on the right. */
function handArt(skin) {
  const c = new Map([['skin', skin], ['shade', shadeHex(skin, 0.72)], ['deep', shadeHex(skin, 0.55)], ['light', shadeHex(skin, 1.12)]]);
  const col = (k) => c.get(k);
  const back = `<svg viewBox="0 0 300 520" width="300" height="520" style="overflow:visible">
    <defs><linearGradient id="phfp-palm" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${col('shade')}"/><stop offset=".55" stop-color="${col('skin')}"/><stop offset="1" stop-color="${col('deep')}"/></linearGradient></defs>
    <path d="M-150 250 C-120 300 -20 330 60 330 C120 330 170 300 200 250 L300 640 L-40 640 Z" fill="url(#phfp-palm)"/>
    <path d="M10 330 C80 345 160 330 210 270 L330 620 L90 640 Z" fill="${col('deep')}" opacity=".35"/>
  </svg>`;
  const finger = (y, len, w, tilt) => `<g transform="translate(30 ${y}) rotate(${tilt})">
      <rect x="${-len}" y="${-w / 2}" width="${len + 22}" height="${w}" rx="${w / 2}" fill="url(#phfp-fing)"/>
      <path d="M${22 - w * 0.55} ${-w * 0.32} q${w * 0.42} ${w * 0.3} 0 ${w * 0.64}" stroke="${col('deep')}" stroke-width="1.4" fill="none" opacity=".45"/>
      <ellipse cx="${16 - w * 0.18}" cy="0" rx="${w * 0.2}" ry="${w * 0.3}" fill="${col('light')}" opacity=".5"/></g>`;
  const front = `<svg viewBox="0 0 420 620" width="420" height="620" style="overflow:visible">
    <defs>
      <linearGradient id="phfp-fing" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${col('light')}"/><stop offset=".5" stop-color="${col('skin')}"/><stop offset="1" stop-color="${col('shade')}"/></linearGradient>
      <linearGradient id="phfp-thumb" x1="1" y1="0" x2="0" y2="0"><stop offset="0" stop-color="${col('shade')}"/><stop offset=".55" stop-color="${col('skin')}"/><stop offset="1" stop-color="${col('light')}"/></linearGradient>
    </defs>
    ${finger(112, 46, 31, -6)}${finger(172, 50, 32, -3)}${finger(232, 48, 30, 0)}${finger(288, 40, 26, 4)}
    <path d="M396 470 C392 400 368 330 346 280 Q330 244 306 250 Q284 258 292 292 C304 340 318 392 324 470 Z" fill="url(#phfp-thumb)"/>
    <ellipse cx="310" cy="266" rx="9" ry="13" transform="rotate(-24 310 266)" fill="${col('light')}" opacity=".55"/>
    <path d="M300 300 C312 330 318 350 322 372" stroke="${col('deep')}" stroke-width="1.6" fill="none" opacity=".35"/>
  </svg>`;
  return [back, front];
}

function shadeHex(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  const ch = (v) => Math.max(0, Math.min(255, Math.round(v * k))).toString(16).padStart(2, '0');
  return '#' + ch(n >> 16 & 255) + ch(n >> 8 & 255) + ch(n & 255);
}
