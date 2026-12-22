// The phone's internet browser and its fictional websites: Grand River Autos (buy any car online and
// pick the garage that takes delivery), Hearthline Realty (homes with in-game photos and floor plans),
// Bluestem Savings (wallet and transactions), the Finder start page and the Grand River Gazette.
// The cars carry the names of the real models they are based on (car-models.js); the shops are invented.
// Purchases go through phone-homes.js; nothing here stores ownership.
import { h } from './hud-roam.js';
import { CAR_CLASSES, SITES, carQuote, money, specSheet } from './phone-core.js';

const hexColour = (n) => '#' + ((n >>> 0) & 0xffffff).toString(16).padStart(6, '0');
const btn = (cls, text, onclick, extra = {}) => h('button', { type: 'button', class: cls, tabindex: -1, text, onclick, ...extra });

export class PhoneBrowser {
  constructor(ph) {
    this.ph = ph;
    this.history = [];
    this.index = -1;
    this.stops = [];
    this.order = null;
  }

  /** The browser page element; `site` and `params` choose the first page. */
  page(site = 'start', params = {}) {
    this.url = h('span', { class: 'ph-url-text' });
    this.progress = h('div', { class: 'ph-progress' });
    this.site = h('div', { class: 'ph-site' });
    this.backBtn = btn('', '‹ Back', () => this.go(-1));
    this.fwdBtn = btn('', 'Forward ›', () => this.go(1));
    const el = h('div', { class: 'ph-browser' },
      h('div', { class: 'ph-urlbar' }, h('div', { class: 'ph-url' }, h('span', { class: 'ph-lock' }), this.url), this.progress),
      this.site,
      h('div', { class: 'ph-toolbar' }, this.backBtn, btn('', 'Start', () => this.open('start')), this.fwdBtn, btn('', 'Done', () => this.ph.home())));
    this.history = [];
    this.index = -1;
    this.open(site, params);
    return el;
  }

  open(site, params = {}) {
    this.history.length = this.index + 1;
    this.history.push({ site, params });
    this.index = this.history.length - 1;
    this.render();
  }

  /** Replace the current entry (selection changes on the same page). */
  replace(params) {
    Object.assign(this.history[this.index].params, params);
    this.render(true);
  }

  go(step) {
    const next = this.index + step;
    if (next < 0 || next >= this.history.length) return;
    this.index = next;
    this.render();
  }

  /** Back inside the browser first; false when there is no page to go back to. */
  back() {
    if (this.index <= 0) return false;
    this.go(-1);
    return true;
  }

  cleanup() {
    for (const stop of this.stops) try { stop(); } catch { /* already gone */ }
    this.stops.length = 0;
    this.observer?.disconnect();
    this.observer = null;
  }

  render(keepScroll = false) {
    const { site, params } = this.history[this.index];
    const top = keepScroll ? this.site.scrollTop : 0;
    this.cleanup();
    this.url.textContent = SITES[site]?.host ?? 'finder.cta';
    this.backBtn.disabled = this.index <= 0;
    this.fwdBtn.disabled = this.index >= this.history.length - 1;
    this.progress.style.transition = 'none';
    this.progress.style.width = '12%';
    requestAnimationFrame(() => { this.progress.style.transition = ''; this.progress.style.width = '100%'; });
    setTimeout(() => { this.progress.style.width = '0'; }, 650);
    const build = { start: () => this.start(), autos: () => this.autos(params), homes: () => this.homes(params), bank: () => this.bank(), news: () => this.news() }[site] ?? (() => this.start());
    this.site.replaceChildren(build());
    this.site.scrollTop = top;
    this.ph.view.setFocus(null);
  }

  /** Lazily draw a picture when it scrolls into the phone's view. */
  lazy(canvas, draw) {
    this.observer ??= new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting || e.target.dataset.drawn) continue;
        e.target.dataset.drawn = '1';
        this.observer.unobserve(e.target);
        const stop = e.target.draw?.();
        if (stop) this.stops.push(stop);
      }
    }, { root: this.site, rootMargin: '120px' });
    canvas.draw = draw;
    this.observer.observe(canvas);
  }

  // ---------- Finder start page ----------

  start() {
    const tile = (site, letter, colour) => {
      const i = h('i', { text: letter });
      i.style.background = colour;
      return h('button', { type: 'button', tabindex: -1, onclick: () => this.open(site) }, i, SITES[site].title);
    };
    const ph = this.ph;
    const clock = ph.clock();
    const night = ph.r.visibleWeather?.night > 0.5, rain = ph.r.visibleWeather?.rain > 0.2;
    return h('div', { class: 'fd' },
      h('div', { class: 'fd-logo' }, 'Find', h('span', { text: 'er' })),
      h('div', { class: 'fd-box', text: 'Search or enter website name' }),
      h('div', { class: 'fd-tiles' }, tile('autos', 'A', 'linear-gradient(#f28a3d,#c4521a)'), tile('homes', 'H', 'linear-gradient(#2c7a6f,#1f5f56)'),
        tile('bank', 'B', 'linear-gradient(#3d5aa8,#17223f)'), tile('news', 'G', 'linear-gradient(#5d5d5d,#222)')),
      h('div', { class: 'fd-news' },
        h('h4', { text: 'Grand River Gazette · ' + clock.text + ' ' + clock.suffix }),
        h('p', { text: rain ? 'Showers move through Livingston County. Drivers urged to slow down on US 36.' : night ? 'Downtown stays lit late as the square hosts an evening market.' : 'Clear skies over Chillicothe. Simpson Park pavilions open all afternoon.' }),
        h('p', { text: 'Grand River Autos now delivers to any garage in town. Order online, drive tonight.' }),
        h('p', { text: 'Hearthline Realty lists homes across the north side with garages included.' })));
  }

  news() {
    const pieces = [
      ['Home of Sliced Bread celebrates another busy weekend', 'Visitors lined Washington Street for the bakery history tours.'],
      ['Grand River Autos opens online showroom', 'Buyers can browse every model, pick paint and options, and choose a garage for delivery.'],
      ['Police urge caution on Business 36', 'Officers remind drivers that phones stay down while the car is moving.'],
      ['Fire crews practise at the Green Street tower', 'The department ran ladder drills through the morning.'],
    ];
    return h('div', { class: 'fd' }, h('div', { class: 'fd-logo', text: 'Grand River Gazette' }),
      ...pieces.map(([t, p]) => h('div', { class: 'fd-news' }, h('h4', { text: t }), h('p', { text: p }))));
  }

  // ---------- Grand River Autos ----------

  autos(params) {
    if (params.view === 'model') return this.autoModel(params);
    if (params.view === 'checkout') return this.autoCheckout(params);
    if (params.view === 'done') return this.autoDone(params);
    const ph = this.ph;
    const models = ph.homes.models();
    const classes = CAR_CLASSES.filter(([id]) => models.some((m) => m.class === id));
    const pick = params.class && classes.some(([id]) => id === params.class) ? params.class : 'all';
    const shown = pick === 'all' ? models : models.filter((m) => m.class === pick);
    const tabs = h('div', { class: 'gra-tabs', role: 'tablist' },
      [['all', 'All models'], ...classes].map(([id, name]) => btn('', name, () => this.replace({ class: id }), { 'aria-pressed': String(id === pick) })));
    const cards = shown.map((m) => {
      const canvas = h('canvas', { width: 600, height: 240, role: 'img', 'aria-label': m.name + ' studio photo' });
      this.lazy(canvas, () => ph.homes.previewCar(canvas, m, m.colour, 0));
      const spec = specSheet(m.spec, m.mph);
      return h('button', { type: 'button', class: 'gra-card', tabindex: -1, onclick: () => this.open('autos', { view: 'model', id: m.id, paint: 'factory', options: [], angle: 0 }) },
        canvas, h('div', { class: 'gra-line' }, h('strong', { text: m.name }), h('span', { class: 'gra-price', text: money(m.price) })),
        h('small', { text: (m.label ?? CAR_CLASSES.find(([id]) => id === m.class)?.[1] ?? 'Car') + ' · ' + spec[0][1] + ' · ' + spec[1][0] + ' ' + spec[1][1] }));
    });
    return h('div', { class: 'gra' },
      h('div', { class: 'gra-head' }, h('div', { class: 'gra-logo' }, 'Grand River ', h('span', { text: 'Autos' })), h('small', { text: 'Online showroom' })),
      h('div', { class: 'gra-hero' }, h('h3', { text: 'Drive it home tonight' }),
        h('p', { text: 'Every model in stock. Choose paint and options, pay from your account, and we deliver to the garage you pick.' })),
      tabs, ...cards, h('p', { class: 'ph-note', text: 'Prices include dealer prep, tax and free delivery to your garage.' }));
  }

  model(params) {
    return this.ph.homes.models().find((m) => m.id === params.id) ?? null;
  }

  autoModel(params) {
    const ph = this.ph;
    const m = this.model(params);
    if (!m) return h('div', { class: 'gra' }, h('p', { class: 'gra-msg', text: 'This model is no longer listed.' }));
    const paint = m.paints.find((p) => p.id === params.paint) ?? m.paints[0];
    const chosen = m.options.filter((o) => params.options?.includes(o.id));
    const quote = carQuote(m.price, { paint: paint.price, options: chosen });
    const canvas = h('canvas', { class: 'ph-photo', width: 600, height: 240, role: 'img', 'aria-label': m.name + ' in ' + paint.name });
    this.stops.push(ph.homes.previewCar(canvas, m, paint.colour, params.angle ?? 0));
    const angles = h('div', { class: 'gra-angles' }, ['Front', 'Side', 'Rear'].map((name, i) =>
      btn('', name, () => this.replace({ angle: i }), { 'aria-pressed': String((params.angle ?? 0) === i) })));
    const specs = h('dl', { class: 'gra-specs' }, specSheet(m.spec, m.mph).map(([k, v]) => h('div', {}, h('dt', { text: k }), h('dd', { text: v }))));
    const swatches = h('div', { class: 'gra-swatches' }, m.paints.map((p) => {
      const s = btn('gra-swatch', '', () => this.replace({ paint: p.id }), { 'aria-pressed': String(p === paint), 'aria-label': p.name + (p.price ? ' · ' + money(p.price) : ''), title: p.name });
      s.style.background = hexColour(p.colour);
      return s;
    }));
    const options = m.options.map((o) => {
      const on = params.options?.includes(o.id);
      return h('button', { type: 'button', class: 'gra-opt', tabindex: -1, 'aria-pressed': String(!!on),
        onclick: () => this.replace({ options: on ? params.options.filter((x) => x !== o.id) : [...(params.options ?? []), o.id] }) },
        h('i', { class: 'gra-check' }), h('span', {}, o.name, h('small', { text: o.detail })), h('b', { text: '+' + money(o.price) }));
    });
    const cash = ph.homes.cash();
    const total = h('div', { class: 'gra-total' },
      h('div', {}, h('span', { text: m.name }), h('span', { text: money(m.price) })),
      paint.price ? h('div', {}, h('span', { text: paint.name + ' paint' }), h('span', { text: money(paint.price) })) : null,
      ...chosen.map((o) => h('div', {}, h('span', { text: o.name }), h('span', { text: money(o.price) }))),
      quote.tax ? h('div', {}, h('span', { text: 'Sales tax' }), h('span', { text: money(quote.tax) })) : null,
      h('div', {}, h('span', { text: 'Total' }), h('span', { text: money(quote.total) })));
    const afford = cash >= quote.total;
    return h('div', { class: 'gra gra-detail' },
      h('div', { class: 'gra-head' }, h('div', { class: 'gra-logo' }, 'Grand River ', h('span', { text: 'Autos' })), h('small', { text: 'Balance ' + money(cash) })),
      canvas, angles, h('h3', { text: m.name }),
      h('p', { class: 'gra-sub', text: (m.label ?? CAR_CLASSES.find(([id]) => id === m.class)?.[1] ?? 'Car') + ' · ' + paint.name + (m.blurb ? ' · ' + m.blurb : '') }),
      specs, h('p', { class: 'gra-h', text: 'Colour · ' + paint.name }), swatches, h('p', { class: 'gra-h', text: 'Options' }), ...options, total,
      btn('gra-buy', afford ? 'Buy now · ' + money(quote.total) : 'Not enough funds', () => this.open('autos', { ...params, view: 'checkout', garage: null }), { disabled: !afford, 'data-primary': '' }),
      afford ? null : h('p', { class: 'gra-msg', text: 'You need ' + money(quote.total - cash) + ' more. Street jobs pay well.' }));
  }

  autoCheckout(params) {
    const ph = this.ph;
    const m = this.model(params);
    if (!m) return h('div', { class: 'gra' });
    const paint = m.paints.find((p) => p.id === params.paint) ?? m.paints[0];
    const chosen = m.options.filter((o) => params.options?.includes(o.id));
    const quote = carQuote(m.price, { paint: paint.price, options: chosen });
    const garages = ph.homes.garages(m);
    const selected = garages.find((g) => g.id === params.garage && g.free > 0) ?? garages.find((g) => g.free > 0) ?? null;
    const list = garages.map((g) => h('button', { type: 'button', class: 'gra-garage', tabindex: -1, disabled: g.free <= 0, 'aria-pressed': String(g === selected),
      onclick: () => this.replace({ garage: g.id }) },
      h('i', { class: 'gra-check' }), h('span', {}, g.name, h('small', { text: (g.note ? g.note + ' · ' : '') + (g.free > 0 ? g.free + ' of ' + g.capacity + ' spaces free' : 'Full') }))));
    const status = h('p', { class: 'gra-msg', role: 'status' });
    const confirm = btn('gra-buy', selected ? 'Confirm purchase · ' + money(quote.total) : 'No free garage space', async () => {
      if (this.buying) return;
      this.buying = true;
      confirm.disabled = true;
      status.textContent = 'Processing payment…';
      try {
        const res = await ph.buyCar({ model: m, paint, options: chosen.map((o) => o.id), garage: selected, quote });
        if (res.ok) this.open('autos', { ...params, view: 'done', result: res });
        else { status.textContent = res.message || ({ insufficient: 'Payment declined: not enough funds.', unaffordable: 'Payment declined: not enough funds.', full: 'That garage is full.' }[res.status] ?? 'The order could not be placed. Try again.'); confirm.disabled = false; }
      } finally { this.buying = false; }
    }, { disabled: !selected, 'data-primary': '' });
    return h('div', { class: 'gra gra-detail' },
      h('div', { class: 'gra-head' }, h('div', { class: 'gra-logo' }, 'Checkout'), h('small', { text: 'Balance ' + money(ph.homes.cash()) })),
      h('h3', { text: m.name }), h('p', { class: 'gra-sub', text: paint.name + (chosen.length ? ' · ' + chosen.map((o) => o.name).join(', ') : ' · Factory equipment') }),
      h('p', { class: 'gra-h', text: 'Deliver to' }), ...list,
      h('div', { class: 'gra-total' }, h('div', {}, h('span', { text: 'Subtotal' }), h('span', { text: money(quote.subtotal) })),
        quote.tax ? h('div', {}, h('span', { text: 'Sales tax' }), h('span', { text: money(quote.tax) })) : null, h('div', {}, h('span', { text: 'Delivery' }), h('span', { text: 'Free' })),
        h('div', {}, h('span', { text: 'Total' }), h('span', { text: money(quote.total) }))),
      confirm, status,
      garages.some((g) => g.free > 0) ? null : h('p', { class: 'ph-note', text: garages.length ? 'Every garage is full. Move a car, or buy a home with a garage on Hearthline.' : 'Buy a home with a garage on Hearthline to take delivery of this model.' }));
  }

  autoDone(params) {
    const res = params.result ?? {};
    const m = this.model(params);
    return h('div', { class: 'gra gra-detail' },
      h('div', { class: 'gra-head' }, h('div', { class: 'gra-logo' }, 'Grand River ', h('span', { text: 'Autos' })), h('small', { text: 'Order confirmed' })),
      h('div', { class: 'gra-receipt' }, h('h4', { text: 'Thank you for your order' }),
        h('div', {}, h('span', { text: 'Vehicle' }), h('b', { text: m?.name ?? 'Car' })),
        h('div', {}, h('span', { text: 'Delivery to' }), h('b', { text: res.garage?.name ?? 'Your garage' })),
        h('div', {}, h('span', { text: 'Paid' }), h('b', { text: money(res.paid ?? 0) })),
        res.vehicle?.plate ? h('div', {}, h('span', { text: 'Plate' }), h('b', { text: res.vehicle.plate })) : null,
        h('p', { text: res.message || (res.eta ? 'Our driver is on the way. We will text you when it arrives.' : 'Your car is waiting in the garage.') })),
      btn('gra-buy', 'Keep shopping', () => this.open('autos', {}), { 'data-primary': '' }));
  }

  // ---------- Hearthline Realty ----------

  homes(params) {
    if (params.view === 'listing') return this.listing(params);
    const ph = this.ph;
    const listings = ph.homes.listings(8);
    const cards = listings.map((l) => {
      const canvas = h('canvas', { width: 480, height: 270, role: 'img', 'aria-label': 'Photo of ' + l.name });
      this.lazy(canvas, () => ph.homes.previewHome(canvas, l));
      return h('button', { type: 'button', class: 'hl-card', tabindex: -1, onclick: () => this.open('homes', { view: 'listing', id: l.id }) },
        l.owned ? h('span', { class: 'hl-tag hl-owned', text: 'Yours' }) : h('span', { class: 'hl-tag', text: 'For sale' }),
        canvas, h('div', { class: 'hl-price', text: money(l.price) }),
        h('div', { class: 'hl-facts', text: [l.beds && l.beds + ' bd', l.baths && l.baths + ' ba', l.sqft && l.sqft.toLocaleString('en-US') + ' sq ft', l.garage ? (l.garageLabel ?? 'Garage') : null].filter(Boolean).join(' · ') }),
        h('small', { text: l.address || l.name }));
    });
    return h('div', { class: 'hl' },
      h('div', { class: 'hl-head' }, h('div', { class: 'hl-logo' }, 'Hearth', h('span', { text: 'line' })), h('small', { text: 'Chillicothe, MO' })),
      h('div', { class: 'hl-search', text: 'Homes near you · ' + listings.filter((l) => !l.owned).length + ' for sale' }),
      ...cards, listings.length ? null : h('p', { class: 'ph-note', text: 'No homes are listed right now.' }));
  }

  listing(params) {
    const ph = this.ph;
    const l = ph.homes.listings(8).find((x) => String(x.id) === String(params.id));
    if (!l) return h('div', { class: 'hl' }, h('p', { class: 'ph-note', text: 'This listing has ended.' }));
    const canvas = h('canvas', { class: 'ph-photo', width: 480, height: 270, role: 'img', 'aria-label': 'Photo of ' + l.name });
    this.stops.push(ph.homes.previewHome(canvas, l));
    const cash = ph.homes.cash();
    const status = h('p', { class: 'gra-msg', role: 'status' });
    const buy = btn('hl-buy', l.owned ? 'You own this home' : cash >= l.price ? 'Buy now · ' + money(l.price) : 'Not enough funds', async () => {
      buy.disabled = true;
      status.textContent = 'Closing…';
      const res = await ph.buyHome(l);
      if (res.ok) this.render(true);
      else { status.textContent = res.message || (res.status === 'unaffordable' || res.status === 'insufficient' ? 'Not enough funds.' : 'This home is unavailable.'); buy.disabled = false; }
    }, { disabled: l.owned || cash < l.price, 'data-primary': '' });
    // Hearthline buys back a home you bought; two taps, so a stray press never sells your house.
    const share = l.price > 0 && l.sellPrice != null ? Math.round((l.sellPrice / l.price) * 100) : 0;
    const sell = l.owned && l.sellPrice != null ? btn('hl-buy hl-sell', 'Sell to Hearthline · ' + money(l.sellPrice), async () => {
      if (sell.dataset.sure !== '1') {
        sell.dataset.sure = '1';
        sell.textContent = 'Tap again to sell for ' + money(l.sellPrice);
        status.textContent = 'Hearthline pays ' + share + '% of the listed price. Cars in its garage and guns in its safe move out.';
        return;
      }
      sell.disabled = true;
      status.textContent = 'Closing…';
      const res = await ph.sellHome(l);
      if (res.ok) this.render(true);
      else { status.textContent = res.message || 'The sale did not go through.'; sell.disabled = false; }
    }) : null;
    const plan = l.layout ? floorPlan(l.layout) : null;
    return h('div', { class: 'hl hl-detail' },
      h('div', { class: 'hl-head' }, h('div', { class: 'hl-logo' }, 'Hearth', h('span', { text: 'line' })), h('small', { text: 'Balance ' + money(cash) })),
      canvas, h('h3', { text: money(l.price) }), h('p', { class: 'hl-addr', text: (l.address || l.name) + ', Chillicothe' }),
      h('div', { class: 'hl-facts-grid' }, ...[[l.beds ?? '—', 'Beds'], [l.baths ?? '—', 'Baths'], [l.floors ?? 1, l.floors > 1 ? 'Floors' : 'Floor'], [l.garage ? l.garage + (l.garage > 1 ? ' cars' : ' car') : 'None', 'Parking']]
        .map(([v, k]) => h('div', {}, h('b', { text: String(v) }), h('small', { text: k })))),
      l.blurb ? h('p', { class: 'ph-note', text: l.blurb }) : null,
      h('p', { class: 'ph-note', text: [l.sqft && l.sqft.toLocaleString('en-US') + ' sq ft', l.built && 'Built ' + l.built, l.acres && l.acres + ' acres', l.garageLabel, ...(l.features ?? []).filter((f) => f !== l.garageLabel)].filter(Boolean).join(' · ') || (l.rooms?.length ? [...new Set(l.rooms)].join(', ') : '') }),
      plan, buy, sell, status,
      h('p', { class: 'ph-note', text: 'Show yourself around any time. Your homes are listed on the map.' }),
      btn('ph-pill ph-wide ph-quiet', 'Show on map', () => ph.markOnMap([l.x, l.z], l.name, l.id)));
  }

  // ---------- Bluestem Savings ----------

  bank() {
    const ph = this.ph;
    const cash = ph.homes.cash();
    const rows = ph.ledger.length ? ph.ledger.map((t) => h('div', { class: 'bs-tx' },
      h('span', {}, t.label, h('small', { text: t.at })), h('b', { class: t.delta > 0 ? 'bs-in' : '', text: (t.delta > 0 ? '+' : '') + money(t.delta) })))
      : [h('div', { class: 'bs-tx' }, h('span', { text: 'No recent activity' }))];
    return h('div', { class: 'bs' },
      h('div', { class: 'bs-head' }, h('div', { class: 'bs-logo' }, 'Bluestem ', h('span', { text: 'Savings' })),
        h('div', { class: 'bs-card' }, h('small', { text: 'Everyday checking' }), h('strong', { text: money(cash) }), h('span', { text: '•••• 4217' }))),
      h('p', { class: 'ph-label', text: 'Recent transactions' }), ...rows,
      h('p', { class: 'ph-note', text: 'Your wallet and this account are the same money. Cash earned in town is deposited automatically.' }));
  }
}

/** Floor plan of a listing from its interior layout (rooms, doors), drawn like a brochure. */
export function floorPlan(layout) {
  const W = 480, H = 230, pad = 16;
  const canvas = h('canvas', { class: 'hl-plan', width: W, height: H, role: 'img', 'aria-label': 'Floor plan: ' + layout.rooms.map((r) => r.name).join(', ') });
  const c = canvas.getContext('2d');
  c.fillStyle = '#f6f3ea';
  c.fillRect(0, 0, W, H);
  const [w, d] = layout.size;
  const s = Math.min((W - 2 * pad) / w, (H - 2 * pad) / d);
  const X = (x) => W / 2 + x * s, Z = (z) => H / 2 + z * s;
  const tint = { bedroom: '#e9dcc0', kitchen: '#d3e2d2', bathroom: '#cfe0e3', 'living room': '#ead6b8', hall: '#ece7dc' };
  for (const r of layout.rooms) {
    c.fillStyle = tint[r.name] ?? '#ebe5d6';
    c.fillRect(X(r.x - r.w / 2), Z(r.z - r.d / 2), r.w * s, r.d * s);
  }
  c.strokeStyle = '#3c4a45';
  c.lineWidth = 2.2;
  for (const r of layout.rooms) c.strokeRect(X(r.x - r.w / 2), Z(r.z - r.d / 2), r.w * s, r.d * s);
  c.fillStyle = '#f6f3ea';
  for (const door of layout.doors ?? []) c.fillRect(X(door.x) - 5, Z(door.z) - 5, 10, 10);
  c.fillStyle = '#2b3a36';
  c.font = '600 11px -apple-system, Helvetica, Arial, sans-serif';
  c.textAlign = 'center';
  for (const r of layout.rooms) if (r.w * s > 46 && r.d * s > 18) c.fillText(r.name.replace(/^\w/, (x) => x.toUpperCase()), X(r.x), Z(r.z) + 4, r.w * s - 6);
  return canvas;
}
