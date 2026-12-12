import * as THREE from 'three';
import { People, LOOKS } from './people.js';
import { CHOICES, DEFAULT_LOOK, VOLUNTEER_LOOK, HAIR_COLOURS, HAIRCUTS, hairIndex, haircut, hairColour } from './appearance.js';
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
  const canvas = h('canvas', { width: 520, height: 800, 'aria-label': 'Your city avatar' });
  const head = new THREE.Matrix4();
  let cancel, turned = false, portrait = false;
  const draw = () => {
    cancel?.();
    actor.begin();
    actor.add({ x: 0, y: 0, z: 0, heading: turned ? Math.PI : 0, look });
    actor.end();
    // Aim relative to the animated joint rather than the nominal standing
    // height. Otherwise switching outfits can clip the top of a tall cut.
    actor.parts.head.getMatrixAt(0, head);
    const y = portrait ? head.elements[13] + .102 : .91;
    camera.zoom = portrait ? 3.65 : 1;
    camera.position.set(1.1, y + .34, -4);
    camera.lookAt(0, y, 0);
    camera.updateProjectionMatrix();
    cancel = renderModel(canvas, scene, camera);
  };
  const choices = CHOICES.map(([title, key, names], index) => {
    const hair = key === 'hair';
    const swatches = hair ? HAIR_COLOURS : names;
    const box = h('div', { class: 'look-colours', role: 'group', 'aria-label': title });
    const label = h('span');
    swatches.forEach((name, i) => {
      const button = h('button', { type: 'button', title: name, 'aria-label': name,
        onclick: () => { look[index] = hair ? hairIndex(haircut(look[index]), i) : i; refresh(); } });
      button.style.setProperty('--chip', '#' + LOOKS[key][i].toString(16).padStart(6, '0'));
      box.append(button);
    });
    return { row: h('div', {}, h('strong', { text: title }), label, box), update() {
      const selected = hair ? hairColour(look[index]) : look[index];
      label.textContent = swatches[selected];
      Array.from(box.children).forEach((b, i) => b.setAttribute('aria-pressed', String(i === selected)));
    } };
  });
  function refresh() {
    choices.forEach(c => c.update());
    cuts.forEach((button, i) => {
      const selected = i === haircut(look[3]);
      button.classList.toggle('on', selected);
      button.setAttribute('aria-pressed', String(selected));
    });
    draw();
  }
  const action = (text, onclick, style = '') => h('button', { type: 'button', class: 'btn ' + style, text, onclick });
  const cuts = HAIRCUTS.map((name, i) => action(name, () => {
    look[3] = hairIndex(i, hairColour(look[3]));
    refresh();
  }, 'small'));
  const zoom = action('Portrait', () => {
    portrait = !portrait;
    zoom.textContent = portrait ? 'Full body' : 'Portrait';
    draw();
  }, 'small');
  const controls = h('div', { style: 'display:flex;flex-wrap:wrap;justify-content:center;gap:5px' },
    zoom, action('Turn around', () => { turned = !turned; draw(); }, 'small'));
  const styles = h('div', { role: 'group', 'aria-label': 'Haircut' },
    h('strong', { text: 'Haircut' }),
    h('div', { style: 'display:flex;flex-wrap:wrap;gap:5px;margin-top:6px' },
      ...[0, 2].map(i => h('div', { style: 'display:grid;grid-template-columns:1fr 1fr;gap:5px;flex:auto' },
        ...cuts.slice(i, i + 2)))));
  const reset = preset => { look.splice(0, look.length, ...preset); refresh(); };
  hud.open(h('div', { class: 'look-editor' }, h('h1', { class: 'title small', text: 'Your avatar' }),
    h('div', { class: 'look-grid' },
      h('div', { class: 'look-preview' }, canvas, controls),
      h('div', { class: 'look-options' }, ...choices.map(c => c.row), styles)),
    h('div', { class: 'look-actions' }, action('Reset', () => reset(DEFAULT_LOOK), 'text-btn'),
      unlocked ? action('Volunteer outfit', () => reset(VOLUNTEER_LOOK)) : null,
      action('Cancel', () => hud.emit('resume')),
      action('Save look', () => hud.emit('save-look', look), 'primary'))));
  hud.closePreview = () => { cancel?.(); actor.dispose(); };
  refresh();
}
