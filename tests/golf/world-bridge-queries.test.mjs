// The bridge queries were rewritten to allocate nothing (they run thousands of times a frame). These tests keep the
// previous implementations verbatim as references and compare every result over dense grids around real decks.
import test from 'node:test';
import assert from 'node:assert/strict';
import './three-register.mjs';
import { World } from '../../public/golf/js/world.js';
import { bridgeFrame, bridgeSurface, deckHeight, PARAPET_WIDTH } from '../../public/golf/js/bridge.js';

// ---------- the previous code (r3-merge), as references ----------
function oldDeckHeight(bridge, fraction) {
  const profile = bridge.deck;
  const next = profile.findIndex(([at]) => at >= fraction);
  if (next <= 0) return profile[next < 0 ? profile.length - 1 : 0][1];
  const [t0, y0] = profile[next - 1];
  const [t1, y1] = profile[next];
  return y0 + (y1 - y0) * (fraction - t0) / (t1 - t0);
}
function oldCoordinates(bridge, x, z) {
  const [x0, z0, x1, z1] = bridge.box;
  if (x < x0 || x > x1 || z < z0 || z > z1) return null;
  const dx = x - bridge.a[0], dz = z - bridge.a[1];
  return { along: dx * bridge.dx + dz * bridge.dz, across: -dx * bridge.dz + dz * bridge.dx };
}
const old = {
  bridgeAt(w, x, z) {
    for (const bridge of w._bridges) {
      const at = oldCoordinates(bridge, x, z);
      const approach = (bridge.approach ?? 0) + 1e-6;
      if (at && at.along >= -approach && at.along <= bridge.length + approach && Math.abs(at.across) <= bridge.half + 1e-6) {
        return { bridge, ...at };
      }
    }
    return null;
  },
  bridgeGuardAt(w, x, z, radius = 0, elevation = Infinity) {
    for (const bridge of w._bridges) {
      const at = oldCoordinates(bridge, x, z);
      if (at && at.along >= 0 && at.along <= bridge.length
          && Math.abs(Math.abs(at.across) - (bridge.half - PARAPET_WIDTH / 2)) <= radius + PARAPET_WIDTH / 2
          && elevation >= bridgeSurface(bridge, at.along, w.terrainHeightAt(x, z)) - 1.2) return true;
    }
    return false;
  },
  heightAt(w, x, z, elevation = Infinity) {
    const ground = w.terrainHeightAt(x, z);
    const deck = old.bridgeAt(w, x, z);
    if (!deck) return ground;
    const road = bridgeSurface(deck.bridge, deck.along, ground);
    return elevation < road - 1.2 ? ground : road;
  },
  roadHeightAt(w, x, z, road) {
    const ground = w.terrainHeightAt(x, z);
    for (const bridge of w._bridgesByRoad.get(road) ?? []) {
      const at = oldCoordinates(bridge, x, z);
      if (!at || Math.abs(at.across) > bridge.half + 1e-6) continue;
      const grade = bridgeSurface(bridge, at.along, ground);
      if (grade !== ground) return grade;
    }
    return ground;
  },
  bridgeCeilingAt(w, x, z, y) {
    const point = old.bridgeAt(w, x, z);
    if (!point || point.along < 0 || point.along > point.bridge.length) return null;
    const underside = bridgeSurface(point.bridge, point.along, w.terrainHeightAt(x, z)) - .82;
    return y < underside ? underside : null;
  },
  bridgeSolidAt(w, x, y, z) {
    const point = old.bridgeAt(w, x, z);
    if (!point || point.along < 0 || point.along > point.bridge.length) return false;
    const deck = bridgeSurface(point.bridge, point.along, w.terrainHeightAt(x, z));
    const top = Math.abs(point.across) >= point.bridge.half - PARAPET_WIDTH ? .91 : .10;
    return y >= deck - .88 && y <= deck + top;
  },
};

// ---------- the city's six drivable bridges (assembled course), plus a stacked crossing ----------
const BRIDGES = [
  { road: 550181762, a: [176.2, 2462.3], b: [185.5, 2514.7], half: 10.9, deck: [[0, 240.22], [0.22, 240.4], [0.55, 240.51], [0.79, 240.46], [1, 240.31]], approach: 24, approaches: [550181763, 550181761] },
  { road: 116656438, a: [-708.7, 3855.7], b: [-746.5, 3857.4], half: 5.6, approach: 12, deck: [[0, 212.9], [0.25, 212.89], [0.5, 212.91], [0.75, 212.9], [1, 212.89]], approaches: [407549554, 18569955] },
  { road: 116656932, a: [-746.5, 3832.7], b: [-709.5, 3831.2], half: 4, approach: 12, deck: [[0, 213.11], [0.25, 213.13], [0.5, 213.13], [0.75, 213.13], [1, 213.12]], approaches: [18570596, 1177420489] },
  { road: 116657041, a: [-743.3, 3905.9], b: [-701.5, 3910.7], half: 5.6, approach: 12, deck: [[0, 212.97], [0.25, 212.99], [0.5, 212.99], [0.75, 212.98], [1, 212.98]], approaches: [39811168, 116656782] },
  { road: 550179265, a: [224.1, 4017.6], b: [223.4, 3966.1], half: 4.4, approach: 12, deck: [[0, 218.25], [0.25, 218.27], [0.5, 218.29], [0.75, 218.3], [1, 218.25]], approaches: [550179263, 550179266] },
  { road: 550179268, a: [213.8, 3965.8], b: [214, 4017.2], half: 4.4, approach: 12, deck: [[0, 218.25], [0.25, 218.28], [0.5, 218.31], [0.75, 218.27], [1, 218.22]], approaches: [550179264, 550179267] },
  // Synthetic: two decks crossing at different heights, one without an approach, sharing an approach road.
  { road: 1, a: [0, -60], b: [0, 60], half: 6, deck: [[0, 14], [0.5, 15.5], [1, 14]], approach: 10, approaches: [3] },
  { road: 2, a: [-50, 5], b: [50, -5], half: 4, deck: [[0, 9], [0.3, 11], [1, 9.5]], approaches: [3] },
];

function fakeWorld() {
  const w = Object.create(World.prototype);
  w._bridges = BRIDGES.map(bridgeFrame);
  w._bridgesByRoad = new Map();
  for (const bridge of w._bridges) {
    for (const road of [bridge.road, ...(bridge.approaches ?? [])]) {
      const decks = w._bridgesByRoad.get(road) ?? [];
      decks.push(bridge);
      w._bridgesByRoad.set(road, decks);
    }
  }
  // Rolling ground a few metres under the decks, so approaches blend and decks clear it.
  w.terrainHeightAt = (x, z) => (z > 3000 ? 208 : z > 2000 ? 232 : 6) + 2.5 * Math.sin(x * 0.07) * Math.cos(z * 0.05);
  return w;
}

function points() {
  const out = [];
  for (const b of BRIDGES) {
    const reach = b.half + (b.approach ?? 0) + 4;
    const x0 = Math.min(b.a[0], b.b[0]) - reach, x1 = Math.max(b.a[0], b.b[0]) + reach;
    const z0 = Math.min(b.a[1], b.b[1]) - reach, z1 = Math.max(b.a[1], b.b[1]) + reach;
    for (let x = x0; x <= x1; x += 0.61) for (let z = z0; z <= z1; z += 0.67) out.push([x, z]);
  }
  out.push([NaN, 0], [0, NaN], [Infinity, 3900], [-Infinity, -Infinity]);
  return out;
}

const same = (a, b) => (typeof a === 'number' ? Object.is(a, b) : a === b);

test('deck heights match the previous lookup at every fraction, outside 0..1 and NaN included', () => {
  for (const b of BRIDGES) {
    for (let f = -0.2; f <= 1.2; f += 0.0013) assert.ok(same(deckHeight(b, f), oldDeckHeight(b, f)), `${b.road} ${f}`);
    for (const f of [0, 1, NaN, -0, 0.22, 0.25, 0.5]) assert.ok(same(deckHeight(b, f), oldDeckHeight(b, f)), `${b.road} ${f}`);
  }
});

test('bridge, height, guard, road, ceiling and solid queries match the previous code over dense grids', () => {
  const w = fakeWorld();
  const pts = points();
  assert.ok(pts.length > 40000, `${pts.length} points`);
  let onDeck = 0;
  for (const [x, z] of pts) {
    const a = w.bridgeAt(x, z), b = old.bridgeAt(w, x, z);
    if (b) onDeck++;
    assert.deepEqual(a, b);
    if (a) assert.deepEqual(Object.keys(a), ['bridge', 'along', 'across']);
    const ground = w.terrainHeightAt(x, z);
    for (const e of [Infinity, undefined, ground, ground + 3, ground + 30, -Infinity]) {
      assert.ok(same(w.heightAt(x, z, e), old.heightAt(w, x, z, e)), `heightAt ${x} ${z} ${e}`);
    }
    for (const r of [0, 0.5, 1.2]) for (const e of [Infinity, ground, ground + 8, ground + 40]) {
      assert.equal(w.bridgeGuardAt(x, z, r, e), old.bridgeGuardAt(w, x, z, r, e), `guard ${x} ${z} ${r} ${e}`);
    }
    for (const road of [1, 2, 3, 550181762, 550181761, 116656932, 404]) {
      assert.ok(same(w.roadHeightAt(x, z, road), old.roadHeightAt(w, x, z, road)), `road ${road} ${x} ${z}`);
    }
    for (const y of [ground - 1, ground + 2, ground + 6, ground + 12, ground + 40]) {
      assert.ok(same(w.bridgeCeilingAt(x, z, y), old.bridgeCeilingAt(w, x, z, y)), `ceiling ${x} ${z} ${y}`);
      assert.equal(w.bridgeSolidAt(x, y, z), old.bridgeSolidAt(w, x, y, z), `solid ${x} ${y} ${z}`);
    }
  }
  assert.ok(onDeck > 4000, `${onDeck} points on decks`);
});

test('a returned deck point is a fresh object that later queries leave alone', () => {
  const w = fakeWorld();
  const first = w.bridgeAt(0, 0);
  const copy = { ...first };
  w.bridgeAt(0, 40);
  w.heightAt(10, -2);
  w.bridgeGuardAt(5.8, 0, 0.5);
  assert.deepEqual(first, copy);
  assert.notEqual(w.bridgeAt(0, 0), first);
});
