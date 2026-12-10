// Free-roam heads-up display: round minimap, interaction prompt, health, speed, place notices,
// weapon and ammo, crosshair and hit marker, heat pips, the pause menu and the golf panel.
// Plain DOM and 2D canvas; no game logic lives here.

import { HIT_EFFECTS } from './hit-effects.js';
import { distanceText } from './city-navigation.js';
import { holeList } from './rules.js';
import { presentSheet, dismissSheet } from './hud-dialog.js';
import { storefrontFor } from './storefronts.js';
import { collectMapLabels, drawMenuMap, drawMinimap, drawWorldMap } from './roam-map.js';

export function h(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'class') node.className = v;
    else if (k === 'text') node.textContent = v;
    else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) node.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat()) if (c != null) node.append(c);
  return node;
}

const dollars = (cash) => `$${cash.toLocaleString('en-US')}`;
const POLICE_STATUS = { dispatch: 'Police responding', pursuit: 'In pursuit', search: 'Police searching', arrest: 'Arrest in progress' };
const PARK_MARKS = [
  { name: 'Simpson Park', mark: 'P', colour: '#d9b4ff' },
  { name: 'Chilli Bay Waterpark', mark: 'W', colour: '#8ef3ff' },
  { name: 'Daryl Danner Memorial Park', mark: 'P', colour: '#d9b4ff' },
];
const TURN_ARROWS = { left: '↰', right: '↱', around: '↶' };

const CONTROL_DEVICES = { keys: 'Keyboard', pad: 'Controller', touch: 'Touch' };
const CITY_CONTROLS = [
  ['Move', 'W A S D', 'Left stick', 'Left stick'],
  ['Look / zoom', 'Click the city, move the mouse and scroll to zoom', 'Right stick and D-pad', 'Drag the city and pinch to zoom'],
  ['Run / jump', 'Shift / Space', 'B / A', 'Run / Jump'],
  ['Use / enter / exit', 'E', 'Y', 'Use the action button'],
  ['Aim / fire', 'Right / left mouse', 'LT / RT', 'Aim / Fire'],
  ['Switch / reload', '1–4 or mouse wheel / R', 'LB or RB / X', 'Weapon / Reload'],
  ['Drive', 'W and S, A and D to steer, Space for handbrake', 'RT and LT, left stick to steer, A for handbrake', 'Gas and Brake / Reverse, stick to steer'],
  ['Driving camera', 'V', 'Press right stick', 'Camera'],
  ['Horn', 'B', 'Press left stick', 'Horn'],
  ['Fly', 'Space / Shift for height, W / S to tilt, A / D to turn', 'RT / LT for height, left stick, LB / RB to bank', 'Up / Down and the stick'],
  ['City map', 'M or click the minimap', 'Start, then City map', 'Tap the minimap'],
  ['Menu', 'Esc', 'Start', 'Pause'],
];

function controlGuide(device) {
  const devices = Object.keys(CONTROL_DEVICES);
  const rows = h('dl', { class: 'control-rows' });
  const choices = h('div', { class: 'choice-strip', role: 'group', 'aria-label': 'Control device' });
  function select(key) {
    const column = devices.indexOf(key) + 1;
    for (const button of choices.children) button.setAttribute('aria-pressed', String(button.dataset.device === key));
    rows.replaceChildren(...CITY_CONTROLS.map(row => h('div', {}, h('dt', { text: row[0] }), h('dd', { text: row[column] }))));
  }
  for (const key of devices) choices.append(h('button', { type: 'button', 'data-device': key, text: CONTROL_DEVICES[key], onclick: () => select(key) }));
  select(devices.includes(device) ? device : 'keys');
  return h('details', { class: 'control-guide' }, h('summary', { text: 'Controls' }), choices, rows,
    h('p', { text: 'On the radar, P marks Simpson Park, W marks Chilli Bay, A marks Ridge & Rail Armory and F marks Waystop Fuel. Golf starts at the clubhouse counter or the first tee.' }),
    h('p', { text: 'Use beside a pedestrian to rob them. Find equipment in crates and at the armory. Lose police by getting out of sight. Schools, clinics, hospitals, churches, playgrounds, child care and the country club are weapon-free.' }));
}

function mapHeader(section, title, label) {
  const map = h('canvas', { role: 'img', 'aria-label': label });
  const chart = h('div', { class: 'menu-chart' }, map, h('span', { class: 'chart-north', 'aria-hidden': 'true', text: 'N' }));
  return { map, header: h('header', { class: 'menu-header' }, chart,
    h('div', { class: 'menu-heading' }, h('p', { class: 'eyebrow', text: section }), h('h1', { class: 'title small', text: title }))) };
}

export class RoamHud {
  /** @param {HTMLElement} root @param {object} course @param {object} [world] */
  constructor(root, course, world) {
    this.root = root;
    this.course = course;
    this.handlers = new Map();
    this.worldMap = drawWorldMap(course, world);
    this.mapLabels = collectMapLabels(course);
    this.mapCanvas = h('canvas', { class: 'rh-map', width: 200, height: 200, 'aria-label': 'Chillicothe minimap. North is marked N.' });
    this.healthFill = h('div', { class: 'rh-health-fill' });
    this.health = h('div', { class: 'rh-health', role: 'meter', 'aria-label': 'Health', 'aria-valuemin': 0, 'aria-valuemax': 100 }, this.healthFill);
    this.speed = h('div', { class: 'rh-speed', hidden: true });
    this.radioBtn = h('button', {type: 'button', class: 'rh-radio btn small', hidden: true,
      'aria-label': 'Car radio', title: 'Car radio (T)', text: 'Radio', onclick: () => this.emit('car-radio')});
    this.mapButton = h('button', { type: 'button', class: 'rh-map-trigger', 'aria-label': 'Open city map', title: 'City map (M)', onclick: () => this.emit('city-map') }, this.mapCanvas);
    this.mapBox = h('div', { class: 'rh-mapbox' }, this.mapButton, this.health, this.speed, this.radioBtn);
    this.prompt = h('div', { class: 'rh-prompt', hidden: true });
    this.notice = h('div', { class: 'rh-notice', hidden: true, 'aria-live': 'polite' });
    this.jobTitle = h('strong', { class: 'rh-job-title', text: 'First Tee Favor' });
    this.jobTask = h('span', { class: 'rh-job-task', role: 'status' });
    this.jobDistance = h('small', { class: 'rh-job-distance' });
    this.navArrow = h('span', { class: 'rh-nav-arrow', 'aria-hidden': 'true' });
    this.navText = h('span', { class: 'rh-nav-text', role: 'status' });
    this.navDistance = h('span', { class: 'rh-nav-distance' });
    this.jobNavigation = h('div', { class: 'rh-nav', hidden: true }, this.navArrow, this.navText, this.navDistance);
    this.jobPace = h('small', { class: 'rh-job-pace', role: 'status', hidden: true });
    this.jobLine = h('small', { class: 'rh-job-line', hidden: true });
    this.job = h('section', { class: 'rh-job', 'aria-label': 'Current objective', hidden: true },
      h('div', { class: 'rh-job-head' }, this.jobTitle, this.jobDistance), this.jobTask, this.jobNavigation, this.jobPace, this.jobLine);
    this.toasts = h('div', { class: 'rh-toasts', 'aria-live': 'polite' });
    this.fadeText = h('p', { text: 'Knocked out' });
    this.fade = h('div', { class: 'rh-fade', 'aria-hidden': 'true' }, this.fadeText);
    // Combat: weapon card (name, rounds, clip bar), heat pips, crosshair and hit marker.
    this.weaponName = h('span', { class: 'rh-wname' });
    this.weaponAmmo = h('span', { class: 'rh-wammo' });
    this.clipFill = h('div', { class: 'rh-clip-fill' });
    this.weapon = h('div', { class: 'rh-weapon', hidden: true }, h('div', { class: 'rh-wrow' }, this.weaponName, this.weaponAmmo), h('div', { class: 'rh-clip' }, this.clipFill));
    this.pips = [0, 1, 2].map(() => h('span', { class: 'rh-pip' }));
    this.heatMeter = h('div', { class: 'rh-heat-pips', role: 'meter', 'aria-label': 'Heat', 'aria-valuemin': 0, 'aria-valuemax': 3 }, ...this.pips);
    this.heatStatus = h('span', { class: 'rh-heat-status', role: 'status' });
    this.heatTimer = h('span', { class: 'rh-heat-timer', hidden: true });
    this.arrestFill = h('span');
    this.arrestMeter = h('div', { class: 'rh-arrest', hidden: true, role: 'meter', 'aria-label': 'Arrest progress', 'aria-valuemin': 0, 'aria-valuemax': 100 }, this.arrestFill);
    this.heat = h('div', { class: 'rh-heat', hidden: true }, this.heatStatus, this.heatMeter, this.heatTimer, this.arrestMeter);
    this.cashValue = h('strong');
    this.cash = h('div', { class: 'rh-cash', 'aria-live': 'polite' }, h('span', { text: 'Cash' }), this.cashValue);
    this.combatBox = h('div', { class: 'rh-combat' }, this.cash, this.weapon, this.heat);
    const info = h('div', { class: 'rh-info' }, this.combatBox, this.job);
    this.cross = h('div', { class: 'rh-cross', hidden: true }, h('i'), h('i'), h('i'), h('i'));
    this.hitMark = h('div', { class: 'rh-hitmark' }, h('i'), h('i'), h('i'), h('i'));
    this.menuBtn = h('button', { class: 'rh-menu btn small', type: 'button', text: 'Menu', onclick: () => this.emit('pause') });
    this.overlay = h('div', { class: 'overlay rh-overlay', hidden: true });
    root.append(this.mapBox, this.cross, this.hitMark, info, this.prompt, this.notice, this.toasts, this.fade, this.menuBtn, this.overlay);
    injectStyle();
    this.marks = [];
    const tee = course.holes?.[0]?.tees?.[0]?.pos;
    if (tee) this.marks.push({ pos: tee, kind: 'golf' });
    for (const entry of course.golfCourses ?? []) this.marks.push({ pos: entry.start, kind: 'golf' });
    for (const p of course.helipads ?? []) this.marks.push({ pos: p, kind: 'heli' });
    for (const b of course.buildings ?? []) {
      const store = storefrontFor(b);
      if (store && Array.isArray(b.door)) this.marks.push({ pos: b.door, ...store });
    }
    for (const marker of PARK_MARKS) {
      const place = course.places?.find((p) => p.name === marker.name);
      if (place?.pos) this.marks.push({ ...marker, kind: place.kind, pos: place.pos });
    }
  }

  on(name, fn) {
    if (!this.handlers.has(name)) this.handlers.set(name, new Set());
    this.handlers.get(name).add(fn);
  }

  emit(name, value) { for (const fn of this.handlers.get(name) ?? []) fn(value); }

  set visible(v) { this.root.classList.toggle('rh-hidden', !v); }

  setPrompt(text) {
    if (this.prompt.textContent !== text) this.prompt.textContent = text;
    this.prompt.hidden = !text;
  }

  setHealth(v) {
    const k = Math.max(0, Math.min(100, v));
    if (k === this.lastHealth) return;
    this.lastHealth = k;
    this.healthFill.style.width = `${k}%`;
    this.health.setAttribute('aria-valuenow', Math.round(k));
    this.health.classList.toggle('low', k < 30);
  }

  setSpeed(text) {
    this.speed.hidden = !text;
    if (text && this.speed.textContent !== text) this.speed.textContent = text;
  }

  setJob(job) {
    this.job.hidden = !job;
    if (!job) return;
    const title = job.title ?? 'First Tee Favor';
    if (this.jobTitle.textContent !== title) this.jobTitle.textContent = title;
    if (this.jobTask.textContent !== job.text) this.jobTask.textContent = job.text;
    const detail = job.clock ?? job.detail ?? '';
    if (this.jobDistance.textContent !== detail) this.jobDistance.textContent = detail;
    this.job.classList.toggle('active', job.active);
    const accent = job.colour ?? '';
    if (this.job.style.getPropertyValue('--job-accent') !== accent) this.job.style.setProperty('--job-accent', accent);
    const pace = job.pace;
    this.jobPace.hidden = !pace;
    if (pace) {
      if (this.jobPace.textContent !== pace.text) this.jobPace.textContent = pace.text;
      if (this.jobPace.dataset.tone !== pace.tone) this.jobPace.dataset.tone = pace.tone;
    }
    const guide = job.guidance;
    this.jobTask.hidden = Boolean(guide && job.personalRoute);
    this.jobNavigation.hidden = !guide;
    if (!guide) return;
    const arrow = TURN_ARROWS[guide.kind];
    const text = guide.kind === 'around' ? 'Turn around when clear' :
      'Turn ' + guide.kind + (guide.street ? ' onto ' + guide.street : '');
    const distance = Number.isFinite(guide.distance) ? (guide.distance < 6 ? 'Now' : distanceText(guide.distance)) : '';
    if (this.navArrow.textContent !== arrow) this.navArrow.textContent = arrow;
    if (this.navText.textContent !== text) this.navText.textContent = text;
    if (this.navDistance.textContent !== distance) this.navDistance.textContent = distance;
  }

  showJobLine(text, seconds = 5) {
    clearTimeout(this.jobLineTimer);
    this.jobLine.textContent = text;
    this.jobLine.hidden = !text;
    if (text) this.jobLineTimer = setTimeout(() => { this.jobLine.hidden = true; }, seconds * 1000);
  }

  setFade(f) {
    const hidden = String(f <= 0.01);
    if (this.fade.getAttribute('aria-hidden') !== hidden) this.fade.setAttribute('aria-hidden', hidden);
    this.fade.style.opacity = String(f);
    this.fade.style.pointerEvents = f > 0.01 ? 'auto' : 'none';
  }

  /** The fade's caption ('Knocked out', 'Busted'). */
  setFadeText(text) {
    if (this.fadeText.textContent !== text) this.fadeText.textContent = text;
  }

  /**
   * Weapon card. Hidden for bare fists unless `show` is forced.
   * @param {{show: boolean, label: string, clip?: number, clipMax?: number, reserve?: number, reload?: number, holstered?: boolean}} w
   *   reload: 0..1 progress of a reload in hand (0 when not reloading)
   */
  setWeapon(w) {
    this.weapon.hidden = !w.show;
    if (!w.show) return;
    const label = w.holstered ? `${w.label} · holstered` : w.label;
    if (this.weaponName.textContent !== label) this.weaponName.textContent = label;
    const ammo = Number.isFinite(w.clipMax) ? (w.reload > 0 ? 'reloading' : `${w.clip} | ${w.reserve}`) : '';
    if (this.weaponAmmo.textContent !== ammo) this.weaponAmmo.textContent = ammo;
    const k = Number.isFinite(w.clipMax) && w.clipMax > 0 ? (w.reload > 0 ? w.reload : w.clip / w.clipMax) : 1;
    this.clipFill.style.width = `${Math.round(k * 100)}%`;
    this.weapon.classList.toggle('empty', Number.isFinite(w.clipMax) && w.clip === 0 && !(w.reload > 0));
    this.weapon.classList.toggle('holstered', !!w.holstered);
    this.weapon.classList.toggle('reloading', w.reload > 0);
  }

  /** Crosshair: 'off', 'dot' (a gun drawn) or 'aim' (aiming), opened up by `spread` (radians). */
  setCrosshair(mode, spread = 0) {
    this.cross.hidden = mode === 'off';
    this.cross.classList.toggle('aim', mode === 'aim');
    this.cross.style.setProperty('--gap', `${Math.round(4 + spread * 260)}px`);
  }

  /** Flash the hit marker (`kill` draws it in the warning colour). */
  hitMarker(kill = false) {
    const m = this.hitMark;
    m.classList.remove('show', 'kill');
    void m.offsetWidth;
    m.classList.add('show');
    if (kill) m.classList.add('kill');
  }

  /** Three heat levels, clearance time while searching, and arrest progress. */
  setHeat(level, seen, phase, arrestProgress = 0, clearIn = 0) {
    this.heat.hidden = !(level > 0);
    this.heatMeter.setAttribute('aria-valuenow', level);
    this.pips.forEach((p, i) => p.classList.toggle('on', i < level));
    this.heat.classList.toggle('seen', !!seen && level > 0);
    const label = level ? POLICE_STATUS[phase] ?? '' : '';
    if (this.heatStatus.textContent !== label) this.heatStatus.textContent = label;
    const countdown = level > 0 && phase === 'search' && clearIn > 0 ? `Clear in ${Math.ceil(clearIn)}s` : '';
    if (this.heatTimer.textContent !== countdown) {
      this.heatTimer.textContent = countdown;
      this.heatTimer.hidden = !countdown;
    }
    const arrest = Math.round(arrestProgress * 100);
    this.arrestMeter.hidden = !(arrest > 0 && level > 0);
    this.arrestMeter.setAttribute('aria-valuenow', arrest);
    this.arrestFill.style.width = `${arrest}%`;
  }

  setCash(cash) {
    const text = dollars(cash);
    if (this.cashValue.textContent !== text) this.cashValue.textContent = text;
  }

  showNotice(text, seconds = 3.5) {
    this.notice.textContent = text;
    this.notice.hidden = false;
    clearTimeout(this.noticeTimer);
    this.noticeTimer = setTimeout(() => { this.notice.hidden = true; }, seconds * 1000);
  }

  toast(text, kind = '') {
    const t = h('div', { class: `rh-toast ${kind}`, text });
    this.toasts.append(t);
    setTimeout(() => t.classList.add('gone'), 2400);
    setTimeout(() => t.remove(), 3000);
  }

  /**
   * Draw the minimap around the player. The map turns with the camera (up is where the camera looks).
   * @param {number} x @param {number} z player position @param {number} heading player or vehicle heading
   * @param {number} camYaw camera heading @param {number} radius metres from the centre to the rim
   */
  drawMap(x, z, heading, camYaw, radius = 160, job = null) {
    const marks = job?.pos ? [...this.marks, { kind: 'job', pos: job.pos, colour: job.colour ?? '#f7cf78', mark: '', priority: 1 }] : this.marks;
    drawMinimap(this.mapCanvas, this.worldMap, this.course, marks, this.mapLabels,
      x, z, heading, camYaw, radius, job?.route, job?.navigation, job?.colour);
  }

  // ---------- overlays ----------

  get overlayOpen() { return !this.overlay.hidden; }
  get shopOpen() { return this.overlayOpen && !!this.overlay.querySelector('.rh-shop'); }

  open(...content) {
    this.mapResize?.disconnect();
    presentSheet(this.overlay, h('div', { class: 'sheet rh-sheet' }, ...content));
  }

  close() {
    this.mapResize?.disconnect();
    this.mapResize = null;
    dismissSheet(this.overlay);
  }

  watchMap(canvas, draw) {
    this.mapResize = new ResizeObserver(draw);
    this.mapResize.observe(canvas);
    draw();
  }

  shopControl(direction, activate = false) {
    const buttons = [...this.overlay.querySelectorAll('.rh-shop button:not(:disabled)')];
    if (!buttons.length) return;
    const active = buttons.indexOf(document.activeElement);
    const index = active < 0 ? 0 : (active + direction + buttons.length) % buttons.length;
    buttons[index].focus();
    if (activate) buttons[index].click();
  }

  showShop({ name, cash, items, busy = false, notice = '' }) {
    const focus = this.shopOpen ? document.activeElement?.dataset?.item : null;
    const rows = items.map((item) => {
      const text = item.owned ? 'Owned' : dollars(item.price);
      return h('div', { class: 'rh-shop-row' },
        h('div', {}, h('strong', { text: item.label }), h('span', { text: `${item.rounds} rounds included` })),
        h('button', { class: 'btn', type: 'button', 'data-item': item.weapon, disabled: item.owned || item.price > cash || busy,
          'aria-label': item.owned ? `${item.label} owned` : `Buy ${item.label} for ${text}`, text, onclick: () => this.emit('buy-weapon', item.weapon) }));
    });
    const panel = h('section', { class: 'rh-shop', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'rh-shop-title', onkeydown: (e) => {
      if (e.key !== 'Tab' && e.key !== 'ArrowDown' && e.key !== 'ArrowUp' && e.key !== ' ') return;
      e.preventDefault();
      e.stopPropagation();
      const direction = e.key === ' ' ? 0 : e.key === 'ArrowUp' || e.shiftKey ? -1 : 1;
      this.shopControl(direction, e.key === ' ');
    } }, h('h1', { id: 'rh-shop-title', class: 'title small', text: name }),
      h('p', { class: 'rh-shop-balance', text: `Cash ${dollars(cash)}` }), ...rows,
      notice ? h('p', { role: 'status', class: 'rh-shop-balance', text: notice }) : null,
      h('div', { class: 'form-row' }, h('button', { class: 'btn ghost', type: 'button', 'data-item': 'close', text: 'Close', onclick: () => this.emit('resume') })));
    this.open(panel);
    const kept = [...panel.querySelectorAll('button:not(:disabled)')].find((button) => button.dataset.item === focus);
    if (kept) kept.focus();
    else this.shopControl(0);
  }

  showPause({ quality, hitEffects, jobActive = false, radio = false, circuit, device, position, heading, job }) {
    const { header, map } = mapHeader('City menu', 'Chillicothe', 'Nearby streets and your position, north up');
    const qualitySelect = h('select', { class: 'field', 'aria-label': 'Graphics quality',
      'aria-describedby': 'roam-quality-hint', onchange: e => this.emit('quality', e.target.value) },
      ...['low', 'medium', 'high'].map(v => h('option', { value: v, selected: v === quality, text: v[0].toUpperCase() + v.slice(1) })));
    const effects = h('select', { class: 'field', 'aria-label': 'Hit effects', onchange: e => this.emit('hit-effects', e.target.value) },
      ...Object.entries(HIT_EFFECTS).map(([value, text]) => h('option', { value, selected: value === hitEffects, text })));
    this.open(header, h('div', { class: 'menu-body' },
      h('div', { class: 'menu-actions' },
        h('button', { class: 'btn primary', type: 'button', text: 'Resume', onclick: () => this.emit('resume') }),
        h('button', { class: 'btn', type: 'button', text: 'City map', onclick: () => this.emit('city-map') }),
        h('button', { class: 'btn', type: 'button', text: 'Town guide & jobs', onclick: () => this.emit('town-guide') }),
        circuit ? h('button', { class: 'btn', type: 'button', text: circuit.active ? 'Cancel time trial' : circuit.plan.name,
          onclick: () => this.emit('circuit') }) : null,
        radio ? h('button', { class: 'btn', type: 'button', text: 'Car radio', onclick: () => this.emit('car-radio') }) : null),
      h('div', { class: 'menu-settings' },
        h('label', {}, h('span', { text: 'Graphics quality' }), qualitySelect,
          h('small', { id: 'roam-quality-hint', text: 'Applies the next time the city loads.' })),
        h('label', {}, h('span', { text: 'Hit effects' }), effects)),
      controlGuide(device),
      h('div', { class: 'menu-foot' }, h('a', { href: '/cta/about', target: '_blank', rel: 'noopener', text: 'Game info & credits' }),
        h('button', { class: 'btn text-btn', type: 'button', text: 'Respawn', title: 'Return to spawn if you are stuck', onclick: () => this.emit('respawn') })),
      jobActive ? h('button', { class: 'btn text-btn', type: 'button', text: 'Abandon First Tee Favor', onclick: () => this.emit('abandon-job') }) : null));
    this.watchMap(map, () => drawMenuMap(map, this.worldMap, this.course, { position, heading, job, labels: this.mapLabels }));
  }

  showGolf({ courseId, course, device }) {
    let count = course.singleLoop ? 18 : 9;
    const { header, map } = mapHeader(course.name ?? 'Chillicothe Country Club', 'Play a round', 'Course map with the selected holes highlighted');
    const summary = h('p', { class: 'round-facts', role: 'status' });
    const choices = h('div', { class: 'round-length', role: 'group', 'aria-label': 'Round length' });
    const guestNames = Array.from({ length: 3 }, (_, i) => h('input', {
      class: 'field', type: 'text', maxlength: 16, placeholder: `Player ${i + 2}`,
      'aria-label': `Player ${i + 2} name`, hidden: true, disabled: true,
    }));
    const localCount = h('select', { class: 'field', 'aria-label': 'Golfers on this device', onchange: () => {
      guestNames.forEach((input, i) => { input.hidden = input.disabled = i >= Number(localCount.value) - 1; });
    } }, ...[1, 2, 3, 4].map(n => h('option', { value: n, text: String(n) })));
    const start = () => {
      const guests = guestNames.slice(0, Number(localCount.value) - 1).map((input, i) => input.value.trim() || `Player ${i + 2}`);
      this.emit('golf', { holes: count, guests, courseId });
    };
    let tees;
    const draw = () => drawMenuMap(map, this.worldMap, this.course, { holes: tees, courseHoles: course.holes });
    const setRound = n => {
      count = n;
      tees = holeList(course, n);
      summary.textContent = `Par ${tees.reduce((sum, t) => sum + t.par, 0)} · ${tees.reduce((sum, t) => sum + t.yards, 0).toLocaleString('en-US')} yd`;
      for (const b of choices.children) b.setAttribute('aria-pressed', String(Number(b.dataset.holes) === n));
      if (map.isConnected) draw();
    };
    for (const n of [3, 9, 18]) choices.append(h('button', { class: 'btn', type: 'button', 'data-holes': n,
      'aria-label': n + ' holes', onclick: () => setRound(n) }, h('strong', { text: String(n) }), h('span', { text: 'holes' })));
    setRound(count);
    const hint = device === 'touch' ? 'Drag to aim. Tap Swing, set the power, then strike.'
      : device === 'pad' ? 'Aim with the left stick. Press A to swing, set the power, then strike.'
      : 'Aim with the left and right arrows. Press Space to swing, set the power, then strike.';
    this.open(header, h('div', { class: 'menu-body' }, choices, summary, h('p', { class: 'round-hint', text: hint }),
      h('div', { class: 'golf-local' }, h('label', {}, 'Golfers on this device', localCount), h('div', { class: 'golf-local-names' }, ...guestNames)),
      h('div', { class: 'menu-actions' },
        h('button', { class: 'btn primary', type: 'button', text: 'Tee off', onclick: start }),
        h('button', { class: 'btn ghost', type: 'button', text: 'Not now', onclick: () => this.emit('resume') }))));
    this.watchMap(map, draw);
  }

}

let styled = false;
/** Combat HUD styles, kept with the HUD so the shared stylesheet is untouched. */
function injectStyle() {
  if (styled) return;
  styled = true;
  const st = document.createElement('style');
  st.textContent = `
.rh-info { display: contents; }
#roam-hud > .rh-info { pointer-events: none; }
.rh-combat { position: absolute; top: calc(58px + var(--safe-t, 0px)); right: calc(14px + var(--safe-r, 0px)); display: flex; flex-direction: column; align-items: flex-end; gap: 8px; pointer-events: none; }
.rh-cash { display: flex; align-items: baseline; gap: 10px; padding: 6px 9px; color: #a8e8c7; background: rgba(13, 15, 18, .82); border: 1px solid rgba(168, 232, 199, .3); border-radius: 6px; font: 600 12px/1.25 var(--mono, ui-monospace, monospace); font-variant-numeric: tabular-nums; }
.rh-cash span { color: #d4ded7; font-size: 10px; text-transform: uppercase; }
.rh-cash strong { font-size: 15px; }
.rh-shop-balance { color: #a8e8c7; font: 600 15px/1.4 var(--mono, ui-monospace, monospace); }
.rh-shop-row { display: flex; justify-content: space-between; align-items: center; gap: 12px; margin: 6px 0; padding: 10px 0; border-bottom: 1px solid var(--border); }
.rh-shop-row span { display: block; color: var(--muted); font-size: 13px; }
.rh-shop-row button { min-width: 84px; }
.rh-shop-row button:disabled { opacity: .5; cursor: default; }
.rh-shop button:focus-visible { outline: 2px solid #fac97a; outline-offset: 3px; }
.rh-weapon { min-width: 148px; padding: 7px 11px 8px; background: rgba(13, 15, 18, .78); border: 1px solid rgba(255, 255, 255, .16); border-left: 3px solid #f0a840; border-radius: 6px; font: 600 12px/1.25 var(--mono, ui-monospace, monospace); }
.rh-wrow { display: flex; justify-content: space-between; gap: 12px; align-items: baseline; }
.rh-wname { text-transform: uppercase; letter-spacing: .08em; font-size: 11px; color: #f3e7cf; }
.rh-wammo { font-size: 15px; font-weight: 700; color: #fff; font-variant-numeric: tabular-nums; }
.rh-clip { margin-top: 5px; height: 4px; border-radius: 2px; background: rgba(255, 255, 255, .14); overflow: hidden; }
.rh-clip-fill { height: 100%; width: 100%; background: #f0a840; transition: width .08s linear; }
.rh-weapon.reloading .rh-clip-fill { background: #7cc4ff; transition: none; }
.rh-weapon.empty { border-left-color: var(--accent, #ee6570); }
.rh-weapon.empty .rh-wammo { color: var(--accent, #ee6570); }
.rh-weapon.holstered { opacity: .6; border-left-color: #8aa0b8; }
.rh-heat { display: grid; gap: 6px; justify-items: end; padding: 7px 9px; border-radius: 6px; background: rgba(13, 15, 18, 0.86); border: 1px solid rgba(184, 214, 245, 0.26); }
.rh-heat-status { font: 700 11px/1.2 var(--sans); color: #e1eef8; }
.rh-heat-timer { color: #b6c8da; font: 600 11px/1.2 var(--sans); font-variant-numeric: tabular-nums; }
.rh-heat-pips { display: flex; gap: 5px; }
.rh-arrest { height: 3px; background: #3d3236; width: 100%; border-radius: 4px; overflow: hidden; }
.rh-arrest span { display: block; height: 100%; background: #ff7580; }
.rh-job { position: absolute; left: calc(16px + var(--safe-l)); top: calc(58px + var(--safe-t));
  width: min(294px, calc(100vw - 190px)); padding: 9px 12px 10px; border-radius: 7px;
  background: rgba(14, 18, 20, .91); border: 1px solid #574931; border-left: 3px solid #bda164; }
.rh-job.active { border-left-color: var(--job-accent, #f7cf78); }
.rh-job-head { display: flex; gap: 8px; align-items: baseline; justify-content: space-between; }
.rh-job-title { font: 750 14px/1.3 var(--sans); color: #ffe3aa; }
.rh-job-task { display: block; margin-top: 3px; font: 550 13px/1.3 var(--sans); color: #f9f6ee; }
.rh-job-line { display: block; margin-top: 7px; padding-top: 6px; border-top: 1px solid #574931; color: #e5d7bc; font: 550 11px/1.35 var(--sans); }
.rh-job-distance { flex: 0 0 auto; color: #ebcd96; font: 650 10px/1.15 var(--mono); white-space: nowrap; }
.rh-job-pace { display: block; margin-top: 5px; font: 650 11px/1.35 var(--sans); color: #e5d7bc; }
.rh-job-pace[data-tone=ahead] { color: #99e8c7; }
.rh-job-pace[data-tone=behind] { color: #ffc3a0; }
.rh-nav { display: grid; grid-template-columns: 18px minmax(0,1fr) auto; align-items: center; gap: 7px; margin-top: 5px; }
.rh-nav-arrow { color: #f7cf78; font: 750 21px/1 system-ui, sans-serif; text-align: center; }
.rh-nav-text { color: #f9f6ee; font: 600 13px/1.25 var(--sans); overflow-wrap: anywhere; }
.rh-nav-distance { color: #ffdc9d; font: 750 11px/1.2 var(--mono); white-space: nowrap; font-variant-numeric: tabular-nums; }
.rh-pip { width: 16px; height: 18px; background: rgba(255, 255, 255, .16); clip-path: polygon(50% 0, 100% 18%, 92% 66%, 50% 100%, 8% 66%, 0 18%); }
.rh-pip.on { background: #5aa8ff; }
.rh-heat.seen .rh-pip.on { animation: rh-pulse .7s ease-in-out infinite alternate; }
@keyframes rh-pulse { from { background: #5aa8ff; } to { background: #ff5a6a; } }
.rh-cross { position: absolute; left: 50%; top: 50%; width: 0; height: 0; pointer-events: none; --gap: 4px; }
.rh-cross i { position: absolute; background: rgba(255, 255, 255, .92); box-shadow: 0 0 2px rgba(0, 0, 0, .9); }
.rh-cross i:nth-child(1), .rh-cross i:nth-child(2) { width: 2px; height: 7px; left: -1px; }
.rh-cross i:nth-child(3), .rh-cross i:nth-child(4) { width: 7px; height: 2px; top: -1px; }
.rh-cross i:nth-child(1) { bottom: var(--gap); } .rh-cross i:nth-child(2) { top: var(--gap); }
.rh-cross i:nth-child(3) { right: var(--gap); } .rh-cross i:nth-child(4) { left: var(--gap); }
.rh-cross:not(.aim) i { opacity: .55; }
.rh-hitmark { position: absolute; left: 50%; top: 50%; width: 0; height: 0; pointer-events: none; opacity: 0; }
.rh-hitmark i { position: absolute; width: 9px; height: 2px; background: #fff; box-shadow: 0 0 2px #000; left: -4px; top: -1px; }
.rh-hitmark i:nth-child(1) { transform: rotate(45deg) translateX(9px); } .rh-hitmark i:nth-child(2) { transform: rotate(135deg) translateX(9px); }
.rh-hitmark i:nth-child(3) { transform: rotate(225deg) translateX(9px); } .rh-hitmark i:nth-child(4) { transform: rotate(315deg) translateX(9px); }
.rh-hitmark.kill i { background: #ff5a6a; }
.rh-hitmark.show { animation: rh-hit .32s ease-out; }
@keyframes rh-hit { from { opacity: 1; } to { opacity: 0; } }
body.touch .rh-info { position: absolute; top: calc(60px + var(--safe-t)); left: calc(12px + var(--safe-l));
  display: flex; flex-direction: column; gap: 7px; width: min(262px, calc(100vw - 152px - var(--safe-l) - var(--safe-r))); }
body.touch .rh-combat { position: static; flex-flow: row wrap; align-items: flex-start; }
body.touch .rh-weapon { min-width: 120px; }
body.touch .rh-heat { justify-items: start; }
body.touch .rh-job { position: static; width: 100%; }
@media (max-height: 460px) {
  body.touch .rh-info { top: calc(50px + var(--safe-t)); left: calc(144px + var(--safe-l));
    width: min(248px, calc(100vw - 280px - var(--safe-l) - var(--safe-r))); }
}
@media (prefers-reduced-motion: reduce) { .rh-heat.seen .rh-pip.on { animation: none; } }
`;
  document.head.append(st);
}
