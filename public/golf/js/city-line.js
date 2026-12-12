// Fictional underground express. Existing venue doors are the only arrival points.
import * as THREE from 'three';
import { galleryRenderer } from './gallery-renderer.js';
import { h } from './hud-roam.js';
import { VENUES } from './town-progress.js';

const stops = ['lanes', 'realty', 'dealer', 'garage', 'library', 'gallery', 'cinema', 'walmart'];
export function canRide(t) {
  const r = t.r;
  return (
    ['foot', 'interior'].includes(r.player.mode) &&
    !t.state.active &&
    !r.teeFavor?.active &&
    !r.streetJobs?.active &&
    !r.circuit?.active &&
    !r.heatState?.level &&
    !r.roadside?.runs?.some((run) => run.active)
  );
}
const button = (text, onclick, disabled = false) =>
  h('button', { class: 'btn', type: 'button', text, onclick, disabled });
export function cityLine(t) {
  const open = canRide(t),
    [x, z] = t.r.focusXZ();
  const content = [
    h('p', {
      text: open
        ? 'Take the fictional subway to a street entrance. Rides are free.'
        : 'Return on foot between jobs to ride the express.',
    }),
  ];
  for (const id of stops) {
    const d = t.doors[id];
    if (!d) continue;
    const distance = Math.round(Math.hypot(x - d.x, z - d.z));
    content.push(
      h(
        'article',
        { class: 'town-row metro-stop' },
        h('div', {}, h('strong', { text: VENUES[id].name }), h('p', { text: distance + ' m away' })),
        button(distance < 4 ? 'Here' : 'Ride', () => ride(t, id), !open || distance < 4)
      )
    );
  }
  content.push(button('Close', () => t.close()));
  t.show('City Line', content, 'Underground express');
}
function tunnel() {
  const scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(64, 16 / 9, 0.1, 210);
  scene.background = new THREE.Color(0x081016);
  scene.fog = new THREE.FogExp2(0x0e1523, 0.027);
  scene.add(new THREE.HemisphereLight(0xf2ece2, 0xb7cae7, 1.3));
  const beam = new THREE.PointLight(0xffeed0, 48, 26);
  camera.add(beam);
  scene.add(camera);
  const shell = new THREE.Mesh(
    new THREE.CylinderGeometry(3.9, 3.9, 260, 28, 1, true),
    new THREE.MeshLambertMaterial({ color: 0x555866, side: THREE.BackSide })
  );
  shell.rotation.x = Math.PI / 2;
  shell.position.set(0, 0.5, -98);
  scene.add(shell);
  const objects = [],
    glows = [];
  const box = (x, y, z, w, h, d, color, lit = false) => (lit ? glows : objects).push([x, y, z, w, h, d, color]);
  box(0, -2.08, -95, 6, 0.43, 240, 0x27262c);
  for (let i = 0; i < 264; i++) box(0, -1.8, 12 - i * 0.84, 2.65, 0.16, 0.28, 0x584e46);
  for (const s of [-1, 1]) {
    box(s * 0.78, -1.67, -95, 0.1, 0.16, 240, 0xbfb6ae);
    box(s * 3.15, -1.35, -95, 1, 0.3, 240, 0x625e62);
    box(s * 3.76, 0.26, -95, 0.1, 0.16, 240, 0x2d7373);
    for (let i = 0; i < 52; i++) {
      const z = 12 - i * 4;
      box(s * 3.73, 0.32, z, 0.21, 2.82, 0.17, 0x343d42);
      if (i % 3 === 0) box(s * 3.52, 1.44, z, 0.14, 0.12, 3.8, 0xffd9a9, true);
      if (i > 37) {
        box(s * 2.68, -1.06, z, 2, 0.45, 4, 0xc2b9a8);
        box(s * 1.74, -0.81, z, 0.2, 0.045, 4, 0xffb753, true);
        box(s * 3.43, 0.54, z, 0.09, 2.9, 4, 0x1d655d);
        box(s * 2.92, 0.54, z, 0.24, 3, 0.24, 0xa3a394);
        box(0, 2.33, z, 5.75, 0.12, 0.21, 0xfbe6c2, true);
      }
    }
  }
  for (const batch of [objects, glows]) {
    const group = new THREE.InstancedMesh(
      new THREE.BoxGeometry(),
      batch === glows ? new THREE.MeshBasicMaterial() : new THREE.MeshLambertMaterial(),
      batch.length
    );
    batch.forEach(([x, y, z, w, h, d, c], i) => {
      group.setMatrixAt(i, new THREE.Matrix4().makeScale(w, h, d).setPosition(x, y, z));
      group.setColorAt(i, new THREE.Color(c));
    });
    scene.add(group);
  }
  return {
    draw(renderer, u) {
      const s = u * u * (3 - 2 * u);
      camera.position.set(0.044 * Math.sin(s * 11), 0.027 * Math.sin(s * 190), -159 * s);
      renderer.render(scene, camera);
    },
    dispose() {
      scene.traverse((o) => {
        if (o.isInstancedMesh) o.dispose();
        o.geometry?.dispose();
        o.material?.dispose();
      });
    },
  };
}

async function ride(t, id) {
  if (!canRide(t)) return;
  const destination = t.doors[id];
  let request,
    renderer,
    model,
    closed = false;
  const arrive = () => {
    if (closed || !canRide(t) || !t.panel?.isConnected) return;
    return t.visit({ ...destination, openAir: true, key: id });
  };
  if (t.r.reducedMotion?.matches) return arrive();
  const stage = h('div', { class: 'sports-stage' }, h('p', { text: 'Boarding…' }));
  const track = h('progress', { max: 1, value: 0, 'aria-label': 'Trip progress' });
  t.show(
    VENUES[id].name,
    [
      stage,
      track,
      h(
        'div',
        { class: 'town-actions' },
        button('Skip ride', arrive),
        button('Cancel', () => cityLine(t))
      ),
    ],
    'City Line · Next stop'
  );
  t.stopPreview = () => {
    closed = true;
    cancelAnimationFrame(request);
    model?.dispose();
    renderer?.dispose();
    renderer?.forceContextLoss?.();
  };
  try {
    renderer = await galleryRenderer();
    if (closed) {
      renderer.dispose();
      return;
    }
    renderer.setSize(960, 540, false);
    model = tunnel();
    stage.replaceChildren(renderer.domElement);
    const start = performance.now();
    function tick(now) {
      if (closed || !stage.isConnected) return;
      if (!canRide(t)) return cityLine(t);
      track.value = Math.min(1, (now - start) / 5600);
      model.draw(renderer, track.value);
      if (track.value === 1) void arrive();
      else request = requestAnimationFrame(tick);
    }
    tick(start);
  } catch (error) {
    if (!closed) {
      console.warn(error);
      stage.textContent = 'Use Skip ride to arrive at your destination.';
    }
  }
}
