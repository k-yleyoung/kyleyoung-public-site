// The city's ground pictures are 4224 x 3840 pixels: 65 MB each as a canvas and 87 MB as a texture. Phones close a tab
// that holds too much, so nothing here is kept in more channels, or more often, than something reads.
import * as THREE from 'three';
import { discard } from './config.js';

const ROWS = 256; // read in strips, so a copy never needs a second whole picture

/** Calls `each(pixels, first, count)` with the RGBA bytes of successive strips, to use at once; `first` counts pixels from the top left. */
export function readStrips(ctx, width, height, each) {
  for (let y = 0; y < height; y += ROWS) {
    const rows = Math.min(ROWS, height - y);
    const { data } = ctx.getImageData(0, y, width, rows);
    each(data, y * width, rows * width);
    discard(data);
  }
}

/** A texture whose shaders read only red (the baked tree shade), kept as that one channel: a quarter of the memory. */
export function redTexture(texture) {
  const canvas = texture?.image, ctx = canvas?.getContext?.('2d');
  if (!ctx) return texture; // a plain picture (previews and tests) stays as it is
  const { width, height } = canvas, red = new Uint8Array(width * height);
  readStrips(ctx, width, height, (p, first, count) => { for (let i = 0; i < count; i++) red[first + i] = p[4 * i]; });
  const out = new THREE.DataTexture(red, width, height, THREE.RedFormat);
  for (const key of ['colorSpace', 'flipY', 'generateMipmaps', 'minFilter', 'magFilter', 'wrapS', 'wrapT', 'anisotropy']) out[key] = texture[key];
  out.needsUpdate = true;
  texture.dispose();
  canvas.width = canvas.height = 0; // Safari holds a canvas's pixels until it is collected or resized
  return out;
}

const DARK = 0x0020; // stands for black, because 0 means outside the photo

/** The photo in 16-bit colour, for the roof and tree tints on phones: half the memory, within 7 of 255 per channel. */
export function packedPhoto(ctx, width, height) {
  const packed = new Uint16Array(width * height);
  readStrips(ctx, width, height, (p, first, count) => {
    for (let i = 0, k = 0; i < count; i++, k += 4) {
      if (p[k + 3]) packed[first + i] = (p[k] >> 3) << 11 | (p[k + 1] >> 2) << 5 | p[k + 2] >> 3 || DARK;
    }
  });
  return packed;
}

/** Writes the colour of a packed pixel into `rgb`, or returns null outside the photo. */
export function unpackPhoto(pixel, rgb) {
  if (!pixel) return null;
  const r = pixel >> 11, g = pixel >> 5 & 63, b = pixel & 31;
  rgb[0] = r << 3 | r >> 2; rgb[1] = g << 2 | g >> 4; rgb[2] = b << 3 | b >> 2;
  return rgb;
}
