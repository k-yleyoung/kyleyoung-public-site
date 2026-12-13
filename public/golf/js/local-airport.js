// Local-only: the real country between town and Chillicothe Municipal (KCHT).
// Ground heights: USGS 3DEP. Aerial photos: USDA NAIP. Runway and building positions read off the photo.
import * as THREE from 'three';
import { SURFACE } from './config.js';
const EXOTICS_BASE = document.querySelector('meta[name="golf-exotics"]')?.content || '/golf/exotics/'; // set the meta tag to a bucket address to host the models elsewhere

export const AIRPORT = { x: 5103.5, z: 3018.5, y: 236.3 };
export const RUNWAY_HEADING = 143.75 * Math.PI / 180;
// The photographed region, in game metres, and the sharper photo of the field inside it.
export const REGION = { minX: -1200, maxX: 6200, minZ: -2200, maxZ: 4200 };
const FIELD_PHOTO = { minX: 4100, maxX: 6100, minZ: 2000, maxZ: 4000 };
const TOWN = { minX: -1152, maxX: 752, minZ: -2092, maxZ: 1432 }; // the town draws this itself
const DEM = { w: 740, h: 640, cell: 10 };
const BASE = EXOTICS_BASE + 'geo/';
let heights = null;

const within = (b, x, z) => x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ;
export const onAirport = (x, z) => !!heights && within(REGION, x, z);

export function groundAt(x, z) {
  if (!heights) return AIRPORT.y;
  const u = Math.max(0, Math.min(DEM.w - 1.001, (x - REGION.minX) / DEM.cell - .5));
  const v = Math.max(0, Math.min(DEM.h - 1.001, (z - REGION.minZ) / DEM.cell - .5));
  const i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * DEM.w + i;
  return (heights[k] * (1 - a) + heights[k + 1] * a) * (1 - b) + (heights[k + DEM.w] * (1 - a) + heights[k + DEM.w + 1] * a) * b;
}

// Pavement: the runway, apron and U.S. 36.
function paved(x, z) {
  const dx = x - AIRPORT.x, dz = z - AIRPORT.z, s = Math.sin(RUNWAY_HEADING), c = Math.cos(RUNWAY_HEADING);
  if (Math.abs(dx * s - dz * c) < 600 && Math.abs(dx * c + dz * s) < 16) return true;
  return (x > 5130 && x < 5340 && z > 3330 && z < 3530) || (z > 3685 && z < 3745);
}

export async function extendWorld(world) {
  if (world.airportReady) return world.airportReady;
  return world.airportReady = (async () => {
    heights = new Float32Array(await (await fetch(BASE + 'dem.bin')).arrayBuffer());
    const b = world.course.bounds;
    // Outside the town's own map, the game's world is the real terrain.
    const outside = (x, z) => !within(b, x, z) && within(REGION, x, z);
    world.airport = outside;
    const wrap = (name, here) => {
      const before = world[name]?.bind(world);
      if (before) world[name] = (x, z, ...rest) => outside(x, z) ? here(x, z) : before(x, z, ...rest);
    };
    wrap('inBounds', () => true);
    wrap('heightAt', groundAt);
    wrap('terrainHeightAt', groundAt);
    wrap('surfaceAt', (x, z) => paved(x, z) ? SURFACE.ROAD : SURFACE.ROUGH);
    wrap('waterAt', () => null);
  })();
}

function photoMesh(area, photo, cell, lift, hole) {
  const nx = Math.ceil((area.maxX - area.minX) / cell), nz = Math.ceil((area.maxZ - area.minZ) / cell);
  const pos = [], uv = [], index = [];
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const x = area.minX + (area.maxX - area.minX) * i / nx, z = area.minZ + (area.maxZ - area.minZ) * j / nz;
    pos.push(x, groundAt(x, z) + lift, z);
    uv.push(i / nx, 1 - j / nz);
  }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const a = j * (nx + 1) + i, c = a + nx + 1;
    const x = area.minX + (area.maxX - area.minX) * i / nx, z = area.minZ + (area.maxZ - area.minZ) * j / nz;
    if (hole && within(hole, x, z) && within(hole, x + cell, z + cell)) continue;
    index.push(a, c, a + 1, a + 1, c, c + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  const map = new THREE.TextureLoader().load(BASE + photo);
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map, color: 0xe4e4e4 }));
}

export function airportModel() {
  const root = new THREE.Group();
  root.add(photoMesh(REGION, 'wide.jpg', 20, -.4, TOWN), photoMesh(FIELD_PHOTO, 'field.jpg', 10, .05));
  // Hangars and the terminal building, where the photo shows them: [x, z, width, depth, height].
  for (const [x, z, w, d, h] of [[5093, 3218, 40, 28, 9], [5159, 3310, 28, 20, 6], [5170, 3470, 22, 18, 5], [5225, 3496, 18, 24, 5], [5285, 3506, 46, 20, 6], [5292, 3558, 34, 40, 7]]) {
    const y = groundAt(x, z);
    const wall = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color: 0xd9dcdf }));
    const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 1.5, .7, d + 1.5), new THREE.MeshLambertMaterial({ color: 0xf4f4f2 }));
    const door = new THREE.Mesh(new THREE.BoxGeometry(w * .7, h * .75, .3), new THREE.MeshLambertMaterial({ color: 0x6d747b }));
    wall.position.set(x, y + h / 2, z); roof.position.set(x, y + h + .35, z); door.position.set(x, y + h * .38, z - d / 2 - .1);
    root.add(wall, roof, door);
  }
  return root;
}

export const mapBounds = () => REGION;
let mapPhoto = null;
export function photo() {
  if (!mapPhoto) { mapPhoto = new Image(); mapPhoto.src = BASE + 'wide.jpg'; }
  return mapPhoto;
}
// `at` turns world [x, z] into canvas pixels; only for north-up maps.
export function drawAirport(g, at) {
  const image = photo();
  if (!image.complete || !image.width) return;
  const [x0, y0] = at([REGION.minX, REGION.minZ]), [x1, y1] = at([REGION.maxX, REGION.maxZ]);
  g.drawImage(image, x0, y0, x1 - x0, y1 - y0);
}
export function airportLabel(g, at) {
  g.save();
  g.fillStyle = '#fff'; g.strokeStyle = '#000'; g.lineWidth = 3; g.font = '700 14px system-ui'; g.textAlign = 'center';
  const [px, py] = at([AIRPORT.x, AIRPORT.z - 640]);
  g.strokeText('✈ Chillicothe Airport (KCHT)', px, py); g.fillText('✈ Chillicothe Airport (KCHT)', px, py);
  g.restore();
}
