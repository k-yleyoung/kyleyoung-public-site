import assert from 'node:assert/strict';
import test from 'node:test';
import { NeighborGreeting } from '../../public/golf/js/neighbor.js';

function street(id = 'dealer') {
  const walker = { id: 21, x: 150, y: 10, z: 1576, heading: Math.PI, state: 'walk' };
  const doors = { [id]: { x: 370, z: 1576, allowed: true } };
  const notices = [];
  const r = {
    player: { mode: 'foot', x: 150, z: 1579, y: 10 }, cam: { yaw: 0 },
    systems: { peds: { peds: [walker] } }, world: { buildingAt: () => null },
    town: { state: {}, doors }, loadout: { holstered: true }, visibleWeather: { rain: .7 },
    time: 0, hud: { showConversation() {}, showNotice: line => notices.push(line), toast() {} },
  };
  const g = new NeighborGreeting();
  function greet(person = 21) {
    // A guest may receive a fresh object for the same pedestrian.
    r.systems.peds.peds = [{ ...walker, id: person }];
    r.time += 6;
    g.update(r, { greet: true });
    r.time += .85;
    g.update(r, {});
    return g.tip;
  }
  function arrive() {
    g.update(r, { greet: true });
    g.arrive(r, r.town.waypoint);
    r.town.waypoint = null;
  }
  return { g, r, doors, greet, arrive, notices };
}

test('only the recommending neighbor remembers a new discovery and connects it to a real next stop once', () => {
  const { g, r, doors, greet, arrive } = street();
  const first = greet();
  arrive();
  doors.lanes = { x: 540, z: 1576 };
  doors.cinema = { x: 330, z: 1576 };
  assert.doesNotMatch(greet(37).text, /Get a look/);
  g.cancel();
  const reply = greet();
  assert.equal(reply.name, first.name);
  assert.match(reply.text, /Wren at Randy’s.*test drive.*Fast Lane/);
  assert.equal(reply.id, 'lanes');
  assert.equal(reply.distance, 390);
  assert.equal(reply.visited, false);
  assert.equal(r.town.waypoint, null);
  for (let i = 0; i < reply.total; i++) {
    g.update(r, { anotherTip: true });
    assert.doesNotMatch(g.tip.text, /Get a look/);
  }
  assert.equal(g.tip.id, 'lanes');
  g.update(r, { greet: true });
  assert.equal(r.town.waypoint, 'lanes');
  assert.equal(g.progress.count, 1);
});

test('an unaccepted tip, wrong venue or canceled waypoint never creates a memory', () => {
  const { g, r, greet } = street();
  const initial = greet();
  g.cancel();
  assert.equal(greet().text, initial.text);
  g.update(r, { greet: true });
  g.arrive(r, 'lanes');
  r.town.waypoint = null;
  assert.equal(greet().text, initial.text);
  assert.equal(g.progress.count, 0);
});

test('closed or distant recommendations are skipped and an active route gets only a spoken follow-up', () => {
  for (const lanes of [{ x: 300, z: 1576, allowed: false }, { x: 4000, z: 1576 }]) {
    const { r, doors, greet, arrive } = street();
    greet();
    arrive();
    doors.lanes = lanes;
    doors.gallery = { x: 650, z: 1576 };
    const reply = greet();
    assert.equal(reply.id, 'gallery');
    assert.match(reply.text, /Wren at Randy’s.*Cultural Corner/);
    assert.equal(r.town.waypoint, null);
  }
  const { r, greet, arrive, notices } = street('coffee');
  greet();
  arrive();
  r.town.waypoint = 'museum';
  assert.equal(greet(), null);
  assert.match(notices.at(-1), /How was Missouri Coffee/);
  assert.equal(r.town.waypoint, 'museum');
  greet();
  assert.doesNotMatch(notices.at(-1), /How was Missouri Coffee/);
});

test('every local favorite has a short, distinct return greeting on the notice-only HUD', () => {
  const replies = new Set();
  for (const id of ['coffee', 'drivein', 'welcomeCenter', 'gallery', 'dealer', 'careers',
    'resale', 'ymca', 'library', 'lanes', 'cinema', 'pizza']) {
    const { r, greet, arrive, notices } = street(id);
    delete r.hud.showConversation;
    const first = greet();
    arrive();
    const reply = greet();
    assert.equal(reply.id, id);
    assert.ok(reply.visited && reply.text !== first.text && reply.text.length < 90);
    assert.ok(notices.at(-1).includes(reply.text));
    replies.add(reply.text);
  }
  assert.equal(replies.size, 12);
});
