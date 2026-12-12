import * as THREE from 'three';
import { SURFACE } from './config.js';
import { COUNTRY_CLUB, teeSet } from './golf-courses.js';
import { Mesher } from './vehicles-view.js';

const BOARD_W = 1.08;
const BOARD_H = 0.66;
const FACE_Y = 0.87;
const WOOD = 0xc4a175; // natural cedar (Country Club)
const GREEN = 0x1b2036; // Green Hills navy sign hardware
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

function sketchHole(ctx, board, cx = 203, base = 139, maxW = 77, maxH = 84, width = 15) {
  const [tx, tz] = board.anchor;
  const sin = Math.sin(board.bearing), cos = Math.cos(board.bearing);
  const points = board.route.map(([x, z]) => [
    -(x - tx) * cos + (z - tz) * sin,
    (x - tx) * sin + (z - tz) * cos,
  ]);
  const minX = Math.min(...points.map(([x]) => x)), maxX = Math.max(...points.map(([x]) => x));
  const minY = Math.min(...points.map(([, y]) => y)), maxY = Math.max(...points.map(([, y]) => y));
  const scale = Math.min(maxW / Math.max(1, maxX - minX), maxH / Math.max(1, maxY - minY));
  const trace = points.map(([x, y]) => [cx + (x - (minX + maxX) / 2) * scale, base - (y - minY) * scale]);
  ctx.lineJoin = ctx.lineCap = 'round';
  ctx.beginPath();
  for (const [i, [x, y]] of trace.entries()) {
    if (i) ctx.lineTo(x, y);
    else ctx.moveTo(x, y);
  }
  ctx.lineWidth = width;
  ctx.strokeStyle = '#2f7a55';
  ctx.stroke();
  ctx.lineWidth = width * 0.4;
  ctx.strokeStyle = '#91a876';
  ctx.stroke();
  for (const [point, radius, fill] of [[trace[0], 4, '#f5dca1'], [trace.at(-1), 8, '#afca80']]) {
    ctx.beginPath();
    ctx.arc(...point, radius, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
  }
}

function parText(board) {
  return board.rows.some(row => row.par !== board.par) ? board.rows.map(row => row.par).join('/') : String(board.par);
}

/** Country Club: routed light-cedar board, cream face, teal crest, numbers in the top corners, yardage plaque below. */
function drawClubBoard(ctx, board, w, h) {
  ctx.fillStyle = '#d8bf93';
  ctx.fillRect(0, 0, w, h);
  for (let y = 3; y < h; y += 7) { // planed grain
    ctx.fillStyle = y % 2 ? 'rgba(120,84,46,0.08)' : 'rgba(255,240,210,0.08)';
    ctx.fillRect(0, y, w, 2);
  }
  ctx.fillStyle = '#f3ead4';
  ctx.fillRect(9, 9, w - 18, 92);
  ctx.fillRect(9, 108, w - 18, h - 117);
  ctx.strokeStyle = '#8c6a42';
  ctx.lineWidth = 2;
  ctx.strokeRect(9, 9, w - 18, 92);
  ctx.strokeRect(9, 108, w - 18, h - 117);
  const [front, back] = board.number.split(' / ');
  ctx.fillStyle = '#1c5a4b';
  ctx.font = 'bold 30px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText(front, 16, 40, 60);
  ctx.textAlign = 'right';
  if (back) ctx.fillText(back, w - 16, 40, 60);
  ctx.font = 'bold 12px system-ui, sans-serif';
  const pars = board.rows.map(row => row.par);
  ctx.textAlign = 'left';
  ctx.fillText('PAR ' + (back ? pars[0] ?? board.par : parText(board)), 16, 56);
  if (back) {
    ctx.textAlign = 'right';
    ctx.fillText('PAR ' + (pars.at(-1) ?? board.par), w - 16, 56);
  }
  // Original crest: ring + script C, teal on cream.
  ctx.textAlign = 'center';
  ctx.strokeStyle = '#1c5a4b';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(w / 2, 28, 15, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(w / 2, 28, 7, 0.7, Math.PI * 1.75);
  ctx.stroke();
  ctx.font = 'bold 8px system-ui, sans-serif';
  ctx.fillText('CHILLICOTHE C.C.', w / 2, 53, 96);
  sketchHole(ctx, board, w / 2, 95, 110, 34, 9);
  ctx.textAlign = 'left';
  ctx.font = 'bold 13px system-ui, sans-serif';
  const colW = (w - 24) / Math.max(1, board.rows.length);
  for (const [j, row] of board.rows.entries()) {
    const x = 14 + j * colW;
    ctx.fillStyle = row.color;
    ctx.beginPath();
    ctx.arc(x + 6, 124, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#5d4a33';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#2d2418';
    ctx.fillText(row.name.toUpperCase(), x + 15, 128, colW - 18);
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.fillText(row.yards + ' yd', x + 2, 150, colW - 4);
    ctx.font = 'bold 13px system-ui, sans-serif';
  }
}

/** Green Hills: navy sign with arched top, white serif number, PAR, and a coloured dot beside each yardage. */
function drawHillsBoard(ctx, board, w, h) {
  ctx.fillStyle = '#e9e7df';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#1b2036';
  ctx.beginPath();
  ctx.moveTo(4, h - 4);
  ctx.lineTo(4, 26);
  ctx.quadraticCurveTo(w / 2, 2, w - 4, 26);
  ctx.lineTo(w - 4, h - 4);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#c9ccd6';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Original swoosh + pin mark and wordmark.
  ctx.strokeStyle = ctx.fillStyle = '#f2f1ea';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(14, 38);
  ctx.bezierCurveTo(22, 22, 28, 44, 40, 30);
  ctx.stroke();
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(36, 34);
  ctx.lineTo(36, 18);
  ctx.lineTo(44, 21);
  ctx.lineTo(36, 24);
  ctx.stroke();
  ctx.font = 'bold 15px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('Green Hills', 48, 34, w - 54);
  ctx.font = '8px system-ui, sans-serif';
  ctx.fillText('GOLF COURSE', 64, 44, w - 70);
  ctx.font = 'bold 40px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(board.number, 34, 92, 54);
  ctx.fillRect(10, 102, 50, 2);
  ctx.font = 'bold 17px Georgia, serif';
  ctx.fillText('PAR', 34, 124);
  ctx.fillText(parText(board), 34, 146, 54);
  const step = Math.min(30, 118 / Math.max(1, board.rows.length));
  ctx.textAlign = 'right';
  for (const [j, row] of board.rows.entries()) {
    const y = 76 + j * step;
    ctx.fillStyle = row.color;
    ctx.beginPath();
    ctx.arc(76, y - 6, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#c9ccd6';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#f2f1ea';
    ctx.font = 'bold 20px Georgia, serif';
    ctx.fillText(String(row.yards), w - 10, y, w - 92);
  }
  ctx.textAlign = 'left';
}

/** Face layouts in metres; the frame builder and the atlas share these proportions. */
export const BOARD_STYLES = Object.freeze({
  club: { faceW: BOARD_W, faceH: BOARD_H, faceX: 0, px: [256, 160] },
  hills: { faceW: 0.66, faceH: 0.86, faceX: -0.13, px: [144, 188] },
});

export function boardStyle(board) {
  return board.courseId === COUNTRY_CLUB ? BOARD_STYLES.club : BOARD_STYLES.hills;
}

function boardAtlas(boards) {
  if (!globalThis.document) return null;
  const w = 256, h = 192, cols = 4;
  const canvas = document.createElement('canvas');
  canvas.width = w * cols;
  canvas.height = h * Math.ceil(boards.length / cols);
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const samples = boards.map((board, i) => {
    const left = i % cols * w, top = Math.floor(i / cols) * h;
    const style = boardStyle(board);
    const [fw, fh] = style.px;
    ctx.save();
    ctx.translate(left, top);
    if (style === BOARD_STYLES.club) drawClubBoard(ctx, board, fw, fh);
    else drawHillsBoard(ctx, board, fw, fh);
    ctx.restore();
    return [(left + 1) / canvas.width, 1 - (top + fh - 1) / canvas.height,
      (left + fw - 1) / canvas.width, 1 - (top + 1) / canvas.height];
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
    const style = boardStyle(b);
    const footing = colour.setHex(0x777568).toArray();
    const local = new Mesher();
    if (club) {
      // Two square cedar posts through a routed frame, with a shallow rain cap.
      const trim = colour.setHex(WOOD).toArray();
      const cap = colour.setHex(0xb08c5e).toArray();
      for (const side of [-1, 1]) {
        const x = side * 0.50;
        local.box(0.085, 1.24, 0.085, x, 0.56, 0, trim);
        local.box(0.10, 0.025, 0.10, x, 1.19, 0, cap);
        local.box(0.20, 0.16, 0.19, x, -0.055, 0, footing);
      }
      local.box(BOARD_W + 0.03, BOARD_H + 0.03, 0.07, 0, FACE_Y, 0, trim);
      local.box(BOARD_W + 0.07, 0.03, 0.10, 0, FACE_Y + BOARD_H / 2 + 0.03, 0, cap);
    } else {
      // Single square navy post with a ball finial; sign hangs off the fairway side of it.
      const navy = colour.setHex(GREEN).toArray();
      const x = style.faceX + style.faceW / 2 + 0.07;
      local.box(0.085, 1.52, 0.085, x, 0.70, 0, navy);
      local.box(0.11, 0.03, 0.11, x, 1.47, 0, navy);
      local.box(0.06, 0.06, 0.06, x, 1.515, 0, navy);
      local.box(0.20, 0.16, 0.19, x, -0.055, 0, footing);
      local.box(0.06, 0.03, 0.03, x - 0.07, FACE_Y + 0.3, 0, navy);
      local.box(0.06, 0.03, 0.03, x - 0.07, FACE_Y - 0.3, 0, navy);
      local.box(style.faceW + 0.02, style.faceH + 0.02, 0.04, style.faceX, FACE_Y + 0.08, 0, navy);
    }
    matrix.makeRotationY(b.yaw).setPosition(b.x, b.y, b.z);
    bodies.geometry(local.build(), null, matrix);
    if (!atlas) continue;
    const [s0, t0, s1, t1] = atlas.samples[i];
    const v = position.length / 3;
    const faceWidth = style.faceW / 2, faceHeight = style.faceH / 2;
    const cx = style.faceX, cy = FACE_Y + (club ? 0 : 0.08), depth = club ? 0.0365 : 0.0215;
    for (const [x, y] of [[-faceWidth, -faceHeight], [faceWidth, -faceHeight], [faceWidth, faceHeight], [-faceWidth, faceHeight]]) {
      point.set(cx + x, cy + y, depth).applyMatrix4(matrix);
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
