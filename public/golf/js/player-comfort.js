// Local, presentation-only settings. A recorded intent has already been scaled.
export const COMFORT_OPTIONS = {
  look: ['Look speed', { '.5':'50%', '.75':'75%', '1':'100%', '1.25':'125%', '1.5':'150%', '2':'200%' }],
  vertical: ['Look up and down', { normal:'Normal', inverted:'Inverted' }],
  motion: ['Camera motion', { system:'Follow device', reduce:'Reduced' }],
  run: ['Sprint on foot', { hold:'Sprint button', auto:'At full stride' }],
  bonus: ['Driving bonuses', { on:'Shown', off:'Off' }],
  aim: ['Aim help (controller and touch)', { on:'On', light:'Light', off:'Off' }],
  hand: ['Touch controls', { right:'Stick on the left', left:'Stick on the right' }],
  flight: ['Flying', { simple:'Simple', full:'Full control' }],
  pitch: ['Climb with', { up:'Stick forward', back:'Stick back' }],
};
export const COMFORT_DEFAULTS = Object.freeze({ look:'1', vertical:'normal', motion:'system', run:'hold', bonus:'on', aim:'on', hand:'right', flight:'simple', pitch:'up' });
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
    // At full stride the sprint control drops back to a jog, for crowds.
    intent.run = !intent.run;
  }
}

// Picture options (camera-feel.js). Unset means on, so they have no default and settings saved before stay valid.
COMFORT_OPTIONS.grain = ['Film grain', { on:'On', off:'Off' }];
COMFORT_OPTIONS.blur = ['Focus blur (aiming, selfies)', { on:'On', off:'Off' }];
// The controller's motors while driving (pad-rumble.js). Unset means on, as above.
COMFORT_OPTIONS.rumble = ['Controller vibration', { on:'On', off:'Off' }];
