import { TABLE, POCKETS } from './town-billiards.js';

const scale = 238,
  left = 82,
  top = 18;
export const tablePoint = (x, y) => [(x - left) / scale, (y - top) / scale];
export function drawTable(c, g) {
  c.fillStyle = '#182626';
  c.fillRect(0, 0, 640, 276);
  c.save();
  c.translate(left, top);
  c.scale(scale, scale);
  const rect = (x, y, w, h, color) => {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  };
  const line = (x, y, xx, yy, color, width) => {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(xx, yy);
    c.stroke();
  };
  const dot = (x, y, r, color) => {
    c.fillStyle = color;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  };
  rect(-0.054, -0.054, 2.108, 1.108, '#624535');
  rect(-0.019, -0.019, 2.038, 1.038, '#467c65');
  rect(0, 0, 2, 1, '#22644f');
  line(0.49, 0, 0.49, 1, '#55866b', 0.0025);
  for (let i = 1; i < 8; i++)
    if (i !== 4) for (const y of [-0.035, 1.035]) dot(i / 4, y, 0.005, '#e8d3a0');
  for (const [x, y] of POCKETS) {
    dot(x, y, TABLE.pocket + 0.009, '#ac9668');
    dot(x, y, TABLE.pocket, '#14211f');
  }
  const cue = g.balls[0];
  if (g.phase === 'aim') {
    const dx = Math.cos(g.angle),
      dy = Math.sin(g.angle);
    let distance = Math.min(
      Math.abs(dx) > 0.00001 ? ((dx > 0 ? 2 : 0) - cue.x) / dx : Infinity,
      Math.abs(dy) > 0.00001 ? ((dy > 0 ? 1 : 0) - cue.y) / dy : Infinity
    );
    for (const b of g.balls.slice(1))
      if (!b.sunk) {
        const bx = b.x - cue.x,
          by = b.y - cue.y,
          along = bx * dx + by * dy,
          across = bx * dy - by * dx;
        if (along > 0 && Math.abs(across) < 2 * TABLE.radius)
          distance = Math.min(distance, along - Math.sqrt((2 * TABLE.radius) ** 2 - across ** 2));
      }
    c.setLineDash([0.022, 0.019]);
    line(cue.x, cue.y, cue.x + dx * distance, cue.y + dy * distance, '#bfceb3', 0.004);
    c.setLineDash([]);
    line(cue.x - dx * 0.58, cue.y - dy * 0.58, cue.x - dx * 0.047, cue.y - dy * 0.047, '#dcbb84', 0.012);
    line(
      cue.x - dx * 0.065,
      cue.y - dy * 0.065,
      cue.x - dx * 0.043,
      cue.y - dy * 0.043,
      '#9ec0c5',
      0.014
    );
  }
  for (const b of g.balls)
    if (!b.sunk) {
      dot(b.x + 0.006, b.y + 0.009, TABLE.radius, '#164132');
      dot(b.x, b.y, TABLE.radius, ['#f3e9cd', '#dea536', '#2083ad', '#cf574b'][b.id]);
      dot(b.x - 0.007, b.y - 0.009, 0.005, '#fff3d6');
      if (b.id) {
        dot(b.x + 0.004, b.y + 0.002, 0.01, '#fff0d1');
        c.font = 'bold .016px sans-serif';
        c.textAlign = 'center';
        c.fillStyle = '#263334';
        c.fillText(String(b.id), b.x + 0.004, b.y + 0.008);
      }
    }
  c.restore();
}
