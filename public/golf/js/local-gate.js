// Local-only: when Brett's additions (the Starship, the car park lift, the Twin Towers elevator, the Roadster's
// thrusters) step aside. They draw their own prompts above the HUD and read keys on the window, so without this
// gate they kept flying, falling and listening behind the City menu, the map and the phone.

/** The game is paused, or a menu, the city map, the players panel or a home account sheet is in front. */
export function menuOpen(roam) {
  return !!(roam?.paused || roam?.hud?.overlayOpen || roam?.socialOpen || roam?.homeAccountOpen || roam?.town?.atlas?.active);
}

/** A menu is open or the phone is out: hide prompts that would sit over it. */
export function screenBusy(roam) {
  return menuOpen(roam) || !!roam?.phone?.isOpen;
}

/** The key went to a text box or another control (typing a private key, a chat message, a name). */
export function typing(e) {
  const t = e?.target;
  return !!t?.closest?.('input, textarea, select, [contenteditable="true"], [contenteditable=""]');
}

/** Ignore this key press: a menu or the phone is up, or the player is typing. */
export function ignoreKey(roam, e) {
  return typing(e) || screenBusy(roam);
}

/** Show or hide an element only when it changes (these prompts are refreshed several times a second). */
export function show(el, on, display = 'block') {
  const want = on ? display : 'none';
  if (el && el.style.display !== want) el.style.display = want;
}

/**
 * An on-screen button for a finger. A key code in `press` counts as held in `keys` for as long as the button is; a
 * function runs once a tap.
 */
export function padButton(label, press, keys) {
  const b = document.createElement('button');
  b.type = 'button'; b.textContent = label;
  b.style.cssText = 'pointer-events:auto;height:56px;padding:0;border-radius:14px;border:2px solid #fff;background:#000a;color:#fff;font:700 15px system-ui;touch-action:none;user-select:none;-webkit-user-select:none';
  if (typeof press === 'function') {
    // On the way down: with other fingers on the screen a browser sends no click. A click without a finger is a keyboard's.
    b.onpointerdown = e => { e.preventDefault(); press(); };
    b.onclick = e => { if (!e?.detail) press(); };
  } else {
    b.onpointerdown = e => { e.preventDefault(); keys.add(press); b.setPointerCapture?.(e.pointerId); };
    b.onpointerup = b.onpointercancel = b.onlostpointercapture = () => keys.delete(press);
  }
  return b;
}
