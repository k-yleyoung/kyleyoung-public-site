// Local-only: banking. Cash is the game wallet; savings and a credit card sit beside it.
const KEY = 'cta.bank.v1';
const EVERY = 10 * 60 * 1000; // interest is charged and paid every ten minutes
export const CARDS = [
  { id: 'green', name: 'Grand River Green', limit: 500, apr: .02, need: 0 },
  { id: 'gold', name: 'Sliced Bread Gold', limit: 2500, apr: .015, need: 1000 },
  { id: 'black', name: 'Locust Street Black', limit: 10000, apr: .01, need: 7500 },
];
const money = n => '$' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const cents = n => Math.round(n * 100) / 100;

export class Banking {
  constructor(roam) {
    this.roam = roam;
    let s = {}; try { s = JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { s = {}; }
    this.savings = s.savings ?? 0; this.owed = s.owed ?? 0; this.card = s.card ?? null; this.useCard = !!s.useCard;
    this.since = s.since ?? Date.now(); this.history = s.history ?? [];
  }

  save() { const { savings, owed, card, useCard, since, history } = this; localStorage.setItem(KEY, JSON.stringify({ savings, owed, card, useCard, since, history })); }
  get plan() { return CARDS.find(c => c.id === this.card) ?? null; }
  get cash() { this.roam.wallet.refresh(); return this.roam.wallet.cash; }
  move(n) { const w = this.roam.wallet; w.refresh(); w.cash = cents(Math.max(0, w.cash + n)); w.save(); this.roam.hud.setCash(w.cash); }
  note(text) { this.history.unshift(text); this.history.length = Math.min(this.history.length, 12); this.save(); }

  accrue() {
    const n = Math.floor((Date.now() - this.since) / EVERY);
    if (n < 1) return;
    this.since += n * EVERY;
    for (let i = 0; i < Math.min(n, 100); i++) {
      if (this.savings) this.savings = cents(this.savings * 1.005);
      if (this.owed && this.plan) this.owed = cents(this.owed * (1 + this.plan.apr));
    }
    this.save();
  }

  // Used by shops. Returns how it was paid, or null if it could not be.
  spend(price, what) {
    this.accrue();
    if (this.useCard && this.plan) {
      if (this.owed + price > this.plan.limit) { this.roam.hud.toast('Card declined: over your limit.'); return null; }
      this.owed = cents(this.owed + price); this.note(`Card · ${what} · ${money(price)}`); return 'card';
    }
    if (this.cash < price) { this.roam.hud.toast('Not enough cash.'); return null; }
    this.move(-price); this.note(`Cash · ${what} · ${money(price)}`); return 'cash';
  }

  // Draws the banking app into the phone.
  screen(phone) {
    this.accrue();
    phone.screen('Banking');
    const add = (css, text) => { const d = phone.el('div', css, text); phone.body.append(d); return d; };
    const box = (title, big, small, colour = '#eee') => { const d = add('background:#1f242b;border-radius:14px;padding:12px;margin-bottom:8px'); d.append(phone.el('div', 'color:#8b95a1;font-size:12px', title), phone.el('div', `font:700 24px system-ui;color:${colour}`, big)); if (small) d.append(phone.el('div', 'color:#8b95a1;font-size:12px', small)); };
    box('Cash', money(this.cash));
    box('Savings', money(this.savings), 'Earns 0.5% every 10 minutes', '#2fd07a');
    const plan = this.plan;
    if (plan) box(`${plan.name} · you owe`, money(this.owed), `${money(Math.max(0, plan.limit - this.owed))} left of ${money(plan.limit)} · ${plan.apr * 100}% interest every 10 minutes`, this.owed ? '#ff6b57' : '#eee');
    const input = phone.el('input', 'width:100%;box-sizing:border-box;padding:11px 16px;border-radius:22px;border:1px solid #333a43;background:#0d0f12;color:#fff;font:16px system-ui;margin-bottom:8px');
    input.placeholder = 'Dollar amount (blank = all)'; input.inputMode = 'decimal'; phone.body.append(input);
    const amount = most => { const typed = input.value.replace(/[$, ]/g, ''); const n = typed === '' ? most : cents(Number(typed)); if (n > 0 && n <= most) return n; this.roam.hud.toast(most > 0 ? `Enter up to ${money(most)}.` : 'Nothing to move.'); return 0; };
    const act = (label, most, run) => phone.row(label, () => { const n = amount(most()); if (!n) return; run(n); this.save(); this.screen(phone); });
    act('⬇ Deposit to savings', () => this.cash, n => { this.move(-n); this.savings = cents(this.savings + n); this.note(`Deposit ${money(n)}`); });
    act('⬆ Withdraw from savings', () => this.savings, n => { this.savings = cents(this.savings - n); this.move(n); this.note(`Withdrawal ${money(n)}`); });
    if (plan) {
      act('💳 Pay the card', () => Math.min(this.owed, this.cash), n => { this.move(-n); this.owed = cents(this.owed - n); this.note(`Card payment ${money(n)}`); });
      act('💵 Cash advance', () => cents(plan.limit - this.owed), n => { this.owed = cents(this.owed + n); this.move(n); this.note(`Cash advance ${money(n)}`); });
      phone.row(this.useCard ? '✅ Shops charge your CARD (tap for cash)' : '💵 Shops take CASH (tap to use card)', () => { this.useCard = !this.useCard; this.save(); this.screen(phone); });
    }
    add('margin:10px 0 4px;font-weight:700', plan ? 'Upgrade your card' : 'Apply for a credit card');
    for (const c of CARDS) {
      if (c.id === this.card) continue;
      const worth = this.cash + this.savings - this.owed;
      if (plan && c.limit < plan.limit) continue;
      phone.row(`${c.name} · ${money(c.limit)} limit${c.need ? ` · needs ${money(c.need)}` : ''}`, () => {
        if (worth < c.need) return this.roam.hud.toast(`Denied. You need ${money(c.need)} in cash and savings.`);
        this.card = c.id; this.useCard = true; this.note(`Opened ${c.name}`); this.screen(phone);
        this.roam.hud.toast(`Approved: ${c.name}.`, 'good');
      });
    }
    if (this.history.length) add('margin-top:10px;color:#8b95a1;font-size:12px;white-space:pre-line', this.history.join('\n'));
  }
}
