import { bankBonus } from './arcade-vault.js';
import * as THREE from 'three';
import { h } from './hud-roam.js';
import { People } from './people.js';
import { EscapeRun, gates, FINISH } from './skyline.js';
import { galleryRenderer } from './gallery-renderer.js';

function district(look) {
  const scene = new THREE.Scene(),
    camera = new THREE.OrthographicCamera(-13, 25, 10.69, -10.69, 0.1, 180);
  scene.fog = new THREE.FogExp2(0x553866, 0.009);
  scene.background = new THREE.Color(0x533060);
  const light = new THREE.DirectionalLight(0xffd2b7, 2.4);
  light.position.set(3, 7, 5);
  const pilot = new People(1);
  scene.add(pilot.group, light, new THREE.HemisphereLight(0xdddcff, 0xa36eaa, 1.6));
  const parts = [],
    lights = [],
    treasure = [];
  function block(x, y, z, w, h, d, color, glow = false) {
    (glow ? lights : parts).push([x, y, z, w, h, d, color]);
  }
  function solid(g, color, basic = false) {
    const mesh = new THREE.Mesh(
      g,
      basic ? new THREE.MeshBasicMaterial({ color }) : new THREE.MeshStandardMaterial({ color })
    );
    scene.add(mesh);
    return mesh;
  }
  const moon = solid(new THREE.SphereGeometry(6, 24, 12), 0xffcb8d, true);
  block(100, -1, -12, 350, 2, 80, 0x15142e);
  for (let k = 0; k < 54; k++) {
    const x = k * 5.2 - 20,
      z = k % 2 ? -15 : -28,
      h = k < 43 ? 6 + Math.abs(Math.sin(k * 1.86)) * 19 : 3;
    block(x, h / 2, z, 4.9, h, 5, k % 2 ? 0x1a223e : 0x272940);
    block(x, h + 0.2, z, 5.1, 0.42, 5.12, 0x1b172a);
    block(x + 0.6, h + 0.86, z, 1.85, 1.3, 2, 0x383041);
    for (let floor = 1; floor < h - 1; floor += 1.72)
      for (let col = -1.6; col < 2; col += 0.82) {
        const p = Math.cos(k * 82 + floor * 7 + col * 11);
        if (p > 0.04) block(x + col, floor, z + 2.52, 0.48, 0.79, 0.06, p > 0.68 ? 0xffbd66 : 0x5ca0ad, true);
      }
  }
  // The floating vault, roofline and a moonlit strip of beach at the finish.
  block(-3, 4.25, -2, 13, 8.5, 9, 0x57546c);
  for (let i = -8; i < 4; i += 2) block(i, 4, 2.5, 0.58, 7.9, 0.6, 0xccc6b9);
  block(-3, 8.4, -2, 13.5, 0.29, 10, 0x79e6cd, true);
  for (let j = 0; j < 3; j++) block(222, 0.1 - j * 0.22, -3, 43 + j * 3, 0.4, 20 + j, 0xe9bc82);
  block(221, 0.02, -35, 55, 0.4, 40, 0x188eaa);
  for (let i = 0; i < 30; i++) block(195 + ((i * 13) % 49), 0.245, -15 - i * 0.48, 3, 0.06, 0.16, 0x69dfef, true);
  for (let i = 0; i < 6; i++) {
    const x = 205 + i * 5.9;
    block(x, 1.4, -6, 0.09, 2.8, 0.09, 0xbca280);
    const shade = solid(new THREE.ConeGeometry(1.85, 0.86, 10), i % 2 ? 0xfc7559 : 0xffb81f);
    shade.position.set(x, 2.8, -6);
  }
  for (const [i, g] of gates.entries()) {
    const coin = solid(new THREE.OctahedronGeometry(0.88), 0xffcc44, true);
    coin.position.set(g.x, g.y, 0);
    treasure.push(coin);
    for (const sign of [-1, 1]) {
      const y = g.y + sign * 4.6;
      block(g.x, y + sign * 10, 0, 1.8, 20, 2.1, 0x201934);
      block(g.x, y + sign * 0.12, 0, 2.22, 0.24, 2.4, 0xff526c, true);
      for (let j = 0; j < 7; j++) block(g.x, y + sign * (1 + j * 1.3), 1.06, 1.45, 0.19, 0.02, 0x893053, true);
      block(g.x, y - sign * 0.6, -1.6, 0.07, 1.15, 0.1, 0xff5364, true);
    }
    for (let j = 0; j < 6; j++)
      block(
        g.x + 2 + j * 1.72,
        g.y + ((gates[i + 1]?.y - g.y || 0) * j) / 6,
        -1,
        0.16,
        0.16,
        0.16,
        0xfddddb,
        true
      );
  }
  for (const batch of [parts, lights]) {
    const mesh = new THREE.InstancedMesh(
      new THREE.BoxGeometry(),
      batch === lights ? new THREE.MeshBasicMaterial() : new THREE.MeshLambertMaterial(),
      batch.length
    );
    batch.forEach(([x, y, z, w, h, d, c], i) => {
      mesh.setMatrixAt(i, new THREE.Matrix4().makeScale(w, h, d).setPosition(x, y, z));
      mesh.setColorAt(i, new THREE.Color(c));
    });
    scene.add(mesh);
  }
  const jets = [-0.16, 0.16].map(() => [
    solid(new THREE.CylinderGeometry(0.145, 0.14, 0.78, 12), 0x69b9cf),
    solid(new THREE.ConeGeometry(0.12, 1, 8), 0xffac38, true),
  ]);
  const bot = solid(new THREE.BoxGeometry(0.68, 0.56, 0.47), 0x6cfff6, true);
  return {
    draw(renderer, run, firing) {
      pilot.begin(run.elapsed);
      pilot.add({ x: run.x, y: run.y - 0.92, z: 0, heading: Math.PI / 2, look, anim: 'jump', t: run.elapsed });
      pilot.end();
      jets.forEach(([pack, trail], i) => {
        pack.position.set(run.x - 0.27, run.y + 0.21, i ? 0.16 : -0.16);
        trail.rotation.z = Math.PI;
        trail.scale.y = firing ? 0.95 + 0.21 * Math.sin(run.elapsed * 31) : 0.2;
        trail.position.set(pack.position.x, pack.position.y - 0.39 - trail.scale.y / 2, pack.position.z);
      });
      bot.visible = run.shield;
      bot.position.set(run.x - 1.5, run.y + 0.3 * Math.sin(run.elapsed * 7), 0);
      treasure.forEach((c, i) => {
        c.visible = i >= run.next;
        c.rotation.y = run.elapsed * 2 + i;
      });
      const focus = 10 + (run.y - 10) * 0.29;
      camera.position.set(run.x - 3, focus + 4, 32);
      camera.lookAt(run.x, focus, 0);
      moon.position.set(9 + run.x * 0.85, 14, -45);
      renderer.render(scene, camera);
    },
    dispose() {
      pilot.group.removeFromParent();
      pilot.dispose();
      scene.traverse((o) => {
        if (o.isInstancedMesh) o.dispose();
        o.geometry?.dispose();
        o.material?.dispose();
      });
    },
  };
}
export async function jetpack(t, shield = false) {
  const button = (text, onclick) => h('button', { class: 'btn', type: 'button', text, onclick });
  const screen = h('div', { class: 'sports-stage' }),
    status = h('p', { class: 'sports-score', role: 'status' });
  const boost = button('Hold to fly', () => {});
  boost.style.touchAction = 'none';
  const start = button('Restart', () => {
    run = new EscapeRun();
    held = false;
    boost.focus();
  });
  let run = new EscapeRun(),
    held = false,
    closed = false,
    request,
    last = 0,
    renderer,
    world;
  run.shield = shield;
  const keys = new AbortController();
  t.show(
    'Skyline getaway',
    [
      status,
      screen,
      h('p', {
        text: 'Leave the fictional bank roof with a jetpack. ' + (document.body.classList.contains('touch') ? 'Press and hold to climb' : 'Hold Space, A on a pad, or press and hold to climb') + '; short taps keep your height. ' + (document.body.classList.contains('touch') ? '' : 'R starts again. ') + 'Pass between the red bars and collect gold on your way to the beach. Every fourth gem adds a robot shield.',
      }),
      h(
        'div',
        { class: 'town-actions' },
        boost,
        start,
        button('Bank heist', () => bankBonus(t, (won) => jetpack(t, won))),
        button('Close', () => t.close())
      ),
    ],
    'Fast Lane arcade'
  );
  t.stopPreview = () => {
    closed = true;
    cancelAnimationFrame(request);
    keys.abort();
    world?.dispose();
    renderer?.dispose();
    renderer?.forceContextLoss?.();
  };
  function listen(target, event, fn) {
    target.addEventListener(event, fn, { signal: keys.signal, capture: true });
  }
  listen(boost, 'pointerdown', (e) => {
    boost.setPointerCapture(e.pointerId);
    held = true;
  });
  for (const k of ['pointerup', 'pointercancel', 'lostpointercapture'])
    listen(boost, k, () => {
      held = false;
    });
  listen(window, 'blur', () => {
    held = false;
  });
  for (const k of ['keydown', 'keyup'])
    listen(window, k, (e) => {
      if (e.code === 'Space') {
        e.preventDefault();
        e.stopPropagation();
        held = k === 'keydown';
      }
      if (k === 'keydown' && !e.repeat && (e.code === 'KeyR' || (e.code === 'Enter' && run.status !== 'flying' && run.status !== 'ready'))) { e.preventDefault(); e.stopPropagation(); start.click(); }
    });
  // a pad: A or the right trigger flies, X starts again
  let again = false;
  function padHeld() {
    for (const p of globalThis.navigator?.getGamepads?.() ?? []) {
      if (!p?.connected) continue;
      const x = !!p.buttons[2]?.pressed;
      if (x && !again) start.click();
      again = x;
      return !!p.buttons[0]?.pressed || (p.buttons[7]?.value ?? 0) > 0.3;
    }
    return false;
  }
  try {
    renderer = await galleryRenderer();
    if (closed) {
      renderer.dispose();
      return;
    }
    renderer.setSize(1152, 648, false);
    screen.replaceChildren(renderer.domElement);
    world = district(t.r.cityLook);
    function render(now) {
      if (closed || !t.panel?.isConnected) return;
      request = requestAnimationFrame(render);
      if (now - last < 16) return;
      const previous = run.status;
      const fire = padHeld() || held;
      run.step((now - last) / 1000, fire);
      last = now;
      if (previous === 'flying' && run.status === 'escaped')
        void t.update({ type: 'skyline', count: run.collected });
      const state = {
        ready: 'On the bank roof',
        flying: Math.round((100 * run.x) / FINISH) + '%',
        caught: 'Caught · Try again',
        escaped: 'Beach reached · +$' + run.collected * 5,
      };
      const text =
        state[run.status] +
        '   ·   Gold ' +
        run.collected +
        '/' +
        gates.length +
        (run.shield ? '   ·   Shield' : '') +
        '   ·   Best ' +
        Math.max(t.state.skyline, run.status === 'escaped' ? run.collected : 0);
      if (status.textContent !== text) status.textContent = text;
      world.draw(renderer, run, fire);
    }
    render(performance.now());
  } catch (error) {
    if (!closed) {
      status.textContent = 'Cabinet unavailable.';
      console.warn(error);
    }
  }
}
