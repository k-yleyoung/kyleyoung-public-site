// The story shares the town wallet, so a chapter and its payout are saved together.
export const TAPE_TITLE = 'The Washington Street Tape';
export const TAPE_CHAPTERS = ['deadAir', 'fieldRecording', 'signOn'];
export const DIAL = { min: 880, max: 920, start: 889, target: 901 };

export const CUTS = {
  supper: {
    title: 'Carhop Waltz',
    venue: 'drivein',
    place: 'Hicks Hometown Drive-In',
    pads: ['Bell', 'Cup', 'Tray'],
    notes: [72, 76, 79],
    pattern: [0, 2, 1, 0],
    cue: 'The order bell leads. The tray answers, then a cup lands before the bell comes around again.',
    signoff: 'A bell, a tray, a cup. You can hear the whole counter working in three beats.',
  },
  pins: {
    title: 'Pinsetter Shuffle',
    venue: 'lanes',
    place: 'The Fast Lane',
    pads: ['Roll', 'Pins', 'Return'],
    notes: [50, 69, 57],
    pattern: [0, 1, 2, 1],
    cue: 'Follow the ball down the lane. Catch the pins, the return motor, then the last pin tipping over.',
    signoff:
      'Listen behind the pins. That low note is the ball coming back. You caught the room breathing.',
  },
};

export const CHAPTERS = {
  deadAir: {
    name: 'Dead Air',
    pay: 75,
    intro:
      'June Avery has a field recorder, half a reel and a receiver that has lost its station. Meet her at Trader Jon’s.',
    steps: [
      ['resale', 'producer', 'Meet June by the collectibles counter at Trader Jon’s.'],
      ['resale', 'receiver', 'Tune the tabletop receiver to June’s cue frequency.'],
    ],
  },
  fieldRecording: {
    name: 'Two Sides of Town',
    pay: 120,
    intro:
      'June has room for one sound on side B. Find her at Hicks and decide which part of town goes on tape.',
    steps: [
      ['drivein', 'choose-side', 'Find June at the carhop counter and choose a recording location.'],
      ['drivein', 'take', 'Catch the service-bell pattern on the recorder at Hicks.'],
      ['pizza', 'handoff', 'Meet June by the carryout shelf at Domino’s with your field recording.'],
    ],
  },
  signOn: {
    name: 'Sign-On',
    pay: 180,
    intro:
      'Pick up the finished master from June at Casey’s. Drive it to the Grand 6 and put your cut on the air.',
    steps: [
      ['caseys', 'master', 'Collect your labeled master from June at the Casey’s coffee counter.'],
      ['cinema', 'drive', 'Drive a road vehicle to the Grand 6 and come to a stop.'],
      ['cinema', 'air', 'Cue your master at the lobby listening deck and stay through the sign-off.'],
    ],
  },
};

export const TAPE_STATIONS = {
  resale: [
    ['collectibles floor', 'sales-desk', 'producer', 'Talk to June Avery'],
    ['listening corner', 'tabletop-receiver', 'receiver', 'Tune the tabletop receiver'],
  ],
  drivein: [
    ['carhop counter', 'order-pass', 'choose-side', 'Visit the carhop counter'],
    ['carhop counter', 'shake-mixer', 'take', 'Record the counter sounds'],
  ],
  lanes: [['event hall', 'field-deck', 'take', 'Record the lane sounds']],
  pizza: [['carryout lobby', 'pizza-pickup', 'handoff', 'Visit the carryout shelf']],
  caseys: [['market kitchen', 'coffee-island', 'master', 'Visit the coffee counter']],
  cinema: [['cinema lobby', 'field-deck', 'air', 'Use the listening deck']],
};

export const DIALOGUE = {
  producer:
    'The reel turned up in a box of old radios. The opening cue is on it, but the receiver drifted. I penciled 90.1 on the case. See if you can bring it back.',
  'choose-side':
    'There’s only room for one field take. The order bell has a waltz in it. The pinsetter sounds like a drum machine. Which one are we putting on side B?',
  handoff:
    'I saved you the corner slice. Let me take that reel off your hands. I’ll have the master ready at the north-end coffee counter.',
  master:
    'Coffee for the road. Your mix is on this reel. Take a car to the Grand 6 and run it through the lobby deck. Stay for the last note.',
};

export const hasCut = (id) => Object.hasOwn(CUTS, id);
export const hasChapter = (id) => Object.hasOwn(CHAPTERS, id);
export function freshTape() {
  return { chapter: 0, side: null, aired: [] };
}
export function readTape(saved) {
  const tape = freshTape();
  if (!saved || typeof saved !== 'object') return tape;
  tape.aired = Object.keys(CUTS).filter((id) => Array.isArray(saved.aired) && saved.aired.includes(id));
  tape.chapter = Number.isInteger(saved.chapter) ? Math.max(0, Math.min(3, saved.chapter)) : 0;
  tape.side = hasCut(saved.side) ? saved.side : null;
  if (tape.chapter >= 2 && !tape.side) tape.chapter = 1;
  return tape;
}
export function chapterStep(id, index, side) {
  if (id === 'fieldRecording' && index === 1 && side === 'pins')
    return ['lanes', 'take', 'Capture the pinsetter pattern on the recorder at The Fast Lane.'];
  return CHAPTERS[id]?.steps[index];
}
export function canTuneRadio(station, tape) {
  return station === 'off' || station === 'county' || (hasCut(station) && tape.aired.includes(station));
}
export function matchesTake(side, take) {
  const pattern = CUTS[side]?.pattern;
  return (
    !!pattern &&
    Array.isArray(take) &&
    take.length === pattern.length &&
    pattern.every((pad, i) => take[i] === pad)
  );
}
