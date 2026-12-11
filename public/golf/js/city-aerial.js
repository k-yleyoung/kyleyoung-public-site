import { photoTilePath, photoTiles } from './tile-layout.js';

const DETAIL_SCALE = 0.9;
const CONCURRENT_LOADS = 4;
const CACHE_LIMIT = 24;

async function loadPhoto(url) {
  const image = new Image();
  image.crossOrigin = 'anonymous';
  image.src = url;
  await image.decode();
  return image;
}

/** Overlay the visible survey photos on the overview as their images decode. */
export class CityAerial {
  constructor(course, dataUrl, invalidate, load = loadPhoto) {
    this.tiles = Array.from(photoTiles(course), tile => ({ ...tile, file: photoTilePath(tile) }))
      .filter(tile => tile.file);
    this.dataUrl = dataUrl;
    this.invalidate = invalidate;
    this.load = load;
    this.activeLoads = 0;
    this.cache = new Map();
  }

  request(file) {
    const entry = { pending: true, image: null };
    this.cache.set(file, entry);
    this.activeLoads++;
    this.load(this.dataUrl + file).then(image => { entry.image = image; }, () => {
      // Keep the overview in place under a missing or unavailable photo.
    }).finally(() => {
      this.activeLoads--;
      entry.pending = false;
      if (this.cache.get(file) === entry) this.invalidate();
    });
  }

  paint(g, atlas, at) {
    if (atlas.scale < DETAIL_SCALE) return;
    const [left, top] = atlas.worldAt(0, 0);
    const [right, bottom] = atlas.worldAt(atlas.width, atlas.height);
    const visible = this.tiles.filter(t => t.x0 < right && t.x1 > left && t.z0 < bottom && t.z1 > top);
    const files = new Set(visible.map(tile => tile.file));
    if (files.size > CACHE_LIMIT) return; // Wide views can still use the city overview.

    // Reclaim panned-away images before requesting the current viewport.
    const missing = [...files].filter(file => !this.cache.has(file)).length;
    for (const [file, entry] of this.cache) {
      if (this.cache.size + missing <= CACHE_LIMIT) break;
      if (!files.has(file) && !entry.pending) this.cache.delete(file);
    }
    const nearCenter = t => Math.hypot((t.x0 + t.x1) / 2 - atlas.cx, (t.z0 + t.z1) / 2 - atlas.cz);
    visible.sort((a, b) => nearCenter(a) - nearCenter(b));
    for (const tile of visible) {
      const entry = this.cache.get(tile.file);
      if (!entry && this.activeLoads < CONCURRENT_LOADS && this.cache.size < CACHE_LIMIT) this.request(tile.file);
      const image = entry?.image;
      if (!image) continue;
      const w = tile.x1 - tile.x0, h = tile.z1 - tile.z0;
      const px = image.width / tile.size, py = image.height / tile.size;
      const [x, y] = at([tile.x0, tile.z0]);
      // Boundary tiles keep their original photo origin. Crop out the portion on
      // the wrong side of a survey seam instead of compressing the whole image.
      g.drawImage(image, (tile.x0 - tile.photoX) * px, (tile.z0 - (tile.photoZ ?? tile.z0)) * py,
        w * px, h * py, x, y, w * atlas.scale, h * atlas.scale);
    }
  }

  clear() {
    this.cache.clear();
  }
}
