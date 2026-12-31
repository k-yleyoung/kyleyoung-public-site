import { h } from './hud-roam.js';
import { PERFORMANCE_PARTS } from './vehicle-parts.js';
import { VEHICLES, vehicleTrim } from './vehicle.js';
import { realCarName } from './car-models.js';
import { venueKey } from './town-stations.js';

const names = {
  car: realCarName('compact', 'Honda Civic LX'), pickup: realCarName('crewcab', 'Ford F-150 Lariat'),
  truck: realCarName('box', 'Isuzu NPR-HD'), suv: realCarName('midsuv', 'Ford Explorer XLT'),
};
export const carName = (car) => vehicleTrim(car.kind, car.trimId ?? car.id)?.name ?? VEHICLES[car.kind]?.name ?? names[car.kind] ?? car.kind;
const button = (text, onclick, disabled = false) =>
  h('button', { type: 'button', class: 'btn', text, onclick, disabled });

export class TownWorkshop {
  constructor(town) {
    this.town = town;
    this.views = new WeakMap();
  }
  refreshOpen() {
    const panel = this.town.panel;
    const view = this.views.get(panel);
    if (panel?.isConnected && view && venueKey(this.town.r.inside?.b) === view.site)
      this.open(view.slot);
  }
  open(selected, notice = '') {
    const t = this.town;
    const site = venueKey(t.r.inside?.b);
    if (site !== 'garage' && site !== 'parts') return;
    const bays = t.state.bays;
    const slot = selected ?? Math.max(0, bays.findIndex(Boolean));
    const car = bays[slot];
    const view = { slot, site };
    const content = [
      h('p', {
        text: 'Choose a car stored at Prenger’s. Parts stay fitted when you check it out again.',
      }),
      h(
        'div',
        { class: 'town-actions' },
        ...bays.map((c, i) =>
          h('button', {
            type: 'button',
            class: 'btn' + (slot === i ? ' primary' : ''),
            text: 'Bay ' + (i + 1) + ' · ' + (c ? carName(c) : 'Empty'),
            onclick: () => this.open(i),
          })
        )
      ),
      h('p', { class: 'tg-status', role: 'status', text: notice || 'Wallet · $' + t.wallet.cash }),
    ];
    if (car) {
      const outside = t.r.vehicles.has(t.privateId(slot));
      content.push(h('h2', { text: carName(car) }));
      if (outside) content.push(h('p', { text: 'Check this car back in at Prenger’s to fit parts.' }));
      for (const [id, stockPart] of Object.entries(PERFORMANCE_PARTS)) {
        const part = id === 'tires' && vehicleTrim(car.kind,car.id)?.handling.tracked
          ? { ...stockPart, name: 'Road pads', detail: '24% more cornering grip on roads and paved paths.' }
          : stockPart;
        const install = async () => {
          const result = await t.update(
            { type: id, slot, id: car.id },
            () => venueKey(t.r.inside?.b) === site && !t.r.vehicles.has(t.privateId(slot))
          ).catch(() => ({ status: 'unavailable' }));
          if (!t.panel?.isConnected || venueKey(t.r.inside?.b) !== site) return;
          const current = this.views.get(t.panel);
          if (!current) {
            if (site === 'garage') t.refreshGarage(null, slot, '');
            return;
          }
          // Only the original view gets the notice. A newer counter needs the latest balance and parts.
          if (current !== view) return this.open(current.slot);
          const message =
            result.status === 'serviced'
              ? part.name + ' fitted.'
              : result.status === 'insufficient'
                ? 'Cash balance is too low.'
                : 'That car or part has changed.';
          this.open(slot, message);
        };
        content.push(
          h(
            'article',
            { class: 'town-row' },
            h('div', {}, h('strong', { text: part.name }), h('p', { text: part.detail })),
            button(
              car[id] ? 'Installed' : 'Fit ' + part.name + ' · $' + part.price,
              install,
              car[id] || outside
            )
          )
        );
      }
    } else
      content.push(
        h('p', { text: 'This bay is empty. Store a road car at Prenger’s or buy one at Randy’s.' })
      );
    content.push(
      button(site === 'garage' ? 'Back to garage' : 'Leave parts counter', () =>
        site === 'garage' ? t.openGarage(slot) : t.close()
      )
    );
    t.show(
      'Brakes & tires',
      content,
      site === 'garage' ? 'Personal garage' : 'Max Curnow Chevrolet GMC'
    );
    this.views.set(t.panel, view);
  }
}
