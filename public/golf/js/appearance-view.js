import * as THREE from 'three';
import { People, LOOKS } from './people.js';
import { OUTFIT_NAMES } from './street-outfits.js';
import {
  CLASSIC,
  cleanStyle,
  CHOICES,
  DEFAULT_LOOK,
  VOLUNTEER_LOOK,
  HAIR_COLOURS,
  HAIRCUTS,
  hairIndex,
  haircut,
  hairColour,
} from './appearance.js';
import { renderModel } from './garage-renderer.js';
import { h } from './hud-roam.js';

export function editAppearance(hud, current, unlocked, currentStyle) {
  const style = { ...cleanStyle(currentStyle) };
  const look = current.slice();
  const actor = new People(1);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#263c35');
  const key = new THREE.DirectionalLight(0xfff0df, 2.35);
  key.position.set(2, 4, -3);
  const rim = new THREE.DirectionalLight(0xffd88d, 2.2);
  rim.position.set(-1, 1, 1);
  scene.add(actor.group, key, rim, new THREE.HemisphereLight(0xf4fbff, 0xb9a893, 1.7));
  const camera = new THREE.OrthographicCamera(-0.67, 0.67, 1.03, -1.03, 0.05, 10);
  const canvas = h('canvas', { width: 520, height: 800, 'aria-label': 'Your city avatar' });

  let cancel,
    turned = false,
    portrait = false;
  const draw = () => {
    cancel?.();
    actor.begin(0, camera.position, { reducedMotion: true });
    actor.add({ ...style, id: 'local-avatar', x: 0, y: 0, z: 0, heading: turned ? Math.PI : 0, look });
    actor.end();
    // Aim relative to the animated joint rather than the nominal standing
    // height. Otherwise switching outfits can clip the top of a tall cut.
    const head = actor.headJoint;
    const y = portrait ? head.elements[13] + 0.108 : 0.91;
    camera.zoom = portrait ? 3.65 : 1;
    camera.position.set(1.1, y + 0.34, -4);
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
      const button = h('button', {
        type: 'button',
        title: name,
        'aria-label': name,
        onclick: () => {
          look[index] = hair ? hairIndex(haircut(look[index]), i) : i;
          refresh();
        },
      });
      button.style.setProperty('--chip', '#' + LOOKS[key][i].toString(16).padStart(6, '0'));
      box.append(button);
    });
    return {
      row: h('div', {}, h('strong', { text: title }), label, box),
      update() {
        const selected = hair ? hairColour(look[index]) : look[index];
        label.textContent = swatches[selected];
        Array.from(box.children).forEach((b, i) => b.setAttribute('aria-pressed', String(i === selected)));
      },
    };
  });
  function refresh() {
    choices.forEach((c) => c.update());
    for (const { button, active } of selectors) {
      button.classList.toggle('on', active());
      button.setAttribute('aria-pressed', String(active()));
    }
    cuts.forEach((button, i) => {
      const selected = i === haircut(look[3]);
      button.classList.toggle('on', selected);
      button.setAttribute('aria-pressed', String(selected));
    });
    draw();
  }
  const action = (text, onclick, style = '') => h('button', { type: 'button', class: 'btn ' + style, text, onclick });
  const selectors = [];
  function select(label, active, change) {
    const button = action(
      label,
      () => {
        change();
        refresh();
      },
      'small',
    );
    selectors.push({ button, active });
    return button;
  }
  const group = (title, buttons) =>
    h(
      'div',
      { role: 'group', 'aria-label': title },
      h('strong', { text: title }),
      h('div', { class: 'look-switches' }, ...buttons),
    );
  const faces = group(
    'Face',
    ['Classic', 'Narrow', 'Square', 'Round'].map((name, i) =>
      select(
        name,
        () => (style.face & 3) === i,
        () => {
          style.face = (style.face & 12) | i;
        },
      ),
    ),
  );
  const accents = group(
    'Details',
    ['Glasses', 'Beard'].map((name, i) =>
      select(
        name,
        () => !!(style.face & (4 << i)),
        () => {
          style.face ^= 4 << i;
        },
      ),
    ),
  );
  const garments = group(
    'Outerwear',
    ['Polo', ...OUTFIT_NAMES].map((name, i) =>
      select(
        name,
        () => style.outfit === i - 1,
        () => {
          style.outfit = i - 1;
        },
      ),
    ),
  );
  const pack = group('Accessories', [
    select(
      'Daypack',
      () => style.pack,
      () => {
        style.pack = !style.pack;
      },
    ),
  ]);
  const cuts = HAIRCUTS.map((name, i) =>
    action(
      name,
      () => {
        look[3] = hairIndex(i, hairColour(look[3]));
        refresh();
      },
      'small',
    ),
  );
  const zoom = action(
    'Portrait',
    () => {
      portrait = !portrait;
      zoom.textContent = portrait ? 'Full body' : 'Portrait';
      draw();
    },
    'small',
  );
  const controls = h(
    'div',
    { style: 'display:flex;flex-wrap:wrap;justify-content:center;gap:5px' },
    zoom,
    action(
      'Turn around',
      () => {
        turned = !turned;
        draw();
      },
      'small',
    ),
  );
  const facePanel = h(
    'div',
    { class: 'look-options' },
    faces,
    choices[0].row,
    choices[3].row,
    group('Haircut', cuts),
    accents,
  );
  const outfitPanel = h('div', { class: 'look-options' }, garments, choices[1].row, choices[2].row, pack);
  const show = (close) => {
    portrait = close;
    zoom.textContent = portrait ? 'Full body' : 'Portrait';
    turned = false;
    facePanel.hidden = !close;
    outfitPanel.hidden = close;
    for (const [b, active] of [
      [faceBtn, close],
      [clothesBtn, !close],
    ]) {
      b.classList.toggle('on', active);
      b.setAttribute('aria-pressed', String(active));
    }
    refresh();
  };
  const faceBtn = action('Face & hair', () => show(true), 'small');
  const clothesBtn = action('Clothing', () => show(false), 'small');
  const reset = (preset) => {
    look.splice(0, look.length, ...preset);
    Object.assign(style, CLASSIC);
    show(false);
  };
  hud.open(
    h(
      'div',
      { class: 'look-editor' },
      h('h1', { class: 'title small', text: 'Your avatar' }),
      h(
        'div',
        { class: 'look-grid' },
        h('div', { class: 'look-preview' }, canvas, controls),
        h(
          'div',
          { class: 'look-sections' },
          h('div', { class: 'look-switches', role: 'group', 'aria-label': 'Edit appearance' }, clothesBtn, faceBtn),
          outfitPanel,
          facePanel,
        ),
      ),
      h(
        'div',
        { class: 'look-actions' },
        action('Reset', () => reset(DEFAULT_LOOK), 'text-btn'),
        unlocked ? action('Volunteer outfit', () => reset(VOLUNTEER_LOOK)) : null,
        action('Cancel', () => hud.emit('resume')),
        action('Save look', () => hud.emit('save-look', { look, style }), 'primary'),
      ),
    ),
  );
  hud.closePreview = () => {
    cancel?.();
    actor.dispose();
  };
  show(false);
}
