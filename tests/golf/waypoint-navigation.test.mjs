import assert from 'node:assert/strict';
import test from 'node:test';
import { CityNavigation } from '../../public/golf/js/city-navigation.js';
import { layoutMapMarks, Radar } from '../../public/golf/js/roam-map.js';

// Same job marker, walking range and inset as RoamHud.drawMap and Radar.draw.
function minimap(width, height) {
  const cx = width / 2, cy = height / 2, radius = Math.min(cx, cy);
  const box = { cx, cy, hw: cx - 5, hh: cy - 5 };
  return (pos, yaw = 0) => {
    const marks = pos ? [{ kind: 'job', pos, priority: 2 }] : [];
    return layoutMapMarks(marks, 0, 0, yaw, radius, radius / 150, box);
  };
}

for (const [width, height] of [[232, 148], [184, 120], [132, 88], [100, 68]]) {
  test(`switching an offscreen waypoint from east to north keeps the diamond visible on a ${width}×${height} radar`, () => {
    const draw = minimap(width, height);
    const east = [600, 0], north = [0, -600];
    assert.deepEqual(draw(east).result.map(m => m.pos), [east]);

    const { result, north: [nx, ny] } = draw(north);
    assert.deepEqual(result.map(m => m.pos), [north]);
    const [{ kind, edge, dot, spot: [x, y] }] = result;
    assert.equal(kind, 'job');
    assert.equal(edge, true);
    assert.ok(y < height / 2, 'north is above the player');
    if (height >= 120) assert.equal(x, nx, 'keep the exact bearing when there is room');
    assert.ok(Math.hypot(x - nx, y - ny) >= dot + 9 + .75, 'clear of the compass');
    assert.ok(Math.hypot(x - width / 2, y - height / 2) >= dot + 10 + .75, 'clear of the player');
    assert.ok(x >= dot + 6 && x <= width - dot - 6 && y >= dot + 6, 'inside the frame');
    assert.deepEqual(draw(null).result, [], 'clearing the waypoint removes the diamond');
  });

  test(`the north waypoint stays clear of the compass as the ${width}×${height} radar rotates`, () => {
    const draw = minimap(width, height);
    for (const distance of [600, 60]) for (let degrees = 0; degrees < 360; degrees += 5) {
      const yaw = degrees * Math.PI / 180;
      const { north: [nx, ny], result } = draw([0, -distance], yaw);
      assert.equal(result.length, 1, `missing waypoint at ${distance} m, ${degrees}°`);
      const [{ spot: [x, y], dot }] = result;
      assert.ok(Math.hypot(x - nx, y - ny) >= dot + 9 + .75);
      assert.ok((x - width / 2) * Math.sin(yaw) + (y - height / 2) * Math.cos(yaw) < 0);
    }
  });
}

// Record the diamond copies and solid street strokes sent to the screen.
// Keep one planner and radar so clears and repeat visits exercise their caches.
function walkingRadar(width, height) {
  const planner = new CityNavigation([
    { a: 0, b: 1, pts: [[0, 0], [240, 0]] },
    { a: 0, b: 2, pts: [[0, 0], [0, -240]] },
  ], { walking: true });
  const colour = '#f7cf78';
  let frame;
  function makeCanvas(width, height) {
    const canvas = { width, height };
    const context = new Proxy({
      canvas, dashed: false,
      setLineDash(steps) { this.dashed = steps.length > 0; },
      stroke(path) {
        if (!path && this.strokeStyle === colour) canvas.diamond = 'rim';
        if (!path && this.fillStyle === colour) canvas.diamond = 'inside';
        if (path && !this.dashed && this.strokeStyle === colour) {
          const [x, z] = path.points[0], [endX, endZ] = path.points.at(-1);
          frame.streets.push([endX - x, endZ - z]);
        }
      },
      drawImage(source, x, y, w, h) {
        if (source.diamond) frame.pins.push({ x: x + w / 2, y: y + h / 2, style: source.diamond });
      },
    }, { get: (target, key) => target[key] ?? (() => {}) });
    canvas.getContext = () => context;
    return canvas;
  }
  const makePath = () => ({
    points: [],
    moveTo(x, z) { this.points.push([x, z]); },
    lineTo(x, z) { this.points.push([x, z]); },
  });
  const radar = new Radar({ draw() {} }, { minX: -300, minZ: -300 }, { makeCanvas, makePath, now: () => 0 });
  const screen = makeCanvas(width, height);
  return (pos, z = 0, yaw = 0) => {
    const trip = pos && planner.directions(0, z, pos);
    const marks = pos ? [{ kind: 'job', pos, priority: 2, mark: '', colour }] : [];
    frame = { pins: [], streets: [] };
    radar.draw(screen, marks, [], 0, z, 0, yaw, 150, trip?.route, trip, colour, [width, height]);
    return frame;
  };
}

test('the radar draws an ordinary walking route, clears it and restores it on reselection', () => {
  const draw = walkingRadar(232, 148), east = [80, 0];
  const first = draw(east);
  assert.deepEqual(first.streets, [east]);
  assert.equal(first.pins.length, 1);
  assert.ok(first.pins[0].x > 116);
  assert.deepEqual(draw(null), { pins: [], streets: [] });
  assert.deepEqual(draw(east), first);
});

for (const [width, height] of [[132, 88], [100, 68]]) {
  test(`a reselected waypoint stays visible as it crosses the ${width}×${height} phone radar rim`, () => {
    const draw = walkingRadar(width, height), north = [0, -180];
    assert.deepEqual(draw([80, 0]).streets, [[80, 0]]);
    const switched = draw(north);
    assert.deepEqual(switched.streets, [north]);
    assert.equal(switched.pins.length, 1);
    assert.deepEqual(draw(null), { pins: [], streets: [] });
    assert.deepEqual(draw(north), switched);
    // Walk in, turn the camera while the pin is between the compass and player, then back out.
    for (const distance of [135, 120, 90, 60, 90, 120, 135]) {
      const yaw = distance === 60 ? Math.PI / 4 : 0;
      const frame = draw(north, north[1] + distance, yaw);
      assert.deepEqual(frame.streets, [[0, -distance]]);
      assert.equal(frame.pins.length, 1, `missing diamond at ${distance} m`);
      const [pin] = frame.pins;
      assert.equal(pin.style, distance >= 120 ? 'rim' : 'inside');
      assert.ok((pin.x - width / 2) * Math.sin(yaw) + (pin.y - height / 2) * Math.cos(yaw) < 0, 'diamond is north of the player');
    }
  });
}

test('compact map keeps an angled destination on the correct side as the compass sweeps past', () => {
  const draw = minimap(100, 68);
  for (let deg = 0; deg < 360; deg += 5) for (let off = -45; off <= 45; off += 5) {
    const yaw = deg * Math.PI / 180, bearing = off * Math.PI / 180;
    for (const distance of [60, 89, 112, 130, 150, 300]) {
      const { north, result } = draw([Math.sin(bearing) * distance, -Math.cos(bearing) * distance], yaw);
      assert.equal(result.length, 1, 'missing at ' + [deg, off, distance]);
      const [{ spot: [x, y], dot }] = result;
      assert.ok(Math.hypot(x - north[0], y - north[1]) >= dot + 9.75);
      assert.ok(Math.hypot(x - 50, y - 34) >= dot + 10.75);
      assert.ok((x - 50) * Math.sin(bearing - yaw) - (y - 34) * Math.cos(bearing - yaw) > 0,
        'wrong direction at ' + [deg, off, distance]);
    }
  }
});

function compactDrive(pos, yaw, extra = []) {
  return layoutMapMarks([{ kind: 'job', priority: 2, pos }, ...extra], 0, 0, yaw, 34, 34 / 170,
    { cx: 50, cy: 34, hw: 45, hh: 29 });
}

test('compact driving radar keeps angled destinations visible near the compass corner', () => {
  const yaw = 55 * Math.PI / 180;
  for (const [pos, edge] of [[[-68, -188], true], [[21, -118], false]]) {
    const { north, result } = compactDrive(pos, yaw);
    assert.equal(result.length, 1);
    const [{ spot: [x, y], dot }] = result;
    assert.equal(result[0].edge, edge);
    assert.ok(Math.hypot(x - north[0], y - north[1]) >= dot + 9.75);
    assert.ok(Math.hypot(x - 50, y - 34) >= dot + 10.75);
    const angle = Math.atan2(pos[0], -pos[1]) - yaw;
    assert.ok((x - 50) * Math.sin(angle) - (y - 34) * Math.cos(angle) > 0);
  }
});

test('small camera movements across north keep the destination steady and the turn visible', () => {
  const turn = { kind: 'turn', priority: 1.5, pos: [100, -90] };
  let previous;
  for (const yaw of [.01, 0, -.01, 0, .01]) {
    const { result } = compactDrive([0, -600], yaw, [turn]);
    const [x, y] = result[0].spot;
    if (previous) assert.ok(Math.hypot(x - previous[0], y - previous[1]) < 1, 'diamond jumped across north');
    assert.deepEqual(result.map(m => m.kind), ['job', 'turn']);
    previous = [x, y];
  }
});

test('a close destination stays on its own side when shifted clear of the driver', () => {
  for (const distance of [20, 40]) for (const side of [-1, 1]) {
    const pos = [side * distance / 2, -distance * Math.sqrt(3) / 2];
    const { result } = compactDrive(pos, 0);
    assert.equal(result.length, 1);
    const [{ spot: [x, y], dot }] = result;
    assert.ok((x - 50) * pos[0] + (y - 34) * pos[1] > 0, 'diamond points away from destination');
    assert.ok(Math.hypot(x - 50, y - 34) >= dot + 10.75);
  }
});
