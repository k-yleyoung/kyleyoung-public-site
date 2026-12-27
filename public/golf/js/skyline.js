// Fictional cabinet game at the Fast Lane. Metres, seconds, one-button flight.
export const gates = [10, 15, 12, 7, 9, 14, 16, 11, 6, 10, 15, 12, 8, 6, 9, 5].map((y, i) => ({
  x: 16 + i * 13,
  y,
}));
export const FINISH = 228;
export class EscapeRun {
  constructor() {
    this.x = 0;
    this.y = 10;
    this.v = 0;
    this.elapsed = 0;
    this.collected = 0;
    this.next = 0;
    this.status = 'ready';
    this.shield = false;
  }
  step(dt, boost) {
    if (this.status === 'ready' && boost) this.status = 'flying';
    if (this.status !== 'flying' || !Number.isFinite(dt)) return;
    for (let left = Math.min(0.1, dt); left > 0; left -= 1 / 120) {
      const d = Math.min(left, 1 / 120);
      this.elapsed += d;
      this.x += 7.7 * d;
      // quick to stop, gentle to start: short taps hold a height, a long press throws it up
      const a = boost ? (this.v < 0 ? 34 : 15) : this.v > 0 ? -24 : -9;
      this.v = Math.max(-6, Math.min(7.5, this.v + a * d));
      this.y += this.v * d;
      if (this.y < 1.2 || this.y > 20) {
        this.y = Math.max(1.2, Math.min(20, this.y));
        this.v = 0;
      }
      const gate = gates[this.next];
      if (gate && this.x >= gate.x) {
        const gap = Math.abs(this.y - gate.y);
        if (gap < 1.8) {
          this.collected++;
          if (this.collected % 4 === 0) this.shield = true;
        } else if (gap > 4.6) {
          if (this.shield) this.shield = false;
          else {
            this.status = 'caught';
            break;
          }
        }
        this.next++;
      }
      if (this.x >= FINISH) {
        this.status = 'escaped';
        break;
      }
    }
  }
}
