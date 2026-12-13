// The weapon wheel, the body-armour bar, the riflescope and the tear-gas haze as DOM overlays on
// the free-roam HUD. Styles are injected once; nothing here runs per frame unless shown.
import { CATEGORIES } from './combat.js';

const CSS = `
.cw-wheel{position:absolute;inset:0;display:none;place-items:center;z-index:18;pointer-events:none}
.cw-wheel.open{display:grid}
.cw-ring{position:relative;width:min(78vmin,460px);height:min(78vmin,460px);border-radius:50%;pointer-events:auto;
  background:radial-gradient(circle,rgba(8,10,12,.2) 0 27%,rgba(10,12,15,.74) 27.5% 70%,rgba(10,12,15,0) 70.5%);user-select:none;-webkit-user-select:none}
.cw-sector{position:absolute;left:50%;top:50%;width:25%;height:14%;margin:-7% 0 0 -12.5%;padding:0 4px;box-sizing:border-box;display:flex;flex-direction:column;
  align-items:center;justify-content:center;gap:2px;border-radius:12px;border:1px solid rgba(255,255,255,.12);
  background:rgba(22,26,30,.72);color:#dfe6e3;font:600 12px/1.15 system-ui,sans-serif;text-align:center;cursor:pointer;
  transition:background .08s,border-color .08s,transform .08s}
.cw-sector small{font:500 10px/1.1 system-ui,sans-serif;color:#9fb0ab;text-transform:uppercase;letter-spacing:.06em}
.cw-sector b{font-weight:650;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}
.cw-sector.empty{opacity:.38;cursor:default}
.cw-sector.hover{background:rgba(232,196,118,.92);border-color:#ffe6ad;color:#151617;transform:scale(1.06)}
.cw-sector.hover small{color:#3b3320}
.cw-centre{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:40%;text-align:center;color:#f3f1ea;
  font:700 17px/1.2 system-ui,sans-serif;text-shadow:0 1px 3px #000}
.cw-centre span{display:block;font:500 12px/1.3 system-ui,sans-serif;color:#c2ccc8;margin-top:4px}
.cw-centre em{display:block;font:500 11px/1.3 system-ui,sans-serif;color:#8d9a96;margin-top:6px;font-style:normal}
.cw-armor{margin-top:3px;display:none}
.cw-armor.on{display:block}
.cw-armor .rh-health-fill{background:#6fb2e8}
.cw-scope{position:absolute;inset:0;display:none;pointer-events:none}
.cw-scope.on{display:block}
.cw-scope::before{content:'';position:absolute;inset:0;background:radial-gradient(circle at 50% 50%,transparent 0 33vmin,rgba(0,0,0,.55) 33.4vmin,#000 35vmin)}
.cw-scope i{position:absolute;background:rgba(10,10,10,.9)}
.cw-scope .cw-h{left:calc(50% - 35vmin);right:calc(50% - 35vmin);top:50%;height:1px}
.cw-scope .cw-v{top:calc(50% - 35vmin);bottom:calc(50% - 35vmin);left:50%;width:1px}
.cw-scope .cw-l,.cw-scope .cw-r{top:calc(50% - 2px);height:4px}
.cw-scope .cw-l{left:calc(50% - 35vmin);width:24vmin}.cw-scope .cw-r{right:calc(50% - 35vmin);width:24vmin}
.cw-scope .cw-b{left:calc(50% - 2px);width:4px;bottom:calc(50% - 35vmin);height:24vmin}
.cw-scope b{position:absolute;right:calc(50% - 33vmin);bottom:calc(50% - 30vmin);font:600 12px system-ui,sans-serif;color:#b9c4c0}
.cw-gas{position:absolute;inset:0;pointer-events:none;opacity:0;
  background:radial-gradient(circle,rgba(236,236,214,.18),rgba(222,224,200,.62));transition:opacity .25s}
`;

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}

/** Wheel category names, in CATEGORIES order. */
export const CATEGORY_LABELS = Object.freeze({ melee: 'Melee', handgun: 'Handguns', smg: 'SMG', shotgun: 'Shotguns', rifle: 'Rifles',
  sniper: 'Scoped', thrown: 'Thrown', special: 'Special' });

export class ArmsView {
  /** @param {{root?: HTMLElement, health?: HTMLElement}} hud the free-roam HUD */
  constructor(hud, { onHover = () => {}, onPick = () => {} } = {}) {
    this.hud = hud;
    this.ok = typeof document !== 'undefined';
    if (!this.ok) return;
    if (!document.getElementById('cw-styles')) {
      const style = el('style');
      style.id = 'cw-styles';
      style.textContent = CSS;
      document.head.append(style);
    }
    const root = hud?.root ?? document.body;
    this.root = root;
    // The wheel.
    this.wheel = el('div', 'cw-wheel');
    this.wheel.setAttribute('role', 'dialog');
    this.wheel.setAttribute('aria-label', 'Weapon wheel');
    this.ring = el('div', 'cw-ring');
    this.sectors = CATEGORIES.map((cat, i) => {
      const s = el('button', 'cw-sector');
      s.type = 'button';
      const a = (i / CATEGORIES.length) * Math.PI * 2;
      s.style.transform = '';
      s.style.left = `${50 + Math.sin(a) * 37}%`;
      s.style.top = `${50 - Math.cos(a) * 37}%`;
      s.append(el('small', '', CATEGORY_LABELS[cat]), el('b', '', ''), el('span', '', ''));
      s.addEventListener('pointerenter', () => onHover(i));
      s.addEventListener('click', (e) => { e.preventDefault(); onPick(i); });
      this.ring.append(s);
      return s;
    });
    this.centre = el('div', 'cw-centre');
    this.ring.append(this.centre);
    this.wheel.append(this.ring);
    root.append(this.wheel);
    // Armour under the health bar.
    this.armorFill = el('div', 'rh-health-fill');
    this.armor = el('div', 'rh-health cw-armor');
    this.armor.setAttribute('role', 'meter');
    this.armor.setAttribute('aria-label', 'Body armour');
    this.armor.setAttribute('aria-valuemin', '0');
    this.armor.setAttribute('aria-valuemax', '100');
    this.armor.append(this.armorFill);
    if (hud?.health?.after) hud.health.after(this.armor);
    else root.append(this.armor);
    this.lastArmor = -1;
    // Scope and gas.
    this.scope = el('div', 'cw-scope');
    for (const c of ['cw-h', 'cw-v', 'cw-l', 'cw-r', 'cw-b']) this.scope.append(el('i', c));
    this.scopeText = el('b');
    this.scope.append(this.scopeText);
    this.gas = el('div', 'cw-gas');
    root.prepend(this.gas, this.scope); // under the rest of the HUD: the map and cards stay readable
    this.lastGas = -1;
    this.lastScope = null;
  }

  /** Draw the wheel's state: entries per category, the hovered sector and the centre text. */
  showWheel(state, open) {
    if (!this.ok) return;
    this.wheel.classList.toggle('open', !!open);
    if (!open) return;
    state.entries.forEach((e, i) => {
      const s = this.sectors[i];
      const chosen = e.items.find((it) => it.id === state.pick[e.cat]) ?? e.items[0];
      s.classList.toggle('empty', !chosen);
      s.classList.toggle('hover', i === state.hover);
      s.children[1].textContent = chosen ? chosen.label : '—';
      s.children[2].textContent = chosen && chosen.count != null ? String(Math.round(chosen.count)) : e.items.length > 1 ? `${e.items.length} items` : '';
      s.setAttribute('aria-label', `${CATEGORY_LABELS[e.cat]}: ${chosen ? chosen.label : 'empty'}`);
    });
    const c = state.choice();
    const e = state.entries[state.hover];
    this.centre.replaceChildren(document.createTextNode(c ? c.label : 'Empty'),
      el('span', '', c?.count != null ? `${Math.round(c.count)} rounds` : e ? CATEGORY_LABELS[e.cat] : ''),
      el('em', '', e && e.items.length > 1 ? 'Scroll for more' : ''));
  }

  setArmor(v) {
    if (!this.ok) return;
    const k = Math.max(0, Math.min(100, Math.round(v)));
    if (k === this.lastArmor) return;
    this.lastArmor = k;
    this.armor.classList.toggle('on', k > 0);
    this.armorFill.style.width = `${k}%`;
    this.armor.setAttribute('aria-valuenow', String(k));
  }

  setScope(zoom) {
    if (!this.ok || zoom === this.lastScope) return;
    this.lastScope = zoom;
    this.scope.classList.toggle('on', zoom > 0);
    this.scopeText.textContent = zoom > 0 ? `${zoom}×` : '';
  }

  setGas(k) {
    if (!this.ok) return;
    const v = Math.round(Math.max(0, Math.min(1, k)) * 50) / 50;
    if (v === this.lastGas) return;
    this.lastGas = v;
    this.gas.style.opacity = String(v * 0.85);
  }

  dispose() {
    if (!this.ok) return;
    for (const n of [this.wheel, this.armor, this.scope, this.gas]) n.remove();
  }
}
