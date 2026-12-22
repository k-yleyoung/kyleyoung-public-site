// The six things a player can do with their body to say something: wave, cheer, clap, dance, point, thumbs up.
// One Act per person; its `extra` is spread into the People description (people.js add) while it lasts.
import { EMOTES } from './together-wire.js';

export const EMOTE_LABELS = ['Wave', 'Cheer', 'Clap', 'Dance', 'Point', 'Thumbs up'];
const SECONDS = [2.2, 2.6, 2.8, 9, 2.4, 2.2];
const BEATS = 1.9; // a second
const mix = (a, b, w) => a + (b - a) * w;

const POSES = {
  cheer(p, w, t) {
    const pump = 0.16 * Math.sin(t * 11);
    arms(p, w, [2.75 + pump, -0.32, 0.3], [2.75 - pump, 0.32, 0.3]);
    p.headRx = mix(p.headRx, 0.14, w);
    p.torsoRx = mix(p.torsoRx, -0.07, w);
  },
  clap(p, w, t) {
    const shut = 0.5 + 0.5 * Math.sin(t * 19);
    arms(p, w, [0.98, 0.1 + 0.2 * shut, 1.12], [0.98, -0.1 - 0.2 * shut, 1.12]);
  },
  point(p, w) {
    arms(p, w, null, [1.52, 0.02, 0.04]);
    p.torsoRy = mix(p.torsoRy, 0.12, w);
  },
  thumbs(p, w, t) {
    arms(p, w, null, [1.02 + 0.05 * Math.sin(t * 5), 0.12, 1.02]);
    p.headRx = mix(p.headRx, -0.08 - 0.07 * Math.sin(t * 5), w);
  },
};

function arms(p, w, left, right) {
  if (left) { p.armL[0] = mix(p.armL[0], left[0], w); p.armL[1] = mix(p.armL[1], left[1], w); p.elbowL = mix(p.elbowL, left[2], w); }
  if (right) { p.armR[0] = mix(p.armR[0], right[0], w); p.armR[1] = mix(p.armR[1], right[1], w); p.elbowR = mix(p.elbowR, right[2], w); }
}

export class Act {
  constructor() {
    this.kind = -1;
    this.at = -Infinity;
    this.w = 0;
    this.t = 0;
    const pose = (p) => { if (this.w > 0) POSES[EMOTES[this.kind]]?.(p, this.w, this.t); };
    this.arms = { ringPose: pose };
    this.hand = { greeting: 0 };
    this.dance = { anim: 'dance', danceBeat: 0 };
  }

  start(kind, time) { this.kind = kind; this.at = time; }
  stop() { this.kind = -1; }

  /** What to add to the person's description at `time`, or null when nothing is going on. */
  extra(time, { still = false, moving = false, busy = false } = {}) {
    if (this.kind < 0) return null;
    const length = SECONDS[this.kind], t = time - this.at;
    const dancing = EMOTES[this.kind] === 'dance';
    if (t < 0 || t >= length || busy || (dancing && moving)) { this.kind = -1; this.w = 0; return null; }
    this.t = still ? 0 : t;
    this.w = Math.max(0, Math.min(1, t * 5, (length - t) * 3.5));
    if (dancing) { this.dance.danceBeat = still ? 0 : t * BEATS; return this.dance; }
    if (EMOTES[this.kind] === 'wave') { this.hand.greeting = this.w; return this.hand; }
    return this.arms;
  }
}
