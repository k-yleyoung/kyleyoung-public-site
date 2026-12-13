// The phone's own apps: Messages, Phone (calls, 911, the mechanic, a cab), Contacts, Maps, Camera, Radio,
// Clock and Settings. Each builder returns a page element; phone-system.js owns the stack and the rules.
import { h } from './hud-roam.js';
import { CONTACTS, money, threads, taxiFare, PHOTO_LIMIT } from './phone-core.js';
import { glyph } from './phone-view.js';
import { RINGTONE_NAMES } from './phone-audio.js';
import { PROGRAMS } from './town-radio.js';
import { canTuneRadio } from './town-tape.js';
import { MAP_PX } from './roam-map.js';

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
  const rows = CONTACTS.map((c) => row({ avatar: contactAvatar(c), title: c.name, sub: c.number + ' · ' + c.note, chevron: false, onclick: () => ph.call(c.id) }));
  const recent = ph.recents.slice(0, 4).map((r) => row({ avatar: contactAvatar(CONTACTS.find((c) => c.id === r.id) ?? { id: '', name: r.name }), title: r.name,
    sub: r.missed ? 'Missed call' : r.outgoing ? 'Outgoing' : 'Incoming', meta: r.at, chevron: false, onclick: () => ph.call(r.id) }));
  return appPage(ph, 'Phone', [
    recent.length ? h('p', { class: 'ph-label', text: 'Recents' }) : null, recent.length ? h('div', { class: 'ph-section' }, recent) : null,
    h('p', { class: 'ph-label', text: 'Contacts' }), h('div', { class: 'ph-section' }, rows),
    btn('ph-pill ph-wide ph-quiet', 'Keypad', () => ph.push(() => keypadPage(ph), 'keypad')),
  ], { large: true });
}

export function contactsPage(ph) {
  const rows = CONTACTS.map((c) => row({ avatar: contactAvatar(c), title: c.name, sub: c.note, onclick: () => ph.push(() => contactCard(ph, c)) }));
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
    if (!cars.length) {
      call.say('Dale here. I don’t have a car on file for you. Grand River Autos sells online if you need wheels.');
      call.choose([['Open Grand River Autos', () => { call.end(0.6); setTimeout(() => ph.launch('browser', { site: 'autos' }), 700); }], ['Thanks, Dale', () => call.end(0.8)]]);
      return;
    }
    call.say('Dale here. Which car should I bring you?');
    call.choose([...cars.slice(0, 4).map((c) => [c.name, () => ph.deliver(call, c), c.where]), ['Never mind', () => { call.say('No problem.'); call.end(1); }]]);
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
  return (call) => { call.say('The number you dialed is not in service.'); call.end(2); };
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
  const span = W / zoom;
  g.imageSmoothingEnabled = true;
  g.drawImage(base, sx - span / 2, sz - (H / zoom) / 2, span, H / zoom, 0, 0, W, H);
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
    h('p', { class: 'ph-label', text: 'About' }),
    h('div', { class: 'ph-section' }, row({ title: 'Model', meta: 'Prairie 12 Pro', chevron: false }), row({ title: 'Carrier', meta: 'Bluestem Wireless', chevron: false }),
      row({ title: 'Number', meta: '660-555-0110', chevron: false })),
    h('p', { class: 'ph-note', text: 'Press N or hold up on the D-pad to take out your phone. Esc, Backspace or B goes back.' }),
  ], { large: true });
}
