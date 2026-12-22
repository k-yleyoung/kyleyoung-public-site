// Equipment silhouettes, drawn as inline SVG so they inherit the ink colour of the
// weapon wheel, radar card and pause menu. Every one is built from plain boxes and curves on a 64x40
// board, muzzle to the right; none is copied from a picture or another game.
const NS = 'http://www.w3.org/2000/svg';

/** Category glyphs keyed by combat.js CATEGORIES. */
export const CATEGORY_ICONS = Object.freeze({
  handgun: [
    'M10 9h42a2 2 0 0 1 2 2v7H10zM14 11v5h1.5v-5zM17 11v5h1.5v-5zM20 11v5h1.500v-5z', // slide
    'M11 6h4v2.600h-4zM48 6h3v2.600h-3z',
    'M11 19.500h33v3H33L31.5 28h-9L20 37H9.500L13 22.500h-2zM25.5 22.500l-1 3.400h5.300l.9-3.400z',
  ],
  smg: [
    'M14 12h30v10H14zM18 9h4v2.500h-4z',
    'M45 14.500h12v4H45zM50 10.500h2.500V14H50z',
    'M3 12h10v3H6v8H3z', // folded stock
    'M34 23.500h7L42.5 38h-7zM19 23.500h7.500L24 35h-7.500z',
    'M27.5 23.500h5.500v5h-6.500zM29 24.800l-.4 2.400h3v-2.400z',
  ],
  rifle: [
    'M2 15h11v8L6 28H2z',
    'M14 13h20v9H14zM18 9.500h13v2.500H18z',
    'M35 14h13v6.500H35zM38 16v2.600h1.600V16zM42 16v2.600h1.600V16z',
    'M49 15.800h13v2.600H49zM55 11.500h2.200V15H55z',
    'M26 23.500h7.500c.4 4.6 1.8 8.5 4.2 12l-6.6 2C28 33.5 26.4 29 26 23.500zM16.5 23.500H23L20.5 33H14z',
  ],
  sniper: [
    'M2 18l12-3h5.200v6H16l-8 8H2z',
    'M20 15.500h16V21H20zM37 17h9v4h-9zM47 17.200h16v2H47z',
    'M21 8.500h18v4H21zM40 7h5v7h-5zM15.5 7H20v7h-4.500zM24 12.500h2.500v2.300H24zM33 12.500h2.500v2.300H33z', // sight
    'M18.5 22.200h6L22 31h-6zM28 22.200h5v4.300h-5zM41 22.200h2.200L46 34h-2.200zM45.5 22.200h2.200L52 34h-2.200z',
  ],
  melee: [ // a closed hand, knuckles up
    'M16 8h2a3 3 0 0 1 3 3v11h-8V11a3 3 0 0 1 3-3z',
    'M25.5 6h2a3 3 0 0 1 3 3v13h-8V9a3 3 0 0 1 3-3z',
    'M35 7h2a3 3 0 0 1 3 3v12h-8V10a3 3 0 0 1 3-3z',
    'M44.5 9h2a3 3 0 0 1 3 3v10h-8V12a3 3 0 0 1 3-3z',
    'M14 23.500h19a3.3 3.3 0 0 1 0 6.600H18c-3 0-5-2.6-5-5.600a1 1 0 0 1 1-1zM38.5 23.500h11v2c0 2.6-2 4.6-4.6 4.600h-6.900a5 5 0 0 0 .5-6.600z',
    'M19 31.600h26V38H19z',
  ],
  shotgun: [
    'M2 19l11.5-4v7.200L5 30H2z',
    'M14.5 13H26v9H14.500zM27.5 13H62v3.200H27.500zM58.5 10.500h2V13h-2z',
    'M27.5 17.500H36v2.700h-8.500zM50.5 17.500H57v2.700h-6.500z',
    'M37 17.500h12.500v6H37zM40 19v3h1.300v-3zM43 19v3h1.300v-3zM46 19v3h1.300v-3z', // pump
    'M17 23.300h7.500v4.200H17zM18.5 23.300v2.700h4.400v-2.700z',
  ],
  special: [ // a fuel can
    'M17 14h24l6 6v15a3 3 0 0 1-3 3H17a3 3 0 0 1-3-3V17a3 3 0 0 1 3-3zM20 19.200l8.4 6.8-8.4 6.8 2 1.7 8.5-6.9 8.5 6.9 2-1.7-8.4-6.8 8.4-6.8-2-1.7-8.5 6.9-8.5-6.900z',
    'M19.5 12.600V7a2.5 2.5 0 0 1 2.5-2.500h13A2.5 2.5 0 0 1 37.5 7v5.600H34V8H23v4.600z',
    'M42 12.500l5-7.5 5 3.5-4.4 7.500z',
  ],
  thrown: [ // a grenade with its pin
    'M27 13.500h10c6 2.6 9 7 9 12.5 0 7-6 12-14 12s-14-5-14-12c0-5.5 3-9.9 9-12.500zM20.5 23v1.700h23V23zM20.5 29v1.700h23V29z',
    'M28 7h9v5h-9zM38.5 5.500H43L50 18l-2.8 1.800L40.5 9h-2z',
    'M20.5 4a5 5 0 1 1 0 10 5 5 0 0 1 0-10zm0 2.400a2.6 2.6 0 1 0 0 5.2 2.6 2.6 0 0 0 0-5.200zM25.8 8h1.700v2h-1.700z',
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

/** A five-pointed star, for the wanted meter. */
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
