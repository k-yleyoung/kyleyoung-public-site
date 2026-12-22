import { MAX_HEALTH } from './combat.js';
import { h } from './hud-roam.js';
import { counterVenue } from './service-venues.js';
import { HAIR_COLOURS, HAIRCUTS, hairColour, hairIndex } from './appearance.js';
import { tryGarments } from './retail.js';

/** What a shop's outfit or a salon's chair does to the player's look, in the form the wardrobe saves. */
export function newLook(item, look, style) {
  if (item.wear) return tryGarments(look, style, item.wear);
  if (!item.hair) return null;
  const n = HAIR_COLOURS.length, cut = Math.floor(look[3] / n), colour = hairColour(look[3]);
  const hair = item.hair === 'cut' ? hairIndex((cut + 1) % HAIRCUTS.length, colour) : hairIndex(cut, (colour + 1) % n);
  return { look: [look[0], look[1], look[2], hair], style };
}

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
        const draft = newLook(item, r.cityLook, r.wardrobe);
        if (draft) {
          r.sfx('pickup');
          town.close(); // saving a look resumes play, so the counter closes first, as the fitting room does
          r.hud.emit('save-look', draft);
          r.hud.showNotice(item.name + ' · ' + (item.hair ? 'looking sharp' : 'you are wearing it') + ' · $' + town.wallet.cash + ' left');
          return;
        }
        const before = r.player.health;
        r.player.health = Math.min(MAX_HEALTH, before + (item.health ?? 0));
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
    h('p', { text: venue.serve ?? 'Eat at the counter to regain health.' }),
    status,
    row(...buttons, close),
  ], venue.address);
  panel = town.panel;
}
