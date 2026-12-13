// Local-only: the arsenal. Game stats and first-person models built from simple shapes.
import * as THREE from 'three';

// name, price, damage, shots/s, rounds, automatic, pellets, spread (rad), kick, reload s
export const GUNS = [
  ['glock', 'Glock 19', 80, 34, 5, 15, false, 1, .012, .018, 1.2],
  ['deagle', 'Gold Desert Eagle .50', 450, 80, 2.2, 7, false, 1, .012, .07, 1.6],
  ['magnum', '.44 Magnum Revolver', 350, 70, 1.8, 6, false, 1, .01, .06, 2.2],
  ['mp5', 'H&K MP5', 700, 26, 12, 30, true, 1, .024, .012, 1.8],
  ['p90', 'FN P90', 900, 24, 15, 50, true, 1, .028, .01, 2.2],
  ['spas', 'SPAS-12 Shotgun', 800, 16, 1.6, 8, false, 9, .07, .09, 2.8],
  ['ak', 'AK-47', 1100, 40, 9, 30, true, 1, .02, .028, 2.2],
  ['goldak', 'Gold AK-47', 2500, 45, 9.5, 40, true, 1, .018, .025, 2],
  ['ar', 'AR-15', 1200, 36, 8, 30, false, 1, .008, .02, 2],
  ['barrett', 'Barrett M82 .50', 3500, 300, .8, 10, false, 1, .001, .14, 3.2],
  ['minigun', 'M134 Minigun', 8000, 22, 40, 500, true, 1, .035, .006, 5],
].map(([id, name, price, damage, rate, mag, auto, pellets, spread, kick, reload]) => ({ id, name, price, damage, rate, mag, auto, pellets, spread, kick, reload }));
export const GUN = Object.fromEntries(GUNS.map(g => [g.id, g]));

const mats = new Map();
const mat = (color, metal = .6, rough = .38) => {
  const key = color + ':' + metal;
  if (!mats.has(key)) mats.set(key, new THREE.MeshStandardMaterial({ color, metalness: metal, roughness: rough, emissive: color, emissiveIntensity: .12 }));
  return mats.get(key);
};
const STEEL = 0x3b4046, BLACK = 0x24272b, WOOD = 0x8a5128, GOLD = 0xd9a92e, POLY = 0x31352f;

// Models point down -z; the grip is at the origin. Units are metres.
export function gunModel(id) {
  const g = new THREE.Group();
  const box = (w, h, d, c, x, y, z, rx = 0, metal) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c, metal ?? (c === WOOD || c === POLY ? .05 : .6))); m.position.set(x, y, z); m.rotation.x = rx; g.add(m); return m; };
  const tube = (r, len, c, x, y, z, sides = 12) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, sides), mat(c)); m.rotation.x = Math.PI / 2; m.position.set(x, y, z); g.add(m); return m; };
  const grip = c => { box(.032, .11, .05, c, 0, -.04, .01, .25); box(.008, .035, .06, BLACK, 0, -.005, -.04); };
  if (id === 'glock' || id === 'deagle') {
    const c = id === 'deagle' ? GOLD : BLACK, long = id === 'deagle' ? .27 : .19;
    grip(id === 'deagle' ? BLACK : POLY);
    box(.036, .045, long, c, 0, .045, -long / 2 + .05); box(.03, .022, long * .9, id === 'deagle' ? GOLD : POLY, 0, .014, -long / 2 + .055);
    for (let i = 0; i < 5; i++) box(.038, .03, .004, STEEL, 0, .048, .035 - i * .01);
    box(.008, .012, .008, BLACK, 0, .074, -long + .06); box(.022, .012, .008, BLACK, 0, .074, .04);
    tube(.009, .012, STEEL, 0, .048, -long + .045); box(.012, .03, .01, c, 0, .075, .055, -.4);
  } else if (id === 'magnum') {
    grip(WOOD);
    box(.03, .05, .07, STEEL, 0, .035, -.01); tube(.028, .055, STEEL, 0, .04, -.075, 6);
    tube(.012, .2, STEEL, 0, .055, -.2); box(.012, .014, .2, STEEL, 0, .072, -.2); box(.014, .018, .012, BLACK, 0, .085, -.29); tube(.007, .15, STEEL, 0, .037, -.18);
    box(.012, .03, .01, STEEL, 0, .075, .035, -.5);
  } else if (id === 'ak' || id === 'goldak') {
    const metal = id === 'goldak' ? GOLD : STEEL;
    grip(id === 'goldak' ? GOLD : WOOD);
    box(.045, .07, .26, metal, 0, .045, -.08); box(.042, .025, .2, metal, 0, .09, -.06);
    box(.04, .055, .2, WOOD, 0, .042, -.3); tube(.012, .34, metal, 0, .055, -.5); tube(.009, .22, metal, 0, .085, -.33);
    box(.012, .05, .012, metal, 0, .09, -.6); box(.02, .02, .03, metal, 0, .112, -.18);
    for (let i = 0; i < 4; i++) box(.028, .055, .05, metal, 0, -.01 - i * .04, -.13 - i * i * .009 - i * .008, -.14 * i);
    box(.035, .07, .2, WOOD, 0, .025, .15, .18); box(.04, .1, .02, BLACK, 0, .005, .25, .18);
  } else if (id === 'ar') {
    grip(POLY);
    box(.042, .065, .2, BLACK, 0, .045, -.06); box(.048, .05, .22, POLY, 0, .052, -.27); tube(.01, .2, STEEL, 0, .055, -.47); tube(.016, .06, BLACK, 0, .055, -.58);
    for (let i = 0; i < 12; i++) box(.02, .006, .012, BLACK, 0, .083, .02 - i * .034);
    box(.028, .15, .055, STEEL, 0, -.055, -.11, -.12); tube(.012, .14, BLACK, 0, .045, .11); box(.04, .1, .11, POLY, 0, .022, .21);
    tube(.022, .09, BLACK, 0, .115, -.05); box(.016, .025, .03, BLACK, 0, .093, -.05);
  } else if (id === 'mp5') {
    grip(BLACK);
    tube(.027, .26, BLACK, 0, .062, -.08); box(.04, .04, .2, BLACK, 0, .035, -.05); box(.046, .05, .13, POLY, 0, .045, -.27); tube(.01, .09, STEEL, 0, .062, -.38);
    for (let i = 0; i < 3; i++) box(.024, .07, .035, STEEL, 0, -.02 - i * .05, -.13 - i * .014, -.2 * i);
    box(.02, .025, .14, STEEL, 0, .05, .11); box(.032, .09, .025, BLACK, 0, .035, .19); box(.012, .03, .012, BLACK, 0, .1, -.2);
  } else if (id === 'p90') {
    box(.055, .09, .34, POLY, 0, .03, -.04); box(.05, .1, .1, POLY, 0, -.03, -.02, .3); box(.056, .04, .09, BLACK, 0, -.045, -.17, -.4);
    box(.034, .02, .28, 0x8a7550, 0, .088, -.05, 0, .1); box(.02, .04, .1, BLACK, 0, .12, -.12); tube(.011, .1, STEEL, 0, .045, -.25);
  } else if (id === 'spas') {
    grip(BLACK);
    box(.05, .075, .22, BLACK, 0, .045, -.06); tube(.018, .42, STEEL, 0, .068, -.38); tube(.015, .36, STEEL, 0, .032, -.35);
    box(.056, .056, .16, POLY, 0, .034, -.3); for (let i = 0; i < 6; i++) box(.06, .06, .008, BLACK, 0, .034, -.24 - i * .024);
    box(.014, .014, .26, STEEL, 0, .09, .1, -.15); box(.045, .09, .025, BLACK, 0, .085, .23);
  } else if (id === 'barrett') {
    grip(POLY);
    box(.06, .09, .42, 0x4a4f44, 0, .055, -.08); tube(.018, .6, STEEL, 0, .065, -.6); box(.06, .045, .08, BLACK, 0, .065, -.93);
    tube(.028, .26, BLACK, 0, .165, -.08); tube(.038, .05, BLACK, 0, .165, -.22); tube(.034, .04, BLACK, 0, .165, .06); box(.02, .045, .03, BLACK, 0, .122, -.08);
    box(.04, .11, .1, BLACK, 0, -.045, -.16); box(.055, .11, .2, POLY, 0, .03, .23);
    for (const s of [-1, 1]) box(.012, .2, .012, STEEL, s * .05, -.04, -.55, .5);
  } else {
    box(.14, .14, .2, BLACK, 0, .02, .04); box(.03, .1, .05, POLY, 0, .14, .04); box(.1, .03, .03, POLY, 0, .19, .04);
    const spin = new THREE.Group(); spin.position.set(0, .02, -.33); g.add(spin);
    for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3, m = new THREE.Mesh(new THREE.CylinderGeometry(.013, .013, .56, 8), mat(STEEL)); m.rotation.x = Math.PI / 2; m.position.set(Math.cos(a) * .045, Math.sin(a) * .045, 0); spin.add(m); }
    for (const z of [-.07, -.34, -.6]) tube(.064, .022, BLACK, 0, .02, z, 14);
    box(.08, .09, .12, 0x4c5a32, -.11, -.05, .03); g.userData.spin = spin;
  }
  g.userData.muzzle = { glock: -.15, deagle: -.23, magnum: -.31, ak: -.68, goldak: -.68, ar: -.62, mp5: -.44, p90: -.31, spas: -.6, barrett: -.98, minigun: -.63 }[id];
  return g;
}

// Two forearms and hands wrapped around whatever is held.
export function hands(long) {
  const g = new THREE.Group(), skin = mat(0xc99476, 0, .8), sleeve = mat(0x2b3440, 0, .9);
  const arm = (from, to) => {
    const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to), dir = b.clone().sub(a);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(.028, .045, dir.length(), 10), sleeve);
    m.position.copy(a).addScaledVector(dir, .5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()); g.add(m);
    const h = new THREE.Mesh(new THREE.SphereGeometry(.034, 12, 10), skin); h.scale.set(1, 1.15, 1.25); h.position.copy(b); g.add(h);
  };
  arm([.14, -.24, .28], [.008, -.045, .015]);
  arm([-.2, -.24, .12], long ? [-.012, -.005, -.27] : [-.018, -.055, .005]);
  return g;
}
