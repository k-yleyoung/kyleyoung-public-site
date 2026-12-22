// Arriving far away: the developer's map, a cab ride that is skipped, the hospital, a race's start line. The screen goes
// dark for a moment while the streets there are built. Nothing is drawn meanwhile and the world waits: on a phone, two
// thirds of an arrival went into drawing the half-built town (4 to 7 s). Then the frames run again, still in the dark,
// until the graphics chip has the streets around the player, with cars and people on them.
const FAR = 120;       // m; a shorter hop stays in the light
const FULL_MS = 1500;  // after this what is still missing far away is built in the light, as anywhere on the way
const BUILD_MS = 5000; // ... and after this whatever is missing
const SETTLE_MS = 1500;

export class Arrival {
  constructor(roam) {
    this.roam = roam;
    this.phase = null; // 'build' | 'settle'
    this.since = this.until = 0;
    this.latest = null;
  }

  /** The player can't see where they are yet: nothing may hurt them, and no key or button counts. */
  get dark() { return !!this.phase && performance.now() < this.until; }

  /** The world waits, and no frame is drawn. */
  get building() { return this.phase === 'build' && this.dark; }

  // For worldview.js ready(): there is more to build than fits in a moment, `hop` metres from the last frame drawn.
  begin(hop) {
    if (this.phase || !(hop > FAR)) return;
    this.enter('build', BUILD_MS + 1000);
    this.roam.hud.setFadeText?.('');
    this.roam.hud.setFade(1);
  }

  /** Whether what is built will do, with something still missing: `near` says that it is far away. */
  enough(near) { return this.building && performance.now() - this.since > (near ? FULL_MS : BUILD_MS); }

  // ... and it is built.
  built() {
    if (!this.dark) return;
    this.enter('settle', SETTLE_MS);
    this.roam.systems?.arrived();
  }

  enter(phase, ms) { this.phase = phase; this.since = performance.now(); this.until = this.since + ms; }

  /** Resolves when the city around [x, z], where the player is already, can be looked at. */
  async to(x, z) {
    const { view } = this.roam;
    if (!view?.ready) return;
    const mine = this.latest = {};
    this.phase = null;
    try { await view.ready(x, z, 250, { cover: this }); } finally { if (this.latest === mine) this.phase = null; }
  }
}
