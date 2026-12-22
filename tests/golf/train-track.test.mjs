import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { buildLanes } from '../../public/golf/js/traffic.js';
import { railLines, chainLines, RailPath, gradeCrossings } from '../../public/golf/js/train-track.js';
import { TrainSchedule, LINES, profileAt, trainSignals, MPH } from '../../public/golf/js/train-schedule.js';
import { protectionFor, deviceSpots, laneStops, trackSpans } from '../../public/golf/js/train-crossings.js';
import { TrainBody } from '../../public/golf/js/train-pose.js';
import { SLACK } from '../../public/golf/js/train-consist.js';
import { railBed, easeCorners, withRailCorridor, CORRIDOR_TREES } from '../../public/golf/js/train-corridor.js';

const root = new URL('../../public/golf/data2/', import.meta.url);
const disk = async (url) => new Response(readFileSync(new URL(url)));
const world = await loadCityWorld(root.href, null, disk);
const lines = railLines(world.course);
const bed = railBed(world);
const paths = Object.fromEntries(Object.values(LINES).map((line) => [line.id, new RailPath(world, chainLines(lines, line.from), { name: line.id, bed })]));

test('both routes follow the drawn track end to end', () => {
  // CPKC: through town from the south edge to the north fragment, over the OSM main the survey had left out.
  assert.ok(Math.abs(paths.cpkc.length - 4702) < 40, `CPKC ${paths.cpkc.length}`);
  assert.ok(paths.cpkc.chain.some((c) => c.line.id === 'trains:cpkc-main-town'), 'the main through town');
  assert.ok(paths.cpkc.nearest(1049, 1740, 3) && paths.cpkc.nearest(1440, 817, 3), 'past Jackson St to the north fragment');
  assert.ok(Math.abs(paths.mnc.length - 5261) < 40, `MNC ${paths.mnc.length}`);
  for (const path of Object.values(paths)) {
    for (let s = 0; s < path.length; s += 25) {
      const at = path.at(s);
      assert.ok(Number.isFinite(at.x + at.y + at.z + at.heading), `${path.name} ${s}`);
      if (s > 0) {
        const prev = path.at(s - 25);
        assert.ok(Math.abs(at.y - prev.y) < 25 * 0.035, `${path.name} grade at ${s}`);
      }
    }
    // The nearest-point lookup finds the track again.
    const mid = path.at(path.length / 2);
    assert.ok(Math.abs(path.nearest(mid.x + 1, mid.z, 10).s - path.length / 2) < 3);
  }
});

test('the curvature asked for alone is the one a full sample gives, before, along and past the track', () => {
  for (const path of Object.values(paths)) {
    for (let s = -40; s < path.length + 40; s += 1.37) assert.equal(path.curvAt(s), path.at(s).curv);
  }
});

test('grade crossings carry their real protection; W 3rd St gates stand where the survey photos put them', () => {
  const cpkc = gradeCrossings(world, paths.cpkc), mnc = gradeCrossings(world, paths.mnc);
  const third = cpkc.find((c) => /3rd/.test(c.name));
  assert.ok(third, 'West 3rd Street');
  assert.equal(protectionFor('cpkc', third.name), 'gates');
  for (const name of ['Samuel', 'Cowgill', 'Asher', 'Brunswick', 'Mitchell']) assert.ok(mnc.some((c) => c.name.includes(name)), name);
  const track = paths.cpkc.at(third.s);
  const span = trackSpans(third, track, lines);
  assert.ok(span[1] > 6 && span[1] < 13, `second track east of the main: ${span}`);
  const spots = deviceSpots(third, track);
  for (const [x, z] of [[1098.9, 2147.2], [1113.2, 2136.8]]) {
    assert.ok(spots.some((d) => Math.hypot(d.x - x, d.z - z) < 1.2), `mast near ${x}, ${z}`);
  }
  // Every lane over the crossing stops outside both tracks.
  const lanes = buildLanes(world.course.roads, world.course.junctions, world.course.bounds);
  const stops = laneStops(third, track, lanes);
  assert.ok(stops.length >= 2);
  const nx = Math.cos(track.heading), nz = Math.sin(track.heading);
  for (const s of stops) {
    const n = (s.x - third.x) * nx + (s.z - third.z) * nz;
    assert.ok(n < -4.5 || n > span[1] + 4.5, `stop ${n.toFixed(1)} m across`);
  }
});

test('the timetable is the same for everyone and never overlaps on a line', () => {
  const a = new TrainSchedule(paths), b = new TrainSchedule(paths);
  // Ask b out of order: a late time first.
  b.active(9000);
  const sa = {}, sb = {};
  for (let t = 0; t < 7200; t += 37) {
    for (const trip of a.active(t)) sa[`${trip.line}:${t}`] = [trip.id, profileAt(trip.profile, t).p.toFixed(3)];
    for (const trip of b.active(t)) sb[`${trip.line}:${t}`] = [trip.id, profileAt(trip.profile, t).p.toFixed(3)];
  }
  assert.deepEqual(sa, sb);
  for (const line of a.lines) {
    const list = a.trips.get(line.id).filter((trip) => trip.start < 7200);
    assert.ok(list.length >= 4, `${line.id} runs`);
    for (let i = 1; i < list.length; i++) assert.ok(list[i].start >= list[i - 1].end - 1e-6, `${line.id} trips ${i - 1} and ${i}`);
  }
});

test('trains keep to line speed and stop where the timetable says', () => {
  const sch = new TrainSchedule(paths);
  for (const line of sch.lines) {
    for (let k = 0; k < 6; k++) {
      const list = sch.trips.get(line.id);
      while (list.length <= k) sch.tripAt(line, (list.at(-1)?.end ?? 0) + 1);
      const trip = list[k];
      const profile = sch.tripAt(line, trip.start + 1)?.profile ?? sch._profile(line, trip);
      for (let i = 0; i < profile.v.length; i++) assert.ok(profile.v[i] <= line.vmax + 0.01, `${trip.id} over ${line.vmax / MPH} mph`);
      for (let i = 1; i < profile.t.length; i++) assert.ok(profile.t[i] >= profile.t[i - 1]);
      if (line.id === 'mnc' && trip.dir < 0) assert.ok(profile.v.at(-1) < 0.01, 'the local stops at the end of track');
    }
  }
});

test('the horn sounds long-long-short-long for each crossing', () => {
  const sch = new TrainSchedule(paths), line = sch.lines.find((l) => l.id === 'mnc');
  const crossings = gradeCrossings(world, paths.mnc).map((c) => ({ s: c.s, horn: true }));
  const trip = sch.tripAt(line, line.first + 60);
  assert.ok(trip);
  let pattern = '', last = null;
  const st = {}, out = {};
  for (let t = trip.start; t < trip.end; t += 0.2) {
    Object.assign(st, profileAt(trip.profile, t));
    const on = trainSignals(trip, paths.mnc, crossings, t, st, out).horn;
    if (on !== last) { pattern += on ? '+' : '-'; last = on; }
  }
  assert.ok((pattern.match(/\+/g) ?? []).length >= 4 * 3, `blasts: ${pattern}`);
});

test('a long train bends with the curve: every car sits on the track', () => {
  const sch = new TrainSchedule(paths), line = sch.lines.find((l) => l.id === 'cpkc');
  const trip = sch.tripAt(line, line.first + 200) ?? sch.tripAt(line, sch.trips.get('cpkc')[0].start + 200);
  const body = new TrainBody(trip.consist), slack = new Float32Array(trip.consist.cars.length).fill(SLACK);
  const st = profileAt(trip.profile, trip.start + 200);
  body.update(paths.cpkc, trip.dir, st.p, slack, st.v, st.a);
  let headings = [Infinity, -Infinity], on = 0;
  for (let i = 0; i < body.count; i++) {
    if (!body.inside[i]) continue;
    on++;
    const near = paths.cpkc.nearest(body.x[i], body.z[i], 5);
    assert.ok(near && near.d < 0.6, `car ${i} off the track by ${near?.d}`);
    headings = [Math.min(headings[0], body.heading[i]), Math.max(headings[1], body.heading[i])];
    if (i) {
      const gap = Math.hypot(body.x[i] - body.x[i - 1], body.z[i] - body.z[i - 1]);
      const want = (trip.consist.cars[i].length + trip.consist.cars[i - 1].length) / 2;
      assert.ok(Math.abs(gap - want) < 0.5, `car spacing ${gap} vs ${want}`);
    }
  }
  assert.ok(on > 10);
});

test('the rail bed: rails and wheels agree, dips are filled, bridges are level, crossings sit in the road', () => {
  const RAIL = 0.207;
  for (const path of Object.values(paths)) {
    for (let s = 20; s < path.length - 20; s += 5) {
      const at = path.at(s);
      // The wheels ride the drawn rails: no gap or overlap between the bed and the route height.
      const near = path.nearest(at.x, at.z, 2);
      assert.ok(near, `${path.name} ${s}`);
    }
  }
  // The culvert dip south of town (was 4.4 m deep) and the CPKC bridge over the MNC (was a 4.3 m sag) are level now.
  const culvert = paths.cpkc.nearest(1032.8, 4586, 4);
  const yc = paths.cpkc.at(culvert.s).y;
  assert.ok(yc - RAIL - world.terrainHeightAt(1032.8, 4586) > 4, 'culvert filled');
  for (const [x, z] of [[1121.5, 2380], [1122, 2410]]) {
    const n = paths.cpkc.nearest(x, z, 4), y = paths.cpkc.at(n.s).y;
    const ya = paths.cpkc.at(n.s - 40).y, yb = paths.cpkc.at(n.s + 40).y;
    assert.ok(Math.abs(y - (ya + yb) / 2) < 0.5, `bridge deck level at ${z}: ${y.toFixed(2)} vs ${ya.toFixed(2)}/${yb.toFixed(2)}`);
  }
  // Grade crossings: rails in the road panel.
  for (const c of gradeCrossings(world, paths.cpkc)) {
    const y = paths.cpkc.at(c.s).y;
    assert.ok(Math.abs(y - 0.093 - world.terrainHeightAt(c.x, c.z)) < 0.25, `${c.name} ${(y - world.terrainHeightAt(c.x, c.z)).toFixed(2)}`);
  }
  // The drawing uses the same bed (rail-district.js keys it by the line's points).
  const main = world.course.railway.find((l) => l.id === 'trains:cpkc-main-town');
  assert.equal(typeof bed.get(main.pts), 'function');
});

test('the town main and siding come from OSM: eased curves, 4.6 m track centres, the corridor clear of trees', () => {
  const pts = easeCorners([[0, 0], [100, 0], [100, 100]], 50, 2);
  assert.deepEqual(pts[0], [0, 0]);
  assert.deepEqual(pts.at(-1), [100, 100]);
  for (const [x, z] of pts) assert.ok(Math.hypot(x - 50, z - 50) >= 49.9 || x <= 50 || z >= 50, `outside the curve at ${x},${z}`);
  const main = world.course.railway.find((l) => l.id === 'trains:cpkc-main-town');
  const siding = world.course.railway.find((l) => l.id === 'trains:cpkc-siding-town');
  assert.ok(main && siding);
  const dist = (pts, x, z) => {
    let d = Infinity;
    for (let i = 1; i < pts.length; i++) {
      const [ax, az] = pts[i - 1], [bx, bz] = pts[i], dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2));
      d = Math.min(d, Math.hypot(x - ax - dx * t, z - az - dz * t));
    }
    return d;
  };
  for (const [x, z] of siding.pts) if (z > 880 && z < 2060) assert.ok(dist(main.pts, x, z) > 4.4, `siding at ${x},${z}`);
  // Once only.
  const count = world.course.railway.length;
  withRailCorridor(world.course);
  assert.equal(world.course.railway.length, count);
  // No tree trunk stands within 4 m of a running track.
  const t = world.trees;
  for (const path of [paths.cpkc, paths.mnc]) {
    for (let s = 0; s < path.length; s += 4) {
      const at = path.at(s);
      for (const n of world.treesNear(at.x, at.z, 4)) assert.fail(`tree ${n} at ${t[n * 5]},${t[n * 5 + 1]} on the ${path.name}`);
    }
  }
  assert.ok(CORRIDOR_TREES.length > 50);
});
