const clamp = value => Math.max(0, Math.min(1, value));

/** Where the wipers are in their sweep, written by the windshield that draws them (cockpit-rain.js); -1 when parked. */
export const wipers = { sweep: -1 };

/** Which end of the stroke a blade passed between two frames: 'out' as it sets off, 'back' as it turns, 'park', or null. */
export function wiperBeat(before, now) {
  if (!(now >= 0)) return null;
  if (before < 0 || now < before) return 'out';
  for (const [at, beat] of [[0.38, 'back'], [0.76, 'park']]) if (before < at && now >= at) return beat;
  return null;
}

function layer(ctx, source, output, type, q) {
  const filter = ctx.createBiquadFilter();
  const level = ctx.createGain();
  filter.type = type;
  filter.Q.value = q;
  level.gain.value = 0;
  source.connect(filter).connect(level).connect(output);
  return { filter, level };
}

/** One seamless rain bed, with a second timbre for drops against a roof. */
export class RainAudio {
  constructor(ctx, output) {
    this.ctx = ctx;
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    this.air = layer(ctx, noise, output, 'lowpass', 0.35);
    this.roof = layer(ctx, noise, output, 'bandpass', 1.45);
    noise.start();
    this.rain = 0;
    this.cover = 0;
    this.next = 0;
  }

  update(intensity, shelter = 0) {
    const rain = clamp(intensity);
    const cover = clamp(shelter);
    const { currentTime: now } = this.ctx;
    if (rain === this.rain && cover === this.cover) return;
    if (rain > 0 && cover === this.cover && now < this.next) return;
    this.rain = rain;
    this.cover = cover;
    this.next = now + 0.055;
    const strength = rain * (0.65 + 0.35 * rain);
    this.air.filter.frequency.setTargetAtTime(3900 - cover * 3200, now, 0.14);
    this.air.level.gain.setTargetAtTime(strength * (0.205 - cover * 0.134), now, 0.16);
    this.roof.filter.frequency.setTargetAtTime(1060 - cover * 540, now, 0.14);
    this.roof.level.gain.setTargetAtTime(strength * cover * (0.16 - 0.105 * cover), now, 0.16);
  }
}
