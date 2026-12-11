import { DOWNTOWN } from './south-area.js';
import { WEST_CHILLICOTHE } from './west-area.js';
import { NORTH_CHILLICOTHE } from './north-area.js';
import { OUTER_WEST } from './outer-west-area.js';
import { OUTER_SOUTH } from './outer-south-area.js';
import { OUTER_EAST } from './outer-east-area.js';
import * as THREE from 'three';
import { QUALITY, pickQuality } from './config.js';
import { GREEN_HILLS } from './east-area.js';
import { loadWorld, WorldLoadError } from './world.js';
import { createWorldView } from './worldview.js';
import { SKY } from './terrain.js';
import { Hud } from './hud.js';
import { Input } from './input.js';
import { Sound } from './audio.js';
import { Game } from './game.js';
import { suggestClub, puttPower } from './clubs.js';
import { RoamHud } from './hud-roam.js';
import { TouchControls } from './touch.js';
import { Roam } from './roam.js';
import { RoamNet } from './roam-net.js';
import { NetHud, NameTags } from './hud-net.js';

// The page names the world data's release-stamped folder (see tools/golf/release.mjs); it has its
// own stamp so that a change to the code does not make anyone download the map again.
const DATA = document.querySelector('meta[name="golf-data"]')?.content ?? new URL('../data2/', import.meta.url).href;
const el = (id) => document.getElementById(id);
export async function startGame(link) {
  const canvas = el('view');
  const params = new URLSearchParams(location.search);
  const tier = QUALITY[params.get('q')] ? params.get('q') : pickQuality();
  const quality = QUALITY[tier];

  const progress = (fraction) => {
    const percent = Math.round(fraction * 100);
    el('loading-bar').value = percent;
    el('loading-percent').textContent = percent + '%';
  };

  let world;
  let renderer;
  let scene;
  let camera;
  let view;
  try {
    world = await loadWorld(DATA, fraction => progress(0.4 * fraction), undefined,
      GREEN_HILLS, DOWNTOWN, WEST_CHILLICOTHE, NORTH_CHILLICOTHE, OUTER_WEST, OUTER_SOUTH, OUTER_EAST);
    el('loading-text').textContent = 'Preparing streets and buildings…';
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, quality.pixelRatio));
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.3, 7000);
    view = await createWorldView({ world, scene, renderer, camera, quality, dataUrl: DATA, onProgress: (f) => progress(0.4 + 0.48 * f) });
    if (!scene.background) scene.background = SKY.fog.clone();
    if (!scene.fog) scene.fog = new THREE.FogExp2(SKY.fog.getHex(), SKY.fogDensity * 0.85);
    const [sx, sz] = world.course.spawn?.pos ?? [160, 215];
    el('loading-text').textContent = 'Preparing your starting area…';
    // Open the city once the starting blocks are built. More distant meshes stream during play.
    await view.ready(sx, sz, 250, { farLimit: 350 });
    progress(1);
  } catch (err) {
    console.error(err);
    throw new Error(err instanceof WorldLoadError ? `Could not load part of the map (${err.file}). Check your connection and try again.` : 'Could not load the city map. Try again.');
  }

  try {
    const resize = () => {
      renderer.setSize(innerWidth, innerHeight, false);
      camera.aspect = innerWidth / innerHeight;
      camera.updateProjectionMatrix();
      roam?.setPixelScale();
    };
    let roam = null;

    const input = new Input(canvas);
    const touchWanted = input.touch || params.get('touch') === '1' || (navigator.maxTouchPoints ?? 0) > 0;
    if (touchWanted) input.touch = true;
    const hudRoot = el('roam-hud');
    const roamHud = new RoamHud(hudRoot, world.course, world);
    const touch = touchWanted ? new TouchControls(hudRoot) : null;
    document.body.classList.toggle('touch', touchWanted);
    const game = new Game({
      world, scene, camera, scenery: view.scenery, hud: new Hud(el('hud'), input), input, sound: new Sound(), tier,
      embedded: { onExit: (message) => roam?.endGolf(message) },
    });
    roam = new Roam({ world, scene, camera, renderer, view, input, hud: roamHud, touch, game, quality, tier, name: 'Guest' });
    addEventListener('resize', resize);
    resize();

    const net = new RoamNet(roam, { bounds: world.course.bounds ?? { minX: -960, maxX: 560, minZ: -1900, maxZ: 1240 }, tags: new NameTags(scene) });
    link.bind(net);
    addEventListener('pagehide', () => { if (net.online && net.isHost) net.publishEntities(true); });
    const netHud = new NetHud(document.body, { net, link, roam });
    let lastStatus;
    const showConnection = () => {
      if (lastStatus === link.status) return;
      lastStatus = link.status;
      const playing = link.status === 'online';
      for (const node of [canvas, hudRoot, el('hud'), netHud.el]) node.inert = !playing;
      input.enabled = playing;
      input.release();
      touch?.release();
      if (playing) {
        roam.player.name = link.session.players.find(player => player.id === link.session.me)?.name ?? 'Guest';
        canvas.focus({ preventScroll: true });
      } else {
        input.unlock();
      }
    };
    net.onChange(showConnection);
    showConnection();
    const timer = new THREE.Timer();
    renderer.setAnimationLoop(t => {
      timer.update(t);
      if (link.status === 'online') roam.frame(Math.min(timer.getDelta(), 0.1));
    });
    setTimeout(() => { suggestClub(150); puttPower(5); }, 300);

    if (['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)) window.__golf = {
      world, scene, camera, renderer, view, game, roam, input, quality, tier,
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
  } catch (err) {
    // A failure here (for example the graphics context being refused) would otherwise leave the
    // loading screen up for ever.
    console.error(err);
    throw new Error('Could not start the 3D view on this device. Closing other tabs or apps and trying again can help.');
  }
}
