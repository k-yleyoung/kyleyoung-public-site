import { breather } from './breathe.js';
import { addBatch, batchSteps, streetOrder } from './city-batches.js';
import { hideBehindBuildings, wallSteps } from './behind-buildings.js';
import { Lead, StreamJob, UploadFeed, finish as atOnce } from './stream-work.js';
import { asBuilt, forgetGroup, releaseGeometry, releaseGroup, releasePicture, releaseTexture, restoreGraphics } from './gpu-release.js';
// The rendered world: ground, roads, buildings, trees, water and street furniture, streamed by
// distance around the point the camera follows.
//
//   const view = await createWorldView({ world, scene, renderer, camera, quality, dataUrl, onProgress });
//   view.update(x, z, dt)        every frame, with the point the camera follows
//   await view.ready(x, z, r)    before spawning or teleporting: buildings and trees near the point exist
//   view.terrain, view.roads, view.scenery (setPins, flags, update...), view.stats(), view.dispose()
import * as THREE from 'three';
import { streetReflections } from './street-reflections.js';
import { buildWaterTowers } from './water-towers.js';
import { buildCanopyShadows } from './canopy-shadows.js';
import { QUALITY, discard } from './config.js';
import { createLawnBlades } from './grass.js';
import { loadScenicHeight, pavementPolygon, WorldLoadError } from './world.js';
import { steadyPicture } from './steady-load.js';
import { createGround, rectDistance, tileGrid } from './tiles.js';
import { buildScenery, buildTrees } from './scenery.js';
import { speciesKit } from './veg-trees.js';
import { buildCivicSurfaces } from './civic-surfaces.js';
import { buildRoads } from './roads.js';
import { pavingTexture } from './paving-texture.js';
import { GeoBuffer, buildBuilding, buildingMaterial, resolveStyle, signSteps, NEAR_DISTANCE } from './houses.js';
import { planStreets, buildStreetItems } from './streetkit.js';
import { pavementSteps } from './surveyed-pavement.js';
import { groundNormals, sunDirection } from './terrain.js';
import { fillPhotoGap, hasLandFields, paintFields } from './land-fields.js';
import { createOutdoorWeather } from './outdoor-weather.js';
import { golfSurfaceData } from './surface-material.js';
import { SurfaceTiles } from './surface-tiles.js';
import { bigShapes, farShapes } from './far-shape.js';
import { applyWeatherLight, weatherSurfaceLight, weatherUniforms } from './weather-light.js';
import { StreetLights } from './street-lights.js';
import { FarLamps } from './far-lamps.js';
import { StreetBuffer, WIRE_RANGE, wireMaterial, wireMesh, wireSample } from './power-lines.js';
import { TrafficSignals } from './traffic-signals.js';
import { VehicleHeadlights } from './vehicle-headlights.js';
import { buildAirportBuildings } from './airport-buildings-view.js';
import { buildAirportGround } from './airport-ground-view.js';
import { packedPhoto, redTexture, stripPortions, unpackPhoto } from './atlas-memory.js';
import { phonePicture } from './phone-map.js';

function loadTexture(url, file, { srgb = false, mipmaps = true } = {}) {
  return steadyPicture(url + file, address => new THREE.TextureLoader().loadAsync(address)).then((t) => {
    t.flipY = false;
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.generateMipmaps = mipmaps;
    t.minFilter = mipmaps ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    return t;
  }, (err) => { throw new WorldLoadError(file, err); });
}

/** Height of the camera above its street that counts as distance: nothing for a chase camera or a balcony. */
export const viewHeight = (cameraY, grade) => Math.max(0, cameraY - grade - 12);

const CELL = 64; // near buildings are built and merged per 64 m cell (16 to a tile)
const makeCanvas = typeof document !== 'undefined' ? (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h }) : null;

// The low-resolution finish atlas still has concrete under some former
// sidewalks. Reuse the gameplay verge outlines once at load. Road, apron
// and drive meshes sit above this surface, including their cut edges.
export function paintGrassVerges(ctx, world, { width, height } = ctx.canvas) {
  const strips = world.course.frontageGrass;
  if (!strips?.length) return;
  const { minX, minZ, maxX, maxZ } = world.bounds;
  ctx.save();
  ctx.scale(width / (maxX - minX), height / (maxZ - minZ));
  ctx.translate(-minX, -minZ);
  ctx.fillStyle = '#0080ff'; // tFinish: no hard surface, neutral grain, full turf
  for (const { sections } of strips) {
    const poly = pavementPolygon(sections);
    if (poly.length < 3) continue;
    ctx.beginPath();
    ctx.moveTo(...poly[0]);
    for (let i = 1; i < poly.length; i++) ctx.lineTo(...poly[i]);
    ctx.fill();
  }
  ctx.restore();
}

// Lanes behind shops and through lots have no mesh of their own. The atlas holds 2 m a pixel, so
// it lost their edges: lawn showed between a lane and the lot beside it. Paint them at their mapped width.
export function paintServiceLanes(ctx, world, { width: across, height: down } = ctx.canvas) {
  const lanes = world.course.roads?.filter(({ kind, pts }) => kind === 'service' && pts?.length > 1) ?? [];
  if (!lanes.length) return;
  const { minX, minZ, maxX, maxZ } = world.bounds;
  ctx.save();
  ctx.scale(across / (maxX - minX), down / (maxZ - minZ));
  ctx.translate(-minX, -minZ);
  ctx.lineCap = ctx.lineJoin = 'round';
  // tFinish: hard surface, then no turf. The atlas's own tone of the paving stays.
  for (const [operation, colour] of [['lighten', '#ff0000'], ['darken', '#ffff80']]) {
    ctx.globalCompositeOperation = operation;
    ctx.strokeStyle = colour;
    for (const { pts, width } of lanes) {
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(...pts[0]);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(...pts[i]);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** A picture to paint with, decoded off the main thread where the browser can (see tiles.js requestPhoto). */
async function loadStrip(url, file) {
  if (typeof createImageBitmap !== 'function' || typeof fetch !== 'function') return loadTexture(url, file);
  const image = await steadyPicture(url + file, address => new THREE.ImageBitmapLoader().setOptions({ premultiplyAlpha: 'none' }).loadAsync(address));
  return { image, dispose: () => image.close() };
}

// The far fields and airfield keep their aerial, terrain, shadows and
// collision map on first draw. Fetch the close-up masks on approach.
// `feed()`: the upload feed, once there is one.
export function surfaceStream(load, feed = () => null) {
  const pending = [], loading = new Set();
  let disposed = false;
  // `paint(image, feed)` paints the strip at once, or returns portions for the feed. `texture`: the atlas it is part of.
  function add(region, file, paint, texture = null) {
    pending.push({ region, file, paint, texture, retryAt: 0 });
  }
  const busy = texture => [...pending, ...loading].some(job => job.texture === texture);
  function arrived(job) {
    loading.delete(job);
    // Nothing more is coming for this atlas, so its picture may be let go (gpu-release.js releasePicture).
    if (!disposed && job.texture && !busy(job.texture)) job.texture.onUpdate?.(job.texture);
  }
  function update(x, z, reach = 1050) {
    for (let i = pending.length - 1; i >= 0; i--) {
      const job = pending[i];
      const { seam, maxX, minX, minZ, maxZ } = job.region;
      const distance = rectDistance(x, z, minX ?? seam, minZ, maxX ?? seam, maxZ);
      if (distance > reach || (job.retryAt && performance.now() < job.retryAt)) continue;
      pending.splice(i, 1);
      loading.add(job);
      load(job.file).then(texture => {
        const done = () => { texture.dispose(); arrived(job); };
        if (disposed) { done(); return; }
        let portions;
        try { portions = job.paint(texture.image, feed()); } catch (error) { texture.dispose(); throw error; }
        if (!Array.isArray(portions)) done();
        else if (feed()) feed().addPortions(portions, Math.min(distance, 250), done);
        else { for (const portion of portions) portion.send(); done(); }
      }).catch(() => {
        // Keep the aerial fallback and allow one retry on a weak connection.
        if (disposed) return;
        if (!job.retryAt) {
          job.retryAt = performance.now() + 15000;
          pending.push(job);
        }
        arrived(job);
      });
    }
    return !pending.length && !loading.size;
  }
  return { add, update, busy, dispose() { disposed = true; pending.length = 0; } };
}

async function loadAtlasTexture(dataUrl, world, file, options, stream) {
  const { eastAtlas, southAtlas, westernAtlas, northernAtlas, outerWestAtlas, outerSouthAtlas, outerEastAtlas } = world.course;
  const airportAtlas = world.course.airportAtlas;
  const [core, west, east, south, north, outerWest, outerSouth, outerEast, airport] = await Promise.all(
    [file, westernAtlas?.files[file], eastAtlas?.[file], southAtlas?.[file], northernAtlas?.[file],
      !stream && outerWestAtlas?.files[file], outerSouthAtlas?.files[file],
      !stream && outerEastAtlas?.files[file], !stream && airportAtlas?.files[file]]
      .map(path => path ? loadTexture(dataUrl, world.course.phone ? phonePicture(path) : path, options) : null),
  );
  if (!west && !east && !south && !north && !outerWest && !outerSouth && !outerEast) return core; // The fine golf masks are independent of this atlas.
  const base = world.course.westBounds ?? world.bounds;
  const { minX, minZ, maxX, maxZ } = world.bounds;
  const { width, height } = core.image;
  const widthScale = width / (base.maxX - base.minX);
  const formerWest = outerWestAtlas?.seam ?? minX;
  const westWidth = westernAtlas ? Math.round(widthScale * (base.minX - formerWest)) : 0;
  const outerWidth = Math.round(widthScale * (formerWest - minX));
  const westOffset = outerWidth + westWidth;
  const formerEast = outerEastAtlas?.seam ?? maxX;
  const eastWidth = east ? Math.round(widthScale * (formerEast - base.maxX)) : 0;
  const priorWidth = westOffset + width + eastWidth;
  const outerEastWidth = Math.round(widthScale * ((outerEastAtlas?.maxX ?? maxX) - formerEast));
  const airportWidth = airportAtlas ? Math.round(widthScale * (maxX - airportAtlas.seam)) : 0;
  const depth = base.maxZ - base.minZ;
  const formerSouth = outerSouthAtlas?.seam ?? maxZ;
  const downtownHeight = south ? Math.round(height * (formerSouth - base.maxZ) / depth) : 0;
  const southHeight = outerSouth ? Math.round(height * (maxZ - base.maxZ) / depth) : downtownHeight;
  const northHeight = northernAtlas ? Math.round(height * (base.minZ - minZ) / depth) : 0;
  const canvas = makeCanvas(priorWidth + outerEastWidth + airportWidth, northHeight + height + southHeight);
  const ctx = canvas.getContext('2d', { colorSpace: 'srgb' });
  ctx.drawImage(core.image, westOffset, northHeight);
  if (north) ctx.drawImage(north.image, outerWidth, 0, priorWidth - outerWidth, northHeight);
  if (west) {
    const surveyedEnd = Math.min(maxZ, westernAtlas.maxZ);
    const sourceHeight = west.image.height * (surveyedEnd - base.minZ) / (westernAtlas.maxZ - base.minZ);
    const destHeight = Math.round(height * (surveyedEnd - base.minZ) / depth);
    ctx.drawImage(west.image, 0, 0, west.image.width, sourceHeight, outerWidth, northHeight, westWidth, destHeight);
    if (south && destHeight < height + downtownHeight) {
      const from = (surveyedEnd - base.maxZ) / (formerSouth - base.maxZ) * south.image.height;
      // No close photo covers this corner: the land beside it, mirrored, not one column of pixels drawn out.
      ctx.save();
      ctx.translate(westOffset, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(south.image, 0, from, south.image.width * westWidth / (width + eastWidth), south.image.height - from,
        0, northHeight + destHeight, westWidth, height + downtownHeight - destHeight);
      ctx.restore();
    }
  }
  if (east) ctx.drawImage(east.image, westOffset + width, northHeight, eastWidth, height);
  if (south) ctx.drawImage(south.image, westOffset, northHeight + height, width + eastWidth, downtownHeight);
  if (outerSouth) ctx.drawImage(outerSouth.image, outerWidth, northHeight + height + downtownHeight,
    priorWidth - outerWidth, southHeight - downtownHeight);
  function band(region, texture, x, w) {
    if (!region?.files[file]) return;
    const first = northHeight + Math.round(height * (region.minZ - base.minZ) / depth);
    const last = northHeight + Math.round(height * (region.maxZ - base.minZ) / depth);
    const draw = (image, to) => to.drawImage(image, x, first, w, last - first);
    if (texture) draw(texture.image, ctx);
    // Later only the strip is painted and sent. Painting the whole city again would also darken the antialiased edges
    // of previously drawn verges.
    else stream.add(region, region.files[file], (image, feed) => stripPortions(core, { x, y: first, width: w, height: last - first }, (part) => {
      draw(image, part);
      if (file === world.course.groundFinish) { paintFields(part, world, null, true, canvas); paintServiceLanes(part, world, canvas); paintGrassVerges(part, world, canvas); }
      if (file === world.course.groundCover) paintFields(part, world, null, false, canvas);
    }, feed), core);
  }
  band(outerWestAtlas, outerWest, 0, outerWidth);
  band(outerEastAtlas, outerEast, priorWidth, outerEastWidth);
  band(airportAtlas, airport, priorWidth + outerEastWidth, airportWidth);
  if (file === world.course.groundFinish) { paintFields(ctx, world, null, true); paintServiceLanes(ctx, world); paintGrassVerges(ctx, world); }
  if (file === world.course.groundCover) paintFields(ctx, world);
  core.image = canvas;
  core.needsUpdate = true;
  west?.dispose();
  east?.dispose();
  south?.dispose();
  north?.dispose();
  outerWest?.dispose();
  outerSouth?.dispose();
  outerEast?.dispose();
  airport?.dispose();
  return core;
}

async function loadScenicAtlas(dataUrl, course, maxSize) {
  const { phone } = course;
  const regions = [course.scenicTerrain, course.westernScenery, course.northernScenery,
    course.outerSouthScenery, course.outerWestScenery, course.outerEastScenery, course.airportScenery].filter(Boolean);
  if (!regions.length) return null;
  const parts = await Promise.all(regions.map(async bounds => {
    const [heightAt, photo] = await Promise.all([
      loadScenicHeight(dataUrl, bounds.height, undefined, phone).catch(() => null),
      loadTexture(dataUrl, phone ? phonePicture(bounds.photo) : bounds.photo, { srgb: true }).catch(() => null),
    ]);
    return { bounds, heightAt, photo };
  }));
  const primaryImage = parts[0].photo?.image;
  if (!primaryImage || (parts.length === 1 && Math.max(primaryImage.width, primaryImage.height) <= maxSize)) return parts[0];
  const photos = parts.filter(part => part.photo);
  const heightParts = parts.filter(part => part.heightAt);
  const bounds = {
    minX: Math.min(...parts.map(p => p.bounds.minX)), maxX: Math.max(...parts.map(p => p.bounds.maxX)),
    minZ: Math.min(...parts.map(p => p.bounds.minZ)), maxZ: Math.max(...parts.map(p => p.bounds.maxZ)),
  };
  const [primary] = photos;
  const { photo } = primary;
  const ratio = Math.min(photo.image.width / (primary.bounds.maxX - primary.bounds.minX),
    maxSize / Math.max(bounds.maxX - bounds.minX, bounds.maxZ - bounds.minZ));
  const px = (x) => Math.round((x - bounds.minX) * ratio);
  const py = (z) => Math.round((z - bounds.minZ) * ratio);
  const canvas = makeCanvas(px(bounds.maxX), py(bounds.maxZ));
  const ctx = canvas.getContext('2d', { colorSpace: 'srgb' });
  ctx.fillStyle = '#697357';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  for (const part of photos) {
    const b = part.bounds;
    ctx.drawImage(part.photo.image, px(b.minX), py(b.minZ), px(b.maxX) - px(b.minX), py(b.maxZ) - py(b.minZ));
    if (part !== primary) part.photo.dispose();
  }
  if (hasLandFields(course)) fillPhotoGap(ctx, px, py, makeCanvas);
  photo.image = canvas;
  photo.needsUpdate = true;
  const heightAt = heightParts.length ? (x, z) => {
    const part = heightParts.find(({ bounds: b }) => x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ);
    return (part ?? heightParts[0]).heightAt(x, z);
  } : null;
  return { bounds, heightAt, photo };
}

/** Sample the registered summer atlas for roofs and tree colour. */
function worldPhotoSampler(world, image, compact) {
  if (!image || !makeCanvas) return null;
  const b = world.bounds;
  const W = world.course.eastAtlas ? image.width : Math.min(760, image.width || 760);
  const H = Math.round(W * ((b.maxZ - b.minZ) / (b.maxX - b.minX)));
  const canvas = makeCanvas(W, H);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(image, 0, 0, W, H);
  const packed = compact ? packedPhoto(ctx, W, H) : null;
  const px = compact ? null : ctx.getImageData(0, 0, W, H).data;
  canvas.width = canvas.height = 0;
  const scaleX = W / (b.maxX - b.minX), scaleZ = H / (b.maxZ - b.minZ);
  const rgb = new Uint8Array(3);
  const sample = (x, z) => {
    const i = Math.floor((x - b.minX) * scaleX);
    const j = Math.floor((z - b.minZ) * scaleZ);
    if (i < 0 || j < 0 || i >= W || j >= H) return null;
    if (packed) return unpackPhoto(packed[j * W + i], rgb);
    const k = (j * W + i) * 4;
    if (!px[k + 3]) return null;
    // Roof and crown colour consume the sample immediately.
    rgb[0] = px[k]; rgb[1] = px[k + 1]; rgb[2] = px[k + 2];
    return rgb;
  };
  sample.done = () => discard(packed ?? px);
  return sample;
}

function roofSampler(sample) {
  if (!sample) return null;
  const hex = (v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return (bld) => {
    // Average a few pixels inside the outline.
    const xs = bld.poly.map((p) => p[0]);
    const zs = bld.poly.map((p) => p[1]);
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
    const cz = (Math.min(...zs) + Math.max(...zs)) / 2;
    let r = 0; let g = 0; let bb = 0; let n = 0;
    for (const [ox, oz] of [[0, 0], [1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5]]) {
      const pixel = sample(cx + ox, cz + oz);
      if (!pixel) continue;
      r += pixel[0]; g += pixel[1]; bb += pixel[2]; n++;
    }
    if (!n) return null;
    // The photo is soft and greenish at roof scale: pull toward grey and darken a little.
    r /= n; g /= n; bb /= n;
    const grey = (r + g + bb) / 3;
    const k = 0.55;
    return `#${hex((r * k + grey * (1 - k)) * 0.85)}${hex((g * k + grey * (1 - k)) * 0.83)}${hex((bb * k + grey * (1 - k)) * 0.85)}`;
  };
}

/** Merge a style override over a style (garage merged field by field). */
export function mergeStyle(base, over) {
  if (!over) return base;
  const out = { ...(base ?? {}), ...over };
  if (base?.garage || over.garage) out.garage = { ...(base?.garage ?? {}), ...(over.garage ?? {}) };
  if (base?.dormers || over.dormers) out.dormers = { ...(base?.dormers ?? {}), ...(over.dormers ?? {}) };
  return out;
}
export function mergeFit(base, over) {
  if (!over) return base ?? null;
  return { ...(base ?? {}), ...over };
}

/**
 * @param {{world, scene: THREE.Scene, renderer: THREE.WebGLRenderer, camera?: THREE.Camera, quality: object|string, dataUrl: string, onProgress?: (f: number) => void}} options
 */
export async function createWorldView({ world, scene, renderer, camera = null, quality, dataUrl, onProgress }) {
  const rest = breather();
  let done = 0, stepsDone = 0, layerCount = 1;
  // Half of the bar is the pictures, half the building, which goes on for seconds on a phone after the last picture.
  const report = () => onProgress?.(.5 * done / layerCount + .5 * (1 - .85 ** stepsDone));
  const pause = () => { stepsDone++; report(); return rest(); };
  const q = typeof quality === 'string' ? QUALITY[quality] ?? QUALITY.medium : quality ?? QUALITY.medium;
  speciesKit((q.terrainDetail ?? 1) < 1); // main.js has asked for the trees' pictures already, unless its import failed
  const files = [['aerial', 'aerial.jpg', { srgb: true }], ['shade', 'shade.jpg', {}], ['m0', 'masks0.png', {}], ['m1', 'masks1.png', {}], ['m2', 'masks2.png', {}]];
  // The material map is optional. Older data and incomplete preview caches can use the aerial.
  const surfaces = surfaceStream(file => loadStrip(dataUrl, world.course.phone ? phonePicture(file) : file), () => feed);
  const coverFile = world.course.groundCover;
  const coverPromise = coverFile ? loadAtlasTexture(dataUrl, world, coverFile, {}, surfaces).catch(() => null) : null;
  const edges = world.course.parkingEdges;
  const edgePromise = edges?.regions?.length ? loadTexture(dataUrl, edges.file).catch(() => null) : null;
  const finishFile = world.course.groundFinish;
  const finishPromise = finishFile ? loadAtlasTexture(dataUrl, world, finishFile, {}, surfaces).catch(() => null) : null;
  const { phone } = world.course;
  const materialUrl = phone ? dataUrl + 'phone/materials/' : new URL('./materials/', import.meta.url).href;
  const lawnFile = phone ? 'terrain-detail.jpg' : 'terrain-detail.webp';
  const lawnPromise = loadTexture(materialUrl, lawnFile).catch(() => null);
  const courseMaterials = world.course.golfMaterials;
  const golfData = golfSurfaceData(world, courseMaterials, { holeCuts: true });
  await pause();
  const golfPromise = !golfData && courseMaterials ? loadTexture(dataUrl, courseMaterials.file) : null;
  // This photo is for distant scenery. The city aerial and surveyed tiles keep their native size.
  const scenicSize = Math.min(q.aerialSize ?? 4096, renderer?.capabilities?.maxTextureSize ?? 4096);
  const scenicPromise = loadScenicAtlas(dataUrl, world.course, scenicSize);
  // Count optional scenery too. Previously the bar sat at 80% while big
  // height and surface files were still being transferred.
  const layers = [
    ...files.map(([, file, opts]) => loadAtlasTexture(dataUrl, world, file, opts)),
    coverPromise, scenicPromise, finishPromise, lawnPromise, edgePromise, golfPromise,
  ];
  layerCount = layers.length;
  const loading = Promise.all(layers.map(async layer => {
    const texture = await layer;
    done++;
    report();
    return texture;
  }));
  // Build the two normal maps and the paving tile while the browser fetches the imagery.
  const makeNormals = (world) => groundNormals(world, !!phone); // again after a lost graphics context, with the same arguments
  const normals = makeNormals(world);
  await pause();
  const anisotropy = renderer?.capabilities?.getMaxAnisotropy?.() ?? 1;
  const plain = (q.terrainDetail ?? 1) < 0.8;
  const paving = pavingTexture(plain ? 256 : 512, plain ? Math.min(4, anisotropy) : anisotropy);
  const loaded = await loading;
  const textures = loaded.slice(0, files.length);
  textures[1] = redTexture(textures[1]); // shade.jpg
  await pause();
  const [cover, scenicAssets, finish, lawn, edgeMap, legacyGolf] = loaded.slice(files.length);
  let golf = legacyGolf;
  if (golfData) {
    golf = new THREE.DataTexture(golfData.data, golfData.width, golfData.height, THREE.RGBAFormat);
    golf.magFilter = THREE.LinearFilter;
    golf.minFilter = THREE.LinearMipmapLinearFilter;
    golf.generateMipmaps = true;
    golf.needsUpdate = true;
  }
  const tex = Object.fromEntries(files.map(([name], i) => [name, textures[i]]));
  if (cover) { tex.cover = cover; textures.push(cover); }
  if (finish) { tex.finish = finish; textures.push(finish); }
  if (edgeMap) { tex.edgeMap = edgeMap; textures.push(edgeMap); }
  if (golf) { tex.golf = { mask: golf, bounds: courseMaterials, survey: !!golfData, mowing: golfData?.mowing }; textures.push(golf); }
  if (scenicAssets) {
    tex.scenic = scenicAssets;
    if (scenicAssets.photo) textures.push(scenicAssets.photo);
  }
  tex.aerial.anisotropy = Math.min(8, anisotropy);
  tex.pavementGrain = paving;
  tex.lawn = lawn;
  for (const texture of [tex.pavementGrain, lawn]) {
    if (!texture) continue;
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.anisotropy = Math.min(8, anisotropy);
    textures.push(texture);
  }
  const td = q.terrainDetail ?? 1;
  const lowEnd = td < 0.8;
  tex.weather = createOutdoorWeather(world.course);
  tex.samplePhoto = worldPhotoSampler(world, tex.aerial?.image, q !== QUALITY.high);
  await pause();
  tex.canopyShadows = buildCanopyShadows(world, sunDirection(), td, renderer?.capabilities?.maxTextureSize, tex.weather.cover);
  if (tex.canopyShadows) textures.push(tex.canopyShadows.texture);
  await pause();

  const course = world.course;
  const grid = tileGrid(course);
  const tileKey = (x, z, scenic = false) => {
    const c = Math.floor((x - grid.x0) / grid.size);
    const r = Math.floor((z - grid.z0) / grid.size);
    const oldWest = -(grid.west?.columns ?? 0);
    const { outerWest: west, outerEast: east } = grid;
    if (c < oldWest && (!west || c < oldWest - west.columns || z < west.minZ || z >= west.maxZ)) return null;
    if (!scenic && east && x > east.seam && (z < east.minZ || z >= east.maxZ)) return null;
    if (r < -(grid.north?.rows ?? 0) || c >= grid.cols || r >= grid.rows) return null;
    return `${c},${r}`;
  };
  const streetItems = planStreets(world, tileKey);
  await pause();
  const streetLights = new StreetLights(world, streetItems, { ...q, maxTextureSize: renderer?.capabilities?.maxTextureSize });
  const trafficSignals = new TrafficSignals(world, streetItems, q);
  const headlights = new VehicleHeadlights();
  tex.weatherUniforms = { ...weatherUniforms(), ...streetLights.uniforms, ...headlights.uniforms };
  const farLamps = new FarLamps(streetLights, tex.weatherUniforms);
  await pause();

  // Ground, roads, sky, water, course furniture.
  // Everything that streams in goes up to the graphics chip in portions (stream-work.js).
  const feed = new UploadFeed(renderer, { bytes: lowEnd ? 5e5 : 1e6 });
  const terrain = createGround(world, tex, q, { dataUrl, renderer, normals, feed });
  terrain.group.add(feed.mesh);
  await pause();
  // The compact copy of the lawn atlas (grass.js atlasPixels) sorts the lawns the same as the full one.
  const grass = q.grass ? createLawnBlades(world, tex, { compactAtlas: true, tier: q === QUALITY.high ? 'high' : 'medium' }) : null;
  if (grass) terrain.group.add(grass.mesh);
  await pause();
  const roads = buildRoads(world, tex);
  await pause();
  const built = asBuilt(world);
  releaseGroup(roads.group, () => {
    const again = buildRoads(built, tex);
    again.material.dispose();
    return again.group;
  });
  const groundLight = weatherSurfaceLight(terrain.uniforms);
  const roadLight = weatherSurfaceLight(roads.material.uniforms);
  const base = buildScenery(world, tex, q, { trees: false, buildings: false });
  await pause();
  const trees = buildTrees(world, q, tex.canopyShadows, tex.weatherUniforms, tex.samplePhoto);
  await pause();
  const civic = buildCivicSurfaces(world);
  await pause();
  // 180 MB of pixels that only the GPU reads.
  const normalsAgain = () => makeNormals(built);
  releaseTexture(normals.outer, normalsAgain, (n) => n.outer.image.data);
  releaseTexture(normals.inner, normalsAgain, (n) => n.inner.image.data);
  releaseTexture(tex.canopyShadows?.texture, () => buildCanopyShadows(built, sunDirection(), td, renderer?.capabilities?.maxTextureSize, tex.weather.cover).texture.image.data);
  if (phone) {
    // Phones close a tab that holds too much, so the ground's own pictures go too (about 100 MB). The two atlases wait
    // for the outer fields, unless a chosen higher setting grows lawns, which read them.
    const atlas = (texture, file, options = {}, finish = t => t) =>
      releasePicture(texture, () => loadAtlasTexture(dataUrl, built, file, options).then(finish), () => surfaces.busy(texture));
    for (const [name, file, options] of files) atlas(tex[name], file, options, name === 'shade' ? redTexture : undefined);
    if (!grass) { atlas(cover, coverFile); atlas(finish, finishFile); }
    trees.releasePixels?.();
    releasePicture(lawn, () => loadTexture(materialUrl, lawnFile));
    releasePicture(tex.scenic?.photo, () => loadScenicAtlas(dataUrl, course, scenicSize).then(({ photo }) => photo));
  }
  const waterTowers = buildWaterTowers(world, { ambient: tex.weatherUniforms });
  // Civic paving and planting are built without the weather: give them the city's haze, cloud and night.
  civic.traverse(({ material }) => {
    for (const name in material?.uniforms) if (tex.weatherUniforms[name]) material.uniforms[name] = tex.weatherUniforms[name];
  });
  base.group.add(trees.group, civic, waterTowers);
  await pause();
  onProgress?.(1);

  const ground = (x, z) => world.heightAt(x, z);
  const { minX, minZ, maxX, maxZ } = world.bounds;
  const sampleScenic = tex.scenic?.heightAt;
  const scenicBuildings = new Set(course.scenicBuildings ?? []);
  const width = maxX - minX;
  const depth = maxZ - minZ;
  const midX = (minX + maxX) / 2;
  const midZ = (minZ + maxZ) / 2;
  const scenicGround = (x, z) => {
    const pad = Math.max(minX - x, x - maxX, (minZ - z) * width / depth, (z - maxZ) * width / depth);
    if (pad <= 0) {
      const east = grid.outerEast;
      if (east && x > east.seam && (z < east.minZ || z >= east.maxZ)) return terrain.sideSceneryHeight(x, z);
      return ground(x, z);
    }
    if (!sampleScenic) return ground(x, z);
    // Match the terrain apron's transition from the playable DEM to the scenic DEM.
    const edgeX = midX + (x - midX) / (1 + 2 * pad / width);
    const edgeZ = midZ + (z - midZ) / (1 + 2 * pad / depth);
    const shift = ground(edgeX, edgeZ) - sampleScenic(edgeX, edgeZ) - 0.18;
    return sampleScenic(x, z) + shift * (1 - THREE.MathUtils.smoothstep(pad, 0, 35));
  };
  // Roof and tree colours come from the aerial photo, a copy of 62 MB. They are read once, in quiet frames (readPhoto),
  // and then the copy goes.
  let sampleRoof = roofSampler(tex.samplePhoto);
  const roofColours = new Map();
  const roofColourAt = (b) => {
    if (!roofColours.has(b.id)) roofColours.set(b.id, sampleRoof?.(b) ?? null);
    return roofColours.get(b.id);
  };
  let roofsLeft = null;
  function readPhoto(until) {
    roofsLeft ??= byId.values();
    for (let next = roofsLeft.next(); !next.done; next = roofsLeft.next()) {
      roofColourAt(next.value);
      if (performance.now() >= until) return false;
    }
    if (trees.readPhoto?.(until) === false) return false;
    tex.samplePhoto?.done();
    tex.samplePhoto = sampleRoof = null;
    return true;
  }
  // Memory to give back in frames that have nothing to build, a millisecond at a time.
  const quietWork = [readPhoto];
  if (world.surface instanceof Uint8Array && course.surface) {
    const plain = world.surface;
    world.surface = new SurfaceTiles(plain, course.surface.w, course.surface.h);
    quietWork.push((until) => {
      if (!world.surface.pack(until)) return false;
      discard(plain);
      return true;
    });
  }
  if (world.packHeights) quietWork.push((until) => world.packHeights(until));
  let stopShapes = null; // the big still things of the town get a far list from a worker (far-shape.js)
  quietWork.push(() => { stopShapes = farShapes(bigShapes(sceneryGroup)); return true; });
  if (phone && !grass) quietWork.push(() => surfaces.update(0, 0, Infinity)); // the outer fields, so that the atlases can go
  // Only the close building draw samples the block. Low quality and
  // distant tiles keep the original analytic sky without a texture cost.
  const reflected = td >= 1.5 ? streetReflections(world, b => optsFor(b, 'near').style) : null;
  if (reflected) textures.push(reflected.texture);
  const nearMat = buildingMaterial(null, tex.canopyShadows, tex.weatherUniforms, reflected);
  const streetMat = buildingMaterial({ shade: tex.shade, grain: tex.pavementGrain, finish, bounds: world.bounds },
    tex.canopyShadows, tex.weatherUniforms);
  const wireMat = wireMaterial(tex.weatherUniforms);
  const group = new THREE.Group();
  group.name = 'buildings';
  const kitGroup = new THREE.Group();
  kitGroup.name = 'street';
  kitGroup.add(wireSample(wireMat));
  group.matrixAutoUpdate = kitGroup.matrixAutoUpdate = false;

  // ---------- buckets ----------
  const btiles = new Map();
  const cells = new Map();
  const where = new Map(); // building id -> cell
  const byId = new Map();
  for (const b of [...(course.buildings ?? []), ...scenicBuildings]) {
    if (b?.custom) continue;
    const xs = b.poly.map((p) => p[0]);
    const zs = b.poly.map((p) => p[1]);
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
    const cz = (Math.min(...zs) + Math.max(...zs)) / 2;
    // Buildings along the apron share the last playable tile's streaming budget.
    const scenicOnly = scenicBuildings.has(b);
    const tileX = scenicOnly ? THREE.MathUtils.clamp(cx, minX, maxX - 0.01) : cx;
    const tileZ = scenicOnly ? THREE.MathUtils.clamp(cz, minZ, maxZ - 0.01) : cz;
    const tk = tileKey(tileX, tileZ, scenicOnly);
    if (!tk || byId.has(b.id)) continue;
    const [col, row] = tk.split(',').map(Number);
    const tx0 = grid.x0 + col * grid.size;
    const tz0 = grid.z0 + row * grid.size;
    const ci = Math.min(3, Math.floor((tileX - tx0) / CELL)) + 4 * Math.min(3, Math.floor((tileZ - tz0) / CELL));
    if (!btiles.has(tk)) btiles.set(tk, { key: tk, x0: tx0, z0: tz0, x1: tx0 + grid.size, z1: tz0 + grid.size, ids: [], far: null, material: null, hide: 0, kit: null, kitSigns: null, farDirty: false, inFar: false });
    const bt = btiles.get(tk);
    bt.ids.push(b.id);
    const ck = `${tk},${ci}`;
    if (!cells.has(ck)) {
      const x0 = tx0 + (ci % 4) * CELL;
      const z0 = tz0 + Math.floor(ci / 4) * CELL;
      cells.set(ck, { key: ck, tile: bt, ci, x0, z0, x1: x0 + CELL, z1: z0 + CELL, ids: [], parts: new Map(), mesh: null, signs: null, shown: false, near: false, feeding: false });
    }
    // A building's cell is the one holding its centre; its outline can reach into the next cell.
    const cell = cells.get(ck);
    cell.ids.push(b.id);
    cell.x0 = Math.min(cell.x0, Math.min(...xs)); cell.x1 = Math.max(cell.x1, Math.max(...xs));
    cell.z0 = Math.min(cell.z0, Math.min(...zs)); cell.z1 = Math.max(cell.z1, Math.max(...zs));
    where.set(b.id, cell);
    byId.set(b.id, b);
  }
  // Every tile gets a record for its street furniture, buildings or not.
  for (const t of terrain.tiles) {
    const tk = `${t.col},${t.row}`;
    if (!btiles.has(tk)) {
      const x0 = grid.x0 + t.col * grid.size;
      const z0 = grid.z0 + t.row * grid.size;
      btiles.set(tk, { key: tk, x0, z0, x1: x0 + grid.size, z1: z0 + grid.size, ids: [], far: null,
        material: null, hide: 0, kit: null, kitSigns: null, farDirty: false });
    }
  }

  // ---------- builders ----------
  const overrides = new Map(); // id -> {style, fit} from setBuilding
  const styleCache = new Map();
  const optsFor = (b, lod) => {
    const over = overrides.get(b.id);
    let style = styleCache.get(b.id);
    if (!style || over) {
      style = resolveStyle(b, mergeStyle(b.style, over?.style), { roofColourAt });
      if (!over) styleCache.set(b.id, style);
    }
    return { ground: scenicBuildings.has(b) ? scenicGround : ground, lod, style, fit: mergeFit(b.fit, over?.fit) };
  };
  let buildMs = 0;
  // Damaged buildings (destruct-view.js): a builder used instead of buildBuilding, same arguments and result.
  const replaced = new Map();
  function replaceBuilding(id, builder) {
    const cell = where.get(id);
    if (!cell) return false;
    if (builder) replaced.set(id, builder); else replaced.delete(id);
    if (cell.parts.has(id)) {
      cell.parts.set(id, buildPart(id));
      if (cell.built) assembleCell(cell);
      else { clearCell(cell); cell.job.reset(); } // half way: merged again from its parts
    }
    cell.tile.farDirty = true;
    dropFar(cell.tile);
    last = null;
    return true;
  }
  function buildPart(id) {
    const b = byId.get(id);
    const buf = new GeoBuffer();
    const opts = optsFor(b, 'near');
    if (!scenicBuildings.has(b) && !overrides.has(id)) opts.yardWorld = world;
    const r = (replaced.get(id) ?? buildBuilding)(buf, b, opts);
    buf.signs = r.signs;
    buf.result = r;
    return buf;
  }
  // While streaming, one building that cannot be built is left out instead of stopping the game in every frame.
  function tryBuild(id, build) {
    try { build(); } catch (error) { console.error(`Building ${id} could not be built.`, error); }
  }
  const release = (parent, mesh) => {
    if (!mesh) return null;
    parent.remove(mesh);
    mesh.geometry.dispose();
    if (mesh.name === 'signs') { mesh.material.map?.dispose(); mesh.material.dispose(); }
    return null;
  };
  // Merge one or more buffers into a mesh with its culling batches.
  function* meshSteps(parts, material, batches, name, castShadow, share = false) {
    const mesh = new THREE.Mesh(yield* GeoBuffer.geometrySteps(parts, share), material);
    yield* batchSteps(mesh, batches);
    mesh.castShadow = castShadow;
    mesh.matrixAutoUpdate = false;
    mesh.name = name;
    return mesh;
  }
  // Into the scene, hidden; shown by `done` once the graphics chip has all of them. Unfinished work never gets here,
  // so a job that is dropped half way leaves nothing behind.
  function deliver(parent, meshes, priority, done) {
    for (const mesh of meshes) if (mesh) { mesh.visible = false; parent.add(mesh); }
    feed.add(meshes, priority, done);
  }
  function* assembleSteps(cell) {
    const list = cell.ids.map((id) => cell.parts.get(id)).filter(Boolean);
    const batches = [];
    let indexCount = 0;
    for (const part of list) addBatch(batches, indexCount += part.idx.length);
    const mesh = indexCount ? yield* meshSteps(list, nearMat, batches, `buildings near ${cell.key}`, true, true) : null;
    return [mesh, yield* signSteps(list.flatMap((p) => p.signs ?? []), makeCanvas)];
  }
  // ---------- what can hide something (behind-buildings.js): the walls of the near buildings on screen ----------
  const shownCells = new Set(), unread = new Set(); // unread: their walls have not been looked at yet
  let wallsVersion = 0;
  function forgetWalls(cell) {
    if (cell.walls?.length) wallsVersion++;
    cell.walls = null;
    if (cell.shown) unread.add(cell);
  }
  function readWalls(deadline) {
    for (const cell of unread) {
      const walls = [];
      for (const id of cell.ids) {
        const part = cell.parts.get(id), b = byId.get(id);
        if (!part) continue;
        if (part.wall === undefined) {
          part.reading ??= wallSteps(b, part, scenicBuildings.has(b) ? scenicGround : ground);
          for (let step; ; ) {
            if (performance.now() >= deadline) return;
            if (!(step = part.reading.next()).done) continue;
            part.wall = step.value;
            part.reading = null;
            break;
          }
        }
        if (part.wall) walls.push(part.wall);
      }
      cell.walls = walls;
      if (walls.length) wallsVersion++;
      unread.delete(cell);
    }
  }
  const wallsAround = []; // the same list each time: asked for in every second frame of a drive
  function wallsNear(x, z, reach) {
    wallsAround.length = 0;
    for (const cell of shownCells) if (cell.walls && rectDistance(x, z, cell.x0, cell.z0, cell.x1, cell.z1) < reach) for (const wall of cell.walls) wallsAround.push(wall);
    return wallsAround;
  }
  if (camera) hideBehindBuildings(scene, camera, () => wallsVersion, wallsNear);

  function clearCell(cell) {
    forgetWalls(cell);
    feed.drop(cell.mesh, cell.signs);
    cell.mesh = release(group, cell.mesh);
    cell.signs = release(group, cell.signs);
    cell.feeding = false;
  }
  // At once, for a building that changed in front of the player (damage, the matching tool).
  function assembleCell(cell) {
    const [mesh, signs] = atOnce(assembleSteps(cell));
    clearCell(cell);
    cell.job.reset();
    cell.mesh = mesh;
    cell.signs = signs;
    cell.built = true;
    for (const m of [mesh, signs]) if (m) { m.visible = cell.shown; group.add(m); }
  }
  function* cellSteps(cell) {
    for (const id of cell.ids) {
      if (cell.parts.has(id)) continue;
      tryBuild(id, () => cell.parts.set(id, buildPart(id)));
      yield;
    }
    const [mesh, signs] = yield* assembleSteps(cell);
    clearCell(cell);
    cell.mesh = mesh;
    cell.signs = signs;
    cell.feeding = true;
    deliver(group, [mesh, signs], cell.job.priority, () => {
      cell.feeding = false;
      cell.built = true;
      // The last mesh can arrive while the player stands still. Switch both LODs immediately.
      showCell(cell, cell.near);
    });
  }
  function showCell(cell, visible) {
    if (cell.shown === visible) return;
    cell.shown = visible;
    if (visible) { shownCells.add(cell); if (!cell.walls) unread.add(cell); } else { shownCells.delete(cell); unread.delete(cell); }
    if (cell.walls?.length) wallsVersion++;
    if (cell.mesh) cell.mesh.visible = visible;
    if (cell.signs) cell.signs.visible = visible;
    const tile = cell.tile;
    const bit = 1 << cell.ci;
    tile.hide = visible ? tile.hide | bit : tile.hide & ~bit;
    if (tile.material) tile.material.uniforms.uHide.value = tile.hide;
  }
  function releaseCell(cell) {
    showCell(cell, false);
    clearCell(cell);
    cell.job.reset();
    cell.parts.clear();
    cell.built = false;
  }
  // A dense tile can take several frames. Keep its current mesh until the replacement is complete.
  function* farSteps(bt) {
    const buf = new GeoBuffer(), batches = [];
    const ids = [...bt.ids].sort((a, b) => where.get(a).ci - where.get(b).ci);
    for (let i = 0; i < ids.length; i++) {
      const b = byId.get(ids[i]);
      buf.cellId = where.get(b.id).ci;
      tryBuild(b.id, () => (replaced.get(b.id) ?? buildBuilding)(buf, b, optsFor(b, 'far')));
      if (where.get(ids[i + 1])?.ci !== buf.cellId) addBatch(batches, buf.idx.length, 1 << buf.cellId);
      yield;
    }
    if (buf.idx.length && !bt.material) {
      bt.material = buildingMaterial(null, tex.canopyShadows, tex.weatherUniforms);
      bt.material.uniforms.uHide.value = bt.hide;
    }
    const mesh = buf.idx.length ? yield* meshSteps([buf], bt.material, batches, `buildings far ${bt.key}`, false) : null;
    if (mesh) releaseGeometry(mesh.geometry); // once the feed has taken it up
    bt.farNext = mesh ?? true;
    deliver(group, [mesh], bt.farJob.priority, () => {
      release(group, bt.far);
      bt.far = mesh;
      if (mesh) mesh.visible = bt.inFar;
      bt.farNext = null;
      bt.farBuilt = true;
      bt.farDirty = false;
    });
  }
  // Unfinished distant buildings are out of date or out of range.
  function dropFar(bt) {
    bt.farJob.reset();
    if (bt.farNext?.isMesh) { feed.drop(bt.farNext); release(group, bt.farNext); }
    bt.farNext = null;
  }
  function* kitSteps(bt) {
    const buf = new StreetBuffer(), signs = [], batches = [];
    const items = streetOrder(streetItems.get(bt.key) ?? [], bt);
    for (let i = 0; i < items.length; i++) {
      if (items[i].type === 'surveyed-pavement') yield* pavementSteps(buf, world, items[i]);
      else signs.push(...buildStreetItems(buf, world, [items[i]]));
      if (i % 16 === 15 || i === items.length - 1) addBatch(batches, buf.idx.length);
      yield; // most take microseconds, a playground 10 ms
    }
    const kit = buf.idx.length ? yield* meshSteps([buf], streetMat, batches, `street ${bt.key}`, true) : null;
    const lettering = yield* signSteps(signs, makeCanvas);
    bt.kit = kit;
    bt.kitSigns = lettering;
    bt.wires = kit && wireMesh(buf, kit.geometry, wireMat);
    if (kit) releaseGeometry(kit.geometry, ['position', 'index']);
    bt.kitBuilt = true;
    deliver(kitGroup, [kit, lettering, bt.wires], bt.kitJob.priority, () => {
      bt.kitShown = true;
      if (kit) kit.visible = true;
      if (lettering) lettering.visible = true;
      if (bt.wires) bt.wires.visible = bt.wired;
    });
  }
  function releaseKit(bt) {
    bt.kitJob.reset();
    feed.drop(bt.kit, bt.kitSigns, bt.wires);
    bt.wires = release(kitGroup, bt.wires);
    bt.kit = release(kitGroup, bt.kit);
    bt.kitSigns = release(kitGroup, bt.kitSigns);
    bt.kitBuilt = bt.kitShown = false;
  }
  for (const cell of cells.values()) cell.job = new StreamJob(`buildings ${cell.key}`, () => cellSteps(cell));
  for (const bt of btiles.values()) {
    bt.farJob = new StreamJob(`distant buildings ${bt.key}`, () => farSteps(bt));
    bt.kitJob = new StreamJob(`street ${bt.key}`, () => kitSteps(bt));
  }

  // ---------- streaming ----------
  const nearIn = NEAR_DISTANCE;
  const nearOut = NEAR_DISTANCE + 40;
  const nearRelease = NEAR_DISTANCE + 160;
  const farRange = lowEnd ? 950 : td > 1.2 ? 1550 : 1250;
  const kitRange = lowEnd ? 280 : 380;
  const kitRelease = kitRange + 200;
  const FAR_BEHIND = 300; // a tile's simple buildings come after the detailed ones this much further on
  const jobs = [];
  let nextJob = 0;
  let groundPending = 0;
  let last = null;
  let groundFirst = true;
  // Blocks are built, and handed to the graphics chip, before the player gets in range of them: 2 s ahead.
  const lead = new Lead(2, 120);
  function plan(job, priority, needed) {
    job.priority = priority;
    job.needed = needed;
    jobs.push(job);
  }
  // `up` (viewHeight) makes detail follow the true distance: from a helicopter, doorknobs and kerb
  // furniture below are as far away as those down the block.
  // Most of the town is neither built nor near: one look at its bounds settles those blocks.
  const beyond = (o, x, z, reach) => x < o.x0 - reach || x > o.x1 + reach || z < o.z0 - reach || z > o.z1 + reach;
  function planStructures(x, z, farLimit = Infinity, up = 0, aheadX = x, aheadZ = z) {
    if (last && last[2] === farLimit && Math.hypot(x - last[0], z - last[1]) <= 4 && Math.abs(up - last[3]) <= 4
      && Math.hypot(aheadX - last[4], aheadZ - last[5]) <= 8) return;
    last = [x, z, farLimit, up, aheadX, aheadZ];
    jobs.length = 0;
    nextJob = 0;
    for (const bt of btiles.values()) {
      if (!bt.farBuilt && !bt.farNext && !bt.kitBuilt && !bt.farJob.begun && !bt.kitJob.begun
        && beyond(bt, x, z, farRange + lead.limit)) { bt.inFar = bt.wired = false; continue; }
      const d = rectDistance(x, z, bt.x0, bt.z0, bt.x1, bt.z1);
      const soon = Math.min(d, rectDistance(aheadX, aheadZ, bt.x0, bt.z0, bt.x1, bt.z1));
      if (bt.ids.length) {
        const range = Math.min(farRange, farLimit);
        bt.inFar = d < farRange;
        if (soon < range && (!bt.farBuilt || bt.farDirty) && !bt.farNext) plan(bt.farJob, d + FAR_BEHIND, d < range);
        if (soon >= farRange && (bt.farNext || bt.farJob.begun)) dropFar(bt);
        if (bt.far) bt.far.visible = bt.inFar;
        if (soon > farRange + 400 && bt.farBuilt) { bt.far = release(group, bt.far); bt.farBuilt = false; }
      }
      const seen = Math.hypot(d, up), nearing = Math.hypot(soon, up);
      if (nearing < kitRange && !bt.kitBuilt) plan(bt.kitJob, d + 60, seen < kitRange);
      else if (nearing > kitRelease && (bt.kitBuilt || bt.kitJob.begun)) releaseKit(bt);
      bt.wired = seen < WIRE_RANGE;
      if (bt.wires && bt.kitShown) bt.wires.visible = bt.wired;
    }
    for (const cell of cells.values()) {
      if (!cell.parts.size && !cell.job.begun && beyond(cell, x, z, nearRelease + lead.limit)) { cell.near = false; continue; }
      const d = Math.hypot(rectDistance(x, z, cell.x0, cell.z0, cell.x1, cell.z1), up);
      const soon = Math.min(d, Math.hypot(rectDistance(aheadX, aheadZ, cell.x0, cell.z0, cell.x1, cell.z1), up));
      cell.near = d < (cell.shown ? nearOut : nearIn);
      if (cell.built) showCell(cell, cell.near);
      else if (soon < nearIn && !cell.feeding) plan(cell.job, d, d < nearIn);
      if (soon > nearRelease && (cell.parts.size || cell.job.begun)) releaseCell(cell);
    }
    // What is in range now comes before what soon will be.
    jobs.sort((a, b) => b.needed - a.needed || a.priority - b.priority);
  }

  const nearestStructure = () => (jobs[nextJob]?.needed ? jobs[nextJob].priority : Infinity);

  function buildStructures(deadline, spare) {
    for (; nextJob < jobs.length; nextJob++) {
      const job = jobs[nextJob], until = job.needed ? deadline : spare;
      if (performance.now() >= until || !job.run(until)) return;
    }
  }

  /** `aheadMs` of the budget, at most, goes to what is not in range yet. Returns how many pieces are left. */
  function buildGeometry(budgetMs, aheadMs = budgetMs) {
    const start = performance.now(), deadline = start + budgetMs, spare = start + aheadMs;
    // The two queues take turns going first, even when one can use the entire slice.
    if (groundFirst) {
      groundPending = terrain.build(deadline, spare);
      buildStructures(deadline, spare);
    } else {
      buildStructures(deadline, spare);
      groundPending = terrain.build(deadline, spare);
    }
    groundFirst = !groundFirst;
    buildMs += performance.now() - start;
    return groundPending + jobs.length - nextJob;
  }

  // ---------- the scenery object the golf controller expects ----------
  const sceneryGroup = new THREE.Group();
  sceneryGroup.add(base.group);
  const probe = { position: new THREE.Vector3(), far: 7000 };
  let time = 0;
  const scenery = {
    group: sceneryGroup,
    setPins: base.setPins,
    setWind: base.setWind,
    splash: base.splash,
    flags: base.flags,
    trees: trees.trees,
    update(dt, camera, t) { base.update(dt, camera ?? probe, t ?? time); trees.update(camera ?? probe, t ?? time); },
  };
  const sharedSky = tex.weatherUniforms;
  const streetWind = [0, 0];
  let lastMist = 0;
  let ownsWind = false;
  function setWeather(weather, roundWind = false, position = probe.position) {
    sharedSky.uSnow.value=weather.snow??0;
    tex.weather.update(position.x, position.z, weather.manualSky ? weather.cloud : undefined);
    const cloud = weather.manualSky ? weather.cloud
      : Math.max(weather.cloud, THREE.MathUtils.smoothstep(tex.weather.cover.value, 0.22, 0.98));
    const night = weather.night ?? 0;
    const twilight = weather.twilight ?? 0;
    const newLight = sharedSky.uCloud.value !== cloud || sharedSky.uNight.value !== night || sharedSky.uTwilight.value !== twilight
      || (sharedSky.uLowSun.value.x > 0) !== !!weather.morning;
    if (newLight || sharedSky.uRain.value !== weather.rain
      || sharedSky.uWetness.value !== weather.wetness || lastMist !== weather.mist) {
      applyWeatherLight(sharedSky, scene, { ...weather, cloud });
      lastMist = weather.mist;
    }
    if (newLight) {
      groundLight(cloud, night, twilight);
      roadLight(cloud, night, twilight);
      base.setCloud(cloud, night, twilight);
      trees.setCloud(cloud, night, twilight);
    }
    if (!roundWind && (!ownsWind || streetWind[0] !== weather.windX || streetWind[1] !== weather.windZ)) {
      streetWind[0] = weather.windX;
      streetWind[1] = weather.windZ;
      base.setWind(streetWind);
      trees.setWind?.(streetWind);
    }
    ownsWind = !roundWind;
  }

  scene.add(terrain.group, roads.group, sceneryGroup, group, kitGroup, streetLights.group, farLamps.mesh, trafficSignals.group);
  // Airport hangars, terminal and fixtures (airport-buildings-*.js); empty unless the airport tract is loaded.
  // N5807R itself is the flyable one parked by airport-ground-view.js, so the buildings' static copy stays off.
  const airport = buildAirportBuildings(world, { uniforms: sharedSky, wind: streetWind, familyPlane: false });
  sceneryGroup.add(airport.group);
  // Runway, taxiways, aprons, paint, airfield lights and fence (airport-ground-*.js); empty without the airport tract.
  const airfield = buildAirportGround(world, { uniforms: sharedSky, road: roads.material, anisotropy: renderer?.capabilities?.getMaxAnisotropy?.() });
  sceneryGroup.add(airfield.group);

  let updatedAt = -Infinity; // the latest update, and the latest after a jump
  let arrivedAt = -Infinity;
  function update(x, z, dt = 0) {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return;
    surfaces.update(x, z);
    time += dt;
    const grade = world.heightAt(x, z);
    probe.position.set(x, grade + 2, z);
    streetLights.update(x, z, sharedSky.uNight.value);
    farLamps.update();
    grass?.update(x, z, camera ? camera.position.y - grade : 2);
    reflected?.update(x, z, false, true);
    lead.update(x, z, dt);
    terrain.lookAhead(lead.x, lead.z);
    const up = camera ? viewHeight(camera.position.y, grade) : 0;
    terrain.update(x, z, dt, Infinity, up);
    roads.update?.(x, z, terrain.ranges?.farRange);
    planStructures(x, z, Infinity, up, lead.x, lead.z);
    const drawnBefore = updatedAt > -Infinity;
    updatedAt = performance.now();
    if (lead.jumped) arrivedAt = updatedAt;
    const spare = lowEnd ? 1.5 : 2.5;
    // The frame that notices a jump has enough to do with leaving: 27 to 35 ms with some building as well.
    const left = lead.jumped && drawnBefore ? 1 : buildGeometry(lowEnd ? 4 : 6, spare);
    const quiet = trees.prepare?.(lead.x, lead.z, updatedAt + spare) !== false && !left;
    if (unread.size) readWalls(performance.now() + (quiet ? 0.6 : 0.2));
    if (quiet && quietWork.length && quietWork[0](performance.now() + 1)) quietWork.shift();
    feed.step(filling ? 16 : updatedAt - arrivedAt < 3000 ? 4 : 1);
    filling &&= feed.waits(300);
    base.update(dt, probe, time);
    trees.update(camera ?? probe, time, 8);
    airport.update(dt, camera ?? probe, time);
    airfield.update(camera ?? probe, time);
  }

  let filling = false; // the loading frames send the first pictures up: nobody sees them yet, so more at a time
  /** A big picture for something outside the city's own blocks (train-livery.js), painted as it goes up. */
  const addPicture = (texture, pieces, priority) => feed.addPicture(texture, pieces, priority);

  // `cover` (arrival.js): the screen may go dark for this, and all of the computer's time go into building.
  // `pictures` false: the frames that follow send the ground's pictures up (`uploading`), instead of all of them at once now.
  function ready(x, z, radius = 250, { farLimit = Infinity, cover = null, pictures = true } = {}) {
    const hop = updatedAt > -Infinity ? Math.hypot(probe.position.x - x, probe.position.z - z) : 0;
    return new Promise((resolve) => {
      surfaces.update(x, z);
      const groundRadius = Math.min(radius, 300);
      reflected?.update(x, z);
      // Recenter even if this point is close to a preceding plan.
      last = null;
      arrivedAt = performance.now();
      let builtAt = 0;
      const later = () => { cover?.begin(hop); setTimeout(step, 0); };
      const step = () => {
        if (!builtAt) {
          const slice = cover?.building ? 40 : 12;
          if (trees.prepare?.(x, z, performance.now() + slice, 0) === false) { later(); return; }
          terrain.update(x, z, 0, groundRadius);
          roads.update?.(x, z, terrain.ranges?.farRange);
          planStructures(x, z, farLimit);
          if (buildGeometry(slice) > 0 && !cover?.enough(terrain.nearest() > radius && nearestStructure() > radius + FAR_BEHIND)) { later(); return; }
          builtAt = performance.now();
          if (cover?.dark) {
            grass?.arrive(x, z, 2);
            trees.refill(x, z);
            arrivedAt = builtAt;
            cover.built();
          }
        }
        // While frames are drawn the graphics chip takes the blocks around the point up, and the trees fill in. In the
        // dark some are drawn in any case: they also put cars and people on the streets.
        const now = performance.now(), dark = !!cover?.dark, drawing = dark || now - updatedAt < 250;
        // (The dark is for all buildings within `radius`, the simple ones as well.)
        if (drawing && (feed.waits(dark ? radius + FAR_BEHIND : radius) || (dark && now - builtAt < 200)) && now - builtAt < 1500) { setTimeout(step, 4); return; }
        // Behind the loading screen nothing is drawn yet.
        if (!drawing) { feed.flush(pictures); trees.refill(x, z); filling = !pictures; }
        terrain.update(x, z, 0, groundRadius);
        resolve();
      };
      step();
    });
  }

  // The browser took the graphics away and gave them back: what was let go after its upload is made again.
  function refillGraphics() {
    restoreGraphics();
    terrain.reloadPhotos();
    for (const bt of btiles.values()) {
      dropFar(bt);
      bt.far = release(group, bt.far);
      bt.farBuilt = false;
      if (bt.kitBuilt) releaseKit(bt);
    }
    feed.lost();
    last = null;
  }
  renderer?.domElement?.addEventListener?.('webglcontextrestored', refillGraphics);

  // ---------- matcher hooks: one building at a time ----------
  function setBuilding(id, { style, fit } = {}) {
    const b = byId.get(id);
    if (!b) return { error: `no building ${id}` };
    const t0 = performance.now();
    const prev = overrides.get(id) ?? {};
    overrides.set(id, { style: style !== undefined ? style : prev.style, fit: fit !== undefined ? fit : prev.fit });
    styleCache.delete(id);
    reflected?.update(probe.position.x, probe.position.z, true);
    const cell = where.get(id);
    const part = buildPart(id);
    cell.parts.set(id, part);
    for (const other of cell.ids) if (!cell.parts.has(other)) cell.parts.set(other, buildPart(other));
    assembleCell(cell);
    cell.tile.farDirty = true;
    dropFar(cell.tile);
    last = null;
    return { triangles: part.result.triangles, warnings: part.result.warnings, ms: +(performance.now() - t0).toFixed(2), style: part.result.style };
  }
  function clearBuilding(id) { overrides.delete(id); return setBuilding(id, {}); }
  function buildingInfo(id) {
    const b = byId.get(id);
    if (!b) return null;
    const opts = optsFor(b, 'near');
    const buf = new GeoBuffer();
    const r = buildBuilding(buf, b, opts);
    return {
      id: b.id, kind: b.kind, name: b.name, poly: b.poly, height: b.height, ridge: b.ridge, roof: b.roof, door: b.door, front: b.front ?? null,
      roofParts: b.roofParts ?? null, style: opts.style, fit: opts.fit, floor: r.floor, builtEave: r.eave, builtRidge: r.ridge, bounds: r.bounds, faces: r.faces, triangles: r.triangles, warnings: r.warnings, override: overrides.get(id) ?? null,
    };
  }

  function stats() {
    const r = renderer?.info?.render ?? {};
    const g = terrain.stats();
    let nearCells = 0;
    let farTiles = 0;
    let kits = 0;
    for (const c of cells.values()) if (c.shown) nearCells++;
    for (const bt of btiles.values()) { if (bt.far?.visible) farTiles++; if (bt.kitBuilt) kits++; }
    return {
      drawCalls: r.calls ?? 0, triangles: r.triangles ?? 0, tilesLoaded: g.tilesLoaded, texturesLoaded: textures.length + g.tilesLoaded,
      tilesLoading: g.tilesLoading, nearCells, farTiles, streetTiles: kits, pending: jobs.length - nextJob + feed.pending,
      groundPending, buildMs: +buildMs.toFixed(1), ...trees.stats(),
    };
  }

  function dispose() {
    renderer?.domElement?.removeEventListener?.('webglcontextrestored', refillGraphics);
    forgetGroup(roads.group);
    surfaces.dispose();
    scene.remove(terrain.group, roads.group, sceneryGroup, group, kitGroup);
    farLamps.dispose();
    streetLights.dispose();
    trafficSignals.dispose();
    if (grass) { terrain.group.remove(grass.mesh); grass.dispose(); }
    feed.dispose();
    terrain.dispose();
    for (const c of cells.values()) releaseCell(c);
    for (const bt of btiles.values()) {
      dropFar(bt);
      release(group, bt.far);
      bt.material?.dispose();
      releaseKit(bt);
    }
    nearMat.dispose();
    streetMat.dispose();
    wireMat.dispose();
    roads.dispose();
    stopShapes?.();
    sceneryGroup.traverse((o) => { o.geometry?.dispose(); });
    base.disposeFurniture();
    base.water.dispose();
    civic.traverse((o) => o.material?.dispose());
    waterTowers.traverse((o) => o.material?.dispose());
    airport.dispose();
    airfield.dispose();
    trees.dispose();
    for (const t of textures) t.dispose();
  }

  await trees.painted;
  return {
    terrain, roads, scenery, streetLights, trafficSignals, headlights, textures: tex, update, setWeather, ready, addPicture, stats, dispose,
    // Extras for tools and the dev page.
    /** Is anything within `radius` still on its way to the graphics chip? */
    uploading: (radius) => feed.waits(radius),
    busy: () => nextJob < jobs.length || groundPending > 0 || feed.pending > 0 || terrain.photosPending(probe.position.x, probe.position.z, 300),
    setBuilding, clearBuilding, buildingInfo, buildings: byId, replaceBuilding, streetItems,
    buildingOptions: (id, lod = 'near') => {
      const b = byId.get(id);
      if (!b) return null;
      const opts = optsFor(b, lod);
      if (lod === 'near' && !scenicBuildings.has(b) && !overrides.has(id)) opts.yardWorld = world;
      return opts;
    },
    // The near buffer already built for an undamaged building ({buf, result}), or null (destruct-view.js).
    buildingGeometry: (id) => {
      const part = replaced.has(id) ? null : where.get(id)?.parts.get(id);
      // Its own copy: the part looks into its whole cell's arrays, and damage keeps this for as long as the ruin stands.
      return part?.result ? { buf: Object.assign(new GeoBuffer(), part, Object.fromEntries(Object.entries(part).filter(([, v]) => ArrayBuffer.isView(v)).map(([k, v]) => [k, v.slice()]))), result: part.result } : null;
    },
  };
}
