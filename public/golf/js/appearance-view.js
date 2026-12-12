import * as THREE from 'three';
import { People, LOOKS } from './people.js';
import { CHOICES, DEFAULT_LOOK, VOLUNTEER_LOOK } from './appearance.js';
import { renderModel } from './garage-renderer.js';
import { h } from './hud-roam.js';

export function editAppearance(hud, current, unlocked) {
  const look = current.slice();
  const actor = new People(1);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#263c35');
  const key = new THREE.DirectionalLight(0xfff0df, 2.35);
  key.position.set(2, 4, -3);
  const rim = new THREE.DirectionalLight(0xffd88d, 2.2);
  rim.position.set(-1, 1, 1);
  scene.add(actor.group, key, rim, new THREE.HemisphereLight(0xf4fbff, 0xb9a893, 1.7));
  const camera = new THREE.OrthographicCamera(-.67, .67, 1.03, -1.03, .05, 10);
  camera.position.set(1.1, 1.25, -4);
  camera.lookAt(0, .91, 0);
  const canvas = h('canvas', { width: 390, height: 600, 'aria-label': 'Your city avatar' });
  let cancel, turned = false;
  const draw = () => {
    cancel?.();
    actor.begin();
    actor.add({ x: 0, y: 0, z: 0, heading: turned ? Math.PI : 0, look });
    actor.end();
    cancel = renderModel(canvas, scene, camera);
  };
  const choices = CHOICES.map(([title, key, names], index) => {
    const box = h('div', { class: 'look-colours', role: 'group', 'aria-label': title });
    const label = h('span');
    names.forEach((name, i) => {
      const button = h('button', { type: 'button', title: name, 'aria-label': name,
        onclick: () => { look[index] = i; refresh(); } });
      button.style.setProperty('--chip', '#' + LOOKS[key][i].toString(16).padStart(6, '0'));
      box.append(button);
    });
    return { row: h('div', {}, h('strong', { text: title }), label, box), update() {
      label.textContent = names[look[index]];
      Array.from(box.children).forEach((b, i) => b.setAttribute('aria-pressed', String(i === look[index])));
    } };
  });
  function refresh() {
    choices.forEach(c => c.update());
    draw();
  }
  const action = (text, onclick, style = '') => h('button', { type: 'button', class: 'btn ' + style, text, onclick });
  const reset = preset => { look.splice(0, look.length, ...preset); refresh(); };
  hud.open(h('div', { class: 'look-editor' }, h('h1', { class: 'title small', text: 'Your avatar' }),
    h('div', { class: 'look-grid' },
      h('div', { class: 'look-preview' }, canvas, action('Turn around', () => { turned = !turned; draw(); }, 'small')),
      h('div', { class: 'look-options' }, ...choices.map(c => c.row))),
    h('div', { class: 'look-actions' }, action('Reset', () => reset(DEFAULT_LOOK), 'text-btn'),
      unlocked ? action('Volunteer outfit', () => reset(VOLUNTEER_LOOK)) : null,
      action('Cancel', () => hud.emit('resume')),
      action('Save look', () => hud.emit('save-look', look), 'primary'))));
  hud.closePreview = () => { cancel?.(); actor.dispose(); };
  refresh();
}
