import { h } from './hud-roam.js';
import { arcadeAvailable, StarRun } from './retail.js';
import { ECONOMY } from './roam-economy.js';

// Original arcade art. All coordinates below are in the cabinet's 960 x 400 screen.
function paint(c, run, now, feedback) {
  const { shop, state, duration } = run;
  const idle = state === 'ready',
    orbit = shop.key === 'orbit';
  const x = (t) => 80 + t * 800;
  const rect = (x, y, w, h, colour) => {
    c.fillStyle = colour;
    c.fillRect(x, y, w, h);
  };
  const text = (label, x, y, size, colour, align = 'center') => {
    c.fillStyle = colour;
    c.textAlign = align;
    c.font = 'bold ' + size + 'px ui-monospace,monospace';
    c.fillText(label, x, y);
  };
  const star = (x, y, r, colour) => {
    c.fillStyle = colour;
    c.beginPath();
    for (let k = 0; k < 10; k++) {
      const a = (k * Math.PI) / 5 - Math.PI / 2,
        rad = k % 2 ? r * 0.49 : r;
      c.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
    }
    c.fill();
  };
  const cream = '#fff3d6',
    accent = shop.accent,
    night = '#0e1826';
  const sky = c.createLinearGradient(0, 0, 0, 380);
  sky.addColorStop(0, night);
  sky.addColorStop(0.54, shop.ink);
  sky.addColorStop(1, orbit ? '#e4896f' : '#71b8a5');
  rect(0, 0, 960, 400, sky);
  for (let i = 1; i < 83; i++) {
    const X = (i * 217) % 960,
      Y = (i * i * 107) % 286;
    if (i % 7 === 0) star(X, Y, 4, '#ffffff70');
    else rect(X, Y, 2, 2, '#ffffff84');
  }
  // Layered silhouettes of a fantasy night market with a water tower.
  c.fillStyle = orbit ? '#f2b063' : '#edd99f';
  c.beginPath();
  c.arc(orbit ? 212 : 760, 329, 83, 0, Math.PI * 2);
  c.fill();
  for (let j = 0; j < 2; j++) {
    for (let i = 0; i < 28; i++) {
      const X = i * 42 - 13 * j,
        Y = 274 + 48 * j + ((i * i * 17) % 64);
      rect(X, Y, 41, 400 - Y, j ? night : shop.ink);
      if (i % 5 === 3) rect(X + 10, Y - 15, 18, 16, j ? night : shop.ink);
      for (let r = 0; r < 3; r++)
        for (let l = 0; l < 3; l++)
          if ((i + r + l) % 3) rect(X + 6 + l * 11, Y + 8 + 13 * r, 5, 7, j ? '#ffda9a70' : '#ffc39050');
    }
  }
  const tower = orbit ? 744 : 241;
  for (let side of [-1, 1]) rect(tower + side * 19, 290, 5, 58, night);
  rect(tower - 27, 264, 57, 34, night);
  star(tower, 281, 10, accent);
  text(shop.game.toUpperCase(), 48, 58, 37, cream, 'left');
  text((idle ? duration : Math.max(0, run.end - now)).toFixed(1) + 's', 912, 58, 36, cream, 'right');
  for (let i = 0; i < shop.targets.length; i++) {
    const X = 480 + (i - (shop.targets.length - 1) / 2) * 48;
    star(X, 48, 19, i < run.hits ? accent : '#506076');
  }
  rect(46, 82, 868, 4, '#ffffff2e');
  rect(46, 82, 868 * (idle ? 1 : Math.max(0, (run.end - now) / duration)), 4, accent);
  const zone = idle ? shop.targets[0] : run.zone,
    width = idle ? 0.135 : run.width;
  const left = x(zone - width),
    right = x(zone + width);
  rect(56, 150, 848, 83, night);
  rect(80, 189, 800, 5, '#81919e');
  for (let i = 0; i <= 40; i++) rect(x(i / 40), i % 5 ? 183 : 174, 2, i % 5 ? 16 : 34, '#bec8cf95');
  rect(left, 142, right - left, 99, accent);
  rect(left + 7, 149, right - left - 14, 85, shop.ink);
  rect(left + 15, 157, right - left - 30, 69, accent + '42');
  text('HIT', x(zone), 130, 26, accent);
  const px = x(idle ? 0.21 : run.cursor);
  c.shadowColor = '#ffb737';
  c.shadowBlur = 21;
  star(px, 191, 36, '#fed462');
  c.shadowBlur = 0;
  star(px, 191, 17, '#fff3c7');
  rect(318, 305, 324, 50, night);
  text(feedback || 'MISSES  ' + run.misses + ' / 2', 480, 340, 29, feedback === 'MISS' ? '#ff907c' : cream);
}

export function openStarRun(town, inside, shop) {
  const r = town.r,
    wallet = town.wallet;
  wallet.refresh();
  const run = new StarRun(shop),
    now = () => performance.now() / 1000;
  const canvas = h('canvas', { role: 'img', width: 960, height: 400, 'aria-label': shop.game + ' star timing game' });
  const c = canvas.getContext('2d');
  const status = h('p', { role: 'status', class: 'tg-status' });
  const play = h('button', { type: 'button', class: 'btn primary', text: 'Start round', onclick: () => tap() });
  const quit = h('button', { type: 'button', class: 'btn', text: 'Leave', onclick: () => town.close() });
  town.show(
    shop.game,
    [
      canvas,
      status,
      h('div', { class: 'town-actions' }, play, quit),
      h('p', {
        class: 'town-hint',
        text: 'Tap Hit or press Space while the star is inside the box. Two misses or time out ends the round. Win or lose, the police are alerted.',
      }),
    ],
    shop.name + ' · Arcade store robbery',
  );
  const panel = town.panel;
  const live = () => panel === town.panel && panel.isConnected && !document.hidden && arcadeAvailable(town, inside);
  let raf,
    disposed = false,
    last = '',
    until = 0,
    timer;
  function available() {
    const ready = wallet.restockSeconds(),
      ok = live();
    play.disabled = !!ready || !ok;
    status.textContent = !ok
      ? 'Come back without a wanted level or active job.'
      : ready
        ? 'Register restocks in ' + ready + ' s'
        : 'Land ' + shop.targets.length + ' stars in ' + run.duration + ' seconds for $' + ECONOMY.payout + '.';
  }
  function tap() {
    if (!live() || disposed || play.disabled) return;
    const t = now();
    if (run.state === 'ready') {
      wallet.refresh();
      available();
      if (play.disabled) return;
      clearInterval(timer);
      play.textContent = 'Hit';
      status.textContent = 'Time your first hit.';
      run.start(t);
      frame();
    } else if (run.state === 'playing') {
      const result = run.tap(t);
      if (result) {
        last = result === 'hit' ? 'GOT IT' : 'MISS';
        until = t + 0.42;
        status.textContent = run.hits + ' of ' + shop.targets.length + ' stars · ' + run.misses + ' of 2 misses';
        if (result === 'hit') r.sfx('pickup', 0.45);
      }
    }
  }
  function frame() {
    if (disposed) return;
    if (!live()) {
      if (panel === town.panel) town.close();
      return;
    }
    const t = now();
    run.sample(t);
    paint(c, run, t, t < until ? last : '');
    if (run.state === 'playing') raf = requestAnimationFrame(frame);
    else void finish();
  }
  async function finish() {
    play.disabled = true;
    status.textContent = 'Round complete';
    const won = run.state === 'won';
    try {
      const result = won ? await wallet.claimRegister(live) : null;
      if (disposed || panel !== town.panel) return;
      town.hud.setCash(wallet.cash);
      if (won && result.status !== 'claimed') {
        town.close();
        town.hud.toast(result.status === 'restocking' ? 'Register restocks in ' + result.seconds + ' s' : 'Round canceled');
        return;
      }
      r.reportHeat('register');
      town.close();
      town.hud.toast((won ? 'All stars · +$' + result.earned : 'Round lost') + ' · Police alerted', won ? 'good' : 'bad');
    } catch {
      if (!disposed) {
        town.close();
        town.hud.toast('Register unavailable', 'bad');
      }
    }
  }
  panel.addEventListener('keydown', (e) => {
    if (e.code === 'Space' && run.state === 'playing') {
      e.preventDefault();
      if (!e.repeat) tap();
    }
    if (e.repeat && e.code === 'Enter') e.preventDefault();
  });
  canvas.addEventListener('click', () => {
    if (run.state === 'playing') tap();
  });
  town.stopPreview = () => {
    disposed = true;
    cancelAnimationFrame(raf);
    clearInterval(timer);
  };
  timer = setInterval(available, 500);
  available();
  paint(c, run, now(), 'READY');
}
