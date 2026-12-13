// Local-only: a north-up GPS for anything that flies, with a course to town or to the airport.
import { AIRPORT, REGION, photo } from './local-airport.js';

const PLACES = [{ name: 'TOWN', x: 160, z: 215 }, { name: 'AIRPORT', x: AIRPORT.x, z: AIRPORT.z }];

export class Gps {
  constructor() {
    this.to = 0;
    this.canvas = document.createElement('canvas');
    this.canvas.width = this.canvas.height = 260;
    this.canvas.style.cssText = 'position:fixed;right:16px;bottom:70px;width:260px;height:260px;z-index:1103;display:none;border:2px solid #fff;border-radius:12px;background:#10261d';
    document.body.append(this.canvas);
    addEventListener('keydown', e => { if (e.code === 'KeyT' && !e.repeat && this.canvas.style.display === 'block') this.to = 1 - this.to; });
  }

  hide() { this.canvas.style.display = 'none'; }

  draw(x, z, heading) {
    this.canvas.style.display = 'block';
    const g = this.canvas.getContext('2d'), goal = PLACES[this.to], away = Math.hypot(goal.x - x, goal.z - z);
    // Zoom so that you and where you are going both fit.
    const span = Math.max(1200, Math.min(7000, away * 2.3)), k = 260 / span;
    const at = (px, pz) => [130 + (px - x) * k, 130 + (pz - z) * k];
    g.fillStyle = '#10261d'; g.fillRect(0, 0, 260, 260);
    const image = photo();
    if (image.complete && image.width) {
      const [a, b] = at(REGION.minX, REGION.minZ), [c, d] = at(REGION.maxX, REGION.maxZ);
      g.drawImage(image, a, b, c - a, d - b);
    }
    const [gx, gy] = at(goal.x, goal.z);
    g.strokeStyle = '#ff2bd6'; g.lineWidth = 3; g.setLineDash([8, 6]);
    g.beginPath(); g.moveTo(130, 130); g.lineTo(gx, gy); g.stroke(); g.setLineDash([]);
    for (const p of PLACES) {
      const [px, py] = at(p.x, p.z);
      g.fillStyle = p === goal ? '#ff2bd6' : '#fff'; g.beginPath(); g.arc(px, py, 5, 0, 7); g.fill();
      g.font = '700 12px system-ui'; g.textAlign = 'center'; g.strokeStyle = '#000'; g.lineWidth = 3; g.strokeText(p.name, px, py - 9); g.fillText(p.name, px, py - 9);
    }
    g.save(); g.translate(130, 130); g.rotate(heading);
    g.fillStyle = '#ffd400'; g.strokeStyle = '#000'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(0, -13); g.lineTo(9, 10); g.lineTo(0, 5); g.lineTo(-9, 10); g.closePath(); g.fill(); g.stroke(); g.restore();
    const bearing = Math.atan2(goal.x - x, z - goal.z);
    const turn = Math.round(Math.atan2(Math.sin(bearing - heading), Math.cos(bearing - heading)) * 180 / Math.PI);
    g.fillStyle = '#000c'; g.fillRect(0, 0, 260, 40); g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = '700 13px ui-monospace,monospace';
    g.fillText(`${goal.name} ${(away / 1609).toFixed(1)} mi  (T to switch)`, 130, 16);
    g.fillText(Math.abs(turn) < 6 ? 'straight ahead' : `turn ${turn > 0 ? 'RIGHT' : 'LEFT'} ${Math.abs(turn)}°`, 130, 33);
  }
}
