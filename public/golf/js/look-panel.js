// The look panel: a switch and a slider for every effect of the frame pipelines, the game's own sky setting and a
// frame counter. It is for seeing what each effect does and costs. Nothing here is saved, and until a control is moved
// the picture is exactly the one the game draws without the panel. Opened with F8 or ?look=1: camera-feel.js fetches
// this module then, never at start-up. The settings ride on the weather as `look` (gfx-post.js lookCut and
// postParameters, city-lighting.js, gfx-webgl-post.js); every one is a number the passes already had, so no setting
// makes a shader program.
import { SKY_OPTIONS } from './seasonal-weather.js';

const BOTH = Object.freeze(['webgpu', 'webgl']), GPU = Object.freeze(['webgpu']);

/**
 * Every control: 1 is the effect as designed, 0 is off. `paths` are the pipelines that have it (WebGPU on High, the
 * WebGL pass on Medium or without WebGPU); `note` says when it can be seen at all.
 */
export const LOOK_CONTROLS = Object.freeze([
  { key: 'shadows', label: 'Sun shadows', max: 1, paths: GPU },
  { key: 'ao', label: 'Contact shading', max: 1, paths: BOTH },
  { key: 'shafts', label: 'Light shafts', max: 1, paths: BOTH, note: 'looking towards a low sun' },
  { key: 'reflections', label: 'Wet-road reflections', max: 1, paths: GPU, note: 'on wet ground' },
  { key: 'taa', label: 'Temporal anti-aliasing', max: 1, paths: GPU, switchOnly: true },
  { key: 'sharpen', label: 'Sharpening', max: 2, paths: GPU },
  { key: 'bloom', label: 'Bloom', max: 3, paths: BOTH },
  { key: 'motionBlur', label: 'Motion blur', max: 2, paths: BOTH, note: 'driving fast' },
  { key: 'focus', label: 'Focus blur', max: 2, paths: BOTH, note: 'aiming, selfies' },
  { key: 'grain', label: 'Film grain', max: 4, paths: BOTH },
  { key: 'vignette', label: 'Vignette', max: 4, paths: BOTH },
  { key: 'exposure', label: 'Exposure', min: .5, max: 1.6, paths: BOTH, sliderOnly: true },
  { key: 'saturation', label: 'Saturation', max: 1.5, paths: BOTH, sliderOnly: true },
  { key: 'contrast', label: 'Contrast', max: 2, paths: BOTH, sliderOnly: true },
].map(Object.freeze));
const CONTROL = Object.freeze(Object.fromEntries(LOOK_CONTROLS.map(c => [c.key, c])));

/** Which pipeline draws this game: 'webgpu', 'webgl', or null on Low, which draws straight to the screen. */
export const lookPath = r => (r.lighting?.device ? 'webgpu' : r.lighting ? 'webgl' : null);

/** Where every slider stands and which switches are off. */
export class LookState {
  constructor() {
    this.values = new Map();
    this.off = new Set();
  }

  value(key) { return this.values.get(key) ?? 1; }

  on(key) { return !this.off.has(key); }

  set(key, value) {
    const c = CONTROL[key], v = +value;
    if (!c || !Number.isFinite(v)) return;
    this.values.set(key, Math.min(c.max, Math.max(c.min ?? 0, v)));
  }

  turn(key, on) {
    if (!CONTROL[key]) return;
    if (on) this.off.delete(key); else this.off.add(key);
  }

  reset() {
    this.values.clear();
    this.off.clear();
  }

  /** What the pipelines get: only what differs from the design, or null when nothing does. */
  look() {
    let out = null;
    for (const { key } of LOOK_CONTROLS) {
      const v = this.off.has(key) ? 0 : this.value(key);
      if (v !== 1) (out ??= {})[key] = v;
    }
    return out;
  }
}

/**
 * Frames a second from the game's own frame count (the screen may refresh more often than the game draws): the
 * average frame and the worst one of the last `span` milliseconds.
 */
export class FrameMeter {
  constructor(span = 1000) {
    this.span = span;
    this.times = []; this.counts = []; this.each = []; // per sample: when, frames drawn, milliseconds a frame
    this.lastTime = null;
    this.lastFrames = 0;
  }

  tick(now, frames) {
    if (this.lastTime === null) { this.lastTime = now; this.lastFrames = frames; return; }
    const drawn = frames - this.lastFrames;
    if (drawn > 0) {
      this.times.push(now); this.counts.push(drawn); this.each.push((now - this.lastTime) / drawn);
      this.lastTime = now; this.lastFrames = frames;
    }
    let old = 0;
    while (old < this.times.length && this.times[old] < now - this.span) old++;
    if (old) { this.times.splice(0, old); this.counts.splice(0, old); this.each.splice(0, old); }
  }

  read() {
    let frames = 0, time = 0, worst = 0;
    for (let i = 0; i < this.counts.length; i++) {
      frames += this.counts[i];
      time += this.counts[i] * this.each[i];
      if (this.each[i] > worst) worst = this.each[i];
    }
    return frames ? { fps: 1000 * frames / time, ms: time / frames, worst } : { fps: 0, ms: 0, worst: 0 };
  }
}

const PATH_NAMES = { webgpu: 'WebGPU', webgl: 'WebGL' };
const count = n => (n >= 1e6 ? (n / 1e6).toFixed(2) + ' M' : n >= 1e4 ? Math.round(n / 1e3) + ' k' : String(n));
const capital = s => s.charAt(0).toUpperCase() + s.slice(1);

function element(doc, tag, props = {}, ...kids) {
  const el = doc.createElement(tag);
  for (const [name, value] of Object.entries(props)) {
    if (name === 'style') el.style.cssText = value;
    else if (name === 'text') el.textContent = value;
    else if (name.startsWith('on')) el.addEventListener(name.slice(2), value);
    else if (name.includes('-') || name === 'role') el.setAttribute(name, value);
    else el[name] = value;
  }
  if (kids.length) el.append(...kids);
  return el;
}

const STYLE = {
  panel: 'position:fixed;top:8px;right:8px;z-index:2147483000;box-sizing:border-box;width:min(330px,calc(100vw - 16px));max-height:calc(100vh - 16px);'
    + 'overflow:auto;padding:10px 12px;border-radius:8px;background:rgba(16,18,22,.9);color:#e8eaed;font:12px/1.4 system-ui,sans-serif;'
    + 'box-shadow:0 4px 18px rgba(0,0,0,.45);user-select:none;-webkit-user-select:none',
  head: 'display:flex;align-items:center;gap:8px;margin-bottom:4px',
  title: 'font-weight:600;font-size:13px;flex:1',
  button: 'font:inherit;color:inherit;background:rgba(255,255,255,.12);border:0;border-radius:5px;padding:3px 9px;cursor:pointer',
  fps: 'font:600 15px/1.3 ui-monospace,Menlo,monospace;font-variant-numeric:tabular-nums',
  stats: 'color:#a9afb8;margin-bottom:8px',
  row: 'display:grid;grid-template-columns:18px 1fr 96px 38px;align-items:center;gap:6px;min-height:24px',
  note: 'color:#a9afb8;font-size:11px',
  value: 'text-align:right;font-variant-numeric:tabular-nums;color:#c9ced6',
  foot: 'color:#a9afb8;margin-top:8px',
};

/**
 * Give the mouse to the panel. The game pauses when a pointer lock it wanted is lost (roam.js takes that for Esc), and
 * behind its pause menu no effect could be seen: so the game stops wanting the lock first. A click into the game
 * captures the mouse again as always.
 */
function freeMouse(r, doc) {
  if (r.wantLock) r.wantLock = false;
  doc.exitPointerLock?.();
}

/**
 * Put the panel on the page. `clock` is the page's animation clock (tests hand in their own); `state` carries the
 * settings over from the panel that was open before.
 */
export function openLookPanel(r, { document: doc = globalThis.document, clock, state = new LookState() } = {}) {
  clock ??= { raf: fn => requestAnimationFrame(fn), cancel: id => cancelAnimationFrame(id) };
  const path = lookPath(r), meter = new FrameMeter();
  const rows = [];
  const apply = () => { if (r.feel) r.feel.look = state.look(); };
  const show = () => {
    for (const { c, box, slider, value } of rows) {
      if (box) box.checked = state.on(c.key);
      if (slider) slider.value = String(state.value(c.key));
      value.textContent = !state.on(c.key) ? 'off' : c.switchOnly ? 'on' : state.value(c.key).toFixed(2);
    }
  };
  const changed = () => { apply(); show(); };
  // Let go by the mouse, a control hands the keys back to the game; moved by the keyboard, it keeps them.
  const release = e => e.target?.blur?.();

  const list = element(doc, 'div');
  for (const c of LOOK_CONTROLS) {
    const disabled = !c.paths.includes(path);
    const name = c.note ? `${c.label} (${c.note})` : c.label;
    const box = c.sliderOnly ? null : element(doc, 'input', {
      type: 'checkbox', checked: true, disabled, 'data-key': c.key, 'aria-label': name,
      onchange: e => { state.turn(c.key, !!e.target.checked); changed(); }, onpointerup: release,
    });
    const slider = c.switchOnly ? null : element(doc, 'input', {
      type: 'range', min: String(c.min ?? 0), max: String(c.max), step: '0.05', value: '1', disabled, 'data-key': c.key, 'aria-label': name + ' strength',
      style: 'width:100%;margin:0',
      oninput: e => { state.set(c.key, e.target.value); changed(); }, onpointerup: release,
    });
    const value = element(doc, 'span', { style: STYLE.value });
    const label = element(doc, 'span', { style: disabled ? 'opacity:.45' : '' }, c.label);
    if (c.note) label.append(element(doc, 'span', { style: STYLE.note, text: ' · ' + c.note }));
    rows.push({ c, box, slider, value });
    list.append(element(doc, 'div', { style: STYLE.row }, box ?? element(doc, 'span'), label, slider ?? element(doc, 'span'), value));
  }

  const fps = element(doc, 'div', { style: STYLE.fps, 'data-role': 'fps', text: 'counting…' });
  const stats = element(doc, 'div', { style: STYLE.stats, 'data-role': 'stats' });
  const sky = element(doc, 'select', {
    style: STYLE.button + ';width:100%', 'aria-label': 'Sky',
    onchange: e => { r.hud?.emit?.('sky', e.target.value); e.target.blur?.(); },
  }, ...Object.entries(SKY_OPTIONS).map(([value, text]) => element(doc, 'option', { value, text, selected: value === (r.sky ?? 'auto') })));
  sky.value = r.sky ?? 'auto';

  const panel = {
    open: true, state,
    element: element(doc, 'section', { style: STYLE.panel, role: 'region', 'aria-label': 'Look panel' },
      element(doc, 'div', { style: STYLE.head },
        element(doc, 'span', { style: STYLE.title, text: 'Look' }),
        element(doc, 'button', { type: 'button', style: STYLE.button, text: 'Reset', onclick: () => { state.reset(); changed(); } }),
        element(doc, 'button', { type: 'button', style: STYLE.button, text: 'Close', onclick: () => panel.close() })),
      fps, stats, list,
      element(doc, 'div', { style: STYLE.row.replace('18px 1fr 96px 38px', '18px 1fr 140px') }, element(doc, 'span'), element(doc, 'span', { text: 'Sky' }), sky),
      element(doc, 'div', {
        style: STYLE.foot,
        text: path === 'webgpu' ? 'Click the game to play on, F8 to come back here. Nothing is saved.'
          : path === 'webgl' ? 'Greyed controls need High on a browser with WebGPU. Click the game to play on, F8 to come back here. Nothing is saved.'
            : 'Low draws straight to the screen, so there are no effects to switch: choose Medium or High in the pause menu.',
      })),
    close() {
      if (!panel.open) return;
      panel.open = false;
      clock.cancel(frame);
      panel.element.remove();
    },
  };

  let shown = -Infinity, frame = 0;
  const loop = time => {
    if (!panel.open) return;
    meter.tick(time, r.feel?.frames ?? 0);
    if (time - shown >= 250) {
      shown = time;
      const m = meter.read(), info = r.renderer?.info, size = r.lighting?.device ? r.lighting.canvas : r.renderer?.domElement; // the pipeline's own canvas: the other is twice as wide
      fps.textContent = m.fps ? `${Math.round(m.fps)} fps · ${m.ms.toFixed(1)} ms · worst ${m.worst.toFixed(1)} ms` : 'counting…';
      stats.textContent = [
        capital(r.tier ?? '') + ', ' + (PATH_NAMES[path] ?? 'no effects pass'),
        info && `${count(info.render.calls)} draw calls`,
        info && `${count(info.render.triangles)} triangles`,
        info?.programs && `${info.programs.length} programs`,
        size && `${size.width} × ${size.height}`,
      ].filter(Boolean).join(' · ');
    }
    frame = clock.raf(loop);
  };

  freeMouse(r, doc); // the mouse may be steering the camera; the sliders need it
  doc.body.append(panel.element);
  apply();
  show();
  frame = clock.raf(loop);
  return panel;
}

let current = null;

/**
 * F8: open the panel; with the panel open and the mouse captured by the game, give the mouse back to the panel; with
 * the mouse free, close it. The settings stay as they are, until Reset or a reload.
 */
export function toggleLookPanel(r, options = {}) {
  const doc = options.document ?? globalThis.document;
  if (current?.open) {
    if (doc.pointerLockElement) freeMouse(r, doc); else current.close();
    return current;
  }
  return current = openLookPanel(r, { ...options, state: current?.state });
}
