// Weapon wheel, body-armour bar, riflescope and tear-gas haze as DOM overlays on the
// free-roam HUD. The wheel has eight dark translucent wedges around a ring, a white selected
// wedge, category silhouettes and counts, centre weapon name/count and the top-right stat card.
// Styles are injected once; nothing here runs per frame unless shown.
import { CATEGORIES, WEAPONS } from './combat.js';
import { categoryIcon } from './gta-icons.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const CX = 300, CY = 300, R_OUT = 252, R_IN = 136;

const CSS = `
.cw-wheel{position:absolute;inset:0;display:none;place-items:center;z-index:18;pointer-events:none;
  background:radial-gradient(circle at 50% 50%,rgba(0,0,0,.06) 0 22%,rgba(0,0,0,.3) 55%,rgba(0,0,0,.52) 100%)}
.cw-wheel.open{display:grid}
.cw-stage{position:relative;width:min(88vmin,650px);aspect-ratio:1;display:grid;place-items:center}
.cw-ring{position:relative;width:100%;height:100%;user-select:none;-webkit-user-select:none}
.cw-ring-svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}
.cw-wedge{fill:rgba(12,14,15,.74);stroke:rgba(255,255,255,.2);stroke-width:1.4;transition:fill .07s linear}
.cw-wedge.hover{fill:rgba(245,245,240,.97);stroke:#fff}
.cw-wedge.empty{fill:rgba(12,14,15,.56)}
.cw-wedge.hover.empty{fill:rgba(190,190,184,.62)}
.cw-toparc{fill:none;stroke:#48b7df;stroke-width:6;stroke-linecap:butt;opacity:.95}
.cw-sector{position:absolute;width:23%;aspect-ratio:1.6;transform:translate(-50%,-50%);padding:0;display:flex;flex-direction:column;
  align-items:center;justify-content:center;gap:2px;border:0;background:none;color:#f4f4ee;cursor:pointer;pointer-events:auto;
  text-shadow:0 1px 2px rgba(0,0,0,.85);transition:color .07s linear}
.cw-sector svg{display:block;width:72%;height:auto}
.cw-sector b{display:block;font:700 clamp(.8125rem,1.9vmin,1.125rem)/1 "Avenir Next Condensed","Roboto Condensed",sans-serif-condensed,"Arial Narrow",sans-serif;letter-spacing:.02em}
.cw-sector small{display:none}
.cw-sector.hover{color:#0c0d0e;text-shadow:none}
.cw-sector.empty{opacity:.55;cursor:default}
.cw-sector.empty.hover{opacity:.8}
.cw-centre{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:43%;text-align:center;color:#fbfbf7;
  pointer-events:none;text-shadow:0 2px 5px rgba(0,0,0,.9)}
.cw-centre::before{content:'';position:absolute;z-index:-1;left:50%;top:50%;width:124%;aspect-ratio:1;transform:translate(-50%,-50%);border-radius:50%;background:rgba(8,9,10,.6)}
.cw-centre strong{display:block;font:700 clamp(1.1875rem,3.1vmin,2.125rem)/1.02 "Avenir Next Condensed","Roboto Condensed",sans-serif-condensed,"Arial Narrow",sans-serif;text-transform:uppercase;letter-spacing:.015em}
.cw-centre span{display:block;margin-top:5px;font:600 clamp(.75rem,1.4vmin,.875rem)/1.2 "Avenir Next Condensed","Roboto Condensed",sans-serif-condensed,"Arial Narrow",sans-serif;color:#c9cac4;text-transform:uppercase;letter-spacing:.14em}
.cw-centre em{display:inline-block;margin-top:7px;padding:2px 9px;font:700 clamp(.875rem,2vmin,1.25rem)/1.25 "Avenir Next Condensed","Roboto Condensed",sans-serif-condensed,"Arial Narrow",sans-serif;font-style:normal;color:#fff;
  background:rgba(0,0,0,.38);border:1px solid rgba(255,255,255,.14)}
.cw-centre small{display:block;margin-top:7px;font:600 clamp(.75rem,1.3vmin,.8125rem)/1.3 "Avenir Next Condensed","Roboto Condensed",sans-serif-condensed,"Arial Narrow",sans-serif;color:#d5d6d0;text-transform:uppercase;letter-spacing:.08em}
.cw-stats{position:absolute;top:calc(18px + var(--safe-t,0px));right:calc(22px + var(--safe-r,0px));width:min(228px,27vw);
  padding:10px 13px 12px;background:rgba(8,9,10,.76);color:#f3f3ed;box-shadow:0 4px 18px rgba(0,0,0,.45);
  font:600 .75rem/1.15 "Avenir Next Condensed","Roboto Condensed",sans-serif-condensed,"Arial Narrow",sans-serif;letter-spacing:.04em;text-transform:uppercase;pointer-events:none}
.cw-stats[hidden]{display:none}
.cw-stats h4{margin:0 0 7px;font:600 .75rem/1.2 "Avenir Next Condensed","Roboto Condensed",sans-serif-condensed,"Arial Narrow",sans-serif;letter-spacing:.12em;color:#d7d8d2}
.cw-stat{margin-top:7px}
.cw-stat span{display:block;margin-bottom:4px}
.cw-stat i{display:block;height:5px;background:rgba(255,255,255,.15);overflow:hidden}
.cw-stat i b{display:block;height:100%;width:100%;transform:scaleX(0);transform-origin:0 50%;background:#f2f2ea;transition:transform .12s ease-out}
.cw-stat i b.plus{background:#8cc8e8}
.cw-hint{position:absolute;left:50%;bottom:calc(22px + var(--safe-b,0px));transform:translateX(-50%);padding:7px 18px;white-space:nowrap;
  background:rgba(8,9,10,.72);color:#f0f0ea;font:600 clamp(.75rem,1.4vmin,.875rem)/1.2 "Avenir Next Condensed","Roboto Condensed",sans-serif-condensed,"Arial Narrow",sans-serif;
  letter-spacing:.09em;text-transform:uppercase;pointer-events:none}
.cw-hint{display:flex;gap:18px}
.cw-hint kbd{display:inline-block;margin:0 6px 0 0;padding:1px 6px;border-radius:2px;background:#f1f1ea;color:#111;font:700 .75rem/1.3 "Avenir Next Condensed","Roboto Condensed",sans-serif-condensed,"Arial Narrow",sans-serif;letter-spacing:.03em}
.cw-armor{margin-top:2px;display:none}
.cw-armor.on{display:block}
.cw-armor .rh-health-fill{background:#4f9ed6}
.cw-scope{position:absolute;inset:0;display:none;pointer-events:none}
.cw-scope.on{display:block}
.cw-scope::before{content:'';position:absolute;inset:0;background:radial-gradient(circle at 50% 50%,transparent 0 33vmin,rgba(0,0,0,.55) 33.4vmin,#000 35vmin)}
.cw-scope i{position:absolute;background:rgba(10,10,10,.9)}
.cw-scope .cw-h{left:calc(50% - 35vmin);right:calc(50% - 35vmin);top:50%;height:1px}
.cw-scope .cw-v{top:calc(50% - 35vmin);bottom:calc(50% - 35vmin);left:50%;width:1px}
.cw-scope .cw-l,.cw-scope .cw-r{top:calc(50% - 2px);height:4px}
.cw-scope .cw-l{left:calc(50% - 35vmin);width:24vmin}.cw-scope .cw-r{right:calc(50% - 36vmin);width:24vmin}
.cw-scope .cw-b{left:calc(50% - 2px);width:4px;bottom:calc(50% - 35vmin);height:24vmin}
.cw-scope b{position:absolute;right:calc(50% - 33vmin);bottom:calc(50% - 30vmin);font:600 .75rem "Avenir Next Condensed","Roboto Condensed",sans-serif-condensed,"Arial Narrow",sans-serif;color:#b9c4c0}
.cw-gas{position:absolute;inset:0;pointer-events:none;opacity:0;
  background:radial-gradient(circle,rgba(236,236,214,.18),rgba(222,224,200,.62));transition:opacity .25s}
@media (max-width:760px),(max-height:560px){
  .cw-stage{width:min(92vmin,560px)}
  .cw-stats{width:min(182px,32vw);padding:7px 9px 8px;top:calc(8px + var(--safe-t,0px));right:calc(8px + var(--safe-r,0px))}
  .cw-stats h4{margin-bottom:3px}.cw-stat{margin-top:4px}.cw-stat span{margin-bottom:2px}.cw-stat i{height:4px}
  .cw-hint{bottom:calc(8px + var(--safe-b,0px));padding:5px 10px}
}
/* A short screen: the wheel fills the height, so the hint stands beside it. */
@media (max-height:560px) and (min-width:700px){
  .cw-hint{left:calc(12px + var(--safe-l,0px));transform:none;flex-direction:column;gap:6px}
}
`;

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}

function polar(deg, r) {
  const a = (deg * Math.PI) / 180;
  return [CX + Math.sin(a) * r, CY - Math.cos(a) * r];
}

/** SVG annulus wedge for wheel slot i (clockwise, 0 at the top). */
export function sectorPath(i, n = CATEGORIES.length, outer = R_OUT, inner = R_IN) {
  const step = 360 / n;
  const a0 = i * step - step / 2, a1 = i * step + step / 2;
  const [ox0, oy0] = polar(a0, outer), [ox1, oy1] = polar(a1, outer);
  const [ix1, iy1] = polar(a1, inner), [ix0, iy0] = polar(a0, inner);
  return `M${ox0.toFixed(2)} ${oy0.toFixed(2)}A${outer} ${outer} 0 0 1 ${ox1.toFixed(2)} ${oy1.toFixed(2)}L${ix1.toFixed(2)} ${iy1.toFixed(2)}A${inner} ${inner} 0 0 0 ${ix0.toFixed(2)} ${iy0.toFixed(2)}Z`;
}

/** Wheel category names, in CATEGORIES order. */
export const CATEGORY_LABELS = Object.freeze({ melee: 'Melee', handgun: 'Handguns', smg: 'Machine guns', shotgun: 'Shotguns', rifle: 'Assault rifles',
  sniper: 'Sniper rifles', thrown: 'Throwables', special: 'Heavy / special' });

/** Normalised stat bars for the weapon shown in the wheel's centre. */
export function weaponStats(id) {
  const w = WEAPONS[id];
  if (!w) return null;
  const clamp = (v) => Math.max(0.04, Math.min(1, v));
  return {
    damage: clamp((w.damage ?? 0) / 120),
    fireRate: clamp((w.rate ?? 0) / 14),
    accuracy: clamp(1 - (w.spread ?? 0) / 0.075),
    range: clamp((w.range ?? 0) / 480),
  };
}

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
    this.stage = el('div', 'cw-stage');
    this.ring = el('div', 'cw-ring');
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('class', 'cw-ring-svg');
    svg.setAttribute('viewBox', '0 0 600 600');
    svg.setAttribute('aria-hidden', 'true');
    this.wedges = CATEGORIES.map((cat, i) => {
      const p = document.createElementNS(SVG_NS, 'path');
      p.setAttribute('class', 'cw-wedge');
      p.setAttribute('d', sectorPath(i));
      p.dataset.cat = cat;
      svg.append(p);
      return p;
    });
    const arc = document.createElementNS(SVG_NS, 'path');
    arc.setAttribute('class', 'cw-toparc');
    arc.setAttribute('d', sectorPath(0, CATEGORIES.length, R_OUT + 5, R_OUT - 1));
    svg.append(arc);
    this.ring.append(svg);
    this.sectors = CATEGORIES.map((cat, i) => {
      const s = el('button', 'cw-sector');
      s.type = 'button';
      s.dataset.cat = cat;
      const a = (i / CATEGORIES.length) * Math.PI * 2;
      s.style.left = `${50 + Math.sin(a) * 32.3}%`;
      s.style.top = `${50 - Math.cos(a) * 32.3}%`;
      s.append(categoryIcon(cat), el('b', '', ''), el('small', '', CATEGORY_LABELS[cat]));
      s.addEventListener('pointerenter', () => onHover(i));
      s.addEventListener('focus', () => onHover(i));
      s.addEventListener('click', (e) => { e.preventDefault(); onPick(i); });
      this.ring.append(s);
      return s;
    });
    this.centre = el('div', 'cw-centre');
    this.ring.append(this.centre);
    this.stage.append(this.ring);
    this.wheel.append(this.stage);
    // Top-right stat card (Damage / Fire Rate / Accuracy / Range).
    this.statsBox = el('div', 'cw-stats');
    this.statsBox.setAttribute('aria-hidden', 'true');
    this.statsBox.append(el('h4', '', 'Weapon stats'));
    const statLabels = [['damage', 'Damage'], ['fireRate', 'Fire rate'], ['accuracy', 'Accuracy'], ['range', 'Range']];
    this.statFills = {};
    for (const [key, label] of statLabels) {
      const row = el('div', 'cw-stat');
      row.append(el('span', '', label));
      const track = el('i');
      const fill = el('b');
      track.append(fill);
      row.append(track);
      this.statsBox.append(row);
      this.statFills[key] = fill;
    }
    this.wheel.append(this.statsBox);
    this.hint = el('div', 'cw-hint');
    this.wheel.append(this.hint);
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

  /**
   * Draw the wheel's state: entries per category, the hovered sector and the centre text. Called on every frame
   * while the wheel is open, so it goes on only when the choice on it is new.
   * @param {'key'|'pad'|'toggle'|null} by what opened it, for the hint
   */
  showWheel(state, open, by = null) {
    if (!this.ok) return;
    const shown = open ? `${by}|${state.hover}|${state.entries.map((e) => { const it = e.items.find((i) => i.id === state.pick[e.cat]) ?? e.items[0]; return it ? `${it.id}:${it.count}:${e.items.length}` : ''; }).join()}` : '';
    if (shown === this.shown) return;
    this.shown = shown;
    this.wheel.classList.toggle('open', !!open);
    this.root?.classList.toggle('rh-wheel-open', !!open);
    if (!open) return;
    this.showHint(by);
    state.entries.forEach((e, i) => {
      const s = this.sectors[i];
      const chosen = e.items.find((it) => it.id === state.pick[e.cat]) ?? e.items[0];
      const hovered = i === state.hover;
      s.classList.toggle('empty', !chosen);
      s.classList.toggle('hover', hovered);
      s.children[1].textContent = chosen && chosen.count != null ? String(Math.round(chosen.count)) : '';
      s.setAttribute('aria-label', `${CATEGORY_LABELS[e.cat]}: ${chosen ? chosen.label : 'empty'}`);
      s.setAttribute('aria-pressed', String(hovered));
      this.wedges[i].classList.toggle('hover', hovered);
      this.wedges[i].classList.toggle('empty', !chosen);
    });
    const c = state.choice();
    const e = state.entries[state.hover];
    const idx = e && c ? Math.max(0, e.items.findIndex((it) => it.id === c.id)) : -1;
    const lines = [el('strong', '', c ? c.label : e ? 'Empty' : 'Weapons'), el('span', '', e ? CATEGORY_LABELS[e.cat] : 'Point at a slot')];
    if (e?.items.length > 1) lines.push(el('em', '', `${idx + 1} / ${e.items.length}`));
    if (c?.count != null) lines.push(el('small', '', `${Math.round(c.count)} rounds`));
    else if (e && !c) lines.push(el('small', '', 'Nothing here yet'));
    this.centre.replaceChildren(...lines);
    const stats = c ? weaponStats(c.id) : null;
    this.statsBox.hidden = !stats;
    if (stats) for (const [key, fill] of Object.entries(this.statFills)) fill.style.transform = `scaleX(${stats[key].toFixed(2)})`;
  }

  /** What to press, for the way the wheel was opened. */
  showHint(by) {
    const touch = document.body?.classList?.contains('touch');
    const steps = by === 'key' ? [['Q', 'Release to select'], ['Mouse', 'Point'], ['Scroll', 'Next in slot']]
      : by === 'pad' ? [['LB', 'Release to select'], ['Right stick', 'Point'], ['RB', 'Next in slot']]
        : touch ? [['Tap', 'a slot to select'], ['Gear', 'Close']] : [['Click', 'a slot to select'], ['Scroll', 'Next in slot']];
    this.hint.replaceChildren(...steps.map(([key, text]) => { const s = el('span', '', text); s.prepend(el('kbd', '', key)); return s; }));
  }

  setArmor(v) {
    if (!this.ok) return;
    const k = Math.max(0, Math.min(100, Math.round(v)));
    if (k === this.lastArmor) return;
    this.lastArmor = k;
    this.armor.classList.toggle('on', k > 0);
    this.armorFill.style.transform = `scaleX(${k / 100})`;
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
