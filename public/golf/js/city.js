// First: registers the environment probe before any material shader is composed.
import './gfx-environment.js';
import { designedHome } from './property.js';
import { addHomeSites } from './home-listings.js';
import { LocalWallet } from './roam-economy.js';
import { cityLighting } from './city-lighting.js';
import { installSky, skyTemporal } from './gfx-sky.js';
import { canvasAntialias, gfxPath } from './gfx-quality.js';
import { watchDirectFrames } from './gfx-canvas-aa.js';
import { preferGPU } from './gallery-renderer.js';
import * as THREE from 'three';
import { QUALITY, graphicsQuality } from './config.js';
import { DisplayQuality } from './display-quality.js';
import { createWorldView } from './worldview.js';
import { SKY } from './terrain.js';
import { groundProgramBatch, prepareGroundPrograms } from './tiles.js';
import { latePrograms } from './late-programs.js';
import { effectAtlas } from './effect-atlas.js';
import { breather, inPauses } from './breathe.js';
import { nearby, warmPrograms, warmRest, within } from './program-warmup.js';
import { warmAudio } from './audio-warmup.js';
import { guardPrograms } from './program-guard.js';
import { linearFrameReady, samplePixel } from './linear-frame.js';
import { makeFirelights } from './fire-fx.js';
import { Hud } from './hud.js';
import { focusSheet } from './hud-dialog.js';
import { Input } from './input.js';
import { Sound } from './audio.js';
import { Game } from './game.js';
import { CLUBS, fullCarry, warmCarry, warmPutts } from './clubs.js';
import { towerBase } from './local-tower.js';
import { wtcGround } from './local-wtc.js';
import { loadRooms } from './rooms.js';
import { RoamHud } from './hud-roam.js';
import { TouchControls } from './touch.js';
import { Roam } from './roam.js';
import { RoamNet } from './roam-net.js';
import { NetHud, NameTags } from './hud-net.js';
import { Together } from './together.js';

const el = (id) => document.getElementById(id);
// How long the loading screen waits for the frame pipeline, and then for everything in the first view to be drawn once
// (on a first visit the driver has to build all of it). Past these the city opens anyway and the rest joins in play.
const LIGHTING_WAIT_MS = 8000;
const GRAPHICS_WAIT_MS = 25000;
// From when the loading screen says why this step takes long.
const SLOW_GRAPHICS_MS = 2500;
// When, after the reveal, the shop rooms' programs start (interior-warmup.js).
const ROOMS_AFTER_MS = 2000;
const LATE = Symbol('late');
class GraphicsError extends Error {
  constructor(message, cause) {
    super(message, { cause });
    this.name = 'GraphicsError';
  }
}

export async function startGame(link, { world, dataUrl, onProgress, onStage, onGraphicsChange }) {
  const home = designedHome(new LocalWallet().town.property.plan);
  if (home && !world.course.buildings.some(b => b.id === home.id)) {
    world.course.buildings.push(home);
    world._buildingIndex = null;
  }
  const canvas = el('view');
  const params = new URLSearchParams(location.search);
  const tier = graphicsQuality();
  const quality = QUALITY[tier];
  const atlas = effectAtlas(tier);
  const display = new DisplayQuality(tier, quality.pixelRatio);

  let renderer;
  let scene;
  let camera;
  let view;
  let graphicsLost = false;
  let syncPlaying;
  const updateGraphics = lost => {
    graphicsLost = lost;
    syncPlaying?.();
    onGraphicsChange(lost);
  };
  try {
    // The frame pipelines anti-alias themselves (TAA or a multisampled target); an MSAA
    // canvas would only make their copies slower. Direct frames get a cheap edge blend.
    renderer = new THREE.WebGLRenderer({ canvas, antialias: canvasAntialias(tier, preferGPU(), location.search), powerPreference: 'high-performance' });
  } catch (cause) {
    throw new GraphicsError('Could not start the 3D view. Close other graphics-heavy tabs or apps and try again.', cause);
  }

  // Three.js rebuilds its GPU state on restore. Keep the guest, round and world in memory.
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    updateGraphics(true);
  });
  canvas.addEventListener('webglcontextrestored', () => updateGraphics(false));

  // Start the frame pipeline (WebGPU device and passes, or the WebGL post) while the city is built, so the first
  // frame the player sees already uses it and its programs. A failure leaves direct rendering, as before.
  const lightingStart = cityLighting(renderer, tier).catch(error => {
    console.warn('City lighting is unavailable.', error);
    return null;
  });
  let lightingSettled = null;
  lightingStart.then(value => { lightingSettled = { value }; });
  // Shader warm-up (program-warmup.js). The pipelines draw offscreen unless this tier draws directly (or WebGPU failed).
  let predicted = false;
  // The WebGPU pipeline switches the sky to its temporal (TAA) variant on its first frame (city-lighting.js). Switch it
  // before the second warm pass instead, so that program links with the others rather than in the first frame; the
  // first pass keeps the plain sky, which frames without the pipeline draw (linear-frame.js). True if switched.
  const temporalSky = lighting => {
    if (!lighting?.device || !lighting.settings?.taa) return false;
    const before = scene.getObjectByName('daylight sky')?.material?.defines?.GFX_TAA;
    return skyTemporal(scene, true) && !before;
  };
  // Nobody waits for the links: program-guard.js draws with a program once it has linked, and makes the first pipelines
  // of what is handed over here while the page goes on building.
  let programs = null, pixel;
  const pixelTarget = () => { // where the frames' own format is known; undefined until then
    if (pixel === undefined && lightingSettled) pixel = lightingSettled.value ? samplePixel(lightingSettled.value) : null;
    return pixel;
  };
  const warmFor = (offscreen, place, soon) => {
    scene.updateMatrixWorld();
    const objects = nearby(scene, place, soon);
    warmPrograms(renderer, scene, camera, { offscreen, objects, extra: [groundProgramBatch(view.terrain.tiles)] });
    programs.start(scene, objects, pixelTarget);
  };
  try {
    onStage('Preparing streets and buildings…');
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    // Link shader programs on the driver's worker threads (see program-warmup.js).
    renderer.extensions.get('KHR_parallel_shader_compile');
    renderer.setDrawingBufferSize(innerWidth, innerHeight, display.resize(innerWidth, innerHeight, devicePixelRatio));
    scene = new THREE.Scene();
    // The city root is always identity. Rebuilding it forces even static child
    // transforms to be propagated every frame. Moving actors still update normally.
    scene.matrixAutoUpdate = false;
    camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.3, 7000);
    view = await createWorldView({ world, scene, renderer, camera, quality, dataUrl, onProgress: f => onProgress(.4 + .4 * f) });
    performance.mark('cta:view-built');
    if (!scene.background) scene.background = SKY.fog.clone();
    if (!scene.fog) scene.fog = new THREE.FogExp2(SKY.fog.getHex(), SKY.fogDensity * 0.85);
    installSky(scene, view.textures?.weatherUniforms, tier);
    const [sx, sz] = world.course.spawn?.pos ?? [160, 215];
    onStage('Preparing your starting area…');
    // Hand the city's programs to the driver now: they link on its threads while the starting area and the player are
    // built below. Light counts are part of every program key, so this pass has a dark pair of the firelights Roam
    // adds (fire-fx.js keeps them in the scene, dark, while nothing burns). Programs are made when warmFor is called.
    predicted = lightingSettled ? !!lightingSettled.value : gfxPath(tier, preferGPU(), location.search) !== null;
    scene.userData.firelights = makeFirelights(); // fire-fx.js takes them over
    scene.add(...scene.userData.firelights);
    programs = guardPrograms(renderer);
    warmFor(predicted, { x: sx, z: sz, radius: 400 });
    atlas.prepare(renderer);
    // Open the city once the starting blocks are built. More distant meshes stream during play.
    await view.ready(sx, sz, 250, { farLimit: 350, pictures: false });
    warmFor(predicted, { x: sx, z: sz, radius: 400 });
    performance.mark('cta:city-built');
    onProgress(.82);
  } catch (cause) {
    if (cause?.name === 'WorldLoadError') throw cause;
    throw new GraphicsError('Could not prepare the 3D city. Check your connection and try again.', cause);
  }

  try {
    const resize = () => {
      renderer.setDrawingBufferSize(innerWidth, innerHeight, display.resize(innerWidth, innerHeight, devicePixelRatio));
      camera.aspect = innerWidth / innerHeight;
      camera.updateProjectionMatrix();
      roam?.setPixelScale();
    };
    let roam = null;
    const pause = breather(); // the loading screen goes on, and the driver gets the next pipelines

    const input = new Input(canvas);
    // A touchscreen does not make the primary pointer on a laptop a touch controller.
    const touchWanted = input.touch || params.get('touch') === '1'
      || ((navigator.maxTouchPoints ?? 0) > 0 && !matchMedia('(pointer: fine)').matches);
    input.touch = touchWanted;
    const hudRoot = el('roam-hud');
    addHomeSites(world, new LocalWallet().town.property); // home garages, after the city view and before collisions are indexed
    // The car park and plaza flatten the world's height and surface queries (local-tower.js, local-wtc.js). Install
    // them now, before Game and Roam: once an object uses the world as a prototype (golf-courses.js golfWorld), every
    // later method added to the world throws away the optimised code of all its queries.
    towerBase(world);
    wtcGround(world);
    await pause();
    const roamHud = new RoamHud(hudRoot, world.course, world);
    await pause();
    const touch = touchWanted ? new TouchControls(hudRoot) : null;
    document.body.classList.toggle('touch', touchWanted);
    const game = new Game({
      world, scene, camera, scenery: view.scenery, hud: new Hud(el('hud'), input), input, sound: new Sound(), tier,
      embedded: { onExit: (message) => roam?.endGolf(message) },
    });
    await pause();
    let setUp = 0;
    roam = await inPauses(Roam.inSteps({ world, scene, camera, renderer, view, input, hud: roamHud, touch, game, quality, tier, name: 'Guest' }), () => {
      onProgress(.9 - .08 * .85 ** ++setUp); // the bar goes on moving on a slow phone
      return pause();
    });
    // Second pass, while the frame pipeline finishes starting: what Roam added (player, vehicles, people, effects).
    // The street's close-up people (hair cards, faces, outfits; people.js) are otherwise made in the first frame, whose
    // programs then link one by one there. Made now, they link in this pass with the rest.
    roam.people.enableDetail?.();
    await pause();
    temporalSky(lightingSettled?.value);
    const start = { x: roam.player.x, z: roam.player.z, radius: 150, yaw: roam.cam.yaw };
    const soon = [roam.people.group, roam.vviews.group, roam.contacts.mesh];
    warmFor(predicted, start, soon);
    // The city map image (hud-roam.js, about 0.1 s) is drawn while the driver links, before the first frame needs it.
    setTimeout(() => roamHud.worldMap, 0);
    // While the driver links them, start the browser's audio (audio-warmup.js; a first visit already did, while its
    // downloads came in), so the first key press (audio.js unlock) does not.
    warmAudio();
    let skyChanged = false;
    const attachLighting = lighting => {
      skyChanged = temporalSky(lighting);
      roam.lighting = lighting;
      prepareGroundPrograms(scene, view.terrain.tiles);
    };
    // A slow graphics device joins later, as it always did, instead of holding the loading screen.
    const lighting = await within(lightingStart, LIGHTING_WAIT_MS, LATE);
    if (lighting === LATE) lightingStart.then(attachLighting);
    else attachLighting(lighting);
    addEventListener('resize', resize);
    resize();
    // The pipeline started otherwise than expected (or is still starting): the first frames draw to the canvas.
    if (!!roam.lighting !== predicted || skyChanged) warmFor(!!roam.lighting, start, soon);
    // From here on no frame waits for the driver, neither for a program's link nor for its pipeline (program-guard.js).
    // The first frames are drawn behind the loading screen: a share of the city each, until everything in view has been
    // drawn once, and then a whole one.
    programs.load(camera);
    let loading = true, drawnOnce = false;

    const net = new RoamNet(roam, { bounds: world.course.bounds ?? { minX: -960, maxX: 560, minZ: -1900, maxZ: 1240 }, tags: new NameTags(scene) });
    link.bind(net);
    addEventListener('pagehide', () => { if (net.online && net.isHost) net.publishEntities(true); });
    const together = new Together(roam, net, { hash: location.hash });
    if (together.meet) history.replaceState(history.state, '', location.pathname + location.search); // a friend's link is used once
    const netHud = new NetHud(document.body, { net, link, roam, together });
    roamHud.on('golf-friends', ({ holes, courseId, teeId }) => {
      roamHud.close();
      netHud.setRoundChoices(holes, courseId, teeId);
      netHud.toggle(true);
    });
    const gameControls = [canvas, hudRoot, el('hud'), netHud.el, netHud.view.emotes];
    let lastPlaying;
    let focusBeforePause;
    syncPlaying = () => {
      const playing = link.status === 'online' && !graphicsLost;
      if (lastPlaying === playing) return;
      lastPlaying = playing;
      display.suspend();
      const active = document.activeElement;
      if (!playing && gameControls.some(node => node.contains(active))) focusBeforePause = active;
      for (const node of gameControls) node.inert = !playing;
      input.enabled = playing;
      input.release();
      touch?.release();
      if (playing) {
        roam.player.name = link.session.players.find(player => player.id === link.session.me)?.name ?? 'Guest';
        const modal = document.querySelector(':is(#hud, #roam-hud) :is(.overlay, .rh-overlay):not([hidden]) [aria-modal="true"]');
        if (modal) focusSheet(modal, focusBeforePause);
        else if (focusBeforePause?.isConnected && focusBeforePause.getClientRects().length) {
          focusBeforePause.focus({ preventScroll: true });
        } else {
          canvas.focus({ preventScroll: true });
        }
        focusBeforePause = null;
      } else {
        roam.wantLock = false;
        input.unlock();
        roam.updateCityAudio(roam.myVehicle(), false);
      }
    };
    net.onChange(syncPlaying);
    syncPlaying();
    const directFrames = renderer.getContextAttributes()?.antialias ? null : watchDirectFrames(renderer);
    const timer = new THREE.Timer();
    timer.connect(document);
    renderer.setAnimationLoop(t => {
      timer.update(t);
      if (link.status !== 'online' || graphicsLost) return;
      if (!programs.turn()) return; // still loading, and the driver is busy with the last share
      const seconds = loading ? 0 : timer.getDelta(); // the game's time starts when the city shows
      if (loading || document.hidden || roam.paused || roam.arrival.dark || roamHud.overlayOpen || roam.homeAccountOpen) display.suspend();
      else {
        const previousRung = display.rung;
        const ratio = display.sample(seconds);
        if (display.rung !== previousRung) {
          roam.cockpit.setDisplayRung(display.rung);
          roam.weatherFrame.graphicsRung = display.rung;
        }
        if (ratio !== null) {
          renderer.setDrawingBufferSize(innerWidth, innerHeight, ratio);
          roam.setPixelScale();
        }
      }
      if (!atlas.made) atlas.draw(renderer, false); // smoke, fire and dust are cut from it: a row a frame, once its program has linked
      const shown = roam.lighting?.presented;
      directFrames?.begin();
      roam.frame(Math.max(0, Math.min(seconds, 0.1)));
      directFrames?.end(roam.lighting?.presented !== shown);
      programs.endFrame(loading && view.uploading(300));
      if (loading) {
        onProgress(.9 + .09 * programs.progress);
        if (programs.progress === 1 && !drawnOnce) performance.mark('cta:programs-ready');
        drawnOnce = programs.progress === 1;
      }
    });
    warmClubTables();

    if (['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)) window.__golf = {
      world, scene, camera, renderer, view, game, roam, input, quality, tier, programs,
      display: () => ({ ratio: display.ratio, ceiling: display.ceiling, rung: display.rung }),
      displayQuality: display,
      net: {
        net, link, hud: netHud,
        status: () => ({ status: link.status, room: link.room, me: net.me, ...net.stats() }),
        players: () => net.players(),
        remotes: () => net.remotes(),
        isHost: () => net.isHost,
        snapshotAge: () => net.stats().snapshotAgeMs,
        stats: () => net.stats(),
      },
    };
    onStage('Preparing the graphics…');
    const slow = setTimeout(onStage, SLOW_GRAPHICS_MS, 'Preparing the graphics for this device. The next visit starts faster…');
    // Past the wait the city shows without what is left; that appears in play, a share at a time.
    const whole = await within(programs.settled().then(() => true), GRAPHICS_WAIT_MS, false);
    clearTimeout(slow);
    performance.mark('cta:first-frame', { detail: { whole, pipelines: programs.made, frames: programs.frames } });
    loading = false;
    programs.play(camera);
    pixel?.dispose();
    // What the first view didn't need: the copy pass of the frames that leave the pipeline (rung 2, the driver's-eye
    // view), the city further off, weather, fires, police. A few programs at a time, between frames.
    if (roam.lighting) linearFrameReady(renderer, roam.lighting);
    warmRest(renderer, scene, camera, { offscreen: !!roam.lighting, extra: [latePrograms(world, tier, view.textures?.weatherUniforms)] })
      .then(() => programs.useInSlices());
    onProgress(1);
    // The shop rooms' programs (interior-warmup.js) are made once the city is showing, so they never hold up the
    // loading screen, then put to first use a slice at a time between frames. A room opened before they have linked
    // keeps the street's last picture up meanwhile (interior-warmup.js show), and program-guard.js stays behind that.
    // The rooms themselves download then too (rooms.js); a door opened earlier fetches them itself.
    setTimeout(() => loadRooms().then(() => import('./interior-warmup.js')).then(({ warmInteriors }) => {
      roam.interiorWarmup ??= warmInteriors(renderer, roam.interiorScene, camera, roam.interiorPeople, roam.combatFx?.root);
      return roam.interiorWarmup?.ready;
    }).then(() => programs.useInSlices(), () => {}), ROOMS_AFTER_MS);
  } catch (cause) {
    throw new GraphicsError('Could not start the 3D view on this device. Close other graphics-heavy tabs or apps and try again.', cause);
  }
}

/**
 * The golf club tables (clubs.js caches each club's carry curve and the putting curve) for the first shot suggestion:
 * the clubs suggestClub(150) reads, shortest first, then the putter. One shot per idle moment after the reveal: a
 * whole table froze a phone for 0.3 to 0.45 s in the first seconds of play. A round started earlier computes whatever
 * is still missing at once, as before.
 */
function warmClubTables() {
  const idle = globalThis.requestIdleCallback ?? (run => setTimeout(run, 50));
  let i = CLUBS.length - 2; // the putter is last and never suggested
  const next = () => idle(step, { timeout: 250 }); // a slow phone is never idle: about 200 shots, done in the first minute
  const step = () => {
    if (i >= 0) {
      if (warmCarry(CLUBS[i].id) && fullCarry(CLUBS[i--].id) >= 150) i = -1;
      next();
    } else if (!warmPutts()) next();
  };
  setTimeout(next, 300);
}
