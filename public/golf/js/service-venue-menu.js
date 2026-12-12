import { MAX_HEALTH } from './combat.js';
import { h } from './hud-roam.js';
import { counterVenue } from './service-venues.js';

export function openServiceCounter(town, target) {
  const r = town.r;
  const inside = r.inside;
  const key = inside?.b.nightclub ?? inside?.b.serviceVenue ?? inside?.b.photoVenue;
  const venue = counterVenue(key);
  if (!venue || !inside.stations.includes(target)) return;
  const atCounter = () => r.inside === inside && r.player.mode === 'interior'
    && Math.hypot(r.avatar.x - target.x, r.avatar.z - target.z) <= target.reach;
  if (!atCounter()) return;
  const close = h('button', { type: 'button', class: 'btn', text: 'Close', onclick: () => town.close() });
  const row = (...buttons) => h('div', { class: 'town-actions' }, ...buttons);
  if (!venue.food) {
    town.show(venue.name, [
      h('p', { class: 'tg-status', text: 'Reception and display gallery' }),
      h('p', { text: 'Look around the showroom for the display cases and seating.' }),
      row(close),
    ], venue.address);
    return;
  }

  town.wallet.refresh();
  const status = h('p', { class: 'tg-status', role: 'status', text: 'Wallet · $' + town.wallet.cash });
  let panel, pending = false;
  const buttons = venue.food.map(item => h('button', {
    type: 'button', class: 'btn primary', text: item.name + ' · $' + item.price, onclick: () => void order(item),
  }));
  const available = () => atCounter() && town.panel === panel && panel?.isConnected;
  async function order(item) {
    if (pending || !available()) return;
    pending = true;
    for (const button of buttons) button.disabled = true;
    try {
      const result = await town.update({ type: 'venue-food', venue: key, id: item.id }, available);
      if (result.status === 'served') {
        const before = r.player.health;
        r.player.health = Math.min(MAX_HEALTH, before + item.health);
        r.hud.setHealth(r.player.health);
        r.sfx('pickup');
        const healed = Math.round(r.player.health - before);
        status.textContent = item.name + ' served · ' + (healed > 0 ? '+' + healed + ' health · ' : '') + '$' + town.wallet.cash + ' left';
      } else if (result.status === 'insufficient') status.textContent = 'Cash balance is too low.';
      else status.textContent = 'Step back to the counter to order.';
    } finally {
      pending = false;
      for (const button of buttons) button.disabled = false;
    }
  }
  town.show(venue.name, [
    h('p', { text: 'Eat at the counter to regain health.' }),
    status,
    row(...buttons, close),
  ], venue.address);
  panel = town.panel;
}
