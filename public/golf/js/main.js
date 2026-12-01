// Load the map, then admit each guest to the shared city at the
// clubhouse car park. Golf starts from inside the game (pro shop counter or first tee).
import * as THREE from 'three';
import { QUALITY, pickQuality } from './config.js';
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
import { RoomSession, roomUrl } from './net.js';
import { RoamNet, NetLink, WORLD_STATUS } from './roam-net.js';
import { NetHud, NameTags } from './hud-net.js';

// The page names the world data's release-stamped folder (see tools/golf/release.mjs); it has its
// own stamp so that a change to the code does not make anyone download the map again.
const DATA = document.querySelector('meta[name="golf-data"]')?.content ?? new URL('../data2/', import.meta.url).href;
const el = (id) => document.getElementById(id);
const SEAT_KEY = 'golf.seat'; // per tab (sessionStorage): a reload keeps the seat, a second tab gets its own

function fail(message) {
  el('loading-text').textContent = message;
  el('loading').dataset.phase = 'connection';
  const retry = el('loading-retry');
  retry.hidden = false;
  retry.onclick = () => location.reload();
}

async function boot() {
  const canvas = el('view');
  const params = new URLSearchParams(location.search);
  if (!document.createElement('canvas').getContext('webgl2')) {
    fail('This game needs WebGL 2, which this browser or device does not offer. A current version of Safari, Chrome or Firefox will run it.');
    el('loading-retry').hidden = true;
    return;
  }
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
    world = await loadWorld(DATA, fraction => progress(0.4 * fraction));
    el('loading-text').textContent = 'Preparing streets and buildings…';
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, quality.pixelRatio));
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.3, 7000);
    view = await createWorldView({ world, scene, renderer, quality, dataUrl: DATA, onProgress: (f) => progress(0.4 + 0.48 * f) });
    if (!scene.background) scene.background = SKY.fog.clone();
    if (!scene.fog) scene.fog = new THREE.FogExp2(SKY.fog.getHex(), SKY.fogDensity * 0.85);
    const [sx, sz] = world.course.spawn?.pos ?? [160, 215];
    el('loading-text').textContent = 'Opening the clubhouse…';
    await view.ready(sx, sz);
    progress(1);
  } catch (err) {
    console.error(err);
    fail(err instanceof WorldLoadError ? `Could not load part of the map (${err.file}). Check your connection and try again.` : 'Something went wrong while loading the map.');
    return;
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
    const keyStore = {
      get: () => { try { return sessionStorage.getItem(SEAT_KEY); } catch { return null; } },
      set: (k) => { try { sessionStorage.setItem(SEAT_KEY, k); } catch { /* private mode */ } },
    };
    const link = new NetLink(net, { url: roomUrl(), RoomSession, keyStore });
    const netHud = new NetHud(document.body, { net, link, roam });
    const retry = el('loading-retry');
    retry.onclick = () => link.start();
    let lastStatus;
    const showConnection = () => {
      if (lastStatus === link.status) return;
      lastStatus = link.status;
      const playing = link.status === 'online';
      for (const node of [canvas, hudRoot, el('hud'), netHud.el]) node.inert = !playing;
      el('loading').dataset.phase = 'connection';
      el('loading').hidden = playing;
      el('loading-text').textContent = WORLD_STATUS[link.status];
      retry.hidden = !['full', 'offline'].includes(link.status);
      input.enabled = playing;
      input.keys.clear();
      input.pressed.clear();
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
    link.start();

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
    fail('Could not start the 3D view on this device. Closing other tabs or apps and trying again can help.');
  }
}

boot();
