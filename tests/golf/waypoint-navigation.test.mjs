import assert from 'node:assert/strict';
import test from 'node:test';
import { layoutMapMarks } from '../../public/golf/js/roam-map.js';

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
    for (let degrees = 0; degrees < 360; degrees += 5) {
      const yaw = degrees * Math.PI / 180;
      const { north: [nx, ny], result } = draw([0, -600], yaw);
      assert.equal(result.length, 1, `missing waypoint at ${degrees}°`);
      const [{ spot: [x, y], dot }] = result;
      assert.ok(Math.hypot(x - nx, y - ny) >= dot + 9 + .75);
      assert.ok((x - width / 2) * Math.sin(yaw) + (y - height / 2) * Math.cos(yaw) < 0);
    }
  });
}
