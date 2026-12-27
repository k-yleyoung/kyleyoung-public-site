// The city map is drawn in squares where something looks at it (map-sheet.js), never as one city-sized canvas.
import test from 'node:test';
import assert from 'node:assert/strict';
import { MAP_PX, drawWorldMap, reliefHeights } from '../../public/golf/js/roam-map.js';

const course = { bounds: { minX: -3000, minZ: -2000, maxX: 5448, maxZ: 5680 }, places: [], features: {},
  roads: [{ kind: 'residential', width: 8, pts: [[0, 0], [80, 0]] }, { kind: 'residential', width: 8, pts: [[4000, 5000], [4100, 5000]] }],
  buildings: [{ kind: 'house', poly: [[10, 10], [20, 10], [20, 20]] }] };

/** A 2D context that keeps its transform and records what is drawn. */
function context(width, height) {
  let m = [1, 0, 0, 1, 0, 0]; const saved = [], images = [], strokes = [];
  const by = (a, b, c, d, e, f) => { m = [m[0] * a + m[2] * b, m[1] * a + m[3] * b, m[0] * c + m[2] * d, m[1] * c + m[3] * d, m[0] * e + m[2] * f + m[4], m[1] * e + m[3] * f + m[5]]; };
  const own = { canvas: { width, height }, images, strokes, save: () => saved.push(m), restore: () => { m = saved.pop(); }, setTransform: (...t) => { m = t; },
    getTransform: () => ({ a: m[0], b: m[1], c: m[2], d: m[3], e: m[4], f: m[5] }), translate: (x, y) => by(1, 0, 0, 1, x, y), scale: (x, y) => by(x, 0, 0, y, 0, 0),
    drawImage(image, x, y, w, h) { images.push([image, m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5], Math.hypot(m[0], m[1]) * w]); }, stroke: () => strokes.push(own.strokeStyle) };
  return new Proxy(own, { get: (o, k) => k in o ? o[k] : () => {}, set: (o, k, v) => { o[k] = v; return true; } });
}
const maker = made => (width, height) => { const c = { width, height }; c.g = context(width, height); c.getContext = () => c.g; made.push(c); return c; };

test('making the map draws nothing; a close view draws only the squares it shows', () => {
  const made = [], map = drawWorldMap(course, null, maker(made)), g = context(200, 200);
  assert.equal(made.length, 0);
  assert.deepEqual([map.width, map.height], [Math.ceil(8448 * MAP_PX), Math.ceil(7680 * MAP_PX)]);
  map.draw(g, 100 - 3000 * MAP_PX, 100 - 2000 * MAP_PX, 1); // world origin in the middle
  assert.ok(made.length >= 1 && made.length <= 4 && made.every(c => c.width === 514));
  // The drawn squares cover the whole view, with an overlap instead of a seam.
  const right = Math.max(...g.images.map(([, x,, w]) => x + w)), left = Math.min(...g.images.map(([, x]) => x));
  assert.ok(left <= 0 && right >= 200);
  assert.equal(made.reduce((n, c) => n + c.g.strokes.filter(s => s === '#a0a89b').length, 0) >= 1, true, 'the near street is there');
  const before = made.length;
  map.draw(g, 100 - 3000 * MAP_PX, 100 - 2000 * MAP_PX, 1);
  assert.equal(made.length, before, 'the second look costs nothing');
});

test('hills and tree crowns are in the squares, each tree only where it stands', () => {
  const made = [], arcs = [];
  const make = (width, height) => {
    const c = { width, height, g: context(width, height) }; c.getContext = () => c.g; made.push(c);
    c.g.arc = (x, z) => arcs.push([x, z]);
    c.g.createImageData = (w, h) => ({ data: new Uint8ClampedArray(4 * w * h) });
    return c;
  };
  const world = { heightAt: (x) => 200 + x / 100, trees: [5, 5, 200, 3, 9, 4000, 5000, 200, 3, 9] }; // x, z, ground, radius, height
  const map = drawWorldMap(course, world, make), g = context(100, 100);
  assert.equal(made.length, 1, 'the small hill picture, made while the city loads');
  map.draw(g, 50 - 3000 * MAP_PX, 50 - 2000 * MAP_PX, 1);
  assert.ok(arcs.length >= 1 && arcs.every(([x]) => Math.abs(x - 3005 * MAP_PX) < .01));
  assert.ok(made.slice(1).every(c => c.g.images.some(([image]) => image === made[0])));
});

test('streets elsewhere are not drawn into a square', () => {
  const made = [], map = drawWorldMap(course, null, maker(made)), g = context(60, 60);
  map.draw(g, 30 - 7050 * MAP_PX, 30 - 500 * MAP_PX, 1); // open land
  assert.equal(made.reduce((n, c) => n + c.g.strokes.length, 0), 0);
});

test('the whole city at once uses the coarse level, and a turned view asks for the right squares', () => {
  const made = [], map = drawWorldMap(course, null, maker(made)), g = context(400, 400);
  map.draw(g, 0, 0, 400 / map.width);
  assert.ok(made.length <= Math.ceil(map.width / 2048) * Math.ceil(map.height / 2048));
  const turned = context(100, 100); turned.setTransform(0, 1, -1, 0, 50, 50);
  map.draw(turned, -3000 * MAP_PX, -2000 * MAP_PX, 1);
  for (const [, x, y] of turned.images) assert.ok(Math.abs(x) < 700 && Math.abs(y) < 700);
  assert.ok(turned.images.length >= 1 && turned.images.length <= 4);
});

test('driving across the whole city keeps a dozen squares, not all of them', () => {
  const made = [], map = drawWorldMap(course, null, maker(made)), g = context(200, 200);
  for (let x = 0; x < map.width; x += 90) map.draw(g, 100 - x, 100 - 2000, 1);
  assert.ok(made.length > 6);
  assert.ok(made.filter(c => c.width).length <= 14, `${made.filter(c => c.width).length}`);
  const memory = made.reduce((n, c) => n + 4 * c.width * c.height, 0);
  assert.ok(memory < 16e6, `${memory}`);
});

test('the squares around the view are drawn one by one in quiet moments, then it stops', () => {
  const quiet = [], before = globalThis.requestIdleCallback;
  globalThis.requestIdleCallback = (run) => quiet.push(run);
  try {
    const made = [], map = drawWorldMap(course, null, maker(made)), g = context(600, 600);
    map.draw(g, 300 - 3000 * MAP_PX, 300 - 2000 * MAP_PX, 1);
    const seen = made.length;
    let turns = 0;
    while (quiet.length && turns < 50) { quiet.shift()(); turns += 1; }
    assert.ok(turns >= 1 && turns <= 10, `${turns}`);
    assert.equal(made.length, seen + turns);
    map.draw(g, 280 - 3000 * MAP_PX, 280 - 2000 * MAP_PX, 1);
    assert.equal(made.length, seen + turns, 'a little further on everything is there');
  } finally { globalThis.requestIdleCallback = before; }
});

test('nothing is drawn for a view beside the map', () => {
  const made = [], map = drawWorldMap(course, null, maker(made));
  map.draw(context(200, 200), 5000, 0, 1);
  assert.equal(made.length, 0);
});

test('the hill shading reads the height grid itself, and asks the world where the ground is finer or reshaped', () => {
  const outer = { x0: -20, z0: -20, cell: 2, w: 41, h: 41, offset: 9 }, inner = { x0: 0, z0: 0, cell: 1, w: 3, h: 3, offset: 0 };
  const heights = Uint16Array.from({ length: 9 + 41 * 41 }, (_, k) => (k * 7919) % 5000), asked = [];
  const world = { heights, reshaped: [[30, 30, 40, 40]], course: { height: { min: 200, scale: .01, inner, outer } }, heightAt: (x, z) => { asked.push([x, z]); return -1; } };
  const xs = [-20, -3, 2, 10, 34, 60], zs = [-20, 2, 34, 60], got = reliefHeights(world, xs, zs);
  zs.forEach((z, j) => xs.forEach((x, i) => {
    const own = x === -3 || (x === 2 && z === 2) || (x === 34 && z === 34); // between two nodes, on the course, on the reshaped lot
    const right = own ? -1 : Math.fround(200 + .01 * heights[9 + (z + 20) / 2 * 41 + (x + 20) / 2]);
    assert.equal(got[j * xs.length + i], right, `${x}, ${z}`);
  }));
  assert.equal(asked.length, 6);
});
