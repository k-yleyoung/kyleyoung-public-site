import { h } from './hud-roam.js';
import { drawHoops, shotAimAtPixel } from './town-hoops-view.js';
import { drawPlatform } from './town-platform-view.js';
import { drawTable, tablePoint } from './town-billiards-view.js';
import { GAME_NAMES, makeTownGame, PINS } from './town-games.js';

const W = 640,
  H = 276;
const button = (text, onclick) => h('button', { class: 'btn', type: 'button', text, onclick });
function polygon(c, color, points) {
  c.fillStyle = color;
  c.beginPath();
  points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath();
  c.fill();
}
function ellipse(c, x, y, rx, ry, color) {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  c.fill();
}
function line(c, color, width, x, y, xx, yy) {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(xx, yy);
  c.stroke();
}
function lane(c, g) {
  const depth = (y) => 1 / (1 + y * 2.4);
  const pos = (x, y) => [320 + x * 220 * depth(y), 20 + 240 * depth(y)];
  c.fillStyle = '#17232d';
  c.fillRect(0, 0, W, H);
  polygon(c, '#455263', [pos(-1.27, 0), pos(-1.27, 1.11), pos(1.27, 1.11), pos(1.27, 0)]);
  for (let i = 0; i < 18; i++) {
    const left = -1.05 + (i * 2.1) / 18,
      right = left + 2.1 / 18;
    polygon(c, ['#cc965d', '#dca76d', '#e2b47d'][i % 3], [
      pos(left, 0),
      pos(left, 1.06),
      pos(right, 1.06),
      pos(right, 0),
    ]);
  }
  for (const x of [-0.6, -0.3, 0, 0.3, 0.6]) {
    const [a, b] = pos(x, 0.23 - Math.abs(x) * 0.1);
    polygon(c, '#845c3c', [
      [a - 3, b + 5],
      [a, b - 2],
      [a + 3, b + 5],
    ]);
  }
  const [mx, my] = pos(g.aim * 0.48, 0.015);
  if (g.phase === 'aim') {
    line(c, '#ddffff', 2, mx, my, ...pos(g.aim * 0.85, 0.27));
  }
  for (let i = PINS.length - 1; i >= 0; i--) {
    const [x, y] = pos(PINS[i].x, PINS[i].y);
    if (!g.standing[i]) {
      ellipse(c, x + 5, y + 1, 6, 2, '#a38059');
      continue;
    }
    ellipse(c, x, y + 1, 5, 2, '#977450');
    ellipse(c, x, y - 5, 4.2, 7, '#fff8dd');
    ellipse(c, x, y - 12, 2.5, 5, '#efeade');
    ellipse(c, x, y - 12, 2.55, 1.2, '#ac4547');
    ellipse(c, x, y - 16, 3, 3, '#fff8dd');
  }
  if (g.phase === 'aim' || g.phase === 'rolling') {
    const t = g.phase === 'aim' ? 0 : g.travel,
      [x, y] = pos(g.phase === 'aim' ? g.aim * 0.48 : g.x, t);
    const size = 13 * depth(t);
    ellipse(c, x, y - 2, size * 1.15, size * 0.34, '#936f52');
    ellipse(c, x, y - size, size, size, '#204b66');
    ellipse(c, x - size * 0.26, y - size * 1.35, size * 0.27, size * 0.21, '#76b9c6');
  }
  c.fillStyle = '#203341';
  c.fillRect(16, 20, 130, 12);
  c.fillStyle = '#69d8bf';
  c.fillRect(18, 22, 126 * g.power, 8);
  c.fillStyle = '#d7e5df';
  c.font = '12px system-ui';
  c.fillText('RELEASE POWER', 16, 15);
}
function river(c, g) {
  c.fillStyle = '#173f50';
  c.fillRect(0, 0, W, H);
  const bank = (y) => 52 + 16 * Math.sin(y * 0.013 + g.time * 0.7);
  for (let y = 0; y < H; y += 4) {
    const k = bank(y);
    c.fillStyle = '#516d4f';
    c.fillRect(0, y, k, 5);
    c.fillRect(W - k, y, k, 5);
  }
  for (let i = 0; i < 25; i++) {
    const x = 75 + ((i * 97) % 490),
      y = (i * 51 + g.time * 33) % H;
    line(c, '#376273', 2, x, y, x + 13, y);
  }
  const X = (n) => W / 2 + n * 242;
  for (const gate of g.gates) {
    const y = gate.y * H;
    for (const side of [-1, 1]) {
      const x = X(gate.center + side * 0.34);
      ellipse(c, x, y + 3, 8, 3, '#102f43');
      polygon(c, side < 0 ? '#f08a62' : '#91d39c', [
        [x - 6, y + 2],
        [x, y - 10],
        [x + 6, y + 2],
      ]);
    }
    if (!gate.passed) {
      const x = X(gate.center);
      c.fillStyle = '#f3c65d';
      c.fillRect(x - 6, y - 7, 12, 12);
      line(c, '#9b672c', 2, x - 5, y - 5, x + 4, y + 1);
    }
  }
  const x = X(g.boat),
    y = 0.81 * H;
  polygon(c, '#81b4bd', [
    [x - 7, y + 10],
    [x - 15, y + 30],
    [x, y + 17],
    [x + 15, y + 30],
    [x + 7, y + 10],
  ]);
  polygon(c, '#e4c98d', [
    [x, y - 19],
    [x + 10, y - 1],
    [x + 7, y + 15],
    [x - 7, y + 15],
    [x - 10, y - 1],
  ]);
  c.fillStyle = '#9b503c';
  c.fillRect(x - 5, y, 10, 9);
}
const TILE = 72,
  LEFT = (W - 4 * TILE) / 2,
  TOP = 29;
function signal(c, g) {
  c.fillStyle = '#18262b';
  c.fillRect(0, 0, W, H);
  const { lit } = g.trace(),
    directions = [
      [0, -1],
      [1, 0],
      [0, 1],
      [-1, 0],
    ];
  for (let i = 0; i < 12; i++) {
    const x = LEFT + (i % 4) * TILE,
      y = TOP + Math.floor(i / 4) * TILE;
    c.fillStyle = i === g.cursor ? '#3c575c' : '#2a3e43';
    c.fillRect(x + 2, y + 2, TILE - 4, TILE - 4);
    for (let d = 0; d < 4; d++)
      if (g.tiles[i] & (1 << d)) {
        const xx = x + TILE / 2,
          yy = y + TILE / 2,
          [dx, dy] = directions[d];
        line(
          c,
          lit.has(i) ? '#f2c566' : '#a1b3a9',
          6,
          xx,
          yy,
          xx + (dx * TILE) / 2,
          yy + (dy * TILE) / 2
        );
      }
    ellipse(c, x + TILE / 2, y + TILE / 2, 5, 5, lit.has(i) ? '#f8da90' : '#b1c2ba');
    if (i === g.cursor) {
      c.strokeStyle = '#80ddc8';
      c.lineWidth = 2;
      c.strokeRect(x + 4, y + 4, TILE - 8, TILE - 8);
    }
  }
  c.font = 'bold 14px system-ui';
  c.fillStyle = '#eccb76';
  c.textAlign = 'right';
  c.fillText('IN  →', LEFT - 8, TOP + Math.floor(g.start / 4) * TILE + 42);
  c.textAlign = 'left';
  c.fillText('→  OUT', LEFT + 4 * TILE + 8, TOP + Math.floor(g.end / 4) * TILE + 42);
}

export class TownGameView {
  constructor(hud, key, best, onFinish, onClose, { venueName, sound } = {}) {
    this.sound = sound;
    this.key = key;
    this.game = makeTownGame(key);
    this.onFinish = onFinish;
    this.onClose = async () => {
      if (this.saving) await this.saving;
      if (this.panel.isConnected) onClose();
    };
    this.best = best;
    this.held = new Set();
    this.touchDir = 0;
    this.keys = new AbortController();
    this.canvas = h('canvas', {
      width: W,
      height: H,
      'aria-label': GAME_NAMES[key] + ' playfield',
      tabindex: '0',
    });
    this.ctx = this.canvas.getContext('2d');
    this.info = h('p', { class: 'tg-status', role: 'status' });
    this.score = h('div', { class: 'tg-score' });
    this.card = h('div', { class: 'tg-card' });
    this.primary = button(this.actionText(), () => this.activate());
    this.primary.classList.add('primary');
    const controls = h('div', { class: 'tg-controls' });
    if (['bowling','river','pool','hoops'].includes(key)) {
      for (const [name, dir] of [
        ['Left', -1],
        ['Right', 1],
      ]) {
        const b = button(name, () => {
          if (key === 'hoops') this.game.aimAt(this.game.aim + dir * 0.12);
          if (key === 'bowling') this.game.shift(dir);
          if (key === 'pool') this.game.turn(dir * 0.014);
        });
        b.addEventListener('pointerdown', (e) => {
          b.setPointerCapture(e.pointerId);
          this.touchDir = dir;
        });
        for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture'])
          b.addEventListener(ev, () => {
            this.touchDir = 0;
          });
        controls.append(b);
      }
    }
    if (key === 'pool') {
      controls.append(
        button('Less power', () => {
          this.game.strength(-0.1);
          this.draw();
        }),
        button('More power', () => {
          this.game.strength(0.1);
          this.draw();
        })
      );
      this.playerMode = button('Two players', () => {
        this.game.setPlayers(this.game.players === 1 ? 2 : 1);
        this.draw();
      });
      controls.append(this.playerMode);
    }
    controls.append(this.primary, button('Leave game', this.onClose));
    const hint = document.body.classList.contains('touch') ? {
      hoops: 'Tap the rim to aim, or adjust with Left and Right. Tap Shoot when power enters the gold band. Take two shots from each of five spots.',
      lift: 'Tap the button to lift and again to rack. Land both in the gold band to score the rep.',
      pool: 'Tap the table to aim, or turn with Left and Right. Set the power, then tap Shoot. A scratch adds a stroke.',
      signal: 'Tap a tile to turn it.',
      bowling: 'Aim with Left and Right, then tap Roll.',
    }[key] ?? 'Hold Left or Right to steer.' :
      key === 'hoops' ? 'Tap the rim to aim, or adjust with left and right. Shoot with Space, A or the button when power enters the gold band. Take two shots from each of five spots.' : key === 'lift' ? 'Use Space, A or the on-screen button to lift and rack. Land both in the gold band to score the rep.' : key === 'pool'
        ? 'Tap the table to aim, or turn with left / right. Up / down changes power. Shoot with Space or A. A scratch adds a stroke.'
        : key === 'signal'
          ? 'Tap a tile to turn it, or use arrows / D-pad and Space / A.'
          : key === 'bowling'
            ? 'Aim left or right. Press Space / A or Roll to release.'
            : 'Hold left or right, use the stick, or hold the steering buttons.';
    this.panel = h(
      'section',
      { class: 'town-panel town-game', role: 'dialog', 'aria-label': GAME_NAMES[key] },
      h(
        'div',
        { class: 'tg-heading' },
        h(
          'div',
          {},
          h('p', { class: 'eyebrow', text: venueName ?? (key === 'lift' ? 'Foresight Fitness' : 'The Fast Lane') }),
          h('h1', { class: 'title small', text: GAME_NAMES[key] })
        ),
        this.score
      ),
      this.canvas,
      this.card,
      this.info,
      controls,
      h('p', { class: 'town-hint', text: hint })
    );
    hud.open(this.panel);
    this.canvas.focus({ preventScroll: true });
    this.canvas.addEventListener('click', (e) => {
      if (key === 'hoops') {
        const bounds = this.canvas.getBoundingClientRect();
        this.game.aimAt(shotAimAtPixel((e.clientX - bounds.left) * W / bounds.width));
        this.draw();
        return;
      }
      if (key === 'pool') {
        const bounds = this.canvas.getBoundingClientRect();
        this.game.aimAt(
          ...tablePoint(
            ((e.clientX - bounds.left) * W) / bounds.width,
            ((e.clientY - bounds.top) * H) / bounds.height
          )
        );
        this.draw();
        return;
      }
      if (key !== 'signal' || this.game.phase !== 'switching') return;
      const bounds = this.canvas.getBoundingClientRect(),
        x = Math.floor((((e.clientX - bounds.left) * W) / bounds.width - LEFT) / TILE),
        y = Math.floor((((e.clientY - bounds.top) * H) / bounds.height - TOP) / TILE);
      if (x >= 0 && x < 4 && y >= 0 && y < 3) {
        this.game.action(y * 4 + x);
        this.draw();
      }
    });
    for (const type of ['keydown', 'keyup'])
      window.addEventListener(type, (e) => this.keyEvent(e), {
        capture: true,
        signal: this.keys.signal,
      });
    window.addEventListener(
      'blur',
      () => {
        this.held.clear();
        this.touchDir = 0;
      },
      { signal: this.keys.signal }
    );
    this.draw();
  }
  actionText() {
    const g = this.game;
    if (g.done) return 'Play again';
    if (this.key === 'lift') return ({ready:'Start set',lift:'Lift',rack:'Rack',reset:'Next rep'})[g.phase];
    if (this.key === 'hoops') return g.phase === 'flight' ? 'Shot in flight' : 'Shoot';
    if (this.key === 'bowling') return 'Roll';
    if (this.key === 'pool') return g.phase === 'change' ? 'Start second rack' : 'Shoot';
    if (this.key === 'signal') return g.phase === 'cleared' ? 'Next dispatch' : 'Turn tile';
    return g.phase === 'ready' ? 'Launch boat' : 'Underway';
  }
  activate() {
    if (this.saving) return;
    if (this.game.done) {
      const players = this.game.players;
      this.game = makeTownGame(this.key);
      if (this.key === 'pool') this.game.setPlayers(players);
      this.reported = false;
    } else this.game.action();
    this.draw();
  }
  keyEvent(e) {
    const controls = {
      ArrowLeft: 'left',
      KeyA: 'left',
      ArrowRight: 'right',
      KeyD: 'right',
      ArrowUp: 'up',
      KeyW: 'up',
      ArrowDown: 'down',
      KeyS: 'down',
      Space: 'action',
      Enter: 'action',
      Escape: 'close',
    };
    const k = controls[e.code];
    if (!k) return;
    if (k === 'action' && e.target.closest?.('button')) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.type === 'keyup') {
      this.held.delete(k);
      return;
    }
    this.held.add(k);
    if (e.repeat && this.key !== 'bowling') return;
    if (k === 'close') {
      this.onClose();
      return;
    }
    if (k === 'action' && !e.repeat) this.activate();
    else this.direction(k);
  }
  direction(k) {
    const dx = Number(k === 'right') - Number(k === 'left'),
      dy = Number(k === 'down') - Number(k === 'up');
    if (this.key === 'hoops' && dx) this.game.aimAt(this.game.aim + dx * 0.12);
    if (this.key === 'bowling' && dx) this.game.shift(dx);
    if (this.key === 'signal' && (dx || dy)) this.game.move(dx, dy);
    if (this.key === 'pool') {
      this.game.turn(dx * 0.014);
      this.game.strength(-dy * 0.1);
    }
  }
  tick(dt, pad, edges) {
    if (edges.has('b') || edges.has('start')) {
      this.onClose();
      return;
    }
    for (const d of ['left', 'right', 'up', 'down']) if (edges.has(d)) this.direction(d);
    if (edges.has('a')) this.activate();
    const dir =
      this.touchDir ||
      Number(this.held.has('right')) - Number(this.held.has('left')) ||
      Number(!!pad?.right) - Number(!!pad?.left) ||
      pad?.lx ||
      0;
    const g = this.game;
    if (this.key === 'pool') g.turn(dir * Math.min(dt, 0.12) * 0.88);
    const previousResult = g.result;
    const wasAirborne = this.key === 'hoops' && g.phase === 'flight' && g.elapsed < g.landTime;
    for (let left = Math.min(Math.max(dt, 0), 0.15); left > 0; left -= 1 / 60)
      g.step(Math.min(left, 1 / 60), dir);
    if (this.key === 'hoops' && !document.hidden) {
      if (!previousResult && g.result && g.made) this.sound?.noise(.16, {freq:2600, q:.65, gain:.32, attack:.024});
      if (!previousResult && g.result === 'Off the rim.') this.sound?.tone(510,.12,{type:'triangle',gain:.17,slide:-95});
      if (wasAirborne && g.elapsed >= g.landTime) this.sound?.tone(140,.09,{gain:.33,slide:-72});
    }
    this.draw();
  }
  draw() {
    const g = this.game;
    if (g.done && !this.reported) {
      this.reported = true;
      this.best = Math.max(this.best, g.score);
      this.saving = Promise.resolve(this.onFinish(this.key, g.score))
        .catch(() => {
          g.message = 'Score could not be saved.';
        })
        .finally(() => {
          this.saving = null;
          if (this.panel.isConnected) this.draw();
        });
    }
    ({ bowling: lane, river, signal, pool: drawTable, lift: drawPlatform, hoops: drawHoops })[this.key](this.ctx, g);
    if (this.playerMode) {
      this.playerMode.disabled = g.phase !== 'aim' || !!g.strokes || !!g.player;
      this.playerMode.textContent = g.players === 1 ? 'Two players' : 'Switch to solo';
    }
    const scoreboard =
      this.key === 'hoops' ? 'Shot ' + Math.min(10, g.shots.length + 1) + '/10 · ' + g.score + (g.score === 1 ? ' basket' : ' baskets') : this.key === 'lift' ? 'Rep ' + Math.min(g.results.length + 1, 6) + '/6 · ' + g.score + ' pts' : this.key === 'pool'
        ? (g.players === 2 ? 'Player ' + (g.player + 1) + ' · ' : '') +
          g.strokes +
          ' strokes · ' +
          Math.round(g.power * 100) +
          '% power'
        : this.key === 'bowling'
          ? 'Frame ' + g.card.frames.length + '/10'
          : this.key === 'river'
            ? Math.max(0, 45 - Math.floor(g.time)) + 's · Hull ' + g.hull + ' · ' + g.score + ' pts'
            : 'Yard ' + (g.level + 1) + '/3 · ' + g.moves + ' turns · ' + g.score + ' pts';
    const status = scoreboard + '  |  Best ' + this.best;
    if (this.score.textContent !== status) this.score.textContent = status;
    if (this.info.textContent !== g.message) this.info.textContent = g.message;
    const action = this.actionText();
    if (this.primary.textContent !== action) this.primary.textContent = action;
    this.primary.disabled =
      !!this.saving ||
      (this.key === 'bowling' && ['rolling', 'reset'].includes(g.phase)) ||
      (this.key === 'river' && g.phase === 'running') ||
      (this.key === 'lift' && g.phase === 'reset') ||
      (this.key === 'hoops' && g.phase === 'flight') ||
      (this.key === 'pool' && g.phase === 'rolling');
    if (this.key === 'bowling') {
      const signature = g.card.frames.map((f) => f.join(',')).join('|');
      if (this.signature !== signature) {
        this.signature = signature;
        const totals = g.card.totals();
        this.card.replaceChildren(
          ...Array.from({ length: 10 }, (_, i) =>
            h(
              'div',
              { 'aria-label': 'Frame ' + (i + 1) },
              h('small', { text: String(i + 1) }),
              h('b', { text: g.card.marks(g.card.frames[i] ?? [], i) || '·' }),
              h('span', { text: String(totals[i] ?? ' ') })
            )
          )
        );
      }
    }
  }
  dispose() {
    this.keys.abort();
    this.held.clear();
  }
}
