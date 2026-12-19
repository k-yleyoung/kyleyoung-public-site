import { SAVE_API, saveCode, makeKey } from './local-cloud.js';
// Real estate: homes actually listed for sale in Chillicothe (64601), a saved snapshot.
const KEY = 'cta.homes.v1';
const DOWN = 0.035; // the usual smallest down payment on a real FHA loan
const money = n => '$' + Math.round(n).toLocaleString('en-US');
const mine = () => { try { return JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { return {}; } };
let listings = null;

// The shared record of who owns what. Without a save server, homes are just yours.
async function shared(action, address) {
  if (!SAVE_API) return 200;
  const code = await makeKey();
  if (!code) return 0;
  try { return (await fetch(SAVE_API + '/homes', { method: 'POST', body: JSON.stringify({ action, address, code, name: localStorage.getItem('cta.name') || '' }) })).status; }
  catch { return 0; }
}
async function owners() {
  if (!SAVE_API) return {};
  try { const res = await fetch(SAVE_API + '/homes?code=' + (saveCode() || '')); return res.ok ? await res.json() : null; }
  catch { return null; }
}

export async function loadListings() {
  listings ??= await (await fetch(new URL('./data-listings.json', import.meta.url))).json();
  return listings;
}

export async function estateScreen(phone) {
  const roam = phone.roam, bank = roam.local.bank;
  phone.screen('Real estate');
  const all = await loadListings();
  const owned = mine();
  const others = await owners();
  // Someone else got there first: give back what was paid here.
  for (const h of all) if (owned[h.a] && others?.[h.a] && !others[h.a].mine) { bank.move(h.price - owned[h.a].loan); bank.note(`Refund · ${h.a}`); delete owned[h.a]; localStorage.setItem(KEY, JSON.stringify(owned)); }
  for (const a of Object.keys(owned)) if (others && !others[a]) shared('claim', a);
  const save = () => { localStorage.setItem(KEY, JSON.stringify(owned)); estateScreen(phone); };
  phone.note(`Listed on Century 21 on 13 Dec 2026. Cash ${money(bank.cash)}. No interest or monthly payments in the game.`);
  if (others === null) phone.note('Cannot reach the ownership record right now, so buying and selling are off.');
  if (SAVE_API) {
    const name = phone.el('input', 'width:100%;box-sizing:border-box;padding:9px;margin-bottom:8px;border-radius:10px;border:0;background:#1f242b;color:#eee');
    name.placeholder = 'Your name on houses you own'; name.value = localStorage.getItem('cta.name') || ''; name.maxLength = 20;
    name.oninput = () => localStorage.setItem('cta.name', name.value);
    phone.body.append(name);
  }
  const card = (h) => {
    const box = phone.el('div', 'background:#1f242b;border-radius:12px;padding:10px 12px;margin-bottom:8px');
    const deed = owned[h.a];
    const facts = [h.beds && `${h.beds} bd`, h.baths && `${h.baths} ba`, h.sqft && `${Number(h.sqft).toLocaleString('en-US')} sqft`].filter(Boolean).join(' · ') || 'Details not listed';
    box.append(phone.el('div', 'font:700 18px system-ui', money(h.price)), phone.el('div', 'font:600 13px system-ui', h.a + (h.exact ? '' : ' (map spot is approximate)')), phone.el('div', 'color:#9aa;font:12px system-ui', facts));
    const row = phone.el('div', 'display:flex;flex-wrap:wrap;gap:6px;margin-top:8px');
    const button = (text, fn) => row.append(phone.el('button', 'flex:1;padding:8px;border:0;border-radius:16px;background:#2fd07a;color:#000;font:700 12px system-ui;cursor:pointer', text, fn));
    button('Real photos', () => window.open(`https://www.zillow.com/homes/${encodeURIComponent(h.a + ', Chillicothe, MO 64601')}_rb/`, '_blank', 'noopener'));
    button('Go there', () => { phone.toggle(false); phone.menu.go(h.pos, true); });
    const pay = async (amount, loan) => { if (bank.cash < amount) return roam.hud.toast(`You need ${money(amount)} in cash.`); const status = await shared('claim', h.a); if (status !== 200) { roam.hud.toast(status === 409 ? 'Someone just bought it.' : 'Could not reach the ownership record. Try again.'); return estateScreen(phone); } if (mine()[h.a]) return; bank.move(-amount); bank.note(`Home · ${h.a} · ${money(amount)}`); owned[h.a] = { loan }; save(); roam.hud.toast(`${h.a} is yours.`); };
    const other = others?.[h.a];
    if (other && !other.mine) box.append(phone.el('div', 'color:#ff6b7d;font:700 12px system-ui;margin-top:4px', `SOLD · bought by ${other.name}`));
    else if (others === null) { /* no buying or selling while the record cannot be read */ }
    else if (!deed) {
      button(`Buy ${money(h.price)}`, () => pay(h.price, 0));
      button(`Loan: ${money(h.price * DOWN)} down`, () => pay(Math.round(h.price * DOWN), h.price - Math.round(h.price * DOWN)));
    } else {
      box.append(phone.el('div', 'color:#2fd07a;font:700 12px system-ui;margin-top:4px', deed.loan ? `YOURS · you owe ${money(deed.loan)}` : 'YOURS · paid off'));
      if (deed.loan) button('Pay off what you can', () => { const p = Math.min(deed.loan, bank.cash); if (!p) return; bank.move(-p); deed.loan -= p; save(); });
      button(`Sell for ${money(h.price - deed.loan)}`, async () => { if (await shared('release', h.a) !== 200) return roam.hud.toast('Could not reach the ownership record. Try again.'); if (!mine()[h.a]) return; bank.move(h.price - deed.loan); bank.note(`Sold · ${h.a}`); delete owned[h.a]; save(); });
    }
    box.append(row); phone.body.append(box);
  };
  const sorted = [...all].sort((a, b) => a.price - b.price);
  for (const h of sorted.filter(h => owned[h.a])) card(h);
  for (const h of sorted.filter(h => !owned[h.a])) card(h);
}
