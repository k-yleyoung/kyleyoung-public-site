import { estateScreen } from './local-estate.js';
import { SAVE_API, saveCode, makeKey, newAccount, loadCode, startCloud } from './local-cloud.js';
// Local-only: a phone (N). Have a car brought to you, trade real stocks with game cash, call a ride.
import { EXOTICS } from './exotics.js';

const KEY = 'cta.portfolio.v1';
const NAMES = { mclaren: 'McLaren 720S', bolide: 'Bugatti Bolide', divo: 'Bugatti Divo', corvette: 'Corvette Stingray', mustang: 'Mustang RTR', mache: 'Mustang Mach-E', rb22: 'Red Bull RB22', alphard: 'Toyota Alphard', supra: 'Supra MK4', gt3rs: 'Porsche GT3 RS', f1: 'McLaren F1', f40: 'Ferrari F40', huayra: 'Pagani Huayra', revuelto: 'Lamborghini Revuelto', laferrari: 'LaFerrari', countach: 'Countach', fordgt: 'Ford GT', amg: 'AMG GT3', jesko: 'Koenigsegg Jesko', attack: 'Jesko Attack', m600lt: 'McLaren 600LT', mp45: 'McLaren MP4/5', mp421: 'McLaren MP4-21', gt3: 'Mustang GT3', c8: 'Corvette C8', tesla: 'Tesla Roadster' };
const UP = '#2fd07a', DOWN = '#ff6b57';
const LABEL = { '1d': 'today', '5d': 'past week', '1mo': 'past month', '6mo': 'past 6 months', '1y': 'past year' };
const POPULAR = { AAPL: 'Apple', NVDA: 'NVIDIA', TSLA: 'Tesla', AMZN: 'Amazon', SPY: 'S&P 500 fund' };
const signed = n => (n >= 0 ? '+' : '-') + money(Math.abs(n));
const money = n => '$' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const STATIONS = 'cta.stations.v1';
const library = () => { try { return JSON.parse(localStorage.getItem(STATIONS)) ?? []; } catch { return []; } };
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { return {}; } };

export class Phone {
  constructor(roam, menu) {
    this.roam = roam; this.menu = menu;
    const el = this.el = (tag, css, text, onclick) => { const e = document.createElement(tag); e.style.cssText = css; if (text) e.textContent = text; if (onclick) { e.type = 'button'; e.onclick = () => { onclick(); e.blur(); }; } return e; };
    startCloud();
    this.button = el('button', 'position:fixed;right:160px;bottom:14px;z-index:1001;padding:8px 14px;background:#1d3129;color:#f3efe2;border:1px solid #4b6a5c;border-radius:6px;font:600 14px system-ui;cursor:pointer', '📱 Phone (N)', () => this.toggle());
    this.body = el('div', 'position:fixed;right:14px;bottom:62px;width:340px;height:min(640px,calc(100vh - 90px));overflow:auto;z-index:1004;display:none;box-sizing:border-box;padding:14px;background:#0d0f12f5;color:#eee;border:8px solid #000;border-radius:30px;font:14px system-ui');
    document.body.append(this.button, this.body);
    // On the golf course both buttons move bottom-left so they don't cover the swing bar.
    setInterval(() => {
      const golf = roam.player?.mode === 'golf';
      for (const [b, normal, away] of [[menu.open, 14, 14], [this.button, 160, 250]]) Object.assign(b.style, { left: golf ? away + 'px' : 'auto', right: golf ? 'auto' : normal + 'px' });
    }, 300);
    addEventListener('keydown', e => {
      // Keep typing from driving the game. This runs before the field sees the key, so Enter is handled here.
      if (/INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName)) { e.stopPropagation(); if (e.code === 'Enter') document.activeElement.onEnter?.(); return; }
      if (e.code === 'KeyN' && !e.repeat) this.toggle();
    }, true);
  }

  toggle(show = this.body.style.display === 'none') {
    this.body.style.display = show ? 'block' : 'none';
    if (show) { this.roam.wantLock = false; this.roam.input.unlock(); this.home(); }
  }

  screen(title, back = true) {
    this.body.textContent = '';
    if (back) this.row('‹ Back', () => this.home());
    this.body.append(this.el('div', 'font:700 17px system-ui;margin:4px 0 10px', title));
  }

  row(text, onclick) { const b = this.el('button', 'display:block;width:100%;text-align:left;margin:0 0 6px;padding:10px 12px;background:#1f242b;color:#eee;border:0;border-radius:10px;font:600 14px system-ui;cursor:pointer', text, onclick); this.body.append(b); return b; }
  note(text) { const d = this.el('div', 'margin:6px 0;color:#9aa4b0;white-space:pre-line', text); this.body.append(d); return d; }

  home() {
    this.screen('Phone', false);
    this.row('✕ Close phone (Esc)', () => this.toggle(false));
    this.roam.wallet.refresh();
    this.note('Cash ' + money(this.roam.wallet.cash));
    this.row('🚗 Valet: deliver a car', () => this.cars());
    this.row('🏦 Banking', () => this.menu.bank.screen(this));
    this.row('📈 Stocks', () => this.stocks());
    this.row('🏠 Real estate', () => estateScreen(this));
    if (SAVE_API) this.row('🔑 Private key', () => this.cloud());
    this.row(this.playing ? `📻 Radio · ${this.playing.name}` : '📻 Radio', () => this.radio());
    this.row('🚕 Call a ride', () => { this.toggle(false); this.menu.toggle(true, true); });
    this.row('⛳ Book a tee time (9 holes)', () => { this.toggle(false); if (!this.roam.startGolf(9)) this.roam.hud.toast('Get out of the car or plane first.'); });
  }

  cars() {
    this.screen('Which car?');
    for (const id of EXOTICS) this.row(NAMES[id] ?? id, () => this.deliver(id));
  }

  deliver(id) {
    const r = this.roam, p = r.player, v = r.vehicles.get('exotic:' + id);
    if (p.mode !== 'foot') return this.roam.hud.toast('Stand outside, on foot, to take delivery.');
    if (!v) return this.roam.hud.toast('That car is not available.');
    const h = p.heading, x = p.x + Math.sin(h) * 6, z = p.z - Math.cos(h) * 6;
    Object.assign(v, { x, z, y: r.world.heightAt(x, z), heading: h + Math.PI / 2, speed: 0, lat: 0, steer: 0, pitch: 0, roll: 0, vy: 0, gy: undefined, air: false, moved: true });
    this.toggle(false);
    r.hud.toast(`Valet dropped off your ${NAMES[id] ?? id}.`, 'good');
  }

  // Real internet radio from the public radio-browser.info directory. Only the search words are sent.
  async radio(words = '') {
    this.screen('Radio');
    if (this.playing) {
      const { name, url } = this.playing, had = library().some(s => s.url === url);
      const card = this.el('div', 'background:#15281f;border:1px solid #2fd07a;border-radius:14px;padding:12px;margin-bottom:10px');
      const pill = 'flex:1;padding:9px;border:0;border-radius:18px;font:700 13px system-ui;cursor:pointer;';
      const buttons = this.el('div', 'display:flex;gap:8px;margin-top:10px');
      buttons.append(
        this.el('button', pill + 'background:#ff6b7d;color:#000', had ? '♥ Liked' : '♡ Like', () => {
          localStorage.setItem(STATIONS, JSON.stringify(had ? library().filter(s => s.url !== url) : [...library(), { name, url }]));
          this.radio(words);
        }),
        this.el('button', pill + 'background:#eee;color:#000', '⏹ Stop', () => { this.player.pause(); this.player.removeAttribute('src'); this.playing = null; this.radio(words); }));
      card.append(this.el('div', 'color:#2fd07a;font:700 11px system-ui', this.playing.live ? 'NOW PLAYING' : 'CONNECTING…'), this.el('div', 'font:700 17px system-ui;margin-top:2px', name), buttons);
      this.body.append(card);
    }
    const input = this.el('input', 'width:100%;box-sizing:border-box;padding:11px 16px;border-radius:22px;border:0;background:#1f242b;color:#fff;font:15px system-ui;margin-bottom:8px');
    input.placeholder = 'Search station or genre, then Enter'; input.value = words;
    input.onEnter = () => this.radio(input.value.trim());
    this.body.append(input);
    for (const g of ['country', 'rock', 'hip hop', 'pop', 'news']) { const b = this.row(g, () => this.radio(g)); b.style.cssText += ';display:inline-block;width:auto;margin-right:4px;padding:6px 10px'; }
    const mine = library();
    if (!words) {
      this.body.append(this.el('div', 'margin:12px 0 4px;font:700 16px system-ui', 'Your library'));
      if (!mine.length) this.note('Tap ♡ on any station to keep it here.');
      for (const s of mine) this.body.append(this.station(s.name, s.url, words));
      this.body.append(this.el('div', 'margin:12px 0 4px;font:700 16px system-ui', 'Browse'));
    }
    const list = this.el('div', 'margin-top:6px', words ? 'Searching…' : 'Loading Missouri stations…'); this.body.append(list);
    const base = 'https://de1.api.radio-browser.info/json/stations/search?hidebroken=true&order=clickcount&reverse=true&limit=30&is_https=true';
    try {
      let found = await this.get(base + (words ? '&name=' + encodeURIComponent(words) : '&countrycode=US&state=Missouri'));
      if (words && found.length < 6) found = found.concat(await this.get(base + '&tag=' + encodeURIComponent(words.toLowerCase())));
      if (!list.isConnected) return;
      list.textContent = found.length ? '' : 'No stations found.';
      const seen = new Set();
      for (const s of found) {
        const name = s.name.trim();
        if (seen.has(name) || s.hls) continue; seen.add(name);
        list.append(this.station(name, s.url_resolved, words));
      }
    } catch (e) { list.textContent = 'Radio directory unreachable: ' + e.message; }
  }

  cloud() {
    this.screen('Private key');
    const key = saveCode();
    this.note('Your key opens your save on any computer or internet connection. Keep it to yourself: anyone who has it gets your money and stuff.');
    if (key) {
      this.body.append(this.el('div', 'margin:8px 0;padding:14px;background:#1f242b;border-radius:10px;font:700 20px ui-monospace,monospace;text-align:center;user-select:all', key));
      this.row('Copy my key', () => navigator.clipboard.writeText(key).then(() => this.roam.hud.toast('Key copied.'), () => this.roam.hud.toast('Could not copy. Write it down.')));
    } else this.row('Generate my private key', async () => { if (await makeKey()) this.cloud(); else this.roam.hud.toast('Could not reach the save server. Try again in a minute.'); });
    this.note('Playing somewhere else? Type your key here. It replaces what this browser has.');
    const box = this.el('input', 'width:100%;box-sizing:border-box;padding:10px;margin-bottom:6px;border-radius:10px;border:0;background:#1f242b;color:#eee');
    box.placeholder = 'Paste your 12-character key';
    this.body.append(box);
    this.row('Load my save', async () => { try { if (!await loadCode(box.value)) this.roam.hud.toast('No save with that key.'); } catch { this.roam.hud.toast('Could not load. Check the key and try again.'); } });
    this.note('Starting over, or handing the computer to a friend?');
    let sure = false;
    const start = this.row('➕ Start a new account', async () => {
      if (!sure) { sure = true; start.textContent = 'Tap again. Copy your current key first!'; return; }
      if (!await newAccount()) this.roam.hud.toast('Could not save your current account, so nothing was changed.');
    });
  }

  // A station line: tap the name to play, the heart to keep or remove it.
  station(name, url, words) {
    const row = this.el('div', 'display:flex;gap:6px;margin-bottom:6px');
    const style = 'padding:10px 12px;background:#1f242b;color:#eee;border:0;border-radius:10px;font:600 14px system-ui;cursor:pointer;';
    const kept = () => library().some(s => s.url === url);
    const heart = this.el('button', style + 'flex:none;color:#ff6b7d', kept() ? '♥' : '♡', () => {
      const had = kept(), next = had ? library().filter(s => s.url !== url) : [...library(), { name, url }];
      localStorage.setItem(STATIONS, JSON.stringify(next));
      const at = this.body.scrollTop;
      if (words && this.playing?.url !== url) heart.textContent = had ? '♡' : '♥'; else this.radio(words).then(() => { this.body.scrollTop = at; });
    });
    row.append(this.el('button', style + 'flex:1;text-align:left;min-width:0', `▶ ${name}`, () => this.play(name, url, words)), heart);
    return row;
  }

  play(name, url, words) {
    if (!this.player) { this.player = document.createElement('audio'); document.body.append(this.player); }
    this.player.src = url; this.playing = { name, url };
    this.playing.live = false;
    const mine = this.playing, redraw = () => { if (this.body.style.display !== 'none' && this.body.textContent.includes('Radio')) this.radio(words); };
    redraw();
    this.player.play().then(() => { if (this.playing === mine) { mine.live = true; redraw(); } })
      .catch(() => { if (this.playing !== mine) return; this.playing = null; this.roam.hud.toast('That station would not play. Try another.'); redraw(); });
  }

  async get(url) {
    const res = await fetch(SAVE_API + url);
    if (!res.ok) throw new Error(await res.text());
    return res.json();
  }

  quote(symbol, range = '1d') { return this.get(`/quote?symbol=${encodeURIComponent(symbol)}&range=${range}`); }

  // A line chart of closing prices, green when up over the period and red when down.
  chart(points, base, width, height) {
    const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    svg.style.cssText = `width:${width}px;max-width:100%;height:${height}px;flex:none`;
    if (points.length < 2) return svg;
    const lo = Math.min(...points), span = Math.max(...points) - lo || 1;
    const line = document.createElementNS(NS, 'polyline');
    line.setAttribute('points', points.map((v, i) => `${(i / (points.length - 1) * width).toFixed(1)},${(height - 3 - (v - lo) / span * (height - 6)).toFixed(1)}`).join(' '));
    line.setAttribute('fill', 'none');
    line.setAttribute('stroke', points.at(-1) >= (base ?? points[0]) ? UP : DOWN);
    line.setAttribute('stroke-width', '2');
    svg.append(line);
    return svg;
  }

  // One tappable stock line: name on the left, small chart, price and today's move on the right.
  stockRow(parent, symbol, name, detail) {
    const row = this.el('button', 'display:flex;align-items:center;gap:8px;width:100%;text-align:left;padding:10px 0;background:none;color:#eee;border:0;border-bottom:1px solid #23272e;font:14px system-ui;cursor:pointer', '', () => this.stock(symbol));
    const left = this.el('div', 'flex:1;min-width:0');
    left.append(this.el('div', 'font-weight:700', symbol), this.el('div', 'color:#8b95a1;font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis', detail ?? name));
    const spark = this.el('div', 'width:64px;height:28px;flex:none'), right = this.el('div', 'width:84px;text-align:right;flex:none');
    row.append(left, spark, right);
    parent.append(row);
    return { spark, right };
  }

  fill(cells, q) {
    const move = q.prev ? (q.price / q.prev - 1) * 100 : 0;
    cells.spark.replaceChildren(this.chart(q.points, q.prev, 64, 28));
    cells.right.replaceChildren(this.el('div', 'font-weight:700', money(q.price)),
      this.el('div', `font-size:12px;color:${move >= 0 ? UP : DOWN}`, `${move >= 0 ? '+' : ''}${move.toFixed(2)}%`));
  }

  stocks(typed = '') {
    this.screen('Investing');
    this.roam.wallet.refresh();
    const total = this.el('div', 'font:700 32px system-ui', '…'), change = this.el('div', 'margin:2px 0 12px;color:#8b95a1;font-size:13px');
    const input = this.el('input', 'width:100%;box-sizing:border-box;padding:11px 16px;border-radius:22px;border:0;background:#1f242b;color:#fff;font:15px system-ui;outline:none;margin-bottom:6px');
    input.placeholder = 'Search a company or ticker';
    input.value = typed;
    const list = this.el('div', '');
    this.body.append(total, change, input, list);

    const book = load(), owned = Object.keys(book);
    Promise.all(owned.map(s => this.quote(s).catch(() => null))).then(quotes => {
      let worth = 0, cost = 0, today = 0, missing = 0;
      owned.forEach((s, i) => {
        const h = book[s], q = quotes[i];
        if (!q) { missing++; return; }
        worth += h.shares * q.price; cost += h.cost; today += h.shares * (q.price - (q.prev ?? q.price));
      });
      const cash = this.roam.wallet.cash, gain = worth - cost;
      total.textContent = money(worth + cash);
      change.textContent = missing ? `${missing} price(s) unavailable, total is incomplete`
        : `Stocks ${money(worth)} · Cash ${money(cash)}\nToday ${signed(today)} · All time ${signed(gain)}`;
      change.style.whiteSpace = 'pre-line';
      if (owned.length && !missing) change.style.color = today >= 0 ? UP : DOWN;
    });

    const browse = () => {
      list.replaceChildren();
      const group = (title, symbols) => {
        if (!symbols.length) return;
        list.append(this.el('div', 'margin:14px 0 2px;font-weight:700;font-size:16px', title));
        for (const s of symbols) {
          const cells = this.stockRow(list, s, s, book[s] ? `${book[s].shares.toFixed(4)} shares` : POPULAR[s]);
          this.quote(s).then(q => this.fill(cells, q)).catch(() => { cells.right.textContent = 'no price'; });
        }
      };
      group('Your stocks', owned);
      group('Popular', Object.keys(POPULAR).filter(s => !book[s]));
    };

    let timer, latest = 0;
    const search = async () => {
      clearTimeout(timer);
      const text = input.value.trim(), turn = ++latest;
      if (!text) return browse();
      let found;
      try { found = (await this.get('/search?q=' + encodeURIComponent(text))).results; }
      catch (e) { if (turn === latest) list.replaceChildren(this.el('div', 'color:#8b95a1;margin-top:10px', 'Search failed: ' + e.message)); return; }
      if (turn !== latest) return;
      list.replaceChildren();
      if (!found.length) return list.append(this.el('div', 'color:#8b95a1;margin-top:10px', `Nothing found for “${text}”.`));
      for (const r of found) {
        const cells = this.stockRow(list, r.symbol, r.name, `${r.name} · ${r.exchange}`);
        this.quote(r.symbol).then(q => this.fill(cells, q)).catch(() => { cells.right.textContent = 'no price'; });
      }
    };
    input.oninput = () => { clearTimeout(timer); timer = setTimeout(search, 300); };
    input.onEnter = search;
    if (typed) search(); else browse();
  }

  async stock(symbol, range = '1d') {
    const turn = this.turn = (this.turn ?? 0) + 1;
    this.screen('');
    this.body.firstChild.onclick = () => this.stocks();
    const wait = this.note('Getting the price…');
    let q;
    try { q = await this.quote(symbol, range); } catch (e) { wait.textContent = 'No price: ' + e.message; return; }
    if (turn !== this.turn || !wait.isConnected) return;
    wait.remove();
    this.roam.wallet.refresh();
    const h = load()[symbol] ?? { shares: 0, cost: 0 }, cash = this.roam.wallet.cash;
    const move = q.price - (q.prev ?? q.price), color = move >= 0 ? UP : DOWN;
    const add = (css, text) => { const d = this.el('div', css, text); this.body.append(d); return d; };
    add('color:#8b95a1', `${q.name} · ${symbol}`);
    add('font:700 32px system-ui', money(q.price));
    add(`color:${color};font-size:13px`, `${signed(move)} (${q.prev ? (move / q.prev * 100).toFixed(2) : '0.00'}%) ${LABEL[range]}`);
    const graph = this.chart(q.points, q.prev, 296, 130); graph.style.margin = '10px 0 4px';
    this.body.append(graph);
    const tabs = add('display:flex;gap:4px;margin-bottom:12px');
    for (const [key, text] of [['1d', '1D'], ['5d', '1W'], ['1mo', '1M'], ['6mo', '6M'], ['1y', '1Y']])
      tabs.append(this.el('button', `flex:1;padding:6px 0;border:0;border-radius:8px;cursor:pointer;font:700 12px system-ui;background:${key === range ? color : 'none'};color:${key === range ? '#000' : color}`, text, () => this.stock(symbol, key)));
    if (h.shares > 0) {
      const worth = h.shares * q.price;
      add('white-space:pre-line;padding:10px 12px;background:#1f242b;border-radius:12px;margin-bottom:10px',
        `You own ${h.shares.toFixed(4)} shares\nValue ${money(worth)}\nPaid ${money(h.cost)}\nReturn ${signed(worth - h.cost)}`);
    }
    add('color:#8b95a1;margin-bottom:6px', `Cash to invest ${money(cash)}`);
    const amount = this.el('input', 'width:100%;box-sizing:border-box;padding:11px 16px;border-radius:22px;border:1px solid #333a43;background:#0d0f12;color:#fff;font:16px system-ui;margin-bottom:8px');
    amount.placeholder = 'Dollar amount'; amount.inputMode = 'decimal';
    this.body.append(amount);
    const buttons = add('display:flex;gap:8px');
    const pill = (text, bg, act) => buttons.append(this.el('button', `flex:1;padding:12px;border:0;border-radius:22px;background:${bg};color:#000;font:700 15px system-ui;cursor:pointer`, text, act));
    const typed = () => { const n = Number(amount.value.replace(/[$, ]/g, '')); if (n > 0) return n; this.roam.hud.toast('Type a dollar amount first.'); return 0; };
    pill('Buy', UP, () => { const n = typed(); if (n) this.trade(symbol, q.price, n, range); });
    if (h.shares > 0) {
      pill('Sell', DOWN, () => { const n = typed(); if (n) this.trade(symbol, q.price, -n, range); });
      this.row('Sell everything', () => this.trade(symbol, q.price, -h.shares * q.price, range)).style.marginTop = '8px';
    }
  }

  // Positive dollars buys, negative sells (never more than you hold).
  trade(symbol, price, dollars, range) {
    const wallet = this.roam.wallet, book = load(), h = book[symbol] ?? { shares: 0, cost: 0 };
    wallet.refresh();
    if (dollars > 0) {
      if (dollars > wallet.cash + 0.001) return this.roam.hud.toast('Not enough cash.');
      h.shares += dollars / price; h.cost += dollars; book[symbol] = h;
      wallet.cash -= dollars;
      this.roam.hud.toast(`Bought ${money(dollars)} of ${symbol}.`, 'good');
    } else {
      const sold = Math.min(h.shares, -dollars / price);
      if (!(sold > 0)) return;
      const left = h.shares - sold;
      h.cost *= left / h.shares; h.shares = left;
      if (left * price < 0.01) delete book[symbol]; else book[symbol] = h;
      wallet.cash += sold * price;
      this.roam.hud.toast(`Sold ${money(sold * price)} of ${symbol}.`, 'good');
    }
    wallet.cash = Math.max(0, Math.round(wallet.cash * 100) / 100);
    wallet.save();
    localStorage.setItem(KEY, JSON.stringify(book));
    this.roam.hud.setCash(wallet.cash);
    this.stock(symbol, range);
  }
}
