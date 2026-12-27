import { COMFORT_DEFAULTS, COMFORT_OPTIONS } from './player-comfort.js';
import { roadDisplay } from './road-instruments.js';
import { EDITIONS, paintCard } from './pawn-collection.js';
import { SKY_OPTIONS } from './seasonal-weather.js';
import { streetReadout } from './street-readout.js';
// Free-roam heads-up display: round minimap, interaction prompt, health, speed, place notices,
// weapon and ammo, crosshair and hit marker, heat pips, the pause menu and the golf panel.
// Plain DOM and 2D canvas; no game logic lives here.

import { distanceText } from './city-navigation.js';
import { holeList } from './rules.js';
import { presentSheet, dismissSheet } from './hud-dialog.js';
import { storefrontFor } from './storefronts.js';
import { collectMapLabels, drawMenuMap, drawWorldMap, Radar } from './roam-map.js';
import { staminaBar } from './stamina.js';
import { categoryIcon } from './gta-icons.js';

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

/** New letters in the text that is already there: cheaper than a new text node, which the browser styles again. */
export function setText(el, value) {
  const t = el.firstChild;
  if (t && t.nodeType === 3 && !t.nextSibling) {
    if (t.data !== value) t.data = value;
  } else if (el.textContent !== value) el.textContent = value;
}

/** Far distances in steps of ten, as a sat-nav gives them: "620 m" holds still where "617 m" changed 13 times a second. */
export const steady = (text) => String(text).replace(/^(\d{3}) m$/, (_, m) => `${Math.min(990, Math.round(m / 10) * 10)} m`);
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
  ['Say hello / get directions', 'H', 'D-pad left', 'Tap the greeting or route'],
  ['Ask for another tip', 'J', 'D-pad right', 'Tap Ask again'],
  ['Sprint / walk / jump', 'Shift / Alt / Space', 'B / tilt the stick less / A', 'Sprint, or push the stick past its ring / tilt it less / Jump'],
  ['Crouch / slide out of a sprint', 'C / C while sprinting', 'Press left stick / the same while sprinting', 'Crouch / the same while sprinting'],
  ['Take cover / leave it', 'C beside a wall or car', 'Press left stick beside a wall or car', 'Cover / Leave'],
  ['Vault or climb a fence, low wall or car', 'Space facing it', 'A facing it', 'Jump facing it'],
  ['Roll aside', 'Space while aiming and moving', 'A while aiming and moving', 'Jump while aiming and moving'],
  ['Use / enter / exit', 'E', 'Y', 'Use the action button'],
  ['Aim / fire', 'Right / left mouse', 'LT / RT', 'Aim / Fire. Slide your thumb on either to look around.'],
  ['Punch or swing: light / heavy', 'Tap / hold left mouse', 'Tap / hold RT', 'Tap / hold Punch or Swing'],
  ['Block, or turn a blow aside just before it lands', 'Hold right mouse', 'Hold LT', 'Hold Block'],
  ['Take someone down from behind', 'Left mouse, close behind them', 'RT, close behind them', 'Take down'],
  ['Weapon wheel (opens unarmed too)', 'Hold Q, point with the mouse, then release', 'Hold LB, point with the right stick, then release', 'Tap Gear, then a weapon'],
  ['Last weapon / next weapon / reload', 'Tap Q / mouse wheel or 1–8 / R', 'LB or RB / X', 'Gear / Reload'],
  // Brett's street guns, smoke and fire (local-crime.js KEYS) answer the keyboard only.
  ['Draw or holster your gun / next gun', 'U / . (period)', 'Keyboard only', 'Keyboard only'],
  ['Inventory / smoke', '` (backtick) / ; (semicolon)', 'Keyboard only', 'Keyboard only'],
  ['Light a fire (on foot)', 'I', 'Keyboard only', 'Keyboard only'],
  // Brett's Starship, car park, Twin Towers and Roadster (local-launch.js, local-tower.js, local-wtc.js, local-roadster.js).
  ['Starship (behind the Dale Drive house)', 'E to board, Space to launch; Space / Shift for height, W / S speed, A / D turn, J eject, K parachutes, L outside view', 'Keyboard or mouse', 'Board, Launch, then Up / Down, ◀ ▶ and Faster / Slower; Eject and parachute buttons'],
  ['Car park lift / Twin Towers elevator', 'G, then 1–3 for a floor, A / D to pick a car and Enter to drive it', 'Keyboard or mouse', 'Tap the prompt, then the floor and car buttons'],
  ['September 11, 2001, at the Twin Towers', '9', 'Keyboard only', 'Keyboard only'],
  ['Roadster thrusters', 'Space lifts off, Shift holds height, X boost, 1 2 3 flips in the air', 'Keyboard only', 'Lift, Hold, Boost and Flip'],
  ['Drive', 'W and S, A and D to steer, Space for handbrake', 'RT and LT, left stick or D-pad to steer, A for handbrake', 'Pad to steer. Slide between Gas, Brake / Reverse and Handbrake. Hold Turbo with Gas.'],
  ["Driving view (chase, hood, driver's-eye)", 'V', 'Press right stick', 'View'],
  ['Indoor view (eye level or overhead)', 'V', 'Press right stick', 'View'],
  ['Left / hazards / right', 'Z / X / C', 'LB / both bumpers / RB', 'Signal buttons below the speedometer'],
  ['Horn', 'B', 'Press left stick', 'Horn'],
  ['Ride in another player’s car', 'E beside a seat; accelerate to take the wheel once it is free', 'Y beside a seat', 'Tap Ride'],
  ['Emotes / answer a race', 'Y, then 1–6', 'Keyboard only', 'Emote, near another player'],
  ['High beams / automatic headlights', 'L', 'View / Select', 'Beams'],
  ['Fly a plane', 'A / D to bank, W / S for height, V for view, L to land', 'Left stick to bank and climb, press right stick for view', 'Steer with the stick. Up and Down change altitude. Hold Jump out to bail out, then Open canopy.'],
  ['Helicopter', 'Space / Shift for height, W / S to tilt, A / D to turn', 'RT / LT for height, left stick, LB / RB to bank', 'Up / Down and the stick'],
  ['City map', 'M, click the minimap, or Esc then City map', 'Start, then City map', 'Tap the minimap, or Pause then City map'],
  ['Menu', 'Esc or P', 'Start', 'Pause'],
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
    h('p', { text: 'Colored diamonds on the radar mark nearby players. Open the city map to see friends across town. On the radar, P marks Simpson Park, W marks Chilli Bay, A marks Rogers Pawn & Gun and F marks Waystop Fuel. Golf starts at the clubhouse counter or the first tee.' }),
    h('p', { text: 'To cross town without driving, pick a place or a pin on the city map and choose Call a cab here. Grand River Cab picks you up at the curb and charges the meter to your card.' }),
    h('p', { text: 'Find equipment in crates and at the armory. Lose police by getting out of sight. Protected places allow weapon display and disable firing.' }));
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
    // The city map image is drawn on first use (city.js draws it while the shader programs link).
    let worldMap = null;
    Object.defineProperty(this, 'worldMap', { get: () => worldMap ??= drawWorldMap(course, world), set: (v) => { worldMap = v; }, enumerable: true });
    this.mapLabels = collectMapLabels(course);
    this.radar = new Radar(this.worldMap, course.bounds);
    this.mapCanvas = h('canvas', { class: 'rh-map', width: 200, height: 200, 'aria-label': 'Chillicothe minimap. North is marked N.' });
    this.healthFill = h('div', { class: 'rh-health-fill' });
    this.health = h('div', { class: 'rh-health', role: 'meter', 'aria-label': 'Health', 'aria-valuemin': 0, 'aria-valuemax': 100 }, this.healthFill);
    this.speed = h('div', { class: 'rh-speed', hidden: true });
    this.beams = h('div', { class: 'rh-beams', text: 'High beams', hidden: true });
    this.radioBtn = h('button', {type: 'button', class: 'rh-radio btn small', hidden: true,
      'aria-label': 'Car radio', title: 'Car radio (T)', text: 'Radio', onclick: () => this.emit('car-radio')});
    this.street = streetReadout(course.roads ?? []);
    this.streetName = h('div', { class: 'rh-street-name', hidden: true });
    this.specialFill = h('div', { class: 'rh-health-fill' });
    this.special = h('div', { class: 'rh-health rh-special', role: 'meter', 'aria-label': 'Turbo', 'aria-valuemin': 0, 'aria-valuemax': 100, hidden: true }, this.specialFill);
    this.mapButton = h('button', { type: 'button', class: 'rh-map-trigger', 'aria-label': 'Open city map', title: 'City map (M)', onclick: () => this.emit('city-map') }, this.mapCanvas);
    this.mapBox = h('div', { class: 'rh-mapbox' }, this.mapButton, this.health, this.special, this.streetName, this.speed, this.beams, this.radioBtn);
    this.viewfinder = h('div', { class:'rh-finder', hidden:true, 'aria-hidden':'true' });
    root.append(this.viewfinder);
    this.instruments = roadDisplay(h,side=>this.emit('signal',side));
    this.replyName = h('strong');
    this.replyInfo = h('span');
    this.replyText = h('p');
    this.replyRoute = h('button',{type:'button',onclick:()=>this.emit('greet')});
    this.replyMore = h('button',{type:'button',onclick:()=>this.emit('another-tip')});
    this.reply = h('section',{class:'rh-reply',hidden:true,'aria-label':'Local recommendation'},
      h('div',{'aria-live':'polite'},h('div',{class:'rh-byline'},this.replyName,this.replyInfo),this.replyText),
      h('div',{class:'rh-replies'},this.replyRoute,this.replyMore),
      h('button',{type:'button',class:'rh-skip',text:'×','aria-label':'End conversation',
        title:'End conversation',onclick:()=>this.emit('end-conversation')}));
    root.append(this.instruments.panel,this.reply);
    this.greet = h('button', { type: 'button', class: 'rh-greet', hidden: true, onclick: () => this.emit('greet') });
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
    this.jobMeterLabel = h('span', {});
    this.jobMeter = h('progress', { max: 100, value: 0 });
    this.jobMeterRow = h('div', { class: 'rh-job-meter', hidden: true }, this.jobMeterLabel, this.jobMeter);
    this.jobLine = h('small', { class: 'rh-job-line', hidden: true });
    this.job = h('section', { class: 'rh-job', 'aria-label': 'Current objective', hidden: true },
      h('div', { class: 'rh-job-head' }, this.jobTitle, this.jobDistance), this.jobTask, this.jobNavigation, this.jobPace, this.jobMeterRow, this.jobLine);
    this.toasts = h('div', { class: 'rh-toasts', 'aria-live': 'polite' });
    this.fadeText = h('p', { text: 'Knocked out' });
    this.fade = h('div', { class: 'rh-fade', 'aria-hidden': 'true' }, this.fadeText);
    // Combat: weapon card, wanted stars, crosshair and hit marker.
    this.weaponIcon = h('span', { class: 'rh-wicon', 'aria-hidden': 'true' });
    this.weaponName = h('span', { class: 'rh-wname' });
    this.weaponAmmo = h('span', { class: 'rh-wammo' });
    this.equipmentButton = h('button', { type: 'button', class: 'rh-wslots', 'aria-label': 'Weapon wheel',
      'aria-haspopup': 'dialog', title: 'Weapon wheel (hold Q)', text: 'Gear', onclick: () => this.emit('equipment') });
    this.clipFill = h('div', { class: 'rh-clip-fill' });
    this.weapon = h('div', { class: 'rh-weapon', hidden: true },
      h('div', { class: 'rh-wrow' }, this.weaponIcon, this.weaponName, this.weaponAmmo, this.equipmentButton),
      h('div', { class: 'rh-clip' }, this.clipFill));
    this.pips = [0, 1, 2].map(() => h('span', { class: 'rh-pip' }));
    this.heatMeter = h('div', { class: 'rh-heat-pips', role: 'meter', 'aria-label': 'Heat', 'aria-valuemin': 0, 'aria-valuemax': 3 }, ...this.pips);
    this.heatStatus = h('span', { class: 'rh-heat-status', role: 'status' });
    this.heatTimer = h('span', { class: 'rh-heat-timer', hidden: true });
    this.arrestFill = h('span');
    this.arrestMeter = h('div', { class: 'rh-arrest', hidden: true, role: 'meter', 'aria-label': 'Arrest progress', 'aria-valuemin': 0, 'aria-valuemax': 100 }, this.arrestFill);
    this.heat = h('div', { class: 'rh-heat', hidden: true }, this.heatStatus, this.heatMeter, this.heatTimer, this.arrestMeter);
    this.cashValue = h('strong');
    this.cashDelta = h('span', { class: 'rh-cash-delta', 'aria-hidden': 'true' });
    this.cash = h('div', { class: 'rh-cash', 'aria-live': 'polite' }, h('span', { text: 'Cash' }), this.cashValue, this.cashDelta);
    this.combatBox = h('div', { class: 'rh-combat' }, this.cash, this.weapon, this.heat);
    const info = h('div', { class: 'rh-info' }, this.combatBox, this.job, this.notice, this.toasts);
    this.cross = h('div', { class: 'rh-cross', hidden: true }, h('i'), h('i'), h('i'), h('i'));
    this.hurtShade = h('div', { class: 'rh-hurt', 'aria-hidden': 'true' });
    this.hitMark = h('div', { class: 'rh-hitmark' }, h('i'), h('i'), h('i'), h('i'));
    this.menuBtn = h('button', { class: 'rh-menu btn small', type: 'button', text: 'Menu', onclick: () => this.emit('pause') });
    this.overlay = h('div', { class: 'overlay rh-overlay', hidden: true });
    root.append(this.hurtShade, this.mapBox, this.cross, this.hitMark, info, this.prompt, this.greet, this.fade, this.menuBtn, this.overlay);
    injectStyle();
    // The radar's size is told, never asked for: reading it while the page is changing makes the browser lay the page out twice.
    this.radarSize = null;
    new ResizeObserver(([e]) => { this.radarSize = e.contentRect.width ? [e.contentRect.width, e.contentRect.height] : null; this.lastRadar = null; }).observe(this.mapCanvas);
    this.radarLayer = null; // police-hud.js: {active(), draw(g, W, H, x, z, yaw, k)} paints over the finished radar
    this.lastRadar = null;
    this.marks = [];
    const tee = course.holes?.[0]?.tees?.[0]?.pos;
    if (tee) this.marks.push({ pos: tee, kind: 'golf' });
    for (const entry of course.golfCourses ?? []) this.marks.push({ pos: entry.start, kind: 'golf' });
    for (const p of course.helipads ?? []) this.marks.push({ pos: p, kind: 'heli' });
    if (course.airportMap) this.marks.push({ pos: course.airportMap.terminal, kind: 'airport', mark: '✈', colour: '#9fd3ff' }); // airport-ground-map.js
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

  offerGreeting(show, device) {
    if (!show && this.greet.hidden) return;
    const label = (device === 'pad' ? 'L3  ' : device === 'touch' ? '' : 'H  ') + 'Say hello';
    if (show && this.greet.textContent !== label) this.greet.textContent = label;
    if (this.greet.hidden === !!show) this.greet.hidden = !show;
  }

  showConversation(tip,device,ready) {
    if (!tip) {
      if (!this.reply.hidden) this.reply.hidden=true;
      this.lastTip = null;
      return;
    }
    if (tip!==this.lastTip || device!==this.replyDevice) {
      this.lastTip = tip;
      this.replyDevice = device;
      this.replyName.textContent = tip.name;
      this.replyInfo.textContent = [tip.visited?'Visited':'',distanceText(tip.distance),
        tip.total>1 ? tip.number+' / '+tip.total : ''].filter(Boolean).join('  ·  ');
      this.replyText.textContent=tip.text;
      this.replyRoute.textContent=(device==='pad'?'L3  ':device==='touch'?'':'H  ')+'Show route';
      this.replyRoute.setAttribute('aria-label','Show route to '+tip.venue);
      this.replyMore.textContent=(device==='pad'?'→  ':device==='touch'?'':'J  ')+'Ask again';
      this.replyMore.hidden=tip.total<2;
      this.reply.hidden=false;
    }
    if (this.replyRoute.disabled===!!ready) this.replyRoute.disabled=this.replyMore.disabled=!ready;
  }

  showInstruments(vehicle,health,surface,signal,stamina) {
    if (this.compactSpeed !== !!vehicle) this.speed.classList.toggle('rh-speed-compact', this.compactSpeed = !!vehicle);
    this.instruments.show(vehicle,health,surface,signal);
    // The third bar under the radar: the turbo left in the car you are in; on foot the breath left, once some is gone.
    const turbo = !vehicle || vehicle.wrecked ? staminaBar(stamina) : Math.round(Math.max(0, Math.min(1, vehicle.boost ?? 1)) * 20) * 5;
    const what = vehicle ? 'Turbo' : 'Stamina';
    if (turbo === this.lastTurbo && what === this.lastSpecial) return;
    if (what !== this.lastSpecial) this.special.setAttribute('aria-label', this.lastSpecial = what);
    this.lastTurbo = turbo;
    this.special.hidden = turbo < 0;
    if (turbo < 0) return;
    this.specialFill.style.transform = `scaleX(${turbo / 100})`;
    this.special.setAttribute('aria-valuenow', turbo);
  }

  setPrompt(text) {
    if (this.lastPrompt===text) return;
    this.lastPrompt=text;
    const split=text.match(/^(E|Y)  (.+)$/);
    if (split) this.prompt.replaceChildren(h('kbd',{text:split[1]}),split[2]);
    else this.prompt.textContent=text;
    this.prompt.hidden=!text;
  }

  setHealth(v) {
    const k = Math.max(0, Math.min(100, v));
    if (k === this.lastHealth) return;
    this.lastHealth = k;
    this.healthFill.style.transform = `scaleX(${k / 100})`;
    this.health.setAttribute('aria-valuenow', Math.round(k));
    this.health.classList.toggle('low', k < 30);
  }

  setDriverView(active) {
    if (active === this.driverView) return;
    this.driverView = active;
    this.root.classList.toggle('rh-driver-view', active);
  }

  setSpeed(text) {
    if (text === this.lastSpeed) return;
    this.lastSpeed = text;
    this.speed.hidden = !text;
    if (text) setText(this.speed, text);
  }

  /** Small drift-chain readout under the speed. null hides it. Styled inline, so no stylesheet changes are needed. */
  setDrift(view) {
    if (!view) { if (this.drift && !this.drift.hidden) this.drift.hidden = true; return; }
    if (!this.drift) {
      this.driftText = h('b', { style: 'font-weight:700;letter-spacing:.02em' });
      this.driftSub = h('span', { style: 'opacity:.78;margin-left:.5em;font-size:.86em' });
      this.driftBar = h('i', { style: 'position:absolute;left:0;bottom:0;height:2px;width:100%;transform-origin:left;background:currentColor;opacity:.7' });
      this.drift = h('div', { class: 'rh-drift',
        style: 'position:relative;display:inline-block;width:max-content;min-width:100%;box-sizing:border-box;margin-top:4px;padding:2px 8px 4px;border-radius:6px;background:rgba(10,14,20,.55);'
          + 'font:600 13px/1.3 system-ui,sans-serif;pointer-events:none;white-space:nowrap;font-variant-numeric:tabular-nums' },
        this.driftText, this.driftSub, this.driftBar);
      this.speed.after(this.drift);
    }
    const colour = { live: '#ffd35c', hold: '#ffe9a8', bank: '#9be89b', record: '#7fe0ff', fail: '#ff8f80' }[view.tone] ?? '#fff';
    if (this.drift.hidden) this.drift.hidden = false;
    if (this.drift.style.color !== colour) this.drift.style.color = colour;
    if (this.driftText.textContent !== view.text) this.driftText.textContent = view.text;
    if (this.driftSub.textContent !== view.sub) this.driftSub.textContent = view.sub;
    const bar = `scaleX(${Math.max(0, Math.min(1, view.progress || 0)).toFixed(2)})`;
    if (this.lastDriftBar !== bar) this.driftBar.style.transform = this.lastDriftBar = bar;
  }

  setHighBeams(active) {
    const hidden = !active;
    if (this.beams.hidden !== hidden) this.beams.hidden = hidden;
  }

  frameGuide(active, ready) {
    if (!active && this.viewfinder.hidden) return;
    if (this.viewfinder.hidden === !!active) this.viewfinder.hidden = !active;
    this.viewfinder.classList.toggle('framed', ready);
  }

  setJob(job) {
    if (this.job.hidden === !!job) this.job.hidden = !job;
    if (!job) return;
    const title = job.title ?? 'First Tee Favor';
    if (this.jobTitle.textContent !== title) this.jobTitle.textContent = title;
    if (this.jobTask.textContent !== job.text) this.jobTask.textContent = job.text;
    const detail = job.clock ?? job.detail ?? '';
    setText(this.jobDistance, steady(detail));
    if (this.jobActive !== !!job.active) this.job.classList.toggle('active', this.jobActive = !!job.active);
    const accent = job.colour ?? '';
    if (this.jobAccent !== accent) this.job.style.setProperty('--job-accent', this.jobAccent = accent);
    const pace = job.pace;
    if (this.jobPace.hidden === !!pace) this.jobPace.hidden = !pace;
    if (pace) {
      if (this.jobPace.textContent !== pace.text) this.jobPace.textContent = pace.text;
      if (this.jobPace.dataset.tone !== pace.tone) this.jobPace.dataset.tone = pace.tone;
    }
    const meter = job.meter;
    if (this.jobMeterRow.hidden === !!meter) this.jobMeterRow.hidden = !meter;
    if (meter) {
      if (this.jobMeterLabel.textContent !== meter.key) {
        this.jobMeterLabel.textContent = meter.key;
        this.jobMeter.setAttribute('aria-label', meter.key);
      }
      if (this.jobMeter.value !== meter.value) this.jobMeter.value = meter.value;
      if (this.jobMeterRow.dataset.tone !== meter.tone) this.jobMeterRow.dataset.tone = meter.tone;
    }
    const guide = job.guidance;
    const routed = Boolean(guide && job.personalRoute);
    if (this.jobTask.hidden !== routed) this.jobTask.hidden = routed;
    if (this.jobNavigation.hidden === !!guide) this.jobNavigation.hidden = !guide;
    if (!guide) return;
    const arrow = TURN_ARROWS[guide.kind];
    const text = guide.kind === 'around' ? 'Turn around when clear' :
      'Turn ' + guide.kind + (guide.street ? ' onto ' + guide.street : '');
    const distance = Number.isFinite(guide.distance) ? (guide.distance < 6 ? 'Now' : steady(distanceText(guide.distance))) : '';
    if (this.navArrow.textContent !== arrow) this.navArrow.textContent = arrow;
    if (this.navText.textContent !== text) this.navText.textContent = text;
    setText(this.navDistance, distance);
    const near = Number.isFinite(guide.distance) && guide.distance <= 35;
    if (this.navDistance.classList.contains('near') !== near) this.navDistance.classList.toggle('near', near);
  }

  showJobLine(text, seconds = 5) {
    clearTimeout(this.jobLineTimer);
    this.jobLine.textContent = text;
    this.jobLine.hidden = !text;
    if (text) this.jobLineTimer = setTimeout(() => { this.jobLine.hidden = true; }, seconds * 1000);
  }

  setFade(f) {
    if (f === this.lastFade) return;
    this.lastFade = f;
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
   * @param {{show: boolean, label: string, selectable?: boolean, clip?: number, clipMax?: number, reserve?: number, reload?: number, reloading?: boolean, holstered?: boolean, restricted?: boolean}} w
   *   reload: 0..1 progress of a reload in hand
   */
  setWeapon(w) {
    // Called every frame with a fresh object: go on only when something in it is new.
    const last = this.lastWeapon;
    let same = !!last;
    if (last) for (const k in w) if (w[k] !== last[k]) { same = false; break; }
    if (same) return;
    this.lastWeapon = w;
    this.weapon.hidden = !w.show;
    if (!w.show) return;
    this.equipmentButton.hidden = !w.selectable;
    if (w.cat && this.weaponCat !== w.cat) {
      this.weaponCat = w.cat;
      this.weaponIcon.replaceChildren(categoryIcon(w.cat, { className: 'rh-wicon-svg' }));
    }
    const label = w.holstered ? `${w.label} · holstered` : w.restricted ? `${w.label} · firing disabled` : w.label;
    if (this.weaponName.textContent !== label) this.weaponName.textContent = label;
    const ammo = Number.isFinite(w.clipMax) ? (w.reloading ? 'reloading' : `${w.reserve} / ${w.clip}`) : '';
    if (this.weaponAmmo.dataset.ammo !== ammo) {
      this.weaponAmmo.dataset.ammo = ammo;
      if (w.reloading) this.weaponAmmo.textContent = 'reloading';
      else if (Number.isFinite(w.clipMax)) this.weaponAmmo.replaceChildren(h('b', { text: String(w.reserve) }), h('i', { text: ` / ${w.clip}` }));
      else this.weaponAmmo.textContent = '';
    }
    const k = Number.isFinite(w.clipMax) && w.clipMax > 0 ? (w.reloading ? w.reload : w.clip / w.clipMax) : 1;
    const fill = `scaleX(${Math.round(k * 100) / 100})`;
    if (this.lastClip !== fill) this.clipFill.style.transform = this.lastClip = fill;
    this.weapon.classList.toggle('empty', Number.isFinite(w.clipMax) && w.clip === 0 && !w.reloading);
    this.weapon.classList.toggle('holstered', !!w.holstered);
    this.weapon.classList.toggle('reloading', !!w.reloading);
  }

  /** Crosshair: 'off', 'dot' (a gun drawn) or 'aim' (aiming), open by `gap` px; `blocked`: a corner beside the player stops the round first. */
  setCrosshair(mode, gap = 4, blocked = false) {
    if (this.crossMode === mode && this.crossGap === gap && this.crossBlocked === blocked) return;
    this.crossMode = mode;
    this.crossGap = gap;
    this.crossBlocked = blocked;
    this.cross.hidden = mode === 'off';
    this.cross.classList.toggle('aim', mode === 'aim');
    this.cross.classList.toggle('blocked', !!blocked);
    this.cross.style.setProperty('--gap', `${gap}px`);
  }

  /** Soft edge tint, weighted toward the side of the incoming impact. */
  hurt(amount, bearing) {
    const el = this.hurtShade;
    const directional = Number.isFinite(bearing);
    el.style.setProperty('--x', (50 - (directional ? Math.sin(bearing) * 32 : 0)) + '%');
    el.style.setProperty('--y', (50 + (directional ? Math.cos(bearing) * 32 : 0)) + '%');
    this.hurtAnimation?.cancel();
    this.hurtAnimation = el.animate([{ opacity: Math.min(.87, .35 + amount / 90) }, { opacity: 0 }],
      { duration: 640, easing: 'ease-out' });
  }

  /** Flash the hit marker: it pops out and settles; `kill` draws it in the warning colour, a head hit wider. */
  hitMarker(kill = false, part = null) {
    const m = this.hitMark;
    m.classList.toggle('kill', kill);
    const big = kill ? 1.9 : part === 'head' ? 1.65 : 1.4, rest = kill || part === 'head' ? 1.2 : 1;
    this.hitAnimation?.cancel();
    this.hitAnimation = m.animate([{ opacity: 1, transform: `scale(${big})` }, { opacity: 1, transform: `scale(${rest})`, offset: 0.3 },
      { opacity: 0, transform: `scale(${rest})` }], { duration: kill ? 560 : 380, easing: 'ease-out' });
  }

  /** Wanted stars, clearance time while searching, and arrest progress. */
  setHeat(level, seen, phase, arrestProgress = 0, clearIn = 0) {
    const watched = !!seen && level > 0, left = level > 0 && phase === 'search' && clearIn > 0 ? Math.ceil(clearIn) : 0;
    const arrest = level > 0 ? Math.round(arrestProgress * 100) : 0, was = this.lastHeat;
    if (was && was.level === level && was.watched === watched && was.phase === phase && was.left === left && was.arrest === arrest) return;
    this.lastHeat = { level, watched, phase, left, arrest };
    this.heat.hidden = !(level > 0);
    this.heatMeter.setAttribute('aria-valuenow', level);
    this.pips.forEach((p, i) => p.classList.toggle('on', i < level));
    this.heat.classList.toggle('seen', watched);
    const label = level ? POLICE_STATUS[phase] ?? '' : '';
    if (this.heatStatus.textContent !== label) this.heatStatus.textContent = label;
    setText(this.heatTimer, left ? `Clear in ${left}s` : '');
    this.heatTimer.hidden = !left;
    this.arrestMeter.hidden = !arrest;
    this.arrestMeter.setAttribute('aria-valuenow', arrest);
    this.arrestFill.style.transform = `scaleX(${arrest / 100})`;
  }

  setCash(cash) {
    if (cash === this.lastCash) return;
    const text = dollars(cash);
    if (this.cashValue.textContent !== text) {
      const prev = this.lastCash;
      this.cashValue.textContent = text;
      if (Number.isFinite(prev) && cash !== prev) {
        const diff = cash - prev;
        this.cashDelta.textContent = `${diff > 0 ? '+' : '−'}$${Math.abs(diff).toLocaleString('en-US')}`;
        this.cashDelta.classList.toggle('up', diff > 0);
        this.cashDelta.classList.toggle('down', diff < 0);
        this.cashDelta.classList.add('show');
        clearTimeout(this.cashDeltaTimer);
        this.cashDeltaTimer = setTimeout(() => this.cashDelta.classList.remove('show'), 2400);
      }
      this.lastCash = cash;
    }
  }

  showNotice(text, seconds = 3.5) {
    this.notice.textContent = text;
    this.notice.hidden = false;
    clearTimeout(this.noticeTimer);
    this.noticeTimer = setTimeout(() => { this.notice.hidden = true; }, seconds * 1000);
  }

  toast(text, kind = '') {
    // At most three at once (a burst of pickups or awards stacked down the screen), and no repeat of the newest.
    const last = this.toasts.lastElementChild;
    if (last && last.textContent === text && !last.classList.contains('gone')) return;
    while (this.toasts.childElementCount >= 3) this.toasts.firstElementChild.remove();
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
  drawMap(x, z, heading, camYaw, radius = 160, job = null, peers = [], showStreet = true) {
    const street = showStreet ? this.street(x, z, camYaw) : '';
    if (this.lastStreet !== street) {
      setText(this.streetName, this.lastStreet = street);
      this.streetName.hidden = !street;
    }
    const extra = globalThis.localMapMarks, layer = this.radarLayer?.active() ? this.radarLayer : null, turn = job?.guidance;
    // Standing still with a still camera, the radar on screen is already right.
    const was = this.lastRadar, now = performance.now();
    if (was && !layer && !was.layer && !peers?.length && !was.peers && now - was.at < 1000 && was.job === job?.pos && was.route === job?.route && was.turn === turn?.pos
      && was.extra === extra && was.count === (extra?.length ?? 0) && Math.abs(was.x - x) + Math.abs(was.z - z) < .05 && Math.abs(was.heading - heading) < .004
      && Math.abs(was.camYaw - camYaw) < .002 && Math.abs(was.radius - radius) < .2) return;
    this.lastRadar = { at: now, layer: !!layer, peers: peers?.length ?? 0, job: job?.pos, route: job?.route, turn: turn?.pos, extra, count: extra?.length ?? 0, x, z, heading, camYaw, radius };
    const marks = extra?.length ? this.marks.concat(extra) : this.marks.slice();
    if (job?.pos) marks.push({ kind: 'job', pos: job.pos, colour: job.colour ?? '#f7cf78', mark: '', priority: 2 });
    if (turn?.pos && Number.isFinite(turn.heading))
      marks.push({ kind: 'turn', pos: turn.pos, heading: turn.heading, priority: 1.5 });
    for (const p of peers ?? []) {
      // My crew stay on the rim when they are further off (together.js); others show inside the map only.
      if (p.crew || Math.hypot(p.x - x, p.z - z) < radius) marks.push({ kind: 'peer', pos: [p.x, p.z], colour: p.color, mark: '', priority: p.crew ? 1.2 : 1 });
      if (p.marked) marks.push({ kind: 'job', pos: p.marked, colour: p.color, mark: '', priority: 1.1 });
    }
    this.radar.draw(this.mapCanvas, marks, this.mapLabels, x, z, heading, camYaw, radius, job?.route, job?.navigation, job?.colour, this.radarSize);
    if (layer) try { layer.draw(this.radar.context, this.radar.box, x, z, camYaw, radius); } catch { /* the map still works */ }
  }

  // ---------- overlays ----------

  get overlayOpen() { return !this.overlay.hidden; }
  get shopOpen() { return this.overlayOpen && !!this.overlay.querySelector('.rh-shop'); }
  get equipmentOpen() { return this.overlayOpen && !!this.overlay.querySelector('[data-equipment]'); }

  open(...content) {
    this.closePreview?.();
    this.closePreview = null;
    this.turnTab = null;
    this.mapResize?.disconnect();
    this.overlay.classList.remove('gta-pause-open');
    presentSheet(this.overlay, h('div', { class: 'sheet rh-sheet' }, ...content));
    // Touch screens have no Esc: a close button that stays put while the sheet scrolls (golf.css shows it on touch only).
    this.overlay.append(h('button', { type: 'button', class: 'rh-close', 'aria-label': 'Close', text: '×', onclick: () => this.emit('back') }));
  }

  close() {
    this.closePreview?.();
    this.closePreview = null;
    this.mapResize?.disconnect();
    this.mapResize = null;
    this.turnTab = null;
    this.overlay.classList.remove('gta-pause-open');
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

  showEquipment({ slots, selected, restricted }) {
    const choose = (slot) => { if (slot?.owned) this.emit('equip', slot.id); };
    const rows = slots.map((slot, i) => h('button', { class: 'rh-equipment-slot', type: 'button',
      disabled: !slot.owned, 'aria-pressed': String(slot.id === selected), onclick: () => choose(slot) },
      h('kbd', { text: i + 1, 'aria-hidden': 'true' }),
      h('span', {}, h('strong', { text: slot.label }),
        h('small', { text: slot.id === selected ? 'Selected' : slot.owned ? 'Available' : 'Not owned' }))));
    const panel = h('section', { class: 'rh-equipment', 'data-equipment': true, role: 'dialog', 'aria-modal': 'true',
      'aria-label': 'Equipment', onkeydown: (e) => {
        if (e.key === 'Escape' || e.code === 'KeyQ') {
          e.preventDefault();
          e.stopPropagation();
          this.emit('resume');
          return;
        }
        const n = /^(?:Digit|Numpad)([1-4])$/.exec(e.code);
        if (!n) return;
        e.preventDefault();
        e.stopPropagation();
        if (!e.repeat) choose(slots[Number(n[1]) - 1]);
      } },
    h('div', { class: 'rh-equipment-head' },
      h('h1', { class: 'title small', text: 'Equipment' }),
      h('button', { type: 'button', class: 'btn small', text: 'Close', onclick: () => this.emit('resume') })),
    restricted ? h('p', { class: 'rh-equipment-note', text: 'Firing is disabled here.' }) : null,
    h('div', { class: 'rh-equipment-grid' }, rows));
    this.open(panel);
    panel.querySelector('button[aria-pressed="true"]')?.focus({ preventScroll: true });
  }

  showShop({ name, cash, items, busy = false, notice = '' }) {
    const focus = this.shopOpen ? document.activeElement?.dataset?.item : null;
    const rows = items.map((item) => {
      if (item.supply) { // ammunition, armour and tools (combat-shop.js): a plain row, bought again and again
        const label = item.owned ? ({ owned: 'Owned', full: 'Full', missing: 'Sold out' }[item.owned] ?? 'Owned') : dollars(item.price);
        return h('section', { class: 'pawn-lot' }, h('div', { class: 'pawn-row' }, h('div', { class: 'pawn-copy' }, h('strong', { text: item.label })),
          h('button', { class: 'btn', type: 'button', 'data-item': item.weapon, disabled: item.owned || item.price > cash || busy,
            'aria-label': item.owned ? item.label + ' · ' + label : 'Buy ' + item.label + ' for ' + label, text: label, onclick: () => this.emit('buy-weapon', item.weapon) })));
      }
      const text = item.owned ? 'Owned' : dollars(item.price);
      const index=item.finish??0;
      const art=h('canvas',{width:248,height:108,role:'img','aria-label':item.label+' in '+EDITIONS[index][0]});
      paintCard(art,item.weapon,index);
      const editions=EDITIONS.map(([title,colour],j)=>h('button',{type:'button',title,
        'data-item':item.weapon+'-'+j,'aria-label':item.label+' · '+title,
        'aria-pressed':String(index===j), disabled:busy, style:'--finish:'+colour,
        onclick:()=>this.emit('shop-finish',{weapon:item.weapon,index:j})}));
      return h('section',{class:'pawn-lot'},
        h('div', {class:'pawn-row'},art,
          h('div',{class:'pawn-copy'},h('strong',{text:item.label}),h('span',{text:EDITIONS[index][0]})),
          h('button', { class: 'btn', type: 'button', 'data-item': item.weapon, disabled: item.owned || item.price > cash || busy,
            'aria-label': item.owned ? item.label+' owned' : 'Buy '+item.label+' for '+text, text, onclick: () => this.emit('buy-weapon', item.weapon) })),
        h('div',{class:'pawn-row'},h('small',{text:item.owned?'Included':item.rounds+' rounds'}),h('div',{class:'pawn-colors'},...editions)));
    });
    const panel = h('section', { class: 'rh-shop', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'rh-shop-title', onkeydown: (e) => {
      if (e.key !== 'Tab' && e.key !== 'ArrowDown' && e.key !== 'ArrowUp' && e.key !== ' ') return;
      e.preventDefault();
      e.stopPropagation();
      const direction = e.key === ' ' ? 0 : e.key === 'ArrowUp' || e.shiftKey ? -1 : 1;
      this.shopControl(direction, e.key === ' ');
    } }, h('h1', { id: 'rh-shop-title', class: 'title small', text: name }),
      h('p', { class: 'rh-shop-balance', text: `Cash ${dollars(cash)}` }),
      h('p',{class:'pawn-intro',text:'Pick a finish for each piece. All six colors come with your purchase.'}), ...rows,
      notice ? h('p', { role: 'status', class: 'rh-shop-balance', text: notice }) : null,
      h('div', { class: 'form-row' }, h('button', { class: 'btn ghost', type: 'button', 'data-item': 'close', text: 'Close', onclick: () => this.emit('resume') })));
    this.open(panel);
    const kept = [...panel.querySelectorAll('button:not(:disabled)')].find((button) => button.dataset.item === focus);
    if (kept) kept.focus();
    else this.shopControl(0);
  }

  showPause({ comfort=COMFORT_DEFAULTS, favorites, sky, quality, sound = true, jobActive = false, radio = false, streetJobs = false, circuit, racing = false, device, position, heading, job, name = '', online = 0 }) {
    // The title and the player's card at the top, six tabs, a tabbed left column and a north-up map that stays
    // on the right, with the keys of the device in use at the bottom.
    const player = String(name || 'Guest'), players = online > 0 ? (online === 1 ? 'Just you' : online + ' online') : 'Connecting';
    const qualitySelect = h('select', { class: 'field', 'aria-label': 'Graphics quality',
      'aria-describedby': 'roam-quality-hint', onchange: e => this.emit('quality', e.target.value) },
      ...['low', 'medium', 'high'].map(v => h('option', { value: v, selected: v === quality, text: v[0].toUpperCase() + v.slice(1) })));
    const resume = h('button', { class: 'btn primary', type: 'button', text: 'Resume', onclick: () => this.emit('resume') });
    const respawn = () => h('button', { class: 'btn', type: 'button', text: 'Respawn', title: 'Return to spawn if you are stuck', onclick: () => this.emit('respawn') });
    const actions = h('div', { class: 'menu-actions gta-actions' },
        h('button', { class: 'btn', type: 'button', text: 'Goals', onclick: () => this.emit('city-goals') }),
        h('button', { class: 'btn', type: 'button', text: 'City map', onclick: () => this.emit('city-map') }),
        globalThis.location?.origin === 'http://127.0.0.1:4187' ? h('button', { class: 'btn', type: 'button', text: 'Street view', onclick: () => this.emit('street-photos') }) : null,
        h('button', { class: 'btn', type: 'button', text: 'Postcard hunt', onclick: () => this.emit('postcards') }),
        h('button', { class: 'btn', type: 'button', text: 'Your avatar', onclick: () => this.emit('appearance') }),
        h('button', { class: 'btn', type: 'button', text: 'Homes & land', onclick: () => this.emit('homes') }),
        h('button', { class:'btn', type:'button', text:'Game day', onclick:() => this.emit('game-day') }),
        h('button', { class:'btn', type:'button', text:'Skyline getaway', onclick:() => this.emit('jetpack') }),
        h('button', { class:'btn', type:'button', text:'City Line', onclick:() => this.emit('city-line') }),
        streetJobs ? h('button', { class: 'btn', type: 'button', text: 'Street jobs', onclick: () => this.emit('street-jobs') }) : null,
        h('button', { class: 'btn', type: 'button', text: 'Town guide & jobs', onclick: () => this.emit('town-guide') }),
        circuit?.phase === 'running' && !racing ? h('button', { class: 'btn', type: 'button', text: 'Restart time trial',
          onclick: () => this.emit('restart-circuit') }) : null,
        circuit ? h('button', { class: 'btn', type: 'button', text: circuit.active ? (racing ? 'Leave the race' : 'Cancel time trial') : circuit.plan.name,
          onclick: () => this.emit('circuit') }) : null,
        radio ? h('button', { class: 'btn', type: 'button', text: 'Car radio', onclick: () => this.emit('car-radio') }) : null);
    const selected = { ...comfort };
    const fields = new Map();
    const movement = Object.entries(COMFORT_OPTIONS).map(([key,[label,options]])=>{
      const choices=Object.entries(options);
      if (key==='look') choices.sort((a,b)=>Number(a[0])-Number(b[0]));
      const field = h('select',{class:'field','aria-label':label,onchange:e=>{
        selected[key]=e.target.value;
        this.emit('comfort',selected);
      }},choices.map(([value,text])=>h('option',{value,text,selected:selected[key]===value})));
      fields.set(key,field);
      return h('label',{},h('span',{text:label}),field);
    });
    const reset = h('button',{class:'btn text-btn',type:'button',text:'Reset movement settings',onclick:()=>{
      Object.assign(selected,COMFORT_DEFAULTS);
      for (const [key,field] of fields) field.value=selected[key];
      this.emit('comfort',selected);
    }});
    const settings = h('section',{class:'city-settings gta-settings'},
      h('h2',{text:'Camera & movement'}),
      h('div',{class:'menu-settings'},movement),
      h('p',{text:'With sprint at full stride, the sprint button drops back to a jog. Reduced motion steadies the camera. Device motion limits always apply.'}),
      reset,
      h('h2',{text:'Sound, graphics & weather'}),
      h('div', { class: 'menu-settings' },
        h('label', {}, h('span', { text: 'Sound' }),
          h('input', { type: 'checkbox', checked: sound, onchange: e => this.emit('sound', e.target.checked) }),
          h('small', { text: 'Every game sound, the car radio and the tape deck. The golf menu shares this switch.' })),
        h('label', {}, h('span', { text: 'Graphics quality' }), qualitySelect,
          h('small', { id: 'roam-quality-hint', text: 'Changes on reload. Resolution adapts while you play.' })),
        h('label', {}, h('span', { text:'Local sky' }),
          h('select', { class:'field', 'aria-label':'Local sky', onchange:e=>this.emit('sky',e.target.value) },
            ...Object.entries(SKY_OPTIONS).map(([value,text])=>h('option',{value,text,selected:value===sky}))),
          h('small',{text:'Snowfall reduces your tire grip. Other drivers keep their own forecast. Select Tornado outdoors to see the funnel.'}))));
    const guide = controlGuide(device);
    guide.open=true;
    guide.querySelector('summary').hidden=true;
    const favoritesCard = favorites ? h('div',{class:'city-favorites gta-favorites'},
        h('span',{},h('strong',{text:'Local favorites'}),h('small',{text:'Follow a neighbor’s tip and visit the place to add it here.'})),
        h('b',{text:favorites.count+' / '+favorites.total})) : null;
    const places = favorites?.list?.length ? h('details',{class:'city-places'},
      h('summary',{text:'Revisit a favorite'}),
      h('div',{},favorites.list.map(place=>h('button',{class:'btn',type:'button',disabled:!place.enabled,
        onclick:()=>this.emit('revisit',place.id)},h('span',{text:place.name}),
        h('small',{text:place.distance==null?'':distanceText(place.distance)})))),
      h('small',{text:favorites.list.some(p=>p.enabled)?'Choose a place to mark it on the map.':'Return outside with no active route or job to get directions.'})) : null;
    // Left column panels, one per tab.
    const panel = (key, ...content) => h('section', { class: 'gta-tab-panel', role: 'tabpanel', id: `gta-panel-${key}`, 'aria-labelledby': `gta-tab-${key}`, 'data-gta-panel': key }, ...content);
    const facts = rows => h('dl', { class: 'gta-fact-grid' }, rows.map(([key, value]) => h('div', {}, h('dt', { text: key }), h('dd', { text: value }))));
    const mapPanel = panel('map',
      h('p', { class: 'gta-kicker', text: 'Livingston County · Missouri' }),
      h('h2', { class: 'gta-panel-title', text: 'Chillicothe' }),
      h('p', { class: 'gta-lede', text: 'Walk, drive and fly around the shared 3D city, or play a round at Chillicothe Country Club and Green Hills. The city is built from open survey data and real street references.' }),
      facts([['Mode', 'Free roam'], ['Place', this.lastStreet?.replace(/^\w+ · /, '') || 'Off the road'], ['Players', players]]),
      h('div', { class: 'gta-panel-actions' },
        resume,
        h('button', { class: 'btn', type: 'button', text: 'City map', onclick: () => this.emit('city-map') }),
        h('button', { class: 'btn', type: 'button', text: 'Goals', onclick: () => this.emit('city-goals') })));
    const playPanel = panel('play', h('p', { class: 'gta-kicker', text: 'Play' }), actions);
    const settingsPanel = panel('settings', settings);
    const controlsPanel = panel('controls', guide);
    const gamePanel = panel('game',
      h('p', { class: 'gta-kicker', text: 'Game' }),
      favoritesCard, places,
      h('div', { class: 'gta-panel-actions' }, respawn(),
        h('a', { class: 'btn', href: '/cta/about', target: '_blank', rel: 'noopener', text: 'Game info & credits' }),
        h('a', { class: 'btn', href: '/golf/feedback.html', target: '_blank', rel: 'noopener', text: 'Send feedback' })));
    const onlinePanel = panel('online',
      h('p', { class: 'gta-kicker', text: 'Online' }),
      h('h2', { class: 'gta-panel-title', text: 'Shared city' }),
      h('p', { class: 'gta-lede', text: 'Chillicothe is a shared world. Friends and other guests appear as coloured diamonds on the radar; open the city map to see everyone across town.' }),
      facts([['Your name', player], ['Players', players], ['Save', 'Cloud save']]),
      h('div', { class: 'gta-panel-actions' },
        h('button', { class: 'btn', type: 'button', text: 'City map', onclick: () => this.emit('city-map') }),
        h('button', { class: 'btn', type: 'button', text: 'Town guide & jobs', onclick: () => this.emit('town-guide') })));
    const panels = [mapPanel, playPanel, settingsPanel, controlsPanel, gamePanel, onlinePanel];
    const tabDefs = [['map', 'Map'], ['play', 'Play'], ['settings', 'Settings'], ['controls', 'Controls'], ['game', 'Game'], ['online', 'Online']];
    const content = h('div', { class: 'gta-pause-content' }, ...panels);
    const select = (key) => {
      panels.forEach((p) => { p.hidden = p.dataset.gtaPanel !== key; });
      content.scrollTop = 0;
      for (const button of tabs.children) {
        const on = button.dataset.gtaTab === key;
        button.setAttribute('aria-selected', String(on));
        button.tabIndex = on ? 0 : -1; // one stop for the Tab key; the arrows move between the tabs
        button.classList.toggle('on', on);
      }
    };
    /** Step to the next (+1) or previous tab: the arrows on the tabs, Q and E anywhere, a controller's bumpers. */
    const turn = (step) => {
      const i = tabDefs.findIndex(([key]) => !panels.find((p) => p.dataset.gtaPanel === key).hidden);
      const [key] = tabDefs[(i + step + tabDefs.length) % tabDefs.length];
      select(key);
      tabs.querySelector(`[data-gta-tab=${key}]`).focus({ preventScroll: true });
    };
    const tabs = h('div', { class: 'gta-tabs', role: 'tablist', 'aria-label': 'Pause menu sections', onkeydown: (e) => {
      const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (!step) return;
      e.preventDefault();
      turn(step);
    } }, tabDefs.map(([key, text]) => h('button', { type: 'button', role: 'tab', id: `gta-tab-${key}`, 'aria-controls': `gta-panel-${key}`, 'data-gta-tab': key, text, onclick: () => select(key) })));
    select('map');
    // The map on the right is there on every tab.
    const map = h('canvas', { class: 'gta-map', role: 'img', 'aria-label': 'Nearby streets and your position, north up' });
    const mapAside = h('aside', { class: 'gta-pause-map', 'aria-label': 'Map' },
      h('div', { class: 'gta-map-top' }, h('span', { text: 'Chillicothe, Missouri' }), h('i', { text: 'N', 'aria-label': 'North is up' })),
      map);
    const now = new Date();
    const timeText = `${now.toLocaleDateString('en-US', { weekday: 'long' }).toUpperCase()} ${now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false })}`;
    const cashText = this.cashValue?.textContent || '$0';
    const header = h('header', { class: 'gta-pause-head' },
      h('div', { class: 'gta-pause-brand' },
        h('h1', { text: 'CTA' }),
        h('p', { text: 'Chillicothe · Livingston County' })),
      h('div', { class: 'gta-profile' },
        h('div', { class: 'gta-profile-copy' },
          h('strong', { text: player }),
          h('span', { text: timeText }),
          h('b', { text: cashText })),
        h('i', { class: 'gta-profile-face', 'aria-hidden': 'true', text: [...player][0].toUpperCase() })));
    const keys = { keys: [['Esc', 'Back'], ['Enter', 'Select'], ['Q', ''], ['E', 'Tabs']], pad: [['B', 'Back'], ['A', 'Select'], ['LB', ''], ['RB', 'Tabs']] }[device === 'pad' ? 'pad' : 'keys'];
    const footer = h('footer', { class: 'gta-pause-foot' },
      h('div', { class: 'gta-foot-links' },
        respawn(),
        jobActive ? h('button', { class: 'btn', type: 'button', text: 'Abandon First Tee Favor', onclick: () => this.emit('abandon-job') }) : null),
      device === 'touch' ? null : h('div', { class: 'gta-foot-keys', 'aria-hidden': 'true' }, keys.map(([key, text]) => h('span', {}, h('kbd', { text: key }), text))));
    this.open(h('div', { class: 'gta-pause', role: 'dialog', 'aria-label': 'Pause menu', onkeydown: (e) => {
      if ((e.code !== 'KeyQ' && e.code !== 'KeyE') || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.target.matches('select, input, textarea')) return;
      e.preventDefault();
      turn(e.code === 'KeyE' ? 1 : -1);
    } },
      header, tabs, h('div', { class: 'gta-pause-body' }, content, mapAside), footer));
    this.turnTab = turn;
    this.overlay.classList.add('gta-pause-open');
    this.watchMap(map, () => drawMenuMap(map, this.worldMap, this.course, { position, heading, job, labels: this.mapLabels, grey: true }));
  }

  showGolf({ courseId, course, device, friends = false, practice = [], onPractice }) {
    let count = course.singleLoop ? 18 : 9;
    const { header, map } = mapHeader(course.name ?? 'Chillicothe Country Club', 'Play a round', 'Course map with the selected holes highlighted');
    const summary = h('p', { class: 'round-facts', role: 'status' });
    const choices = h('div', { class: 'round-length', role: 'group', 'aria-label': 'Round length' });
    let teeId = course.defaultTee;
    const teeChoices = course.singleLoop && course.teeSets?.length > 1 ? h('div', { class: 'golf-tee choice-strip', role: 'group', 'aria-label': 'Tee set' },
      ...course.teeSets.map(set => h('button', { type: 'button', 'data-tee': set.id, onclick: () => {
        teeId = set.id;
        setRound(count);
      } }, h('span', { class: 'golf-tee-dot', style: `background-color:${set.color}`, 'aria-hidden': 'true' }), set.name))) : null;
    const guestNames = Array.from({ length: 3 }, (_, i) => h('input', {
      class: 'field', type: 'text', maxlength: 16, placeholder: `Player ${i + 2}`,
      'aria-label': `Player ${i + 2} name`, hidden: true, disabled: true,
    }));
    const localCount = h('select', { class: 'field', 'aria-label': 'Golfers on this device', onchange: () => {
      guestNames.forEach((input, i) => { input.hidden = input.disabled = i >= Number(localCount.value) - 1; });
    } }, ...[1, 2, 3, 4].map(n => h('option', { value: n, text: String(n) })));
    const start = () => {
      const guests = guestNames.slice(0, Number(localCount.value) - 1).map((input, i) => input.value.trim() || `Player ${i + 2}`);
      this.emit('golf', { holes: count, guests, courseId, teeId });
    };
    let tees;
    const draw = () => drawMenuMap(map, this.worldMap, this.course, { holes: tees, courseHoles: course.holes });
    const setRound = n => {
      count = n;
      tees = holeList(course, n, teeId);
      summary.textContent = `Par ${tees.reduce((sum, t) => sum + t.par, 0)} · ${tees.reduce((sum, t) => sum + t.yards, 0).toLocaleString('en-US')} yd`;
      for (const b of choices.children) b.setAttribute('aria-pressed', String(Number(b.dataset.holes) === n));
      if (teeChoices) for (const b of teeChoices.children) b.setAttribute('aria-pressed', String(b.dataset.tee === teeId));
      if (map.isConnected) draw();
    };
    for (const n of [3, 9, 18]) choices.append(h('button', { class: 'btn', type: 'button', 'data-holes': n,
      'aria-label': n + ' holes', onclick: () => setRound(n) }, h('strong', { text: String(n) }), h('span', { text: 'holes' })));
    setRound(count);
    const hint = device === 'touch' ? 'Drag to aim. Tap Swing, set the power, then strike.'
      : device === 'pad' ? 'Aim with the left stick. Press A to swing, set the power, then strike.'
      : 'Aim with the left and right arrows. Press Space to swing, set the power, then strike.';
    this.open(header, h('div', { class: 'menu-body' }, choices, teeChoices,
      summary, h('p', { class: 'round-hint', text: hint }),
      h('div', { class: 'golf-local' }, h('label', {}, 'Golfers on this device', localCount), h('div', { class: 'golf-local-names' }, ...guestNames)),
      h('div', { class: 'menu-actions' },
        h('button', { class: 'btn primary', type: 'button', text: 'Tee off', onclick: start }),
        ...practice.map(facility => h('button', { class:'btn', type:'button',
          text: facility.kind === 'putting' ? 'Putting green' : 'Driving range', onclick: () => onPractice(facility) })),
        ...(friends ? [h('button', { class: 'btn', type: 'button', text: 'Play with friends',
          onclick: () => this.emit('golf-friends', { holes: count, courseId, teeId }) })] : []),
        h('button', { class: 'btn ghost', type: 'button', text: 'Not now', onclick: () => this.emit('resume') }))));
    this.watchMap(map, draw);
  }

  showPractice({ kind, title, stations }, start, back = () => this.emit('resume')) {
    const target = kind === 'range' ? h('select', { class: 'field', 'aria-label': 'Range target' }) : null;
    const station = h('select', { class: 'field', 'aria-label': 'Practice station', onchange: () => refreshTargets() },
      stations.map(({ name }, i) => h('option', { value: i, text: name })));
    const refreshTargets = () => target?.replaceChildren(...stations[Number(station.value)].shots.map(({ target: distance }, i) =>
      h('option', { value: i, text: `${distance} flag` })));
    refreshTargets();
    this.open(h('h1', { class: 'title small', text: title }),
      h('div', { class: 'golf-local' }, h('label', {}, 'Station', station), target ? h('label', {}, 'Target', target) : null),
      h('div', { class: 'menu-actions' },
        h('button', { class: 'btn primary', type: 'button', text: 'Start practice', 'data-practice': true,
          onclick: () => start(stations[Number(station.value)].shots[Number(target?.value ?? 0)]) }),
        h('button', { class: 'btn ghost', type: 'button', text: 'Back', onclick: back })));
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
.rh-wslots { min-height: 26px; padding: 3px 6px; border: 1px solid #857653; border-radius: 4px; background: #302a1d; color: #fbdfad; font: 650 10px var(--mono); pointer-events: auto; cursor: pointer; }
.rh-wslots:hover,.rh-wslots:focus-visible { border-color: #ffe0a4; background: #53452b; }
body.touch .rh-wslots { display: none; }
.rh-sheet:has(.rh-equipment) { max-width: 430px; }
.rh-equipment-head { display: flex; justify-content: space-between; align-items: center; gap: 10px; margin-bottom: 14px; }
.rh-equipment-head .title { margin: 0; }
.rh-equipment-note { margin: 0 0 10px; color: #e8ce9e; font-size: 13px; }
.rh-equipment-grid { display: grid; grid-template-columns: repeat(2, minmax(0,1fr)); gap: 8px; }
.rh-equipment-slot { display: flex; align-items: center; gap: 10px; min-height: 58px; padding: 8px 10px; color: #f7eece; text-align: left; border: 1px solid #656753; border-radius: 5px; background: #2d3328; cursor: pointer; }
.rh-equipment-slot small,.rh-equipment-slot strong { display: block; }
.rh-equipment-slot small { margin-top: 2px; font-size: 11px; color: #c5c8b3; }
.rh-equipment-slot kbd { display: grid; place-items: center; flex: none; width: 25px; height: 25px; border: 1px solid #88816b; border-radius: 4px; font: 700 12px var(--mono); }
.rh-equipment-slot:is(:hover,:focus-visible,[aria-pressed=true]):not(:disabled) { border-color: #efc779; background: #494530; }
.rh-equipment-slot:disabled { opacity: .52; cursor: default; }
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
.rh-job-meter:not([hidden]) { display: grid; grid-template-columns: auto minmax(36px, 1fr); align-items: center; gap: 9px; margin-top: 7px;
  color: #e4ece8; font: 650 11px/1.3 var(--sans); }
.rh-job-meter progress { width: 100%; height: 7px; accent-color: var(--job-accent, #8cdece); }
.rh-job-meter[data-tone=behind] progress { accent-color: #f3a681; }
.rh-nav { display: grid; grid-template-columns: 18px minmax(0,1fr) auto; align-items: center; gap: 7px; margin-top: 5px; }
.rh-nav-arrow { color: #f7cf78; font: 750 21px/1 system-ui, sans-serif; text-align: center; }
.rh-nav-text { color: #f9f6ee; font: 600 13px/1.25 var(--sans); overflow-wrap: anywhere; }
.rh-nav-distance { color: #ffdc9d; background: #ffdc9d1a; padding: 3px 6px; border-radius: 5px; font: 750 11px/1.2 var(--mono); white-space: nowrap; font-variant-numeric: tabular-nums; }
.rh-nav-distance:empty { display: none; }
.rh-nav-distance.near { background: #ffdc9d; color: #162923; }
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
.rh-cross.blocked i { background: #ff5a6a; opacity: .7; }
.rh-hurt { position: absolute; inset: 0; opacity: 0; pointer-events: none;
  background: radial-gradient(ellipse 76% 76% at var(--x,50%) var(--y,50%), transparent 51%, #9f1a1830 76%, #b0211bc9 105%, #58100e 124%); }
.rh-hitmark { position: absolute; left: 50%; top: 50%; width: 0; height: 0; pointer-events: none; opacity: 0; }
.rh-hitmark i { position: absolute; width: 10px; height: 2px; background: #fff; box-shadow: 0 0 2px #000; left: -5px; top: -1px; }
.rh-hitmark i:nth-child(1) { transform: rotate(45deg) translateX(9px); } .rh-hitmark i:nth-child(2) { transform: rotate(135deg) translateX(9px); }
.rh-hitmark i:nth-child(3) { transform: rotate(225deg) translateX(9px); } .rh-hitmark i:nth-child(4) { transform: rotate(315deg) translateX(9px); }
.rh-hitmark.kill i { background: #ff5a6a; }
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
