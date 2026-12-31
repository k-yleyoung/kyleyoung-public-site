// What the player sees of things done together: the row of emotes, the race invitation and results, the place in
// a race and the count to its start. Names are the server's own ("Guest 3") and only ever go into textContent.
import { formatCircuitTime } from './circuit.js';
import { distanceText } from './city-navigation.js';
import { EMOTE_LABELS } from './emotes.js';
import { CLASSES } from './race-rivals.js';

const EMOTES_OPEN = 6; // s
const metres = (n) => (n < 1000 ? Math.round(n / 5) * 5 + ' m' : (n / 1000).toFixed(1) + ' km');
const CHEER = 2.8; // s the place fills the screen at the finish, before the table
const TREND = 1.1; // s the place line shows that it changed
const ORDINAL = ['', '1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'];

export class TogetherView {
  /** @param {Function} h element maker (hud-net.js) @param {import('./together.js').Together} together */
  constructor(h, together) {
    this.h = h;
    this.t = together;
    this.emotes = h('div', { class: 'nh-emotes', hidden: true, role: 'group', 'aria-label': 'Emotes' },
      ...EMOTE_LABELS.map((label, n) => h('button', { class: 'btn small', type: 'button', 'aria-label': label,
        onclick: () => this.pick(n) }, h('kbd', { text: String(n + 1) }), label)));
    this.card = h('div', { class: 'nh-card nh-race', hidden: true, role: 'dialog', 'aria-label': 'Street race' });
    this.chip = h('div', { class: 'nh-place', hidden: true, role: 'status' });
    this.count = h('div', { class: 'nh-count-in', hidden: true, 'aria-live': 'assertive' });
    this.finish = h('div', { class: 'nh-count-in nh-finish', hidden: true, role: 'status' });
  }

  get emoting() { return !this.emotes.hidden; }

  toggleEmotes(on = !this.emoting) {
    const { roam } = this.t;
    if (on) {
      const why = this.t.emoteBlock();
      if (why) { roam.hud.showNotice(why, 2); return; }
    }
    this.emotes.hidden = !on;
    clearTimeout(this.timer);
    if (on) this.timer = setTimeout(() => this.toggleEmotes(false), EMOTES_OPEN * 1000);
  }

  pick(n) {
    this.toggleEmotes(false);
    this.t.emote(n);
  }

  /** While the row is open the number keys choose from it instead of a weapon. */
  take(intent, pressed, touch, padPressed) {
    const y = pressed.has('KeyY'), down = !!padPressed?.has('down') && !this.card.hidden && !!this.primary && !this.t.roam.phone?.isOpen;
    if (down) intent.zoom = 0; // the controller's button for the card, and not the camera's meanwhile
    if (down || y && !this.card.hidden && this.primary) this.primary(); // the card's first button, for a mouse that is busy looking around
    else if (y || touch?.pressed.has('emote')) this.toggleEmotes();
    if (!this.emoting || !intent.weaponSlot) return;
    if (intent.weaponSlot <= EMOTE_LABELS.length) this.pick(intent.weaponSlot - 1);
    intent.weaponSlot = 0;
  }

  /** The race section of the People tab. */
  section() {
    const { h } = this, { race } = this.t;
    this.course = h('select', { class: 'field', 'aria-label': 'Race course' },
      ...race.plans.map((p) => h('option', { value: p.id, text: p.name + ' · ' + distanceText(p.distance) })));
    this.startError = h('p', { class: 'nh-social-notice', role: 'status' });
    this.ask = h('button', { class: 'btn small primary', type: 'button', text: 'Start a race', onclick: () => {
      if (race.racing) { race.leave(); return; }
      this.startError.textContent = race.propose(this.course.value);
      if (!this.startError.textContent) this.onclose?.();
    } });
    const allow = h('input', { type: 'checkbox', onchange: () => { race.allow = allow.checked; } });
    allow.checked = race.allow;
    const riders = h('input', { type: 'checkbox', onchange: () => this.t.ride.setWelcome(riders.checked) });
    riders.checked = this.t.ride.welcome;
    this.races = h('fieldset', { class: 'nh-round-options nh-races' }, this.legend = h('legend', { text: 'Street race' }),
      h('label', { class: 'nh-social-field nh-round-course' }, 'Course', this.course), this.ask, this.startError);
    this.settings = h('div', { class: 'nh-allow' }, h('label', { class: 'nh-check' }, allow, 'Allow race invitations'),
      h('label', { class: 'nh-check' }, riders, 'Let players ride in my car'));
    return [this.races, this.settings];
  }

  renderSection() {
    const { race } = this.t;
    this.races.hidden = !race.plans.length || !race.others;
    this.settings.hidden = !race.others;
    this.legend.textContent = race.ride === 'bikes' ? 'Motorcycle race' : 'Street race';
    this.ask.disabled = race.phase === 'lobby' || race.phase === 'joined';
    const text = race.racing ? 'Leave the race' : 'Start a race';
    if (this.ask.textContent !== text) this.ask.textContent = text;
  }

  render() {
    const { race, net } = this.t, s = race.state, shown = this.t.roam.player.mode !== 'golf' && (net.online || !!s?.solo);
    const racing = shown && race.racing;
    this.cheer(shown ? s : null, race);
    this.chip.hidden = !(racing && s.phase === 'run' && race.place);
    if (!this.chip.hidden) {
      const { rival, news } = race;
      const text = ORDINAL[race.place] + ' of ' + s.racers.size + (news && race.now < news.until ? ' · ' + news.text : rival ? ' · ' + rival.name + ' ' + metres(rival.metres) + (rival.ahead ? ' ahead' : ' behind') : '');
      if (this.chip.textContent !== text) this.chip.textContent = text;
      if (race.place !== this.placed) { // overtaken, or overtaking
        if (this.placed) { this.chip.dataset.trend = race.place < this.placed ? 'up' : 'down'; this.trendUntil = race.now + TREND; }
        this.placed = race.place;
      } else if (this.chip.dataset.trend && race.now > this.trendUntil) delete this.chip.dataset.trend;
    } else this.placed = 0;
    const n = racing ? Math.ceil(s.goAt - race.now) : -9;
    this.count.hidden = !(racing && n <= 5 && n > -1);
    if (!this.count.hidden) {
      const text = n > 0 ? String(n) : 'GO';
      if (this.count.textContent !== text) {
        this.count.textContent = text;
        if (n <= 3) this.tones([n > 0 ? 440 : 880], n > 0 ? 0.11 : 0.4);
      }
      if (n <= 0) { clearTimeout(this.goTimer); this.goTimer = setTimeout(() => { this.count.hidden = true; }, 900); }
    }
    this.renderCard(shown && this.finish.hidden ? s : null, race);
  }

  /** Notes one after another. */
  tones(notes, seconds, gain = 0.22) {
    const { sound } = this.t.roam.game ?? {};
    notes.forEach((freq, n) => sound?.tone?.(freq, seconds, { type: 'triangle', gain, when: n * 0.12 }));
  }

  /** Across the line: the place and the time, large, before the table of everybody's. */
  cheer(s, race) {
    const mine = s?.phase === 'done' && !s.mine?.out && race.place ? s.mine?.time ?? null : null;
    if (mine !== null && this.cheered !== s.id) {
      this.cheered = s.id;
      this.cheerUntil = race.now + CHEER;
      this.tones(race.place === 1 ? [523, 659, 784, 1047, 1319] : race.place <= 3 ? [523, 659, 784] : [523, 392], race.place === 1 ? 0.3 : 0.22);
    }
    this.finish.hidden = mine === null || !(race.now < this.cheerUntil);
    if (this.finish.hidden) return;
    const text = [ORDINAL[race.place], formatCircuitTime(mine)];
    if (text.join() === this.cheerText) return;
    this.cheerText = text.join();
    this.finish.dataset.place = race.place;
    this.finish.replaceChildren(this.h('strong', { text: text[0] }), this.h('span', { text: text[1] }));
  }

  /** Whether rivals fill the grid of a race with other players, and what it is worth then. */
  fillChoice(plan) {
    const { h } = this, { race } = this.t;
    const box = h('input', { type: 'checkbox', onchange: () => { race.fill = box.checked; this.render(); } });
    box.checked = race.fill;
    return h('label', { class: 'nh-check' }, box, 'Rivals fill the grid' + (race.fill ? ' · $' + plan.entry + ' each to enter, the first three share it' : ''));
  }

  renderCard(s, race) {
    const phase = s?.phase, show = phase === 'offered' || phase === 'joined' || phase === 'lobby' || phase === 'done';
    const rows = phase === 'done' ? race.order : phase === 'lobby' ? [...s.racers.values()] : [];
    const key = show ? [s.id, phase, this.note, this.t.roam.device, race.fill, race.settling, s.prize?.place, s.prize?.cash, ...rows.map((q) => q.id + ':' + q.time + ':' + q.out)].join() : '';
    if (key === this.key) return;
    this.key = key;
    const focused = this.card.contains(document.activeElement);
    this.card.hidden = !show;
    this.primary = null;
    if (!show) { this.note = ''; this.card.replaceChildren(); return; }
    const { h } = this, host = this.t.net.remote.get(s.host)?.name ?? 'You';
    const { device } = this.t.roam, keyed = device !== 'touch' && !this.t.roam.touch;
    const button = (text, onclick, primary = false, disabled = false) => {
      if (primary && !disabled) this.primary = onclick;
      return h('button', { class: 'btn small' + (primary ? ' primary' : ''), type: 'button', 'aria-label': text, onclick, disabled },
        ...(primary && keyed ? [h('kbd', { text: device === 'pad' ? '↓' : 'Y' })] : []), text);
    };
    const act = (fn) => () => { this.note = fn() || ''; this.render(); };
    const course = s.plan.name + ' · ' + distanceText(s.plan.distance);
    const note = this.note ? [h('p', { class: 'nh-social-notice', role: 'status', text: this.note })] : [];
    let content;
    if (phase === 'offered') {
      content = [h('p', { text: host + (s.again ? ' wants a rematch' : ' wants to race you') + (s.ride === 'bikes' ? ' on motorcycles: ' : ': ') + course }),
        h('p', { class: 'nh-card-detail', text: 'You start on the line ' + (s.ride === 'bikes' ? 'on your own motorcycle, or on one lent to you.' : 'in your own car, or in one lent to you.') + (s.plan.entry ? ' If rivals fill the grid, everybody pays $' + s.plan.entry + ' and the first three share it.' : '') }), ...note,
        h('div', { class: 'nh-cardrow' }, button('Race', act(() => race.join()), true), button('Not now', () => race.leave()))];
    } else if (phase === 'joined') {
      content = [h('p', { text: 'You’re in. ' + host + ' starts the race.' }), h('div', { class: 'nh-cardrow' }, button('Leave', () => race.leave()))];
    } else if (phase === 'lobby') {
      content = [h('p', { text: course }), h('ul', { class: 'nh-list nh-invited' }, ...rows.map((q) => h('li', { text: q.name }))),
        h('p', { class: 'nh-card-detail', text: rows.length < 2 ? 'Everyone in the city has been asked.' : 'Start when you’re ready.' }), ...(s.plan.entry ? [this.fillChoice(s.plan)] : []), ...note,
        h('div', { class: 'nh-cardrow' }, button('Start race', () => race.start(), true, rows.length < 2), button('Cancel', () => race.leave()))];
    } else {
      const again = s.solo ? () => race.enter(s.plan.id, s.rivals, s.ride) : () => race.propose(s.plan.id, true, s.ride);
      const won = race.settling ? ' Waiting for race results.' : s.prize?.cash ? ' You won $' + s.prize.cash + '.' : '';
      content = [h('p', { text: race.place && !s.mine.out ? 'You came ' + ORDINAL[race.place] + '.' + won : s.mine.out ? 'You are out of the race.' : 'You left the race.' }),
        h('ol', { class: 'nh-list nh-results' }, ...rows.map((q) => h('li', {}, h('span', { text: q.name }),
          h('span', { class: 'nh-meta', text: q.time !== null ? formatCircuitTime(q.time) : q.out ? 'Out' : 'Racing' })))), ...note,
        h('div', { class: 'nh-cardrow' }, button(s.solo ? 'Race again · $' + s.plan.entry : 'Rematch', act(again), true, race.settling), button('Close', () => race.leave(), false, race.settling))];
    }
    this.card.replaceChildren(...content);
    if (focused) this.card.querySelector('button')?.focus({ preventScroll: true });
  }
}
