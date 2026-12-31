import { lonLatToWorld } from './city-coordinates.js';
export { lonLatToWorld };
import { cityLighting } from './city-lighting.js';
import { DOWNTOWN } from './south-area.js';
import { WEST_CHILLICOTHE } from './west-area.js';
import { NORTH_CHILLICOTHE } from './north-area.js';
import { OUTER_WEST } from './outer-west-area.js';
import { OUTER_SOUTH } from './outer-south-area.js';
import { OUTER_EAST } from './outer-east-area.js';
import { AIRPORT } from './airport-ground-area.js';
// Development page for the world view: data v2, a free camera and hooks for scripted checks.
// URL: /golf/dev-world.html?at=x,z,heading,height,pitch&q=low|medium|high&styles=1&parked=0&sky=overcast
//   at       camera position x, z (world metres), heading (radians, 0 north, +pi/2 east), eye height, pitch (radians)
//   q        quality tier
//   styles=1 put invented sample styles (js/dev-styles.js) on houses round the course to preview the vocabulary
//   parked   on by default: the game's parked cars (lots, kerbs, driveways, carts, helipads), spawned by the
//            game's own Roam.prototype.buildVehicles and drawn by its VehicleViews, the dormant fleet's
//            batches (parked-streets.js) and ground contacts, so photo comparisons see the same cars as
//            free roam. parked=0 leaves the streets empty.
//   sky      left out: the page's fixed clear noon (the shared forecast at its first clear minute, outside
//            the regional cloud banks). overcast: the shared forecast's heaviest dry overcast
//            (street-weather.js). auto or a number: the shared forecast at that clock in seconds, with the
//            regional cloud banks of outdoor-weather.js, as free roam shows it. dawn, clear, dusk, night,
//            rain, snow, funnel: the in-game sky menu (seasonal-weather.js SKY_OPTIONS).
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
//   setSky(name)                             switch to a named sky (as ?sky=); returns the weather or null
//   parked                                   the parked vehicles (simulation records), or null with parked=0
//   lighting                                 the frame pipeline (city-lighting.js), or null for direct frames
import * as THREE from 'three';
import { QUALITY, SURFACE, pickQuality } from './config.js';
import { loadWorld } from './world.js';
import { GREEN_HILLS } from './east-area.js';
import { SKY } from './terrain.js';
import { createWorldView } from './worldview.js';
import { installSky } from './gfx-sky.js';
import { SKY_OPTIONS, localForecast } from './seasonal-weather.js';
import { DAY_CYCLE, WEATHER_CYCLE, streetWeatherAt } from './street-weather.js';

const params = new URLSearchParams(globalThis.location?.search ?? '');
const tier = QUALITY[params.get('q')] ? params.get('q') : pickQuality();
const quality = QUALITY[tier];
const DATA = new URL('../data2/', import.meta.url).href;
const info = globalThis.document?.getElementById('info');

/** The page's URL options: parked cars on unless parked=0, and the ?sky= name (null for fixed clear noon). */
export function pageOptions(search = '') {
  const p = new URLSearchParams(search);
  return { parked: p.get('parked') !== '0', sky: p.get('sky') || null };
}

/** Clock (seconds) of the shared forecast's heaviest overcast with dry streets in daylight. */
export function overcastClock() {
  let best = 0;
  let cloud = -1;
  for (let t = 0; t < WEATHER_CYCLE * 3; t++) {
    const w = streetWeatherAt(t);
    if (w.rain < 1e-3 && w.wetness < 1e-3 && w.night < 1e-3 && w.cloud > cloud) { cloud = w.cloud; best = t; }
  }
  return best;
}

/**
 * The weather free roam would hand to view.setWeather for a ?sky= value (roam.js updateWeatherView),
 * or null for the page's fixed clear noon. Snow is the settled cover of a long snowfall.
 */
export function skyWeather(sky) {
  if (sky === null || sky === undefined || sky === '') return null;
  const clock = sky === 'overcast' ? overcastClock() : sky === 'auto' ? 0 : /^\d+(\.\d+)?$/.test(sky) ? Number(sky) : null;
  let weather;
  if (clock !== null) weather = { ...streetWeatherAt(clock), manualSky: false };
  else if (Object.hasOwn(SKY_OPTIONS, sky)) weather = { ...localForecast(streetWeatherAt(0), sky), manualSky: true };
  else return null;
  weather.morning = sky === 'dawn' || (!weather.manualSky && weather.time % DAY_CYCLE > DAY_CYCLE / 2);
  weather.snow = sky === 'snow' ? 1 : 0;
  weather.name = sky;
  return weather;
}

/**
 * The game's parked fleet: free roam's own Roam.prototype.buildVehicles run on a bare host, so lots,
 * kerbs, driveways, carts and helipads match the game exactly. The downloaded exotics stay out: they
 * live inside the Dale Drive parking tower, which only the game draws (local-tower.js). Returns the
 * host: `vehicles` (as roam.vehicles) and `parkedFleet` (the dormant drive and lot cars, parked-streets.js).
 */
export async function parkedFleet(world, { scene = null, view = null } = {}) {
  const [{ Roam }, { worldEnv }] = await Promise.all([import('./roam.js'), import('./avatar.js')]);
  const host = { world, course: world.course, env: worldEnv(world), vehicles: new Map(), scene, view };
  host.addVehicle = Roam.prototype.addVehicle;
  host.findCartSpots = Roam.prototype.findCartSpots;
  Roam.prototype.buildVehicles.call(host);
  for (const id of [...host.vehicles.keys()]) if (id.startsWith('exotic:')) host.vehicles.delete(id);
  return host;
}

/** Every parked vehicle of a parkedFleet host, awake or dormant. */
export function parkedVehicles(host) {
  return [...host.vehicles.values(), ...(host.parkedFleet?.dormant() ?? [])];
}

/** What roam.js draws for an unattended vehicle (its render loop over this.vehicles). */
export function parkedViewState(u, specs) {
  return {
    kind: u.kind, x: u.x, y: u.y, z: u.z, heading: u.heading, occupied: false,
    signal: u.wrecked && u.kind !== 'heli' && u.kind !== 'cart' ? 2 : 0,
    pitch: u.pitch, roll: u.roll, steer: u.steer, speed: u.speed,
    wheelPitch: u.pitch - (u.impactMotion?.pitch ?? 0), wheelRoll: u.roll - (u.impactMotion?.roll ?? 0),
    colour: u.colour, trimId: u.trimId, variant: u.variant, deflation: u.deflation, rimScrape: u.rimScrape, rideDrop: u.rideDrop,
    damageZone: u.damageZone, lastHit: u.lastHit, glassBroken: u.glassBroken, health: u.health, maxHealth: specs[u.kind]?.health,
    wrecked: u.wrecked, burning: u.burning, burnt: u.burnt, rotor: u.rotor, lights: false, id: u.id,
  };
}

/** Use the same live sky as VehicleViews. GroundContacts loads only when the fleet is requested. */
export function parkedContacts(GroundContacts, world, weather) {
  return new GroundContacts(world, 176, weather?.uCloud, weather?.uNight, weather);
}

/**
 * Views for the parked fleet as roam.js draws it: the game's VehicleViews (128 per kind) for cars in
 * roam.vehicles, the fleet's own batches for dormant ones, and ground contact shading.
 */
async function fleetViews(world, scene, view) {
  const [{ VEHICLES }, { VehicleViews }, { GroundContacts }, { supercenterLift }] = await Promise.all([
    import('./vehicle.js'), import('./vehicles-view.js'), import('./ground-contacts.js'), import('./retail-frontage.js')]);
  const host = await parkedFleet(world, { scene, view });
  const weather = view.textures?.weatherUniforms;
  const views = new VehicleViews(VEHICLES, { max: 128, shadows: view.textures?.canopyShadows, weather });
  host.vviews = views;
  const contacts = parkedContacts(GroundContacts, world, weather);
  views.contacts = contacts;
  // roam.js: cars sit on the raised road and walkway ribbons and the supercenter's lot.
  const hasLot = !!world.course.features?.supercenterLot;
  views.streetLift = (x, z) => {
    const lot = hasLot && supercenterLift(x, z);
    if (lot) return lot;
    const surface = world.streetSurfaceAt(x, z);
    return surface === SURFACE.ROAD ? 0.07 : surface === SURFACE.PATH ? 0.038 : 0;
  };
  scene.add(views.group, contacts.mesh);
  let time = 0;
  return {
    host,
    get vehicles() { return parkedVehicles(host); },
    draw(camera, x, z, dt, pixelHeight) {
      time += dt;
      contacts.begin(x, z);
      views.setPixelScale(pixelHeight / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2)));
      views.begin(camera.position, camera.quaternion, null);
      host.parkedFleet?.update(x, z);
      let drawn = host.parkedFleet?.drawn ?? 0;
      for (const u of host.vehicles.values()) {
        if (Math.abs(u.x - x) > 360 || Math.abs(u.z - z) > 360) continue; // roam.js's simulation window
        views.add(parkedViewState(u, VEHICLES));
        drawn++;
      }
      views.end(time);
      contacts.end();
      return drawn;
    },
  };
}

async function boot() {
  const world = await loadWorld(DATA, null, undefined, GREEN_HILLS, DOWNTOWN, WEST_CHILLICOTHE, NORTH_CHILLICOTHE, OUTER_WEST, OUTER_SOUTH, OUTER_EAST, AIRPORT);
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
  // As city.js: the physical sky shares the weather uniforms, so a cloudy forecast greys the dome too.
  installSky(scene, view.textures?.weatherUniforms, tier);
  const loadMs = performance.now() - t0;
  const options = pageOptions(globalThis.location?.search);
  const fleet = options.parked ? await fleetViews(world, scene, view) : null;
  let weather = skyWeather(options.sky);
  let parkedDrawn = 0;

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
    if (weather) view.setWeather(weather, false, camera.position); // roam.js updateWeatherView
    if (fleet) parkedDrawn = fleet.draw(camera, cam.x, cam.z, dt, renderer.domElement.height || innerHeight);
    renderer.info.reset();
    if (lighting) {
      const sky = view.textures.weatherUniforms;
      lighting.render(scene, camera, weather ?? { night: sky.uNight.value, cloud: sky.uCloud.value,
        twilight: sky.uTwilight.value, morning: sky.uLowSun.value.x > 0 });
    }
    else renderer.render(scene, camera);
    frameMs = performance.now() - a;
    const st = view.stats();
    info.textContent = `${tier}  ${cam.x.toFixed(0)}, ${cam.z.toFixed(0)}  h ${cam.heading.toFixed(2)}\n` +
      `calls ${st.drawCalls}  tris ${(st.triangles / 1000).toFixed(0)}k  tiles ${st.tilesLoaded}  ${frameMs.toFixed(1)} ms` +
      (fleet ? `  parked ${parkedDrawn}` : '') + (weather ? `  sky ${weather.name}` : '');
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
    world, scene, camera, renderer, view, cam, tier, loadMs, lighting,
    get parked() { return fleet?.vehicles ?? null; },
    setSky(name) {
      const next = skyWeather(name);
      if (next) { weather = next; frame(0); }
      return next;
    },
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
    stats() { return { ...view.stats(), frameMs: +frameMs.toFixed(2), parkedDrawn, sky: weather?.name ?? null, width: fixed ? fixed[0] : innerWidth, height: fixed ? fixed[1] : innerHeight }; },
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

if (info) boot().catch((err) => { console.error(err); info.textContent = `failed: ${err.message}`; });
