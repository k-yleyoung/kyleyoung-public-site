// Night-club patrons for the three fictional adult venues ("The Velvet Rail" / "Afterglow" / "The Gilt").
// Clothed, visibly adult (25-55) guests, bartender, DJ and two dance-floor guests. No performers, no lights.
// All characters are rigid-part rigs batched into 6 InstancedMeshes (6 draw calls). Fresh resources per call;
// update() is allocation-free.
import * as THREE from 'three';

const NB = 16, TAU = Math.PI * 2, SEAT_TOP = .47;
const PELVIS = 1, SPINE = 2, HEAD = 3, UA = 4, FA = 6, HAND = 8, TH = 10, SH = 12, FOOT = 14; // +0 left(+x), +1 right
const PARENT = [-1, 0, 1, 2, 2, 2, 4, 5, 6, 7, 1, 1, 10, 11, 12, 13];
const HI = 0, LO = 1, LIMB = 2, BOX = 3, CONE = 4, GLASS = 5;
const STAGE = [0, -6.3];

const THEMES = {
  rail: { a: '#7a1426', b: '#c9a45a', c: '#2a0f14', d: '#e8dcc4', e: '#5b2a1e', f: '#3d0d1a', liq: ['#b3541e', '#8e1b2a', '#d9a441', '#c46a2c'] },
  glow: { a: '#6a2bd9', b: '#19c9d8', c: '#14121f', d: '#f2f0fa', e: '#e0268f', f: '#2b2350', liq: ['#2fd6e8', '#d63bb5', '#8f5bff', '#e8f0ff'] },
  gilt: { a: '#145c3a', b: '#d9b45a', c: '#2a2114', d: '#f5e6c0', e: '#7a5a1e', f: '#0b2a1e', liq: ['#d9b45a', '#2fa36b', '#f0cc70', '#8a5a2a'] },
};
const INK = '#141318', DENIM = '#2c3a55', CHAR = '#2b2b31', TAN = '#8a6a4a';

// Guests: [name, age, female, scale, skin, hairStyle, hairColor, top, sleeve, bottom, shoe, boothX, boothZ, side, drink, extras]
const GUESTS = [
  ['Marisol', 34, 1, .97, '#b07a55', 'long', '#1b1210', 'a', 'none', INK, INK, -7.3, -2.3, -1, 'L', ''],
  ['Dorian', 41, 0, 1.02, '#6b4430', 'fade', '#120d0b', 'c', 'long', CHAR, '#3a2a1e', -7.3, -2.3, 1, 'R', 'beard jacket'],
  ['Priya', 29, 1, .95, '#c08e6a', 'bun', '#21140f', 'e', 'short', DENIM, '#d8d2c8', -7.3, 2.1, -1, 'R', ''],
  ['Walt', 52, 0, 1.0, '#e0b49a', 'crop', '#8f8a84', 'd', 'long', TAN, '#3a2a1e', -7.3, 2.1, 1, 'L', 'specs jacket beard'],
  ['Keiko', 38, 1, .94, '#e9c3a0', 'bob', '#0f0d0e', 'b', 'none', INK, '#7a1426', -7.3, 6.5, -1, 'L', ''],
  ['Andre', 31, 0, 1.03, '#4a2e22', 'curls', '#0e0a09', 'f', 'short', INK, '#ecebe6', -7.3, 6.5, 1, 'R', ''],
  ['Simone', 45, 1, .98, '#8d5a3c', 'curls', '#2a1a12', 'a', 'long', CHAR, INK, 7.3, -2.3, -1, 'R', 'specs'],
  ['Lukas', 27, 0, 1.0, '#d9a98a', 'crop', '#6e4a2a', 'b', 'short', DENIM, '#ecebe6', 7.3, -2.3, 1, 'L', 'jacket'],
];

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;

function localYaw(c, wx, wz, lim) {
  const dx = wx - c.x, dz = wz - c.z, cy = Math.cos(c.yaw), sy = Math.sin(c.yaw);
  const a = Math.atan2(cy * dx - sy * dz, sy * dx + cy * dz);
  return Math.max(-lim, Math.min(lim, a));
}

export function createNightPatrons(layout = {}) {
  const P = THEMES[layout?.nightclub] ?? THEMES.rail;
  const theme = THEMES[layout?.nightclub] ? layout.nightclub : 'rail';
  const col = (k) => (P[k] ?? k);
  const lists = [[], [], [], [], [], []];
  const rigs = [];
  const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3();

  function part(c, mesh, bone, px, py, pz, sx, sy, sz, color, rx = 0, ry = 0, rz = 0) {
    const m = new THREE.Matrix4().compose(_v.set(px, py, pz), _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ')), _s.set(sx, sy, sz));
    const p = { c, bone, m, slot: lists[mesh].length, color: new THREE.Color(color) };
    lists[mesh].push(p);
    if (c) c.parts.push(p);
    p.mesh = mesh;
    return p;
  }

  function makeChar(o) {
    const s = o.s, f = o.f;
    const c = {
      name: o.name, role: o.role, age: o.age, x: o.x, z: o.z, yaw: o.yaw, phase: o.phase, s, parts: [],
      off: new Float32Array(NB * 3), rot: new Float32Array(NB * 3),
      world: Array.from({ length: NB }, () => new THREE.Matrix4()),
      th: .44 * s, sh: .43 * s, ankle: .08 * s, torso: (f ? .42 : .45) * s, ua: .29 * s, fa: .26 * s,
      shoulder: (f ? .165 : .19) * s, hipW: (f ? .095 : .09) * s, drink: o.drink ?? null, side: o.side ?? 0,
    };
    const { off, th, sh, torso, ua, fa, shoulder, hipW } = c;
    const so = (b, x, y, z) => { off[b * 3] = x; off[b * 3 + 1] = y; off[b * 3 + 2] = z; };
    so(0, c.x, 0, c.z); so(PELVIS, 0, th + sh + c.ankle, 0); so(SPINE, 0, .08 * s, 0); so(HEAD, 0, torso + .09 * s, 0);
    for (let k = 0; k < 2; k++) {
      const sg = k ? -1 : 1;
      so(UA + k, sg * shoulder, torso - .035 * s, 0); so(FA + k, 0, -ua, 0); so(HAND + k, 0, -fa, 0);
      so(TH + k, sg * hipW, -.02 * s, 0); so(SH + k, 0, -th, 0); so(FOOT + k, 0, -sh, 0);
    }
    const skin = o.skin, top = col(o.top), bottom = col(o.bottom), outer = o.jacket ? col(o.jacket) : top;
    const skinD = new THREE.Color(skin).multiplyScalar(.86).getStyle();
    // Pelvis, torso, neck
    part(c, HI, PELVIS, 0, .03 * s, -.005 * s, hipW + (f ? .075 : .068) * s, .12 * s, .115 * s, o.skirt ? col(o.skirt) : bottom);
    if (o.belt) part(c, LIMB, SPINE, 0, .02 * s, 0, (f ? .14 : .152) * s, .035 * s, .11 * s, o.belt);
    part(c, LIMB, SPINE, 0, torso, 0, shoulder * .95, torso * .96, (f ? .105 : .115) * s, outer);
    part(c, HI, SPINE, 0, torso - .03 * s, -.005 * s, shoulder + .035 * s, .075 * s, .112 * s, outer);
    if (o.jacket) part(c, BOX, SPINE, 0, torso - .16 * s, .1 * s, .085 * s, .24 * s, .03 * s, top);
    if (o.skirt) part(c, CONE, PELVIS, 0, .07 * s, 0, .2 * s, .43 * s, .21 * s, col(o.skirt));
    part(c, LIMB, SPINE, 0, torso + .11 * s, .005 * s, .052 * s, .13 * s, .056 * s, skin);
    // Head + face
    const a = .095 * s, b = .118 * s, cz = .105 * s, hc = .1 * s;
    const surf = (x, y) => cz * Math.sqrt(Math.max(0, 1 - (x / a) ** 2 - (y / b) ** 2));
    part(c, HI, HEAD, 0, hc, 0, a, b, cz, skin);
    part(c, HI, HEAD, 0, hc - .062 * s, .012 * s, a * .78, b * .45, cz * .82, skin); // jaw
    const beard = o.beard;
    if (beard) part(c, HI, HEAD, 0, hc - .06 * s, .012 * s, a * .9, b * .42, cz * .86, o.hairC);
    for (let k = -1; k <= 1; k += 2) {
      const ex = .034 * s * k, ey = .012 * s;
      part(c, LO, HEAD, ex, hc + ey, surf(ex, ey) - .003 * s, .013 * s, .01 * s, .008 * s, '#1a1210');
      part(c, LO, HEAD, ex - .004 * s * k, hc + ey + .004 * s, surf(ex, ey) + .001 * s, .004 * s, .004 * s, .003 * s, '#f4efe8');
      part(c, BOX, HEAD, ex, hc + .037 * s, surf(ex, .037 * s) + .001 * s, .032 * s, .007 * s, .01 * s, o.hairC, 0, 0, -.1 * k);
      part(c, LO, HEAD, .094 * s * k, hc, -.008 * s, .016 * s, .03 * s, .02 * s, skinD);
      if (o.specs) part(c, BOX, HEAD, ex, hc + ey, surf(ex, ey) + .01 * s, .034 * s, .024 * s, .004 * s, '#2a2220');
    }
    part(c, LO, HEAD, 0, hc - .012 * s, surf(0, -.012 * s), .015 * s, .026 * s, .02 * s, skinD);
    const mz = Math.max(surf(0, -.05 * s), beard ? .1 * s : 0) + .002 * s;
    part(c, BOX, HEAD, 0, hc - .05 * s, mz, .034 * s, .008 * s, .01 * s, f ? '#8c3a3e' : '#7a4a40');
    // Hair
    const hcol = o.hairC, st = o.hair;
    if (st === 'fade') part(c, HI, HEAD, 0, hc + .03 * s, -.012 * s, a * 1.03, b * .92, cz * .97, hcol);
    else if (st === 'curls') part(c, HI, HEAD, 0, hc + .04 * s, -.03 * s, a * 1.3, b * 1.12, cz * 1.15, hcol);
    else part(c, HI, HEAD, 0, hc + .022 * s, -.012 * s, a * 1.07, b * .96, cz, hcol);
    if (st === 'bob' || st === 'long') part(c, HI, HEAD, 0, hc - .025 * s, -.02 * s, a * 1.16, b * .8, cz * 1.02, hcol);
    if (st === 'long') part(c, HI, HEAD, 0, hc - .12 * s, -.075 * s, .11 * s, .17 * s, .05 * s, hcol);
    if (st === 'bun') part(c, HI, HEAD, 0, hc + .085 * s, -.085 * s, .046 * s, .044 * s, .046 * s, hcol);
    if (st === 'pony') {
      part(c, HI, HEAD, 0, hc + .03 * s, -.115 * s, .036 * s, .036 * s, .036 * s, hcol);
      part(c, HI, HEAD, 0, hc - .07 * s, -.13 * s, .03 * s, .1 * s, .03 * s, hcol);
    }
    if (o.headphones) {
      for (let k = -1; k <= 1; k += 2) part(c, LO, HEAD, .1 * s * k, hc, 0, .026 * s, .042 * s, .042 * s, '#18181c');
      part(c, BOX, HEAD, 0, hc + .128 * s, 0, .19 * s, .018 * s, .03 * s, '#18181c');
    }
    // Limbs
    const sleeveU = o.sleeve === 'none' ? skin : outer, sleeveF = o.sleeve === 'long' ? outer : skin;
    const legU = o.skirt && !o.seated ? (o.tights ?? skin) : bottom, legL = o.skirt || o.dress ? (o.tights ?? skin) : bottom;
    for (let k = 0; k < 2; k++) {
      const sg = k ? -1 : 1;
      part(c, LO, UA + k, 0, 0, 0, .054 * s, .054 * s, .054 * s, sleeveU);
      part(c, LIMB, UA + k, 0, 0, 0, .05 * s, ua, .052 * s, sleeveU);
      part(c, LO, FA + k, 0, 0, 0, .043 * s, .043 * s, .043 * s, o.sleeve === 'short' ? skin : sleeveF);
      part(c, LIMB, FA + k, 0, 0, 0, .042 * s, fa, .042 * s, sleeveF);
      part(c, LO, HAND + k, 0, -.045 * s, .004 * s, .018 * s, .05 * s, .036 * s, skin);
      part(c, LO, HAND + k, -.006 * s * sg, -.025 * s, .03 * s, .012 * s, .026 * s, .012 * s, skin, .5);
      part(c, LO, TH + k, 0, 0, 0, .076 * s, .076 * s, .08 * s, legU);
      part(c, LIMB, TH + k, 0, 0, 0, .076 * s, th, .082 * s, legU);
      part(c, LO, SH + k, 0, 0, 0, .056 * s, .056 * s, .06 * s, legL);
      part(c, LIMB, SH + k, 0, 0, 0, .056 * s, sh, .058 * s, legL);
      part(c, BOX, FOOT + k, 0, -.045 * s, .045 * s, .088 * s, .07 * s, .24 * s, o.shoe);
      if (o.drink && (o.drink === 'L') === (k === 0)) {
        part(c, GLASS, HAND + k, 0, -.075 * s, .035 * s, .036, .11, .036, '#dfe9f2', Math.PI / 2);
        part(c, LIMB, HAND + k, 0, -.075 * s, .052 * s, .03, .075, .03, o.liquid, Math.PI / 2);
      }
      if (o.shaker && k === 1) {
        part(c, LIMB, HAND + k, 0, -.01 * s, .03 * s, .042, .2, .042, '#c9ccd2');
        part(c, LO, HAND + k, 0, -.21 * s, .03 * s, .03, .02, .03, '#a9adb5');
      }
    }
    rigs.push(c);
    return c;
  }

  // Booth guests (seated along side walls, facing the centre aisle).
  GUESTS.forEach((g, i) => {
    const [name, age, f, s, skin, hair, hairC, top, sleeve, bottom, shoe, bx, bz, side, drink, ex] = g;
    const left = bx < 0;
    makeChar({
      name, role: 'guest', age, f, s, skin, hair, hairC, top, sleeve, bottom, shoe, drink, side,
      liquid: P.liq[i % 4], seated: true, dress: f && sleeve === 'none', beard: ex.includes('beard'),
      specs: ex.includes('specs'), jacket: ex.includes('jacket') ? (i % 2 ? CHAR : '#3b3430') : null,
      x: left ? -8.24 : 8.24, z: bz + side * .6, yaw: left ? Math.PI / 2 : -Math.PI / 2, phase: i * 1.37 + .4,
    });
  });
  makeChar({ name: 'Theo', role: 'bartender', age: 36, f: 0, s: 1.01, skin: '#9a6748', hair: 'fade', hairC: '#16100d', beard: true,
    top: P.d, jacket: '#1b1a1f', sleeve: 'long', bottom: INK, belt: '#2a2018', shoe: INK, shaker: true, x: 7.43, z: 3.35, yaw: -Math.PI / 2, phase: .7 });
  makeChar({ name: 'Nadia', role: 'dj', age: 30, f: 1, s: .97, skin: '#c99872', hair: 'pony', hairC: theme === 'glow' ? '#3b1f63' : theme === 'gilt' ? '#4a3414' : '#2a1410',
    top: P.c, sleeve: 'short', bottom: CHAR, shoe: '#ecebe6', headphones: true, x: -3.85, z: 9.98, yaw: Math.PI, phase: 1.9 });
  makeChar({ name: 'Inez', role: 'dancer', age: 26, f: 1, s: .96, skin: '#a8714c', hair: 'long', hairC: '#3a2216', top: P.e, sleeve: 'none',
    bottom: INK, skirt: 'c', tights: '#1d1a22', shoe: INK, x: -1.68, z: 3.45, yaw: Math.PI - .45, phase: 0, side: 1 });
  makeChar({ name: 'Rafe', role: 'dancer', age: 33, f: 0, s: 1.02, skin: '#e3b796', hair: 'crop', hairC: '#2f2118', top: P.b, sleeve: 'short',
    bottom: '#22232b', belt: '#1a1a1a', shoe: '#ecebe6', x: 1.68, z: 3.45, yaw: Math.PI + .45, phase: .5, side: -1 });

  // Static served drink on the bar top.
  const served = part(null, GLASS, -1, 6.66, 1.13 + .062, 3.2, .038, .12, .038, '#dfe9f2');
  const servedLiq = part(null, LIMB, -1, 6.66, 1.13 + .1, 3.2, .032, .085, .032, P.liq[2]);

  const guests = rigs.filter((c) => c.role === 'guest');
  for (let i = 0; i < guests.length; i += 2) {
    const a = guests[i], b = guests[i + 1];
    a.partnerYaw = localYaw(a, b.x, b.z, 1.2); b.partnerYaw = localYaw(b, a.x, a.z, 1.2);
  }
  for (const c of rigs) c.stageYaw = localYaw(c, STAGE[0], STAGE[1], 1.15);

  // Geometry / materials (fresh per room).
  const limbG = new THREE.CylinderGeometry(1, .84, 1, 10, 1).translate(0, -.5, 0);
  const coneG = new THREE.CylinderGeometry(.62, 1, 1, 14, 1).translate(0, -.5, 0);
  const geos = [new THREE.SphereGeometry(1, 16, 12), new THREE.SphereGeometry(1, 8, 6), limbG, new THREE.BoxGeometry(1, 1, 1), coneG,
    new THREE.CylinderGeometry(1, .8, 1, 12, 1)];
  const group = new THREE.Group();
  group.name = 'night-patrons';
  const names = ['patrons-round', 'patrons-detail', 'patrons-limbs', 'patrons-blocks', 'patrons-skirts', 'patrons-glassware'];
  const meshes = geos.map((g, i) => {
    const mat = i === GLASS
      ? new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .08, metalness: .1, transparent: true, opacity: .38, depthWrite: false })
      : new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: i === BOX ? .5 : .68, metalness: 0 });
    const m = new THREE.InstancedMesh(g, mat, Math.max(1, lists[i].length));
    m.count = lists[i].length;
    m.name = names[i];
    m.frustumCulled = false;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (const p of lists[i]) m.setColorAt(p.slot, p.color);
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    if (i === GLASS) m.renderOrder = 2;
    group.add(m);
    return m;
  });
  meshes[GLASS].setMatrixAt(served.slot, served.m);
  meshes[LIMB].setMatrixAt(servedLiq.slot, servedLiq.m);

  const _L = new THREE.Matrix4(), _M = new THREE.Matrix4(), _E = new THREE.Euler();
  const R = (c, b, x, y, z) => { const r = c.rot; r[b * 3] = x; r[b * 3 + 1] = y; r[b * 3 + 2] = z; };

  // Standing legs: knee bend k keeps soles planted; sway dx shifts the pelvis sideways.
  function stand(c, k, dx = 0) {
    const hip = (c.th + c.sh) * Math.cos(k), lean = Math.atan2(dx, hip);
    c.off[PELVIS * 3] = dx; c.off[PELVIS * 3 + 1] = hip + c.ankle + .02 * c.s;
    for (let j = 0; j < 2; j++) { R(c, TH + j, -k, 0, -lean); R(c, SH + j, 2 * k, 0, 0); R(c, FOOT + j, -k, 0, lean); }
  }
  function arm(c, j, ux, uz, fx, hz = 0, uy = 0) {
    const sg = j ? -1 : 1;
    R(c, UA + j, ux, uy * sg, uz * sg); R(c, FA + j, fx, 0, 0); R(c, HAND + j, 0, 0, hz * sg);
  }

  function poseGuest(c, t, beat, tip) {
    const ph = c.phase;
    const talk = smooth(.05, .6, Math.sin(t * .21 + ph * 3.1));
    const cheer = Math.max(.75 * smooth(.6, .95, Math.sin(t * .17 + ph * 5)), smooth(.12, .55, tip * (.75 + .25 * Math.sin(ph * 7))));
    const sip = smooth(.8, .97, Math.sin(t * .31 + ph * 2.3)) * (1 - cheer);
    const hipY = SEAT_TOP + .085 * c.s, kneeY = c.sh * Math.cos(.15) + c.ankle;
    const alpha = Math.acos(Math.max(-.2, Math.min(1, (hipY - .02 * c.s - kneeY) / c.th)));
    c.off[PELVIS * 3 + 1] = hipY;
    R(c, PELVIS, 0, 0, 0);
    for (let j = 0; j < 2; j++) {
      const sg = j ? -1 : 1, tap = j === (c.side > 0 ? 0 : 1) ? .05 * Math.max(0, Math.sin(beat * TAU)) * (1 - talk) : 0;
      R(c, TH + j, -alpha, 0, .07 * sg); R(c, SH + j, alpha - .15, 0, 0); R(c, FOOT + j, .15 - tap, 0, -.07 * sg);
    }
    const look = mix(c.stageYaw, c.partnerYaw, talk);
    R(c, SPINE, -.12 + .1 * talk - .05 * cheer, look * .22, 0);
    R(c, HEAD, -.04 - .16 * sip + .05 * Math.sin(t * 5.3 + ph) * talk + .035 * Math.sin(beat * TAU) * (1 - talk), look * .6, .05 * Math.sin(t * .7 + ph) * talk);
    const dj = c.drink === 'L' ? 0 : 1, fj = 1 - dj;
    arm(c, dj, -.32 - .3 * sip, -.06 - .1 * sip, -1.25 - 1.05 * sip);
    const g = Math.sin(t * 3.3 + ph);
    const restX = mix(-.35, -.5 + .12 * g, talk), restF = mix(-.85, -1.35 + .3 * g, talk);
    const pump = .18 * Math.sin(beat * TAU);
    arm(c, fj, mix(restX, -2.65 + pump, cheer), mix(.05 + .12 * talk, .28, cheer), mix(restF, -.35 - pump, cheer), .3 * g * talk);
  }

  function poseDancer(c, t, beat, tip) {
    const e = .85 + .45 * tip, ph = c.phase * Math.PI, b = beat * TAU, hb = beat * Math.PI + ph;
    const k = .12 + .16 * e * (.5 + .5 * Math.cos(b));
    stand(c, k, .035 * e * Math.sin(hb));
    R(c, PELVIS, 0, .14 * e * Math.sin(hb), 0);
    R(c, SPINE, .06 + .04 * Math.cos(b), -.2 * e * Math.sin(hb), -.06 * e * Math.sin(hb));
    R(c, HEAD, .09 * e * Math.sin(b), .1 * Math.sin(hb * .5 + c.side), .05 * Math.sin(hb));
    const up = smooth(.4, .9, Math.sin(t * .23 + c.phase * 4) + tip);
    for (let j = 0; j < 2; j++) {
      const alt = Math.sin(hb + j * Math.PI);
      arm(c, j, mix(-.55 - .35 * alt * e, -2.5 + .2 * alt, up), mix(.22 + .1 * alt, .35, up), mix(-1.45 - .3 * Math.sin(b), -.5, up), .4 * alt, .1 * alt);
    }
  }

  function poseDJ(c, t, beat) {
    const b = beat * TAU;
    stand(c, .06 + .05 * (.5 + .5 * Math.cos(b)));
    R(c, PELVIS, 0, 0, 0);
    R(c, SPINE, .16, .05 * Math.sin(t * .5), 0);
    const cue = smooth(.55, .9, Math.sin(t * .37 + 1));
    R(c, HEAD, .02 + .13 * Math.max(0, Math.cos(b)), mix(.1 * Math.sin(t * .6), .25, cue), mix(0, .28, cue));
    arm(c, 0, mix(-.75, -.55, cue), mix(-.12, 1.25, cue), mix(-.32 + .05 * Math.sin(t * 1.7), -2.35, cue), 0);
    const scratch = smooth(.2, .7, Math.sin(t * .29 + 2.2));
    arm(c, 1, -.75 + .06 * Math.sin(t * 9.5) * scratch, -.14 + .08 * Math.sin(t * 2.3), -.32 + .07 * Math.sin(t * 9.5 + 1) * scratch, .3 * Math.sin(t * 1.3));
  }

  function poseBartender(c, t, beat) {
    const u = ((t + c.phase) % 9) / 9;
    const shake = smooth(.02, .1, u) * (1 - smooth(.45, .55, u)), pour = smooth(.48, .58, u) * (1 - smooth(.78, .9, u));
    const osc = Math.sin(t * TAU * 3.2) * shake;
    stand(c, .05);
    R(c, PELVIS, 0, 0, 0);
    R(c, SPINE, .04 + .12 * pour, mix(.05 * Math.sin(t * .4), .25, shake), 0);
    R(c, HEAD, .05 + .14 * pour + .03 * Math.sin(beat * TAU), mix(.15 * Math.sin(t * .23), -.15, shake), 0);
    const rx = mix(mix(-.45, -1.0 + .2 * osc, shake), -1.1, pour), rf = mix(mix(-.6, -1.7 - .25 * osc, shake), -.35, pour);
    arm(c, 1, rx, mix(mix(-.05, .1, shake), -.1, pour), rf, mix(0, -1.3, pour));
    arm(c, 0, mix(mix(-.45, -.95 + .2 * osc, shake), -.5, pour), mix(-.05, -.25, shake), mix(mix(-.6, -1.9 - .25 * osc, shake), -.8, pour));
  }

  // Optional fright overlay (interior-fray.js): q = {x, z, yaw: where they are now; stand: up out of
  // the seat; run: stride phase while running; w: ducking with the arms over the head; hands: hands
  // up; gone: left the room}. Blends over the pose above.
  const B = (c, b, x, y, z, w) => { const r = c.rot, i = b * 3; r[i] = mix(r[i], x, w); r[i + 1] = mix(r[i + 1], y, w); r[i + 2] = mix(r[i + 2], z, w); };
  function fright(c, q) {
    c.off[0] = Number.isFinite(q.x) ? q.x : c.x; c.off[1] = q.gone ? -60 : 0; c.off[2] = Number.isFinite(q.z) ? q.z : c.z;
    if (Number.isFinite(q.yaw)) c.rot[1] = q.yaw;
    c.rot[0] = 0;
    if (q.gone) return;
    if (q.down) {
      // Slumped in the seat, or flat on the floor.
      if (c.role === 'guest' && !q.stand) {
        B(c, SPINE, .95, 0, .25, 1); B(c, HEAD, .55, 0, .35, 1);
        for (let j = 0; j < 2; j++) arm(c, j, -.15, .2, -.25, 0);
      } else { stand(c, .05); c.rot[0] = -1.5; c.off[1] = .16; for (let j = 0; j < 2; j++) arm(c, j, -.4, .5, -.3, 0); }
      return;
    }
    const run = Number.isFinite(q.run) ? 1 : 0, w = Math.min(1, Math.max(0, q.w || 0)), h = Math.min(1, Math.max(0, q.hands || 0));
    if (q.stand || run) {
      stand(c, mix(.1, .9, w));
      R(c, PELVIS, 0, 0, 0);
      const s = run ? Math.sin(q.run) : 0;
      for (let j = 0; j < 2; j++) {
        const sg = j ? -1 : 1, swing = .62 * s * sg;
        R(c, TH + j, -mix(.1, .9, w) - swing - .12 * run, 0, 0);
        R(c, SH + j, 2 * mix(.1, .9, w) + run * (.35 + .75 * Math.max(0, swing)), 0, 0);
        R(c, FOOT + j, -mix(.1, .9, w) + .2 * run, 0, 0);
        arm(c, j, -.3 + .7 * s * sg * run, .1, -1.5 * run - .4, 0);
      }
      R(c, SPINE, .28 * run, 0, 0);
      R(c, HEAD, -.1 * run, 0, 0);
    }
    if (w > 0) {
      B(c, SPINE, q.stand || run || c.role !== 'guest' ? .55 : .78, 0, 0, w);
      B(c, HEAD, .38, 0, 0, w);
      for (let j = 0; j < 2; j++) { const sg = j ? -1 : 1; B(c, UA + j, -2.75, 0, .2 * sg, w); B(c, FA + j, -2.1, 0, 0, w); }
    }
    if (h > 0) {
      B(c, SPINE, -.08, 0, 0, h);
      for (let j = 0; j < 2; j++) { const sg = j ? -1 : 1; B(c, UA + j, -2.45, 0, .55 * sg, h); B(c, FA + j, -1.15, 0, 0, h); }
    }
  }

  function update(time = 0, beat = 0, tip = 0, react = null) {
    const t = +time || 0, bt = +beat || 0, tp = Math.min(1, Math.max(0, +tip || 0));
    for (let n = 0; n < rigs.length; n++) {
      const c = rigs[n];
      if (c.role === 'guest') poseGuest(c, t, bt, tp);
      else if (c.role === 'dancer') poseDancer(c, t, bt, tp);
      else if (c.role === 'dj') poseDJ(c, t, bt);
      else poseBartender(c, t, bt);
      c.rot[1] = c.yaw;
      if (react?.[n]) fright(c, react[n]);
      const { off, rot, world } = c;
      for (let i = 0; i < NB; i++) {
        _L.makeRotationFromEuler(_E.set(rot[i * 3], rot[i * 3 + 1], rot[i * 3 + 2], 'YXZ'));
        _L.setPosition(off[i * 3], off[i * 3 + 1], off[i * 3 + 2]);
        if (i === 0) world[0].copy(_L); else world[i].multiplyMatrices(world[PARENT[i]], _L);
      }
      const parts = c.parts;
      for (let i = 0; i < parts.length; i++) {
        const p = parts[i];
        meshes[p.mesh].setMatrixAt(p.slot, _M.multiplyMatrices(world[p.bone], p.m));
      }
    }
    for (let i = 0; i < meshes.length; i++) meshes[i].instanceMatrix.needsUpdate = true;
  }

  update(0, 0, 0);
  const characters = rigs.map((c) => ({ name: c.name, role: c.role, age: c.age, ankle: c.ankle, home: [c.x, c.z], world: c.world }));
  group.userData.patrons = { theme, count: rigs.length, roles: characters.map((c) => c.role), ages: characters.map((c) => c.age) };
  return { group, update, characters };
}
