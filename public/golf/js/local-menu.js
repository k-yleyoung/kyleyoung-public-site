// Local-only: list at the top left of the city map, and a teleport panel at the bottom right.
import { Extras, GARAGE, ROCKET } from './local-extras.js';
import { WTC } from './local-wtc.js';
import { isMuted, setMuted } from './local-mute.js';
import { Phone } from './local-phone.js';
import { Banking } from './local-bank.js';
import { Hoops } from './local-hoops.js';
import { Crime } from './local-crime.js';

const el = (tag, css, text, onclick) => {
  const e = document.createElement(tag);
  e.style.cssText = css;
  if (text) e.textContent = text;
  if (onclick) { e.type = 'button'; e.onclick = onclick; }
  return e;
};
const BTN = 'display:block;width:100%;text-align:left;margin:0 0 4px;padding:8px 14px;background:#1d3129;color:#f3efe2;border:1px solid #4b6a5c;border-radius:6px;font:600 14px system-ui;cursor:pointer';

export class LocalMenu {
  constructor(roam) {
    this.roam = roam;
    this.extras = new Extras(roam);
    this.phone = new Phone(roam, this);
    this.bank = new Banking(roam);
    this.hoops = new Hoops(roam);
    this.crime = new Crime(roam);
    this.side = el('div', 'position:fixed;left:384px;top:118px;z-index:1000;width:190px;max-height:75vh;overflow:auto;display:none');
    const travel = roam.touch ? 'Travel' : 'Teleport (Y)';
    const marked = roam.touch ? 'To pin' : 'Teleport to marked spot (Y)';
    this.open = el('button', '', travel, () => this.press());
    this.panel = el('div', 'display:none');
    this.panel.className = 'city-destinations';
    const shortcuts = el('div', '');
    shortcuts.className = 'city-shortcuts';
    shortcuts.append(this.phone.button, this.open, this.panel);
    document.body.append(this.side, shortcuts);
    const act = (label, run) => this.side.append(el('button', BTN, label, run));
    const leave = name => () => { roam.town.close(); roam.hud.emit(name); };
    act('Resume', () => roam.town.close());
    act('Teleport', () => this.toggle(true));
    act('⛳ Play 9 holes (golf cart)', () => { roam.town.close(); if (!roam.startGolf(9)) roam.hud.toast('Get out of the car or plane first, then pick golf again.'); });
    act('✈ Show airport on map', () => { const a = roam.town.atlas; a.cx = 5104; a.cz = 3018; a.scale = .45; a.constrain(); a.schedule(); });
    act(isMuted() ? 'Sound: off' : 'Sound: on', () => {});
    const sound = this.side.lastChild;
    sound.onclick = () => { setMuted(!isMuted()); sound.textContent = isMuted() ? 'Sound: off' : 'Sound: on'; };
    for (const [label, name] of [['Your avatar', 'appearance'], ['Homes & land', 'homes'], ['Town guide & jobs', 'town-guide'], ['Street jobs', 'street-jobs'], ['Game day', 'game-day'], ['City Line', 'city-line'], ['Postcard hunt', 'postcards']]) act(label, leave(name));
    act('Settings & controls', () => { roam.town.close(); roam.fullMenu = true; roam.setPaused(true); roam.fullMenu = false; });
    addEventListener('keydown', e => { if (e.code === 'KeyY' && !e.repeat && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName)) this.press(); });
    addEventListener('keydown', e => { if (e.code === 'Escape') { this.toggle(false); this.phone.toggle(false); } }, true);
    setInterval(() => {
      // A marked spot only lasts while the map is open.
      const atlas = !!roam.town?.atlas?.active;
      if (!atlas) this.spot = null;
      const label = this.spot ? marked : travel;
      if (this.open.textContent !== label) this.open.textContent = label;
      const mode = atlas ? 'atlas' : roam.player.mode;
      if (shortcuts.dataset.mode !== mode) {
        shortcuts.dataset.mode = mode;
        this.side.style.display = atlas ? 'block' : 'none';
      }
    }, 100);
  }

  // With a spot marked on the map, go there; otherwise show the list of places.
  press() {
    if (this.spot && this.roam.town?.atlas?.active) {
      this.go(this.spot, !this.roam.myVehicle());
    } else this.toggle();
  }

  places() {
    const course = this.roam.course, out = [['Spawn', course.spawn?.pos ?? [160, 215]], ['Parking tower (803 Dale)', [166, -468]], ['Livingston County airport (KCHT)', [5240, 3430]], ['KCHT runway (the planes)', [5160, 3360]]];
    out.push(['🏢 Twin Towers (WTC Plaza)', [WTC[0], WTC[1] + 46]], ['Curnow Garage', [GARAGE[0] - 10, GARAGE[1]]], ['Starship (803 Dale Drive)', [ROCKET[0] - 25, ROCKET[1]]]);
    for (const s of this.crime?.sites() ?? []) out.push([({ guns: '🔫 ', weed: '🌿 ' }[s.kind] ?? '🏦 ') + s.name, s.pos]);
    const seen = new Set();
    for (const p of [...(course.places ?? [])].sort((a, b) => String(a.name).localeCompare(String(b.name)))) {
      if (p.name && p.pos && !seen.has(p.name)) { seen.add(p.name); out.push([p.name, p.pos]); }
    }
    return out;
  }

  // Land on the nearest road point, facing along it, so it works in a car too.
  go([x, z], exact = false) {
    // Shared vehicles stay in the city. Release the seat at its actual
    // position before travelling, so peers never see a car jump across town.
    const r = this.roam;
    const parked = r.net?.online && r.myVehicle();
    if (parked) {
      const hint = r.vehicleExitHint(parked);
      if (hint) {
        r.hud.toast(hint);
        return;
      }
      if (!r.exitVehicle()) return;
      r.seatMotion = null;
    }
    let best = null, d = 150;
    if (!exact) for (const r of this.roam.course.roads ?? []) (r.pts ?? []).forEach((p, i) => {
      const k = Math.hypot(p[0] - x, p[1] - z);
      if (k < d) { d = k; const q = r.pts[i + 1] ?? r.pts[i - 1] ?? p; best = [p[0], p[1], Math.atan2(q[0] - p[0], p[1] - q[1])]; }
    });
    this.spot = null;
    if (r.town?.atlas?.active) r.town.close();
    this.panel.style.display = 'none';
    if (parked) r.hud.toast('Vehicle parked. Arriving on foot.');
    return r.teleport(...(best ?? [x, z]));
  }

  toggle(show = this.panel.style.display === 'none', fromPhone = false) {
    if (!show) { this.panel.style.display = 'none'; return; }
    this.roam.wantLock = false;
    this.roam.input.unlock();
    const back = el('button', BTN + ';position:sticky;top:0;background:#3a2a22', fromPhone ? '‹ Back to phone' : '✕ Close', () => { this.toggle(false); if (fromPhone) this.phone.toggle(true); });
    this.panel.replaceChildren(back, el('div', 'color:#f3efe2;font:700 15px system-ui;margin:0 0 8px', 'Teleport to'),
      ...this.places().map(([name, pos]) => el('button', BTN, name, () => this.go(pos))));
    this.panel.style.display = 'block';
  }
}
