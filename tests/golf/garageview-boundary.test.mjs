import assert from 'node:assert/strict';
import { register } from 'node:module';
import test from 'node:test';

// Keep the real preview lifecycle, but copy model and angle labels instead of GPU pixels.
const galleryURL = 'data:text/javascript,' + encodeURIComponent(`
  export let device;
  export async function galleryRenderer() {
    device = {
      domElement: { dataset: { renderer: 'webgl' } },
      setSize() {},
      render(model, angle) {
        if (this.disposed) throw new Error('Drawing on a retired device');
        this.domElement.frame = [model, angle];
      },
      dispose() { this.disposed = true; },
    };
    return device;
  }
`);
register('data:text/javascript,' + encodeURIComponent(`
  export function resolve(id, context, next) {
    if (id === './gallery-renderer.js' && context.parentURL.includes('/garage-renderer.js?garageview-test=')) {
      return { shortCircuit: true, url: ${JSON.stringify(galleryURL)} };
    }
    return next(id, context);
  }
`));
const gallery = await import(galleryURL);

// Give each fake clock its own studio cache and retirement timer.
function garage(t) {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  return import('../../public/golf/js/garage-renderer.js?garageview-test=' + encodeURIComponent(t.name));
}

const settle = () => new Promise(resolve => setImmediate(resolve));
function canvas() {
  const frames = [], context = { drawImage: image => frames.push(image.frame) };
  return {
    width: 1000, height: 400, dataset: {}, hidden: false, frames,
    getContext: () => context,
  };
}

test('a successful angle change restores the garage preview after a failed draw', async t => {
  const { renderGarage } = await garage(t);
  const warn = t.mock.method(console, 'warn', () => {});
  const view = canvas();
  const front = renderGarage(view, 'coupe', 'front');
  await settle();
  front();

  t.mock.method(view.getContext('2d'), 'drawImage', () => { throw new Error('Lost preview'); }, { times: 1 });
  const side = renderGarage(view, 'coupe', 'side');
  await settle();
  assert.equal(warn.mock.callCount(), 1);
  assert.equal(view.hidden, true);

  // TownLife.showModel keeps the canvas when the player changes angles.
  side();
  renderGarage(view, 'coupe', 'rear');
  await settle();
  assert.deepEqual(view.frames, [['coupe', 'front'], ['coupe', 'rear']]);
  assert.equal(view.hidden, false);
});

test('switching bays and returning while previews are pending only draws the current selection', async t => {
  const { renderGarage } = await garage(t);
  const first = canvas(), second = canvas(), returned = canvas();
  const leaveFirst = renderGarage(first, 'coupe', 'front');
  leaveFirst();
  const leaveSecond = renderGarage(second, 'pickup', 'front');
  leaveSecond();
  const changeAngle = renderGarage(returned, 'coupe', 'front');
  changeAngle();
  renderGarage(returned, 'coupe', 'rear');
  await settle();

  assert.deepEqual(first.frames, []);
  assert.deepEqual(second.frames, []);
  assert.deepEqual(returned.frames, [['coupe', 'rear']]);
});

test('the selected model draws again after leaving the garage past the idle timeout', async t => {
  const { renderGarage } = await garage(t);
  const first = canvas(), returned = canvas();
  const leave = renderGarage(first, 'pickup', 'front');
  await settle();
  const previous = gallery.device;
  leave();
  t.mock.timers.tick(30000);
  assert.equal(previous.disposed, true);
  assert.deepEqual(first.frames, [['pickup', 'front']]);

  renderGarage(returned, 'pickup', 'front');
  await settle();
  assert.notEqual(gallery.device, previous);
  assert.deepEqual(returned.frames, [['pickup', 'front']]);
  assert.equal(returned.hidden, false);
});

test('device loss on re-entry preserves the latest angle and skips cancelled previews', async t => {
  const { renderGarage } = await garage(t);
  const warn = t.mock.method(console, 'warn', () => {});
  const first = canvas(), switched = canvas(), returned = canvas();
  const leave = renderGarage(first, 'coupe', 'front');
  await settle();
  leave();

  const switchBack = renderGarage(switched, 'pickup', 'front');
  switchBack();
  const changeAngle = renderGarage(returned, 'coupe', 'front');
  changeAngle();
  renderGarage(returned, 'coupe', 'side');
  // The cached device is lost after the requests, before their promise callbacks run.
  gallery.device.onDeviceLost();
  await settle();

  assert.deepEqual(switched.frames, []);
  assert.deepEqual(returned.frames, [['coupe', 'side']]);
  assert.equal(returned.hidden, false);
  assert.equal(warn.mock.callCount(), 0);
});
