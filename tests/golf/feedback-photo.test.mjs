import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FEEDBACK_PHOTO_ACCEPT, MAX_FEEDBACK_PHOTOS, prepareFeedbackPhoto } from '../../public/golf/js/feedback-photo.js';

test('photo picker lists four raster attachments and validates contents over a declared type', async () => {
  assert.equal(MAX_FEEDBACK_PHOTOS, 4);
  assert.equal(FEEDBACK_PHOTO_ACCEPT, 'image/jpeg,image/png,image/webp');
  await assert.rejects(prepareFeedbackPhoto(new Blob()), /contains image data/);
  await assert.rejects(prepareFeedbackPhoto(new Blob(['<svg/>'], { type: 'image/jpeg' })), /Choose a JPEG, PNG, or WebP/);
  await assert.rejects(prepareFeedbackPhoto(new Blob([new Uint8Array(32 * 1024 * 1024 + 1)])), /32 MB/);
});

test('unreadable images with known signatures produce a decode error', async () => {
  const broken = new Blob([Uint8Array.of(255, 216, 255, 225, 0, 16, 7, 8)], { type: 'image/jpeg' });
  await assert.rejects(prepareFeedbackPhoto(broken), /photo could not be read/);
});

test('oversized PNG, WebP and metadata-heavy JPEG dimensions are checked before decoding', async () => {
  const png = Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82, 0, 0, 66, 104, 0, 0, 66, 104);
  const webp = Uint8Array.of(82, 73, 70, 70, 22, 0, 0, 0, 87, 69, 66, 80,
    86, 80, 56, 88, 10, 0, 0, 0, 0, 0, 0, 0, 239, 255, 0, 31, 27, 0);
  const metadata = new Uint8Array(40_002);
  metadata.set([255, 225, 156, 64]);
  const frame = Uint8Array.of(255, 192, 0, 11, 8, 47, 128, 47, 128, 1, 1, 17, 0, 255, 217);
  for (const photo of [new Blob([png]), new Blob([webp]), new Blob([Uint8Array.of(255, 216), metadata, metadata, frame])]) {
    await assert.rejects(prepareFeedbackPhoto(photo), /too many pixels/);
  }
});
