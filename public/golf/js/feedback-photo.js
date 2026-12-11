export const MAX_FEEDBACK_PHOTOS = 4;
export const FEEDBACK_PHOTO_ACCEPT = 'image/jpeg,image/png,image/webp';

const MIB = 1024 * 1024;
const MAX_SOURCE_BYTES = 32 * MIB;
const MAX_SOURCE_PIXELS = 64_000_000;
const MAX_OUTPUT_BYTES = 2 * MIB;
const JPEG = 'image/jpeg';
const ENCODE_ATTEMPTS = [[1920, 0.87], [1920, 0.74], [1500, 0.75], [1080, 0.70], [720, 0.62]];
const UNREADABLE = 'This photo could not be read. Try a different photo or export a new copy.';
const CANNOT_SAVE = 'This photo could not be saved as a JPEG under 2 MB. Try a smaller copy.';

const readBytes = async (file, from, length) => new Uint8Array(await file.slice(from, from + length).arrayBuffer());
const ascii = (bytes, offset, label) => [...label].every((letter, index) => bytes[offset + index] === letter.charCodeAt(0));

async function jpegSize(file, prefix) {
  let bytes = prefix, start = 0, at = 2;
  // Skip metadata segments by length without allocating their payloads.
  while (at + 3 < file.size) {
    if (at + 11 > start + bytes.length && at > start) {
      bytes = await readBytes(file, at, 65536);
      start = at;
    }
    let i = at - start;
    if (bytes[i++] !== 0xff) return null;
    while (bytes[i] === 0xff) i++;
    if (i === bytes.length) { at = start + i - 1; continue; }
    if (i + 9 >= bytes.length && start + bytes.length < file.size) {
      at = start + i - 1;
      bytes = await readBytes(file, at, 65536);
      start = at;
      i = 1;
    }
    const marker = bytes[i++];
    if (marker === 0xda || marker === 0xd9 || !marker) return null;
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) { at = start + i; continue; }
    const length = bytes[i] * 256 + bytes[i + 1];
    if (!Number.isFinite(length) || length < 2 || start + i + length > file.size) return null;
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      if (length < 8) return null;
      return [bytes[i + 5] * 256 + bytes[i + 6], bytes[i + 3] * 256 + bytes[i + 4]];
    }
    at = start + i + length;
  }
  return null;
}

function webpSize(bytes) {
  if (bytes.length < 30) return null;
  const view = new DataView(bytes.buffer);
  if (ascii(bytes, 12, 'VP8X')) {
    const value = (i) => 1 + bytes[i] + 256 * bytes[i + 1] + 65536 * bytes[i + 2];
    return [value(24), value(27)];
  }
  if (ascii(bytes, 12, 'VP8L') && bytes[20] === 0x2f) {
    const size = view.getUint32(21, true);
    return [1 + (size & 0x3fff), 1 + ((size >>> 14) & 0x3fff)];
  }
  if (ascii(bytes, 12, 'VP8 ') && bytes[23] === 0x9d && bytes[24] === 0x01 && bytes[25] === 0x2a) {
    return [view.getUint16(26, true) & 0x3fff, view.getUint16(28, true) & 0x3fff];
  }
  return null;
}

async function inspectPhoto(file) {
  let bytes;
  try { bytes = await readBytes(file, 0, 65536); } catch { throw new Error(UNREADABLE); }
  let mime = null, size = null;
  if (bytes[0] === 0xff && bytes[1] === 0xd8) {
    mime = JPEG;
    try { size = await jpegSize(file, bytes); } catch { throw new Error(UNREADABLE); }
  } else if ([137, 80, 78, 71, 13, 10, 26, 10].every((value, i) => bytes[i] === value)) {
    mime = 'image/png';
    if (bytes.length >= 24 && ascii(bytes, 12, 'IHDR')) {
      const data = new DataView(bytes.buffer);
      size = [data.getUint32(16), data.getUint32(20)];
    }
  } else if (ascii(bytes, 0, 'RIFF') && ascii(bytes, 8, 'WEBP')) {
    mime = 'image/webp';
    size = webpSize(bytes);
  }
  if (!mime) throw new Error('Choose a JPEG, PNG, or WebP photo. For HEIC, export a JPEG copy first.');
  if (!size?.every(dimension => Number.isInteger(dimension) && dimension > 0)) throw new Error(UNREADABLE);
  if (size[0] * size[1] > MAX_SOURCE_PIXELS || Math.max(...size) > 32768) {
    throw new Error('This photo has too many pixels. Resize it before uploading.');
  }
  return mime;
}

async function decodePhoto(source) {
  if (typeof globalThis.createImageBitmap === 'function') {
    try {
      const bitmap = await globalThis.createImageBitmap(source, { imageOrientation: 'from-image' });
      return { image: bitmap, width: bitmap.width, height: bitmap.height, release: () => bitmap.close() };
    } catch { /* Some browser decoders only support the image element path. */ }
  }
  const image = document.createElement('img');
  const url = URL.createObjectURL(source);
  const release = () => { image.removeAttribute('src'); URL.revokeObjectURL(url); };
  try {
    await new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = reject;
      image.src = url;
    });
    return { image, width: image.naturalWidth, height: image.naturalHeight, release };
  } catch (error) {
    release();
    throw error;
  } finally {
    image.onload = image.onerror = null;
  }
}

/** Prepare one local photo as a fresh JPEG containing only the rendered image. */
export async function prepareFeedbackPhoto(file) {
  if (!(file instanceof Blob) || !file.size) throw new Error('Choose a photo that contains image data.');
  if (file.size > MAX_SOURCE_BYTES) throw new Error('Choose a photo that is 32 MB or smaller.');
  const mime = await inspectPhoto(file);
  const source = file.type === mime ? file : file.slice(0, file.size, mime);
  let decoded;
  try { decoded = await decodePhoto(source); } catch { throw new Error(UNREADABLE); }
  let canvas;
  try {
    const { image, width, height } = decoded;
    if (!width || !height) throw new Error(UNREADABLE);
    canvas = document.createElement('canvas');
    const painter = canvas.getContext('2d', { alpha: false });
    if (!painter || typeof canvas.toBlob !== 'function') throw new Error('This browser could not prepare the photo. Try a different browser.');
    let drawnWidth = 0, drawnHeight = 0;
    for (const [side, quality] of ENCODE_ATTEMPTS) {
      const scale = Math.min(1, side / Math.max(width, height));
      const w = Math.max(1, Math.round(width * scale)), h = Math.max(1, Math.round(height * scale));
      if (drawnWidth !== w || drawnHeight !== h) {
        canvas.width = w;
        canvas.height = h;
        painter.fillStyle = '#fff';
        painter.fillRect(0, 0, w, h);
        painter.imageSmoothingQuality = 'high';
        try { painter.drawImage(image, 0, 0, w, h); } catch { throw new Error(UNREADABLE); }
        drawnWidth = w;
        drawnHeight = h;
      }
      let blob;
      try { blob = await new Promise(resolve => canvas.toBlob(resolve, JPEG, quality)); } catch { throw new Error(CANNOT_SAVE); }
      if (!blob) continue;
      if (blob.type !== JPEG) break;
      if (blob.size > 0 && blob.size <= MAX_OUTPUT_BYTES) return blob;
    }
    throw new Error(CANNOT_SAVE);
  } finally {
    decoded.release();
    if (canvas) { canvas.width = 0; canvas.height = 0; }
  }
}
