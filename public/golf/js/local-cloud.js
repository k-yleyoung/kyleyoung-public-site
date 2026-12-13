// Saves money, stocks, guns, homes and liked stations online, so they follow you to another browser.
const meta = globalThis.document?.querySelector?.('meta[name="golf-save"]')?.content;
export const SAVE_API = (meta || '').replace(/\/$/, '');
const KEYS = ['cta.name', 'cta.wallet.v1', 'cta.portfolio.v1', 'cta.arsenal.v1', 'cta.bank.v1', 'cta.homes.v1', 'cta.stations.v1', 'cta.paint', 'cta.night', 'cta.mute'];
const CODE = 'cta.save.code';
const snapshot = () => Object.fromEntries(KEYS.flatMap(k => { const v = localStorage.getItem(k); return v === null ? [] : [[k, v]]; }));
let last = '', busy = false, stopped = false;

async function call(code, body) {
  const res = await fetch(`${SAVE_API}/save${code ? '?code=' + code : ''}`, body ? { method: 'PUT', body, keepalive: true } : {});
  if (!res.ok) throw new Error('save ' + res.status);
  return res.json();
}
function apply(code, data) {
  stopped = true; // the reload must not upload the old values over the ones just loaded
  for (const k of KEYS) if (typeof data[k] === 'string') localStorage.setItem(k, data[k]); else localStorage.removeItem(k);
  localStorage.setItem(CODE, code);
  location.reload();
}
async function push() {
  const body = JSON.stringify(snapshot());
  if (busy || stopped || body === last || body === '{}') return;
  busy = true;
  try { const { code } = await call(localStorage.getItem(CODE), body); localStorage.setItem(CODE, code); last = body; }
  catch (e) { console.warn('cloud save failed', e); }
  busy = false;
}
export async function makeKey() { while (busy) await new Promise(r => setTimeout(r, 200)); await push(); return localStorage.getItem(CODE); }
// A fresh account on this browser. The old one stays online under its own key.
export async function newAccount() {
  if (!await makeKey()) return false;
  last = ''; await push();
  stopped = true;
  for (const k of KEYS) if (!['cta.night', 'cta.mute'].includes(k)) localStorage.removeItem(k);
  localStorage.removeItem(CODE);
  localStorage.setItem('cta.save.fresh', '1'); // do not pull the old save back by internet address
  location.reload();
  return true;
}
export const saveCode = () => localStorage.getItem(CODE);
export async function loadCode(code) {
  const saved = await call(code.trim().toLowerCase());
  if (!saved.data) return false;
  apply(saved.code, saved.data);
  return true;
}
export async function startCloud() {
  if (!SAVE_API) return;
  try {
    // A browser with nothing saved yet picks up the save for this internet address.
    if (!saveCode() && !localStorage.getItem('cta.save.fresh') && !localStorage.getItem('cta.portfolio.v1') && !localStorage.getItem('cta.arsenal.v1') && !localStorage.getItem('cta.bank.v1')) {
      const saved = await call('');
      if (saved.data) return apply(saved.code, saved.data);
    }
  } catch (e) { console.warn('cloud load failed', e); return; }
  push();
  setInterval(push, 10000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') push(); });
}
