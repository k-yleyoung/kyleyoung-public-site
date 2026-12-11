import { SURFACE, SURFACE_NAMES, YARD } from './config.js';
import { scoreName } from './rules.js';

const between = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

function distance(metres, feet) {
  if (!feet && metres >= 10 * YARD) return `${Math.round(metres / YARD)} yd`;
  if (metres > 0 && metres < YARD / 3) return '<1 ft';
  return `${Math.round(metres * 3 / YARD)} ft`;
}

/** Describe only the measured shot and the lie the rules awarded for the next stroke. */
export function shotFeedback(shot, score, { putting, surface, pin, par }) {
  const measurements = [];
  if (!score.penalty) {
    if (!putting && shot.carry) measurements.push({ label: 'Carry', value: distance(between(shot.from, shot.carry)) });
    measurements.push({ label: putting ? 'Putt' : 'Total', value: distance(between(shot.from, shot.rest), putting) });
  }

  const settled = { measurements, outcome: '', remaining: '', tone: '' };
  if (score.holed) return { ...settled, outcome: scoreName(score.strokes, par), tone: 'good' };
  if (score.pickedUp) return { ...settled, outcome: `Picked up at ${score.strokes}`, tone: 'bad' };

  const toPin = distance(between(score.lie, pin), surface === SURFACE.GREEN);
  settled.remaining = `${toPin} to pin`;
  if (shot.result === 'ob') {
    return { ...settled, outcome: 'Out of bounds · +1 stroke', remaining: `Replay · ${toPin} to pin`, tone: 'bad' };
  }
  if (shot.result === 'water') return { ...settled, outcome: 'In the water · +1 stroke', tone: 'bad' };
  return { ...settled, outcome: SURFACE_NAMES[surface] };
}

export function practiceShotFeedback(shot, { pin, putting, surface }) {
  const feedback = shotFeedback(shot, { lie: shot.rest, penalty: 0 }, { putting, surface, pin, par: 1 });
  const holed = shot.result === 'holed';
  const hazard = shot.result === 'ob' ? 'Out of bounds' : shot.result === 'water' ? 'Water' : null;
  return {
    ...feedback,
    outcome: holed ? 'Holed' : hazard ?? SURFACE_NAMES[surface],
    remaining: holed ? '' : `${distance(between(shot.rest, pin), putting)} from target`,
    tone: holed ? 'good' : hazard ? 'bad' : '',
  };
}
