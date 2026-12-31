import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import './three-register.mjs';
import * as THREE from 'three';
import { worldEnv } from '../../public/golf/js/avatar.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { planSurveyedYards } from '../../public/golf/js/dale-yard.js';
import { FixtureView, fixtureType } from '../../public/golf/js/destruct-fixtures.js';
import { DestructionState, onDestruct } from '../../public/golf/js/destruct-state.js';
import { buildBuilding, GeoBuffer, MAT } from '../../public/golf/js/houses.js';
import { landmarkBusinessPass } from '../../public/golf/js/landmark-business-fronts.js';
import { PHOTO_YARDS } from '../../public/golf/js/photo-yards.js';
import { StreetBuffer } from '../../public/golf/js/power-lines.js';
import { SHOP_DETAILS } from '../../public/golf/js/shop-photo-details.js';
import { collisionBuildings } from '../../public/golf/js/simpson-pavilions.js';
import { applyStreetPhotos, PHOTO_SOURCE } from '../../public/golf/js/street-photo-fixtures.js';
import { STREET_VIEW_PASSES } from '../../public/golf/js/street-view-blocks.js';
import { buildStreetItems } from '../../public/golf/js/streetkit.js';
import { loadCityWorld } from '../../public/golf/js/world.js';

const data = new URL('../../public/golf/data2/', import.meta.url);
const world = await loadCityWorld('/d/', null, async path => new Response(await readFile(new URL(path.slice(3), data))));
const ground = (x, z) => world.heightAt(x, z);
const buildings = world.course.buildings, byId = id => buildings.find(b => b.id === id);
const timber = 894444114, shed = 457343294, block = 38482372;
const sites = [
  [timber, 'timber-shed', 'Ann Street', [6607, 6606, 417], [207.8, 2065]],
  [shed, 'star-shed', 'Ann Street', [6606, 6607], [220.4, 2069]],
  [block, 'red-block', 'Locust Street', [6203, 5181, 6606], [232.8, 2066]],
];
const close = (a, b) => Math.abs(a - b) < 1e-6;
const faces = id => byId(id).industrialSite.groups.filter(g => !g.far).flatMap(g => g.faces);

test('each Ann yard building has one live footprint and one pass that claims it', () => {
  const all = [...buildings, ...(world.course.scenicBuildings ?? [])];
  for (const [id, model, street, views, centre] of sites) {
    assert.equal(all.filter(b => b.id === id).length, 1, model);
    assert.equal(PHOTO_YARDS.filter(row => row[0] === id).length, 1, model);
    assert.equal(SHOP_DETAILS.has(id), false);
    const b = byId(id);
    assert.equal(world.buildingAt(...centre)?.id, id, model);
    assert.equal(b.industrialSite?.model, model);
    assert.equal(b.industrialSite.district, 'street-view');
    assert.equal(b.style.source, 'seen');
    assert.equal(b.fit.streetReference.street, street);
    assert.deepEqual(b.fit.streetReference.views, views);
    assert.equal(b.workshop, undefined);
    assert.equal(b.aerial, undefined);
    // Check the passes separately. First-match dispatch alone hides duplicate registrations.
    const raw = { ...b, fit: undefined, industrialSite: undefined, style: { ...b.style, source: undefined } };
    const owners = STREET_VIEW_PASSES.filter(p => p.fit(raw, world.course) !== raw);
    assert.deepEqual(owners.map(p => p.name), [landmarkBusinessPass.name], model);
    assert.equal(landmarkBusinessPass.fit(b), b);
    const moved = { ...raw, poly: raw.poly.map(([x, z]) => [x + 200, z]) };
    assert.equal(landmarkBusinessPass.fit(moved), moved);
  }
  assert.equal(byId(timber).kind, 'industrial');
  assert.ok(byId(812593149).fit.shopDetails, 'the adjoining 417 hood retains its own detail pass');
  assert.equal(world.buildingAt(220.4, 2060), null, 'clear immediately north of the white shed');
  assert.equal(world.buildingAt(220.4, 2060.2)?.id, shed, 'collision begins at the actual north wall');
});

test('a different site using the shed ID does not acquire the yard fence', () => {
  const other = { ...byId(shed), industrialSite: { model: 'other' }, fit: { features: [] } };
  const course = { buildings: [other], roads: [] };
  applyStreetPhotos(course);
  assert.equal(course.buildings[0], other);
  assert.deepEqual(other.fit.features, []);
});

test('the alley mural appears once, on the painted backing, at near detail only', () => {
  const signs = [];
  for (const [id, model] of sites) for (const lod of ['near', 'far']) {
    const buf = new GeoBuffer(), built = buildBuilding(buf, byId(id), { ground, lod, yardWorld: world });
    assert.deepEqual(built.warnings, [], model);
    assert.ok(built.triangles > 0 && built.triangles <= (lod === 'near' ? 1500 : 160), model);
    for (const key of ['pos', 'nrm', 'uv', 'col']) assert.ok(buf[key].every(Number.isFinite), model + ' ' + key);
    for (const sign of built.signs) if (sign.mural) signs.push({ id, lod, sign });
  }
  assert.deepEqual(signs.map(({ id, lod, sign }) => [id, lod, sign.text]), [[timber, 'near', 'Snapshot mural']]);
  assert.equal(typeof signs[0].sign.drawLettering, 'function');
  const [[a, b, c]] = faces(timber).find(([, , mat]) => mat === 'STUCCO');
  const dx = b[0] - a[0], dz = b[2] - a[2], length = Math.hypot(dx, dz);
  // View 417 is on the alley side, opposite the Ann Street shed camera.
  const [ax, az] = [196.1, 2037.86];
  assert.ok((az - a[2]) * dx - (ax - a[0]) * dz > 0 && Math.hypot(ax - a[0], az - a[2]) < 39);
  const floor = ground(...byId(timber).industrialSite.floorAt);
  for (const [x, y, z] of signs[0].sign.corners) {
    const along = ((x - a[0]) * dx + (z - a[2]) * dz) / length;
    const out = ((z - a[2]) * dx - (x - a[0]) * dz) / length;
    assert.ok(along >= 0 && along <= length + 1e-6 && y >= floor + a[1] && y <= floor + c[1]);
    assert.ok(close(out, .03), 'paint stays parallel to the backing');
  }
});

test('the red star stays on the north wall below the sloping roof at both detail levels', () => {
  for (const lod of ['near', 'far']) {
    const walls = byId(shed).industrialSite.groups.filter(g => g[lod]).flatMap(g => g.faces);
    const [[a, b, peak]] = walls.find(([pts, , mat]) =>
      mat === 'SIDING' && pts.length === 3 && pts.every(p => p[2] < 2061));
    const dx = b[0] - a[0], dz = b[2] - a[2], length = Math.hypot(dx, dz);
    const star = walls.filter(([, colour]) => colour === '#b5342f');
    assert.equal(star.length, 5, lod);
    for (const [pts] of star) for (const [x, y, z] of pts) {
      const t = ((x - a[0]) * dx + (z - a[2]) * dz) / (length * length);
      const roof = a[1] + (peak[1] - a[1]) * 2 * Math.min(t, 1 - t);
      assert.ok(t >= 0 && t <= 1 && y <= roof, lod + ' star point at ' + x);
      assert.ok(close(((z - a[2]) * dx - (x - a[0]) * dz) / length, .06));
    }
  }
});

test('the timber floors reach the backing and the open bays contain framing without floating stock', () => {
  const yard = faces(timber);
  const [back] = yard.find(([pts, , mat]) => mat === 'WOOD' && pts.every(([x]) => close(x, 206.6)));
  for (const [level, material] of [[.18, 'CONCRETE'], [2.54, 'WOOD']]) {
    const [floor] = yard.find(([pts, , mat]) => mat === material && pts.every(([, y]) => close(y, level)));
    assert.ok(close(Math.min(...floor.map(p => p[0])), back[0][0]), material);
  }
  const wood = yard.filter(([, , mat]) => mat === 'WOOD').map(([pts]) => pts);
  assert.ok(wood.some(pts => pts.some(([x, y]) => x > 212.8 && y > 3.5) &&
    pts.some(([x, y]) => x < 212.15 && y < 2.65)), 'diagonal braces still reach the eaves');
  assert.ok(!wood.some(pts => pts.every(([x, y]) => x > 206.61 && x < 211.8 &&
    ((y > .18 && y < 2.32) || (y > 2.54 && y < 3.7)))), 'open space behind the posts');
});

test('the gallery meets the original roof and its rails enter both end posts', () => {
  const groups = byId(block).industrialSite.groups;
  for (const lod of ['near', 'far']) {
    const shown = groups.filter(g => !(lod === 'near' ? g.far : g.near)).flatMap(g => g.faces);
    assert.ok(shown.some(([p, , m]) => m === 'MEMBRANE' && p.every(([, y]) => close(y, 5.75))), lod);
    for (const mat of ['METAL', 'SIDING']) {
      assert.ok(shown.some(([p, , m]) => m === mat && p.some(([, y]) => close(y, 4.4)) &&
        p.some(([, y]) => close(y, 5.75))), lod + ' ' + mat);
    }
  }
  // Project the box corners into the oblique wall frame before checking contact.
  const [[a, b]] = faces(block).find(([p, , m]) => m === 'SIDING' && p.some(([, y]) => y < 0));
  const dx = b[0] - a[0], dz = b[2] - a[2], length = Math.hypot(dx, dz);
  const wood = faces(block).filter(([, , m]) => m === 'WOOD').map(([pts]) => pts.map(([x, y, z]) =>
    [((x - a[0]) * dx + (z - a[2]) * dz) / length, y, ((z - a[2]) * dx - (x - a[0]) * dz) / length]));
  const posts = wood.filter(p => p.every(([, y]) => close(y, 3.24))).sort((p, q) => p[0][0] - q[0][0]);
  assert.equal(posts.length, 11);
  for (const height of [2.8, 3.2]) {
    const rail = wood.find(p => p.every(([, y]) => close(y, height)) && Math.abs(p[0][0] - p[1][0]) > 20);
    assert.ok(rail);
    for (const post of [posts[0], posts.at(-1)]) {
      assert.ok(rail.some(point => [0, 2].every(i =>
        point[i] > Math.min(...post.map(p => p[i])) && point[i] < Math.max(...post.map(p => p[i])))), 'rail at ' + height);
    }
  }
});

function panelsOf(b) {
  const items = [];
  planSurveyedYards([b], item => {
    if (item.feature?.kind === 'board-fence' && item.feature.source === PHOTO_SOURCE) items.push(item);
  });
  return items;
}

const fenceZ = 2043.1, radii = [.32, .35];
const yardPanels = () => panelsOf(byId(shed)).filter(p => p.feature.photo === 6606 && p.feature.finish === 'woven-wire');

test('only the central wire spans the frontage, with one post per joint and fixed terminals at street grade', () => {
  const b = byId(shed), z = fenceZ, left = 216.75, right = 223.1;
  const onFront = f => f?.kind === 'board-fence' && f.path.some(([x, q]) => x >= 212 && x <= 229 && close(q, z));
  const fences = buildings.flatMap(owner => (owner.fit?.features ?? []).filter(onFront).map(f => [owner.id, f]));
  assert.deepEqual(fences.map(([id]) => id), [shed]);
  const [, f] = fences[0];
  assert.deepEqual(f.path, [[right, z], [left, z]]);
  assert.equal(f.lot, true);
  const spans = collisionBuildings([b]).filter(s => s !== b);
  assert.ok(spans.some(s => s.id === shed && s.top === 1.45 &&
    Math.min(...s.poly.map(p => p[0])) === left && Math.max(...s.poly.map(p => p[0])) === right &&
    s.poly.every(p => close(Math.abs(p[1] - z), .075))));
  for (let i = 0; i <= 8; i++) {
    const x = left + (right - left) * i / 8;
    assert.equal(world.buildingAt(x, z), null);
    for (const [dx, dz] of [[0, 0], [2.4, 0], [-2.4, 0], [0, 2.4], [0, -2.4]]) {
      assert.notEqual(world.streetSurfaceAt(x + dx, z + dz), SURFACE.ROAD, 'lot clearance at ' + x);
    }
  }
  const panels = yardPanels();
  assert.equal(panels.length, 3);
  let at = right;
  for (const [i, item] of panels.entries()) {
    const [[x0, z0], [x1, z1]] = item.feature.path;
    assert.equal(fixtureType(item), 'fence');
    assert.equal(item.feature.panel, i);
    assert.ok(close(x0, at) && z0 === z && z1 === z && x0 > x1 && x0 - x1 <= 2.45 + 1e-6);
    const buf = new GeoBuffer();
    buildStreetItems(buf, world, [item]);
    assert.ok(buf.triangles > 0 && buf.pos.every(Number.isFinite));
    // Only the post box projects out of the plane of the wire (five quads).
    const corners = buf.pos.filter((v, k) => k % 3 === 2 && Math.abs(v - z) > .01);
    assert.equal(corners.length, i === 0 ? 0 : 20);
    at = x1;
  }
  assert.ok(close(at, left));
  for (const [x, top] of [[212.25, 1.5], [left, 1.6], [right, 1.6], [(left + right) / 2, .06]]) {
    const g = b.industrialSite.groups.find(g => g.near && g.at?.[0] === x && g.at[1] === z);
    assert.ok(g, 'local grade at ' + x);
    assert.ok(close(Math.max(...g.faces.flatMap(([pts]) => pts.map(p => p[1]))), top));
  }
});

function walk(env, radius, from, to, offRoad = false) {
  const [x0, z0] = from, dx = to[0] - x0, dz = to[1] - z0;
  const steps = Math.ceil(Math.hypot(dx, dz) / .1);
  for (let i = 0; i <= steps; i++) {
    const x = x0 + dx * i / steps, z = z0 + dz * i / steps, y = env.floorAt(x, z);
    const label = 'radius ' + radius + ' at ' + x + ',' + z;
    assert.ok(Number.isFinite(y) && env.inBounds(x, z) && !env.waterAt(x, z), label);
    if (offRoad) assert.notEqual(world.streetSurfaceAt(x, z), SURFACE.ROAD, label);
    assert.equal(env.blocked(x, z, radius, y), false, label);
  }
}

function checkPassage(env, radius) {
  // The alley meets Ann west of the timber shed's front corner (203.41, 2042.46).
  // Cross its road surface onto the walk, then stay off the road past both drives.
  const alley = [202, 2041.1], timberWalk = [204.5, 2041.1];
  assert.equal(world.streetSurfaceAt(...alley), SURFACE.ROAD, 'west alley mouth');
  walk(env, radius, alley, timberWalk);
  walk(env, radius, timberWalk, [235.5, 2041.1], true);
  // Both approaches from Ann, then either side of the shed and across the forecourt.
  for (const x of [214.5, 225.55]) {
    assert.equal(world.streetSurfaceAt(x, 2036.2), SURFACE.ROAD);
    walk(env, radius, [x, 2036.2], [x, 2079.5]);
  }
  walk(env, radius, [214.5, 2050], [225.55, 2050], true);
  walk(env, radius, [214.5, 2079.5], [225.55, 2079.5], true);
  // Pass just inside the two outer ends, between the walls and fixed terminals.
  for (const x of [213.65, 227.1]) walk(env, radius, [x, 2041.1], [x, 2045], true);
  for (const x of [212.25, 216.75, 223.1]) assert.ok(env.blocked(x, fenceZ, radius), 'fixed post ' + x);
  assert.ok(env.blocked(227.4, 2054.5, radius), 'stair stringers');
  assert.ok(env.blocked(211, 2054.5, radius), 'timber footprint');
  assert.equal(env.blocked(227.35, 2062, radius), false, 'open under the raised gallery');
}

test('both walking radii can follow the Ann Street walk and pass the yard on either side', () => {
  const env = worldEnv(world);
  for (const radius of radii) checkPassage(env, radius);
});

test('each broken wire panel opens only its own gap and leaves the fixed posts solid through tile reload', t => {
  const local = Object.create(world), state = new DestructionState(local);
  const items = yardPanels(), tile = 'ann', scene = new THREE.Scene(), material = new THREE.MeshBasicMaterial();
  assert.equal(items.length, 3);
  // Use the street renderer and fixture state directly. Falling debris needs no physics tick here.
  const fixtures = new FixtureView({
    world: local, state, view: { streetItems: new Map([[tile, items]]) }, scene,
    group: new THREE.Group(), debrisMaterial: material, dust() {}, sound() {},
    physics: { spawn: opts => ({ ...opts, alive: true }), remove() {} },
  });
  local.footprintGapAt = (x, z, r) => fixtures.gapAt(x, z, r);
  const env = worldEnv(local);
  const unsubscribe = onDestruct('fixture', event => { if (event.state === state) fixtures.onFixture(event); });
  t.after(() => { unsubscribe(); material.dispose(); });
  const panels = items.map(item => {
    const [id] = [...fixtures.items].find(([, entry]) => entry.item === item);
    const panel = state.fixture(id);
    assert.ok(panel.solid && panel.type === 'fence');
    return panel;
  });

  function loadTile() {
    const buf = new StreetBuffer(), ranges = [];
    for (const item of items) {
      const start = buf.pos.length;
      buildStreetItems(buf, local, [item]);
      ranges.push([start, buf.pos.length]);
    }
    const mesh = new THREE.Mesh(buf.toGeometry(), material);
    mesh.name = 'street ' + tile;
    scene.add(mesh);
    const pos = mesh.geometry.attributes.position.array, before = pos.slice();
    fixtures.applyHides(tile);
    return { mesh, pos, before, ranges };
  }
  function probe(x, z, radius, height) {
    const y = local.walkHeightAt(x, z), label = 'radius ' + radius + ' at ' + x + ',' + z;
    assert.ok(Number.isFinite(y), label);
    assert.equal(fixtures.gapAt(x, z, radius), height === null, 'fixture gap ' + label);
    assert.equal(env.blocked(x, z, radius, y), height !== null, 'blocked ' + label);
    assert.equal(env.topAt(x, z, radius, y), height === null ? null : y + height, 'obstacle top ' + label);
    // Both the wire and the 34 cm posts are too narrow to support the feet.
    assert.equal(env.floorAt(x, z, y + 1.6), y, 'walking floor ' + label);
  }

  function checkGap(kit, down = -1) {
    for (const [i, [start, end]] of kit.ranges.entries()) {
      assert.ok(end > start);
      for (let j = start + 1; j < end; j += 3) {
        if (i === down) assert.ok(kit.pos[j] < kit.before[j] - 40, 'wire left in the gap');
        else assert.equal(kit.pos[j], kit.before[j], 'standing panel ' + i);
      }
    }
    for (const r of radii) {
      for (const [i, item] of items.entries()) {
        probe(item.x, item.z, r, i === down ? null : 1.45);
      }
      for (const [post, inward, adjacent] of [[223.1, -1, 0], [216.75, 1, 2]]) {
        probe(post, fenceZ, r, 1.6);
        // One centimetre either side of shoulder contact with the square's
        // face and both corners. The corner probes still overlap the wire run.
        for (const d of [r - .01, r + .01]) {
          const top = d < r ? 1.6 : adjacent === down ? null : 1.45;
          probe(post + inward * (.17 + d), fenceZ, r, top);
          for (const side of [-1, 1]) probe(post + inward * (.17 + .8 * d), fenceZ + side * (.17 + .6 * d), r, top);
        }
      }
      if (down !== -1) {
        const { x, z } = items[down], panel = panels[down];
        // A shoulder still touching a neighboring panel or post cannot pass.
        for (const edge of [panel.x - .1, panel.x2 + .1]) assert.ok(env.blocked(edge, z, r));
        walk(env, r, [x, z - 1], [x, z + 1], true);
        checkPassage(env, r);
      }
    }
  }

  let kit = loadTile();
  checkGap(kit);
  for (const [i, panel] of panels.entries()) {
    const { x, z } = items[i];
    assert.ok(state.damageFixture(panel.id, [x, ground(x, z) + .7, z], panel.hp, 'impact', { dir: [0, 1] }).broke);
    assert.equal(fixtures.fallen.length, 1);
    checkGap(kit, i);
    scene.remove(kit.mesh);
    kit.mesh.geometry.dispose();
    kit = loadTile();
    checkGap(kit, i);
    assert.ok(state.resetFixture(panel.id));
    checkGap(kit);
  }
  kit.mesh.geometry.dispose();
});

test('existing low and high timber fences keep their wooden rails and normal panel posts', () => {
  // Photo 6106 is a steel barrier. Use the 0.8 m wooden run in 4835 for the two-bar case.
  for (const [id, photo, bars] of [[425385153, 4835, 2], [564075423, 5270, 3]]) {
    const panel = panelsOf(byId(id)).find(p => p.feature.photo === photo && p.feature.finish === 'rail');
    assert.ok(panel, String(id));
    const buf = new GeoBuffer();
    buildStreetItems(buf, world, [panel]);
    assert.ok(buf.mat.every(m => m === MAT.WOOD));
    assert.equal(buf.triangles, bars * 4 + 20);
  }
});
