import * as THREE from 'three';
import { People } from './people.js';
import { gameDay } from './game-day.js';
import { galleryRenderer } from './gallery-renderer.js';
import { h } from './hud-roam.js';

function arena(football) {
  const scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(38, 16 / 9, 0.1, 250);
  const roster = new People(22);
  const sun = new THREE.DirectionalLight(0xfff1df, 2.2);
  sun.position.set(6, 8, 7);
  scene.background = new THREE.Color(0x202832);
  scene.add(roster.group, sun, new THREE.HemisphereLight(0xe4f4ff, 0xd6bd94, 1.55));
  function shape(g, color, x, y, z) {
    const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color }));
    mesh.position.set(x, y, z);
    scene.add(mesh);
    return mesh;
  }
  const box = (x, y, z, w, d, h, color) => shape(new THREE.BoxGeometry(w, h, d), color, x, y, z);
  const texture = document.createElement('canvas');
  texture.width = 2048;
  texture.height = 1024;
  const ctx = texture.getContext('2d');
  const w = football ? 109.728 : 28,
    d = football ? 48.77 : 15;
  ctx.scale(texture.width / w, texture.height / d);
  ctx.translate(w / 2, d / 2);
  const line = (x, z, l, h, c = '#fff8e6') => {
    ctx.fillStyle = c;
    ctx.fillRect(x, z, l, h);
  };
  const ring = (x, z, r) => {
    ctx.beginPath();
    ctx.arc(x, z, r, 0, Math.PI * 2);
    ctx.stroke();
  };
  ctx.strokeStyle = '#fff9ea';
  ctx.lineWidth = football ? 0.14 : 0.065;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (football) {
    line(-w / 2, -d / 2, w, d, '#416f38');
    for (let j = 0; j < 100; j++) {
      const x = (j - 50) * 0.9144;
      if (j % 10 < 5) line(x, -d / 2, 0.915, d, '#477d40');
      if (j % 5 === 0) line(x, -d / 2, 0.12, d);
      for (const z of [-23, -8, 8, 23]) line(x, z, 0.12, 0.65);
      if (j % 10 === 0 && j) {
        ctx.font = 'bold 2.5px Arial';
        ctx.fillStyle = '#f9faea';
        ctx.fillText(String(Math.min(j, 100 - j)), x, 17);
        ctx.save();
        ctx.rotate(Math.PI);
        ctx.fillText(String(Math.min(j, 100 - j)), -x, 17);
        ctx.restore();
      }
    }
  } else {
    for (let j = 0; j < 75; j++) {
      line(-14, j * 0.2 - 7.5, 28, 0.21, ['#d8a365', '#dfa96b', '#d49c61', '#e1af74'][(j * 7) % 4]);
      for (let k = -14 + (j % 5) * 0.52; k < 14; k += 2.61) line(k, j * 0.2 - 7.5, 0.008, 0.2, '#a57243');
    }
    line(-0.03, -7.5, 0.06, 15);
    ring(0, 0, 1.8);
  }
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side, 1);
    const color = side === 1 ? '#982c2d' : '#21436c';
    if (football) {
      line(45.72, -d / 2, 9.15, d, color);
      line(45.68, -d / 2, 0.15, d);
      ctx.translate(50.3, 0);
      ctx.rotate(-Math.PI / 2);
      ctx.scale(1, side);
      ctx.font = '900 4.8px Arial';
      ctx.fillStyle = '#fff7e3';
      ctx.fillText(side === 1 ? 'CHILLICOTHE' : 'RIVER CITY', 0, 0);
      box(side * 54, 1.5, 0, 0.15, 0.15, 3, 0xffce27);
      box(side * 54, 3, 0, 0.12, 5.75, 0.12, 0xffce27);
      for (const z of [-2.8, 2.8]) box(side * 54, 5.55, z, 0.12, 0.12, 5.1, 0xffce27);
    } else {
      line(8.2, -2.44, 5.8, 4.88, color);
      ctx.strokeRect(8.2, -2.44, 5.8, 4.88);
      ring(8.2, 0, 1.8);
      ctx.beginPath();
      ctx.arc(12.4, 0, 6.75, Math.PI / 2, 1.5 * Math.PI);
      ctx.stroke();
      line(12.4, -6.78, 1.6, 0.06);
      line(12.4, 6.72, 1.6, 0.06);
      box(side * 14.9, 1.68, 0, 0.18, 0.18, 3.36, 0x343940);
      box(side * 14, 3.36, 0, 2, 0.15, 0.14, 0x343940);
      box(side * 12.79, 3.42, 0, 0.065, 1.84, 1.07, 0xf8f4df);
      shape(new THREE.TorusGeometry(0.245, 0.03, 8, 24), 0xdb4424, 12.4 * side, 3.05, 0).rotation.x = Math.PI / 2;
      const net = shape(new THREE.CylinderGeometry(0.22, 0.14, 0.42, 12, 3, true), 0xfbf6ee, 12.4 * side, 2.83, 0);
      net.material.wireframe = true;
    }
    ctx.restore();
  }
  ctx.strokeRect(-w / 2, -d / 2, w, d);
  const floor = shape(new THREE.PlaneGeometry(w, d), 0xffffff, 0, 0, 0);
  floor.rotation.x = -Math.PI / 2;
  const map = new THREE.CanvasTexture(texture);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  floor.material.map = map;
  box(0, -0.14, 0, w + 12, d + 10, 0.25, football ? 0x335632 : 0x923c36);
  // Three banks of bleachers with individual spectators, drawn as two batches.
  const seats = [],
    colors = [0xa33c32, 0x17263c, 0xdbcfc2, 0x98221d, 0x38486c, 0xba8d48];
  for (let j = 0; j < 7; j++) {
    for (const s of [-1, 0, 1]) {
      const x = s * (w / 2 + 3 + j * 0.86),
        z = s ? 0 : -d / 2 - 2.5 - j * 0.86,
        l = s ? d : w + 4;
      box(x, 0.23 * j, z, s ? 0.86 : l, s ? l : 0.86, 0.46 * j + 0.46, 0x495361);
      for (let k = 0; k < l / 0.72; k++) {
        const u = -l / 2 + k * 0.72;
        if (k % 15 < 2 || Math.sin(k * 17 + j * 4 + s) > 0.92) continue;
        seats.push([x + (s ? 0 : u), 0.78 + j * 0.46, z + (s ? u : 0), k + j * 7 + s + 3]);
      }
    }
  }
  for (const head of [true, false]) {
    const fans = new THREE.InstancedMesh(
      new THREE.SphereGeometry(1, 6, 4),
      new THREE.MeshLambertMaterial(),
      seats.length
    );
    seats.forEach(([x, y, z, k], i) => {
      fans.setMatrixAt(
        i,
        new THREE.Matrix4()
          .makeScale(head ? 0.12 : 0.23, head ? 0.14 : 0.33, head ? 0.12 : 0.22)
          .setPosition(x, y + (head ? 0.39 : 0), z)
      );
      fans.setColorAt(i, new THREE.Color(head ? [0xe7b187, 0x99664f, 0xc3865c][k % 3] : colors[k % 6]));
    });
    scene.add(fans);
  }
  const ball = shape(
    new THREE.SphereGeometry(football ? 0.108 : 0.122, 16, 12),
    football ? 0x643319 : 0xe46523,
    0,
    1,
    0
  );
  if (football) ball.scale.x = 1.52;
  const shadows = new THREE.InstancedMesh(
    new THREE.CircleGeometry(0.35, 16),
    new THREE.MeshBasicMaterial({ color: 0x172019, transparent: true, opacity: 0.38 }),
    22
  );
  scene.add(shadows);
  const pivot = new THREE.Vector3();
  return {
    draw(renderer, t, wide) {
      const frame = gameDay(t, football);
      roster.begin(t);
      frame.players.forEach(({ x, z, heading, y, team }, i) => {
        roster.add({
          x,
          z,
          y: y ?? 0,
          heading,
          t: t + i * 0.33,
          anim: 'run',
          id: i,
          look: [(i * 7 + 1) % 6, team ? 0 : 1, team ? 0 : 1, i % 4],
        });
        shadows.setMatrixAt(i, new THREE.Matrix4().makeRotationX(-Math.PI / 2).setPosition(x, 0.014, z));
      });
      roster.end();
      shadows.count = frame.players.length;
      shadows.instanceMatrix.needsUpdate = true;
      ball.position.fromArray(frame.ball);
      ball.rotation.x = t * 9;
      const focus = wide ? 0 : football ? (frame.side ? -1 : 1) * 34 : frame.ball[0] * 0.62;
      camera.position.set(
        focus * 0.85,
        wide ? (football ? 62 : 17) : football ? 19 : 7.5,
        wide ? (football ? 78 : 22) : football ? 34 : 14
      );
      camera.lookAt(pivot.set(focus, football ? 1.4 : 1.28, 0));
      renderer.render(scene, camera);
      return frame;
    },
    dispose() {
      roster.group.removeFromParent();
      roster.dispose();
      map.dispose();
      scene.traverse((o) => {
        if (o.isInstancedMesh) o.dispose();
        o.geometry?.dispose();
        o.material?.dispose();
      });
    },
  };
}

export async function watchGame(hud, football = true) {
  const scoreboard = h('div', { class: 'sports-score' });
  const stage = h('div', { class: 'sports-stage' }, h('p', { text: 'Tuning in…' }));
  let wide = false;
  const button = (text, onclick, primary = false) =>
    h('button', { type: 'button', class: 'btn' + (primary ? ' primary' : ''), text, onclick });
  const angle = button('Wide camera', () => {
    wide = !wide;
    angle.textContent = wide ? 'Follow play' : 'Wide camera';
  });
  const close = button('Resume', () => hud.emit('resume'));
  hud.open(
    h(
      'section',
      { class: 'town-panel sports-tv' },
      h('p', { class: 'eyebrow', text: 'Jerseys Sports Grill · Simulated live games' }),
      scoreboard,
      stage,
      h(
        'div',
        { class: 'town-actions' },
        button('Football', () => watchGame(hud, true), football),
        button('Basketball', () => watchGame(hud, false), !football),
        angle,
        close
      )
    )
  );
  close.focus();
  let ended = false,
    renderer,
    game,
    request,
    last = 0;
  hud.closePreview = () => {
    ended = true;
    cancelAnimationFrame(request);
    game?.dispose();
    renderer?.dispose();
    renderer?.forceContextLoss?.();
  };
  try {
    renderer = await galleryRenderer();
    if (ended) {
      renderer.dispose();
      return;
    }
    renderer.setSize(1152, 648, false);
    stage.replaceChildren(renderer.domElement);
    game = arena(football);
    function render(now) {
      if (ended) return;
      if (now - last >= 32) {
        last = now;
        const frame = game.draw(renderer, Date.now() / 1000, wide);
        const { score, quarter, clock, call } = frame;
        const text =
          'CHILLICOTHE  ' +
          score[0] +
          '     RIVER CITY  ' +
          score[1] +
          '     Q' +
          quarter +
          '  ' +
          clock +
          '    ·    ' +
          call;
        if (scoreboard.textContent !== text) scoreboard.textContent = text;
      }
      request = requestAnimationFrame(render);
    }
    render(performance.now());
  } catch (err) {
    if (!ended) {
      stage.textContent = 'Broadcast unavailable.';
      console.warn(err);
    }
  }
}
