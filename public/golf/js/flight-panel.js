// Moving instruments sit over a true first-person view of the world.
const tau = Math.PI * 2;
const ink = '#101619',
  ivory = '#e7dccc';
function disc(c, x, y, r, color) {
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, r, 0, tau);
  c.fill();
}
function bezel(c, x, y, scale, label, value, limit, unit) {
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
  disc(c, 1, 2, 49, '#060809');
  const chrome = c.createLinearGradient(0, -48, 0, 45);
  for (const [t, col] of [
    [0, '#a29f91'],
    [0.32, '#393d3e'],
    [0.7, '#171c1e'],
    [1, '#555755'],
  ])
    chrome.addColorStop(t, col);
  disc(c, 0, 0, 47, chrome);
  disc(c, 0, 0, 44, '#070b0e');
  disc(c, 0, 0, 40, '#192023');
  c.fillStyle = ivory;
  c.textAlign = 'center';
  c.font = 'bold 7px system-ui';
  c.fillText(label, 0, -12);
  c.font = '7px system-ui';
  c.fillText(unit, 0, 18);
  for (let i = 0; i <= 40; i++) {
    const a = (i / 40 - 0.5) * 5.08;
    c.save();
    c.rotate(a);
    c.fillRect(-0.54, -39, 1.08, i % 5 === 0 ? 6 : 3);
    c.restore();
    if (i % 5 === 0) c.fillText(String(Math.round((limit * i) / 40)), Math.sin(a) * 27, -Math.cos(a) * 27 + 2);
  }
  c.rotate((Math.min(1, value / limit) - 0.5) * 5.08);
  c.fillStyle = '#fff6e3';
  c.fillRect(-1, -34, 2, 44);
  disc(c, 0, 0, 4, '#d2a773');
  c.restore();
}
export function drawPanel(canvas, f, spec, night, still) {
  const w = canvas.clientWidth,
    h = canvas.clientHeight;
  if (!w || !h) return;
  const ratio = Math.min(devicePixelRatio, 1.7);
  if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) {
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
  }
  const c = canvas.getContext('2d');
  c.setTransform(ratio, 0, 0, ratio, 0, 0);
  c.clearRect(0, 0, w, h);
  const family = spec.id === 'sky';
  const scale = Math.min(h / 479, Math.max(w / 1000, h / 740)),
    b = h / scale,
    a = w / scale;
  c.translate(w / 2, h);
  c.scale(scale, scale);
  const gradient = (start, end, ...colors) => {
    const g = c.createLinearGradient(0, start, 0, end);
    colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v));
    return g;
  };
  if (family) {
    if (!still) {
      c.save();
      c.translate(37, -132);
      c.rotate(f.angle);
      c.globalAlpha = 0.124;
      for (let i = 0; i < 8; i++) {
        c.rotate(0.052);
        c.fillStyle = '#24333e';
        c.fillRect(-6, -142, 12, 284);
      }
      c.restore();
    }
    c.fillStyle = gradient(-177, -108, '#9aabaf', '#435263', '#293848');
    c.beginPath();
    c.ellipse(37, -116, 133, 56, 0, 0, tau);
    c.fill();
    c.fillStyle = gradient(-b, -b + 52, '#303335', '#c1b69e', '#736657');
    c.beginPath();
    c.roundRect(-a * 0.49, -b - 23, a * 0.41, 67, 16);
    c.fill();
    c.fillStyle = '#20262a';
    c.fillRect(a * 0.25, -b, 12, 52);
    disc(c, a * 0.25 + 6, 49 - b, 25, ink);
    disc(c, a * 0.25 + 6, 49 - b, 21, '#353d41');
    c.save();
    c.translate(a * 0.25 + 6, 49 - b);
    c.rotate(-f.heading);
    c.fillStyle = ivory;
    c.textAlign = 'center';
    c.font = 'bold 8px system-ui';
    for (const d of 'NESW') {
      c.fillText(d, 0, -10);
      c.rotate(tau / 4);
    }
    c.restore();
  }
  // Curved glare shield, side pillars and a raised radio stack.
  for (const s of [-1, 1]) {
    c.save();
    c.scale(s, 1);
    c.fillStyle = gradient(-b, 0, '#393d40', '#646664', ink);
    c.beginPath();
    c.moveTo(0.5 * a, -b);
    c.lineTo(0.42 * a, -b);
    c.lineTo(0.5 * a, -87);
    c.closePath();
    c.fill();
    c.restore();
  }
  c.beginPath();
  c.moveTo(-a, 0);
  c.quadraticCurveTo(-a * 0.43, -181, 0, -147);
  c.quadraticCurveTo(a * 0.43, -181, a, 0);
  c.closePath();
  c.fillStyle = gradient(-165, -23, '#74726d', '#373734', '#222322', '#141818');
  c.fill();
  c.strokeStyle = '#474640';
  c.lineWidth = 6;
  c.stroke();
  c.fillStyle = '#13181a';
  c.beginPath();
  c.roundRect(-115, -158, 230, 229, 18);
  c.fill();
  const max = spec.speed > 85 ? 400 : spec.speed > 60 ? 240 : 160;
  bezel(c, -58, -90, 1, 'SPEED', f.speed * 2.237, max, 'MPH');
  bezel(c, 57, -90, 1, 'ALTITUDE', f.altitude * 3.281, 2000, 'FEET');
  bezel(c, -164, -79, 0.92, 'HEADING', (360 + (f.heading * 180) / Math.PI) % 360, 360, 'DEG');
  bezel(c, 154, -75, 0.86, 'POWER', f.power * 100, 100, '%');
  for (let i = 0; i < 2; i++) {
    c.fillStyle = '#080908';
    c.fillRect(205, -101 + i * 37, 131, 34);
    c.fillStyle = '#e88d59';
    c.font = 'bold 13px monospace';
    c.textAlign = 'center';
    c.fillText(i ? 'CHT   01' : spec.name.toUpperCase().slice(0, 9), 271, -78 + i * 37);
    for (const x of [216, 325]) {
      disc(c, x, -84 + i * 37, 7, '#585952');
      disc(c, x, -84 + i * 37, 5, '#242622');
    }
  }
  c.save();
  c.translate(0, 8);
  c.rotate(still ? 0 : f.bank * 0.45);
  c.beginPath();
  c.moveTo(-70, -45);
  c.lineTo(-67, -15);
  c.lineTo(0, -3);
  c.lineTo(67, -15);
  c.lineTo(70, -45);
  c.lineCap = 'round';
  c.strokeStyle = '#060809';
  c.lineWidth = 19;
  c.stroke();
  c.strokeStyle = '#302f2b';
  c.lineWidth = 11;
  c.stroke();
  c.restore();
  if (night > 0.01) {
    c.fillStyle = 'rgba(7,15,25,' + night * 0.47 + ')';
    c.fillRect(-a, -144, a * 2, 144);
  }
}
