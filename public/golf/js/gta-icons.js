// GTA V-style equipment silhouettes, drawn as inline SVG so they inherit the ink colour of the
// weapon wheel, radar card and pause menu. Wide 64x40 artboard, matching the reference sheet.
const NS = 'http://www.w3.org/2000/svg';

/** Category glyphs keyed by combat.js CATEGORIES. */
export const CATEGORY_ICONS = Object.freeze({
  handgun: [
    'M5 13h22l3-5h12l3 5h14v7H43l-1.5 4L44 35h-9l-2.5-12H17l-3 9H6l4-12H5z',
    'M38 17h7v4h-7z',
  ],
  smg: [
    'M3 15h9v-4h7v4h26l4 2h12v7H50l-2 5h-7l2-5H35l-2 10h-7l2-10H18l-5 10H5l6-12H3z',
    'M23 17h6v6h-6z',
  ],
  rifle: [
    'M2 23 10 14h8v4h13l2-4h8v5h22v6H44l-1 4h-7l1-4H27l-3 9h-7l2-9H9z',
    'M32 8h18v4H32z',
  ],
  sniper: [
    'M2 24 11 16h9l2 3h18v-3h15v3h8v6h-8v3H49v-4H36l-2 4H20l-2 8h-7l1-8H5z',
    'M30 6h20v5H30z',
  ],
  melee: [
    'M15 25c0-8 5-14 12-14h7c5 0 9 2 12 6l5 7c2 3 2 8-2 11l-7 4c-4 2-8 1-12-1l-9-6c-4-2-6-4-6-7z',
    'M23 21h22v3H23zM25 27h19v3H25z',
  ],
  shotgun: [
    'M3 19 11 12h9l2 3h37v6H23l-2 3h-7l-2 10H4l3-14H3z',
    'M47 10h8v5h-8z',
  ],
  special: [
    'M19 14h10V8h5l3 6h8l3 5v17a4 4 0 0 1-4 4H18a4 4 0 0 1-4-4V19z',
    'M22 8h8v6h-8zM25 24h12v4H25z',
  ],
  thrown: [
    'M25 4h14v7h-3l2 3h-11l2-3h-4z',
    'M19 17h26c4 3 7 7 7 12 0 6-8 8-20 8s-20-2-20-8c0-5 3-9 7-12z',
    'M23 20h18v4H23z',
  ],
});

/** A single category icon as an <svg> element. */
export function categoryIcon(cat, { className = '', title = '' } = {}) {
  if (typeof document === 'undefined') return null;
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 64 40');
  svg.setAttribute('aria-hidden', title ? 'false' : 'true');
  svg.setAttribute('focusable', 'false');
  if (className) svg.setAttribute('class', className);
  if (title) {
    const t = document.createElementNS(NS, 'title');
    t.textContent = title;
    svg.append(t);
  }
  for (const d of CATEGORY_ICONS[cat] ?? CATEGORY_ICONS.handgun) {
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('d', d);
    p.setAttribute('fill', 'currentColor');
    p.setAttribute('fill-rule', 'evenodd');
    svg.append(p);
  }
  return svg;
}

/** GTA V radar star, used by the wanted meter. */
export function starIcon(className = '') {
  if (typeof document === 'undefined') return null;
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  if (className) svg.setAttribute('class', className);
  const p = document.createElementNS(NS, 'path');
  p.setAttribute('d', 'M12 1.8l3.1 6.4 7 1-5.1 5 1.2 7-6.2-3.3L5.8 21l1.2-7-5.1-4.9 7-1z');
  p.setAttribute('fill', 'currentColor');
  p.setAttribute('stroke', 'currentColor');
  p.setAttribute('stroke-width', '1.2');
  p.setAttribute('stroke-linejoin', 'round');
  svg.append(p);
  return svg;
}
