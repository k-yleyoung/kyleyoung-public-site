import assert from 'node:assert/strict';
import { register } from 'node:module';
import test from 'node:test';

// Keep the real preview lifecycle, but copy model and angle labels instead of GPU pixels.
const gallery = `export async function galleryRenderer() {
  return {
    domElement: { dataset: { renderer: 'webgl' } },
    setSize() {},
    render(model, angle) { this.domElement.frame = [model, angle]; },
    dispose() {},
  };
}`;
register('data:text/javascript,' + encodeURIComponent(`
  export function resolve(id, context, next) {
    if (id === './gallery-renderer.js' && context.parentURL.endsWith('/garage-renderer.js')) {
      return { shortCircuit: true, url: ${JSON.stringify('data:text/javascript,' + encodeURIComponent(gallery))} };
    }
    return next(id, context);
  }
`));
const { renderGarage } = await import('../../public/golf/js/garage-renderer.js');

const settle = () => new Promise(resolve => setImmediate(resolve));
function canvas() {
  const frames = [], context = { drawImage: image => frames.push(image.frame) };
  return {
    width: 1000, height: 400, dataset: {}, hidden: false, frames,
    getContext: () => context,
  };
}

test('a successful angle change restores the garage preview after a failed draw', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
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
  t.mock.timers.enable({ apis: ['setTimeout'] });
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
