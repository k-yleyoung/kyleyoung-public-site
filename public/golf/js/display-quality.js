// Keep 3D rendering responsive on busy screens without changing the simulation or the HUD.
const PIXEL_LIMIT = { low: 3_686_400, medium: 5_529_600, high: 8_294_400 };
const SCALE = [1, 0.875, 0.75, 0.625];
const WINDOW_SECONDS = 1.25;
const MIN_RATIO = 0.72;

export class DisplayQuality {
  constructor(tier, presetRatio) {
    this.limit = PIXEL_LIMIT[tier] ?? PIXEL_LIMIT.medium;
    this.presetRatio = presetRatio;
    this.rung = 0;
    this.width = 1;
    this.height = 1;
    this.dpr = 1;
    this.recoveryWindows = 5;
    this.suspend();
  }

  get ceiling() {
    return Math.min(this.dpr, this.presetRatio, Math.sqrt(this.limit / (this.width * this.height)));
  }

  get ratio() {
    const limit = this.ceiling;
    return Math.floor(Math.min(limit, Math.max(MIN_RATIO, limit * SCALE[this.rung])) * 1000) / 1000;
  }

  resize(width, height, dpr) {
    const w = Math.max(1, width);
    const h = Math.max(1, height);
    const density = Math.max(0.5, dpr || 1);
    if (w !== this.width || h !== this.height || density !== this.dpr) this.suspend();
    this.width = w;
    this.height = h;
    this.dpr = density;
    return this.ratio;
  }

  suspend() {
    this.slowWindows = 0;
    this.goodWindows = 0;
    this.elapsed = 0;
    this.slow = 0;
    this.smooth = 0;
  }

  /** Return a new pixel ratio only when sustained frame times justify a change. */
  sample(seconds) {
    // A suspended tab or a debugger gap is not a performance sample.
    if (!(seconds > 0) || seconds > 0.2 || !Number.isFinite(seconds)) {
      this.suspend();
      return null;
    }
    this.elapsed += seconds;
    if (seconds > 0.0205) this.slow += seconds;
    if (seconds <= 0.0185) this.smooth += seconds;
    if (this.elapsed < WINDOW_SECONDS) return null;

    this.slowWindows = this.slow >= this.elapsed * 0.67 ? this.slowWindows + 1 : 0;
    this.goodWindows = this.smooth >= this.elapsed * 0.82 ? this.goodWindows + 1 : 0;
    this.elapsed = 0;
    this.slow = 0;
    this.smooth = 0;
    const previous = this.ratio;

    if (this.slowWindows >= 2 && this.rung < SCALE.length - 1) {
      this.rung++;
      // A recovery probe that falls back quickly should not resize every few seconds.
      if (this.probing) this.recoveryWindows = Math.min(16, this.recoveryWindows * 2);
      this.probing = false;
      this.suspend();
    } else if (this.goodWindows >= this.recoveryWindows) {
      if (this.rung > 0) {
        this.rung--;
        this.probing = true;
        this.suspend();
      } else {
        this.probing = false;
        this.recoveryWindows = 5;
      }
    }
    return this.ratio !== previous ? this.ratio : null;
  }
}
