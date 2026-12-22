// Main-memory copies the GPU has taken over. three.js keeps the array behind every texture and vertex buffer for as
// long as the object lives, although it never reads it again once it is uploaded. The city's largest ones are let go
// here. What was let go has to be made again when the browser loses its graphics: textures say how (`again`), and
// geometry is rebuilt by its owner.

import { StaticDrawUsage } from 'three';

const released = new Map(); // texture -> how to make its pixels again: { again, pick }
const groups = new Map(); // group of released meshes -> how to build an equal group

/**
 * The world as it is now, to build the same things from again later. The game adds buildings (the two towers, home
 * garages) and flattens ground for them once the city stands; what was made before that has to come out equal.
 * Shares every table with the world and copies none.
 */
export function asBuilt(world) {
  const { course } = world;
  return Object.assign(Object.create(Object.getPrototypeOf(world)), world, { course: { ...course, buildings: course?.buildings?.slice() } });
}

/**
 * Let go of a data texture's pixels once they are uploaded. After a lost context `again()` makes them anew: it returns
 * the pixels, or something `pick` finds them in. Textures that share one `again` share one call of it.
 */
export function releaseTexture(texture, again, pick = (pixels) => pixels) {
  if (!texture?.isDataTexture) return;
  texture.onUpdate = () => {
    texture.onUpdate = null;
    texture.image.data = null;
    released.set(texture, { again, pick });
  };
  texture.addEventListener('dispose', () => released.delete(texture));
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
