// Fit options added for the finished Street View passes (12 Dec feature requests).
import assert from 'node:assert/strict';
import test from 'node:test';
import './three-register.mjs';

const { buildBuilding, buildSigns, GeoBuffer, MAT } = await import('../../public/golf/js/houses.js');
const flatGround = () => 200;

// A 12 m by 8 m house whose front faces +z (south): local u is x - 6, v is z - 4.
function house(fit, style = {}) {
  return {
    id: -7,
    kind: 'house',
    poly: [[0, 0], [12, 0], [12, 8], [0, 8]],
    front: Math.PI,
    height: 3,
    ridge: 5.5,
    roof: 'gable',
    style: { form: 'ranch', roof: 'gable', wall: 'siding', garage: { type: 'none' }, porch: 'none', chimney: 'none',
      shrubs: 'none', details: [], wallColour: '#d8d2c4', roofColour: '#4a4a4a', ...style },
    fit,
  };
}

function build(b, lod = 'near') {
  const buf = new GeoBuffer();
  const result = buildBuilding(buf, b, { ground: flatGround, lod });
  return { buf, result };
}

const linear = hex => {
  const c = parseInt(hex.slice(1), 16);
  const ch = v => { const s = v / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
  return [ch(c >> 16), ch((c >> 8) & 255), ch(c & 255)];
};
/** Vertices of one colour (and optionally one material). */
function coloured(buf, hex, material) {
  const [r, g, b] = linear(hex);
  const out = [];
  for (let i = 0; i < buf.mat.length; i++) {
    if (material != null && buf.mat[i] !== material) continue;
    if (Math.abs(buf.col[i * 3] - r) < 2e-3 && Math.abs(buf.col[i * 3 + 1] - g) < 2e-3 && Math.abs(buf.col[i * 3 + 2] - b) < 2e-3) {
      out.push(buf.pos.slice(i * 3, i * 3 + 3));
    }
  }
  return out;
}
const span = (points, axis) => Math.max(...points.map(p => p[axis])) - Math.min(...points.map(p => p[axis]));
const shingles = buf => buf.mat.flatMap((m, i) => m === MAT.SHINGLE ? [buf.pos.slice(i * 3, i * 3 + 3)] : []);

test("heading: 'compass' keeps a fitted part on its compass heading, as n does", () => {
  // Compass heading 0: w runs north-south. Turned 90 degrees, the 10 m by 6 m part would fit the
  // outline better, which is how a part without n used to be turned.
  const part = { c: [6, 4], w: 10, d: 6, angle: 0, ridgeDir: 0, type: 'gable', eave: 3, ridge: 5, datum: 200 };
  const extent = fitPart => {
    const { buf } = build(house({ outlineWalls: true, parts: [fitPart] }));
    const roof = shingles(buf);
    return [Math.min(...roof.map(p => p[0])), Math.max(...roof.map(p => p[0]))];
  };
  const turned = extent(part);
  const compass = extent({ ...part, heading: 'compass' });
  const legacy = extent({ ...part, n: 1 });
  assert.ok(turned[1] - turned[0] > 10, 'without a flag the part is turned across the house');
  assert.ok(compass[1] - compass[0] < 8, 'with the flag the 6 m depth runs east-west');
  assert.deepEqual(compass, legacy);
});

test('an annex part adds a walled wing beyond the outline in both LODs', () => {
  const main = { c: [6, 4], w: 8, d: 12, angle: 0, ridgeDir: Math.PI / 2, type: 'gable', eave: 3, ridge: 5.5, datum: 200, n: 1 };
  const garage = { c: [14, 3], w: 6, d: 4, angle: 0, ridgeDir: 0, type: 'gable', eave: 2.6, ridge: 4, datum: 200, n: 1 };
  for (const lod of ['near', 'far']) {
    const plain = build(house({ outlineWalls: true, parts: [main, garage] }), lod);
    assert.ok(plain.result.warnings.includes('part lies outside the footprint'));
    const { buf, result } = build(house({ outlineWalls: true, parts: [main, { ...garage, annex: true }] }), lod);
    assert.deepEqual(result.warnings, []);
    const walls = buf.mat.flatMap((m, i) => m === MAT.SIDING ? [buf.pos.slice(i * 3, i * 3 + 3)] : []);
    assert.ok(walls.some(([x, y]) => Math.abs(x - 16) < 0.01 && y > 201.5), 'the annex has its far wall');
    assert.ok(shingles(buf).some(([x]) => x > 15.5), 'and its roof');
    assert.ok(result.allowance >= 4, 'collision allowance covers the annex');
    if (lod === 'far') assert.ok(result.triangles <= 60);
  }
});

test('stepWalls raises walls from a lower roof to a set-back raised part', () => {
  const low = { c: [6, 4], w: 8, d: 12, angle: 0, type: 'flat', eave: 3, ridge: 3, datum: 200, n: 1 };
  const room = { c: [6, 3], w: 4, d: 6, angle: 0, type: 'flat', eave: 5.6, ridge: 5.6, datum: 200, n: 1 };
  const wallsAtFront = buf => buf.mat.flatMap((m, i) => m === MAT.SIDING ? [buf.pos.slice(i * 3, i * 3 + 3)] : [])
    .filter(([x, y, z]) => Math.abs(z - 5) < 0.01 && x > 2.9 && x < 9.1 && y > 202.5);
  const without = build(house({ outlineWalls: true, parts: [low, room] }));
  assert.equal(wallsAtFront(without.buf).length, 0);
  const fit = { outlineWalls: true, parts: [low, { ...room, stepWalls: true }],
    features: [{ kind: 'window', face: 'front', u: 0.5, y: 4.0, w: 1, h: 0.9, wallAt: [6, 5] }] };
  const { buf, result } = build(house(fit));
  assert.deepEqual(result.warnings, []);
  const walls = wallsAtFront(buf);
  assert.ok(walls.length >= 4);
  // From the lower roof (eave 3 m above the 200 m datum) to the raised parapet.
  assert.ok(Math.abs(Math.min(...walls.map(p => p[1])) - 202.95) < 1e-6 && Math.max(...walls.map(p => p[1])) > 205.5);
  const glass = buf.mat.flatMap((m, i) => m === MAT.GLASS ? [buf.pos.slice(i * 3, i * 3 + 3)] : []);
  assert.ok(glass.some(([, y, z]) => Math.abs(z - 5) < 0.2 && y > 204), 'the anchored window sits on the step wall');
});

test('a mansard slopes in from shortened walls to a flat top', () => {
  const b = house({ outlineWalls: true, mansard: { height: 1.5, run: 0.6, colour: '#5e4f45' } }, { roof: 'flat' });
  b.kind = 'civic';
  b.roof = 'flat';
  b.height = 4.2;
  b.style = { ...b.style, treatment: 'civic', form: 'commercial', roof: 'flat' };
  for (const lod of ['near', 'far']) {
    const { buf, result } = build(b, lod);
    const band = coloured(buf, '#5e4f45', MAT.SHINGLE);
    assert.ok(band.length > 0, lod);
    const top = Math.max(...band.map(p => p[1]));
    const foot = Math.min(...band.map(p => p[1]));
    assert.ok(Math.abs(top - foot - 1.5) < 0.01);
    // The top edge is inset by the run, the foot reaches past the wall.
    const topXs = band.filter(p => Math.abs(p[1] - top) < 1e-6).map(p => p[0]);
    assert.ok(Math.min(...topXs) > 0.55 && Math.max(...topXs) < 11.45);
    const walls = buf.mat.flatMap((m, i) => m === MAT.SIDING ? [buf.pos.slice(i * 3, i * 3 + 3)] : []);
    assert.ok(Math.max(...walls.map(p => p[1])) <= foot + 1e-6, 'walls stop under the band');
    if (lod === 'near') assert.deepEqual(result.warnings, []);
  }
  // `fasciaColour` paints the band's fascia and soffit; without it they keep the trim.
  const plain = build(b).buf;
  const painted = build({ ...b, fit: { ...b.fit, mansard: { ...b.fit.mansard, fasciaColour: '#123456' } } }).buf;
  assert.equal(coloured(plain, '#123456').length, 0);
  assert.ok(coloured(painted, '#123456').length >= 4);
  assert.deepEqual(Array.from(painted.pos), Array.from(plain.pos));
});

test("a gable vent with shape: 'rect' is a rectangle of the given size", () => {
  const fit = { outlineWalls: true, features: [{ kind: 'gable-vent', face: 'left', u: 0.5, y: 3.8, w: 0.8, h: 0.5, shape: 'rect', colour: '#ff0000' }] };
  const { buf, result } = build(house(fit, { roof: 'gable' }));
  assert.deepEqual(result.warnings, []);
  const rim = coloured(buf, '#ff0000');
  assert.ok(rim.length >= 4);
  assert.ok(Math.abs(span(rim, 2) - 0.8) < 1e-6 && Math.abs(span(rim, 1) - 0.5) < 1e-6);
  const octagonal = build(house({ ...fit, features: [{ ...fit.features[0], shape: undefined }] }, { roof: 'gable' }));
  assert.notEqual(octagonal.result.triangles, result.triangles);
});

test('gableFill colours a gabled porch without roofTieIn', () => {
  const porch = { kind: 'porch', face: 'front', u0: 0.3, u1: 0.7, depth: 1.8, roof: 'gable', columns: 2,
    gableColour: '#3c57a5', gableMaterial: 'siding', roofRise: 1.2 };
  const plain = build(house({ outlineWalls: true, features: [porch] }));
  assert.equal(coloured(plain.buf, '#3c57a5').length, 0, 'unchanged without the flag');
  const { buf, result } = build(house({ outlineWalls: true, features: [{ ...porch, gableFill: true }] }));
  assert.deepEqual(result.warnings, []);
  const gable = coloured(buf, '#3c57a5', MAT.SIDING);
  assert.equal(gable.length, 3);
  assert.ok(Math.abs(span(gable, 1) - 1.2) < 1e-6);
});

test('a hipped porch roof slopes down at both ends', () => {
  const porch = { kind: 'porch', face: 'front', u0: 0.2, u1: 0.8, depth: 2, roof: 'hip', columns: 3, roofColour: '#00aa00' };
  const shed = coloured(build(house({ outlineWalls: true, features: [porch] })).buf, '#00aa00');
  const { buf, result } = build(house({ outlineWalls: true, features: [{ ...porch, hipped: true }] }));
  assert.deepEqual(result.warnings, []);
  const hip = coloured(buf, '#00aa00');
  const roofTop = points => {
    const top = Math.max(...points.map(p => p[1]));
    return points.filter(p => Math.abs(p[1] - top) < 1e-6).map(p => p[0]);
  };
  // The shed's high edge runs the porch's whole width; the hip's ridge is inset at each end.
  assert.ok(span(shed, 0) > 7);
  const ridge = roofTop(hip);
  assert.ok(Math.min(...ridge) > Math.min(...shed.map(p => p[0])) + 1.5);
  assert.ok(Math.max(...ridge) < Math.max(...shed.map(p => p[0])) - 1.5);
});

test('an enclosed gabled porch is a vestibule with walls and a door', () => {
  const porch = { kind: 'porch', face: 'front', u0: 0.4, u1: 0.55, depth: 1.3, roof: 'gable', columns: 2, roofRise: 0.8,
    enclosed: true, wallColour: '#123456', doorColour: '#fefefe', doorGlass: true };
  const { buf, result } = build(house({ outlineWalls: true, features: [porch] }));
  assert.deepEqual(result.warnings, []);
  const walls = coloured(buf, '#123456');
  assert.ok(walls.some(p => Math.abs(p[2] - 9.3) < 0.01), 'the front wall stands at the porch depth');
  assert.ok(walls.some(p => p[1] > 203), 'the gable is filled with the vestibule walls');
  const door = coloured(buf, '#fefefe', MAT.DOOR);
  assert.equal(door.length, 4);
  assert.ok(door.every(p => Math.abs(p[2] - 9.33) < 0.01));
});

test('a fitted window can carry a striped awning', () => {
  const window = { kind: 'window', face: 'front', u: 0.5, y: 0.9, w: 1.6, h: 1.1, style: 'picture' };
  const plain = build(house({ outlineWalls: true, features: [window] }));
  const { buf, result } = build(house({ outlineWalls: true,
    features: [{ ...window, awning: { colour: '#6b3e26', stripe: '#f2efe6', depth: 0.7 } }] }));
  assert.deepEqual(result.warnings, []);
  const hood = coloured(buf, '#6b3e26', MAT.METAL);
  assert.ok(hood.length > 0 && coloured(buf, '#f2efe6', MAT.METAL).length > 0);
  assert.ok(Math.abs(Math.max(...hood.map(p => p[2])) - 8.7) < 1e-6, 'it projects 0.7 m');
  assert.ok(result.triangles > plain.result.triangles);
});

test('signText and signAt place photographed lettering, also under noSign', () => {
  const b = house({ outlineWalls: true, noSign: true, signText: ['CHURCH', 'OF', 'CHRIST'],
    signAt: { face: 'front', u0: 0.45, u1: 0.55, y0: 2.4, y1: 3.4, ink: '#6d6d6d' } });
  b.kind = 'civic';
  b.name = 'Church of Christ';
  b.style = { ...b.style, treatment: 'church' };
  const { result } = build(b);
  const sign = result.signs.find(s => s.lines);
  assert.ok(sign, 'the fitted sign is added');
  assert.deepEqual(sign.lines, ['CHURCH', 'OF', 'CHRIST']);
  assert.equal(sign.painted, true);
  assert.equal(sign.frame, false);
  assert.equal(result.signs.length, 1, 'noSign still suppresses the generated one');
  const ys = sign.corners.map(c => c[1]);
  assert.ok(Math.abs(Math.max(...ys) - Math.min(...ys) - 1) < 1e-6);
  assert.ok(Math.abs(Math.hypot(sign.corners[1][0] - sign.corners[0][0], sign.corners[1][2] - sign.corners[0][2]) - 1.2) < 1e-6);

  // A board sign fills its panel colour and a stacked painted sign draws no frame.
  const calls = [];
  const ctx = new Proxy({ measureText: () => ({ width: 10 }) }, {
    get: (target, key) => key in target ? target[key] : (...args) => calls.push([key, target.fillStyle, ...args]),
    set: (target, key, value) => { target[key] = value; return true; },
  });
  const canvas = { width: 0, height: 0, getContext: () => ctx };
  const board = { text: 'LendNation', kind: 'commercial', painted: false, board: '#2f8c97', ink: '#ffffff',
    corners: [[0, 0, 0], [2, 0, 0], [2, 0.8, 0], [0, 0.8, 0]] };
  buildSigns([board, sign], (w, h) => Object.assign(canvas, { width: w, height: h }));
  assert.ok(calls.some(([key, fill]) => key === 'fillRect' && fill === '#2f8c97'));
  assert.ok(calls.some(([key, fill, text]) => key === 'fillText' && fill === '#ffffff' && text === 'LendNation'));
  assert.ok(!calls.some(([key]) => key === 'strokeRect'));
});

test('gable vents and gable windows find a cross gable whose rectangle starts inside the wall', () => {
  // The main roof's ridge runs east-west; a front cross gable starts 0.25 m behind the front wall.
  const main = { c: [6, 4], w: 12, d: 8, angle: Math.PI / 2, ridgeDir: Math.PI / 2, type: 'gable', eave: 3, ridge: 5, datum: 200, heading: 'compass' };
  const cross = { c: [6, 5.375], w: 4.75, d: 4, angle: 0, ridgeDir: 0, type: 'gable', eave: 3, ridge: 6.2, datum: 200,
    heading: 'compass', continuous: true };
  const fit = { outlineWalls: true, parts: [main, cross], features: [
    { kind: 'gable-vent', face: 'front', u: 0.5, y: 4.3, w: 0.5, h: 0.5, colour: '#ff0000' },
    { kind: 'window', face: 'front', u: 0.5, y: 3.2, w: 0.6, h: 0.7, gable: true },
  ] };
  const { buf, result } = build(house(fit));
  assert.deepEqual(result.warnings, []);
  assert.ok(coloured(buf, '#ff0000').length > 0, 'the vent is drawn');
});

test('casingColour paints a window surround apart from its sash frame, with the same geometry', () => {
  const window = { kind: 'window', face: 'front', u: 0.5, y: 0.9, w: 1.6, h: 1.2, style: 'double-hung', panes: [2, 1],
    projectingCasing: true, frame: '#203040' };
  const plain = build(house({ outlineWalls: true, features: [window] }));
  const { buf, result } = build(house({ outlineWalls: true, features: [{ ...window, casingColour: '#c0a060' }] }));
  assert.deepEqual(result.warnings, []);
  assert.deepEqual(Array.from(buf.pos), Array.from(plain.buf.pos));
  assert.deepEqual(Array.from(buf.idx), Array.from(plain.buf.idx));
  const casing = coloured(buf, '#c0a060');
  assert.ok(casing.length > 0 && coloured(plain.buf, '#c0a060').length === 0);
  // The casing (and sill) reach past the glass; the sash bars keep the frame colour.
  assert.ok(span(casing, 0) > 1.7);
  const bars = coloured(buf, '#203040');
  assert.ok(bars.length > 0 && span(bars, 0) <= 1.6 + 1e-6);
});

test("a gable vent with shape: 'round' is a circle of the given size", () => {
  const fit = { outlineWalls: true, features: [{ kind: 'gable-vent', face: 'left', u: 0.5, y: 3.8, w: 0.6, h: 0.6, shape: 'round', colour: '#ff0000' }] };
  const { buf, result } = build(house(fit, { roof: 'gable' }));
  assert.deepEqual(result.warnings, []);
  const rim = coloured(buf, '#ff0000');
  assert.ok(Math.abs(span(rim, 2) - 0.6) < 1e-6 && Math.abs(span(rim, 1) - 0.6) < 1e-6);
  const [cy, cz] = [Math.min(...rim.map(p => p[1])) + 0.3, Math.min(...rim.map(p => p[2])) + 0.3];
  for (const p of rim) {
    const r = Math.hypot(p[1] - cy, p[2] - cz);
    assert.ok(r < 1e-6 || Math.abs(r - 0.3) < 1e-6, 'rim points are the centre or on the circle');
  }
  const octagonal = build(house({ ...fit, features: [{ ...fit.features[0], shape: undefined }] }, { roof: 'gable' }));
  assert.notEqual(octagonal.result.triangles, result.triangles);
  // Too high for the gable is still refused.
  const high = build(house({ ...fit, features: [{ ...fit.features[0], y: 5.4 }] }, { roof: 'gable' }));
  assert.equal(high.result.warnings.length, 1);
});

test('wide: true lets a shop garage door run past 10 m wide and 4.5 m tall', () => {
  const roof = { c: [15, 6], w: 12, d: 30, angle: 0, type: 'flat', eave: 7, ridge: 7, datum: 200, heading: 'compass' };
  const shed = fit => ({ ...house({ ...fit, parts: [roof] }), poly: [[0, 0], [30, 0], [30, 12], [0, 12]], height: 7, ridge: 7 });
  const door = { kind: 'garage-door', face: 'front', u: 0.5, w: 14, h: 5.2, colour: '#3355aa' };
  const leaf = buf => coloured(buf, '#3355aa', MAT.GARAGE);
  const capped = build(shed({ outlineWalls: true, features: [door] }));
  const wide = build(shed({ outlineWalls: true, features: [{ ...door, wide: true }] }));
  assert.deepEqual(capped.result.warnings, []);
  assert.deepEqual(wide.result.warnings, []);
  assert.ok(Math.abs(span(leaf(capped.buf), 0) - 10) < 1e-6 && Math.abs(span(leaf(capped.buf), 1) - 4.5) < 1e-6);
  assert.ok(Math.abs(span(leaf(wide.buf), 0) - 14) < 1e-6 && Math.abs(span(leaf(wide.buf), 1) - 5.2) < 1e-6);
  const huge = build(shed({ outlineWalls: true, features: [{ ...door, wide: true, w: 40, h: 9 }] }));
  assert.ok(Math.abs(span(leaf(huge.buf), 0) - 24) < 1e-6);
});

test('an open part turns an outline bump into a portico on posts, walled behind', () => {
  // A 4 m by 2 m bump on the south (front) wall, x 4-8 and z 8-10, under a gabled portico.
  const poly = [[0, 0], [12, 0], [12, 8], [8, 8], [8, 10], [4, 10], [4, 8], [0, 8]];
  const main = { c: [6, 4], w: 8, d: 12, angle: 0, ridgeDir: 1.5708, type: 'gable', eave: 3, ridge: 5, datum: 200, heading: 'compass' };
  const portico = { c: [6, 8.5], w: 3, d: 4, angle: 0, ridgeDir: 0, type: 'gable', eave: 2.8, ridge: 4.2, datum: 200, heading: 'compass' };
  const door = { kind: 'door', face: 'front', u: 0.5, colour: '#00ff00' };
  const make = open => build({ ...house({ outlineWalls: true, parts: [main, { ...portico, ...open }], features: [door] }), poly });
  // Is the point (x, y) covered by a triangle lying in the plane z = at?
  const covers = (buf, at, x, y) => {
    const P = i => buf.pos.slice(i * 3, i * 3 + 3);
    for (let t = 0; t < buf.idx.length; t += 3) {
      const [a, b, c] = [0, 1, 2].map(k => P(buf.idx[t + k]));
      if (![a, b, c].every(p => Math.abs(p[2] - at) < 0.03)) continue;
      const side = (p, q) => (q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0]);
      const s = [side(a, b), side(b, c), side(c, a)];
      if (s.every(v => v >= -1e-9) || s.every(v => v <= 1e-9)) return true;
    }
    return false;
  };
  const closed = make({});
  const open = make({ open: { colour: '#ff00ff', postWidth: 0.2 } });
  assert.deepEqual(closed.result.warnings, []);
  assert.deepEqual(open.result.warnings, []);
  assert.ok(covers(closed.buf, 10, 6, 201.5) && !covers(closed.buf, 8, 6, 201.5), 'the bump is walled without open');
  assert.ok(!covers(open.buf, 10, 6, 201.5) && covers(open.buf, 8, 6, 201.5), 'open: walled behind, open in front');
  // Posts at the two outer corners, set inside them, up to the beam under the eave.
  const posts = coloured(open.buf, '#ff00ff').filter(p => p[1] < 202);
  for (const x of [4, 8]) assert.ok(posts.some(p => Math.abs(p[0] - x) < 0.25 && Math.abs(p[2] - 10) < 0.25), `post near x ${x}`);
  assert.ok(posts.every(p => p[0] >= 4 - 1e-6 && p[0] <= 8 + 1e-6 && p[2] <= 10 + 1e-6));
  // The front door moves back onto the closing wall.
  const leaf = coloured(open.buf, '#00ff00');
  assert.ok(leaf.length > 0 && leaf.every(p => p[2] > 7.9 && p[2] < 8.3));
  assert.ok(coloured(closed.buf, '#00ff00').every(p => p[2] > 9.9));
});

test("a roof part's gableColour paints its own gable ends and leaves the walls and the other gables", () => {
  const main = { c: [6, 4], w: 12, d: 8, angle: Math.PI / 2, ridgeDir: Math.PI / 2, type: 'gable', eave: 3, ridge: 5, datum: 200, continuous: true };
  const plain = build(house({ outlineWalls: true, parts: [main] })).buf;
  const painted = build(house({ outlineWalls: true, parts: [{ ...main, gableColour: '#7fa0c1' }] })).buf;
  assert.equal(coloured(plain, '#7fa0c1').length, 0);
  const gables = coloured(painted, '#7fa0c1');
  assert.ok(gables.length > 0, 'the gable ends take the colour');
  assert.ok(gables.every(p => p[1] > 202.8), 'only above the eave');
  assert.ok(span(gables, 0) > 11, 'at both ends of the ridge');
  assert.ok(coloured(painted, '#d8d2c4').some(p => p[1] < 201), 'the walls keep theirs');
});
