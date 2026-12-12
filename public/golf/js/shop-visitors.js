// Ambient shop activity in the standalone interior scenes. Visitors are purely
// visual. Neither the interaction targets nor the avatar collision map changes.
import * as THREE from 'three';
import { SUPERCENTER } from './retail-frontage.js';
import { Mesher } from './vehicles-view.js';
import { RIDGE_RAIL_ARMORY } from './armory-layout.js';

const { sin, cos, PI, hypot, atan2, min, max } = Math;
const cap = THREE.MathUtils.clamp;
export const SHOP_VISITORS = 14;

// Short, fixture-relative lanes end before cross aisles. The stop facing
// differs from the travel direction so browsers turn to inspect the goods.
function visitors(layout, env) {
  const market = layout.venue === 'supercenter' && layout.id === SUPERCENTER;
  const resale = layout.profile === RIDGE_RAIL_ARMORY;
  if (!market && !resale && !layout.kingdom && !layout.boji && !layout.roller && !layout.seasons) return [];
  const cast = [];
  function add(id, role, look, x, z, heading, dx = 0, dz = 0) {
    const length = hypot(dx, dz);
    for (let i = 0; i <= 12; i++) {
      const u = i / 6 - 1;
      if (env.blocked(x + dx * u, z + dz * u, 0.39)) return;
    }
    const staff = role === 'staff';
    const state = {
      id,
      civilian: true,
      x,
      z,
      y: 0,
      heading,
      t: 0,
      glance: 0,
      greeting: 0,
      look,
      floorAt: env.floorAt,
      anim: staff ? 'chat' : 'browse',
      ...(staff ? { pack: false, outfit: market ? 2 : 1, tint: market ? 0x2372c7 : 0xa66542 } : {}),
    };
    cast.push({
      state,
      role,
      x,
      z,
      heading,
      dx,
      dz,
      length,
      phase: (id * 2.79) % 7.4,
      clock: 0,
      offset: 0,
      approach: false,
      hold: 0,
    });
  }
  if (layout.kingdom) {
    const { barX,barZ } = layout.kingdom;
    add(8411,'staff',[3,2,0,10],barX+.82,barZ+.35,-PI/2);
    add(8412,'browse',[1,5,0,2],-1.65,7.48,PI,.47);
    add(8413,'browse',[5,1,3,11],-2.18,-7.95,0,.64);
  }
  if (layout.boji) {
    add(8421,'staff',[1,2,4,9],-7.78,-1.10,PI/2,0,.47);
    add(8422,'browse',[4,3,5,6],.24,-2.05,0,.62);
    add(8423,'browse',[2,5,1,7],-4.37,2.04,PI,.33);
  }
  if (layout.roller) add(8431,'staff',[4,9,3,5],-5.53,12.75,PI/2,0,.62);
  if (layout.seasons) add(8441,'browse',[3,5,4,14],-3.36,1.65,PI,.32);
  if (market) {
    for (const q of layout.props) {
      if (q.checkout === 1) add(8201, 'staff', [1, 0, 1, 11], q.x + 0.29, q.z + 0.9, 0);
      if (q.checkout === 4) add(8202, 'staff', [4, 0, 0, 16], q.x + 0.31, q.z + 0.9, 0);
      if (q.checkout === 4) add(8208, 'bag', [0, 5, 0, 6], q.x + 0.21, q.z - 0.98, PI);
      if (q.checkout === 2) add(8203, 'bag', [2, 3, 3, 13], q.x - 0.15, q.z - 0.96, PI, 0.49);
      if (q.aisle === 1) add(8204, 'browse', [2, 1, 4, 13], q.x + 1.19, q.z, -PI * 0.5, 0, 1.28);
      if (q.aisle === 3) add(8205, 'browse', [1, 9, 5, 2], q.x - 1.36, q.z, PI * 0.5, 0, 1.46);
      if (q.aisle === 5) add(8206, 'bag', [5, 7, 3, 10], q.x + 1.21, q.z, -PI * 0.5, 0, 1.56);
      if (q.aisle === 8) add(8207, 'browse', [3, 5, 0, 6], q.x - 1.42, q.z, PI * 0.5, 0, 1.18);
    }
    // The two shallow service desks open onto the cross aisle.
    add(8209, 'staff', [3, 2, 1, 7], -4.72, 0.22, 0.16);
    add(8210, 'staff', [0, 0, 0, 13], 3.11, 0.53, -0.73);
    add(8211, 'browse', [1, 6, 1, 18], -8.58, 8.16, PI, 1.41);
    add(8212, 'bag', [2, 1, 0, 2], 7.58, 8.31, PI, 1.52);
    add(8213, 'browse', [0, 8, 1, 11], -2.56, -0.17, 2.64);
  }
  if (resale) {
    const counter = layout.props.find((p) => p.kind === 'counter');
    if (counter) add(8311, 'staff', [2, 0, 0, 9], counter.x - 0.28, counter.z - 0.94, PI);
    for (const q of layout.props) {
      if (q.kind === 'pawn-guitars' && q.x > 0) add(8312, 'browse', [1, 1, 0, 11], q.x, q.z + 1.33, 0, 0.69);
      if (q.kind === 'pawn-records' && q.x > 0) add(8313, 'bag', [3, 3, 2, 1], q.x, q.z + 1.11, 0, 0.73);
      if (q.kind === 'pawn-records' && q.x < 0) add(8314, 'browse', [1, 6, 0, 16], q.x, q.z - 1.18, PI, 0.69);
    }
    add(8315, 'bag', [0, 5, 0, 12], -5.56, 1.45, -1.91);
  }
  return cast;
}

const wrap = (a) => atan2(sin(a), cos(a));
function move(person, env, player, contact, dt, still) {
  const { state: s, role, x, z, heading, dx, dz, length, phase } = person;
  const staff = role === 'staff';
  if (!dt && person.clock) return;
  person.clock += dt;
  let tx = x,
    tz = z,
    yaw = heading;
  if (length && !still) {
    // Wait at both ends. Smooth the last step before the browsing pose.
    const span = (2 * length) / 0.93;
    const visit = span + 3.6 + phase * 0.27;
    const age = (person.clock + phase * 1.71) % (visit * 2);
    const go = age < visit ? 1 : -1;
    const u = min(1, (age % visit) / span);
    const progress = go * (u * u * (3 - 2 * u) * 2 - 1);
    tx += dx * progress;
    tz += dz * progress;
    if (u < 0.97) yaw = atan2(go * dx, -go * dz);
  }
  const pd = hypot(player.x - s.x, player.z - s.z);
  const angle = atan2(player.x - s.x, s.z - player.z);
  // Yield to the visitor before their shoulder reaches us. Keep the side
  // until they pass, and ease back to the original display afterwards.
  // A moving shopper makes room across the aisle. A stationary
  // associate stays on their own side of the counter.
  const sidex = length ? dz / length : cos(heading),
    sidez = length ? -dx / length : sin(heading);
  const nearby = contact && hypot(contact.x - s.x, contact.z - s.z) < pd ? contact : player;
  const lateral = (nearby.x - tx) * sidex + (nearby.z - tz) * sidez;
  const depth = (nearby.x - tx) * sidez - (nearby.z - tz) * sidex;
  const gap = hypot(lateral, depth);
  if (gap < 1.14 && !person.offset) {
    const sign = lateral > 0 ? -1 : 1;
    for (const way of [sign, -sign]) {
      if (!env.blocked(tx + way * sidex * 0.87, tz + way * sidez * 0.87, 0.37)) {
        person.offset = way;
        break;
      }
    }
  } else if (gap > 1.68) person.offset = 0;
  if (person.offset) {
    const weight = THREE.MathUtils.smoothstep(1.36 - gap, 0, 0.64);
    tx += person.offset * sidex * 0.87 * weight;
    tz += person.offset * sidez * 0.87 * weight;
  }
  const distance = hypot(tx - s.x, tz - s.z);
  const step = min(distance, (person.offset ? 2.28 : 1.1) * dt);
  if (step > 0) {
    const x = s.x + ((tx - s.x) * step) / distance,
      z = s.z + ((tz - s.z) * step) / distance;
    if (!env.blocked(x, z, 0.356)) {
      s.x = x;
      s.z = z;
    } else if (!env.blocked(x, s.z, 0.356)) s.x = x;
    else if (!env.blocked(s.x, z, 0.356)) s.z = z;
  }
  const face = wrap(angle - heading);
  const greets = staff && pd < 3.24 && Math.abs(face) < 1.44;
  if (greets && !person.approach && !still) person.hold = 1.3;
  if (greets || pd > 3.9) person.approach = greets;
  person.hold = max(0, person.hold - dt);
  if (greets) yaw = heading + face * 0.48;
  s.glance = still ? 0 : cap(wrap(angle - yaw), -0.69, 0.69) * (greets ? 1 : pd < 2.03 ? 0.46 : 0);
  s.greeting = still ? 0 : min(1, person.hold * 4, (1.3 - person.hold) * 4);
  const speed = step / max(0.00001, dt);
  if (speed > 0.34 && !person.offset && distance > 0.06) yaw = atan2(tx - s.x, s.z - tz);
  s.heading += cap(wrap(yaw - s.heading), -4.5 * dt, 4.5 * dt);
  const moving = speed > 0.29 && !still;
  s.anim = moving ? 'walk' : staff ? 'chat' : 'browse';
  if (role === 'bag') s.anim = moving ? 'carry-walk' : 'carry-browse';
  s.t = still ? phase : person.clock + phase;
  s.y = env.floorAt(s.x, s.z);
}

// Low soft penumbra in one instanced batch, owned and released with the
// room meshes. The outer vertex ring fades to the floor via vertex alpha.
function contacts(n) {
  const geo = new THREE.CircleGeometry(1, 18);
  geo.rotateX(-PI / 2);
  const color = new Float32Array(geo.attributes.position.count * 4);
  color[3] = 0.46;
  geo.setAttribute('color', new THREE.BufferAttribute(color, 4));
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false });
  const blob = new THREE.InstancedMesh(geo, mat, n);
  blob.name = 'Shop visitor contact shade';
  blob.frustumCulled = false;
  return blob;
}

// Slightly curved clip-on cards follow the shirt's existing torso matrix.
function cards(market) {
  const m = new Mesher();
  const base = market ? [0.08, 0.23, 0.51] : [0.039, 0.052, 0.046];
  const cream = [0.979, 0.903, 0.742];
  function stripe(x, y, w, h, d, c) {
    const z = (market ? -0.183 : -0.166) + 0.261 * (x - 0.042) - d;
    m.box(w, h, 0.004, x, y, z, c, 0, -0.259, 0);
  }
  stripe(0.086, 0.381, 0.091, 0.059, 0, base);
  stripe(0.086, 0.374, 0.084, 0.036, 0.004, cream);
  stripe(0.086, 0.375, 0.056, 0.007, 0.007, base);
  stripe(0.086, 0.4, 0.043, 0.005, 0.005, [1, 0.654, 0.092]);
  stripe(0.086, 0.418, 0.016, 0.021, 0, [0.29, 0.33, 0.38]);
  const mesh = new THREE.InstancedMesh(
    m.build(),
    new THREE.MeshLambertMaterial({ vertexColors: true }),
    SHOP_VISITORS,
  );
  mesh.frustumCulled = false;
  mesh.name = 'Staff badges';
  mesh.count = 0;
  return mesh;
}
export function shopVisitors(inside) {
  const { layout, env, group } = inside;
  const cast = visitors(layout, env);
  if (!cast.length) return null;
  const shadow = contacts(cast.length);
  const badges = cards(layout.id === SUPERCENTER);
  group.add(shadow, badges);
  const tor = new THREE.Matrix4();
  const matrix = new THREE.Matrix4().makeScale(0.54, 1, 0.413);
  return {
    layout,
    draw(people, player, contact, delta, still = false) {
      const dt = cap(delta || 0, 0, 0.09);
      badges.count = 0;
      for (let i = 0; i < cast.length; i++) {
        const person = cast[i];
        move(person, env, player, contact, dt, still);
        const s = person.state;
        shadow.setMatrixAt(i, matrix.setPosition(s.x, s.y + 0.024, s.z));
        const index = people.count;
        people.add(s);
        if (person.role === 'staff' && people.parts?.torso && index < people.count) {
          people.parts.torso.getMatrixAt(index, tor);
          badges.setMatrixAt(badges.count++, tor);
        }
      }
      shadow.instanceMatrix.needsUpdate = badges.instanceMatrix.needsUpdate = true;
    },
  };
}
