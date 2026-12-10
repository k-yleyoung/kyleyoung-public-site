import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { Game } from '../../public/golf/js/game.js';
import { COUNTRY_CLUB, GREEN_HILLS_COURSE } from '../../public/golf/js/golf-courses.js';

function courseData(path) {
  return JSON.parse(readFileSync(new URL('../../public/golf/data2/' + path, import.meta.url), 'utf8'));
}

const countryClub = courseData('course.json');
const greenHills = courseData('green-hills/area.json').golfCourse;
const lastShot = [80, -500, 1];

function leaveRound(courseId, course, finish) {
  const game = Object.assign(Object.create(Game.prototype), {
    embedded: {}, world: { course }, courseId, round: { list: [{ tee: course.holes[0].tees[0].pos }] },
    whereAmI: () => lastShot,
    endRound() { this.round = null; },
    showMenu() {},
  });
  game.leave(finish);
  return game.lastSpot;
}

test('finishing a round returns golfers to the clubhouse at either course', () => {
  assert.deepEqual(leaveRound(COUNTRY_CLUB, countryClub, true).slice(0, 2), countryClub.spawn.pos);
  assert.deepEqual(leaveRound(GREEN_HILLS_COURSE, greenHills, true).slice(0, 2), greenHills.start);
});

test('ending a round early returns golfers to their current location', () => {
  assert.deepEqual(leaveRound(COUNTRY_CLUB, countryClub, false), lastShot);
  assert.deepEqual(leaveRound(GREEN_HILLS_COURSE, greenHills, false), lastShot);
});
