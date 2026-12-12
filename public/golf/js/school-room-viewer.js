import * as THREE from 'three';
import { schoolActivities } from './school-activities.js';
import { roomDetails } from './school-details.js';
import { schoolRooms } from './school-room-catalog.js';

import { galleryRenderer } from './gallery-renderer.js';

let canvas = document.querySelector('#room-view');
const status = document.querySelector('#school-status');
const roomPicker = document.querySelector('#school-room');
const viewPicker = document.querySelector('#school-viewpoint');
const campusName = document.querySelector('#school-campus');
const sceneName = document.querySelector('#school-scene');
const camera = new THREE.PerspectiveCamera(62, 1, 0.052, 100);
const clamp = (number, min, max) => Math.max(min, Math.min(max, number));

function dispose(scene) {
  const textures = new Set();
  scene.traverse((object) => {
    if (object.isInstancedMesh) object.dispose();
    object.geometry?.dispose();
    if (!object.material) return;
    if (object.material.map) textures.add(object.material.map);
    object.material.dispose();
  });
  textures.forEach((texture) => texture.dispose());
}

function populateRooms() {
  roomPicker.replaceChildren();
  let group;
  for (const room of schoolRooms) {
    if (!group || group.label !== room.campus) {
      group = document.createElement('optgroup');
      group.label = room.campus;
      roomPicker.append(group);
    }
    group.append(new Option(room.name, room.id));
  }
}

function createScene(room) {
  const {
    ambient = 1.21, ceiling = '#fff6e8', bounce = '#bcb9b0', key = 1.05,
  } = room.lighting ?? {};
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#292e2d');
  const fill = new THREE.HemisphereLight(ceiling, bounce, ambient * 1.49);
  const overhead = new THREE.DirectionalLight(ceiling, key * 1.24);
  overhead.position.set(-5, 12, 7);
  const side = new THREE.DirectionalLight('#dfebff', key * 0.55);
  side.position.set(6, 3.5, -9);
  const activity = schoolActivities(room.id);
  const model = room.build();
  scene.add(fill, overhead, side, model, activity.group, roomDetails(room.id, activity.shadows, model.userData));
  return { scene, update: activity.update };
}

function openViewer(renderer) {
  let scene, activeRoom, activeView, pointer, frame, update;
  let elapsed = 0, previousFrame = 0, dirty = true, lost = false;
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const toggle = document.querySelector('#school-motion');
  let playing = !motion.matches;
  function play(value) {
    playing = value;
    previousFrame = 0;
    toggle.textContent = playing ? 'Ⅱ' : '▶';
    toggle.title = playing ? 'Pause activities' : 'Play activities';
    toggle.setAttribute('aria-label', toggle.title);
    schedule();
  }
  toggle.addEventListener('click', () => play(!playing));
  motion.addEventListener('change', () => play(!motion.matches));
  document.addEventListener('visibilitychange', () => {
    previousFrame = 0;
    schedule();
  });
  let yaw = 0, pitch = 0, zoom = 1;
  let width = 0, height = 0;
  const direction = new THREE.Vector3();
  const aimAt = new THREE.Vector3();

  function schedule(interaction = true) {
    dirty ||= interaction;
    if (frame || !scene || document.hidden || lost) return;
    frame = requestAnimationFrame((timestamp) => {
      frame = 0;
      if (!width || !height || lost || document.hidden) return;
      // Camera movement stays responsive even when the room itself is paused.
      if (!dirty && timestamp - previousFrame < 32) {
        if (playing) schedule(false);
        return;
      }
      if (playing && previousFrame) elapsed += Math.min(.08, (timestamp - previousFrame) / 1000);
      previousFrame = timestamp;
      dirty = false;
      update(elapsed);
      const vertical = activeView.fov / zoom;
      const narrow = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(vertical / 2)) * 0.75 / camera.aspect));
      camera.fov = clamp(Math.max(vertical, narrow), 23, 102);
      camera.updateProjectionMatrix();
      direction.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
      camera.lookAt(aimAt.copy(camera.position).add(direction));
      renderer.render(scene, camera);
      if (playing) schedule(false);
    });
  }

  function resize() {
    const bounds = canvas.parentElement.getBoundingClientRect();
    width = Math.floor(bounds.width);
    height = Math.floor(bounds.height);
    if (!width || !height) return;
    camera.aspect = width / height;
    renderer.setSize(width, height, false);
    schedule();
  }

  function setView(index) {
    activeView = activeRoom.viewpoints[index];
    camera.position.fromArray(activeView.eye);
    direction.fromArray(activeView.target).sub(camera.position);
    yaw = Math.atan2(direction.x, -direction.z);
    pitch = Math.atan2(direction.y, Math.hypot(direction.x, direction.z));
    zoom = 1;
    schedule();
  }

  function setRoom(room, changeUrl = true) {
    if (activeRoom === room) return;
    activeRoom = room;
    roomPicker.value = room.id;
    campusName.textContent = room.campus;
    sceneName.textContent = room.name;
    viewPicker.replaceChildren(...room.viewpoints.map(({ name }, i) => new Option(name, i)));
    if (changeUrl) history.replaceState(null, '', '#' + room.id);
    const previous = scene;
    ({scene, update} = createScene(room));
    previousFrame = elapsed = 0;
    if (previous) dispose(previous);
    canvas.dataset.room = room.id;
    canvas.setAttribute('aria-label', room.name + ' in 3D');
    status.hidden = true;
    setView(0);
  }

  function roomFromHash() {
    return schoolRooms.find((room) => '#' + room.id === location.hash) ?? schoolRooms[0];
  }

  function look(deltaYaw, deltaPitch) {
    yaw += deltaYaw;
    pitch = clamp(pitch + deltaPitch, -1.43, 1.43);
    schedule();
  }

  function zoomBy(multiplier) {
    zoom = clamp(zoom * multiplier, 0.79, 2.34);
    schedule();
  }

  window.addEventListener('hashchange', () => setRoom(roomFromHash(), false));
  roomPicker.addEventListener('change', () => setRoom(schoolRooms.find((room) => room.id === roomPicker.value)));
  viewPicker.addEventListener('change', () => setView(Number(viewPicker.value)));
  document.querySelector('#school-zoom-out').addEventListener('click', () => zoomBy(1 / 1.18));
  document.querySelector('#school-zoom-in').addEventListener('click', () => zoomBy(1.18));
  document.querySelector('#school-reset').addEventListener('click', () => setView(Number(viewPicker.value)));

  canvas.addEventListener('pointerdown', (event) => {
    if (pointer || event.button !== 0) return;
    pointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', (event) => {
    if (pointer?.id !== event.pointerId) return;
    look((pointer.x - event.clientX) * 0.0047, (event.clientY - pointer.y) * 0.0047);
    pointer.x = event.clientX;
    pointer.y = event.clientY;
  });
  canvas.addEventListener('lostpointercapture', (event) => {
    if (pointer?.id === event.pointerId) pointer = undefined;
  });
  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    const speed = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 0.04 : 0.00095;
    zoomBy(Math.exp(-event.deltaY * speed));
  }, { passive: false });
  canvas.addEventListener('keydown', (event) => {
    const directions = { ArrowLeft: [-0.09, 0], ArrowRight: [0.09, 0], ArrowUp: [0, 0.09], ArrowDown: [0, -0.09] };
    const direction = directions[event.key];
    if (direction) look(...direction);
    else if (event.key === '+' || event.key === '=') zoomBy(1.18);
    else if (event.key === '-') zoomBy(1 / 1.18);
    else if (event.key === 'Home' || event.key === '0') setView(Number(viewPicker.value));
    else return;
    event.preventDefault();
  });
  canvas.addEventListener('webglcontextlost', () => {
    lost = true;
    status.textContent = 'Restoring the 3D view…';
    status.hidden = false;
  });
  canvas.addEventListener('webglcontextrestored', () => {
    status.hidden = true;
    lost = false;
    schedule();
  });

  play(playing);
  populateRooms();
  setRoom(roomFromHash(), false);
  new ResizeObserver(resize).observe(canvas.parentElement);
  resize();
}

try {
  const renderer = await galleryRenderer();
  for (const name of canvas.getAttributeNames()) renderer.domElement.setAttribute(name, canvas.getAttribute(name));
  canvas.replaceWith(renderer.domElement);
  canvas = renderer.domElement;
  renderer.onDeviceLost = () => {
    status.textContent = 'The graphics device disconnected. Reload to restore the view.';
    status.hidden = false;
  };
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
  openViewer(renderer);
} catch (error) {
  console.error(error);
  status.textContent = 'The 3D view could not start. Try reloading the page in a WebGL-enabled browser.';
  document.querySelectorAll('.school-gallery button, .school-gallery select').forEach((control) => {
    control.disabled = true;
  });
}
