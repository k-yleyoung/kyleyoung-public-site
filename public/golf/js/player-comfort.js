// Local, presentation-only settings. A recorded intent has already been scaled.
export const COMFORT_OPTIONS = {
  look: ['Look speed', { '.5':'50%', '.75':'75%', '1':'100%', '1.25':'125%', '1.5':'150%', '2':'200%' }],
  vertical: ['Look up and down', { normal:'Normal', inverted:'Inverted' }],
  motion: ['Camera motion', { system:'Follow device', reduce:'Reduced' }],
  run: ['Run on foot', { hold:'Hold Run', auto:'At full stride' }],
};
export const COMFORT_DEFAULTS = Object.freeze({ look:'1', vertical:'normal', motion:'system', run:'hold' });
const key = 'cta.comfort.v1';

export function comfortSettings(values) {
  const out = {...COMFORT_DEFAULTS};
  for (const [k,[,options]] of Object.entries(COMFORT_OPTIONS)) {
    if (typeof values?.[k]==='string' && Object.hasOwn(options,values[k])) out[k]=values[k];
  }
  return out;
}
export function readComfort() {
  try { return comfortSettings(JSON.parse(globalThis.localStorage?.getItem(key) ?? 'null')); }
  catch { return comfortSettings(); }
}
export function saveComfort(values) {
  try { if (globalThis.localStorage) {
    globalThis.localStorage.setItem(key,JSON.stringify(comfortSettings(values)));
    return true;
  } } catch { /* Private browser session. */ }
  return false;
}

export function tuneMovement(intent, mode, settings) {
  if (mode === 'golf') return;
  intent.lookX *= Number(settings.look);
  intent.lookY *= settings.vertical === 'inverted' ? -Number(settings.look) : Number(settings.look);
  if (settings.run === 'auto' && mode === 'foot' && Math.hypot(intent.strafe,intent.forward) >= .95) {
    // With auto-run, the normal run control allows fine walking in crowds.
    intent.run = !intent.run;
  }
}
