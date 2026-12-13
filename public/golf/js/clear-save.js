const reset = document.getElementById('reset');
const confirmation = document.getElementById('confirm');
const cancel = document.getElementById('cancel');
const status = document.getElementById('result');
function confirmReset(show) {
  confirmation.hidden = !show;
  reset.hidden = show;
  (show ? cancel : reset).focus();
}
reset.onclick = () => { status.textContent = ''; confirmReset(true); };
cancel.onclick = () => confirmReset(false);
document.getElementById('erase').onclick = () => {
  try {
    for (const key of ['cta.comfort.v1', 'cta.localFavorites.v1', 'cta.pawn-paint.v1', 'cta.appearance.v1', 'cta.wardrobe.v1', 'cta.shop-hangers.v1', 'cta.wallet.v1', 'cta.homes.v1', 'cta.vehicles.v1', 'cta.first-tee-favor.v1', 'golf.hitEffects', 'golf.sound', 'golf.skipDrive', 'golf.name', 'golf.key', 'golf.quality']) localStorage.removeItem(key);
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith('cta.postcard.v1.')) localStorage.removeItem(key);
    }
    for (const id of ['park-lane-circuit', 'polk-street-loop', 'lakeview-grand-prix']) {
      const key = `cta.${id}.v1`;
      localStorage.removeItem(key);
      localStorage.removeItem(key + '.replay');
    }
    for (const key of ['golf.seat', 'cta.armory.v1']) sessionStorage.removeItem(key);
    status.textContent = 'Game data cleared.';
  } catch { status.textContent = 'Browser storage is unavailable. Your browser’s site-data controls can clear it.'; }
  confirmReset(false);
};
