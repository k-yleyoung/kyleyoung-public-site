// The heads-up display and menus, as plain DOM. No game logic lives here.
import { CLEAN_STRIKE_MS } from './swing-meter.js';
import { presentSheet, dismissSheet } from './hud-dialog.js';
import { pointInPolygon } from './world.js';

/** Create an element. Text is always set as text, never as HTML. */
function h(tag, props = {}, ...children) {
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

const meterX = (power) => `${100 * power / 1.1}%`;
const signed = (n) => (n === 0 ? 'E' : n > 0 ? `+${n}` : `${n}`);

export class Hud {
  constructor(root, input) {
    this.root = root;
    this.input = input;
    this.handlers = new Map();
    this.build();
  }

  on(name, fn) {
    if (!this.handlers.has(name)) this.handlers.set(name, new Set());
    this.handlers.get(name).add(fn);
  }

  emit(name, value) {
    for (const fn of this.handlers.get(name) ?? []) fn(value);
  }

  button(label, event, cls = '', value) {
    return h('button', { class: `btn ${cls}`, type: 'button', text: label, onclick: (e) => { if (e.detail > 0) e.currentTarget.blur(); this.emit(event, value); } });
  }

  build() {
    const r = this.root;
    // --- top left: hole ---
    this.holeLabel = h('span', { class: 'eyebrow', text: 'Hole' });
    this.holeNo = h('strong', { class: 'hole-no', text: '1' });
    this.holeMeta = h('strong', { class: 'hole-meta' });
    this.teeMeta = h('span', { class: 'tee-meta' });
    this.strokes = h('span', { class: 'strokes' });
    this.windArrow = h('span', { class: 'wind-arrow', 'aria-hidden': 'true', text: '↑' });
    this.windText = h('span', { class: 'wind-text', text: 'Calm' });
    this.holePanel = h('div', { class: 'panel hole-panel' },
      h('div', { class: 'hole-row' },
        h('div', { class: 'hole-id' }, this.holeLabel, this.holeNo),
        h('div', { class: 'hole-facts' }, this.holeMeta, this.teeMeta)),
      h('div', { class: 'hole-status' }, this.strokes, h('span', { class: 'wind', title: 'Wind direction and speed' }, this.windArrow, this.windText)));
    this.shotFeedback = h('div', { class: 'panel shot-feedback', role: 'status', 'aria-atomic': 'true' });
    const holeStack = h('div', { class: 'hole-stack' }, this.holePanel, this.shotFeedback);
    this.players = h('div', { class: 'players' });
    this.cityPlayers = h('div', { class: 'panel city-players', hidden: true, role: 'status' });
    this.playerPanel = h('div', { class: 'panel players-panel' }, this.players);
    this.map = h('canvas', { width: 360, height: 480, 'aria-hidden': 'true' });
    this.mapButton = h('button', { class: 'minimap', type: 'button', 'aria-label': 'Expand hole map', 'aria-expanded': 'false',
      onclick: () => this.toggleMap() }, this.map);
    this.cardButton = this.button('Scorecard', 'card', 'small');
    this.topRight = h('div', { class: 'top-right' },
      h('div', { class: 'icon-row' }, this.cardButton, this.button('Menu', 'menu', 'small')),
      this.cityPlayers, this.playerPanel, this.mapButton);
    // --- prompts and toasts ---
    this.prompt = h('div', { class: 'prompt' });
    this.toasts = h('div', { class: 'toasts', 'aria-live': 'polite' });
    // --- driving controls ---
    this.driveInfo = h('div', { class: 'chip', text: '' });
    this.playBtn = this.button('Play shot', 'playShot', 'primary');
    this.autoBtn = this.button('Auto-drive', 'auto');
    this.driveBar = h('div', { class: 'bar-row drive' }, this.driveInfo, this.autoBtn, this.button('Reset cart', 'resetCart', 'ghost'), this.playBtn);
    this.stick = h('div', { class: 'stick', 'aria-label': 'Steering' }, h('div', { class: 'stick-nub' }));
    const pedal = (label, key) => {
      const b = h('button', { class: `pedal pedal-${key}`, type: 'button', text: label });
      const set = (v) => (e) => { e.preventDefault(); this.input.pedal[key] = v; };
      b.addEventListener('pointerdown', set(true));
      for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(ev, set(false));
      return b;
    };
    this.pedals = h('div', { class: 'pedals' }, pedal('Rev', 'back'), pedal('Brake', 'brake'), pedal('Go', 'go'));
    this.bindStick();
    // --- shot controls ---
    this.clubName = h('span', { class: 'club-name' });
    this.clubCarry = h('span', { class: 'club-carry' });
    this.shotChips = h('div', { class: 'chips' });
    this.meterFill = h('div', { class: 'meter-fill' });
    this.meterTarget = h('div', { class: 'meter-target' });
    this.meterCursor = h('div', { class: 'meter-cursor' });
    this.meterZone = h('div', { class: 'meter-zone' });
    this.meterHint = h('span');
    this.meterNumber = h('span');
    this.meterEl = h('div', { class: 'meter', role: 'img', 'aria-label': 'Swing power' },
      this.meterZone, h('div', { class: 'meter-zero' }), h('div', { class: 'meter-full' }),
      this.meterFill, this.meterTarget, this.meterCursor);
    this.meterEl.querySelector('.meter-full').style.left = meterX(1);
    this.swingBtn = h('button', { type: 'button', class: 'btn primary swing', text: 'Swing' });
    this.swingBtn.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || !e.isPrimary) return;
      e.preventDefault();
      this.emit('swing', e.timeStamp);
    });
    this.swingBtn.addEventListener('click', (e) => {
      if (e.detail === 0) this.emit('swing', e.timeStamp);
    });
    this.previousClub = this.button('‹', 'clubPrev', 'club-step');
    this.nextClub = this.button('›', 'clubNext', 'club-step');
    this.previousClub.setAttribute('aria-label', 'Previous club');
    this.nextClub.setAttribute('aria-label', 'Next club');
    this.returnButton = this.button('Cart', 'cancel', 'small');
    this.shotBar = h('div', { class: 'shot', role: 'group', 'aria-label': 'Shot controls' },
      h('div', { class: 'club-row' },
        h('div', { class: 'club-picker' }, this.previousClub, h('div', { class: 'club' }, this.clubName, this.clubCarry), this.nextClub),
        h('div', { class: 'shot-tools' }, this.button('View', 'view', 'small'), this.returnButton)),
      this.shotChips,
      h('div', { class: 'swing-field' },
        h('div', { class: 'swing-readout' }, this.meterHint, this.meterNumber),
        h('div', { class: 'meter-row' }, this.meterEl, this.swingBtn)));
    // --- overlay ---
    this.overlay = h('div', { class: 'overlay', hidden: true });
    r.append(h('div', { class: 'golf-top' }, holeStack, this.topRight),
      this.prompt, this.toasts, this.driveBar, this.shotBar, this.stick, this.pedals, this.overlay);
    this.setMode('none');
  }

  bindStick() {
    const nub = this.stick.firstChild;
    let id = null;
    const move = (e) => {
      const b = this.stick.getBoundingClientRect();
      let x = ((e.clientX - b.left) / b.width) * 2 - 1;
      let y = ((e.clientY - b.top) / b.height) * 2 - 1;
      const l = Math.hypot(x, y);
      if (l > 1) { x /= l; y /= l; }
      this.input.stick = { x, y, active: true };
      nub.style.transform = `translate(${x * 34}px, ${y * 34}px)`;
    };
    this.stick.addEventListener('pointerdown', (e) => { id = e.pointerId; this.stick.setPointerCapture(id); move(e); });
    this.stick.addEventListener('pointermove', (e) => { if (e.pointerId === id) move(e); });
    const up = (e) => {
      if (e.pointerId !== id) return;
      id = null;
      this.input.stick = { x: 0, y: 0, active: false };
      nub.style.transform = '';
    };
    this.stick.addEventListener('pointerup', up);
    this.stick.addEventListener('pointercancel', up);
  }

  /** 'none' | 'cart' | 'address' | 'flight' | 'wait' */
  setMode(mode) {
    this.mode = mode;
    this.root.dataset.mode = mode;
    const playing = mode !== 'none';
    for (const el of [this.holePanel, this.topRight]) el.hidden = !playing;
    if (!playing) { this.toggleMap(false); this.setShotFeedback(); }
    this.driveBar.hidden = mode !== 'cart';
    this.stick.hidden = this.pedals.hidden = !(mode === 'cart' && this.input.touch);
    this.shotBar.hidden = mode !== 'address';
    if (mode !== 'cart' && mode !== 'address') this.setPrompt('');
  }

  setPrompt(text) {
    if (this.prompt.textContent !== text) this.prompt.textContent = text;
    if (this.prompt.hidden === !!text) this.prompt.hidden = !text;
  }

  toggleMap(expanded = !this.mapButton.classList.contains('big')) {
    this.mapButton.classList.toggle('big', expanded);
    this.mapButton.setAttribute('aria-expanded', String(expanded));
    this.mapButton.setAttribute('aria-label', `${expanded ? 'Collapse' : 'Expand'} ${this.practice ? 'practice' : 'hole'} map`);
  }

  setPractice(practice) {
    this.practice = !!practice;
    this.holeLabel.textContent = practice ? 'Practice' : 'Hole';
    this.holeNo.hidden = this.cardButton.hidden = !!practice;
    this.previousClub.hidden = this.nextClub.hidden = practice?.kind === 'putting';
    this.returnButton.textContent = practice ? 'Leave practice' : 'Cart';
    this.toggleMap(false);
    if (practice) {
      this.holeMeta.textContent = practice.station;
      this.teeMeta.textContent = practice.kind === 'range' ? `${practice.target} flag` : `${practice.target} to the cup`;
      this.setShotFeedback();
    }
  }

  setHole({ n, par, yards, tee, hcp }) {
    this.holeNo.textContent = String(n);
    this.holeMeta.textContent = `Par ${par} · ${yards} yd`;
    this.teeMeta.textContent = `${tee} · Hcp ${hcp}`;
    this.setShotFeedback();
  }

  setStrokes(text) { this.strokes.textContent = text; }

  /** @param angle direction the wind blows towards, relative to the camera (radians, 0 = away from camera) */
  setWind(angle, mph) {
    this.windArrow.style.transform = `rotate(${angle}rad)`;
    this.windArrow.style.opacity = mph < 1 ? 0.25 : 1;
    const text = mph < 1 ? 'Calm' : `${Math.round(mph)} mph`;
    if (text !== this.windText.textContent) this.windText.textContent = text;
  }

  setPlayers(list) {
    this.playerPanel.hidden = list.length <= 1;
    this.players.replaceChildren(...list.map((p) => h('div', { class: `player${p.active ? ' active' : ''}${p.connected === false ? ' away' : ''}` },
      h('span', { class: 'swatch', style: `background:${p.color}` }), h('span', { class: 'pname', text: p.name + (p.me ? ' (you)' : '') }),
      h('span', { class: 'pscore', text: p.status, title: p.thru ? `${signed(p.toPar)} through ${p.thru}` : '' }))));
  }

  setCityPlayers(count) {
    const label = count == null ? '' : `${count} online`;
    if (this.cityPlayers.textContent !== label) this.cityPlayers.textContent = label;
    this.cityPlayers.hidden = count == null;
  }

  setDrive({ distance, canPlay, auto, target, speed = 0 }) {
    const readout = `${Math.round(Math.abs(speed) * 2.237)} mph${speed < -.2 ? ' R' : ''} · ${target} ${distance} yd`;
    if (this.driveInfo.textContent !== readout) this.driveInfo.textContent = readout;
    if (this.playBtn.disabled === canPlay) this.playBtn.disabled = !canPlay;
    this.autoBtn.classList.toggle('on', !!auto);
    const label = auto ? 'Stop auto' : 'Auto-drive';
    if (this.autoBtn.textContent !== label) this.autoBtn.textContent = label;
  }

  setShot({ club, carry, chips }) {
    if (this.clubName.textContent !== club) this.clubName.textContent = club;
    if (this.clubCarry.textContent !== carry) this.clubCarry.textContent = carry;
    if (chips.length === this.lastShotChips?.length && chips.every((chip, i) => chip === this.lastShotChips[i])) return;
    this.shotChips.replaceChildren(...chips.map((c) => h('span', { class: 'chip', text: c })));
    this.lastShotChips = chips;
  }

  setShotFeedback(shot) {
    if (!shot) { this.shotFeedback.replaceChildren(); return; }
    const { player, club, timing, power, measurements, outcome, remaining, tone } = shot;
    const label = [measurements ? 'Last shot' : 'Ball in play', player].filter(Boolean).join(' · ');
    const contact = [timing, Number.isFinite(power) ? `${Math.round(power * 100)}% power` : ''].filter(Boolean).join(' · ');
    const lines = [
      h('div', { class: 'shot-feedback-label', title: label, text: label }),
      h('div', { class: 'shot-feedback-line' }, h('strong', { text: club }),
        contact ? h('span', { class: timing === 'Clean' ? 'good' : '', text: contact }) : null),
      measurements?.length ? h('div', { class: 'shot-feedback-line' }, ...measurements.map(({ label, value }) =>
        h('span', { class: 'shot-feedback-value' }, `${label} `, h('strong', { text: value })))) : null,
      outcome ? h('div', { class: 'shot-feedback-line' }, h('strong', { class: tone, text: outcome }),
        remaining ? h('span', { text: remaining }) : null) : null,
    ];
    this.shotFeedback.replaceChildren(...lines.filter(Boolean));
  }

  /** @param m {phase: 0 idle | 1 power | 2 strike, cursor, power, target} */
  meter(m) {
    const timing = m.phase === 2;
    if (this.meterPhase !== m.phase) {
      this.meterPhase = m.phase;
      this.meterEl.classList.toggle('strike-timing', timing);
      this.meterEl.setAttribute('aria-label', timing ? 'Strike timing, aim for the center' : 'Swing power');
      this.meterHint.textContent = timing ? 'Strike at center' : 'Aim for the gold marker';
      this.swingBtn.textContent = timing ? 'Strike' : m.phase === 1 ? 'Set power' : 'Swing';
      if (timing) this.meterZone.style.width = `${100 * CLEAN_STRIKE_MS / m.beatMs}%`;
    }
    this.meterCursor.hidden = m.phase === 0;
    this.meterCursor.style.left = timing ? `${50 * (m.cursor + 1)}%` : meterX(m.cursor);
    this.meterFill.style.width = meterX(m.phase === 1 ? m.cursor : 0);
    this.meterTarget.hidden = timing || m.target == null;
    if (!timing && m.target != null) this.meterTarget.style.left = meterX(m.target);
    const target = m.target == null ? '' : `Target ${Math.round(100 * m.target)}%`;
    const readout = timing ? `${Math.round(100 * m.power)}% power` :
      m.phase === 1 ? `${Math.round(100 * m.cursor)}% · ${target}` : target;
    if (this.meterNumber.textContent !== readout) this.meterNumber.textContent = readout;
  }

  toast(text, kind = '') {
    if (this.toasts.childElementCount >= 3) this.toasts.firstElementChild.remove();
    const t = h('div', { class: `toast ${kind}`, text });
    this.toasts.append(t);
    setTimeout(() => t.classList.add('gone'), 2600);
    setTimeout(() => t.remove(), 3200);
  }

  clearToasts() { this.toasts.replaceChildren(); }

  // ---------- overlays ----------

  openOverlay(...content) {
    presentSheet(this.overlay, h('div', { class: 'sheet' }, ...content));
  }

  closeOverlay() { dismissSheet(this.overlay); }

  get overlayOpen() { return !this.overlay.hidden; }

  showMenu({ name, room, error, credits }) {
    const nameInput = h('input', { class: 'field', maxlength: 16, value: name, placeholder: 'Your name', 'aria-label': 'Your name', autocomplete: 'off' });
    const codeInput = h('input', { class: 'field code', maxlength: 4, value: room ?? '', placeholder: 'CODE', 'aria-label': 'Room code', autocomplete: 'off', autocapitalize: 'characters' });
    const holes = h('select', { class: 'field', 'aria-label': 'Round length' }, h('option', { value: 9, text: '9 holes' }),
      h('option', { value: 3, text: '3 holes' }), h('option', { value: 18, text: '18 holes (both tee sets)' }));
    const others = [2, 3, 4].map((n) => h('input', { class: 'field', maxlength: 16, placeholder: `Player ${n} (optional)`, 'aria-label': `Player ${n} name`, autocomplete: 'off' }));
    const who = () => nameInput.value.trim() || 'Player';
    const go = (event, extra = {}) => this.emit(event, { name: who(), holes: Number(holes.value), ...extra });
    this.openOverlay(
      h('p', { class: 'eyebrow', text: 'Chillicothe Country Club · Chillicothe, Missouri' }),
      h('h1', { class: 'title' }, 'Golf', h('span', { class: 'dot', text: '.' })),
      h('p', { class: 'lede', text: 'Nine real holes built from survey data. Drive the cart to your ball, then play it.' }),
      error ? h('p', { class: 'error', text: error }) : null,
      h('div', { class: 'form-row' }, nameInput, holes),
      h('div', { class: 'menu-grid' },
        h('section', {}, h('h2', { text: 'Solo' }), h('p', { text: 'Just you and the course.' }), h('button', { class: 'btn primary', type: 'button', text: 'Play', onclick: () => go('playSolo') })),
        h('section', {}, h('h2', { text: 'With friends online' }), h('p', { text: 'Start a room and send the link, or join with a code.' }),
          h('button', { class: 'btn primary', type: 'button', text: 'Create a room', onclick: () => go('createRoom') }),
          h('div', { class: 'join-row' }, codeInput, h('button', { class: 'btn', type: 'button', text: 'Join', onclick: () => go('joinRoom', { code: codeInput.value.trim().toUpperCase() }) }))),
        h('section', {}, h('h2', { text: 'Pass and play' }), h('p', { text: 'Up to four on this device, taking turns.' }), ...others,
          h('button', { class: 'btn', type: 'button', text: 'Play together', onclick: () => go('playLocal', { names: [who(), ...others.map((o) => o.value.trim()).filter(Boolean)] }) }))),
      h('details', { class: 'help' }, h('summary', { text: 'How to play' }),
        h('p', { text: 'Driving: W A S D or the arrow keys (stick and pedals on a phone). Press E or tap Play shot when you reach your ball. G turns auto-drive on.' }),
        h('p', { text: 'Drag or use ← → to aim and ↑ ↓ to change club. Tap Swing or press Space to start. Set power at the gold marker, then strike as the cursor crosses the center. An early strike pushes right and a late strike pulls left.' })),
      h('p', { class: 'credits', text: credits }));
    if (room) codeInput.focus();
  }

  showLobby({ code, link, players, isHost, holes }) {
    const copy = h('button', { class: 'btn', type: 'button', text: 'Copy invite link', onclick: async () => {
      try { await navigator.clipboard.writeText(link); copy.textContent = 'Link copied'; } catch { copy.textContent = link; }
    } });
    const share = navigator.share ? h('button', { class: 'btn', type: 'button', text: 'Share…', onclick: () => navigator.share({ title: 'Golf at Chillicothe Country Club', url: link }).catch(() => {}) }) : null;
    this.openOverlay(
      h('p', { class: 'eyebrow', text: 'Room' }),
      h('h1', { class: 'title code-title', text: code }),
      h('p', { class: 'lede', text: `Send friends the link or the code. ${holes} holes, up to four players.` }),
      h('div', { class: 'form-row' }, copy, share),
      h('div', { class: 'lobby-list' }, ...players.map((p) => h('div', { class: 'player' }, h('span', { class: 'swatch', style: `background:${p.color}` }), h('span', { class: 'pname', text: p.name + (p.me ? ' (you)' : '') }), h('span', { class: 'pscore', text: p.host ? 'Host' : p.connected === false ? 'Away' : '' })))),
      h('div', { class: 'form-row' },
        isHost ? h('button', { class: 'btn primary', type: 'button', text: 'Start the round', onclick: () => this.emit('startRoom') }) : h('p', { class: 'lede', text: 'Waiting for the host to start…' }),
        h('button', { class: 'btn ghost', type: 'button', text: 'Leave', onclick: () => this.emit('leave') })));
  }

  showPause({ quality, sound, skipDrive, online, embedded, practice }) {
    const toggle = (label, key, on) => h('label', { class: 'toggle' }, h('input', { type: 'checkbox', checked: on, onchange: (e) => this.emit('setting', { key, value: e.target.checked }) }), h('span', { text: label }));
    const q = h('select', { class: 'field', 'aria-label': 'Graphics quality', 'aria-describedby': 'golf-quality-hint',
      onchange: (e) => this.emit('setting', { key: 'quality', value: e.target.value }) },
      ...['low', 'medium', 'high'].map((v) => h('option', { value: v, selected: v === quality, text: `Graphics: ${v}` })));
    this.openOverlay(
      h('p', { class: 'eyebrow', text: 'Paused' }), h('h1', { class: 'title small', text: 'Menu' }),
      h('div', { class: 'settings' }, toggle('Sound', 'sound', sound),
        practice ? null : toggle('Skip the drive (jump the cart to my ball)', 'skipDrive', skipDrive), q,
        h('span', { class: 'round-hint', id: 'golf-quality-hint', text: 'Applies the next time the city loads.' })),
      h('div', { class: 'form-row' }, h('button', { class: 'btn primary', type: 'button', text: practice ? 'Back to practice' : 'Back to the round',
        onclick: () => this.emit('resume') }),
        h('button', { class: 'btn ghost', type: 'button',
          text: practice ? 'Leave practice' : embedded ? 'Leave round' : online ? 'Leave the room' : 'End the round',
          onclick: () => this.emit('leave') })),
      h('p', { class: 'menu-foot' }, h('a', { href: '/golf/feedback.html', target: '_blank', rel: 'noopener', text: 'Send feedback' })));
  }

  /** @param table {holes: [{n, par}], rows: [{name, color, scores: (number|null)[], total, toPar}]} */
  showCard(table, { title = 'Scorecard', action, courseName = 'Chillicothe Country Club' } = {}) {
    const halves = [];
    for (let i = 0; i < table.holes.length; i += 9) halves.push([i, Math.min(i + 9, table.holes.length)]);
    const mark = (s, par) => (s == null ? '' : s <= par - 2 ? 'eagle' : s === par - 1 ? 'birdie' : s === par ? '' : s === par + 1 ? 'bogey' : 'double');
    const tables = halves.map(([a, b]) => h('table', { class: 'card', 'aria-label': `Holes ${a + 1} through ${b}` },
      h('thead', {}, h('tr', {}, h('th', { text: 'Hole' }), ...table.holes.slice(a, b).map((x, i) => h('th', { scope: 'col', 'aria-current': a + i === table.current ? 'step' : null, text: String(x.n) })), h('th', { text: a === 0 ? 'Out' : 'In' })),
        h('tr', { class: 'par' }, h('th', { text: 'Par' }), ...table.holes.slice(a, b).map((x) => h('td', { text: String(x.par) })), h('td', { text: String(table.holes.slice(a, b).reduce((s, x) => s + x.par, 0)) }))),
      h('tbody', {}, ...table.rows.map((row) => h('tr', {}, h('th', {}, h('span', { class: 'swatch', style: `background:${row.color}` }), row.name),
        ...row.scores.slice(a, b).map((s, i) => h('td', { class: mark(s, table.holes[a + i].par), text: s == null ? '' : String(s) })),
        h('td', { class: 'sum', text: String(row.scores.slice(a, b).reduce((s, x) => s + (x ?? 0), 0) || '') }))))));
    this.openOverlay(
      h('p', { class: 'eyebrow', text: courseName }), h('h1', { class: 'title small', text: title }),
      h('div', { class: 'card-wrap' }, ...tables),
      h('div', { class: 'totals' }, ...table.rows.map((row) => h('div', { class: 'player' }, h('span', { class: 'swatch', style: `background:${row.color}` }), h('span', { class: 'pname', text: row.name }), h('span', { class: 'pscore', text: row.total ? `${row.total} (${signed(row.toPar)})` : '–' })))),
      h('div', { class: 'form-row' }, action ? h('button', { class: 'btn primary', type: 'button', text: action.label, onclick: () => this.emit(action.event) }) : null,
        h('button', { class: 'btn', type: 'button', text: 'Close', onclick: () => this.emit('closeCard') })));
  }

  // ---------- minimap ----------

  /**
   * @param course parsed course.json
   * @param view {from: [x,z], to: [x,z]} the line the map is oriented along (tee to green, drawn bottom to top)
   * @param marks [{pos: [x,z], color, kind: 'ball'|'cart'|'pin'|'tee'}]
   */
  drawMap(course, view, marks, aim, route = null) {
    const c = this.map;
    const ctx = c.getContext('2d');
    const W = c.width;
    const H = c.height;
    const dx = view.to[0] - view.from[0];
    const dz = view.to[1] - view.from[1];
    const len = Math.hypot(dx, dz) || 1;
    const ux = dx / len;
    const uz = dz / len;
    const span = Math.max(len + 90, 150);
    const scale = Math.min(H / span, W / (span * 0.72));
    const mx = (view.from[0] + view.to[0]) / 2;
    const mz = (view.from[1] + view.to[1]) / 2;
    const P = (p) => {
      const rx = p[0] - mx;
      const rz = p[1] - mz;
      const along = rx * ux + rz * uz;
      const across = rx * -uz + rz * ux;
      return [W / 2 + across * scale, H / 2 - along * scale];
    };
    const viewKey = `${W}/${H}/${view.from.join(',')}/${view.to.join(',')}`;
    const base = this.holeMapBase ??= document.createElement('canvas');
    if (this.holeMapCourse !== course || this.holeMapView !== viewKey) {
      base.width = W;
      base.height = H;
      const ground = base.getContext('2d');
      ground.fillStyle = '#3d5c2c';
      ground.fillRect(0, 0, W, H);
      const fill = (polys, color) => {
        ground.fillStyle = color;
        for (const poly of polys) {
          ground.beginPath();
          poly.forEach((p, i) => { const [x, y] = P(p); if (i) ground.lineTo(x, y); else ground.moveTo(x, y); });
          ground.closePath();
          ground.fill();
        }
      };
      const f = course.features;
      fill([course.boundary], '#4d7334');
      fill(f.fairway, '#6fa348');
      fill(f.tee, '#86b85a');
      fill(f.fringe, '#7db152');
      fill(f.green, '#9bd06a');
      fill(f.bunker, '#eadfae');
      fill(f.water, '#2d5f86');
      ground.strokeStyle = 'rgba(214,208,190,.75)';
      ground.lineWidth = Math.max(1, 2.2 * scale);
      for (const line of f.path) {
        ground.beginPath();
        line.forEach((p, i) => { const [x, y] = P(p); if (i) ground.lineTo(x, y); else ground.moveTo(x, y); });
        ground.stroke();
      }
      this.holeMapCourse = course;
      this.holeMapView = viewKey;
    }
    ctx.drawImage(base, 0, 0);
    if (route?.length > 1) {
      ctx.beginPath();
      route.forEach((point, i) => { const [x,y] = P(point); if (i) ctx.lineTo(x,y); else ctx.moveTo(x,y); });
      ctx.lineJoin = ctx.lineCap = 'round';
      ctx.lineWidth = 5; ctx.strokeStyle = '#263c32'; ctx.stroke();
      ctx.lineWidth = 2.6; ctx.strokeStyle = '#ffd384'; ctx.stroke();
    }
    if (aim) {
      ctx.strokeStyle = 'rgba(255,227,107,.9)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.moveTo(...P(aim.from));
      ctx.lineTo(...P(aim.to));
      ctx.stroke();
      ctx.setLineDash([]);
    }
    for (const m of marks) {
      const [x, y] = P(m.pos);
      ctx.fillStyle = m.color;
      ctx.strokeStyle = '#0d0f12';
      ctx.lineWidth = 2;
      if (m.kind === 'pin') {
        ctx.fillStyle = '#fff';
        ctx.fillRect(x - 1, y - 16, 2, 16);
        ctx.fillStyle = '#e23a3a';
        ctx.beginPath(); ctx.moveTo(x + 1, y - 16); ctx.lineTo(x + 12, y - 12); ctx.lineTo(x + 1, y - 8); ctx.fill();
      } else if (m.kind === 'cart') {
        ctx.fillRect(x - 5, y - 5, 10, 10);
        ctx.strokeRect(x - 5, y - 5, 10, 10);
      } else {
        ctx.beginPath(); ctx.arc(x, y, m.kind === 'tee' ? 4 : 6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
    }
  }
}

export { pointInPolygon };
