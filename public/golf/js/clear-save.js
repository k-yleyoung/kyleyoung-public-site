import { CODE_KEY, RETIRED_KEYS, clearProgress } from './cloud-save.js';

const reset = document.getElementById('reset');
const confirmation = document.getElementById('confirm');
const cancel = document.getElementById('cancel');
const status = document.getElementById('result');
// Settings and device-only data. The progress itself is the online save's key list (cloud-save.js).
const SETTINGS = ['cta.comfort.v1', 'cta.phone.photos.v1', 'cta.chop.v1', 'cta.mute', 'cta.night', 'cta.footsteps', 'cta.paint', 'cta-landing-assist',
  'golf.hitEffects', 'golf.sound', 'golf.skipDrive', 'golf.name', 'golf.key', 'golf.quality'];
function confirmReset(show) {
  confirmation.hidden = !show;
  reset.hidden = show;
  (show ? cancel : reset).focus();
}
reset.onclick = () => { status.textContent = ''; confirmReset(true); };
cancel.onclick = () => confirmReset(false);
document.getElementById('erase').onclick = () => {
  try {
    clearProgress(localStorage); // money, homes, cars, looks, phone, stocks, unlocks, records (and retired keys)
    for (const key of [...SETTINGS, ...RETIRED_KEYS]) localStorage.removeItem(key);
    // This browser forgets its private key, so the online copy is not overwritten by a fresh start; the key still opens it.
    localStorage.removeItem(CODE_KEY);
    for (const key of Object.keys(localStorage)) {
      if (/^cta\.[a-z-]+\.v1\.replay$/.test(key)) localStorage.removeItem(key);
    }
    for (const key of ['golf.seat', 'cta.armory.v1']) sessionStorage.removeItem(key);
    status.textContent = 'Game data cleared.';
  } catch { status.textContent = 'Browser storage is unavailable. Your browser’s site-data controls can clear it.'; }
  confirmReset(false);
};
