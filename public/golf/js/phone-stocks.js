// The phone's Stocks app, without the DOM: real prices from the site's own price service (/golf/api/quote and
// /golf/api/search, beside the online save; SAVE_API comes from cloud-save.js) and trades of game cash for
// fractional shares. Trades are whole dollars, run under the wallet lock, and change cash and holdings together.
// Holdings stay in cta.portfolio.v1 ({SYMBOL: {shares, cost}}), the same record players already have.
import { SAVE_API } from './cloud-save.js';
import { MAX_CASH } from './town-progress.js';
import { readProgress, writeProgress } from './progress-session.js';

export const PORTFOLIO_KEY = 'cta.portfolio.v1';
/** [range id for the price service, tab label, words for the change line]. */
export const RANGES = Object.freeze([['1d', '1D', 'today'], ['5d', '1W', 'past week'], ['1mo', '1M', 'past month'], ['6mo', '6M', 'past 6 months'], ['1y', '1Y', 'past year']]);
/** Amount buttons (dollars, or everything): a controller can trade without typing. */
export const PRESETS = Object.freeze([10, 50, 100, 500, 'all']);
export const POPULAR = Object.freeze({ AAPL: 'Apple', NVDA: 'NVIDIA', TSLA: 'Tesla', AMZN: 'Amazon', SPY: 'S&P 500 fund' });
export const UNREACHABLE = 'Market data is unavailable right now. Try again later.';
const SYMBOL = /^[A-Za-z0-9.^=-]{1,15}$/;
const MAX_HOLDINGS = 40;
const dollars = (n) => '$' + Math.round(n || 0).toLocaleString('en-US');

export class MarketError extends Error {}

/** Holdings read back from storage: known symbols with positive shares and a cost, nothing else. */
export function readPortfolio(text) {
  let raw;
  try { raw = JSON.parse(text ?? 'null'); } catch { return {}; }
  const out = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const [symbol, h] of Object.entries(raw)) {
    if (!SYMBOL.test(symbol) || !h || !(Number.isFinite(h.shares) && h.shares > 0)) continue;
    out[symbol.toUpperCase()] = { shares: h.shares, cost: Number.isFinite(h.cost) && h.cost > 0 ? h.cost : 0 };
    if (Object.keys(out).length >= MAX_HOLDINGS) break;
  }
  return out;
}

export function loadPortfolio(storage) {
  try { return readPortfolio(readProgress(storage, PORTFOLIO_KEY)); } catch { return {}; }
}

// Only isolated adapters without a joint commit need a separate portfolio write.
function saveAdapterPortfolio(storage, serialized) {
  try { return writeProgress(storage, PORTFOLIO_KEY, serialized); } catch { return false; }
}

// A durable portfolio needs a durable wallet. A joint commit also needs both
// records in the same store, since the wallet owns the transaction.
function incompatibleStore(wallet, storage) {
  return 'storage' in wallet && (wallet.storage == null ||
    (typeof wallet.commit === 'function' && wallet.storage !== storage));
}

async function getJson(path, { api = SAVE_API, fetchFn = globalThis.fetch } = {}) {
  if (!api || typeof fetchFn !== 'function') throw new MarketError(UNREACHABLE);
  let res;
  try { res = await fetchFn(api + path, { signal: AbortSignal.timeout?.(8000) }); } catch { throw new MarketError(UNREACHABLE); }
  if (!res?.ok) {
    // The price service answers a bad symbol in plain text ("Unknown symbol."); a missing service, a generic
    // "Not found" page or anything else is an outage.
    if (res?.status === 429) throw new MarketError('Prices are busy. Try again in a minute.');
    let text = '';
    try { if (/^text\/plain/.test(res?.headers?.get?.('content-type') ?? '')) text = (await res.text()).trim(); } catch { text = ''; }
    const own = (res?.status === 400 || res?.status === 404) && text && text.length < 90 && !text.includes('<') && !/^not found\b/i.test(text);
    throw new MarketError(own ? text : UNREACHABLE);
  }
  try { return await res.json(); } catch { throw new MarketError(UNREACHABLE); }
}

/** {symbol, name, price, prev, points} for a ticker over a range (see RANGES). Throws MarketError. */
export async function quote(symbol, range = '1d', opts = {}) {
  const sym = String(symbol ?? '').trim().toUpperCase();
  if (!SYMBOL.test(sym)) throw new MarketError('Unknown symbol.');
  const r = RANGES.some(([id]) => id === range) ? range : '1d';
  const q = await getJson(`/quote?symbol=${encodeURIComponent(sym)}&range=${r}`, opts);
  if (!q || !(Number.isFinite(q.price) && q.price > 0)) throw new MarketError(UNREACHABLE);
  return {
    symbol: typeof q.symbol === 'string' && SYMBOL.test(q.symbol) ? q.symbol.toUpperCase() : sym,
    name: typeof q.name === 'string' && q.name ? q.name.slice(0, 80) : sym,
    price: q.price,
    prev: Number.isFinite(q.prev) && q.prev > 0 ? q.prev : null,
    points: Array.isArray(q.points) ? q.points.filter((v) => Number.isFinite(v)).slice(-400) : [],
  };
}

/** Companies and funds matching some words: [{symbol, name, exchange}]. Throws MarketError. */
export async function search(words, opts = {}) {
  const q = String(words ?? '').trim().slice(0, 40);
  if (!q) return [];
  const found = await getJson('/search?q=' + encodeURIComponent(q), opts);
  return (Array.isArray(found?.results) ? found.results : [])
    .filter((x) => typeof x?.symbol === 'string' && SYMBOL.test(x.symbol))
    .slice(0, 8)
    .map((x) => ({ symbol: x.symbol.toUpperCase(), name: String(x.name ?? x.symbol).slice(0, 80), exchange: String(x.exchange ?? '').slice(0, 24) }));
}

/** Change over the period, in dollars and percent. */
export function move(q) {
  const base = q?.prev ?? q?.points?.[0] ?? q?.price ?? 0;
  const d = (q?.price ?? 0) - base;
  return { dollars: d, percent: base > 0 ? (d / base) * 100 : 0 };
}

/** Totals for the app's header from the holdings and today's quotes (null where a price failed). */
export function summary(book, quotes) {
  let worth = 0, cost = 0, today = 0, missing = 0;
  for (const [symbol, h] of Object.entries(book)) {
    const q = quotes[symbol];
    if (!q) { missing++; continue; }
    worth += h.shares * q.price;
    cost += h.cost;
    today += h.shares * (q.price - (q.prev ?? q.price));
  }
  return { worth, cost, gain: worth - cost, today, missing };
}

/**
 * What a trade would do, before it runs. Whole dollars only: buying never takes more than your cash, selling never
 * more shares than you hold, and the account never goes past the wallet's limit. 'all' buys with all your cash or
 * sells the whole holding (its value rounded to the dollar).
 * @returns {{ok: boolean, status: string, message?: string, dollars?: number, shares?: number, holding?: {shares, cost}|null}}
 */
export function planTrade({ side, amount, price, cash, holding }) {
  if (!(Number.isFinite(price) && price > 0)) return { ok: false, status: 'price', message: 'No price for this stock right now.' };
  const money = Math.max(0, Math.floor(Number.isFinite(cash) ? cash : 0));
  const h = holding && holding.shares > 0 ? holding : { shares: 0, cost: 0 };
  const typed = amount === 'all' ? null : Math.floor(Number(amount));
  if (amount !== 'all' && !(typed >= 1)) return { ok: false, status: 'amount', message: 'Pick an amount of at least $1.' };
  if (side === 'buy') {
    const spend = amount === 'all' ? money : typed;
    if (spend < 1) return { ok: false, status: 'unaffordable', message: 'You have no cash to invest.' };
    if (spend > money) return { ok: false, status: 'unaffordable', message: 'Not enough cash. You have ' + dollars(money) + '.' };
    const shares = spend / price;
    return { ok: true, status: 'bought', dollars: spend, shares, holding: { shares: h.shares + shares, cost: h.cost + spend } };
  }
  if (side !== 'sell') return { ok: false, status: 'invalid', message: 'Buy or sell?' };
  if (!(h.shares > 0)) return { ok: false, status: 'none', message: 'You do not own any of this stock.' };
  const worth = h.shares * price;
  let all = amount === 'all' || typed >= Math.round(worth);
  let get = all ? Math.round(worth) : typed;
  let shares = all ? h.shares : Math.min(h.shares, get / price);
  const room = MAX_CASH - money;
  if (get > room) {
    if (room < 1) return { ok: false, status: 'full', message: 'Your account is at its limit.' };
    get = room;
    shares = Math.min(h.shares, get / price);
    all = false;
  }
  const left = all ? 0 : h.shares - shares;
  const keep = left > 1e-9 && left * price >= 0.005;
  return { ok: true, status: 'sold', dollars: get, shares: keep ? shares : h.shares, holding: keep ? { shares: left, cost: h.cost * (left / h.shares) } : null };
}

/**
 * Read both records and commit the trade under one wallet lock.
 * order = {symbol, side: 'buy'|'sell', amount: number|'all', price}. Never throws.
 */
export async function trade(wallet, storage, order) {
  const symbol = String(order?.symbol ?? '').toUpperCase();
  if (!SYMBOL.test(symbol)) return { ok: false, status: 'symbol', message: 'Unknown symbol.' };
  if (!wallet) return { ok: false, status: 'unavailable', message: 'Your account is unavailable.' };
  const run = () => {
    const failed = { ok: false, status: 'storage', message: 'This device could not save the trade.' };
    if (!storage || wallet.refresh() === false || incompatibleStore(wallet, storage)) return failed;
    let previous;
    try { previous = readProgress(storage, PORTFOLIO_KEY) ?? null; } catch { return failed; }
    const book = readPortfolio(previous);
    if (order.side === 'buy' && !book[symbol] && Object.keys(book).length >= MAX_HOLDINGS) {
      return { ok: false, status: 'full', message: 'You hold ' + MAX_HOLDINGS + ' stocks already. Sell one first.' };
    }
    const cash = wallet.cash;
    const plan = planTrade({ side: order.side, amount: order.amount, price: order.price, cash, holding: book[symbol] });
    if (!plan.ok) return plan;
    if (plan.holding) book[symbol] = plan.holding; else delete book[symbol];
    const next = JSON.stringify(book);
    const balance = Math.floor(cash) + (order.side === 'buy' ? -plan.dollars : plan.dollars);
    if (typeof wallet.commit === 'function') {
      wallet.cash = balance;
      let committed;
      try { committed = wallet.commit([[PORTFOLIO_KEY, previous, next]]); } catch { committed = false; }
      if (committed !== true) {
        // A failed verification can follow a successful write. Only the transaction
        // helper can reconcile the durable pair. Discard the draft before refreshing.
        wallet.cash = cash;
        wallet.refresh();
        return failed;
      }
    } else {
      if (!saveAdapterPortfolio(storage, next)) return failed;
      wallet.cash = balance;
      let saved;
      try { saved = wallet.save(); } catch { saved = false; }
      if (saved === false || incompatibleStore(wallet, storage)) {
        wallet.cash = cash;
        if (!saveAdapterPortfolio(storage, previous)) {
          return { ...failed, message: 'Could not restore the portfolio. Reload before trading again.' };
        }
        return failed;
      }
    }
    const message = order.side === 'buy' ? 'Bought ' + dollars(plan.dollars) + ' of ' + symbol + '.' : 'Sold ' + dollars(plan.dollars) + ' of ' + symbol + '.';
    return { ...plan, symbol, cash: wallet.cash, message };
  };
  try { return await (typeof wallet.lock === 'function' ? wallet.lock(run) : run()); }
  catch { return { ok: false, status: 'error', message: 'The trade did not go through. Try again.' }; }
}
