// What a fire does to a building's structure goes through the shared damage API (destruct-state.js; contract in
// local/gameplay-dec12/destruction/NOTES.md): burn progress weakens and chars it, and the fire grid decides the
// moment it falls (frame houses to rubble, masonry to a gutted shell). When no destruction session is bound yet
// (the destruction view binds it when the city loads), a small stand-in keeps the fire playable: it re-tints the
// building darker as it chars and takes it out of the city mesh when it falls, so the fire's own ruin shows.
import {
  destruction, setBuildingBurn, charBuilding, collapseBuilding, buildingDamage, explodeAt, onDestruct,
} from './destruct-state.js';

/** The API collapses frame walls at about burn 0.85; the fire grid keeps that decision. */
export const BURN_CEILING = 0.8;

const SOOT = [0x1c, 0x19, 0x17];

/** Mix a '#rrggbb' colour toward soot by k (0..1). */
export function sooted(hex, k) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex ?? ''));
  const v = m ? parseInt(m[1], 16) : 0x808080;
  const c = [(v >> 16) & 255, (v >> 8) & 255, v & 255].map((x, i) => Math.round(x + (SOOT[i] - x) * k));
  return `#${c.map(x => x.toString(16).padStart(2, '0')).join('')}`;
}

const EMPTY = () => ({ triangles: 0, bounds: [0, 0, 0, 0, 0, 0], style: null, signs: [], warnings: [] });

export class StructureLink {
  constructor(view) {
    this.view = view;
    this.local = new Map(); // id -> {base, step, collapsed}
  }

  /** True once the destruction session exists (its view does the charring and collapse). */
  get shared() { return !!destruction(); }

  /** A call into the shared API; a failure there must not take the fire (or the frame) down with it. */
  safe(fn, fallback = null) {
    try { return fn(); } catch (err) {
      if (!this.warned) { this.warned = true; console.warn('Fire: destruction API call failed', err); }
      return fallback;
    }
  }

  /** Fire progress 0..1 (never lowered). */
  burn(id, burn) {
    if (this.shared) { this.safe(() => setBuildingBurn(id, Math.min(BURN_CEILING, burn))); return; }
    this.retint(id, burn);
  }

  /** Smoke staining on a neighbour (no structural effect). */
  char(id, char) {
    if (this.shared) { this.safe(() => charBuilding(id, char)); return; }
    this.retint(id, char * 0.6);
  }

  /** Bring it down at the fire's moment. Returns the style it fell in. */
  collapse(id, { masonry = false, point } = {}) {
    const style = masonry ? 'shell' : 'rubble';
    if (this.shared) {
      return this.safe(() => {
        collapseBuilding(id, { kind: 'fire', style, point });
        return buildingDamage(id)?.collapsed?.style ?? style;
      }, style);
    }
    const rec = this.record(id);
    if (!rec || rec.collapsed) return rec?.collapsed ?? style;
    rec.collapsed = style;
    if (style === 'rubble') this.view?.replaceBuilding?.(id, EMPTY);
    else this.retint(id, 1, true);
    return style;
  }

  /** 'rubble' | 'shell' | null. */
  collapsed(id) {
    if (this.shared) return this.safe(() => buildingDamage(id)?.collapsed?.style ?? null);
    return this.local.get(id)?.collapsed ?? null;
  }

  /** Openings knocked in its walls (vents for the fire). */
  holes(id) { return this.shared ? this.safe(() => buildingDamage(id)?.holes ?? [], []) : []; }

  /** A blast through the shared API (null without a session). */
  explode(point, energy, radius) {
    return this.shared ? this.safe(() => explodeAt(point, energy, { radius, source: 'fire' })) : null;
  }

  on(type, fn) { return onDestruct(type, fn); }

  /** Stand-in roof collapse: the pitched roof goes flat and black at the eaves. */
  roofGone(id) {
    const rec = this.record(id);
    if (!rec || rec.collapsed === 'rubble') return;
    rec.roofFlat = true;
    this.retint(id, 1, true);
  }

  record(id) {
    let rec = this.local.get(id);
    if (!rec) {
      const info = this.view?.buildingInfo?.(id);
      if (!info) return null;
      rec = { base: info.style, step: 0, collapsed: null };
      this.local.set(id, rec);
    }
    return rec;
  }

  /** Stand-in charring: four steps of darker walls, trim and roof. */
  retint(id, char, force = false) {
    const step = Math.min(4, Math.floor(char * 4 + 0.15));
    const rec = this.record(id);
    if (!rec || !rec.base || (!force && step <= rec.step) || rec.collapsed === 'rubble') return;
    rec.step = force ? 4 : step;
    const k = Math.min(0.92, rec.step * 0.23);
    const s = rec.base;
    const style = { ...s, wallColour: sooted(s.wallColour, k), trim: sooted(s.trim, k), roofColour: sooted(s.roofColour, Math.min(.95, k * 1.1)) };
    if (s.wall2 && typeof s.wall2 === 'object') style.wall2 = { ...s.wall2, colour: sooted(s.wall2.colour, k) };
    if (rec.roofFlat) { style.roof = 'flat'; style.roofColour = '#14110f'; }
    this.view?.setBuilding?.(id, { style });
  }
}
