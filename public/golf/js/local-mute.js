// Local-only: one switch that silences the whole game. Every sound is routed through a master gain.
let muted = globalThis.localStorage?.getItem('cta.mute') === '1';
const masters = new Map();
const connect = globalThis.AudioNode?.prototype.connect;
if (connect) AudioNode.prototype.connect = function (target, ...rest) {
  const ctx = this.context;
  if (target === ctx.destination) {
    let gain = masters.get(ctx);
    if (!gain) {
      gain = ctx.createGain(); gain.gain.value = muted ? 0 : 1;
      connect.call(gain, ctx.destination); masters.set(ctx, gain);
    }
    return connect.call(this, gain, ...rest);
  }
  return connect.call(this, target, ...rest);
};
if (globalThis.document) setInterval(() => { for (const m of document.querySelectorAll('audio,video')) m.muted = muted; }, 500);

export const isMuted = () => muted;
export function setMuted(on) {
  muted = on;
  localStorage.setItem('cta.mute', on ? '1' : '0');
  for (const gain of masters.values()) gain.gain.value = on ? 0 : 1;
}
