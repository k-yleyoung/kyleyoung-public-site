// Real estate: homes actually listed for sale in Chillicothe (64601), a saved snapshot.
const KEY = 'cta.homes.v1';
const DOWN = 0.035; // the usual smallest down payment on a real FHA loan
const money = n => '$' + Math.round(n).toLocaleString('en-US');
const mine = () => { try { return JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { return {}; } };
let listings = null;

export async function loadListings() {
  listings ??= await (await fetch(new URL('../data-listings.json', import.meta.url))).json();
  return listings;
}

export async function estateScreen(phone) {
  const roam = phone.roam, bank = roam.local.bank;
  phone.screen('Real estate');
  const all = await loadListings();
  const owned = mine();
  const save = () => { localStorage.setItem(KEY, JSON.stringify(owned)); estateScreen(phone); };
  phone.note(`Listed on Century 21 on 13 Dec 2026. Cash ${money(bank.cash)}. No interest or monthly payments in the game.`);
  const card = (h) => {
    const box = phone.el('div', 'background:#1f242b;border-radius:12px;padding:10px 12px;margin-bottom:8px');
    const deed = owned[h.a];
    const facts = [h.beds && `${h.beds} bd`, h.baths && `${h.baths} ba`, h.sqft && `${Number(h.sqft).toLocaleString('en-US')} sqft`].filter(Boolean).join(' · ') || 'Details not listed';
    box.append(phone.el('div', 'font:700 18px system-ui', money(h.price)), phone.el('div', 'font:600 13px system-ui', h.a + (h.exact ? '' : ' (map spot is approximate)')), phone.el('div', 'color:#9aa;font:12px system-ui', facts));
    const row = phone.el('div', 'display:flex;flex-wrap:wrap;gap:6px;margin-top:8px');
    const button = (text, fn) => row.append(phone.el('button', 'flex:1;padding:8px;border:0;border-radius:16px;background:#2fd07a;color:#000;font:700 12px system-ui;cursor:pointer', text, fn));
    button('Real photos', () => window.open(`https://www.zillow.com/homes/${encodeURIComponent(h.a + ', Chillicothe, MO 64601')}_rb/`, '_blank', 'noopener'));
    button('Go there', () => { phone.toggle(false); roam.teleport(...h.pos); });
    const pay = (amount, loan) => { if (bank.cash < amount) return roam.hud.toast(`You need ${money(amount)} in cash.`); bank.move(-amount); bank.note(`Home · ${h.a} · ${money(amount)}`); owned[h.a] = { loan }; save(); roam.hud.toast(`${h.a} is yours.`); };
    if (!deed) {
      button(`Buy ${money(h.price)}`, () => pay(h.price, 0));
      button(`Loan: ${money(h.price * DOWN)} down`, () => pay(Math.round(h.price * DOWN), h.price - Math.round(h.price * DOWN)));
    } else {
      box.append(phone.el('div', 'color:#2fd07a;font:700 12px system-ui;margin-top:4px', deed.loan ? `YOURS · you owe ${money(deed.loan)}` : 'YOURS · paid off'));
      if (deed.loan) button('Pay off what you can', () => { const p = Math.min(deed.loan, bank.cash); if (!p) return; bank.move(-p); deed.loan -= p; save(); });
      button(`Sell for ${money(h.price - deed.loan)}`, () => { bank.move(h.price - deed.loan); bank.note(`Sold · ${h.a}`); delete owned[h.a]; save(); });
    }
    box.append(row); phone.body.append(box);
  };
  const sorted = [...all].sort((a, b) => a.price - b.price);
  for (const h of sorted.filter(h => owned[h.a])) card(h);
  for (const h of sorted.filter(h => !owned[h.a])) card(h);
}
