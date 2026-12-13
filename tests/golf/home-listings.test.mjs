import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { worldEnv } from '../../public/golf/js/avatar.js';
import { layoutFor } from '../../public/golf/js/interiors.js';
import { HOME_TYPES, LISTINGS, extraHomes, resolveHomes } from '../../public/golf/js/home-listings.js';
import { GARAGE_SPECS, bayAt, bayPose, insideSite, setDoorSolid, siteSolids, siteToWorld, worldToSite } from '../../public/golf/js/home-sites.js';
import { furnishHome, truckPath } from '../../public/golf/js/home-life.js';
import { PLOT_ID } from '../../public/golf/js/property.js';

const url = new URL('../../public/golf/data2/', import.meta.url);
const load = () => loadCityWorld(url.href, null, async (p) => new Response(await readFile(new URL(p))));

test('the listings are a varied, fictional set of real Chillicothe houses', () => {
  assert.ok(LISTINGS.length >= 22 && LISTINGS.length <= 30, 'about 25 homes');
  assert.ok(LISTINGS.filter((l) => l.price < 1000).length >= 6 && LISTINGS.filter((l) => l.price >= 2000).length >= 4, 'across the price range');
  // All parts of town: every quadrant around the square has homes.
  const quads = new Set(LISTINGS.map((l) => (l.near[0] > 300 ? 'e' : 'w') + (l.near[1] > 1700 ? 'n' : 's')));
  assert.equal(quads.size, 4);
  const types = new Set(LISTINGS.map((l) => l.type));
  for (const t of ['trailer', 'ranch', 'bungalow', 'victorian', 'farmhouse', 'loft', 'upscale']) assert.ok(types.has(t), t);
  for (const l of LISTINGS) {
    assert.ok(HOME_TYPES[l.type], l.type);
    assert.ok(l.price >= 150 && l.price <= 6000, 'price on the game scale');
    assert.doesNotMatch(l.name + ' ' + l.blurb, /\b\d{2,5}\s+[A-Z][a-z]+\s+(Street|St|Avenue|Ave|Road|Rd|Drive|Dr|Lane)\b/, 'no street addresses');
    assert.ok(GARAGE_SPECS[l.garage], l.garage);
  }
  assert.equal(new Set(LISTINGS.map((l) => l.building)).size, LISTINGS.length);
  // Bigger homes come with more garage.
  const bays = (t) => Math.max(...LISTINGS.filter((l) => l.type === t).map((l) => GARAGE_SPECS[l.garage].bays));
  assert.ok(bays('farmhouse') >= 6 && bays('upscale') >= 6 && bays('trailer') <= 2 && bays('bungalow') <= 2);
});

test('every listing resolves to an enterable house with a clear garage, and furnishes as a safehouse', async () => {
  const world = await load();
  const env = worldEnv(world);
  const before = world.course.buildings.length;
  const t0 = performance.now();
  const { listings, sites } = resolveHomes(world, { env });
  const ms = performance.now() - t0;
  assert.equal(listings.length, LISTINGS.length, 'all listings resolve');
  assert.ok(ms < 4000, 'placement is quick at startup: ' + ms.toFixed(0) + ' ms');
  for (const entry of LISTINGS) {
    const home = listings.find((l) => l.buildingId === entry.building);
    assert.ok(home, 'listing ' + entry.building);
    assert.equal(home.market, true);
    assert.ok(home.street && !/^\d+\s/.test(home.street), 'a street name, never a house number');
    const site = home.site;
    assert.ok(site, 'garage for ' + entry.building);
    assert.equal(site.spec, entry.garage, 'planned garage for ' + entry.building);
    assert.equal(site.why, 'hint', 'fast placement for ' + entry.building);
    // Garage floor is clear of other buildings and the doors face open ground.
    for (let u = -site.w / 2 + 0.4; u <= site.w / 2 - 0.4; u += 1) for (let v = 0.4; v <= site.d - 0.4; v += 1) {
      const [x, z] = siteToWorld(site, u, v);
      assert.equal(env.blocked(x, z, 0.1), false, `garage floor ${entry.building} at ${u.toFixed(1)},${v.toFixed(1)}`);
    }
    for (const o of GARAGE_SPECS[site.spec].doors) {
      const [x, z] = siteToWorld(site, o.u, -2.5);
      assert.equal(env.blocked(x, z, 0.3), false, 'apron in front of ' + entry.building);
    }
    const spec = GARAGE_SPECS[site.spec];
    for (let i = 0; i < spec.bays; i++) {
      const pose = bayPose(site, i);
      assert.ok(insideSite(site, pose.x, pose.z, 0.5));
      assert.equal(bayAt(site, pose.x, pose.z), i);
    }
    const [u, v] = worldToSite(site, ...siteToWorld(site, 1.25, 2.5));
    assert.ok(Math.abs(u - 1.25) < 1e-9 && Math.abs(v - 2.5) < 1e-9);
    if (entry.type !== 'loft') {
      const layout = furnishHome(layoutFor(home.building, home.buildingId >>> 0));
      const ids = layout.homeSpots.map((s) => s.id).sort();
      assert.deepEqual(ids, ['bed', 'menu', 'safe', 'wardrobe'], 'safehouse spots in ' + entry.building);
      for (const kind of ['wardrobe', 'gun-safe']) {
        const p = layout.props.find((q) => q.kind === kind);
        for (const q of layout.props) {
          if (q === p) continue;
          const apart = Math.abs(p.x - q.x) >= (p.w + q.w) / 2 - 0.01 || Math.abs(p.z - q.z) >= (p.d + q.d) / 2 - 0.01;
          assert.ok(apart, `${kind} clear of ${q.kind} in ${entry.building}`);
        }
      }
    }
  }
  // Sites never overlap each other, and the covers are added once.
  for (const a of sites) for (const b of sites) {
    if (a === b) continue;
    assert.equal(insideSite(b, a.cx, a.cz), false);
  }
  const added = world.course.buildings.length - before;
  assert.equal(added, sites.length);
  resolveHomes(world, { env });
  assert.equal(world.course.buildings.length - before, added, 'resolving again adds nothing');
});

test('garage door collision opens and closes in place', () => {
  const site = { id: 990000001, home: 'home:1', spec: 'double', dx: 0, dz: 0, ax: 1, az: 0, nx: 0, nz: 1, w: 7.2, d: 7.3, cx: 0, cz: -3.65 };
  const { walls, doors } = siteSolids(site);
  assert.equal(doors.length, 1);
  assert.ok(walls.length >= 4);
  const poly = doors[0].poly;
  const width = () => Math.max(...poly.map((p) => p[0])) - Math.min(...poly.map((p) => p[0]));
  assert.ok(width() > 4.9);
  setDoorSolid(doors[0], true);
  assert.equal(doors[0].poly, poly, 'same array, so the shared indexes see the change');
  assert.ok(width() < 0.1);
  setDoorSolid(doors[0], false);
  assert.ok(width() > 4.9);
  assert.equal(siteSolids({ ...site, spec: 'carport', w: 3.9, d: 6.5 }).doors.length, 0);
});

test('the delivery truck drives the curb lane to the drop and away', () => {
  const roads = [{ kind: 'residential', width: 8, pts: [[0, 0], [100, 0], [200, 0]] }];
  const path = truckPath(roads, [120, 9]);
  assert.ok(path);
  const [sx, sz] = path.at(path.stop);
  assert.ok(Math.abs(sx - 120) < 6 && sz > 0, 'stops on the drop side');
  const [fx] = path.at(path.from), [tx] = path.at(path.to);
  assert.ok(Math.sign(tx - fx) === Math.sign(sx - fx), 'arrives and leaves the same way');
  assert.equal(truckPath(roads, [120, 80]), null, 'no road nearby');
});

test('the custom Adam Drive build and older purchases join your homes', () => {
  const extra = extraHomes({ plan: [0, 0, 0], homes: [871, 555] });
  const custom = extra.find((h) => h.type === 'custom');
  assert.ok(custom && custom.building === PLOT_ID && custom.garage === 'double' && custom.price === 0);
  assert.equal(extraHomes({ plan: null, homes: [] }).length, 0);
  assert.ok(extra.some((h) => h.building === 555 && h.type === 'house'));
  assert.equal(extra.some((h) => h.building === 871), false, 'a listed house stays a listing');
});
