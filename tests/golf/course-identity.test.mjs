import assert from 'node:assert/strict';
import test from 'node:test';
import { Color } from 'three';
import { buildCourseFurniture, checkClothPixel, clubClothPixel, PIN_STYLES } from '../../public/golf/js/course-furniture.js';
import { COUNTRY_CLUB, GREEN_HILLS_COURSE } from '../../public/golf/js/golf-courses.js';
import { BOARD_STYLES, boardStyle } from '../../public/golf/js/tee-boards.js';

const luma = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

test('Country Club pins are yellow flags with dark teal sleeve and piping on yellow poles', () => {
  const field = clubClothPixel(0.3, 0.2, 0);
  assert.ok(field[0] > 200 && field[1] > 180 && field[2] < 80, 'yellow field');
  for (const [u, v] of [[0.02, 0.5], [0.98, 0.5], [0.5, 0.01], [0.5, 0.99]])
    assert.ok(luma(clubClothPixel(u, v, 0)) < 100, 'dark piping at ' + [u, v]);
  assert.notDeepEqual(clubClothPixel(0.86, 0.2, 1), clubClothPixel(0.86, 0.2, 0), 'second-loop pin is distinguishable');
  const pole = new Color(PIN_STYLES[COUNTRY_CLUB].pole);
  assert.ok(pole.r > 0.7 && pole.g > 0.5 && pole.b < 0.2);
});

test('Green Hills pins are black/white checks with a lighter framed centre panel on white poles', () => {
  const samples = [];
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) {
    const u = 0.07 + 0.885 * (i + 0.5) / 4, v = 0.05 + 0.9 * (j + 0.5) / 3;
    if (j === 1 && i > 0 && i < 3) continue; // centre panel
    samples.push(luma(checkClothPixel(u, v, 0)));
  }
  assert.ok(samples.some(l => l < 40) && samples.some(l => l > 230), 'checks alternate black and white');
  const centre = checkClothPixel(0.75, 0.6, 0);
  assert.ok(luma(centre) > 200 && centre[2] < centre[0], 'cream centre panel');
  assert.ok(luma(checkClothPixel(0.02, 0.5, 0)) < 40, 'black sleeve');
  assert.equal(new Color(PIN_STYLES[GREEN_HILLS_COURSE].pole).getHexString(), 'f1f0ea');
});

test('furniture assigns per-course cloth style and pole tint per flag', () => {
  const hole = { n: 1, path: [[0, 0], [0, 10]], tees: [{ pos: [0, 0], loop: 1 }], pins: [[0, 10]] };
  const world = { course: { holes: [hole], golfCourses: [{ id: GREEN_HILLS_COURSE, holes: [hole] }] },
    heightAt: () => 0, normalAt: () => [0, 1, 0] };
  const furniture = buildCourseFurniture(world);
  try {
    const poles = furniture.group.getObjectByName('flagsticks');
    const cloth = furniture.group.getObjectByName('pin flags');
    const tint = new Color();
    assert.deepEqual([0, 1].map(i => cloth.geometry.attributes.aFlagStyle.getX(i)), [0, 1]);
    poles.getColorAt(0, tint);
    assert.equal(tint.getHex(), PIN_STYLES[COUNTRY_CLUB].pole);
    poles.getColorAt(1, tint);
    assert.equal(tint.getHex(), PIN_STYLES[GREEN_HILLS_COURSE].pole);
  } finally {
    furniture.dispose();
  }
});

test('tee board styles keep atlas proportions and stay inside the planned footprint', () => {
  assert.equal(boardStyle({ courseId: COUNTRY_CLUB }), BOARD_STYLES.club);
  assert.equal(boardStyle({ courseId: GREEN_HILLS_COURSE }), BOARD_STYLES.hills);
  for (const style of Object.values(BOARD_STYLES)) {
    const aspect = style.faceW / style.faceH, pixels = style.px[0] / style.px[1];
    assert.ok(Math.abs(aspect / pixels - 1) < 0.08, 'texture is not stretched');
    assert.ok(Math.abs(style.faceX) + style.faceW / 2 < 0.6);
  }
});
