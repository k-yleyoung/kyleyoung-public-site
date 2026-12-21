import test from 'node:test';
import assert from 'node:assert/strict';
import { shotTargets } from '../../public/golf/js/roam-combat.js';
import { CombatAudio, SOUNDS } from '../../public/golf/js/combat-audio.js';

const heightAt = () => 0;

test('a child is never a shot target, whatever the weapon', () => {
  const peds = [{ id: 1, x: 5, z: 0 }, { id: 2, x: 6, z: 0, child: true }];
  const out = shotTargets({ peds, origin: [0, 1.5, 0], range: 60, heightAt });
  assert.deepEqual(out.map((t) => t.id), [1]);
});

/** A minimal Web Audio stand-in: counts started sources. */
function fakeSound() {
  const started = [];
  const node = () => ({ connect: (n) => n ?? node(), gain: { value: 1 }, frequency: { value: 0 }, Q: { value: 0 },
    threshold: { value: 0 }, knee: { value: 0 }, ratio: { value: 0 }, attack: { value: 0 }, release: { value: 0 } });
  let time = 0;
  const ctx = {
    sampleRate: 8000,
    get currentTime() { return time; },
    createBuffer: (ch, n) => { const data = Array.from({ length: ch }, () => new Float32Array(n)); return { getChannelData: (i) => data[i] }; },
    createDynamicsCompressor: node, createConvolver: node, createGain: node, createBiquadFilter: node,
    createBufferSource: () => { const src = { ...node(), playbackRate: { value: 1 }, start: () => started.push(src.buffer) }; return src; },
  };
  return { sound: { ctx, master: node(), enabled: true }, started, advance: (s) => { time += s; } };
}

test('a landed hit gives the shooter one confirmation: body, head or takedown, one per shotgun volley', () => {
  for (const name of ['confirm-body', 'confirm-head', 'confirm-kill']) assert.equal(typeof SOUNDS[name], 'function', name);
  const f = fakeSound();
  const audio = new CombatAudio(() => f.sound);
  audio.confirm({});
  audio.confirm({}); // pellets of the same volley
  assert.equal(f.started.length, 1);
  f.advance(0.3);
  audio.confirm({ head: true });
  f.advance(0.3);
  audio.confirm({ kill: true });
  assert.equal(f.started.length, 3);
  const [body, head, kill] = f.started;
  assert.ok(body && head && kill && body !== head && head !== kill, 'three different buffers');
  for (const b of f.started) assert.ok(b.getChannelData(0).every(Number.isFinite));
});

test('the hit marker pops and settles; a head hit and a takedown read bigger and a takedown lasts longer', async () => {
  const { RoamHud } = await import('../../public/golf/js/hud-roam.js');
  const calls = [];
  const fake = { hitMark: { classList: { toggle: (c, on) => calls.push({ kill: on }) }, animate: (frames, opts) => { calls.at(-1).frames = frames; calls.at(-1).ms = opts.duration; return { cancel() {} }; } } };
  const pop = (f) => Number(/scale\(([\d.]+)\)/.exec(f[0].transform)[1]);
  RoamHud.prototype.hitMarker.call(fake, false, 'torso');
  RoamHud.prototype.hitMarker.call(fake, false, 'head');
  RoamHud.prototype.hitMarker.call(fake, true, 'torso');
  const [body, head, kill] = calls;
  assert.equal(body.kill, false);
  assert.equal(kill.kill, true);
  assert.ok(pop(body.frames) > 1 && pop(head.frames) > pop(body.frames) && pop(kill.frames) > pop(head.frames));
  assert.ok(kill.ms > body.ms);
  assert.equal(body.frames.at(-1).opacity, 0, 'fades out');
});

test('going down (busted or wasted) releases the mouse without opening the pause menu', async () => {
  const { readFile } = await import('node:fs/promises');
  const src = await readFile(new URL('../../public/golf/js/roam.js', import.meta.url), 'utf8');
  const body = /\n  goDown\(cause\) \{([\s\S]*?)\n  \}/.exec(src)?.[1] ?? '';
  const off = body.indexOf('this.wantLock = false'), unlock = body.indexOf('this.input.unlock()');
  assert.ok(unlock > 0, 'goDown releases the pointer');
  assert.ok(off >= 0 && off < unlock, 'and clears wantLock first, as every other deliberate release does (the pointerlockchange handler pauses otherwise)');
});
