// The story shares the town wallet, so a chapter and its payout are saved together.
import { isLive } from './radio-dial.js';

export const TAPE_TITLE = 'The Washington Street Tape';
export const TAPE_CHAPTERS = ['deadAir', 'fieldRecording', 'signOn', 'townVoices', 'hotReel'];
/** Chapters a rider brings you once they trust you (street-riders.js), told beside the tape's own order. */
export const RIDER_CHAPTERS = ['sisterTape', 'gutterGals'];
/** Chapters 2 and 3 make one edition of the show; once they are done it can be recorded again. */
export const EDITION_END = 3;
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
  // Steps out in town (town-tape-field.js): 'record' holds still at a landmark, 'rush' is a drive against
  // the clock and 'shake' puts police on the car. Step[0] of a 'record' is a city-goals.js landmark id.
  townVoices: {
    name: 'Town Voices',
    pay: 200,
    intro:
      'June wants the whole town on tape. Catch the square, the library steps and the park, then race the reel up to the Grand 6.',
    steps: [
      ['resale', 'producer', 'June has a new idea. Find her at the collectibles counter at Trader Jon’s.'],
      ['courthouse', 'record', 'Record the courthouse square. Get out, stand still and let the tape run.'],
      ['library', 'record', 'Record the library steps. Keep still until the tape has it.'],
      ['simpsonPark', 'record', 'Record Simpson Park. Keep still until the tape has it.'],
      ['cinema', 'rush', 'Get the reel to the Grand 6 before the show starts.'],
    ],
  },
  hotReel: {
    name: 'The Hot Reel',
    pay: 260,
    intro:
      'Somebody told the police June’s reel was stolen. Pick it up at Casey’s, shake them, and get the last sound of the show.',
    steps: [
      ['caseys', 'master', 'Collect the last reel from June at the Casey’s coffee counter.'],
      ['caseys', 'shake', 'Get a car. The police are looking for the reel: lose them.'],
      ['litton', 'record', 'Record Litton Stadium with nobody in it. Stand still and let the tape run.'],
      ['resale', 'rush', 'Take the reel to June at Trader Jon’s before she goes on the air.'],
      ['resale', 'producer', 'Hand June the finished show at the collectibles counter.'],
    ],
  },
  sisterTape: {
    name: 'The Sister Tape', rider: 'nora',
    pay: 170,
    intro:
      'Nora wants to be on her sister’s show. Record her at the park and at the museum, then get the tape to June before Nora calls her.',
    steps: [
      ['simpsonPark', 'record', 'Record Simpson Park while Nora explains picnic tables. Stand still.'],
      ['museum', 'record', 'Record Nora and the pie story at the Historical Society Museum. Stand still.'],
      ['resale', 'rush', 'Get the tape to Trader Jon’s before Nora calls her sister.'],
      ['resale', 'producer', 'Play the tape for June at the collectibles counter.'],
    ],
  },
  gutterGals: {
    name: 'The Gutter Gals', rider: 'dot',
    pay: 180,
    intro:
      'Dot’s bowling team is one short. Collect the team shirts at Shoe Sensation, bowl ten frames at The Fast Lane and hang the card.',
    steps: [
      ['shops', 'shoes', 'Collect the team shirts at the Shoe Sensation counter.', 'Collect team shirts'],
      ['lanes', 'bowling', 'Bowl ten frames for the Gutter Gals at any lane.'],
      ['lanes', 'grill', 'Hang the scorecard at the sports grill.', 'Hang the scorecard'],
    ],
  },
};

/** What the microphone picks up at each 'record' stop. */
export const FIELD_SOUNDS = {
  courthouse: 'Boots on the sidewalk, a flag rope against the pole, a pickup downshifting around the square.',
  library: 'A door closing slowly, a book cart, somebody whispering the whole last page.',
  simpsonPark: 'Wind through the pavilions and one very determined bird.',
  litton: 'An empty grandstand ticking as it cools. You can almost hear Friday night.',
};
/** The same places with company. */
const CHAPTER_SOUNDS = {
  sisterTape: {
    simpsonPark: 'Nora, on shade, wind direction and why the Rotary table is wrong about both.',
    museum: 'Nora, her grandmother and a pie held up like a trophy. Somebody laughs. It is you.',
  },
};
export const fieldSound = (chapter, place) => CHAPTER_SOUNDS[chapter]?.[place] ?? FIELD_SOUNDS[place];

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

/** Lines for a chapter that visits a counter another chapter also uses, by step index. */
const CHAPTER_DIALOGUE = {
  townVoices: {
    0: 'Side A was one counter. I want the town. The square, the library steps, the park: ten quiet seconds each. Then drive like you mean it, because the Grand 6 opens its doors whether we are ready or not.',
  },
  hotReel: {
    0: 'Do not panic. Somebody called this reel in as stolen, and the call had your car in it. It is my own reel! Shake them, get me the stadium, and I will meet you back at Trader Jon’s.',
    4: 'That is the show. The whole town, start to finish, and the quiet at the end is the best part. Thank you. Your name goes on the label, right above mine.',
  },
  sisterTape: {
    3: 'That is Nora. Eleven minutes on picnic tables. She made you do this, did she? The pie part is good. Oh, it is very good. It goes in the show. Do not tell her until I do.',
  },
};
export function chapterDialogue(id, stage, key) {
  return CHAPTER_DIALOGUE[id]?.[stage] ?? DIALOGUE[key];
}

export const hasCut = (id) => Object.hasOwn(CUTS, id);
export const hasChapter = (id) => Object.hasOwn(CHAPTERS, id);
export function freshTape() {
  return { chapter: 0, side: null, aired: [], extras: [] };
}
export function readTape(saved) {
  const tape = freshTape();
  if (!saved || typeof saved !== 'object') return tape;
  tape.aired = Object.keys(CUTS).filter((id) => Array.isArray(saved.aired) && saved.aired.includes(id));
  tape.chapter = Number.isInteger(saved.chapter) ? Math.max(0, Math.min(TAPE_CHAPTERS.length, saved.chapter)) : 0;
  tape.side = hasCut(saved.side) ? saved.side : null;
  tape.extras = RIDER_CHAPTERS.filter((id) => Array.isArray(saved.extras) && saved.extras.includes(id));
  if (tape.chapter >= 2 && !tape.side) tape.chapter = 1;
  // A new edition being recorded: how far the story had got.
  if (tape.chapter < EDITION_END && Number.isInteger(saved.resume) && saved.resume > EDITION_END)
    tape.resume = Math.min(TAPE_CHAPTERS.length, saved.resume);
  return tape;
}
export function chapterStep(id, index, side) {
  if (id === 'fieldRecording' && index === 1 && side === 'pins')
    return ['lanes', 'take', 'Capture the pinsetter pattern on the recorder at The Fast Lane.'];
  return CHAPTERS[id]?.steps[index];
}
export function canTuneRadio(station, tape) {
  return station === 'off' || station === 'county' || isLive(station) || (hasCut(station) && tape.aired.includes(station));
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
