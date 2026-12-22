// Main-memory copies the GPU has taken over. three.js keeps the array behind every texture and vertex buffer for as
// long as the object lives, although it never reads it again once it is uploaded. The city's largest ones are let go
// here. What was let go has to be made again when the browser loses its graphics: textures say how (`again`), and
// geometry is rebuilt by its owner. Pictures come from the network or its cache, so those take a moment.

import { StaticDrawUsage } from 'three';
import { discard } from './config.js';

const released = new Map(); // texture -> how to make its pixels again: { again, pick }
const groups = new Map(); // group of released meshes -> how to build an equal group

/**
 * The world as it is now, to build the same things from again later. The game adds buildings (the two towers, home
 * garages) and flattens ground for them once the city stands; what was made before that has to come out equal.
 * Shares every table with the world and copies none. The ground grid is always the world's own: the game packs it later
 * (surface-tiles.js), and holding on to the plain one here kept 62 MB.
 */
export function asBuilt(world) {
  const { course } = world;
  const built = Object.assign(Object.create(Object.getPrototypeOf(world)), world, { course: { ...course, buildings: course?.buildings?.slice() } });
  return Object.defineProperty(built, 'surface', { get: () => world.surface, enumerable: true });
}

/**
 * Let go of a data texture's pixels once they are uploaded. After a lost context `again()` makes them anew: it returns
 * the pixels, or something `pick` finds them in. Textures that share one `again` share one call of it.
 */
export function releaseTexture(texture, again, pick = (pixels) => pixels) {
  if (!texture?.isDataTexture) return;
  texture.onUpdate = () => {
    texture.onUpdate = null;
    discard(texture.image.data);
    texture.image.data = null;
    released.set(texture, { again, pick });
  };
  texture.addEventListener('dispose', () => released.delete(texture));
}

const pictures = new Map(); // texture whose picture was let go -> { again, full, loading }
const forgetPicture = ({ target }) => pictures.delete(target);
const SMALL = 16; // the copy that stays is this much smaller each way: a 256th of the memory

/** A small copy of a canvas, an image or a data texture's pixels, and the end of a canvas's own memory. */
function shrink(texture) {
  const { image } = texture, width = Math.max(1, Math.round(image.width / SMALL)), height = Math.max(1, Math.round(image.height / SMALL));
  if (texture.isDataTexture) {
    const n = image.data.length / (image.width * image.height), data = new image.data.constructor(width * height * n);
    for (let y = 0, k = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const from = (Math.floor((y + 0.5) * image.height / height) * image.width + Math.floor((x + 0.5) * image.width / width)) * n;
        for (let c = 0; c < n; c++) data[k++] = image.data[from + c];
      }
    }
    return { data, width, height };
  }
  const canvas = Object.assign(document.createElement('canvas'), { width, height });
  canvas.getContext('2d').drawImage(image, 0, 0, width, height);
  if (image.getContext) image.width = image.height = 0; // Safari holds a canvas's pixels until it is collected or resized
  return canvas;
}

/**
 * Let go of a texture's picture once it is uploaded, for pictures that can be loaded again: `again()` promises a texture
 * with the full picture. A small copy takes its place, so after a lost context there is something to show at once.
 * While `busy()` says so the picture will still be painted on, and it stays.
 */
export function releasePicture(texture, again, busy = () => false) {
  if (!texture?.image) return;
  texture.onUpdate = () => {
    if (busy()) return;
    texture.onUpdate = null;
    texture.image = shrink(texture);
    pictures.set(texture, { again, full: null });
  };
  texture.addEventListener('dispose', forgetPicture);
}

/** The picture to draw from now: the full one if it is in memory, else the small copy, and `ready()` once it has loaded. */
export function fullPicture(texture, ready) {
  const kept = pictures.get(texture);
  if (!kept || kept.full) return kept?.full ?? texture?.image;
  kept.loading ??= kept.again().then((fresh) => {
    if (!kept.loading) return; // given back before it came
    kept.full = fresh.image;
    ready();
  }, () => {}); // the small copy stays until the picture is given back and asked for again
  return texture.image;
}

/** Done with the full picture for now. */
export function giveBack(texture) {
  const kept = pictures.get(texture);
  if (!kept) return;
  if (kept.full?.getContext) kept.full.width = kept.full.height = 0;
  kept.full = kept.loading = null;
}

/** Load a picture again after a lost context; until then, or if that fails twice, its small copy is on the ground. */
async function refill(texture, again, wait = 15000) {
  const fresh = await again().catch(() => null);
  if (pictures.get(texture)?.again !== again) return; // disposed meanwhile
  if (!fresh) {
    if (wait) setTimeout(() => refill(texture, again, 0), wait);
    return;
  }
  texture.dispose(); // the graphics side has the small size
  texture.image = fresh.image;
  releasePicture(texture, again);
  texture.needsUpdate = true;
}

/**
 * Let go of the arrays of every mesh in a group that is never built again by itself. `again()` returns a new group with
 * the same meshes in the same order, for after a lost context.
 */
export function releaseGroup(group, again, keep = []) {
  group.traverse((mesh) => { if (mesh.isMesh) releaseGeometry(mesh.geometry, keep); });
  groups.set(group, { again, keep });
}

export function forgetGroup(group) { groups.delete(group); }

/** After a lost context, before the first frame: everything that was let go, for its next upload. */
export function restoreGraphics() {
  for (const [group, { again, keep }] of [...groups]) {
    const old = [], fresh = [];
    group.traverse((mesh) => { if (mesh.isMesh) old.push(mesh); });
    if (!old.some(({ geometry: g }) => [...Object.values(g.attributes), g.index].some((a) => a?.count && !a.array.length))) continue;
    again().traverse((mesh) => { if (mesh.isMesh) fresh.push(mesh); });
    old.forEach((mesh, i) => { mesh.geometry.dispose(); mesh.geometry = fresh[i].geometry; });
    releaseGroup(group, again, keep);
  }
  for (const [texture, { again }] of [...pictures]) refill(texture, again);
  const made = new Map();
  for (const [texture, { again, pick }] of [...released]) {
    released.delete(texture);
    if (!made.has(again)) made.set(again, again());
    texture.image.data = pick(made.get(again));
    releaseTexture(texture, again, pick);
    // A frame drawn since the graphics came back has already uploaded it empty.
    texture.needsUpdate = true;
  }
}

/**
 * Let go of a geometry's arrays once each is uploaded, except those named in `keep` ('index' included). The sunlight
 * pass reads positions and indices of everything that casts a shadow (sunlight.js), so casters keep both.
 */
export function releaseGeometry(geometry, keep = []) {
  const attributes = { ...geometry.attributes, index: geometry.index };
  for (const [name, attribute] of Object.entries(attributes)) {
    // Arrays that are written again (one entry per car, say) are still in use.
    if (!attribute || keep.includes(name) || attribute.isInterleavedBufferAttribute || attribute.usage !== StaticDrawUsage) continue;
    attribute.onUpload(() => { attribute.array = new attribute.array.constructor(0); });
  }
}
