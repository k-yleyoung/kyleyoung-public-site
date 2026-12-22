// The first AudioContext a page makes waits while the browser opens its audio service: 0.2 s on a quiet Mac, up to
// 0.8 s on a busy one. Later ones take a millisecond. Making (and closing) one before the game needs sound keeps that
// wait away from the first key press (audio.js unlock). Once per page.
let warmed = false;

export function warmAudio() {
  if (warmed) return;
  warmed = true;
  const Ctx = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!Ctx) return;
  try {
    new Ctx().close()?.catch?.(() => {});
  } catch {
    // no audio device: the game's own unlock copes as before
  }
}

/** True when this page's code came over the network, not from the browser cache: a first visit, bound by downloads. */
export function downloading(url) {
  const entry = globalThis.performance?.getEntriesByName?.(url)?.[0];
  return !!entry && entry.transferSize > 0;
}
