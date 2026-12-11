import * as THREE from 'three';
import { SURFACE } from './config.js';
import { COUNTRY_CLUB, teeSet } from './golf-courses.js';
import { Mesher } from './vehicles-view.js';

const BOARD_W = 1.08;
const BOARD_H = 0.66;
const FACE_Y = 0.87;
const WOOD = 0x584431;
const GREEN = 0x284f44;
const CLUB_TEES = [{ name: 'Gold', color: '#d9a520' }, { name: 'Black', color: '#282825' }];
const WHITE_TEE = { name: 'White', color: '#eceddf' };
const OFFSETS = [SURFACE.ROUGH, SURFACE.FAIRWAY].flatMap(surface => {
  const across = surface === SURFACE.ROUGH ? [3.4, 4.5, 5.8, 7.1, 8.6, 9.8] : [6.5, 7.8, 9.8];
  const along = surface === SURFACE.ROUGH ? [1.5, 0.0, -1.8, 3.1, -3.4] : [-2.9, -4.3];
  return across.flatMap(lateral => along.flatMap(forward =>
    [1, -1].map(side => [lateral * side, forward, surface])));
});

export function teeMarkerPaint(course, tee) {
  return teeSet(course, tee.set) ?? (course.singleLoop ? WHITE_TEE : CLUB_TEES[tee.loop === 2 ? 1 : 0]);
}

function localTrees(world, x, z) {
  const tree = world.trees ?? [];
  const nearby = [];
  for (let i = 0; i < tree.length; i += 5) {
    if (Math.abs(tree[i] - x) < 13 && Math.abs(tree[i + 1] - z) < 13)
      nearby.push([tree[i], tree[i + 1], Math.min(1.1, 0.54 + tree[i + 2] * 0.022)]);
  }
  return nearby;
}

/** Keep boards off tee pads and paths, favouring rough over the mown shoulder behind a tee. */
export function planTeeBoards(world, courses) {
  if (!world.surfaceAt) return [];
  const boards = [];
  const otherTees = courses.flatMap(course => course.holes.flatMap(hole => hole.tees));
  for (const course of courses) for (const hole of course.holes) {
    const tee = hole.tees.find(t => t.set === course.defaultTee) ?? hole.tees[0];
    const path = tee?.path ?? hole.path;
    if (!tee || !path?.[1]) continue;
    const [tx, tz] = tee.pos;
    const bearing = Math.atan2(path[1][0] - tx, path[1][1] - tz);
    const dx = Math.sin(bearing), dz = Math.cos(bearing);
    const trees = localTrees(world, tx, tz);
    const clear = (x, z, surface) => world.surfaceAt(x, z) === surface
      && (!world.streetSurfaceAt || world.streetSurfaceAt(x, z) === surface)
      && !world.buildingAt?.(x, z, true);
    let site = null;
    for (const [lateral, forward, surface] of OFFSETS) {
      const x = tx + dx * forward - dz * lateral;
      const z = tz + dz * forward + dx * lateral;
      const yaw = Math.atan2(tx - x, tz - z);
      const alongX = Math.cos(yaw) * 0.61, alongZ = -Math.sin(yaw) * 0.61;
      if (!clear(x, z, surface) || !clear(x + alongX, z + alongZ, surface) || !clear(x - alongX, z - alongZ, surface)) continue;
      if (world.normalAt(x, z)[1] < 0.91) continue;
      if (trees.some(([a, b, radius]) => (x - a) ** 2 + (z - b) ** 2 < radius ** 2)) continue;
      if (otherTees.some(other => (other.pos[0] - x) ** 2 + (other.pos[1] - z) ** 2 < 3.1 ** 2)) continue;
      if (boards.some(other => (other.x - x) ** 2 + (other.z - z) ** 2 < 2.3 ** 2)) continue;
      site = { x, z, yaw, y: world.heightAt(x, z) };
      break;
    }
    if (!site) continue;
    const order = course.teeSets
      ? [...hole.tees].sort((a, b) => b.yards - a.yards) : hole.tees;
    const rows = order.map(t => ({ ...teeMarkerPaint(course, t), yards: t.yards, par: t.par }));
    const number = course.singleLoop || hole.tees.length < 2 ? String(hole.n)
      : hole.n + ' / ' + (hole.n + course.holes.length);
    boards.push({ ...site, courseId: course.id, number, par: tee.par, rows,
      anchor: tee.pos, route: path, bearing });
  }
  return boards;
}

function sketchHole(ctx, board) {
  const [tx, tz] = board.anchor;
  const sin = Math.sin(board.bearing), cos = Math.cos(board.bearing);
  const points = board.route.map(([x, z]) => [
    -(x - tx) * cos + (z - tz) * sin,
    (x - tx) * sin + (z - tz) * cos,
  ]);
  const minX = Math.min(...points.map(([x]) => x)), maxX = Math.max(...points.map(([x]) => x));
  const minY = Math.min(...points.map(([, y]) => y)), maxY = Math.max(...points.map(([, y]) => y));
  const scale = Math.min(77 / Math.max(1, maxX - minX), 84 / Math.max(1, maxY - minY));
  const trace = points.map(([x, y]) => [203 + (x - (minX + maxX) / 2) * scale, 139 - (y - minY) * scale]);
  ctx.lineJoin = ctx.lineCap = 'round';
  ctx.beginPath();
  for (const [i, [x, y]] of trace.entries()) {
    if (i) ctx.lineTo(x, y);
    else ctx.moveTo(x, y);
  }
  ctx.lineWidth = 15;
  ctx.strokeStyle = '#6c8a5c';
  ctx.stroke();
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#91a876';
  ctx.stroke();
  for (const [point, radius, fill] of [[trace[0], 4, '#f5dca1'], [trace.at(-1), 8, '#afca80']]) {
    ctx.beginPath();
    ctx.arc(...point, radius, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
  }
}

function boardAtlas(boards) {
  if (!globalThis.document) return null;
  const w = 256, h = 160, cols = 4;
  const canvas = document.createElement('canvas');
  canvas.width = w * cols;
  canvas.height = h * Math.ceil(boards.length / cols);
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const samples = boards.map((board, i) => {
    const left = i % cols * w, top = Math.floor(i / cols) * h;
    const club = board.courseId === COUNTRY_CLUB;
    ctx.save();
    ctx.translate(left, top);
    ctx.fillStyle = club ? '#342c22' : '#17362e';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = club ? '#ba9b66' : '#84a783';
    ctx.lineWidth = 2;
    ctx.strokeRect(5, 5, w - 10, h - 10);
    ctx.fillStyle = '#f4e9d4';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillText(club ? 'CHILLICOTHE COUNTRY CLUB' : 'GREEN HILLS GOLF COURSE', 13, 26, w - 26);
    ctx.font = 'bold 38px system-ui, sans-serif';
    ctx.fillText(board.number, 12, 69, 110);
    ctx.font = 'bold 15px system-ui, sans-serif';
    const par = board.rows.some(row => row.par !== board.par) ? board.rows.map(row => row.par).join(' / ') : board.par;
    ctx.fillText('PAR ' + par, 14, 88);
    ctx.strokeStyle = '#9e9c83';
    ctx.beginPath();
    ctx.moveTo(131, 40);
    ctx.lineTo(131, 145);
    ctx.stroke();
    ctx.font = 'bold 13px system-ui, sans-serif';
    const first = board.rows.length > 2 ? 101 : 112;
    for (const [j, row] of board.rows.entries()) {
      const y = first + j * 13;
      ctx.fillStyle = row.color;
      ctx.fillRect(13, y - 10, 10, 10);
      ctx.strokeStyle = '#dddbca';
      ctx.lineWidth = 1;
      ctx.strokeRect(13.5, y - 9.5, 9, 9);
      ctx.fillStyle = '#f4e9d4';
      ctx.fillText(row.name, 30, y, 43);
      ctx.fillText(row.yards + ' yd', 76, y, 48);
    }
    sketchHole(ctx, board);
    ctx.restore();
    return [(left + 1) / canvas.width, 1 - (top + h - 1) / canvas.height,
      (left + w - 1) / canvas.width, 1 - (top + 1) / canvas.height];
  });
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return { map, samples };
}

export function buildTeeBoards(world, courses) {
  const boards = planTeeBoards(world, courses);
  if (!boards.length) return { boards, meshes: [] };
  const atlas = boardAtlas(boards);
  const bodies = new Mesher();
  const position = [], uv = [], index = [];
  const colour = new THREE.Color();
  const matrix = new THREE.Matrix4();
  const point = new THREE.Vector3();
  for (const [i, b] of boards.entries()) {
    const club = b.courseId === COUNTRY_CLUB;
    const trim = colour.setHex(club ? WOOD : GREEN).toArray();
    const cap = colour.setHex(club ? 0x8a6d4a : 0x548274).toArray();
    const footing = colour.setHex(0x777568).toArray();
    const local = new Mesher();
    for (const side of [-1, 1]) {
      const x = side * 0.382;
      local.box(0.096, 0.95, 0.088, x, 0.30, 0, trim);
      local.box(0.22, 0.18, 0.21, x, -0.055, 0, footing);
    }
    local.box(BOARD_W + 0.052, BOARD_H + 0.042, 0.10, 0, FACE_Y, 0, trim);
    local.box(BOARD_W + 0.063, 0.034, 0.118, 0, FACE_Y + BOARD_H / 2 + 0.012, 0, cap);
    matrix.makeRotationY(b.yaw).setPosition(b.x, b.y, b.z);
    bodies.geometry(local.build(), null, matrix);
    if (!atlas) continue;
    const [s0, t0, s1, t1] = atlas.samples[i];
    const v = position.length / 3;
    const faceWidth = BOARD_W / 2, faceHeight = BOARD_H / 2;
    for (const [x, y] of [[-faceWidth, -faceHeight], [faceWidth, -faceHeight], [faceWidth, faceHeight], [-faceWidth, faceHeight]]) {
      point.set(x, FACE_Y + y, 0.0515).applyMatrix4(matrix);
      position.push(point.x, point.y, point.z);
    }
    uv.push(s0, t0, s1, t0, s1, t1, s0, t1);
    index.push(v, v + 1, v + 2, v, v + 2, v + 3);
  }
  const backing = new THREE.Mesh(bodies.build(), new THREE.MeshLambertMaterial({ vertexColors: true }));
  backing.name = 'tee board frames';
  const meshes = [backing];
  if (atlas) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geometry.setIndex(index);
    geometry.computeVertexNormals();
    const faces = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ map: atlas.map }));
    faces.name = 'tee board faces';
    meshes.push(faces);
  }
  return { boards, meshes };
}
