import assert from 'node:assert/strict';
import test from 'node:test';
import { makeAimGuide } from '../../public/golf/js/actors.js';

test('the guide shows the entire flight and follows the short-game break to rest', () => {
  const guide = makeAimGuide({ heightAt: (x, z) => z * 0.2 });
  const path = Array.from({ length: 251 }, (_, i) => [i, i / 10, 0]);
  const rollout = [[250, 25, 0], [253, 0, 2], [256, 0, 1]];
  guide.set(path, [0, 0, 0], [256, 1], 0.2, rollout);
  const [arc, line] = guide.group.children;
  const a = arc.geometry.attributes.position, b = line.geometry.attributes.position;
  assert.equal(a.getX(arc.geometry.drawRange.count - 1), 250);
  assert.equal(b.getX(0), 250);
  assert.equal(b.getZ(32), 2);
  assert.equal(b.getZ(b.count - 1), 1);
  const dashDistances = line.geometry.attributes.lineDistance;
  guide.set([], [250, 0, 0], [256, 1], 0.2, rollout);
  assert.equal(line.geometry.attributes.lineDistance, dashDistances);
  assert.equal(arc.geometry.drawRange.count, 0);
  assert.ok(line.material.dashSize < 0.3);
});

async function courseGame() {
  const { readFile } = await import('node:fs/promises');
  const { Game } = await import('../../public/golf/js/game.js');
  const { loadWorld } = await import('../../public/golf/js/world.js');
  const data = new URL('../../public/golf/data2/', import.meta.url);
  const world = await loadWorld('/map/', null, async path =>
    new Response(await readFile(new URL(path.split('/').pop(), data))));
  return Object.assign(Object.create(Game.prototype), {
    world, wind: [0, 0], meter: {}, hud: { setShot() {} }, guide: { set() {} },
  });
}

test('recommended short putts drop from around every pin in the surveyed world', async () => {
  const { CLUBS } = await import('../../public/golf/js/clubs.js');
  const game = await courseGame();
  const { world } = game;
  for (const hole of world.course.holes) {
    for (const pin of hole.pins) {
      game.round = { list: [{ pin }], holeIndex: 0, current: { guest: { strokes: 3 } } };
      for (const [d, aim] of [[0.37, 0], [0.50, Math.PI / 2], [1.1, Math.PI], [0.85, -Math.PI / 2]]) {
        const x = pin[0] - Math.sin(aim) * d, z = pin[1] + Math.cos(aim) * d;
        const player = { id: 'guest', ballPos: [x, world.heightAt(x, z), z], club: CLUBS.length - 1, aim };
        game.readTapIn(player, d);
        game.preview(player);
        assert.ok(Math.hypot(game.aimEnd[0] - pin[0], game.aimEnd[1] - pin[1]) < 1e-5,
          `hole ${hole.n} from ${d} metres`);
      }
    }
  }
});

test('both second-hole tees suggest a playable opening through the surveyed trees', async () => {
  const { CLUBS, suggestClub, powerForCarry } = await import('../../public/golf/js/clubs.js');
  const { BallSim } = await import('../../public/golf/js/physics.js');
  const { SURFACE } = await import('../../public/golf/js/config.js');
  const game = await courseGame();
  const hole = game.world.course.holes[1];
  for (const tee of hole.tees) {
    const pin = hole.pins[tee.loop - 1], [x, z] = tee.pos;
    game.round = { list: [{ pin, tee: tee.pos }], holeIndex: 0, current: { guest: { strokes: 0 } } };
    const distance = Math.hypot(pin[0] - x, pin[1] - z);
    const aim = Math.atan2(pin[0] - x, z - pin[1]);
    const club = CLUBS.findIndex(c => c.id === suggestClub(distance, SURFACE.TEE));
    const p = { id: 'guest', ballPos: [x, game.world.heightAt(x, z), z], aim, club };
    p.aim = game.clearAim(p, aim, distance);
    const power = Math.min(1, powerForCarry(CLUBS[p.club].id, distance, SURFACE.TEE));
    const sim = new BallSim(game.world, { wind: [0, 0], rng: () => 0.001 });
    sim.launch(game.launchOf(p, power, 0, () => 0.5));
    for (let t = 0; t < 30 && sim.state !== 'rest'; t += 1 / 30) sim.step(1 / 30);
    assert.equal(sim.result, 'ok');
    assert.ok(!sim.events.some(e => e.type === 'tree'));
    assert.ok(Math.hypot(sim.pos[0] - pin[0], sim.pos[2] - pin[1]) < distance / 3);
  }
});

test('every club reaches the ball at impact and the putter stays low through the stroke', async () => {
  const { makeGolfer } = await import('../../public/golf/js/actors.js');
  const { Vector3 } = await import('three');
  const golfer = makeGolfer(0x8f4553);
  const travel = {};
  for (const [id, kind] of [['DR', 'wood'], ['PW', 'iron'], ['PT', 'putter']]) {
    golfer.setClub(id);
    golfer.setSwing(0);
    golfer.group.updateMatrixWorld(true);
    const club = golfer.group.getObjectByName(kind);
    assert.deepEqual(club.parent.children.filter(c => c.visible), [club]);
    const vertices = club.geometry.attributes.position;
    const point = new Vector3(), contact = new Vector3();
    let distance = Infinity;
    for (let i = 0; i < vertices.count; i++) {
      point.fromBufferAttribute(vertices, i).applyMatrix4(club.matrixWorld);
      const d = Math.hypot(point.x, point.y - 0.02135, point.z);
      if (d < distance) { distance = d; contact.fromBufferAttribute(vertices, i); }
    }
    assert.ok(distance < 0.065, kind + ' face meets the ball');
    golfer.setSwing(-1);
    golfer.group.updateMatrixWorld(true);
    const top = contact.clone().applyMatrix4(club.matrixWorld);
    assert.ok(top.z > 0.2, kind + ' moves behind the ball');
    golfer.setSwing(1);
    golfer.group.updateMatrixWorld(true);
    const finish = contact.clone().applyMatrix4(club.matrixWorld);
    assert.ok(finish.z < -0.15, kind + ' follows the target line');
    travel[kind] = top.distanceTo(finish);
    if (kind === 'putter') assert.ok(top.y < 0.16 && finish.y < 0.16);
  }
  assert.ok(travel.putter < travel.wood * 0.65);
});

test('a remote putt selects the transmitted club and launches from the contact pose', async () => {
  const { makeGolfer } = await import('../../public/golf/js/actors.js');
  const { CLUBS } = await import('../../public/golf/js/clubs.js');
  const game = await courseGame();
  const [x, z] = game.world.course.holes[0].pins[0];
  const h = game.world.heightAt(x, z);
  const golfer = makeGolfer(0xffffff);
  const p = { id: 'peer', ballPos: [x + 2, h, z - 3], golfer, ball: { clearTrail() {} }, club: 0 };
  const poses = [];
  const swing = golfer.setSwing;
  golfer.setSwing = value => { poses.push(value); swing(value); };
  game.players = new Map([[p.id, p]]);
  game.session = { me: 'local' };
  game.round = { holeIndex: 0, list: [{ pin: [x, z] }], current: { [p.id]: { strokes: 0 } } };
  const club = CLUBS.findIndex(c => c.id === 'PT');
  const message = { from: p.id, club, launch: { pos: [x, h + 0.02135, z], vel: [0, 0, -1.6], spin: [0, 0, 0] } };
  game.onRemoteShot(message);
  assert.equal(p.mode, 'flight');
  assert.deepEqual(p.ballPos, [x, h, z]);
  assert.deepEqual(golfer.group.position.toArray(), p.ballPos);
  assert.equal(p.club, club);
  assert.ok(golfer.group.getObjectByName('putter').visible);
  assert.deepEqual(poses, [0]);
  assert.equal(p.swingT, 0);
  assert.ok(p.swing > 0 && p.swing < 0.5);
  game.onRemoteShot({ ...message, club: 900 });
  assert.equal(p.club, club);
});
