// Two timed inputs per repetition. A set always ends after six attempts, including misses.
export class PlatformSet {
  constructor() {
    this.phase = 'ready';
    this.results = [];
    this.clock = 0;
    this.score = 0;
    this.message = 'Start a six-rep set. Catch the moving marker when it reaches the gold band.';
  }
  get target() {
    const targets =
      this.phase === 'rack' ? [0.32, 0.7, 0.4, 0.64, 0.36, 0.58] : [0.68, 0.43, 0.73, 0.36, 0.62, 0.45];
    return targets[Math.min(5, this.results.length)];
  }
  get window() {
    return 0.18 - this.results.length * 0.009;
  }
  get position() {
    return (1 - Math.cos(this.clock * (2.4 + this.results.length * 0.18))) / 2;
  }
  points() {
    const error = Math.abs(this.position - this.target);
    return error > this.window ? 0 : Math.max(1, Math.round(50 * (1 - error / this.window)));
  }
  action() {
    if (this.phase === 'ready') {
      this.phase = 'lift';
      this.message = 'Lift as the marker enters the gold band.';
    } else if (this.phase === 'lift') {
      this.liftPoints = this.points();
      this.phase = 'rack';
      this.message = 'Now rack it in the new band.';
    } else if (this.phase === 'rack') {
      const rackPoints = this.points();
      const earned = this.liftPoints && rackPoints ? this.liftPoints + rackPoints : 0;
      this.results.push(earned);
      this.score += earned;
      this.done = this.results.length === 6;
      this.phase = this.done ? 'finished' : 'reset';
      this.wait = 0.48;
      this.message = this.done
        ? 'Set complete · ' + this.results.filter(Boolean).length + ' clean reps out of 6.'
        : earned
          ? 'Clean rep · +' + earned
          : 'Missed the band. Set up for the next rep.';
    }
  }
  step(dt) {
    if (this.phase === 'lift' || this.phase === 'rack') this.clock += dt;
    if (this.phase === 'reset' && (this.wait -= dt) <= 0) {
      this.phase = 'lift';
      this.clock = 0;
      this.message = 'Lift as the marker enters the gold band.';
    }
  }
}
