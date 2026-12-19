// First: registers the environment probe before any material shader is composed.
import './gfx-environment.js';
import { designedHome } from './property.js';
import { addHomeSites } from './home-listings.js';
import { LocalWallet } from './roam-economy.js';
import { cityLighting } from './city-lighting.js';
import { installSky } from './gfx-sky.js';
import { canvasAntialias } from './gfx-quality.js';
import { watchDirectFrames } from './gfx-canvas-aa.js';
import { preferGPU } from './gallery-renderer.js';
import * as THREE from 'three';
import { QUALITY, graphicsQuality } from './config.js';
import { DisplayQuality } from './display-quality.js';
import { createWorldView } from './worldview.js';
import { SKY } from './terrain.js';
import { prepareGroundPrograms } from './tiles.js';
import { Hud } from './hud.js';
import { focusSheet } from './hud-dialog.js';
import { Input } from './input.js';
import { Sound } from './audio.js';
import { Game } from './game.js';
import { suggestClub, puttPower } from './clubs.js';
import { RoamHud } from './hud-roam.js';
import { TouchControls } from './touch.js';
import { Roam } from './roam.js';
import { RoamNet } from './roam-net.js';
import { NetHud, NameTags } from './hud-net.js';

const el = (id) => document.getElementById(id);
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

  try {
    onStage('Preparing streets and buildings…');
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setDrawingBufferSize(innerWidth, innerHeight, display.resize(innerWidth, innerHeight, devicePixelRatio));
    scene = new THREE.Scene();
    // The city root is always identity. Rebuilding it forces even static child
    // transforms to be propagated every frame. Moving actors still update normally.
    scene.matrixAutoUpdate = false;
    camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.3, 7000);
    view = await createWorldView({ world, scene, renderer, camera, quality, dataUrl, onProgress: f => onProgress(0.4 + 0.48 * f) });
    if (!scene.background) scene.background = SKY.fog.clone();
    if (!scene.fog) scene.fog = new THREE.FogExp2(SKY.fog.getHex(), SKY.fogDensity * 0.85);
    installSky(scene, view.textures?.weatherUniforms, tier);
    const [sx, sz] = world.course.spawn?.pos ?? [160, 215];
    onStage('Preparing your starting area…');
    // Open the city once the starting blocks are built. More distant meshes stream during play.
    await view.ready(sx, sz, 250, { farLimit: 350 });
    onProgress(1);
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

    const input = new Input(canvas);
    // A touchscreen does not make the primary pointer on a laptop a touch controller.
    const touchWanted = input.touch || params.get('touch') === '1'
      || ((navigator.maxTouchPoints ?? 0) > 0 && !matchMedia('(pointer: fine)').matches);
    input.touch = touchWanted;
    const hudRoot = el('roam-hud');
    addHomeSites(world, new LocalWallet().town.property); // home garages, after the city view and before collisions are indexed
    const roamHud = new RoamHud(hudRoot, world.course, world);
    const touch = touchWanted ? new TouchControls(hudRoot) : null;
    document.body.classList.toggle('touch', touchWanted);
    const game = new Game({
      world, scene, camera, scenery: view.scenery, hud: new Hud(el('hud'), input), input, sound: new Sound(), tier,
      embedded: { onExit: (message) => roam?.endGolf(message) },
    });
    roam = new Roam({ world, scene, camera, renderer, view, input, hud: roamHud, touch, game, quality, tier, name: 'Guest' });
    cityLighting(renderer, tier).then(lighting => {
      roam.lighting = lighting;
      prepareGroundPrograms(scene, view.terrain.tiles);
    });
    addEventListener('resize', resize);
    resize();

    const net = new RoamNet(roam, { bounds: world.course.bounds ?? { minX: -960, maxX: 560, minZ: -1900, maxZ: 1240 }, tags: new NameTags(scene) });
    link.bind(net);
    addEventListener('pagehide', () => { if (net.online && net.isHost) net.publishEntities(true); });
    const netHud = new NetHud(document.body, { net, link, roam });
    roamHud.on('golf-friends', ({ holes, courseId, teeId }) => {
      roamHud.close();
      netHud.setRoundChoices(holes, courseId, teeId);
      netHud.toggle(true);
    });
    const gameControls = [canvas, hudRoot, el('hud'), netHud.el];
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
      const seconds = timer.getDelta();
      if (document.hidden || roam.paused || roamHud.overlayOpen || roam.homeAccountOpen) display.suspend();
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
      const shown = roam.lighting?.presented;
      directFrames?.begin();
      roam.frame(Math.max(0, Math.min(seconds, 0.1)));
      directFrames?.end(roam.lighting?.presented !== shown);
    });
    setTimeout(() => { suggestClub(150); puttPower(5); }, 300);

    if (['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)) window.__golf = {
      world, scene, camera, renderer, view, game, roam, input, quality, tier,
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
  } catch (cause) {
    throw new GraphicsError('Could not start the 3D view on this device. Close other graphics-heavy tabs or apps and try again.', cause);
  }
}
