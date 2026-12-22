// City goals: the guided start and the progression ladder over CTA's existing activities, plus the
// landmark discoveries around real Chillicothe places. Pure rules; city-goals-view.js wires them to the
// game (HUD objective, GPS route, phone texts, the Goals page). Progress lives in the wallet's town save
// (town-progress.js `goals`), so a goal's reward and a landmark's finder's fee are each paid once.

/**
 * What to press, by device. Mission text says {use}, {horn}, {phone} or {map} ({Use} to open a sentence) and
 * forDevice() fills it in. On a phone the action button carries the prompt itself, so it has no name of its own (touch.js).
 */
const CONTROLS = Object.freeze({
  keys: { use: 'press E', horn: 'honk (B)', phone: 'press N', map: 'press M or click the minimap' },
  pad: { use: 'press Y', horn: 'honk (press the left stick)', phone: 'hold up on the D-pad', map: 'press Start, then City map' },
  touch: { use: 'tap the action button', horn: 'tap Horn', phone: 'tap the phone button', map: 'tap the minimap' },
});
export const forDevice = (text, device) => text.replace(/\{(\w)(\w*)\}/g, (all, first, rest) => {
  const words = (CONTROLS[device] ?? CONTROLS.keys)[first.toLowerCase() + rest];
  return !words ? all : first < 'a' ? words[0].toUpperCase() + words.slice(1) : words;
});

/**
 * `done(s)` reads a snapshot of the player's progress (see `goalSnapshot` in city-goals-view.js).
 * `where` is a place the HUD marks and routes to: an atlas place id (`place`), a landmark (`landmark`)
 * or a street-job stop (`stop`), the nearest open fare (`fare`) or the nearest town job (`job`). Starter
 * goals are tracked on the HUD in order without being asked; after them the HUD suggests one (suggestGoal).
 */
export const GOALS = Object.freeze([
  { id: 'cora', title: 'Help Cora at the clubhouse', reward: 50, starter: true,
    hint: 'Walk to Cora at the Park & Putt sign and {use}. Take the club pickup to Simpson Park and bring the sign kit back.',
    done: (s) => s.teeDone },
  { id: 'phone', title: 'Check your phone', reward: 20, starter: true,
    hint: '{Phone} to take out your phone. Messages, Maps, cabs and the bank live there.',
    done: (s) => s.phoneOpened },
  { id: 'map', title: 'Open the city map', reward: 20, starter: true,
    hint: '{Map}. Pick any place to set a GPS route or call a cab there.',
    done: (s) => s.mapOpened },
  { id: 'fare', title: 'Earn your first fare', reward: 40, starter: true, where: { stop: 'club' },
    hint: 'Walk up to Nora by the Country Club bay and {use}, or stop a car in the marked bay and {horn}. Menu → Street jobs lists every fare.',
    done: (s) => s.streetTrips >= 1 },
  { id: 'slicedBread', title: 'Visit the Home of Sliced Bread', reward: 50, starter: true, where: { landmark: 'slicedBread' },
    hint: 'Chillicothe sold the world’s first sliced bread in 1928. Find the welcome center downtown.',
    done: (s) => s.landmarks.has('slicedBread') },
  { id: 'townJob', title: 'Finish a town job', reward: 60, starter: true, where: { job: true },
    hint: 'The Job Center posts paid town jobs: deliveries, scorecards, a park passport and more. Take one in the Jobs tab here, or at a Job Center computer.',
    done: (s) => s.townJobs >= 1 },
  { id: 'fastLane', title: 'Play a game at The Fast Lane', reward: 40, where: { place: 'lanes' },
    hint: 'Ten-pin bowling, three-ball pool and three arcade cabinets. Finish any game.',
    done: (s) => ['bowling', 'pool', 'river', 'signal'].some((id) => s.best[id] > 0) },
  { id: 'postcard', title: 'Frame a postcard', reward: 40, where: { landmark: 'courthouse' },
    hint: 'Menu → Postcard hunt. Line up the courthouse clock on the square and take the shot.',
    done: (s) => s.postcards >= 1 },
  { id: 'wheels', title: 'Own a car', reward: 75, where: { place: 'dealer' },
    hint: 'Buy one at Randy’s Auto Sales on Washington Street, or order online in the phone’s Autos app.',
    done: (s) => s.carsOwned >= 1 },
  { id: 'regular', title: 'Drive five street fares', reward: 100, where: { fare: true },
    hint: 'Each trip opens longer routes: Green Hills, the hospital, downtown and the airport.',
    done: (s) => s.streetTrips >= 5 },
  { id: 'trusted', title: 'Earn a rider’s trust', reward: 90, where: { fare: 'rider' },
    hint: 'Nora, Eli, June, Dot, Walt and Mae remember how you drive. Two or three good rides with one of them open a story, a price or a new fare.',
    done: (s) => s.gifts >= 1 },
  { id: 'story', title: 'Meet June Avery at Trader Jon’s', reward: 60, where: { place: 'resale' },
    hint: 'Start The Washington Street Tape in Menu → Town guide → Story and finish its first chapter.',
    done: (s) => s.tapeChapter >= 1 },
  { id: 'golf', title: 'Play a hole of golf', reward: 50, where: { place: 'firstTee' },
    hint: 'Three holes at the Country Club take a few minutes. The club pays for every hole you finish, and more under par.',
    done: (s) => s.holes >= 1 },
  { id: 'circuit', title: 'Earn a time-trial medal', reward: 50, where: { place: 'circuit' },
    hint: 'Menu → Park Lane Circuit. Beat the bronze time through every gate.',
    done: (s) => s.circuits >= 1 },
  { id: 'escape', title: 'Shake a police chase', reward: 60,
    hint: 'If police see you, break their line of sight, then leave the red search circle. Waples Street Body & Paint gives a car new plates for $40.',
    done: (s) => s.escapes >= 1 },
  { id: 'flight', title: 'Fly over Chillicothe', reward: 60, where: { place: 'airport' },
    hint: 'Menu → Town guide → Airport takes you straight up, or walk up to a parked plane at the airport and {use}.',
    done: (s) => s.flights >= 1 },
  { id: 'home', title: 'Get the keys to a home', reward: 150, where: { place: 'realty' },
    hint: 'Browse listings in the phone’s Homes app or at Gaslight Real Estate, then buy your first place.',
    done: (s) => s.homesOwned >= 1 },
  { id: 'explorer', title: 'Discover six landmarks', reward: 120,
    hint: 'Real Chillicothe landmarks pay a finder’s fee the first time you reach them. The Goals page has clues.',
    done: (s) => s.landmarks.size >= 6 },
  { id: 'jobs5', title: 'Finish five town jobs', reward: 150, where: { place: 'careers' },
    hint: 'Every Job Center dispatch counts, replays included.',
    done: (s) => s.townJobs >= 5 },
  { id: 'tape', title: 'Finish The Washington Street Tape', reward: 150, where: { place: 'resale' },
    hint: 'Five chapters with June Avery, from a dead receiver to a reel the police want. Menu → Town guide → Story.',
    done: (s) => s.tapeChapter >= 5 },
]);

/**
 * Real places in Chillicothe. `place` names the mapped place (course.places, by name) the discovery
 * ring sits on; `atlas` an atlas place id used when there is no mapped place. Facts stay short.
 */
export const LANDMARKS = Object.freeze([
  { id: 'courthouse', name: 'Livingston County Courthouse', place: 'Livingston County Courthouse', atlas: 'courthouse',
    radius: 45,
    clue: 'The county’s seat of justice, in the middle of the downtown square.',
    fact: 'The courthouse stands in the middle of the downtown square, ringed by shops and cafés.' },
  { id: 'slicedBread', name: 'Home of Sliced Bread', place: 'Home of Sliced Bread Welcome Center', atlas: 'welcomeCenter',
    clue: 'Where the greatest thing since… well, you know, was first sold.',
    fact: 'In July 1928 the Chillicothe Baking Company sold the first commercially sliced bread.' },
  { id: 'museum', name: 'Grand River Historical Society Museum', place: 'Grand River Historical Society Museum', atlas: 'museum',
    clue: 'Local history on the west side of town, not far from Hy-Vee.',
    fact: 'The historical society keeps the town’s photographs, tools and stories from the Grand River country.' },
  { id: 'bethel', name: 'Bethel AME Black History Museum', place: 'Bethel AME Black History Museum',
    clue: 'A church-turned-museum a short walk west of the historical society.',
    fact: 'The museum tells the history of Chillicothe’s Black community.' },
  { id: 'simpsonPark', name: 'Simpson Park', place: 'Simpson Park',
    radius: 70,
    clue: 'Four picnic pavilions just down the road from the Country Club.',
    fact: 'Simpson Park hosts Chautauqua in the Park and the town’s summer car show.' },
  { id: 'chilliBay', name: 'Chilli Bay Water Park', place: 'Chilli Bay Waterpark',
    radius: 50,
    clue: 'Slides and a pool beside Simpson Park.',
    fact: 'The city water park opens for the summer season next to Simpson Park.' },
  { id: 'hedrick', name: 'Hedrick Medical Center', place: 'Hedrick Medical Center',
    radius: 50,
    clue: 'Where the ambulances start, on the north side of town.',
    fact: 'Chillicothe’s hospital. In the game its emergency bay sends out Medic 2.' },
  { id: 'litton', name: 'Jerry Litton Memorial Stadium', place: 'Jerry Litton Memorial Stadium',
    radius: 60,
    clue: 'Friday-night lights beside the high school on the north side.',
    fact: 'The stadium is named for Jerry Litton, the Chillicothe congressman.' },
  { id: 'library', name: 'Livingston County Library', place: 'Livingston County Library', atlas: 'library',
    clue: 'Books and a local history room, a short walk from the courthouse square.',
    fact: 'The county library has a reading room and a local history collection.' },
  { id: 'edgewood', name: 'Edgewood Cemetery', place: 'Edgewood Cemetery', atlas: 'edgewoodCemetery',
    radius: 40,
    clue: 'Old lanes and old names, west of town off Old Highway 190.',
    fact: 'One of Chillicothe’s historic cemeteries.' },
  { id: 'danner', name: 'Danner Park', place: 'Daryl Danner Memorial Park', atlas: 'dannerPark',
    radius: 40,
    clue: 'Ballfields and a walking trail on the east side, off Litton Road.',
    fact: 'Daryl Danner Memorial Park has ballfields, courts and a walking trail.' },
  { id: 'greenHills', name: 'Green Hills Golf Course', place: 'Green Hills Golf Course', atlas: 'greenHills',
    radius: 45,
    clue: 'Eighteen holes on the far north-east edge of town.',
    fact: 'Green Hills is the public course; its clubhouse books rounds.' },
  { id: 'airport', name: 'Chillicothe Municipal Airport', atlas: 'airport',
    radius: 40,
    clue: 'A runway, hangars and planes you can fly.',
    fact: 'Walk up to a parked plane and {use} to fly over town.' },
]);

export const LANDMARK_FEE = 25;
export const LANDMARK_RADIUS = 32;
export const RANKS = Object.freeze([
  { points: 0, name: 'Newcomer' },
  { points: 3, name: 'Visitor' },
  { points: 7, name: 'Local' },
  { points: 12, name: 'Regular' },
  { points: 18, name: 'Townie' },
  { points: 24, name: 'Hometown legend' },
]);

const GOAL_IDS = new Set(GOALS.map((g) => g.id));
const LANDMARK_IDS = new Set(LANDMARKS.map((l) => l.id));

export function emptyGoals() {
  return { claimed: [], landmarks: [], tracked: null };
}

/** Validate a saved goals record (unknown ids and duplicates are dropped). */
export function readGoals(data) {
  const pick = (list, ids) => Array.isArray(list) ? [...new Set(list.filter((id) => typeof id === 'string' && ids.has(id)))] : [];
  return {
    claimed: pick(data?.claimed, GOAL_IDS),
    landmarks: pick(data?.landmarks, LANDMARK_IDS),
    tracked: typeof data?.tracked === 'string' && GOAL_IDS.has(data.tracked) ? data.tracked : null,
  };
}

/** Wallet actions for goals: 'goal-reward', 'landmark-found' and 'goal-track'. `room` is the cash the wallet can still take. */
export function goalAction(goals, action, room) {
  const { type, id } = action;
  if (type === 'goal-track') {
    if (id !== null && !GOAL_IDS.has(id)) return { status: 'unavailable', delta: 0 };
    goals.tracked = id;
    return { status: 'tracked', delta: 0 };
  }
  if (type === 'goal-reward') {
    const goal = GOALS.find((g) => g.id === id);
    if (!goal) return { status: 'unavailable', delta: 0 };
    if (goals.claimed.includes(id)) return { status: 'already-paid', delta: 0 };
    goals.claimed.push(id);
    if (goals.tracked === id) goals.tracked = null;
    return { status: 'goal-paid', delta: Math.max(0, Math.min(room, goal.reward)) };
  }
  if (type === 'landmark-found') {
    if (!LANDMARK_IDS.has(id)) return { status: 'unavailable', delta: 0 };
    if (goals.landmarks.includes(id)) return { status: 'already-paid', delta: 0 };
    goals.landmarks.push(id);
    return { status: 'landmark-paid', delta: Math.max(0, Math.min(room, LANDMARK_FEE)) };
  }
  return { status: 'unavailable', delta: 0 };
}

export function goalPoints(goals) {
  return goals.claimed.length + goals.landmarks.length;
}

/** The rank for a points total, with the next rank and how far away it is. */
export function rankFor(points) {
  let index = 0;
  for (let i = 0; i < RANKS.length; i++) if (points >= RANKS[i].points) index = i;
  const next = RANKS[index + 1] ?? null;
  return { index, name: RANKS[index].name, next: next?.name ?? null, toNext: next ? next.points - points : 0 };
}

/** Goals that are done by the snapshot but not paid yet, in list order. */
export function newlyDone(goals, snapshot) {
  return GOALS.filter((g) => !goals.claimed.includes(g.id) && safeDone(g, snapshot));
}

function safeDone(goal, snapshot) {
  try { return !!goal.done(snapshot); } catch { return false; }
}

/**
 * The goal the HUD follows: the one the player tracks, else the first unpaid starter goal (the guided
 * start). Once the starter goals are done the HUD stays quiet unless the player tracks a goal.
 */
export function currentGoal(goals) {
  if (goals.tracked && !goals.claimed.includes(goals.tracked)) return GOALS.find((g) => g.id === goals.tracked) ?? null;
  return GOALS.find((g) => g.starter && !goals.claimed.includes(g.id)) ?? null;
}

/** How many open goals, in list order, the HUD chooses its suggestion from. */
const SUGGEST_FROM = 4;

/**
 * What to do next when nothing is tracked: the closest of the next few open goals. `reach(goal)` is the
 * distance to it in metres, or null when it has no place; `skip` holds the ids the player passed over.
 */
export function suggestGoal(goals, reach, skip = new Set()) {
  const open = GOALS.filter((g) => !g.starter && !goals.claimed.includes(g.id) && !skip.has(g.id));
  let best = null, shortest = Infinity;
  for (const goal of open.slice(0, SUGGEST_FROM)) {
    const far = reach(goal) ?? 4000;
    if (far < shortest) { shortest = far; best = goal; }
  }
  return best;
}

/** Undiscovered landmarks within reach of [x, z]; `spots` maps landmark id to [x, z, radius?]. */
export function landmarksNear(goals, spots, x, z, radius = LANDMARK_RADIUS) {
  const out = [];
  for (const [id, pos] of spots) {
    if (goals.landmarks.includes(id)) continue;
    const reach = pos[2] ?? radius;
    if (Math.abs(pos[0] - x) < reach && Math.abs(pos[1] - z) < reach && Math.hypot(pos[0] - x, pos[1] - z) <= reach) out.push(id);
  }
  return out;
}
