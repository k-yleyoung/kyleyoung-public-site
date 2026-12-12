import * as THREE from 'three';
import { h } from './hud-roam.js';
import { People } from './people.js';
import { CHOICES } from './appearance.js';
import { OUTFIT_NAMES } from './street-outfits.js';
import { renderModel } from './garage-renderer.js';
import { PARK_SHOPS } from './park-center.js';
import { storefrontFor } from './storefronts.js';
import { arcadeTenant, atStation, COLLECTIONS, Hangers, tryGarments } from './retail.js';
import { openStarRun } from './retail-arcade.js';

const button = (text, onclick, disabled = false, primary = false) =>
  h('button', { type: 'button', class: 'btn' + (primary ? ' primary' : ''), text, onclick, disabled });
const row = (...items) => h('div', { class: 'town-actions' }, ...items);
const hint = (text) => h('p', { class: 'town-hint', text });
const garments = ['Polo', ...OUTFIT_NAMES];

export function shopDirectory(town, content) {
  const r = town.r;
  const busy =
    town.state.active ||
    r.teeFavor?.active ||
    r.streetJobs?.active ||
    town.heist?.run ||
    r.roadside?.active ||
    r.circuit?.active;
  const canVisit = ['foot', 'interior'].includes(r.player.mode) && !busy && !r.heatState?.level;
  const place = (door, name, note) => {
    if (!door?.allowed) return;
    content.push(
      h(
        'article',
        { class: 'town-row' },
        h('div', {}, h('strong', { text: name }), hint(note)),
        row(
          button(
            'Mark',
            () => {
              if (town.state.active) return;
              town.waypoint =
                door === town.doors.shops ? 'shops' : door === town.doors.walmart ? 'walmart' : [door.x, door.z];
              town.close();
              town.hud.toast('Marked · ' + name);
            },
            !!busy,
          ),
          button('Visit', () => town.visit(door), !canVisit),
        ),
      ),
    );
  };
  content.push(
    h('h2', { text: 'Fitting rooms' }),
    hint('Try any look for free. Save up to three outfits to share between shops.'),
  );
  place(town.doors.shops, 'Park Center', 'Clifton’s Couture at the gown display · Shoe Sensation at the shoe counter');
  const doors = r.doors.filter((d) => d.allowed && arcadeTenant(d.b));
  if (doors.length) {
    content.push(
      h('h2', { text: 'Streetwear & arcade' }),
      hint(
        'Choose an outfit at the clothing display or play a store robbery at the star counter. Both shops are fictional.',
      ),
    );
    for (const d of doors) {
      const t = arcadeTenant(d.b);
      place(d, t.name, t.line + ' · ' + t.game);
    }
  }
  const rogers = r.doors.find((d) => d.allowed && storefrontFor(d.b)?.kind === 'armory');
  const walmart = town.doors.walmart ?? r.doors.find((d) => d.allowed && d.b.venue === 'supercenter');
  if (rogers || walmart) content.push(h('h2', { text: 'Also visit' }));
  place(rogers, 'Rogers Pawn & Gun', 'General merchandise and collector finishes');
  place(walmart, 'Walmart Supercenter', 'Complete a grocery pickup order');
  if (!canVisit) content.push(hint('Finish your activity and return on foot without a wanted level to use Visit.'));
  town.show('Shop directory', content, 'Town guide');
}

export function retailCounter(town, id) {
  const inside = town.r.inside,
    tenant = arcadeTenant(inside?.b);
  const park = inside?.b.parkTenants && ['fitting', 'shoes'].includes(id);
  if (!park && !(tenant && ['retail-arcade', 'retail-fitting'].includes(id))) return false;
  if (park && town.task?.[1] === id) return false;
  if (!atStation(town, inside, id)) return true;
  if (id === 'retail-arcade') openStarRun(town, inside, tenant);
  else fittingRoom(town, inside, id, tenant ?? { ...PARK_SHOPS[id], key: id, ink: PARK_SHOPS[id].sign });
  return true;
}

function fittingRoom(town, inside, id, brand) {
  const r = town.r,
    hangers = (town.hangers ??= new Hangers());
  if (hangers.storage) hangers.refresh();
  const valid = () => atStation(town, inside, id) && town.panel === panel && panel.isConnected;
  let clothes,
    selected = '',
    yaw = 0,
    saving = false;
  const preview = h('canvas', {
    width: 440,
    height: 680,
    'aria-label': 'Outfit preview',
    style: 'display:block;width:100%;max-width:212px;border-radius:.65rem;',
  });
  const turn = button('Turn around', () => {
    yaw = yaw ? 0 : Math.PI;
    refresh();
  });
  const label = h('p', { class: 'town-hint' });
  const title = h('h2');
  const options = h('div', { style: 'display:grid;gap:.3rem;' });
  const status = h('p', { role: 'status', class: 'town-hint', text: 'Preview only until you choose Wear outfit.' });
  const collection = COLLECTIONS[brand.key];
  const choose = (outfit, name) => {
    selected = name;
    clothes = outfit.slice();
    saving = false;
    refresh();
  };
  const presets = collection.map(([name, ...outfit]) => button(name, () => choose(outfit, name)));
  const worn = button('My clothes', () =>
    choose([r.wardrobe.outfit, r.cityLook[1], r.cityLook[2], r.wardrobe.pack], 'My clothes'),
  );
  const top = button('', () => {
    clothes[1] = (clothes[1] + 1) % CHOICES[1][2].length;
    selected = 'Custom';
    refresh();
  });
  const pants = button('', () => {
    clothes[2] = (clothes[2] + 1) % CHOICES[2][2].length;
    selected = 'Custom';
    refresh();
  });
  const bag = button('', () => {
    clothes[3] = !clothes[3];
    selected = 'Custom';
    refresh();
  });
  const wear = button(
    'Wear outfit',
    () => {
      const draft = tryGarments(r.cityLook, r.wardrobe, clothes);
      if (!valid() || !draft) return;
      town.close();
      town.hud.emit('save-look', draft);
      r.sfx('pickup');
    },
    false,
    true,
  );
  const slots = row();
  const save = button('Save outfit', () => {
    saving = !saving;
    redrawSlots();
    status.textContent = saving
      ? 'Choose an empty hanger or replace a saved look.'
      : 'Use a hanger to try on its saved look.';
  });
  function redrawSlots() {
    save.textContent = saving ? 'Cancel save' : 'Save outfit';
    slots.replaceChildren(
      ...hangers.slots.map((stored, i) => {
        const item = stored ? CHOICES[1][2][stored[1]] + ' ' + garments[stored[0] + 1] : 'Empty';
        const action = saving ? (stored ? 'Replace ' : 'Save to ') : '';
        return button(
          action + (i + 1) + ' · ' + item,
          () => {
            if (!valid()) return;
            if (saving) {
              const saved = hangers.save(i, clothes);
              saving = false;
              status.textContent = saved
                ? 'Outfit saved on hanger ' + (i + 1) + '.'
                : 'Storage unavailable. Saved for this visit only.';
              redrawSlots();
            } else if (stored) {
              choose(stored, 'Hanger ' + (i + 1));
              status.textContent = 'Loaded hanger ' + (i + 1) + ' for a fitting.';
            }
            save.focus({ preventScroll: true });
          },
          !saving && !stored,
        );
      }),
    );
  }
  options.append(title, label, ...presets, worn);
  const studio = h(
    'div',
    { style: 'display:grid;grid-template-columns: minmax(0, 42%) minmax(0, 1fr);gap:.7rem;align-items:center;' },
    h('div', { style: 'display:grid;gap:.42rem;justify-items:center;' }, preview, turn),
    options,
  );
  town.show(
    brand.name,
    [
      studio,
      row(top, pants, bag),
      row(
        wear,
        save,
        button('Leave', () => town.close()),
      ),
      status,
      slots,
    ],
    'Fitting room',
  );
  const panel = town.panel;
  const actor = new People(1),
    scene = new THREE.Scene(),
    camera = new THREE.OrthographicCamera(-0.685, 0.685, 1.058, -1.058, 0.05, 12);
  scene.background = new THREE.Color(brand.ink);
  camera.position.set(1.1, 1.28, -4);
  camera.lookAt(0, 0.91, 0);
  const floor = new THREE.Mesh(
    new THREE.CylinderGeometry(0.575, 0.61, 0.086, 48),
    new THREE.MeshStandardMaterial({ color: 0xb59374 }),
  );
  floor.position.y = -0.043;
  const key = new THREE.DirectionalLight(0xffedd6, 2.32),
    rim = new THREE.DirectionalLight(0xf7d5a3, 2);
  key.position.set(2, 4, -3);
  rim.position.set(-2, 1, 2);
  scene.add(actor.group, floor, key, rim, new THREE.HemisphereLight(0xf4fbff, 0xc6a180, 1.65));
  let cancel;
  function refresh() {
    const draft = tryGarments(r.cityLook, r.wardrobe, clothes);
    if (!draft) return;
    title.textContent = selected;
    label.textContent = garments[clothes[0] + 1] + ' · ' + CHOICES[1][2][clothes[1]] + ' / ' + CHOICES[2][2][clothes[2]];
    top.textContent = 'Top · ' + CHOICES[1][2][clothes[1]];
    pants.textContent = 'Pants · ' + CHOICES[2][2][clothes[2]];
    bag.textContent = clothes[3] ? 'Remove pack' : 'Add pack';
    for (const b of [...presets, worn]) {
      b.classList.toggle('primary', b.textContent === selected);
      b.setAttribute('aria-pressed', String(b.textContent === selected));
    }
    cancel?.();
    actor.begin(0, camera.position, { reducedMotion: true });
    actor.add({ ...draft.style, look: draft.look, id: 'local-avatar', x: 0, y: 0, z: 0, heading: yaw });
    actor.end();
    cancel = renderModel(preview, scene, camera);
    redrawSlots();
  }
  town.stopPreview = () => {
    cancel?.();
    actor.dispose();
    floor.geometry.dispose();
    floor.material.dispose();
  };
  choose(collection[0].slice(1), collection[0][0]);
}
