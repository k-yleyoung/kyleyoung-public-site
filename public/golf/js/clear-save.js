import { clearProgress, repairSave } from './cloud-save.js';
import { beginBrowserProgress, browserProgress, canSwitch, localPaymentPending, progressChanged, settledProgressStatus } from './progress-session.js';

const reset = document.getElementById('reset');
const confirmation = document.getElementById('confirm');
const cancel = document.getElementById('cancel');
const status = document.getElementById('result');
// Settings and device-only data. The progress itself is the online save's key list (cloud-save.js).
const SETTINGS = ['cta.comfort.v1', 'cta.phone.photos.v1', 'cta.chop.v1', 'cta.mute', 'cta.night', 'cta.footsteps', 'cta.paint', 'cta-landing-assist',
  'cta.armory.scope.v1', 'golf.hitEffects', 'golf.sound', 'golf.skipDrive', 'golf.name', 'golf.key', 'golf.quality'];
function confirmReset(show) {
  confirmation.hidden = !show;
  reset.hidden = show;
  (show ? cancel : reset).focus();
}
reset.disabled = true;
let clearing = false;
function changed() {
  reset.disabled = true;
  confirmation.hidden = true;
  if (!clearing) status.textContent = 'Save changed. Reload this page before clearing.';
}
addEventListener('storage', event => {
  const storage = browserProgress();
  if (event.storageArea === storage) progressChanged(storage, event.key);
});
beginBrowserProgress(changed).then(async state => {
  const storage = browserProgress();
  if (state === 'mismatch') {
    status.textContent = 'The save key does not match this game. Close all game tabs, then open the game to recover before clearing.';
  } else if (state === 'recovery' && localPaymentPending(storage)) {
    status.textContent = 'Close all game tabs, then open the game to recover the interrupted payment before clearing.';
  } else if (state === 'recovery' && canSwitch(storage)) {
    status.textContent = 'Close all game tabs, then open the game to recover the interrupted save before clearing.';
    try {
      if (await repairSave(storage)) status.textContent = 'Save recovered. Reload before clearing.';
    } catch { /* keep the manual retry */ }
  } else if (!storage || !canSwitch(storage)) {
    status.textContent = 'Clearing needs browser storage and Web Locks. Your save was left alone.';
  } else if (state === 'ready' && await settledProgressStatus(storage) === 'ready') reset.disabled = false;
  else changed();
});
reset.onclick = () => { status.textContent = 'Close older versions of the game before clearing.'; confirmReset(true); };
cancel.onclick = () => confirmReset(false);
document.getElementById('erase').onclick = async () => {
  if (clearing || reset.disabled || confirmation.hidden) return;
  clearing = true;
  reset.disabled = true;
  cancel.disabled = true;
  try {
    const storage = browserProgress();
    if (!storage || await clearProgress(storage, { forget: true })) {
      status.textContent = 'Could not clear the save. Close other tabs and reload to retry.';
      return;
    }
    for (const key of SETTINGS) storage.removeItem(key);
    for (const key of Object.keys(storage)) {
      if (/^cta\.[a-z-]+\.v1\.replay$/.test(key)) storage.removeItem(key);
    }
    for (const key of ['golf.seat', 'cta.armory.v1']) sessionStorage.removeItem(key);
    status.textContent = 'Game data cleared.';
  } catch { status.textContent = 'Could not finish clearing device settings. Allow browser storage and reload.'; }
  finally { confirmReset(false); }
};
