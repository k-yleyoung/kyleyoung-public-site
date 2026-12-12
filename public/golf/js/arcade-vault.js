import { h } from './hud-roam.js';

// An optional match-pairs bonus round. Nothing here touches city locations.
const tokens = ['◆', '☾', '★', '☀', '♠', '♥', '✿', '♫'];
export function shuffledTokens(random = Math.random) {
  const cards = tokens.concat(tokens);
  for (let i = cards.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  return cards;
}
export function bankBonus(t, launch, street = false) {
  const cards = shuffledTokens(),
    buttons = [];
  const score = h('p', { role: 'status' });
  const board = h('div', { class: 'vault-grid' });
  const go = h('button', { class: 'btn primary', text: 'Leave without a bonus', onclick: () => launch(pairs === 8) });
  if (street) { go.disabled = true; go.textContent = 'Unlock the vault'; }
  let selected = -1,
    pairs = 0,
    turns = 0,
    hold;
  function count() {
    score.textContent = pairs + ' of 8 pairs · ' + (18 - turns) + ' turns left';
    if (pairs === 8 || turns === 18) {
      for (const b of buttons) b.disabled = true;
      score.textContent =
        pairs === 8 ? 'Vault open · Robot shield earned' : 'Vault closed · Try another round or fly out.';
      go.textContent = pairs === 8 ? 'Fly with shield' : 'Fly without shield';
      if (street) {
        go.disabled = pairs !== 8;
        go.textContent = pairs === 8 ? 'Start the run' : 'Vault closed';
        score.textContent = pairs === 8 ? 'Five tokens · 32 seconds · Head north on foot' : 'No turns left. Try a new board.';
      }
      go.focus();
    }
  }
  cards.forEach((symbol, i) => {
    const reveal = (show) => {
      b.disabled = show;
      b.textContent = show ? symbol : '?';
      b.setAttribute('aria-label', 'Tile ' + (i + 1) + (show ? ' · ' + symbol : ''));
    };
    const b = h('button', {
      class: 'btn',
      onclick: () => {
        if (hold || b.disabled) return;
        reveal(true);
        if (selected < 0) {
          selected = i;
          return;
        }
        const a = selected;
        selected = -1;
        turns++;
        if (cards[a] === symbol) {
          pairs++;
          count();
          return;
        }
        hold = setTimeout(() => {
          buttons[a].hideTile();
          reveal(false);
          hold = null;
          count();
        }, 680);
      },
    });
    b.hideTile = () => reveal(false);
    b.hideTile();
    buttons.push(b);
    board.append(b);
  });
  count();
  t.show(
    'Moonlight Bank',
    [
      h('p', { text: street ? 'Match all eight pairs in 18 turns, then race on foot down the sidewalk for $75.' : 'Match each pair in 18 turns. Clear the grid to start your getaway with a robot shield.' }),
      score,
      board,
      h(
        'div',
        { class: 'town-actions' },
        go,
        h('button', { class: 'btn', text: 'New board', onclick: () => bankBonus(t, launch, street) }),
        h('button', { class: 'btn', text: 'Close', onclick: () => t.close() })
      ),
    ],
    street ? 'Washington · Arcade heist' : 'Skyline getaway · Bonus heist'
  );
  t.stopPreview = () => clearTimeout(hold);
}
