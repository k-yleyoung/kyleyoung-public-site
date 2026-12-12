import { h } from './hud-roam.js';

// The pickup list lasts for this visit. It uses no wallet, job or inventory slots.
const items = new Map([
  ['chilled', ['Milk', 'Refrigerator against the back of the grocery aisles']],
  ['bakery', ['Bread', 'Bakery and deli, through the floral department']],
  ['floral', ['Flowers', 'Floral department behind the aisles']],
]);

export function collectPickup(inside, id) {
  if (inside?.b?.venue !== 'supercenter' || !inside.stations?.some(s => s.id === id)) return null;
  const cart = inside.pickupCart ??= new Set();
  if (items.has(id)) cart.add(id);
  const complete = id === 'checkout' && cart.size === items.size;
  const lines = Array.from(items, ([key,[name,room]]) => ({ name, room, picked: cart.has(key) }));
  if (complete) cart.clear();
  return { complete, lines };
}

export function pickupOrder(town, id) {
  const order = collectPickup(town.r.inside, id);
  if (!order) return;
  const tally = order.lines.filter(item => item.picked).length;
  const next = order.complete ? 'Order packed and ready for curbside pickup.'
    : tally === items.size ? 'Bring the order to register 1 by the entrance.'
    : 'Collect all three items before checking out at register 1.';
  town.show(order.complete ? 'Pickup complete' : 'Pickup list · ' + tally + ' of 3', [
    h('p', { text: next }),
    ...order.lines.map(item => h('article', { class: 'town-row' },
      h('div', {}, h('strong', { text: item.name }), h('p', { text: item.room })),
      h('strong', { text: item.picked ? 'In cart' : 'To pick' }))),
    h('button', { type: 'button', class: 'btn primary', text: 'Back to store', onclick: () => town.close() }),
  ], 'Walmart Supercenter');
}
