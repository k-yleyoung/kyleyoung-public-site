import * as THREE from 'three';
import { Mesher, M } from './vehicles-view.js';

export const halfTurn = Math.PI;
const quarterTurn = halfTurn / 2;
const shades = new Map();
const faces = {
  north: [0, 0, -1],
  south: [halfTurn, 0, 1],
  west: [quarterTurn, -1, 0],
  east: [-quarterTurn, 1, 0],
};

function shade(hex) {
  if (!shades.has(hex)) shades.set(hex, new THREE.Color(hex).toArray());
  return shades.get(hex);
}

export function randomSequence(seed) {
  let value = seed;
  return () => {
    value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

export function surfacePattern(width, height, draw) {
  const canvas = Object.assign(document.createElement('canvas'), { width, height });
  draw(canvas.getContext('2d'), width, height);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

function repeat(map, x, z) {
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(x, z);
  return map;
}

export function blockPattern(base, mortar) {
  return surfacePattern(256, 256, (ctx, width, height) => {
    const rng = randomSequence(11);
    ctx.fillStyle = mortar;
    ctx.fillRect(0, 0, width, height);
    const columns = 4;
    const rows = 6;
    for (let row = 0; row < rows; row++) {
      const y = row * height / rows;
      const unit = width / columns;
      for (let col = -1; col < columns; col++) {
        const x = (col + (row % 2) * 0.5) * unit;
        ctx.fillStyle = base;
        ctx.fillRect(x + 0.9, y + 0.95, unit - 1.8, height / rows - 1.85);
        ctx.fillStyle = rng() > 0.5 ? '#ffffff0b' : '#1c180c0b';
        ctx.fillRect(x + 0.9, y + 0.95, unit - 1.8, height / rows - 1.85);
        ctx.fillStyle = '#ffffff28';
        ctx.fillRect(x + 1.2, y + 0.9, unit - 2.3, 0.9);
      }
    }
  });
}

export function tilePattern(base, seam, colors = []) {
  return surfacePattern(384, 384, (ctx, width, height) => {
    const rng = randomSequence(51);
    const cells = 8;
    const unit = width / cells;
    ctx.fillStyle = seam;
    ctx.fillRect(0, 0, width, height);
    for (let y = 0; y < cells; y++) {
      for (let x = 0; x < cells; x++) {
        const accent = (y % 4 === 0 && x % 2 === 0) || (x % 4 === 0 && y % 2 === 0);
        ctx.fillStyle = accent && colors.length ? colors[(x / 2 + y / 2) % colors.length] : base;
        ctx.fillRect(x * unit + 0.6, y * unit + 0.6, unit - 1.2, unit - 1.2);
        const light = ctx.createLinearGradient(x * unit, y * unit, x * unit + unit, y * unit + unit);
        light.addColorStop(0, '#ffffff13');
        light.addColorStop(0.68, '#ffffff01');
        light.addColorStop(1, '#22241710');
        ctx.fillStyle = light;
        ctx.fillRect(x * unit + 1, y * unit + 1, unit - 2, unit - 2);
      }
    }
    for (let i = 0; i < 10500; i++) {
      ctx.fillStyle = rng() > 0.38 ? '#34302b16' : '#ffffff1a';
      ctx.fillRect(rng() * width, rng() * height, 0.4 + rng() * 1.1, 0.7);
    }
  });
}

export function carpetPattern(base, stripe = '#ffffff0a') {
  return surfacePattern(256, 256, (ctx, width, height) => {
    const rng = randomSequence(17);
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = stripe;
    for (let x = 0; x < width; x += 32) ctx.fillRect(x, 0, 12 + rng() * 6, height);
    for (let i = 0; i < 17000; i++) {
      ctx.fillStyle = rng() > 0.5 ? '#ffffff26' : '#1d1d252b';
      ctx.fillRect(rng() * width, rng() * height, 0.55, rng() + 0.6);
    }
  });
}

export function paintBoards(ctx, width, height, rows, palette, seed = 43) {
  const rng = randomSequence(seed);
  const row = height / rows;
  ctx.fillStyle = palette[0];
  ctx.fillRect(0, 0, width, height);
  for (let i = 0; i < rows; i++) {
    for (let x = -rng() * width / 6; x < width;) {
      const length = width * (0.075 + rng() * 0.14);
      const y = i * row;
      ctx.fillStyle = palette[Math.floor(rng() * palette.length)];
      ctx.fillRect(x, y, length + 0.5, row);
      ctx.fillStyle = '#40281334';
      ctx.fillRect(x, y, length, Math.max(0.8, height / 1280));
      ctx.fillRect(x, y, 0.9, row);
      for (let grain = 0; grain < 4; grain++) {
        ctx.fillStyle = grain % 2 ? '#fff3bd36' : '#713d2619';
        ctx.fillRect(x + rng() * length * 0.4, y + rng() * row, length * rng() * 0.6, 0.5);
      }
      x += length;
    }
  }
}

export class RoomModel {
  constructor(width, depth, height) {
    this.root = new THREE.Group();
    Object.assign(this.root.userData, { width, depth, height });
    this.width = width;
    this.depth = depth;
    this.height = height;
    this.solid = new Mesher();
    this.glow = new Mesher();
  }

  box([width, height, depth], [x, y, z], hex, [rx, ry, rz] = [0, 0, 0]) {
    this.solid.box(width, height, depth, x, y, z, shade(hex), rx, ry, rz);
  }

  rod(a, b, radius, hex, segments = 6) {
    this.solid.beam(a, b, radius, radius, shade(hex), segments);
  }

  round([rx, ry, rz], [x, y, z], hex, [pitch, yaw, roll] = [0, 0, 0]) {
    this.solid.geometry(new THREE.SphereGeometry(1, 12, 8), shade(hex), M(x, y, z, pitch, yaw, roll, rx, ry, rz));
  }

  crystal([width, height, depth], [x, y, z], hex, opacity = 0.26, yaw = 0) {
    const material = new THREE.MeshPhongMaterial({ color: hex, transparent: true, depthWrite: false, opacity, shininess: 95, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material);
    mesh.position.set(x, y, z);
    mesh.rotation.y = yaw;
    this.root.add(mesh);
    return mesh;
  }

  quad(a, b, c, d, hex, normal) {
    this.solid.quad(a, b, c, d, shade(hex), normal);
  }

  shape(shape, [x, y, z], hex, yaw = 0) {
    this.solid.geometry(new THREE.ShapeGeometry(shape, 7), shade(hex), M(x, y, z, 0, yaw));
  }

  surface([width, height], [x, y, z], map, { pitch = 0, yaw = 0, shine = 0, unlit = false, opacity = 1, offset = false, cutout = false } = {}) {
    const options = { map, transparent: opacity < 1, opacity, depthWrite: opacity === 1, alphaTest: cutout ? 0.4 : 0 };
    if (offset) Object.assign(options, { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    const material = unlit ? new THREE.MeshBasicMaterial(options) : new THREE.MeshPhongMaterial({ ...options, shininess: shine, specular: shine ? 0x252423 : 0x000000 });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
    mesh.position.set(x, y, z);
    mesh.rotation.set(pitch, yaw, 0, 'YXZ');
    this.root.add(mesh);
    return mesh;
  }

  floor(map, tileSpan = 0, shine = 0, width = this.width, depth = this.depth, y = 0, z = 0) {
    if (tileSpan) repeat(map, width / tileSpan, depth / tileSpan);
    return this.surface([width, depth], [0, y, z], map, { pitch: -quarterTurn, shine });
  }

  wallPosition(side, along, y, inset = 0.014) {
    const [yaw, x, z] = faces[side];
    const edge = (x ? this.width : this.depth) / 2 - inset;
    return [x * edge + along * Math.cos(yaw), y, z * edge - along * Math.sin(yaw)];
  }

  wallPanel(side, along, y, [width, height], draw, inset, unlit = false) {
    return this.panel([width, height], this.wallPosition(side, along, y, inset), draw, faces[side][0], unlit);
  }

  panel([width, height], position, draw, yaw = 0, unlit = false) {
    const pixels = Math.min(1536, Math.max(256, Math.round(width * 105)));
    const map = surfacePattern(pixels, Math.max(64, Math.round(pixels * height / width)), draw);
    return this.surface([width, height], position, map, { yaw, unlit, offset: true, cutout: true });
  }

  wallBand(side, lower, upper, color, mortar) {
    const [yaw, x] = faces[side];
    const width = x ? this.depth : this.width;
    const height = upper - lower;
    const map = mortar ? repeat(blockPattern(color, mortar), width / 1.65, height / 1.25)
      : surfacePattern(4, 4, (ctx) => {
        ctx.fillStyle = color;
        ctx.fillRect(0, 0, 4, 4);
      });
    this.surface([width, height], this.wallPosition(side, 0, (upper + lower) / 2, 0), map, { yaw });
  }

  walls(color, mortar, lower = 0, upper = this.height) {
    for (const side of Object.keys(faces)) this.wallBand(side, lower, upper, color, mortar);
  }

  baseboards(color, height = 0.1) {
    for (const z of [-this.depth / 2, this.depth / 2]) this.box([this.width, height, 0.055], [0, height / 2, z], color);
    for (const x of [-this.width / 2, this.width / 2]) this.box([0.055, height, this.depth], [x, height / 2, 0], color);
  }

  ceiling(color, tile = 0) {
    const map = surfacePattern(160, 160, (ctx, width, height) => {
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, width, height);
      if (tile) {
        const rng = randomSequence(203);
        ctx.fillStyle = '#423e2f48';
        ctx.fillRect(0, 0, 1.75, height);
        ctx.fillRect(0, 0, width, 1.75);
        for (let i = 0; i < 1550; i++) ctx.fillRect(rng() * width, rng() * height, rng() * 1.1, 0.5);
      }
    });
    if (tile) repeat(map, this.width / tile, this.depth / tile);
    this.surface([this.width, this.depth], [0, this.height, 0], map, { pitch: quarterTurn });
  }

  light([width, depth], [x, y, z], color = '#fff6e2', frame = '#c3c4bb') {
    this.box([width + 0.075, 0.075, depth + 0.075], [x, y + 0.03, z], frame);
    this.glow.box(width, 0.023, depth, x, y - 0.009, z, shade(color));
  }

  lightGrid(columns, rows, width = 1.14, depth = 0.48) {
    for (let ix = 0; ix < columns; ix++) {
      for (let iz = 0; iz < rows; iz++) {
        this.light([width, depth], [
          ((ix + 0.5) / columns - 0.5) * this.width * 0.86,
          this.height - 0.046,
          ((iz + 0.5) / rows - 0.5) * this.depth * 0.86,
        ]);
      }
    }
  }

  shadow(x, z, width, depth, opacity = 0.45, y = 0.012) {
    this.shadowMap ??= surfacePattern(96, 96, (ctx) => {
      const gradient = ctx.createRadialGradient(48, 48, 8, 48, 48, 47);
      gradient.addColorStop(0, '#14130eda');
      gradient.addColorStop(0.53, '#14130ea0');
      gradient.addColorStop(1, '#14130e00');
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, 96, 96);
    });
    this.surface([width, depth], [x, y, z], this.shadowMap, { pitch: -quarterTurn, opacity, unlit: true });
  }

  finish() {
    this.root.add(new THREE.Mesh(this.solid.build(), new THREE.MeshLambertMaterial({ vertexColors: true })));
    if (this.glow.p.length) this.root.add(new THREE.Mesh(this.glow.build(), new THREE.MeshBasicMaterial({ vertexColors: true })));
    return this.root;
  }
}

export function label(ctx, value, x, y, size, color, weight = 700, align = 'center') {
  ctx.font = weight + ' ' + size + 'px Arial, sans-serif';
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(value, x, y);
}

export function clockFace(ctx, width, height) {
  const r = Math.min(width, height) * 0.48;
  ctx.translate(width / 2, height / 2);
  ctx.fillStyle = '#282b29';
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, 2 * Math.PI);
  ctx.fill();
  ctx.fillStyle = '#f4f1e7';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.87, 0, 2 * Math.PI);
  ctx.fill();
  for (let i = 0; i < 12; i++) {
    const angle = i * Math.PI / 6;
    label(ctx, i || 12, Math.sin(angle) * r * 0.69, -Math.cos(angle) * r * 0.69, r * 0.23, '#1e2724');
  }
  ctx.strokeStyle = '#2c2925';
  ctx.lineWidth = r * 0.06;
  ctx.beginPath();
  ctx.moveTo(r * -0.28, r * 0.23);
  ctx.lineTo(0, 0);
  ctx.lineTo(r * 0.27, r * -0.50);
  ctx.stroke();
}
