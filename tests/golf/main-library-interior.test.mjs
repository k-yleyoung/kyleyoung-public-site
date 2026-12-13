import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { avatarStep, newAvatar, worldEnv } from '../../public/golf/js/avatar.js';
import { buildInterior, disposeInterior } from '../../public/golf/js/interior-view.js';
import { atExit, canEnter, exteriorAccess, interiorEnv, layoutFor, localToWorld } from '../../public/golf/js/interiors.js';
import { MAIN_LIBRARY } from '../../public/golf/js/main-library-interior.js';
import { pickInteraction } from '../../public/golf/js/roam-core.js';
import { loadWorld } from '../../public/golf/js/world.js';

const root = new URL('../../public/golf/data2/', import.meta.url);
const disk = async url => new Response(readFileSync(new URL(url)));
const world = await loadWorld(root.href, null, disk, 'green-hills/area.json', 'downtown/area.json');
const building = world.course.buildings.find(b => b.venueName === 'Livingston County Library');
assert.ok(building?.door, 'The Main Branch is in the published downtown area');

function walkableFrom(layout) {
  const env = interiorEnv(layout), [x, z] = layout.entry;
  const queue = [[0,0]], visited = new Set(['0,0']), step = .22;
  assert.equal(env.blocked(x,z), false);
  for (let i = 0; i < queue.length; i++) {
    const [u,v] = queue[i];
    for (const [du,dv] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const key = `${u + du},${v + dv}`;
      if (visited.has(key)) continue;
      visited.add(key);
      if (env.blocked(x + (u+du/2)*step, z + (v+dv/2)*step)) continue;
      if (!env.blocked(x + (u+du)*step, z + (v+dv)*step)) queue.push([u+du,v+dv]);
    }
  }
  return queue.map(([u,v]) => [x+u*step,z+v*step]);
}

test('the Locust Street door aligns with the surveyed Main Branch and opens into its public gallery', () => {
  const layout = layoutFor(building, building.id);
  assert.equal(layout.profile, MAIN_LIBRARY);
  assert.equal(layout.noWeapons, false); // weapons may be drawn in every interior but a school's (owner decision, Dec 2026)
  assert.ok(canEnter(world, building));
  const door = layout.doors.find(d => d.exit);
  const [x,z] = localToWorld(layout, door.x, door.z);
  assert.ok(Math.hypot(x - building.door[0], z - building.door[1]) <= .5);
  const exterior = exteriorAccess(building, worldEnv(world));
  assert.ok(exterior && Math.hypot(exterior[0] - building.door[0], exterior[1] - building.door[1]) <= 1);
  assert.ok(atExit(layout, ...layout.entry));
  const env = interiorEnv(layout);
  const [ex,ez,heading] = layout.entry;
  const walker = newAvatar([ex,ez], heading, env);
  for (let i = 0; i < 114; i++) avatarStep(walker, { move: [0,1] }, env, 1/60);
  assert.ok(walker.z > -5.02, 'The ordinary walking controller reaches the circulation desk from Locust');
  assert.equal(walker.stuck, false);
  const desk = layout.props.find(p => p.kind === 'curved circulation desk');
  assert.equal(env.blocked(desk.x,desk.z), true);
  const youth = world.course.buildings.find(b => b.venueName === 'Lillian DesMarias Youth Library');
  assert.ok(youth && layoutFor(youth,youth.id).library);
});

test('the working elevator reaches the documented lower, first and second floors', () => {
  const main = layoutFor(building, building.id);
  const expected = ['lower-level circulation and non-fiction','first-floor circulation desk','former federal courtroom'];
  for (const [i,{floor,elevation}] of main.mainLibrary.lift.floors.entries()) {
    const layout = layoutFor(building, building.id, floor);
    const cells = walkableFrom(layout), env = interiorEnv(layout), lift = layout.mainLibrary.lift;
    assert.equal(layout.floor, floor);
    assert.equal(env.floorAt(...lift.landing), elevation);
    assert.ok(layout.rooms.some(r => r.name === expected[i]));
    assert.equal(layout.doors.some(d => d.exit), floor === 0);
    assert.deepEqual(lift.landing, main.mainLibrary.lift.landing);
    const [x,z] = lift.landing;
    const call = { kind: 'elevator', id: 'elevator', label: 'Use the elevator', x, z, reach: 1.18 };
    assert.equal(pickInteraction({ mode: 'interior', local: [x,z] }, [call]).prompt, 'Use the elevator');
    assert.equal(pickInteraction({ mode: 'foot', x, z }, [call]), null);
    assert.ok(cells.some(([px,pz]) => Math.hypot(x-px,z-pz) <= .25));
    for (const room of layout.rooms) {
      assert.ok(cells.some(([px,pz]) => Math.abs(px-room.x)<room.w/2 && Math.abs(pz-room.z)<room.d/2), room.name);
    }
    const view = buildInterior(layout);
    try {
      assert.equal(view.position.y, elevation);
      assert.ok(view.getObjectByName('Library ceilings'));
      view.traverse(mesh => {
        if (!mesh.isMesh) return;
        const position = mesh.geometry.getAttribute('position');
        assert.ok(position.count > 0 && position.array.every(Number.isFinite), mesh.name);
      });
    } finally {
      disposeInterior(view);
    }
  }
});
