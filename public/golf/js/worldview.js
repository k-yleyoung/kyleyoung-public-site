import { addBatch, batchCityMesh, streetOrder } from './city-batches.js';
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
import { QUALITY } from './config.js';
import { createLawnBlades } from './grass.js';
import { loadScenicHeight, pavementPolygon, WorldLoadError } from './world.js';
import { createGround, rectDistance, tileGrid } from './tiles.js';
import { buildScenery, buildTrees } from './scenery.js';
import { buildCivicSurfaces } from './civic-surfaces.js';
import { buildRoads } from './roads.js';
import { pavingTexture } from './paving-texture.js';
import { GeoBuffer, buildBuilding, buildingMaterial, buildSigns, resolveStyle, NEAR_DISTANCE } from './houses.js';
import { planStreets, buildStreetItems } from './streetkit.js';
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
import { packedPhoto, redTexture, unpackPhoto } from './atlas-memory.js';
import { phonePicture } from './phone-map.js';

function loadTexture(url, file, { srgb = false, mipmaps = true } = {}) {
  return new Promise((resolve, reject) => {
    new THREE.TextureLoader().load(url + file, (t) => {
      t.flipY = false;
      t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      t.generateMipmaps = mipmaps;
      t.minFilter = mipmaps ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
      t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
      resolve(t);
    }, undefined, () => reject(new WorldLoadError(file)));
  });
}

/** Height of the camera above its street that counts as distance: nothing for a chase camera or a balcony. */
export const viewHeight = (cameraY, grade) => Math.max(0, cameraY - grade - 12);

const CELL = 64; // near buildings are built and merged per 64 m cell (16 to a tile)
const makeCanvas = typeof document !== 'undefined' ? (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h }) : null;

// The low-resolution finish atlas still has concrete under some former
// sidewalks. Reuse the gameplay verge outlines once at load. Road, apron
// and drive meshes sit above this surface, including their cut edges.
export function paintGrassVerges(ctx, world) {
  const strips = world.course.frontageGrass;
  if (!strips?.length) return;
  const { minX, minZ, maxX, maxZ } = world.bounds;
  ctx.save();
  ctx.scale(ctx.canvas.width / (maxX - minX), ctx.canvas.height / (maxZ - minZ));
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

// The far fields and airfield keep their aerial, terrain, shadows and
// collision map on first draw. Fetch the close-up masks on approach.
export function surfaceStream(load) {
  const pending = [], loading = new Set(), painted = new Set();
  let disposed = false;
  // `texture`: the atlas a strip is painted on. It is uploaded once for all the strips that are on their way together.
  function add(region, file, paint, texture = null) {
    pending.push({ region, file, paint, texture, retryAt: 0 });
  }
  const busy = texture => [...pending, ...loading].some(job => job.texture === texture);
  function arrived(job) {
    loading.delete(job);
    if (![...loading].some(other => other.texture === job.texture) && painted.delete(job.texture)) job.texture.needsUpdate = true;
  }
  function update(x, z, reach = 1050) {
    for (let i = pending.length - 1; i >= 0; i--) {
      const job = pending[i];
      const { seam, maxX, minX, minZ, maxZ } = job.region;
      if (rectDistance(x, z, minX ?? seam, minZ, maxX ?? seam, maxZ) > reach ||
          (job.retryAt && performance.now() < job.retryAt)) continue;
      pending.splice(i, 1);
      loading.add(job);
      load(job.file).then(texture => {
        try {
          if (disposed) return;
          job.paint(texture.image);
          if (job.texture) painted.add(job.texture);
        } finally {
          texture.dispose();
        }
      }).catch(() => {
        // Keep the aerial fallback and allow one retry on a weak connection.
        if (disposed) return;
        if (!job.retryAt) {
          job.retryAt = performance.now() + 15000;
          pending.push(job);
        } else if (job.texture) painted.add(job.texture); // nothing more is coming: the atlas goes up as it is
      }).finally(() => { if (!disposed) arrived(job); });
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
    const draw = image => ctx.drawImage(image, x, first, w, last - first);
    if (texture) draw(texture.image);
    else stream.add(region, region.files[file], image => {
      draw(image);
      // Repaint only the replaced strip. Painting the whole city again
      // would darken the antialiased edges of previously drawn verges.
      if (file === world.course.groundFinish) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(x, first, w, last - first);
        ctx.clip();
        paintFields(ctx, world, null, true);
        paintGrassVerges(ctx, world);
        ctx.restore();
      } else if (file === world.course.groundCover) paintFields(ctx, world, [x, first, w, last - first]);
    }, core);
  }
  band(outerWestAtlas, outerWest, 0, outerWidth);
  band(outerEastAtlas, outerEast, priorWidth, outerEastWidth);
  band(airportAtlas, airport, priorWidth + outerEastWidth, airportWidth);
  if (file === world.course.groundFinish) { paintFields(ctx, world, null, true); paintGrassVerges(ctx, world); }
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
  return (x, z) => {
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
  const q = typeof quality === 'string' ? QUALITY[quality] ?? QUALITY.medium : quality ?? QUALITY.medium;
  const files = [['aerial', 'aerial.jpg', { srgb: true }], ['shade', 'shade.jpg', {}], ['m0', 'masks0.png', {}], ['m1', 'masks1.png', {}], ['m2', 'masks2.png', {}]];
  // The material map is optional. Older data and incomplete preview caches can use the aerial.
  const surfaces = surfaceStream(file => loadTexture(dataUrl, world.course.phone ? phonePicture(file) : file));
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
  let done = 0;
  const loading = Promise.all(layers.map(async layer => {
    const texture = await layer;
    onProgress?.(++done / (layers.length + 2));
    return texture;
  }));
  // Build the two normal maps and the paving tile while the browser fetches the imagery.
  const makeNormals = (world) => groundNormals(world, !!phone); // again after a lost graphics context, with the same arguments
  const normals = makeNormals(world);
  const anisotropy = renderer?.capabilities?.getMaxAnisotropy?.() ?? 1;
  const paving = pavingTexture((q.terrainDetail ?? 1) < 0.8 ? 256 : 512, anisotropy);
  const loaded = await loading;
  const textures = loaded.slice(0, files.length);
  textures[1] = redTexture(textures[1]); // shade.jpg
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
  tex.canopyShadows = buildCanopyShadows(world, sunDirection(), td, renderer?.capabilities?.maxTextureSize, tex.weather.cover);
  if (tex.canopyShadows) textures.push(tex.canopyShadows.texture);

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
  const streetLights = new StreetLights(world, streetItems, { ...q, maxTextureSize: renderer?.capabilities?.maxTextureSize });
  const trafficSignals = new TrafficSignals(world, streetItems, q);
  const headlights = new VehicleHeadlights();
  tex.weatherUniforms = { ...weatherUniforms(), ...streetLights.uniforms, ...headlights.uniforms };
  const farLamps = new FarLamps(streetLights, tex.weatherUniforms);

  // Ground, roads, sky, water, course furniture.
  const terrain = createGround(world, tex, q, { dataUrl, renderer, normals });
  // The compact copy of the lawn atlas (grass.js atlasPixels) sorts the lawns the same as the full one.
  const grass = q.grass ? createLawnBlades(world, tex, { compactAtlas: true, tier: q === QUALITY.high ? 'high' : 'medium' }) : null;
  if (grass) terrain.group.add(grass.mesh);
  const roads = buildRoads(world, tex);
  const built = asBuilt(world);
  releaseGroup(roads.group, () => {
    const again = buildRoads(built, tex);
    again.material.dispose();
    return again.group;
  });
  const groundLight = weatherSurfaceLight(terrain.uniforms);
  const roadLight = weatherSurfaceLight(roads.material.uniforms);
  const base = buildScenery(world, tex, q, { trees: false, buildings: false });
  const trees = buildTrees(world, q, tex.canopyShadows, tex.weatherUniforms, tex.samplePhoto);
  const civic = buildCivicSurfaces(world);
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
    releasePicture(lawn, () => loadTexture(materialUrl, lawnFile));
    releasePicture(tex.scenic?.photo, () => loadScenicAtlas(dataUrl, course, scenicSize).then(({ photo }) => photo));
  }
  const waterTowers = buildWaterTowers(world);
  base.group.add(trees.group, civic, waterTowers);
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
    tex.samplePhoto = sampleRoof = null;
    return true;
  }
  // Memory to give back in frames that have nothing to build, a millisecond at a time.
  const quietWork = [readPhoto];
  if (world.surface instanceof Uint8Array && course.surface) {
    world.surface = new SurfaceTiles(world.surface, course.surface.w, course.surface.h);
    quietWork.push((until) => world.surface.pack(until));
  }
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
    if (!btiles.has(tk)) btiles.set(tk, { key: tk, x0: tx0, z0: tz0, x1: tx0 + grid.size, z1: tz0 + grid.size, ids: [], far: null, material: null, hide: 0, kit: null, kitSigns: null, farDirty: false });
    const bt = btiles.get(tk);
    bt.ids.push(b.id);
    const ck = `${tk},${ci}`;
    if (!cells.has(ck)) {
      const x0 = tx0 + (ci % 4) * CELL;
      const z0 = tz0 + Math.floor(ci / 4) * CELL;
      cells.set(ck, { key: ck, tile: bt, ci, x0, z0, x1: x0 + CELL, z1: z0 + CELL, ids: [], parts: new Map(), mesh: null, signs: null, shown: false });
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
    }
    cell.tile.farDirty = true;
    cell.tile.farWork = null;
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
  function assembleCell(cell) {
    const list = cell.ids.map((id) => cell.parts.get(id)).filter(Boolean);
    const batches = [];
    let indexCount = 0;
    for (const part of list) addBatch(batches, indexCount += part.idx.length);
    if (cell.mesh) { group.remove(cell.mesh); cell.mesh.geometry.dispose(); }
    if (cell.signs) { group.remove(cell.signs); cell.signs.geometry.dispose(); cell.signs.material.map?.dispose(); cell.signs.material.dispose(); }
    cell.mesh = null;
    cell.signs = null;
    if (indexCount) {
      cell.mesh = new THREE.Mesh(GeoBuffer.geometryFromParts(list, true), nearMat);
      batchCityMesh(cell.mesh, batches);
      cell.mesh.castShadow = true;
      cell.mesh.matrixAutoUpdate = false;
      cell.mesh.name = `buildings near ${cell.key}`;
      cell.mesh.visible = cell.shown;
      group.add(cell.mesh);
    }
    const signs = list.flatMap((p) => p.signs ?? []);
    if (signs.length) {
      cell.signs = buildSigns(signs, makeCanvas);
      if (cell.signs) { cell.signs.visible = cell.shown; group.add(cell.signs); }
    }
  }
  function buildCell(cell, deadline = Infinity) {
    const t0 = performance.now();
    for (const id of cell.ids) {
      if (cell.parts.has(id)) continue;
      cell.parts.set(id, buildPart(id));
      const now = performance.now();
      if (now >= deadline) {
        buildMs += now - t0;
        return false;
      }
    }
    assembleCell(cell);
    cell.built = true;
    buildMs += performance.now() - t0;
  }
  function showCell(cell, visible) {
    if (cell.shown === visible) return;
    cell.shown = visible;
    if (cell.mesh) cell.mesh.visible = visible;
    if (cell.signs) cell.signs.visible = visible;
    const tile = cell.tile;
    const bit = 1 << cell.ci;
    tile.hide = visible ? tile.hide | bit : tile.hide & ~bit;
    if (tile.material) tile.material.uniforms.uHide.value = tile.hide;
  }
  function releaseCell(cell) {
    if (cell.mesh) { group.remove(cell.mesh); cell.mesh.geometry.dispose(); cell.mesh = null; }
    if (cell.signs) { group.remove(cell.signs); cell.signs.geometry.dispose(); cell.signs.material.map?.dispose(); cell.signs.material.dispose(); cell.signs = null; }
    cell.parts.clear();
    cell.built = false;
    cell.shown = false;
  }
  function buildFar(bt, deadline) {
    const t0 = performance.now();
    // A dense tile can take several frames. Keep its current mesh until the replacement is complete.
    const work = bt.farWork ??= {
      buffer: new GeoBuffer(), index: 0, batches: [],
      ids: [...bt.ids].sort((a,b) => where.get(a).ci - where.get(b).ci),
    };
    const buf = work.buffer;
    while (work.index < work.ids.length) {
      const id = work.ids[work.index];
      const b = byId.get(id);
      buf.cellId = where.get(id).ci;
      (replaced.get(id) ?? buildBuilding)(buf, b, optsFor(b, 'far'));
      work.index++;
      if (where.get(work.ids[work.index])?.ci !== buf.cellId)
        addBatch(work.batches, buf.idx.length, 1 << buf.cellId);
      const now = performance.now();
      if (now >= deadline) {
        buildMs += now - t0;
        return false;
      }
    }
    if (bt.far) { group.remove(bt.far); bt.far.geometry.dispose(); }
    bt.far = null;
    if (buf.idx.length) {
      if (!bt.material) {
        bt.material = buildingMaterial(null, tex.canopyShadows, tex.weatherUniforms);
        bt.material.uniforms.uHide.value = bt.hide;
      }
      bt.far = new THREE.Mesh(buf.toGeometry(), bt.material);
      batchCityMesh(bt.far, work.batches);
      releaseGeometry(bt.far.geometry);
      bt.far.matrixAutoUpdate = false;
      bt.far.name = `buildings far ${bt.key}`;
      group.add(bt.far);
    }
    bt.farBuilt = true;
    bt.farDirty = false;
    bt.farWork = null;
    buildMs += performance.now() - t0;
  }
  function buildKit(bt, deadline) {
    const work = bt.kitWork ??= {
      buf: new StreetBuffer(), index: 0, signs: [], batches: [],
      items: streetOrder(streetItems.get(bt.key) ?? [], bt),
    };
    const { buf, signs, items } = work;
    while (work.index < items.length) {
      const end = Math.min(work.index + 16, items.length);
      signs.push(...buildStreetItems(buf, world, items.slice(work.index, end)));
      work.index = end;
      addBatch(work.batches, buf.idx.length);
      if (performance.now() >= deadline) return false;
    }
    if (buf.idx.length) {
      bt.kit = new THREE.Mesh(buf.toGeometry(), streetMat);
      batchCityMesh(bt.kit, work.batches);
      releaseGeometry(bt.kit.geometry, ['position', 'index']);
      bt.kit.castShadow = true;
      bt.kit.matrixAutoUpdate = false;
      bt.kit.name = `street ${bt.key}`;
      kitGroup.add(bt.kit);
      bt.wires = wireMesh(buf, bt.kit.geometry, wireMat);
      if (bt.wires) kitGroup.add(bt.wires);
    }
    if (signs.length) {
      bt.kitSigns = buildSigns(signs, makeCanvas);
      if (bt.kitSigns) kitGroup.add(bt.kitSigns);
    }
    bt.kitBuilt = true;
    bt.kitWork = null;
  }
  function releaseKit(bt) {
    if (bt.wires) { kitGroup.remove(bt.wires); bt.wires.geometry.dispose(); bt.wires = null; }
    if (bt.kit) { kitGroup.remove(bt.kit); bt.kit.geometry.dispose(); bt.kit = null; }
    if (bt.kitSigns) { kitGroup.remove(bt.kitSigns); bt.kitSigns.geometry.dispose(); bt.kitSigns.material.map?.dispose(); bt.kitSigns.material.dispose(); bt.kitSigns = null; }
    bt.kitBuilt = false;
  }

  // ---------- streaming ----------
  const nearIn = NEAR_DISTANCE;
  const nearOut = NEAR_DISTANCE + 40;
  const nearRelease = NEAR_DISTANCE + 160;
  const farRange = lowEnd ? 950 : td > 1.2 ? 1550 : 1250;
  const kitRange = lowEnd ? 280 : 380;
  const kitRelease = kitRange + 200;
  const jobs = [];
  let nextJob = 0;
  let groundPending = 0;
  let last = null;
  let groundFirst = true;
  // `up` (viewHeight) makes detail follow the true distance: from a helicopter, doorknobs and kerb
  // furniture below are as far away as those down the block.
  function planStructures(x, z, farLimit = Infinity, up = 0) {
    if (last && last[2] === farLimit && Math.hypot(x - last[0], z - last[1]) <= 4 && Math.abs(up - last[3]) <= 4) return;
    last = [x, z, farLimit, up];
    jobs.length = 0;
    nextJob = 0;
    for (const bt of btiles.values()) {
      const d = rectDistance(x, z, bt.x0, bt.z0, bt.x1, bt.z1);
      if (bt.ids.length) {
        if (d < Math.min(farRange, farLimit) && (!bt.farBuilt || bt.farDirty)) jobs.push([d + 300, deadline => buildFar(bt, deadline)]);
        if (d >= farRange) bt.farWork = null;
        if (bt.far) bt.far.visible = d < farRange;
        if (d > farRange + 400 && bt.farBuilt) { if (bt.far) { group.remove(bt.far); bt.far.geometry.dispose(); bt.far = null; } bt.farBuilt = false; }
      }
      const seen = Math.hypot(d, up);
      if (seen < kitRange && !bt.kitBuilt) jobs.push([d + 60, deadline => buildKit(bt, deadline)]);
      else if (seen > kitRelease) {
        bt.kitWork = null;
        if (bt.kitBuilt) releaseKit(bt);
      }
      if (bt.wires) bt.wires.visible = seen < WIRE_RANGE;
    }
    for (const cell of cells.values()) {
      const d = Math.hypot(rectDistance(x, z, cell.x0, cell.z0, cell.x1, cell.z1), up);
      if (d < nearIn && !cell.built) {
        jobs.push([d, deadline => {
          if (buildCell(cell, deadline) === false) return false;
          // The final job can finish while the player stands still. Switch both LODs immediately.
          showCell(cell, true);
        }]);
      } else {
        if (cell.built) showCell(cell, d < (cell.shown ? nearOut : nearIn));
        if (d > nearRelease && cell.parts.size) releaseCell(cell);
      }
    }
    jobs.sort((a, b) => a[0] - b[0]);
  }

  function buildStructures(deadline) {
    while (nextJob < jobs.length && performance.now() < deadline) {
      if (jobs[nextJob][1](deadline) === false) break;
      nextJob++;
    }
  }

  function buildGeometry(budgetMs) {
    const deadline = performance.now() + budgetMs;
    // The two queues take turns going first, even when one can use the entire slice.
    if (groundFirst) {
      groundPending = terrain.build(deadline);
      buildStructures(deadline);
    } else {
      buildStructures(deadline);
      groundPending = terrain.build(deadline);
    }
    groundFirst = !groundFirst;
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

  function update(x, z, dt = 0) {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return;
    surfaces.update(x, z);
    time += dt;
    const grade = world.heightAt(x, z);
    probe.position.set(x, grade + 2, z);
    streetLights.update(x, z, sharedSky.uNight.value);
    farLamps.update();
    grass?.update(x, z, camera ? camera.position.y - grade : 2);
    reflected?.update(x, z);
    const up = camera ? viewHeight(camera.position.y, grade) : 0;
    terrain.update(x, z, dt, Infinity, up);
    roads.update?.(x, z, terrain.ranges?.farRange);
    planStructures(x, z, Infinity, up);
    if (!buildGeometry(lowEnd ? 4 : 6) && quietWork.length && quietWork[0](performance.now() + 1)) quietWork.shift();
    base.update(dt, probe, time);
    trees.update(camera ?? probe, time);
    airport.update(dt, camera ?? probe, time);
    airfield.update(camera ?? probe, time);
  }

  function ready(x, z, radius = 250, { farLimit = Infinity } = {}) {
    return new Promise((resolve) => {
      surfaces.update(x, z);
      const groundRadius = Math.min(radius, 300);
      reflected?.update(x, z);
      trees.refill(x, z);
      // Recenter even if this point is close to a preceding plan.
      last = null;
      const step = () => {
        terrain.update(x, z, 0, groundRadius);
        roads.update?.(x, z, terrain.ranges?.farRange);
        planStructures(x, z, farLimit);
        const left = buildGeometry(12);
        if (left > 0) { setTimeout(step, 0); return; }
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
      if (bt.far) { group.remove(bt.far); bt.far.geometry.dispose(); bt.far = null; }
      bt.farBuilt = false;
      if (bt.kitBuilt) releaseKit(bt);
    }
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
    if (cell.built) assembleCell(cell);
    else buildCell(cell);
    cell.tile.farDirty = true;
    cell.tile.farWork = null;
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
      tilesLoading: g.tilesLoading, nearCells, farTiles, streetTiles: kits, pending: jobs.length - nextJob,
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
    terrain.dispose();
    for (const c of cells.values()) releaseCell(c);
    for (const bt of btiles.values()) {
      bt.farWork = null;
      bt.kitWork = null;
      if (bt.far) bt.far.geometry.dispose();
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

  return {
    terrain, roads, scenery, streetLights, trafficSignals, headlights, textures: tex, update, setWeather, ready, stats, dispose,
    // Extras for tools and the dev page.
    busy: () => nextJob < jobs.length || groundPending > 0 || terrain.photosPending(probe.position.x, probe.position.z, 300),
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
