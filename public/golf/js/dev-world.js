import { cityLighting } from './city-lighting.js';
import { DOWNTOWN } from './south-area.js';
import { WEST_CHILLICOTHE } from './west-area.js';
import { NORTH_CHILLICOTHE } from './north-area.js';
import { OUTER_WEST } from './outer-west-area.js';
import { OUTER_SOUTH } from './outer-south-area.js';
import { OUTER_EAST } from './outer-east-area.js';
// Development page for the world view: data v2, a free camera and hooks for scripted checks.
// URL: /golf/dev-world.html?at=x,z,heading,height,pitch&q=low|medium|high&styles=1
//   at       camera position x, z (world metres), heading (radians, 0 north, +pi/2 east), eye height, pitch (radians)
//   q        quality tier
//   styles=1 put invented sample styles (js/dev-styles.js) on houses round the course to preview the vocabulary
//
// window.__view hooks (requestAnimationFrame is throttled in a hidden pane: drive frames yourself):
//   goto(x, z, heading?, height?, pitch?)   move the camera (height above the ground)
//   shotView({lat, lon, heading, fov})       stand where a photo was taken: WGS84 to world metres
//                                            (UTM 15N, origin E 452450 N 4406715), eye 2.5 m above
//                                            the ground, heading in degrees (0 north, clockwise),
//                                            fov = horizontal degrees at 800 x 600. Returns
//                                            {x, z, y, heading, vfov}. Call settle() after it.
//   setBuilding(id, {style, fit})            rebuild only that building with this style and fit merged
//                                            over its data, then render; returns {triangles, warnings, ms}.
//                                            Pass {style: null, fit: null} or clearBuilding(id) to undo.
//   building(id)                             data and what was built: poly, heights, roofParts, front,
//                                            door, resolved style, fit, floor, eave, ridge, and per face
//                                            (front, back, left, right as seen from the street) its
//                                            length and walls (u0..u1 along the face from the viewer's left)
//   renderOnce(n = 1)                        render n frames now; returns stats()
//   settle(radius = 250)                     build everything near the camera, wait for tile photos, render
//   stats()                                  draw calls, triangles, tiles, frame time, viewport
//   time(n = 20)                             average ms per rendered frame (GPU included)
//   size(w, h)                               fix the canvas size (for example 800, 600); size() restores it
//   pause(true|false)                        stop or restart the page's own animation loop
import * as THREE from 'three';
import { QUALITY, pickQuality } from './config.js';
import { loadWorld } from './world.js';
import { GREEN_HILLS } from './east-area.js';
import { SKY } from './terrain.js';
import { createWorldView } from './worldview.js';

const params = new URLSearchParams(location.search);
const tier = QUALITY[params.get('q')] ? params.get('q') : pickQuality();
const quality = QUALITY[tier];
const DATA = new URL('../data2/', import.meta.url).href;
const info = document.getElementById('info');

// WGS84 to UTM zone 15N (Krüger series, as tools/golf/geo.py), then to world metres.
const E0 = 452450;
const N0 = 4406715;
export function lonLatToWorld(lon, lat) {
  const a = 6378137;
  const f = 1 / 298.257223563;
  const k0 = 0.9996;
  const lon0 = (-93 * Math.PI) / 180;
  const n = f / (2 - f);
  const A = (a / (1 + n)) * (1 + n ** 2 / 4 + n ** 4 / 64);
  const alpha = [n / 2 - (2 * n ** 2) / 3 + (5 * n ** 3) / 16, (13 * n ** 2) / 48 - (3 * n ** 3) / 5, (61 * n ** 3) / 240];
  const e = Math.sqrt(f * (2 - f));
  const phi = (lat * Math.PI) / 180;
  const lam = (lon * Math.PI) / 180 - lon0;
  const t = Math.sinh(Math.atanh(Math.sin(phi)) - e * Math.atanh(e * Math.sin(phi)));
  const xi = Math.atan2(t, Math.cos(lam));
  const eta = Math.atanh(Math.sin(lam) / Math.sqrt(1 + t * t));
  let x = eta;
  let y = xi;
  alpha.forEach((al, i) => {
    const j = i + 1;
    y += al * Math.sin(2 * j * xi) * Math.cosh(2 * j * eta);
    x += al * Math.cos(2 * j * xi) * Math.sinh(2 * j * eta);
  });
  const easting = 500000 + k0 * A * x;
  const northing = k0 * A * y;
  return [easting - E0, N0 - northing];
}

async function boot() {
  const world = await loadWorld(DATA, null, undefined, GREEN_HILLS, DOWNTOWN, WEST_CHILLICOTHE, NORTH_CHILLICOTHE, OUTER_WEST, OUTER_SOUTH, OUTER_EAST);
  if (params.get('styles')) {
    // Spread the invented samples over houses near the course so each option can be looked at.
    const { STYLE_SAMPLES } = await import('./dev-styles.js');
    let k = 0;
    for (const b of world.course.buildings) {
      if (b.kind !== 'house' || b.style) continue;
      const [x, z] = b.poly[0];
      if (x < -520 || x > 300 || z < -450 || z > 600) continue;
      b.style = { ...STYLE_SAMPLES[k++ % STYLE_SAMPLES.length], source: 'sample' };
    }
  }
  const canvas = document.getElementById('view');
  if (params.get('hud') === '0') info.hidden = true;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, quality.pixelRatio));
  renderer.info.autoReset = false;
  const lighting = await cityLighting(renderer, tier);
  const scene = new THREE.Scene();
  scene.background = SKY.fog.clone();
  scene.fog = new THREE.FogExp2(SKY.fog.getHex(), SKY.fogDensity * 0.85);
  const camera = new THREE.PerspectiveCamera(55, 1, 0.4, 7000);
  const t0 = performance.now();
  const view = await createWorldView({ world, scene, renderer, camera, quality, dataUrl: DATA, onProgress: (f) => { info.textContent = `loading ${Math.round(f * 100)}%`; } });
  const loadMs = performance.now() - t0;

  // Free camera: heading 0 north, +pi/2 east (the world's convention), pitch up positive.
  const cam = { x: 160, z: 215, heading: -0.9, height: 1.7, pitch: -0.08, speed: 12 };
  const at = (params.get('at') || '').split(',').map(Number);
  if (at.length >= 2 && at.every(Number.isFinite)) Object.assign(cam, { x: at[0], z: at[1] }, at.length > 2 ? { heading: at[2] } : {}, at.length > 3 ? { height: at[3] } : {}, at.length > 4 ? { pitch: at[4] } : {});
  const keys = new Set();
  addEventListener('keydown', (e) => keys.add(e.code));
  addEventListener('keyup', (e) => keys.delete(e.code));
  let drag = null;
  canvas.addEventListener('pointerdown', (e) => { drag = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointerup', () => { drag = null; });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag) return;
    cam.heading += (e.clientX - drag[0]) * 0.004;
    cam.pitch = THREE.MathUtils.clamp(cam.pitch - (e.clientY - drag[1]) * 0.004, -1.5, 1.2);
    drag = [e.clientX, e.clientY];
  });
  canvas.addEventListener('wheel', (e) => { cam.speed = THREE.MathUtils.clamp(cam.speed * (e.deltaY > 0 ? 0.85 : 1.18), 2, 400); });

  function placeCamera() {
    const ground = world.heightAt(cam.x, cam.z);
    camera.position.set(cam.x, ground + cam.height, cam.z);
    const dir = new THREE.Vector3(Math.sin(cam.heading) * Math.cos(cam.pitch), Math.sin(cam.pitch), -Math.cos(cam.heading) * Math.cos(cam.pitch));
    camera.lookAt(camera.position.clone().add(dir));
  }
  function move(dt) {
    const f = (keys.has('KeyW') ? 1 : 0) - (keys.has('KeyS') ? 1 : 0);
    const r = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0);
    const u = (keys.has('KeyE') ? 1 : 0) - (keys.has('KeyQ') ? 1 : 0);
    const s = cam.speed * (keys.has('ShiftLeft') ? 4 : 1) * dt;
    cam.x += (Math.sin(cam.heading) * f + Math.cos(cam.heading) * r) * s;
    cam.z += (-Math.cos(cam.heading) * f + Math.sin(cam.heading) * r) * s;
    cam.height = Math.max(0.5, cam.height + u * s);
  }
  let fixed = null;
  function resize() {
    const w = fixed ? fixed[0] : innerWidth;
    const h = fixed ? fixed[1] : innerHeight;
    renderer.setSize(w, h, false);
    canvas.style.width = fixed ? `${w}px` : '100%';
    canvas.style.height = fixed ? `${h}px` : '100%';
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  addEventListener('resize', resize);
  resize();

  let frameMs = 0;
  function frame(dt) {
    const a = performance.now();
    move(dt);
    placeCamera();
    view.update(cam.x, cam.z, dt);
    renderer.info.reset();
    if (lighting) lighting.render(scene, camera, { night: view.textures.weatherUniforms.uNight?.value, cloud: view.textures.weatherUniforms.uCloud?.value });
    else renderer.render(scene, camera);
    frameMs = performance.now() - a;
    const st = view.stats();
    info.textContent = `${tier}  ${cam.x.toFixed(0)}, ${cam.z.toFixed(0)}  h ${cam.heading.toFixed(2)}\n` +
      `calls ${st.drawCalls}  tris ${(st.triangles / 1000).toFixed(0)}k  tiles ${st.tilesLoaded}  ${frameMs.toFixed(1)} ms`;
  }
  let last = performance.now();
  let auto = true;
  renderer.setAnimationLoop(() => {
    if (!auto) return;
    const now = performance.now();
    frame(Math.min((now - last) / 1000, 0.1));
    last = now;
  });

  window.__view = {
    world, scene, camera, renderer, view, cam, tier, loadMs,
    shotView(v, { eye = 2.5 } = {}) {
      const [x, z] = lonLatToWorld(v.lon, v.lat);
      const heading = ((v.heading ?? 0) * Math.PI) / 180;
      // Vertical fov so the horizontal one is v.fov at 800 x 600.
      const hfov = ((v.fov ?? 75) * Math.PI) / 180;
      const vfov = (2 * Math.atan(Math.tan(hfov / 2) / (800 / 600)) * 180) / Math.PI;
      camera.fov = vfov;
      camera.updateProjectionMatrix();
      Object.assign(cam, { x, z, heading, height: eye, pitch: Number.isFinite(v.pitch) ? (v.pitch * Math.PI) / 180 : 0 });
      placeCamera();
      view.update(x, z, 0);
      return { x: +x.toFixed(2), z: +z.toFixed(2), y: +camera.position.y.toFixed(2), heading: +heading.toFixed(4), vfov: +vfov.toFixed(2) };
    },
    setBuilding(id, opts = {}) {
      const r = view.setBuilding(id, opts);
      frame(0);
      return r;
    },
    clearBuilding(id) { const r = view.clearBuilding(id); frame(0); return r; },
    building(id) { return view.buildingInfo(id); },
    size(w, h) { fixed = w && h ? [w, h] : null; resize(); frame(0); return { width: renderer.domElement.width, height: renderer.domElement.height }; },
    /** Move the camera; heading radians (0 north), height above ground. */
    goto(x, z, heading = cam.heading, height = cam.height, pitch = cam.pitch) { Object.assign(cam, { x, z, heading, height, pitch }); placeCamera(); view.update(x, z, 0); },
    /** Render n frames synchronously (requestAnimationFrame is throttled when the pane is hidden). */
    renderOnce(n = 1, dt = 1 / 60) { for (let i = 0; i < n; i++) frame(dt); return this.stats(); },
    /** Wait for streaming near the camera, then render. */
    async settle(radius = 250) {
      await view.ready(cam.x, cam.z, radius);
      for (let i = 0; i < 120; i++) { frame(1 / 30); await new Promise((r) => setTimeout(r, 25)); if (!view.busy?.()) break; }
      for (let i = 0; i < 20; i++) frame(1 / 30); // finish tile photo fade-ins
      return this.stats();
    },
    stats() { return { ...view.stats(), frameMs: +frameMs.toFixed(2), width: fixed ? fixed[0] : innerWidth, height: fixed ? fixed[1] : innerHeight }; },
    /** Time n rendered frames (GPU finish included via readPixels). */
    time(n = 20) {
      const gl = renderer.getContext();
      const px = new Uint8Array(4);
      frame(1 / 60);
      const a = performance.now();
      for (let i = 0; i < n; i++) { frame(1 / 60); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); }
      return +((performance.now() - a) / n).toFixed(2);
    },
    pause(v = true) { auto = !v; },
  };
  placeCamera();
}

boot().catch((err) => { console.error(err); info.textContent = `failed: ${err.message}`; });
