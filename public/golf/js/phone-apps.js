// The phone's own apps: Messages, Phone (calls, 911, the mechanic and his valet, a cab), Contacts, Maps, Camera,
// Radio, Stocks, Clock and Settings (with the online save's private key). Each builder returns a page element;
// phone-system.js owns the stack and the rules.
import { h } from './hud-roam.js';
import { money, threads, taxiFare, PHOTO_LIMIT } from './phone-core.js';
import { glyph } from './phone-view.js';
import { RINGTONE_NAMES } from './phone-audio.js';
import { PROGRAMS } from './town-radio.js';
import { canTuneRadio } from './town-tape.js';
import { MAP_PX } from './roam-map.js';
import { SAVE_API, saveCode, makeKey, loadCode, newAccount, repairSave, saveStatus } from './cloud-save.js';
import { browserProgress, localPaymentPending, progressLocks, settledProgressStatus } from './progress-session.js';
import { PRESETS, POPULAR, RANGES, UNREACHABLE, loadPortfolio, quote, search, summary, move } from './phone-stocks.js';

const btn = (cls, text, onclick, extra = {}) => h('button', { type: 'button', class: cls, tabindex: -1, text, onclick, ...extra });
const initials = (name) => name.replace(/[^A-Za-z0-9 ]/g, '').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '#';

/** Standard app chrome: a navigation bar with a back button and a scrolling body. */
export function appPage(ph, title, children, { large = false, dark = false, right = null, back = 'Back' } = {}) {
  const bar = h('div', { class: 'ph-appbar' + (large ? ' ph-large' : '') },
    back && !large ? btn('ph-backbtn', back, () => ph.back()) : null, h('h2', { text: title }), right);
  return h('div', { class: dark ? 'ph-dark' : '' }, bar, h('div', { class: 'ph-body' }, children));
}

const row = ({ avatar, title, sub, meta, chevron = true, onclick, primary, dot, extra }) => h('button', { type: 'button', class: 'ph-row', tabindex: -1, onclick, 'data-primary': primary ? '' : null },
  avatar, h('span', { class: 'ph-grow' }, h('strong', { text: title }), sub ? h('small', { text: sub }) : null),
  dot ? h('i', { class: 'ph-badge', text: String(dot), style: 'position:static' }) : null,
  meta ? h('span', { class: 'ph-meta', text: meta }) : null, extra ?? null, chevron ? h('i', { class: 'ph-chev' }) : null);

const avatar = (name, colour) => {
  const a = h('span', { class: 'ph-avatar', text: initials(name) });
  if (colour) a.style.background = colour;
  return a;
};
const CONTACT_COLOURS = { '911': 'linear-gradient(#ff6b5f,#d1281c)', mechanic: 'linear-gradient(#7aa0c8,#3c5f86)', taxi: 'linear-gradient(#ffd45e,#d99a12)',
  dealer: 'linear-gradient(#f28a3d,#c4521a)', realty: 'linear-gradient(#2c7a6f,#1f5f56)', bank: 'linear-gradient(#3d5aa8,#17223f)' };
export const contactAvatar = (c) => {
  const a = avatar(c.name.replace('Mechanic · ', ''), CONTACT_COLOURS[c.id]);
  if (c.id === '911') { a.textContent = '911'; a.style.fontSize = '0.8em'; }
  return a;
};

// ---------- Messages ----------

export function messagesPage(ph) {
  const list = threads(ph.messages);
  const rows = list.map((t) => row({ avatar: avatar(t.from, ph.colourFor(t.from)), title: t.from, sub: t.last.text, meta: t.last.at, dot: t.unread || null,
    onclick: () => ph.push(() => threadPage(ph, t.from)) }));
  return appPage(ph, 'Messages', [...friendsSection(ph), h('p', { class: 'ph-label', text: 'Texts' }),
    h('div', { class: 'ph-section' }, rows.length ? rows : h('p', { class: 'ph-note', text: 'No messages yet.' }))], { large: true });
}

/**
 * Players in this game: chats over the multiplayer social channel (player-social.js, the server relays them;
 * the phone keeps no copy). Conversations first, then everyone else online.
 */
function friendsSection(ph) {
  const social = ph.social();
  if (!social) return [];
  if (!social.online) {
    return [h('p', { class: 'ph-label', text: 'Players' }), h('p', { class: 'ph-note', text: 'Join a multiplayer game to text other players. Open Social with O.' })];
  }
  const seen = new Set();
  const rows = [];
  for (const c of social.conversations()) {
    seen.add(c.id);
    const last = social.messages(c.id).at(-1);
    rows.push(row({ avatar: avatar(c.name, ph.colourFor(c.name)), title: c.name, sub: last ? (last.mine ? 'You: ' : '') + last.text : (c.connected ? 'Online' : 'Offline'),
      meta: c.connected ? '● online' : '', dot: c.unread || null, onclick: () => ph.push(() => friendPage(ph, c.id), 'friend') }));
  }
  for (const p of social.players()) {
    if (p.me || seen.has(p.id) || !p.connected) continue;
    rows.push(row({ avatar: avatar(p.name, ph.colourFor(p.name)), title: p.name, sub: 'Online now · say hello', meta: '● online',
      onclick: () => ph.push(() => friendPage(ph, p.id), 'friend') }));
  }
  // Players can leave and be replaced by someone with the same display name.
  for (const button of rows) button.dataset.playerRow = '1';
  return [h('p', { class: 'ph-label', text: 'Players' }),
    h('div', { class: 'ph-section' }, rows.length ? rows : h('p', { class: 'ph-note', text: 'Nobody else is online in this game right now.' }))];
}

/** A chat with another player: their messages, yours, and a box to type in. */
export function friendPage(ph, id) {
  const social = ph.social();
  const name = () => social?.players().find((p) => p.id === id)?.name ?? social?.conversations().find((c) => c.id === id)?.name ?? 'Player';
  social?.open(id);
  ph.friendThread = id;
  const thread = h('div', { class: 'ph-thread' });
  const draw = () => {
    const list = social?.messages(id) ?? [];
    thread.replaceChildren(...(list.length ? list.map((m) => h('div', { class: 'ph-bubble' + (m.mine ? ' ph-mine' : '') }, m.text))
      : [h('p', { class: 'ph-note', text: 'Messages go to ' + name() + ' while you are both in this game.' })]));
    thread.dataset.count = String(list.length);
    const b = thread.closest('.ph-body');
    if (b) b.scrollTop = b.scrollHeight;
  };
  const input = h('input', { type: 'text', class: 'ph-compose-input', maxlength: 200, placeholder: 'Text message', 'aria-label': 'Message to ' + name(), enterkeyhint: 'send' });
  const status = h('small', { class: 'ph-compose-status', role: 'status' });
  const send = async () => {
    const text = input.value.trim();
    if (!text || !social) return;
    sendBtn.disabled = true;
    status.textContent = 'Sending…';
    const res = await social.dm(id, text).catch(() => ({ ok: false, error: 'Not delivered.' }));
    sendBtn.disabled = false;
    if (res?.ok) { input.value = ''; status.textContent = ''; draw(); }
    else status.textContent = res?.error || 'Not delivered.';
  };
  const sendBtn = h('button', { type: 'button', class: 'ph-compose-send', tabindex: -1, 'aria-label': 'Send', text: '↑', onclick: send });
  input.addEventListener('keydown', (e) => {
    e.stopPropagation(); // typing is not driving: keep keys out of the game
    if (e.key === 'Enter') { e.preventDefault(); send(); }
    if (e.key === 'Escape') { e.preventDefault(); input.blur(); }
  });
  for (const type of ['keyup', 'keypress']) input.addEventListener(type, (e) => e.stopPropagation());
  const compose = h('div', { class: 'ph-compose' }, input, sendBtn);
  ph.onTick = () => { if (thread.dataset.count !== String(social?.messages(id).length ?? 0)) draw(); };
  const page = appPage(ph, name(), [thread, status], { back: 'Messages' });
  page.append(compose);
  requestAnimationFrame(draw);
  return page;
}

export function threadPage(ph, from) {
  const items = [];
  let lastAt = '';
  for (const m of ph.messages) {
    if (m.from !== from) continue;
    if (m.at && m.at !== lastAt) { items.push(h('div', { class: 'ph-stamp', text: m.at })); lastAt = m.at; }
    const act = m.action ? ph.actionButton(m.action) : null;
    items.push(h('div', { class: 'ph-bubble' + (m.mine ? ' ph-mine' : '') }, m.text, act));
    m.read = true;
  }
  ph.saveSoon();
  const page = appPage(ph, from, h('div', { class: 'ph-thread' }, items), { back: 'Messages' });
  requestAnimationFrame(() => { const b = page.querySelector('.ph-body'); if (b) b.scrollTop = b.scrollHeight; });
  return page;
}

// ---------- Phone and contacts ----------

export function phonePage(ph) {
  const rows = ph.contacts().map((c) => row({ avatar: contactAvatar(c), title: c.name, sub: c.number + ' · ' + c.note, chevron: false, onclick: () => ph.call(c.id) }));
  const recent = ph.recents.slice(0, 4).map((r) => row({ avatar: contactAvatar(ph.contacts().find((c) => c.id === r.id) ?? { id: '', name: r.name }), title: r.name,
    sub: r.missed ? 'Missed call' : r.outgoing ? 'Outgoing' : 'Incoming', meta: r.at, chevron: false, onclick: () => ph.call(r.id) }));
  return appPage(ph, 'Phone', [
    recent.length ? h('p', { class: 'ph-label', text: 'Recents' }) : null, recent.length ? h('div', { class: 'ph-section' }, recent) : null,
    h('p', { class: 'ph-label', text: 'Contacts' }), h('div', { class: 'ph-section' }, rows),
    btn('ph-pill ph-wide ph-quiet', 'Keypad', () => ph.push(() => keypadPage(ph), 'keypad')),
  ], { large: true });
}

export function contactsPage(ph) {
  const rows = ph.contacts().map((c) => row({ avatar: contactAvatar(c), title: c.name, sub: c.note, onclick: () => ph.push(() => contactCard(ph, c)) }));
  return appPage(ph, 'Contacts', [h('div', { class: 'ph-section' }, rows)], { large: true });
}

function contactCard(ph, c) {
  const a = contactAvatar(c);
  a.style.cssText += ';width:86px;height:86px;font-size:32px;margin:18px auto 8px';
  return appPage(ph, '', [a, h('h3', { text: c.name, style: 'text-align:center;margin:0;font-size:22px' }),
    h('p', { class: 'ph-note', text: c.note, style: 'text-align:center' }),
    h('div', { class: 'ph-section' }, row({ title: 'mobile', sub: c.number, chevron: false, onclick: () => ph.call(c.id), primary: true })),
    btn('ph-pill ph-wide ph-green', 'Call', () => ph.call(c.id), { 'data-primary': '' }),
    ph.messages.some((m) => m.from === c.name) ? btn('ph-pill ph-wide ph-quiet', 'Messages', () => ph.push(() => threadPage(ph, c.name))) : null,
  ], { back: 'Contacts' });
}

function keypadPage(ph) {
  const dial = h('div', { class: 'ph-dial' });
  let number = '';
  const keys = [['1', ''], ['2', 'ABC'], ['3', 'DEF'], ['4', 'GHI'], ['5', 'JKL'], ['6', 'MNO'], ['7', 'PQRS'], ['8', 'TUV'], ['9', 'WXYZ'], ['*', ''], ['0', '+'], ['#', '']]
    .map(([d, l]) => h('button', { type: 'button', class: 'ph-roundbtn', tabindex: -1, onclick: () => { ph.audio.key(d); number = (number + d).slice(0, 14); dial.textContent = format(number); } },
      h('span', {}, d, l ? h('small', { text: l }) : null)));
  const format = (n) => n.length === 10 ? n.slice(0, 3) + '-' + n.slice(3, 6) + '-' + n.slice(6) : n.length > 7 && !n.includes('*') ? n.slice(0, 3) + '-' + n.slice(3, 6) + '-' + n.slice(6) : n;
  const call = h('button', { type: 'button', class: 'ph-roundbtn ph-answer', tabindex: -1, 'aria-label': 'Call', 'data-primary': '', onclick: () => ph.dial(number) }, glyph('phone'));
  const del = btn('ph-roundbtn', '⌫', () => { number = number.slice(0, -1); dial.textContent = format(number); }, { 'aria-label': 'Delete', style: 'background:none;font-size:22px' });
  ph.keypad = (d) => { if (d === 'Backspace') del.click(); else if (d === 'Enter') call.click(); else keys[d === '*' ? 9 : d === '#' ? 11 : d === '0' ? 10 : Number(d) - 1]?.click(); };
  return h('div', { class: 'ph-call' }, h('p', { text: 'Keypad', style: 'margin-top:-20px' }), dial, h('div', { class: 'ph-keys', style: 'margin-top:0' }, keys),
    h('div', { class: 'ph-callbar', style: 'gap:22px;align-items:center' }, btn('ph-roundbtn', '', () => ph.back(), { style: 'background:none', 'aria-label': 'Back' }), call, del));
}

/**
 * A voice call: ringing, the other side's lines and the player's choices. `script(call)` runs on connect.
 * call.say(text), call.choose([[label, fn, meta?], ...]), call.end(after seconds).
 */
export class Call {
  constructor(ph, contact, { incoming = false, script = null } = {}) {
    this.ph = ph;
    this.contact = contact;
    this.incoming = incoming;
    this.script = script;
    this.state = incoming ? 'ringing' : 'dialing';
    this.timers = [];
    this.started = 0;
    this.status = h('p', { text: incoming ? 'incoming call' : 'calling…' });
    this.lines = h('div', { class: 'ph-lines', 'aria-live': 'polite' });
    this.choices = h('div', { class: 'ph-choices' });
    const face = contactAvatar(contact);
    const endBtn = h('button', { type: 'button', class: 'ph-roundbtn ph-end', tabindex: -1, 'aria-label': incoming ? 'Decline' : 'End call', onclick: () => this.hangup() }, glyph('end'));
    this.bar = h('div', { class: 'ph-callbar' }, endBtn,
      incoming ? h('button', { type: 'button', class: 'ph-roundbtn ph-answer', tabindex: -1, 'aria-label': 'Accept', 'data-primary': '', onclick: () => this.answer() }, glyph('phone')) : null);
    this.el = h('div', { class: 'ph-call' }, face, h('h3', { text: contact.name.replace('Mechanic · ', '') }), this.status, this.lines, this.choices, this.bar);
  }

  begin() {
    const a = this.ph.audio;
    if (this.incoming) { a.ring(this.ph.prefs.ringtone); return; }
    a.ringback();
    this.after(this.contact.id === '911' ? 1.1 : 1.9 + Math.random() * 0.8, () => this.connect());
  }

  answer() {
    if (this.state !== 'ringing') return;
    this.ph.audio.stop();
    this.bar.lastChild?.remove();
    this.connect();
  }

  connect() {
    if (this.state === 'ended') return;
    this.ph.audio.stop();
    this.ph.audio.connected();
    this.state = 'live';
    this.started = performance.now();
    this.ph.hand.setUse('call');
    this.tick();
    this.script?.(this);
  }

  tick() {
    if (this.state !== 'live') return;
    const s = Math.floor((performance.now() - this.started) / 1000);
    const text = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
    if (this.status.textContent !== text) this.status.textContent = text;
    this.ph.view.setLive('● ' + text);
  }

  say(text) {
    if (this.state === 'ended') return;
    this.lines.append(h('div', { class: 'ph-said', text }));
    this.lines.lastChild.scrollIntoView?.({ block: 'nearest' });
  }

  me(text) {
    this.lines.append(h('div', { class: 'ph-said', text: '“' + text + '”', style: 'align-self:flex-end;background:#0a7cff55' }));
  }

  choose(options) {
    this.choices.replaceChildren(...options.map(([label, fn, meta]) => h('button', { type: 'button', tabindex: -1,
      onclick: () => { this.choices.replaceChildren(); this.me(label); fn(); } }, h('span', { text: label }), meta ? h('small', { text: meta }) : null)));
    this.ph.view.setFocus(null);
  }

  after(seconds, fn) {
    this.timers.push(setTimeout(() => { if (this.state !== 'ended') fn(); }, seconds * 1000));
  }

  end(seconds = 0) {
    if (seconds > 0) return this.after(seconds, () => this.end(0));
    this.hangup(true);
  }

  hangup(byThem = false) {
    if (this.state === 'ended') return;
    const missed = this.incoming && this.state === 'ringing';
    this.state = 'ended';
    for (const t of this.timers) clearTimeout(t);
    this.ph.audio.stop();
    this.ph.audio.hangup();
    this.status.textContent = byThem ? 'Call ended' : missed ? 'Declined' : 'Call ended';
    this.ph.callEnded(this, { missed });
  }
}

/** What each contact says. Runs when the call connects. */
export function callScript(ph, id) {
  const r = ph.r;
  if (id === '911') return (call) => {
    call.say('911, what is your emergency?');
    call.choose([
      ['Police', () => {
        // What is happening decides how the police come (police-crime.js CALL_NATURES).
        call.say('Police. What is happening there?');
        call.choose([
          ['Shots fired', () => ph.emergency(call, 'police', 'shots fired')],
          ['A fight', () => ph.emergency(call, 'police', 'fight')],
          ['A car crash', () => ph.emergency(call, 'police', 'crash')],
          ['A suspicious person', () => ph.emergency(call, 'police', 'suspicious person')],
          ['A prowler', () => ph.emergency(call, 'police', 'prowler')],
          ['I just need an officer', () => ph.emergency(call, 'police', 'police')],
        ]);
      }],
      ['Ambulance', () => ph.emergency(call, 'ambulance')],
      ['Fire', () => ph.emergency(call, 'fire')],
      ['Sorry, wrong number', () => { call.say('Okay. Stay safe.'); call.end(1.4); }],
    ]);
  };
  if (id === 'mechanic') return (call) => {
    const cars = ph.homes.cars().filter((c) => c.status === 'garage' || c.status === 'street');
    const tower = ph.valetCars();
    const valet = tower.length ? [['A car from the Dale Drive tower', () => valetMenu(ph, call, tower), tower.length + ' cars']] : [];
    if (!cars.length) {
      call.say(tower.length ? 'Dale here. I don’t have a car of yours on file, but my valet can bring one from the tower on Dale Drive.'
        : 'Dale here. I don’t have a car on file for you. Grand River Autos sells online if you need wheels.');
      call.choose([...valet, ['Open Grand River Autos', () => { call.end(0.6); setTimeout(() => ph.launch('browser', { site: 'autos' }), 700); }], ['Thanks, Dale', () => call.end(0.8)]]);
      return;
    }
    call.say('Dale here. Which car should I bring you?');
    call.choose([...cars.slice(0, 4).map((c) => [c.name, () => ph.deliver(call, c), c.where]), ...valet, ['Never mind', () => { call.say('No problem.'); call.end(1); }]]);
  };
  if (id === 'taxi') return (call) => {
    const reason = ph.taxiReason();
    if (reason) { call.say(reason); call.end(2.4); return; }
    call.say('Grand River Cab. Where are you headed?');
    const options = ph.taxiDestinations().slice(0, 5).map((d) => {
      const fare = taxiFare(Math.hypot(d.pos[0] - r.player.x, d.pos[1] - r.player.z) * 1.3); // the meter, roughly: streets are not straight
      return [d.name, () => ph.taxi(call, d), 'about ' + money(fare)];
    });
    call.choose([...options, ['Never mind', () => { call.say('Have a good one.'); call.end(1); }]]);
  };
  if (id === 'dealer') return (call) => {
    const coming = ph.homes.cars().filter((c) => c.status === 'delivering');
    call.say(coming.length ? 'Grand River Autos. Your ' + coming[0].name + ' is on its way' + (coming[0].eta ? ', about ' + Math.max(1, Math.round(coming[0].eta)) + ' seconds out.' : '.')
      : 'Grand River Autos, thanks for calling. Our whole showroom is online.');
    call.choose([['Browse cars online', () => { call.end(0.5); setTimeout(() => ph.launch('browser', { site: 'autos' }), 600); }], ['Bye', () => call.end(0.8)]]);
  };
  if (id === 'realty') return (call) => {
    call.say('Hearthline Realty. Every listing is on our website, with photos and floor plans.');
    call.choose([['Show me homes', () => { call.end(0.5); setTimeout(() => ph.launch('browser', { site: 'homes' }), 600); }], ['Bye', () => call.end(0.8)]]);
  };
  if (id === 'bank') return (call) => {
    call.say('Bluestem Savings automated service. Your available balance is ' + money(ph.homes.cash()) + '.');
    call.end(3.2);
  };
  if (id.startsWith('rider:') && r.streetJobs?.available) return (call) => r.streetJobs.answer(ph, call, id.slice(6)); // street-riders.js
  return (call) => { call.say('The number you dialed is not in service.'); call.end(2); };
}

/** The tower's cars, four at a time so the call screen keeps its six lines (number keys pick one). */
const VALET_PAGE = 4;
function valetMenu(ph, call, list, start = 0, first = true) {
  if (first) call.say('Which one? They’re all fuelled up.');
  const next = start + VALET_PAGE < list.length ? start + VALET_PAGE : 0;
  call.choose([...list.slice(start, start + VALET_PAGE).map((c) => [c.name, () => ph.valet(call, c)]),
    ...(list.length > VALET_PAGE ? [[next ? 'More cars…' : 'Back to the first cars', () => valetMenu(ph, call, list, next, false), `${Math.floor(start / VALET_PAGE) + 1} of ${Math.ceil(list.length / VALET_PAGE)}`]] : []),
    ['Never mind', () => { call.say('No problem.'); call.end(1); }]]);
}

// ---------- Maps ----------

export function mapsPage(ph) {
  const r = ph.r;
  const canvas = h('canvas', { class: 'ph-mapcanvas', width: 556, height: 560, role: 'img', 'aria-label': 'Map around you' });
  const pins = ph.pins();
  const draw = () => drawPhoneMap(canvas, ph, pins);
  draw();
  let frames = 0;
  ph.onTick = () => { if (++frames % 8 === 0) draw(); };
  const places = ph.mapPlaces();
  const rows = places.map((p) => row({ avatar: avatar(p.icon ?? p.name, p.colour), title: p.name, sub: p.sub, meta: p.metres != null ? distanceText(p.metres) : null, chevron: false,
    onclick: () => { ph.markOnMap(p.pos, p.name, p.id); draw(); } }));
  return appPage(ph, 'Maps', [canvas,
    btn('ph-pill ph-wide', 'Open city map', () => ph.openAtlas(), { 'data-primary': '' }),
    r.town?.waypoint ? btn('ph-pill ph-wide ph-quiet', 'Clear route', () => { ph.clearWaypoint(); draw(); ph.refresh(); }) : null,
    h('p', { class: 'ph-label', text: 'Set a route' }), h('div', { class: 'ph-section' }, rows)], { large: true });
}

const distanceText = (m) => m < 160 ? Math.round(m * 3.28084 / 10) * 10 + ' ft' : (m / 1609.34).toFixed(m < 16000 ? 1 : 0) + ' mi';

function drawPhoneMap(canvas, ph, pins) {
  const r = ph.r, base = r.hud?.worldMap, b = r.course?.bounds;
  const g = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  g.fillStyle = '#20322d';
  g.fillRect(0, 0, W, H);
  if (!base || !b) return;
  const p = r.player;
  const zoom = 2.2; // canvas px per map px
  const sx = (p.x - b.minX) * MAP_PX, sz = (p.z - b.minZ) * MAP_PX;
  g.imageSmoothingEnabled = true;
  base.draw(g, W / 2 - sx * zoom, H / 2 - sz * zoom, zoom);
  const toCanvas = (x, z) => [W / 2 + (x - p.x) * MAP_PX * zoom, H / 2 + (z - p.z) * MAP_PX * zoom];
  const wp = ph.waypointPos();
  if (wp) {
    const [x, y] = toCanvas(wp[0], wp[1]);
    const cx = Math.max(16, Math.min(W - 16, x)), cy = Math.max(26, Math.min(H - 6, y));
    g.strokeStyle = '#a8c8ff'; g.lineWidth = 4; g.setLineDash([10, 8]);
    g.beginPath(); g.moveTo(W / 2, H / 2); g.lineTo(cx, cy); g.stroke(); g.setLineDash([]);
    g.fillStyle = '#e8433a';
    g.beginPath(); g.arc(cx, cy - 14, 11, Math.PI * 0.85, Math.PI * 2.15); g.lineTo(cx, cy); g.closePath(); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(cx, cy - 14, 4, 0, Math.PI * 2); g.fill();
  }
  for (const pin of pins) {
    const [x, y] = toCanvas(pin.pos[0], pin.pos[1]);
    if (x < -10 || y < -10 || x > W + 10 || y > H + 10) continue;
    g.fillStyle = pin.colour; g.strokeStyle = '#fff'; g.lineWidth = 2.5;
    g.beginPath(); g.arc(x, y, 9, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = '#fff'; g.font = '700 11px -apple-system, Helvetica, sans-serif'; g.textAlign = 'center'; g.fillText(pin.mark, x, y + 4);
  }
  // The player: a blue dot with a heading cone.
  const heading = r.cam?.yaw ?? 0;
  g.save(); g.translate(W / 2, H / 2); g.rotate(heading);
  const cone = g.createRadialGradient(0, 0, 4, 0, 0, 46);
  cone.addColorStop(0, '#3d8bffaa'); cone.addColorStop(1, '#3d8bff00');
  g.fillStyle = cone; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 46, -Math.PI / 2 - 0.5, -Math.PI / 2 + 0.5); g.closePath(); g.fill();
  g.restore();
  g.fillStyle = '#fff'; g.beginPath(); g.arc(W / 2, H / 2, 11, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#2f7bff'; g.beginPath(); g.arc(W / 2, H / 2, 8, 0, Math.PI * 2); g.fill();
  // Scale bar and north.
  g.fillStyle = '#ffffffd0'; g.fillRect(16, H - 22, 100 * MAP_PX * zoom, 4);
  g.font = '600 13px -apple-system, Helvetica, sans-serif'; g.textAlign = 'left'; g.fillText(Math.round(328) + ' ft', 16, H - 30);
  g.textAlign = 'center'; g.fillText('N', W - 24, 30);
  g.beginPath(); g.moveTo(W - 24, 36); g.lineTo(W - 31, 50); g.lineTo(W - 17, 50); g.closePath(); g.fill();
}

// ---------- Camera ----------

export function cameraPage(ph) {
  const modes = h('div', { class: 'ph-cam-modes' },
    ...[['photo', 'Photo'], ['selfie', 'Selfie']].map(([id, name]) => btn('', name, () => { ph.setCameraMode(id); ph.refresh(); }, { 'aria-pressed': String(ph.cameraMode === id) })));
  const last = ph.photos[0];
  const thumb = h('button', { type: 'button', class: 'ph-thumb', tabindex: -1, 'aria-label': 'Photos', onclick: () => ph.push(() => galleryPage(ph)) });
  if (last) thumb.style.backgroundImage = `url(${last.src})`;
  ph.cameraThumb = thumb;
  return h('div', { class: 'ph-cam' },
    h('div', { class: 'ph-cam-top' }),
    h('div', { class: 'ph-cam-view', 'data-drag': '' }),
    h('div', { class: 'ph-cam-bottom' }, modes,
      h('div', { class: 'ph-cam-row' }, thumb,
        h('button', { type: 'button', class: 'ph-shutter', tabindex: -1, 'aria-label': 'Take photo', 'data-primary': '', onclick: () => ph.shoot() }),
        h('button', { type: 'button', class: 'ph-flip', tabindex: -1, 'aria-label': 'Switch camera', onclick: () => { ph.setCameraMode(ph.cameraMode === 'selfie' ? 'photo' : 'selfie'); ph.refresh(); } },
          h('span', { text: '⟲', style: 'font-size:22px' })))));
}

export function galleryPage(ph, { app = false } = {}) {
  const grid = h('div', { class: 'ph-gallery' }, ph.photos.map((p, i) => h('button', { type: 'button', tabindex: -1, style: 'border:0;padding:0;background:none;cursor:pointer',
    onclick: () => ph.push(() => photoPage(ph, p)) },
    h('img', { src: p.src, alt: 'Photo ' + (i + 1) }))));
  const note = h('p', { class: 'ph-note', text: ph.photos.length
    ? `${ph.photos.length} of ${PHOTO_LIMIT.count} · saved on this device. The oldest make room for new ones.`
    : 'Photos you take with the Camera appear here and stay on this device.' });
  return appPage(ph, 'Photos', [ph.photos.length ? grid : null, note], { back: app ? 'Home' : 'Camera', dark: true });
}

/** One photo, full width, with its place and time and a delete button. */
function photoPage(ph, p) {
  const del = h('button', { type: 'button', class: 'ph-pill ph-wide ph-red', tabindex: -1, text: 'Delete photo', onclick: () => {
    if (del.dataset.sure !== '1') { del.dataset.sure = '1'; del.textContent = 'Tap again to delete'; return; }
    ph.deletePhoto(p.id);
    ph.back();
    ph.refresh?.();
  } });
  return appPage(ph, p.at || 'Photo', [h('img', { class: 'ph-photo-full', src: p.src, alt: p.label }), h('p', { class: 'ph-note', text: p.label }), del], { back: 'Photos', dark: true });
}

// ---------- Radio ----------

export function musicPage(ph) {
  const r = ph.r;
  const inCar = ph.carRadio();
  const tape = r.town?.state?.tape;
  const playing = ph.radioStation();
  const prog = PROGRAMS[playing];
  const stations = Object.entries(PROGRAMS).map(([id, s]) => {
    const allowed = !tape || canTuneRadio(id, tape);
    return h('button', { type: 'button', tabindex: -1, disabled: !allowed, 'aria-pressed': String(id === playing), onclick: () => ph.tune(id) },
      h('span', {}, h('strong', { text: s.title, style: 'display:block;font-size:14px' }), h('small', { text: allowed ? s.name : 'Locked · record this tape first', style: 'opacity:.7' })),
      id === playing ? h('span', { class: 'ph-eq' }, h('i'), h('i'), h('i')) : null);
  });
  return h('div', { class: 'ph-music' },
    h('div', { class: 'ph-art', text: prog ? prog.name.split(' · ')[0] : 'Radio' }),
    h('h3', { text: prog ? prog.title : 'Not playing' }),
    h('p', { text: inCar ? 'Car radio' : 'Phone speaker · ' + (prog ? prog.name : 'pick a station') }),
    h('div', { class: 'ph-transport' },
      btn('', '⏮', () => ph.tuneStep(-1), { 'aria-label': 'Previous station' }),
      btn('', playing !== 'off' ? '⏸' : '▶', () => ph.tune(playing !== 'off' ? 'off' : ph.prefs.station || 'county'), { 'aria-label': playing !== 'off' ? 'Pause' : 'Play', 'data-primary': '' }),
      btn('', '⏭', () => ph.tuneStep(1), { 'aria-label': 'Next station' })),
    h('div', { class: 'ph-stations' }, stations));
}

// ---------- Clock ----------

export function clockPage(ph) {
  const hr = h('i', { class: 'ph-hand ph-hr' }), min = h('i', { class: 'ph-hand ph-min' });
  const big = h('b'), small = h('span');
  let shown = -1;
  const draw = () => {
    const c = ph.clock();
    if (c.m === shown) return;
    shown = c.m;
    hr.style.transform = `rotate(${((c.hours % 12) / 12) * 360}deg)`;
    min.style.transform = `rotate(${(c.m / 60) * 360}deg)`;
    big.textContent = c.text;
    small.textContent = c.suffix + ' · Day ' + (c.day + 1) + ' · Chillicothe';
  };
  draw();
  ph.onTick = draw;
  const ticks = Array.from({ length: 12 }, (_, i) => h('i', { style: `position:absolute;left:50%;top:6px;width:2px;height:10px;margin-left:-1px;background:#8e8e93;transform-origin:50% 94px;transform:rotate(${i * 30}deg)` }));
  return h('div', { class: 'ph-clock' }, h('div', { class: 'ph-dial-face' }, ticks, hr, min,
    h('i', { style: 'position:absolute;left:50%;top:50%;width:8px;height:8px;margin:-4px;border-radius:50%;background:#ff9f0a' })), big, small);
}

// ---------- Settings ----------

export function settingsPage(ph) {
  const toggle = (on) => h('i', { class: 'ph-toggle' + (on ? ' ph-on' : '') });
  const set = (key, value) => { ph.prefs[key] = value; ph.saveSoon(); ph.applyPrefs(); ph.refresh(); };
  const choice = (label, options, key) => [h('p', { class: 'ph-label', text: label }), h('div', { class: 'ph-section' },
    options.map(([id, name]) => row({ title: name, chevron: false, meta: ph.prefs[key] === id ? '✓' : '', onclick: () => {
      set(key, id);
      if (key === 'ringtone') { ph.audio.ring(id); setTimeout(() => ph.audio.stop(), 2600); }
    } })))];
  const homes = ph.homes.api?.ownedHomes?.() ?? [];
  const spawn = ph.homes.api?.spawnHome?.() ?? null;
  return appPage(ph, 'Settings', [
    h('div', { class: 'ph-section' },
      row({ title: 'Sounds', sub: 'Taps, texts and ringtone', chevron: false, extra: toggle(ph.prefs.sounds), onclick: () => set('sounds', !ph.prefs.sounds) }),
      row({ title: 'Vibrate', sub: 'Buzz when a message arrives', chevron: false, extra: toggle(ph.prefs.vibrate), onclick: () => set('vibrate', !ph.prefs.vibrate) })),
    ...choice('Appearance', [['auto', 'Automatic (dark at night)'], ['light', 'Light'], ['dark', 'Dark']], 'appearance'),
    ...choice('Wallpaper', [['river', 'Grand River dusk'], ['prairie', 'Prairie'], ['graphite', 'Graphite']], 'wallpaper'),
    ...choice('Ringtone', Object.entries(RINGTONE_NAMES), 'ringtone'),
    homes.length ? h('p', { class: 'ph-label', text: 'Wake up at' }) : null,
    homes.length ? h('div', { class: 'ph-section' }, [{ id: null, name: 'Hospital (default)' }, ...homes].map((l) => row({ title: l.name, chevron: false, meta: spawn === l.id ? '✓' : '',
      onclick: () => { ph.homes.api.setSpawnHome?.(l.id); ph.refresh(); } }))) : null,
    h('p', { class: 'ph-label', text: 'Online save' }),
    h('div', { class: 'ph-section' }, row({ title: 'Private key', sub: saveStatus() !== 'ready' ? 'Sync paused · Check your save'
      : !SAVE_API ? 'Not available in this copy of the game' : saveCode() ? 'Manage your online save' : 'Make a key to keep your progress online',
      onclick: () => ph.push(() => accountPage(ph)) })),
    h('p', { class: 'ph-label', text: 'About' }),
    h('div', { class: 'ph-section' }, row({ title: 'Model', meta: 'Prairie 12 Pro', chevron: false }), row({ title: 'Carrier', meta: 'Bluestem Wireless', chevron: false }),
      row({ title: 'Number', meta: '660-555-0110', chevron: false })),
    h('p', { class: 'ph-note', text: document.body.classList.contains('touch') ? 'Tap the phone button to take out your phone or put it away. The bar at the bottom goes home.' : 'Press N or hold up on the D-pad to take out your phone. Esc, Backspace or B goes back.' }),
  ], { large: true });
}

// ---------- Private key (the online save, cloud-save.js) ----------

/** A text box on the phone: typing stays out of the game, Enter runs `onEnter`, Esc leaves the box. */
function field(placeholder, { onEnter = null, mode = 'text' } = {}) {
  const input = h('input', { type: 'text', class: 'ph-field', placeholder, 'aria-label': placeholder, inputmode: mode, autocomplete: 'off', spellcheck: 'false', enterkeyhint: 'go' });
  input.addEventListener('keydown', (e) => {
    e.stopPropagation(); // typing is not driving: keep keys out of the game
    if (e.key === 'Enter') { e.preventDefault(); onEnter?.(); }
    if (e.key === 'Escape') { e.preventDefault(); input.blur(); }
  });
  for (const type of ['keyup', 'keypress']) input.addEventListener(type, (e) => e.stopPropagation());
  return input;
}

/** Two taps for anything that cannot be undone: the first relabels the button, the second runs it. */
const sure = (button, text) => {
  if (button.dataset.sure === '1') return true;
  button.dataset.sure = '1';
  button.dataset.label = button.textContent;
  button.textContent = text;
  return false;
};
const unsure = (button) => { if (button.dataset.label) button.textContent = button.dataset.label; button.dataset.sure = ''; button.disabled = false; };

/** Pause the game, then reload: nothing may write the old progress back after the switch. */
function restart(ph, status) {
  ph.savePending = false;
  try { if (ph.r) ph.r.paused = true; } catch { /* reloading anyway */ }
  status.textContent = 'Save updated. Reload this page before playing if it does not restart.';
  try { globalThis.location.reload(); }
  catch { status.textContent = 'Save updated. Reload this page before playing.'; }
}

export function accountPage(ph) {
  const state = saveStatus();
  const key = saveCode();
  const storage = browserProgress();
  const checking = state === 'recovery' && !!progressLocks(storage);
  function pause() {
    ph.savePending = false;
    if (ph.r) ph.r.paused = true;
  }
  if (state === 'restart' || (state === 'recovery' && !checking)) pause();
  // The phone replaces whole pages. A retained button must not act on a later
  // visit, even if it was already confirmed and the key happens to be the same.
  const current = button => {
    if (!button.isConnected || button.disabled) return false;
    if (saveStatus() === state && saveCode() === key) return true;
    ph.refresh();
    return false;
  };
  const status = h('p', { class: 'ph-note', role: 'status' });
  const reload = () => restart(ph, status);
  if (state === 'recovery') {
    const local = localPaymentPending(storage);
    const message = local ? 'Close all other game tabs before recovering this older payment.'
      : 'Sync paused. Restore your previous save before playing.';
    status.textContent = message;
    const repair = btn('ph-pill ph-wide', local ? 'Recover payment' : 'Restore previous account', async () => {
      if (!current(repair)) return;
      repair.disabled = true;
      if (await repairSave(undefined, reload)) return;
      repair.disabled = false;
      if (!current(repair)) return;
      status.textContent = 'Sync paused. Close other tabs, free up browser storage and retry.';
    }, { 'data-primary': '' });
    if (checking) {
      status.textContent = 'Checking the wallet…';
      repair.disabled = true;
      settledProgressStatus(storage).then(result => {
        if (!repair.isConnected) return;
        if (result === 'busy') { status.textContent = 'Wallet busy. Reopen this page to retry.'; return; }
        if (result !== 'recovery') { ph.refresh(); return; }
        pause();
        status.textContent = message;
        repair.disabled = false;
      });
    }
    return appPage(ph, 'Private key', [status, repair], { back: 'Settings' });
  }
  if (state === 'identity') {
    status.textContent = 'The saved key is damaged. Local progress is still here. Only use Clear game data if you intend to erase this browser’s progress.';
    return appPage(ph, 'Private key', [status], { back: 'Settings' });
  }
  if (state === 'restart' || state === 'storage' || state === 'unsupported') {
    status.textContent = state === 'restart' ? 'Save changed. Close other game tabs and reload this page before playing.'
      : state === 'unsupported' ? 'Local play is available. Purchases that change multiple records, online saves and account changes require browser Web Locks.'
      : 'Saving is unavailable. Progress in memory lasts only until you reload or close this tab.';
    const items = [status];
    if (state === 'unsupported' && key) items.push(h('div', { class: 'ph-keybox', text: key.replace(/(.{4})(?=.)/g, '$1 ') }));
    return appPage(ph, 'Private key', items, { back: 'Settings' });
  }
  if (!SAVE_API) {
    return appPage(ph, 'Private key', [h('p', { class: 'ph-note', text: 'Online saves are not available in this copy of the game. Your progress stays on this browser.' })], { back: 'Settings' });
  }
  const box = h('div', { class: 'ph-keybox', text: key ? key.replace(/(.{4})(?=.)/g, '$1 ') : 'No key yet' });
  let first = null;
  if (key) {
    first = btn('ph-pill ph-wide', 'Copy my key', () => {
      if (!current(first)) return;
      const copying = globalThis.navigator?.clipboard?.writeText?.(key);
      if (!copying) { status.textContent = 'Copying is not available here. Write the key down.'; return; }
      copying.then(() => { status.textContent = 'Key copied.'; }, () => { status.textContent = 'Could not copy. Write the key down.'; });
    }, { 'data-primary': '' });
  } else if (state === 'ready') {
    first = btn('ph-pill ph-wide', 'Make my private key', async () => {
      if (!current(first)) return;
      first.disabled = true;
      status.textContent = 'Saving…';
      if (ph.save() === false) {
        first.disabled = false;
        if (current(first)) status.textContent = 'Could not save this phone. Check browser storage and retry.';
        return;
      }
      const saved = await makeKey();
      first.disabled = false;
      if (!first.isConnected) return;
      if (saved) ph.refresh();
      else if (current(first)) status.textContent = 'Could not save. Check your connection and browser storage, then try again.';
    }, { 'data-primary': '' });
  }
  if (state === 'full') {
    status.textContent = 'Sync paused. This save exceeds the online limit. Keep this browser’s data.';
    return appPage(ph, 'Private key', [status, box, first], { back: 'Settings' });
  }
  const typed = field('Type or paste a private key', { onEnter: () => load.click() });
  const load = btn('ph-pill ph-wide ph-quiet', 'Load that save', async () => {
    if (!current(load)) return;
    if (!typed.value.trim()) { status.textContent = 'Type the key first.'; return; }
    if (!sure(load, 'Tap again: it replaces the progress on this browser')) return;
    load.disabled = true;
    status.textContent = 'Loading…';
    const res = await loadCode(typed.value, undefined, reload, key);
    if (res.ok) return;
    unsure(load);
    if (!current(load)) return;
    status.textContent = { invalid: 'That is not a private key. Check it and try again.', missing: 'No save has that key.',
      conflict: 'Your save changed. Close other game tabs and try again.',
      malformed: 'That save looks damaged. Check the key or try a different save.',
      storage: 'Could not load. Allow browser storage or free up space, then retry.',
      unreachable: 'Could not reach the save server. Try again in a minute.' }[res.status] ?? 'Could not load that save.';
  });
  if (state === 'malformed') {
    const notice = h('p', { class: 'ph-note', text: 'Sync paused. Local progress looks damaged. Load a known good save to replace it.' });
    return appPage(ph, 'Private key', [notice, box, first, typed, load, status], { back: 'Settings' });
  }
  const fresh = btn('ph-pill ph-wide ph-red', 'Start a new account', async () => {
    if (!current(fresh)) return;
    if (!key) { status.textContent = 'Make a private key and write it down first.'; return; }
    if (!sure(fresh, 'Tap again. Write your key down first!')) return;
    fresh.disabled = true;
    status.textContent = 'Saving your current account…';
    if (ph.save() === false) {
      unsure(fresh);
      if (current(fresh)) status.textContent = 'Could not save this phone. Check browser storage and retry.';
      return;
    }
    if (await newAccount(undefined, reload, key)) return;
    unsure(fresh);
    if (!current(fresh)) return;
    status.textContent = 'Could not start over. Check storage and connection, then retry.';
  });
  return appPage(ph, 'Private key', [
    h('p', { class: 'ph-note', text: 'Close tabs running older versions before switching accounts. Those versions can still write old progress.' }),
    h('p', { class: 'ph-note', text: 'Your money, homes, cars, looks, stocks and unlocks are saved online under this key. Type it on another browser to play there. Keep it to yourself: anyone with the key gets your progress.' }),
    box, first,
    h('p', { class: 'ph-label', text: 'Playing on another browser?' }),
    typed, load,
    h('p', { class: 'ph-label', text: 'Start over' }),
    h('p', { class: 'ph-note', text: 'Your current account stays online under its key. This browser starts again with $100.' }),
    fresh, status,
  ], { back: 'Settings' });
}

// ---------- Stocks (phone-stocks.js) ----------

const SVG = 'http://www.w3.org/2000/svg';
const UP = '#1fae5b', DOWN = '#e0483d';
const cents = (n) => '$' + (n ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const signedCents = (n) => (n >= 0 ? '+' : '−') + cents(Math.abs(n));
const signedDollars = (n) => (n >= 0 ? '+' : '−') + money(Math.abs(n));
const pct = (p) => (p >= 0 ? '+' : '−') + Math.abs(p).toFixed(2) + '%';
const shareText = (n) => n >= 100 ? n.toFixed(1) : n >= 1 ? n.toFixed(3) : n.toFixed(4);

/** Closing prices as a line, green when up over the period and red when down. */
function chart(points, base, width, height) {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', 'st-svg');
  if (!(points?.length > 1)) return svg;
  const lo = Math.min(...points), span = Math.max(...points) - lo || 1;
  const line = document.createElementNS(SVG, 'polyline');
  line.setAttribute('points', points.map((v, i) => `${((i / (points.length - 1)) * width).toFixed(1)},${(height - 2 - ((v - lo) / span) * (height - 4)).toFixed(1)}`).join(' '));
  line.setAttribute('fill', 'none');
  line.setAttribute('stroke', points.at(-1) >= (base ?? points[0]) ? UP : DOWN);
  line.setAttribute('stroke-width', '2');
  line.setAttribute('stroke-linejoin', 'round');
  svg.append(line);
  return svg;
}

/** One quote per symbol for a page; failures resolve to null and leave a short note. */
function asker(note) {
  const seen = new Map();
  return (symbol) => {
    if (!seen.has(symbol)) {
      seen.set(symbol, quote(symbol).catch((err) => { if (!note.textContent) note.textContent = err?.message || UNREACHABLE; return null; }));
    }
    return seen.get(symbol);
  };
}

function stockRow(ph, symbol, sub, ask) {
  const spark = h('span', { class: 'st-spark' });
  const price = h('b', { text: '…' });
  const change = h('small');
  ask(symbol).then((q) => {
    if (!q) { price.textContent = '—'; return; }
    const m = move(q);
    spark.replaceChildren(chart(q.points, q.prev, 56, 26));
    price.textContent = cents(q.price);
    change.textContent = pct(m.percent);
    change.style.color = m.dollars >= 0 ? UP : DOWN;
  });
  return h('button', { type: 'button', class: 'ph-row st-row', tabindex: -1, onclick: () => ph.push(() => stockPage(ph, symbol), 'stock') },
    h('span', { class: 'ph-grow' }, h('strong', { text: symbol }), h('small', { text: sub })), spark, h('span', { class: 'st-price' }, price, change));
}

export function stocksPage(ph) {
  const book = loadPortfolio(ph.storage);
  const owned = Object.keys(book);
  const cash = ph.homes.cash();
  const note = h('p', { class: 'ph-note', role: 'status' });
  const ask = asker(note);
  const total = h('div', { class: 'st-total', text: money(cash) });
  const change = h('div', { class: 'st-change', text: owned.length ? 'Getting prices…' : 'Cash ' + money(cash) + ' · pick a stock to invest' });
  if (owned.length) {
    Promise.all(owned.map(ask)).then((list) => {
      const sum = summary(book, Object.fromEntries(owned.map((s, i) => [s, list[i]])));
      total.textContent = money(sum.worth + cash);
      change.textContent = sum.missing === owned.length ? 'Prices unavailable · cash ' + money(cash)
        : `Stocks ${money(sum.worth)} · Cash ${money(cash)}\nToday ${signedDollars(sum.today)} · All time ${signedDollars(sum.gain)}` + (sum.missing ? ` · ${sum.missing} price${sum.missing > 1 ? 's' : ''} missing` : '');
      if (sum.missing < owned.length) change.style.color = sum.today >= 0 ? UP : DOWN;
    });
  }
  const results = h('div', { class: 'ph-section', hidden: true });
  let turn = 0, timer = 0;
  const find = async () => {
    clearTimeout(timer);
    const text = input.value.trim(), mine = ++turn;
    if (!text) { results.hidden = true; results.replaceChildren(); return; }
    results.hidden = false;
    results.replaceChildren(h('p', { class: 'ph-note', text: 'Searching…' }));
    let found;
    try { found = await search(text); } catch (err) { if (mine === turn) results.replaceChildren(h('p', { class: 'ph-note', text: err?.message || UNREACHABLE })); return; }
    if (mine !== turn) return;
    results.replaceChildren(...(found.length ? found.map((r) => stockRow(ph, r.symbol, r.name + (r.exchange ? ' · ' + r.exchange : ''), ask))
      : [h('p', { class: 'ph-note', text: 'Nothing found for “' + text + '”.' })]));
  };
  const input = field('Search a company or ticker', { onEnter: find });
  input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(find, 450); });
  const popular = Object.entries(POPULAR).filter(([s]) => !book[s]);
  return appPage(ph, 'Stocks', [
    h('div', { class: 'st-head' }, total, change),
    input, results,
    owned.length ? h('p', { class: 'ph-label', text: 'Your stocks' }) : null,
    owned.length ? h('div', { class: 'ph-section' }, owned.map((s) => stockRow(ph, s, shareText(book[s].shares) + ' shares', ask))) : null,
    popular.length ? h('p', { class: 'ph-label', text: 'Popular' }) : null,
    popular.length ? h('div', { class: 'ph-section' }, popular.map(([s, name]) => stockRow(ph, s, name, ask))) : null,
    note,
    h('p', { class: 'ph-note', text: 'Real market prices, slightly delayed. You trade game cash in whole dollars for fractional shares.' }),
  ], { large: true });
}

/** One stock: price, chart by range, what you hold, and amount buttons to buy or sell (a controller needs no typing). */
export function stockPage(ph, symbol, range = '1d', state = { amount: 10, custom: '', flash: '' }) {
  // Rebuilds (a trade, a range tab, a wallet change) keep the chosen range and amount.
  const entry = ph.stack.at(-1);
  if (entry) entry.build = () => stockPage(ph, symbol, range, state);
  const book = loadPortfolio(ph.storage);
  const held = book[symbol] ?? null;
  const cash = ph.homes.cash();
  const name = h('p', { class: 'st-name', text: symbol });
  const price = h('div', { class: 'st-total', text: '…' });
  const delta = h('div', { class: 'st-change', text: 'Getting the price…' });
  const graph = h('div', { class: 'st-graph' });
  const hold = held ? h('div', { class: 'st-hold', text: `You own ${shareText(held.shares)} shares · paid ${money(held.cost)}` }) : null;
  const status = h('p', { class: 'ph-note st-status', role: 'status', text: state.flash || '' });
  state.flash = '';
  const tabs = h('div', { class: 'st-tabs', role: 'tablist' }, RANGES.map(([id, label]) => btn('', label, () => {
    if (id === range || ph.stack.at(-1)?.el !== page) return;
    ph.stack.at(-1).build = () => stockPage(ph, symbol, id, state);
    ph.refresh();
  }, { 'aria-pressed': String(id === range) })));
  const custom = field('Other amount in dollars', { mode: 'numeric', onEnter: () => buy.click() });
  custom.value = state.custom ?? '';
  const chips = PRESETS.map((v) => btn('st-chip', v === 'all' ? 'All' : '$' + v, () => { state.amount = v; state.custom = ''; custom.value = ''; mark(); }));
  const mark = () => chips.forEach((c, i) => c.setAttribute('aria-pressed', String(!state.custom && state.amount === PRESETS[i])));
  mark();
  custom.addEventListener('input', () => { state.custom = custom.value; mark(); });
  const amount = () => {
    const typed = String(state.custom ?? '').replace(/[$,\s]/g, '');
    return typed ? Number(typed) : state.amount;
  };
  let ready = false, busy = false;
  const enable = () => { buy.disabled = !ready || busy; sell.disabled = !ready || busy || !held; };
  const go = async (side) => {
    if (busy || !ready) return;
    busy = true;
    enable();
    status.textContent = side === 'buy' ? 'Buying…' : 'Selling…';
    // Trade at the current price, not the one the page opened with.
    let fresh = null, err = null;
    try { fresh = await quote(symbol, '1d'); } catch (e) { err = e; }
    const res = fresh ? await ph.tradeStock({ symbol, side, amount: amount(), price: fresh.price }) : { ok: false, message: err?.message || UNREACHABLE };
    busy = false;
    if (!res.ok) { status.textContent = res.message; enable(); return; }
    state.custom = '';
    state.flash = res.message;
    if (ph.stack.at(-1)?.id === 'stock') ph.refresh(); // shows the new holding, the cash and the message
  };
  const buy = btn('ph-pill st-buy', 'Buy', () => go('buy'), { disabled: true, 'data-primary': '' });
  const sell = btn('ph-pill st-sell', 'Sell', () => go('sell'), { disabled: true });
  quote(symbol, range).then((q) => {
    const m = move(q);
    name.textContent = q.name + ' · ' + symbol;
    price.textContent = cents(q.price);
    delta.textContent = `${signedCents(m.dollars)} (${pct(m.percent)}) ${RANGES.find(([id]) => id === range)?.[2] ?? ''}`;
    delta.style.color = m.dollars >= 0 ? UP : DOWN;
    graph.replaceChildren(chart(q.points, q.prev, 280, 120));
    if (hold) {
      const worth = held.shares * q.price;
      hold.textContent = `You own ${shareText(held.shares)} shares\nWorth ${money(worth)} · paid ${money(held.cost)} · return ${signedDollars(worth - held.cost)}`;
    }
    ready = true;
    enable();
  }, (e) => { delta.textContent = e?.message || UNREACHABLE; });
  const page = appPage(ph, symbol, [
    h('div', { class: 'st-head' }, name, price, delta), graph, tabs, hold,
    h('p', { class: 'ph-label', text: 'Cash ' + money(cash) + ' · amount' }),
    h('div', { class: 'st-chips' }, chips), custom,
    h('div', { class: 'st-trade' }, buy, sell), status,
    h('p', { class: 'ph-note', text: 'All buys with all your cash, or sells every share you hold.' }),
  ], { back: 'Stocks' });
  return page;
}
