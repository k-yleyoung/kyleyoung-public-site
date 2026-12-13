// Panels for homes and owned cars: the listings (realty office, yard signs, Homes & land), your home's
// menu and decorating, the garage, the gun safe, businesses and the in-game "cars online" shop.
// Built on TownLife.show().
import { h } from './hud-roam.js';
import { floorPlan } from './town-realty.js';
import { previewCar } from './garage-model.js';
import { WEAPONS } from './combat.js';
import { giveWeapon, selectWeapon } from './roam-combat.js';
import { DOOR_COLOURS } from './home-store.js';
import { quote, recoveryFee, PART_NAMES, PART_PRICES } from './owned-vehicles.js';

const btn = (text, onclick, disabled = false, primary = false) =>
  h('button', { type: 'button', class: 'btn' + (primary ? ' primary' : ''), text, disabled, onclick });
const row = (...content) => h('div', { class: 'town-actions' }, ...content.filter(Boolean));
const money = (n) => '$' + n.toLocaleString('en-US');
const hex = (n) => '#' + n.toString(16).padStart(6, '0');
const swatch = (text, colour, onclick, on) => {
  const b = btn(text, onclick, false, on);
  b.style.setProperty('--paint', hex(colour));
  b.classList.add('paint-swatch');
  return b;
};
const STATUS = {
  garage: 'In your garage', street: 'Parked on the street', driving: 'You are driving it', shop: 'At Prenger’s workshop',
  delivering: 'On its way', destroyed: 'Destroyed', impounded: 'At the impound lot',
};
const BANDS = [['Under $1,000', 0, 1000], ['$1,000 to $2,000', 1000, 2000], ['Over $2,000', 2000, Infinity]];
const SHORT = { trailer: 'Mobile home', ranch: 'Ranch', bungalow: 'Bungalow', victorian: 'Victorian', farmhouse: 'Farm', loft: 'Loft', upscale: 'Executive', family: 'Family home', custom: 'Your build', house: 'House' };

export class HomePanels {
  constructor(life) {
    this.life = life;
    this.order = null;
    this.band = -1;
  }
  get t() {
    return this.life.town;
  }
  stillOpen() {
    return this.t?.panel?.isConnected;
  }
  facts(home) {
    const acres = home.acres >= 1 ? home.acres + ' acres' : home.acres > 0 ? home.acres.toFixed(2).replace(/^0/, '') + ' acre lot' : 'No yard';
    return [home.beds + ' bed', home.baths + ' bath', home.sqft.toLocaleString('en-US') + ' sq ft', acres, 'Built ' + home.built].join(' · ');
  }

  /** Every listing, one open at a time, with its floor plan and the Buy button. */
  market(id = null, message = '') {
    const life = this.life, t = this.t;
    if (!t) return;
    life.wallet.refresh();
    const list = life.homes.slice().sort((a, b) => a.price - b.price || a.buildingId - b.buildingId);
    if (!list.length) {
      t.show('Homes for sale', [h('p', { text: 'No homes are listed on this map.' }), btn('Close', () => t.close())], 'Gaslight Real Estate');
      return;
    }
    const picked = life.byId.get(id);
    if (picked) this.band = BANDS.findIndex(([, lo, hi]) => picked.price >= lo && picked.price < hi);
    const shown = this.band < 0 ? list : list.filter((x) => x.price >= BANDS[this.band][1] && x.price < BANDS[this.band][2]);
    const home = picked ?? shown.find((x) => !life.owns(x.id)) ?? shown[0] ?? list[0];
    const owned = life.owns(home.id);
    const why = life.blocked();
    const cash = life.wallet.cash;
    const busy = !['foot', 'interior'].includes(life.r.player.mode) || !!t.state.active || !!why;
    const buy = async () => {
      const res = await life.buyHome(home.id);
      if (this.stillOpen()) this.market(home.id, res.message);
    };
    const content = [
      h('p', { class: 'town-hint', text: 'Wallet ' + money(cash) + ' · game dollars (1 game $ ≈ US$100). Your homes save in this browser.' }),
      row(
        btn('All ' + list.length, () => { this.band = -1; this.market(); }, false, this.band < 0),
        ...BANDS.map(([name], i) => btn(name, () => { this.band = i; this.market(); }, false, this.band === i)),
        life.businesses?.length ? btn('Businesses', () => this.business()) : null,
      ),
      row(...shown.map((x) => btn(SHORT[x.type] + ' · ' + x.street.replace(/ (Street|Avenue|Drive|Road|Lane)$/, '') + ' · ' + money(x.price) + (life.owns(x.id) ? ' · yours' : ''), () => this.market(x.id), false, x === home))),
      h('h2', { text: home.name }),
      h('p', { text: home.typeLabel + ' · ' + home.street }),
      h('p', { text: this.facts(home) }),
      h('p', { text: home.blurb }),
      h('p', { class: 'town-hint', text: life.features(home).join(' · ') }),
    ];
    try {
      content.push(floorPlan(life.homeLayout(home)));
    } catch { /* a plan is optional */ }
    content.push(h('p', { class: 'tg-status', role: 'status', text: message || (owned ? 'You own this home.' : why || (cash < home.price ? 'You need ' + money(home.price - cash) + ' more.' : '')) }));
    content.push(row(
      owned ? null : btn('Buy · ' + money(home.price), buy, busy || cash < home.price || !home.market, true),
      btn('Set waypoint', () => { life.waypoint(home.id); t.close(); }),
      home.type !== 'loft' && life.r.doorById.get(home.buildingId)?.allowed
        ? btn(owned ? 'Go home now' : 'Tour inside', () => t.visit(life.r.doorById.get(home.buildingId)), busy) : null,
      btn('Close', () => t.close()),
    ));
    t.show('Homes for sale', content, 'Gaslight Real Estate');
  }
  listing(home) {
    this.market(home?.id);
  }

  /** Your home's menu: wake-up spot, door colour, garage and cars. */
  home(home, message = '') {
    const life = this.life, t = this.t;
    if (!home || !t) return;
    const spawn = life.spawnHome() === home.id;
    const door = life.doorColour(home.id);
    const garage = life.garages().find((g) => g.homeId === home.id);
    const parked = garage ? garage.cars.filter(Boolean).length : 0;
    const content = [
      h('p', { text: home.typeLabel + ' · ' + home.street + ' · ' + this.facts(home) }),
      h('p', { class: 'tg-status', role: 'status', text: message }),
      row(
        btn(spawn ? 'You wake up here · on' : 'Wake up here after a knockout', () => {
          life.setSpawnHome(spawn ? null : home.id);
          this.home(home, spawn ? 'You will wake up at the hospital.' : 'You will wake up here after being knocked out.');
        }, false, spawn),
      ),
      h('h3', { text: 'Front door' }),
      row(...DOOR_COLOURS.map((c) => swatch(c.name, c.value, () => {
        life.setDoorColour(home.id, c.value);
        this.home(home, 'Front door painted ' + c.name.toLowerCase() + '.');
      }, c.value === door))),
      h('h3', { text: garage ? home.garage.label + ' · ' + parked + ' of ' + garage.bays + ' bays used' : 'No garage · street parking' }),
      row(
        btn('Your cars', () => this.garage(home), false, true),
        btn('Decorate', () => this.decorate(home)),
        btn('Browse cars online', () => this.shop(home)),
        btn('Homes for sale', () => this.market()),
        btn('Close', () => t.close()),
      ),
    ];
    t.show(home.name, content, 'Your home');
  }

  /** Cars in this garage, and every other car you own with what you can do about it. */
  garage(home, message = '') {
    const life = this.life, t = this.t;
    if (!home || !t) return;
    const g = life.garages().find((x) => x.homeId === home.id);
    const content = [h('p', { class: 'tg-status', role: 'status', text: message || 'Drive a car into a bay and step out to keep it here. The door opens as you arrive.' })];
    const carRow = (car) => {
      const actions = [];
      if (!car.personal) actions.push(btn('Make personal car', () => { life.setPersonalVehicle(car.id); this.garage(home, car.name + ' is now your personal car.'); }));
      if (car.status === 'destroyed' || car.status === 'impounded') {
        actions.push(btn((car.status === 'destroyed' ? 'Insurance claim · ' : 'Release · ') + money(recoveryFee(life.cars.get(car.id))), async () => {
          const res = await life.recoverVehicle(car.id);
          if (this.stillOpen()) this.garage(home, res.message);
        }, false, true));
      } else if (!['garage', 'driving', 'delivering', 'shop'].includes(car.status) || (car.status === 'garage' && car.home !== home.id)) {
        actions.push(btn('Call mechanic', () => this.garage(home, life.requestDelivery(car.id).message)));
      }
      if (car.pos) actions.push(btn('Waypoint', () => { life.waypoint(car.id); t.close(); }));
      const parts = Object.entries(car.parts).filter(([, on]) => on).map(([id]) => PART_NAMES[id]);
      return [
        h('p', { text: car.name + ' · ' + car.plate + ' · ' + (car.colourName ?? 'Custom paint') + ' · ' + car.condition + '%' + (car.personal ? ' · personal' : '') }),
        h('p', { class: 'town-hint', text: (STATUS[car.status] ?? car.status) + (car.eta != null ? ' · ' + car.eta + ' s' : '') + (parts.length ? ' · ' + parts.join(', ') : '') }),
        row(...actions),
      ];
    };
    if (g) {
      content.push(h('h2', { text: home.garage.label }));
      g.cars.forEach((car, i) => {
        if (car) content.push(h('h3', { text: 'Bay ' + (i + 1) }), ...carRow(car));
        else content.push(h('p', { class: 'town-hint', text: 'Bay ' + (i + 1) + ' · empty' }));
      });
    }
    const elsewhere = life.vehicles().filter((car) => !(car.status === 'garage' && car.home === home.id));
    if (elsewhere.length) {
      content.push(h('h2', { text: 'Your other cars' }));
      for (const car of elsewhere) content.push(...carRow(car));
    }
    content.push(row(btn('Browse cars online', () => this.shop(home), false, true), btn('Home', () => this.home(home)), btn('Close', () => t.close())));
    t.show(home.garage.label, content, home.name);
  }

  /** Paint, floors, furniture and the garage floor. Each change is bought and applied at once. */
  decorate(home, message = '') {
    const life = this.life, t = this.t;
    if (!home || !t) return;
    life.wallet.refresh();
    const o = life.decorOptions(home.id);
    if (!o) return;
    const apply = async (patch) => {
      const res = await life.setDecor(home.id, patch);
      if (this.stillOpen()) this.decorate(home, res.message);
    };
    const content = [
      h('p', { class: 'town-hint', text: 'Wallet ' + money(life.wallet.cash) + ' · the decorators finish while you wait. Changes show as soon as they are paid.' }),
      h('p', { class: 'tg-status', role: 'status', text: message }),
      h('h3', { text: 'Furniture' }),
      row(...o.styles.map((st) => btn(st.name + (st.current ? '' : ' · ' + money(st.price)), () => apply({ style: st.id }), st.current, st.current))),
      h('h3', { text: 'Wall paint · ' + money(o.walls[0].price) }),
      row(...o.walls.map((w) => swatch(w.name, w.colour, () => apply({ wall: w.index }), w.current))),
      h('h3', { text: 'Flooring · ' + money(o.floors[0].price) }),
      row(...o.floors.map((f) => swatch(f.name, f.colour, () => apply({ floor: f.index }), f.current))),
    ];
    if (o.garageFloors.length) {
      content.push(h('h3', { text: 'Garage floor · ' + money(o.garageFloors[1].price) }));
      content.push(row(...o.garageFloors.map((g) => swatch(g.name, g.colour, () => apply({ garageFloor: g.index }), g.current))));
    }
    content.push(row(btn('Home', () => this.home(home), false, true), btn('Close', () => t.close())));
    t.show('Decorate', content, home.name);
  }

  /** Businesses for sale and the ones you own: takings, the safe and buying. */
  business(biz = null, message = '') {
    const life = this.life, t = this.t;
    if (!t) return;
    life.wallet.refresh();
    const all = life.businessList();
    if (!all.length) return;
    const b = (biz && all.find((x) => x.id === biz.id)) ?? all.find((x) => x.status !== 'owned') ?? all[0];
    const own = b.status === 'owned';
    const why = life.blocked();
    const cash = life.wallet.cash;
    const p = life.r.player;
    const door = life.bizDoor(life.bizById.get(b.id));
    const here = !!door && p.mode === 'foot' && Math.hypot(door[0] - p.x, door[1] - p.z) < 25;
    const content = [
      h('p', { class: 'town-hint', text: 'Wallet ' + money(cash) + ' · a game day is 16 minutes of play. The safe holds three days of takings.' }),
      row(...all.map((x) => btn(x.typeLabel + ' · ' + money(x.price) + (x.status === 'owned' ? ' · yours' : ''), () => this.business(x), false, x.id === b.id))),
      h('h2', { text: b.name }),
      h('p', { text: b.typeLabel + ' · ' + b.street + ' · ' + b.sqft.toLocaleString('en-US') + ' sq ft · built ' + b.built }),
      h('p', { text: b.blurb }),
      h('p', { class: 'town-hint', text: 'Earns about ' + money(b.incomePerDay) + ' a game day from ' + b.earns.toLowerCase().replace(/\.$/, '') + ' · staff: ' + b.staff + ' · pays for itself in about ' + b.paybackDays + ' days' }),
      h('p', { class: 'tg-status', role: 'status', text: message || (own ? 'In the safe: ' + money(b.safe) + ' of ' + money(b.safeCap) + (here ? '' : ' · collect it at the door') : why || (cash < b.price ? 'You need ' + money(b.price - cash) + ' more.' : '')) }),
      row(
        own ? null : btn('Buy · ' + money(b.price), async () => {
          const res = await life.buyBusiness(b.id);
          if (this.stillOpen()) this.business(b, res.message);
        }, !!why || cash < b.price, true),
        own ? btn('Collect · ' + money(b.safe), async () => {
          const res = await life.collectBusiness(b.id);
          if (this.stillOpen()) this.business(b, res.message);
        }, !here || b.safe <= 0, true) : null,
        btn('Set waypoint', () => { life.waypoint(b.id); t.close(); }),
        btn('Homes', () => this.market()),
        btn('Close', () => t.close()),
      ),
    ];
    t.show('Businesses', content, 'Gaslight Real Estate · commercial');
  }

  /** The gun safe: put guns away here and take them out on another day. */
  safe(home, message = '') {
    const life = this.life, t = this.t, r = life.r;
    if (!home || !t) return;
    const l = r.loadout;
    const stash = { ...life.store.stash(home.id) };
    const carried = Object.keys(l.owned).filter((id) => id !== 'fist' && l.owned[id]);
    const store = (id) => {
      const w = WEAPONS[id];
      let rounds = 0;
      if (!w.melee) {
        // The magazine goes with the gun; spare rounds only when no other carried gun uses them.
        rounds = l.clip[id] ?? 0;
        if (!carried.some((o) => o !== id && WEAPONS[o].cal === w.cal)) { rounds += l.ammo[w.cal] ?? 0; l.ammo[w.cal] = 0; }
        l.clip[id] = 0;
      }
      l.owned[id] = false;
      if (l.weapon === id) selectWeapon(l, 'fist');
      const had = stash[id] ?? [0, 0];
      stash[id] = [had[0] + (w.melee ? 1 : 0), had[1] + rounds];
      life.store.setStash(home.id, stash);
      r.armoryGear?.save(l);
      r.updateCombatHud?.();
      this.safe(home, w.label + ' locked in the safe.');
    };
    const take = (id) => {
      const w = WEAPONS[id];
      const rounds = stash[id][1];
      if (w.melee || rounds > 0) giveWeapon(l, id, w.melee ? 1 : rounds);
      else { l.owned[id] = true; l.clip[id] = 0; }
      delete stash[id];
      life.store.setStash(home.id, stash);
      r.armoryGear?.save(l);
      r.updateCombatHud?.();
      this.safe(home, w.label + ' taken.');
    };
    const content = [
      h('p', { class: 'tg-status', role: 'status', text: message || 'Guns in the safe stay here between visits.' }),
      h('h3', { text: 'In the safe' }),
      Object.keys(stash).length
        ? row(...Object.entries(stash).map(([id, [, rounds]]) => btn('Take ' + WEAPONS[id]?.label + (WEAPONS[id]?.melee ? '' : ' · ' + rounds + ' rds'), () => take(id), !WEAPONS[id] || l.owned[id])))
        : h('p', { class: 'town-hint', text: 'Empty.' }),
      h('h3', { text: 'On you' }),
      carried.length
        ? row(...carried.map((id) => btn('Store ' + WEAPONS[id].label, () => store(id))))
        : h('p', { class: 'town-hint', text: 'You are not carrying anything to store.' }),
      row(btn('Close', () => t.close(), false, true)),
    ];
    t.show('Gun safe', content, home.name);
  }

  /** In-game version of the phone's car website (the phone calls the same purchaseVehicle). */
  shop(home, message = '') {
    const life = this.life, t = this.t;
    if (!t) return;
    life.wallet.refresh();
    const models = life.catalogue();
    const o = (this.order ??= { model: models[0]?.model, colour: null, parts: new Set(), deliverTo: 'auto' });
    const m = models.find((x) => x.model === o.model) ?? models[0];
    if (!m) return;
    if (o.model !== m.model) Object.assign(o, { model: m.model, colour: null });
    const colour = o.colour ?? m.colours[0].value;
    const q = quote(m.model, { colour, parts: [...o.parts] });
    const homes = life.ownedList().filter((x) => x.site && life.freeBay(x, m.kind) >= 0);
    const deliver = o.deliverTo === 'curb' && !m.curbDelivery ? 'auto' : o.deliverTo;
    const buy = async () => {
      const res = await life.purchaseVehicle(m.model, { colour, parts: [...o.parts], deliverTo: deliver });
      if (this.stillOpen()) this.shop(home, res.message);
    };
    const content = [
      h('p', { class: 'town-hint', text: 'Wallet ' + money(life.wallet.cash) + ' · ' + models.length + ' models · delivered to your garage, or a flatbed drops cars under ' + money(300) + ' at your curb.' }),
      row(...models.map((x) => btn(x.name + ' · ' + money(x.price), () => { o.model = x.model; o.colour = null; this.shop(home); }, false, x === m))),
      h('h2', { text: m.name + ' · ' + m.class }),
      h('p', { text: money(m.price) + ' · ' + m.topSpeedMph + ' mph · ' + m.seats + ' seats · ' + m.length.toFixed(1) + ' m long' }),
      h('h3', { text: 'Paint' }),
      row(...m.colours.map((c) => swatch(c.name, c.value, () => { o.colour = c.value; this.shop(home); }, c.value === colour))),
      h('h3', { text: 'Options' }),
      row(...Object.keys(PART_PRICES).map((id) => btn(PART_NAMES[id] + ' · ' + money(PART_PRICES[id]), () => {
        if (o.parts.has(id)) o.parts.delete(id); else o.parts.add(id);
        this.shop(home);
      }, false, o.parts.has(id)))),
      h('h3', { text: 'Delivery' }),
      row(
        ...homes.map((x) => btn(x.garage.label + ' · ' + x.name, () => { o.deliverTo = x.id; this.shop(home); }, false, deliver === x.id)),
        btn('Nearest free bay', () => { o.deliverTo = 'auto'; this.shop(home); }, false, deliver === 'auto'),
        btn('Curb · flatbed', () => { o.deliverTo = 'curb'; this.shop(home); }, !m.curbDelivery, deliver === 'curb'),
      ),
      h('p', { class: 'tg-status', role: 'status', text: message || 'Total ' + money(q.total) }),
      row(
        btn('Buy · ' + money(q.total), buy, life.wallet.cash < q.total, true),
        home ? btn('Your cars', () => this.garage(home)) : null,
        btn('Close', () => t.close()),
      ),
    ];
    const preview = { kind: m.kind, colour, condition: 100, id: m.model === 'vesper' ? 'dealer:vesper-preview' : m.model === 'crawler' ? 'dealer:crawler-preview' : 'dealer:preview' };
    t.showModel('Cars online', content, 'Delivered to your door', m.name, 5, ['Front', 'Side', 'Rear'], (canvas, angle) => previewCar(canvas, preview, angle));
  }
}

