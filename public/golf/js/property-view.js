import * as THREE from 'three';
import { houseFire } from './house-fire.js';
import { h } from './hud-roam.js';
import { MAT, GeoBuffer, buildBuilding } from './houses.js';
import { renderModel } from './garage-renderer.js';
import { designedHome, PLOT_ID, PLANS, ROOFS, FINISHES } from './property.js';
const button = (text, onclick, disabled = false, primary = false) =>
  h('button', { type: 'button', class: 'btn' + (primary ? ' primary' : ''), text, onclick, disabled });
const row = (...children) => h('div', { class: 'town-actions' }, ...children);
function model(canvas, plan) {
  const buf = new GeoBuffer();
  buildBuilding(buf, designedHome(plan), { ground: () => 0 });
  buf.mat.forEach((mat, i) => {
    if (mat === MAT.GLASS) buf.col.splice(i * 3, 3, 0.068, 0.105, 0.135);
  });
  const scene = new THREE.Scene(),
    camera = new THREE.OrthographicCamera(-13, 13, 6, -6, 0.1, 120);
  scene.background = new THREE.Color('#314941');
  const key = new THREE.DirectionalLight(0xfff5df, 2.2);
  key.position.set(4, 8, 6);
  const geometry = new THREE.BufferGeometry();
  for (const [name, array] of [
    ['position', buf.pos],
    ['normal', buf.nrm],
    ['color', buf.col],
  ])
    geometry.setAttribute(name, new THREE.Float32BufferAttribute(array, 3));
  geometry.setIndex(buf.idx);
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(95, 0, 870);
  scene.add(mesh, key, new THREE.HemisphereLight(0xfffeed, 0xa1ab97, 1.7));
  camera.position.set(10, 8, 32);
  camera.lookAt(0, 3.25, 0);
  const cancel = renderModel(canvas, scene, camera);
  return () => {
    cancel();
    geometry.dispose();
    material.dispose();
  };
}
export function propertyDesk(t, plan = [0, 0, 0], message = '') {
  const r = t.r;
  t.wallet.refresh();
  const { homes, land, plan: built } = t.state.property;
  const cash = t.wallet.cash;
  const here = r.inside?.b;
  const allowed =
    ['foot', 'interior'].includes(r.player.mode) &&
    !t.state.active &&
    !r.teeFavor?.active &&
    !r.streetJobs?.active &&
    !r.heatState?.level &&
    !r.circuit?.active;
  const buy = async (item, id) => {
    const result = await t.update(
      { type: 'property', item, id, plan },
      () => t.panel?.isConnected && (item !== 'house' || r.inside?.b.id === id)
    );
    if (t.panel?.isConnected)
      propertyDesk(
        t,
        plan,
        result.status === 'purchased'
          ? 'Saved · $' + -result.delta + ' paid'
          : 'Could not purchase. Check your balance.'
      );
  };
  const content = [
    row(
      button('Close', () => t.close()),
      button('Home tours', () => t.visit(t.doors.realty), !allowed || !t.doors.realty),
      r.homes?.homes.length ? button('Homes for sale', () => r.homes.market(), false, true) : null // home-life.js
    ),
    h('p', {
      text:
        '$' +
        cash +
        ' available · ' +
        homes.length +
        ' of 12 existing homes owned. Purchases and construction stay in this browser.',
    }),
    h('p', { role: 'status', text: message }),
  ];
  const eligible =
    here?.kind === 'house' &&
    !here.name &&
    r.doorById.get(here.id)?.allowed &&
    here.door &&
    !r.world.safeZoneAt(...here.door);
  if (eligible && !homes.includes(here.id))
    content.push(
      button(
        'Buy this house · $90',
        () => buy('house', here.id),
        !allowed || cash < 90 || homes.length >= 12,
        true
      )
    );
  else if (!homes.includes(here?.id))
    content.push(
      h('p', {
        class: 'town-hint',
        text: 'Walk inside an available house to buy it. Visit your homes on foot between jobs.',
      })
    );
  for (const id of homes) {
    const d = r.doorById.get(id);
    if (d?.allowed)
      content.push(
        row(
          button(
            (r.hud.street(d.x, d.z, d.heading).split(' · ').pop() || 'House') +
              ' · #' +
              id +
              (here?.id === id ? ' · Here' : ' · Visit'),
            () => t.visit(d),
            !allowed || here?.id === id
          )
        )
      );
  }
  const lot = r.doorById.get(PLOT_ID);
  content.push(h('h2', { text: 'Adam Drive · ' + (built ? 'Built' : land ? 'Land owned' : 'Vacant lot') }));
  if (!lot)
    content.push(
      row(
        button('Visit lot', () => t.visit({ x: -95, z: -857, heading: 0, openAir: true }), !allowed),
        !land ? button('Buy land · $35', () => buy('land'), !allowed || cash < 35, true) : null
      )
    );
  const canvas = h('canvas', { width: 936, height: 432, 'aria-label': 'House model' });
  canvas.style.cssText = 'width:100%;max-height:31dvh;object-fit:contain;border-radius:8px';
  content.push(canvas);
  if (built) {
    content.push(h('p', { text: [PLANS[built[0]].name, FINISHES[built[1]][0], ROOFS[built[2]][0]].join(' · ') }));
    if (lot) content.push(button('Visit your custom home', () => t.visit(lot), !allowed || here === lot.b, true));
    else content.push(button('Reload city to see construction', () => location.reload(), !allowed, true));
    if (lot) {
      content.push(h('p', { class: 'town-hint', text: 'A 32-second fire scene at your Adam Drive house. Only you see it. Your home stays intact.' }));
      content.push(button(r.houseFire ? 'Stop fire scene' : 'View house fire', async () => {
        if (r.houseFire) {
          r.houseFire.dispose();
          r.houseFire = null;
          propertyDesk(t);
          return;
        }
        await t.visit({ x: -95, z: -853, heading: 0, openAir: true });
        if (r.player.mode !== 'foot' || Math.hypot(r.player.x + 95, r.player.z + 853) > 4) return;
        r.cam.pitch = -.045;
        r.houseFire = houseFire(r, lot, built);
      }, !allowed && !r.houseFire));
    }
  } else {
    [PLANS, FINISHES, ROOFS].forEach((choices, i) =>
      content.push(
        row(
          ...choices.map((option, j) =>
            button(
              option.name ?? option[0],
              () =>
                propertyDesk(
                  t,
                  plan.map((v, k) => (i === k ? j : v))
                ),
              false,
              j === plan[i]
            )
          )
        )
      )
    );
    content.push(
      h('p', {
        class: 'town-hint',
        text: 'Choose a plan, exterior and roof. Construction is permanent and appears after reloading the city.',
      }),
      button(
        'Build · $' + PLANS[plan[0]].price,
        () => buy('build'),
        !land || !allowed || cash < PLANS[plan[0]].price,
        true
      )
    );
  }
  t.show('Homes & land', content, 'Gaslight Real Estate');
  t.stopPreview = model(canvas, built ?? plan);
}
