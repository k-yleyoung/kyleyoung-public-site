// The people behind the fares: who they are, why they need a ride this time, what they remember of the
// last one and what comes of knowing them. Pure data and rules. street-jobs.js scores a trip,
// town-progress.js keeps what a rider remembers in the wallet's town save (`streetJobs.riders`),
// street-job-plans.js fits a visit to a route and street-jobs-view.js plays it. All riders are adults.

/** Trust earned by a finished ride, by stars. A rough ride still counts: they got there. */
export const TRUST = Object.freeze({ 1: 1, 2: 2, 3: 3 });
export const TRUST_LIMIT = 99;
/** A rider gives you a phone number once they trust you this much. */
export const NUMBER_AT = 3;
/** Left at the roadside: what it costs. */
const LEFT_COST = 1;
export const BODY_SHOP_PRICE = 25;
export const PURSE_SHARE = 1.25;

/**
 * `job` is the fare in street-jobs.js. `walk` is how they wait and cross the lot: pace in m/s, how far
 * they stroll, seconds between turns and the pose when they stand. `car` is their own car (town-life
 * stock, a fixed id in every copy of the city). `need` is the trust that opens `gift`.
 *
 * A visit is one reason to ride: { id, when?(h), reason, lines: [on the way, nearly there] }, with
 * `situation` (street-job-events.js), `to` (another stop, `share` scales the pay) and `always` for one
 * that comes up as long as `when` holds. Each is told once, in order; after that the `usual` ones turn over.
 */
export const RIDERS = Object.freeze({
  nora: {
    name: 'Nora', job: 'parkShuttle', number: '660-555-0131', note: 'June’s sister · Country Club bay',
    walk: { pace: 1.75, stroll: 2.2, rest: 2.5, stand: 'browse' }, need: 5,
    gift: { kind: 'chapter', chapter: 'sisterTape', soon: 'She has a favor to ask, once she trusts you.',
      open: 'Nora has a story for June’s show',
      text: 'I want to be on June’s show and she will not ask me, because she is my sister. Help me make a tape. I will do the talking. Simpson Park first.' },
    visits: [
      { id: 'signs', reason: 'You ran the signs out for Cora, so you know the way. Simpson Park, please.',
        lines: ['My sister swears the best table is under the Rotary pavilion. I have a system.', 'That is it up ahead. You can let me out right in the bay.'] },
      { id: 'salad', situation: 'tender', reason: 'Forty servings of potato salad on my lap. Be kind in the corners.',
        lines: ['There are six of us. I do not know what I was thinking.', 'Nearly there. I can smell the charcoal.'] },
      { id: 'sister', when: (h) => h.chapter >= 1, reason: 'So you met June, with the recorder. She is my sister. She did not say, did she?',
        lines: ['She says I talk over her tapes. I do. Somebody should.', 'Here is fine. Do not tell her I said anything.'] },
      { id: 'photos', to: 'museum', share: 1.45, reason: 'Not the park today. The museum found a box of old Chautauqua photos.',
        lines: ['My grandmother is in one of them, holding a pie like a trophy.', 'Right here. Wish me luck with the box.'] },
      { id: 'sirens', when: (h) => h.escapes >= 1, situation: 'hurry', reason: 'I heard sirens on Washington Street. Was that you? Do not tell me. Just drive.',
        lines: ['I am late, so for once I do not mind how you drive.', 'There is the park. I was never in this car.'] },
      { id: 'wheels', when: (h) => h.cars >= 1, reason: 'I hear you bought a car. Did they do the handshake? They always do the handshake.',
        lines: ['My first one had no heater and one door. I loved that car.', 'You can let me out by the pavilion.'] },
    ],
    usual: [
      { id: 'grill', reason: 'You again! Good. The last driver took the scenic route through a ditch.',
        lines: ['I brought enough for forty again. I never learn.', 'Nearly there. Somebody has the grill going.'] },
      { id: 'table', situation: 'hurry', reason: 'If we are not there in five minutes somebody takes my table.',
        lines: ['People have no manners about tables.', 'I can see it. It is free. Quick!'] },
      { id: 'plates', to: 'museum', share: 1.45, reason: 'The museum again. I am on the committee now. This is your fault.',
        lines: ['They let me label things. I have opinions about labels.', 'Right here by the door, please.'] },
    ],
    recall: { great: 'There you are. Last time was so smooth I finished my crossword.', late: 'I was late last time, you know. I blamed a train.',
      rough: 'I wore my good shoes last time, and then I wore my lunch. Gently today.', left: 'Last time I walked the rest of the way. I counted the steps. Get in the slow lane, please.' },
    ends: { great: 'Lovely. I am telling everybody about you.', fair: 'A bit of a bounce, but here we are. Thank you.', late: 'Well, we got here. They will have started without me.', rough: 'I am going to go hug a tree that is not moving.' },
  },
  eli: {
    name: 'Eli', job: 'greenHillsShuttle', number: '660-555-0132', note: 'Plays Green Hills · Country Club bay',
    walk: { pace: 0.95, stroll: 1.6, rest: 6, stand: 'idle' }, need: 6,
    gift: { kind: 'purse', soon: 'He knows everybody on the club’s prize committee.', open: 'The club pays you 25% more per hole',
      text: 'I had a word with the prize committee at the Country Club. Your purse is a quarter bigger from now on. Do not make me regret it on the greens.' },
    visits: [
      { id: 'tee', reason: 'Green Hills, please. My tee time is a suggestion, but it is a strong one.',
        lines: ['I shot a ninety once. I also shot a one-twenty. We do not talk about that one.', 'There is the clubhouse. Wish me luck off the first tee.'] },
      { id: 'putter', reason: 'New putter, same hands. Green Hills again.',
        lines: ['The trick is to aim at the trouble. I never hit where I aim.', 'Here we are. If you see a ball on the road, it is mine.'] },
      { id: 'played', when: (h) => h.holes >= 1, reason: 'Somebody told me you play. You never said! What is your excuse on the greens?',
        lines: ['Mine is the wind. There is always some wind.', 'We should play sometime. I will bring the excuses.'] },
      { id: 'buzzed', when: (h) => h.flights >= 1, situation: 'tender', reason: 'Somebody buzzed the course in a plane. I pulled something ducking. Easy, please.',
        lines: ['I told them it was a very big goose.', 'Slowly over the bump. Thank you.'] },
      { id: 'par', when: (h) => h.pars >= 3, reason: 'Three pars or better, I hear. You are going to be impossible to live with.',
        lines: ['I have had three pars. In one year. It was a good year.', 'Drop me here. I need to practice now, thanks to you.'] },
    ],
    usual: [
      { id: 'foursome', situation: 'hurry', reason: 'My group tees off without me in about four minutes.',
        lines: ['They do it every time. They say it speeds up the round.', 'I can see them. They are pretending not to see me.'] },
      { id: 'balls', reason: 'Two dozen new balls. That is one round, the way I play.',
        lines: ['The pond on seven has a boat payment’s worth of mine in it.', 'Clubhouse is fine. The pond knows where to find me.'] },
      { id: 'back', situation: 'tender', reason: 'My back is out. I am playing anyway. Drive like I am an egg.',
        lines: ['The doctor said no twisting. Golf is mostly walking, I told him.', 'In one piece! Now to ruin it.'] },
    ],
    recall: { great: 'My favorite driver. You putt with that car.', late: 'They were on the third hole when I got there last time. The third!',
      rough: 'My clubs still rattle from last time. So do I.', left: 'Last time I played the back nine on foot, from the road. We will not count it.' },
    ends: { great: 'Smooth as a downhill lie. Thank you.', fair: 'Not the straightest line, but we are on the green.', late: 'I will catch them at the turn. Maybe.', rough: 'I think I left my swing back on that curb.' },
  },
  june: {
    name: 'June Avery', job: 'tapeRide', number: '660-555-0133', note: 'The Washington Street Tape · library',
    walk: { pace: 1.35, stroll: 1.8, rest: 9, stand: 'idle' }, need: 0,
    gift: { kind: 'story', soon: 'Drive her and she tells you what comes next on the tape.' },
    visits: [
      { id: 'half', always: true, when: (h) => h.chapter === 0, reason: 'Trader Jon’s, please. I have half a reel and a radio that lost its station.',
        lines: ['There is a tune on it. I can almost hear it. Do you have good ears?', 'This is it. Come in with me, would you? Two minutes.'] },
      { id: 'sideB', always: true, when: (h) => h.chapter === 1, to: 'drivein', share: 1.15, reason: 'Hicks, by the carhop counter. I need a sound for side B.',
        lines: ['There is room for one take. A bell or a bowling alley. You choose.', 'Pull in here. Listen to that bell and tell me I am wrong.'] },
      { id: 'master', always: true, when: (h) => h.chapter === 2, to: 'caseys', share: 2.1, reason: 'Casey’s up on the north end. The master is done and I need coffee.',
        lines: ['It has your name on it. In pencil, but it is on there.', 'Here. I will put the reel in your hands myself.'] },
      { id: 'voices', always: true, when: (h) => h.chapter === 3, reason: 'Trader Jon’s. I had an idea at four in the morning, so it is a good one.',
        lines: ['The whole town, on one tape. The square, the steps, the park.', 'Come in, I will show you the map I drew.'] },
      { id: 'stolen', always: true, when: (h) => h.chapter === 4, to: 'caseys', share: 2.1, reason: 'Casey’s, and do not look at the police car. Somebody says my own reel is stolen.',
        lines: ['I bought that tape. I have the receipt. Somewhere.', 'Around the side. I will tell you the rest inside.'] },
    ],
    usual: [
      { id: 'edition', reason: 'Trader Jon’s. They keep the old records for me now.',
        lines: ['People stop me about the show. Mostly to say it was too short.', 'If you want to make another edition, you know where I am.'] },
      { id: 'reels', situation: 'tender', to: 'drivein', share: 1.15, reason: 'Hicks. This box is all glass tubes, so mind the bumps.',
        lines: ['If one of these goes, it sounds exactly like a cymbal.', 'Not one cracked. You should do this for a living.'] },
      { id: 'listen', reason: 'Trader Jon’s, and can we keep the windows down? I like how the town sounds.',
        lines: ['Hear that? Tires on brick. You cannot buy that.', 'Right here. Thank you for not talking over it.'] },
    ],
    recall: { great: 'I recorded our last ride. You can hear how good it was.', late: 'We missed the hour last time. Radio people never forget that.',
      rough: 'I recorded our last ride. It sounds like a drawer of forks.', left: 'You left me on the shoulder last time. I got nine minutes of crickets out of it.' },
    ends: { great: 'Not one bump on the tape. Lovely.', fair: 'I can cut around the bumps. Thanks for the lift.', late: 'Dead air. That is what late sounds like.', rough: 'I will have to edit all of that out.' },
  },
  dot: {
    name: 'Dot', job: 'leagueShuttle', number: '660-555-0134', note: 'Gutter Gals captain · Job Center lot',
    walk: { pace: 1.2, stroll: 1.8, rest: 4, stand: 'idle' }, need: 5,
    car: { id: 'park:7994', kind: 'pickup', colour: 0x8c4a3a, name: 'Dot’s pickup', at: [379, -1142, -Math.PI / 2] },
    gift: { kind: 'chapter', chapter: 'gutterGals', soon: 'Her team is always one bowler short.', open: 'The Gutter Gals need a bowler',
      text: 'We are one short tonight and you have been staring at my bowling shoes for weeks. Pick up the team shirts at Shoe Sensation and meet me at the lanes. Do this and my truck is yours to borrow.' },
    visits: [
      { id: 'truck', reason: 'That truck there is mine and it has quit on me. The Fast Lane, please.',
        lines: ['We are called the Gutter Gals. We earned it.', 'Pull right up. If they started without me I will hear about it.'] },
      { id: 'starter', reason: 'It is the starter now. Last week it was the battery. The Fast Lane again.',
        lines: ['A strike is mostly confidence. The rest is physics, and I skip that part.', 'There it is. Save me a lane if you come in.'] },
      { id: 'saw', when: (h) => h.games >= 1, reason: 'I saw your name on the board at the lanes! You did not say you bowl.',
        lines: ['We could use somebody who hits the pins. Any of them.', 'Think about it. We have shirts.'] },
      { id: 'heist', when: (h) => h.escapes >= 2, situation: 'hurry', reason: 'You are the one the police cannot catch? Good. I am late.',
        lines: ['I am not saying speed. I am saying I would not mention it.', 'That is what I call a shuttle!'] },
      { id: 'cake', situation: 'tender', reason: 'It is Marge’s birthday and this cake has three layers. You know what to do.',
        lines: ['I wrote Marge on it. It says Barge. Nobody tell her.', 'Still three layers. You are a professional.'] },
    ],
    usual: [
      { id: 'runs', when: (h) => h.extras.includes('gutterGals'), reason: 'The truck runs fine now. I just got used to being driven.',
        lines: ['Take it any time. It pulls left. So do I.', 'See you inside, partner.'] },
      { id: 'league', reason: 'League night. I have the good shoes on.',
        lines: ['We won last week. Do not ask by how much.', 'Listen to that. Somebody just picked up a spare.'] },
      { id: 'warmup', situation: 'hurry', reason: 'Warm-up ends in five minutes and I need all five.',
        lines: ['My warm-up is mostly nachos.', 'There! I can hear them bowling without me.'] },
    ],
    recall: { great: 'You drove so well last time I bowled a one-sixty. It was you, not the shoes.', late: 'We forfeited a frame last time. One frame! I am still mad.',
      rough: 'I was still dizzy in the fourth frame last time.', left: 'I hitched the rest of the way last time. In a hay truck. I was picking it out until Tuesday.' },
    ends: { great: 'That is a strike in my book.', fair: 'I will call that a spare, hon.', late: 'If we lose, I am writing your name on the sheet.', rough: 'Gutter ball, hon. Straight in the gutter.' },
  },
  walt: {
    name: 'Walt', job: 'waplesRide', number: '660-555-0135', note: 'Retired body man · museum',
    walk: { pace: 0.7, stroll: 1.2, rest: 8, stand: 'idle' }, need: 5,
    car: { id: 'park:7995', kind: 'coupe', colour: 0x5b7f86, name: 'Walt’s coupe', at: [190.2, 2660, 0] },
    gift: { kind: 'bodyshop', soon: 'He painted cars on Waples Street for forty years, and they still listen to him.',
      open: 'Waples Street Body & Paint: $25 for you',
      text: 'I told the boys on Waples Street you are all right. New paint and plates is twenty-five for you from now on. They will not ask why you need it.' },
    visits: [
      { id: 'coupe', reason: 'Waples Street, the body shop. They have had my coupe since spring.',
        lines: ['Forty years I painted cars in that shop. Now I am a customer. It is humbling.', 'That is her out front. Look at that line. They do not make that line.'] },
      { id: 'primer', situation: 'tender', reason: 'I mixed this paint myself and the lid does not fit. Nice and level, please.',
        lines: ['It is called Grand River Green. I made up the name. I made up the green.', 'Not a drop on the seat. You would have made a painter.'] },
      { id: 'hotcar', when: (h) => h.escapes >= 1, reason: 'The boys say cars come in there warm, if you follow me. I said I know nobody like that.',
        lines: ['A good respray takes a day. A fast one takes no questions.', 'Here we are. I still know nobody like that.'] },
      { id: 'bought', when: (h) => h.cars >= 1, reason: 'You got yourself a car? Good. Wax it. Nobody waxes anything now.',
        lines: ['Twice a year, in the shade. I will know if you do not.', 'Pull up behind the coupe. Let her see some company.'] },
      { id: 'cars', when: (h) => h.laps >= 1, situation: 'hurry', reason: 'I hear you have been racing around Park Lane. Go on, then. Show an old man.',
        lines: ['Ha! I have not been thrown around like this since the army.', 'If my wife asks, you drove like a deacon.'] },
    ],
    usual: [
      { id: 'visit', reason: 'Waples Street. I like to sit with the coupe a while.',
        lines: ['They ask me how to match a color. I say look at it, then look at it again.', 'There she is. Thank you.'] },
      { id: 'lunch', situation: 'tender', reason: 'Soup for the boys at the shop. It is hot and it is full to the top.',
        lines: ['Chicken. My own recipe. The secret is a can.', 'All of it still in the pot. Well done.'] },
      { id: 'closing', situation: 'hurry', reason: 'They lock up early and I left my glasses on the bench.',
        lines: ['I can see the road. I just cannot see it well.', 'Lights are on. We made it.'] },
    ],
    recall: { great: 'I told the boys about your driving. High praise, from me.', late: 'They had locked up when I got there last time. I waved at my own coupe through a window.',
      rough: 'I felt every pothole last time. I could name them for you.', left: 'It is a long walk to Waples Street with these knees. You owe me one.' },
    ends: { great: 'Like a fresh clear coat. Not a ripple.', fair: 'A little orange peel in that one. It will do.', late: 'They will have gone home. Never mind, I will sit outside.', rough: 'That will not buff out.' },
  },
  mae: {
    name: 'Mae', job: 'airportShuttle', number: '660-555-0136', note: 'Flies out every week · Country Club bay',
    walk: { pace: 1.45, stroll: 1.5, rest: 7, stand: 'watch-traffic' }, need: 4,
    gift: { kind: 'route', job: 'hangarRide', soon: 'Her cousin Wes flies in and out of the airport.', open: 'New fare · Hangar Pickup',
      text: 'My cousin Wes lands at the airport most days and nobody will drive out for him. I said you would. He pays like a pilot: well, and in cash.' },
    visits: [
      { id: 'crossword', reason: 'The airport, please. It is a long way out, so I brought the crossword.',
        lines: ['Seven letters, first sold sliced right here in town. Never mind, it is five.', 'You can see the hangars now. I always look for the windsock first.'] },
      { id: 'cousin', reason: 'Airport again. My cousin Wes flies the little red one. Badly.',
        lines: ['I like this road. Nothing on it but sky.', 'Right up by the terminal is perfect.'] },
      { id: 'pilot', when: (h) => h.flights >= 1, reason: 'Wes says you have been flying. He says you land better than he does.',
        lines: ['He also says he let you win. You were not racing. That is Wes.', 'There is his plane. Do not tell him I said badly.'] },
      { id: 'standby', situation: 'hurry', reason: 'They moved my flight up. Up! Who does that?',
        lines: ['I packed in four minutes. I think I brought two left shoes.', 'It is still on the ground. Oh, you are good.'] },
    ],
    usual: [
      { id: 'weekly', reason: 'My weekly trip. Six across is giving me trouble.',
        lines: ['Four letters, what you call somebody who always turns up. Oh. Ride? No. Hmm.', 'There is the windsock. Straight out today.'] },
      { id: 'wedding', situation: 'tender', reason: 'This hat box has a hat in it. It cost more than your tires.',
        lines: ['It has a bird on it. The bird has a hat too.', 'The bird is fine. I checked.'] },
      { id: 'boarding', situation: 'hurry', reason: 'Boarding in ten. I know. I know! Drive.',
        lines: ['I read the board wrong. Do not tell my cousin.', 'The door is still open. Bless you.'] },
    ],
    recall: { great: 'I got every clue on the last ride. That is how steady you are.', late: 'I watched my plane leave last time. It was a very good view.',
      rough: 'My pen went right through seven down last time.', left: 'You left me by a cornfield last time. I know a great deal about corn now.' },
    ends: { great: 'Perfect. And six across was “smooth”.', fair: 'On time. My pen went off the page twice, but on time.', late: 'There goes my flight. I will wave.', rough: 'I will be fine in the air. It is flatter up there.' },
  },
});

const IDS = Object.keys(RIDERS);
const BY_JOB = new Map(IDS.map((id) => [RIDERS[id].job, id]));
const LEFT = new Set(['canceled', 'interrupted', 'wrecked', 'vehicle', 'moved', 'expired']);
const whole = (n, max) => (Number.isSafeInteger(n) && n >= 0 ? Math.min(n, max) : 0);
const visitsOf = (rider) => [...rider.visits, ...rider.usual];

/** The rider id behind a fare, or null: parcels and one-off passengers have none. */
export const riderFor = (jobId) => BY_JOB.get(jobId) ?? null;
export const riderVisit = (id, visit) => (Object.hasOwn(RIDERS, id) ? visitsOf(RIDERS[id]).find((v) => v.id === visit) ?? null : null);

export const freshRider = () => ({ rides: 0, trust: 0, heard: [], last: null });

/** Validate what riders remember. Unknown riders and visits are dropped; an old save has met nobody. */
export function readRiders(data) {
  const out = {};
  for (const id of IDS) {
    const saved = data?.[id];
    if (!saved || typeof saved !== 'object') continue;
    const known = new Set(RIDERS[id].visits.map((v) => v.id));
    const last = saved.last && typeof saved.last === 'object' ? saved.last : null;
    out[id] = {
      rides: whole(saved.rides, 99_999), trust: whole(saved.trust, TRUST_LIMIT),
      heard: Array.isArray(saved.heard) ? [...new Set(saved.heard.filter((v) => known.has(v)))] : [],
      last: !last ? null : LEFT.has(last.left) ? { left: last.left }
        : { stars: Math.max(1, whole(last.stars, 3)), late: last.late === true, bumps: whole(last.bumps, 99) },
    };
  }
  return out;
}

/** What riders know about you, from the town save. */
export function riderHistory(town) {
  const tally = town?.tally ?? {};
  return {
    chapter: town?.tape?.chapter ?? 0, extras: town?.tape?.extras ?? [], holes: tally.holes ?? 0, pars: tally.pars ?? 0,
    flights: tally.flights ?? 0, escapes: tally.escapes ?? 0, games: tally.games ?? 0, laps: tally.laps ?? 0,
    cars: (town?.bays ?? []).filter(Boolean).length,
  };
}

/** Why a rider needs you this time. `reaches(stop)` leaves out a trip to a stop this city does not have. */
export function nextVisit(id, town, reaches = () => true) {
  const rider = RIDERS[id];
  if (!rider) return null;
  const mind = town?.streetJobs?.riders?.[id] ?? freshRider();
  const h = riderHistory(town);
  const open = (v) => (!v.when || v.when(h)) && (!v.to || reaches(v.to));
  const fresh = rider.visits.find((v) => open(v) && (v.always || !mind.heard.includes(v.id)));
  if (fresh) return fresh;
  const usual = rider.usual.filter(open);
  return usual.length ? usual[mind.rides % usual.length] : null;
}

/** How a rider would put your last ride: 'left', 'late', 'rough', 'great', or null when there is nothing to say. */
export function lastRide(mind) {
  const last = mind?.last;
  if (!last) return null;
  if (last.left) return 'left';
  if (last.late) return 'late';
  if (last.stars === 1 || last.bumps >= 4) return 'rough';
  return last.stars === 3 ? 'great' : null;
}

/** Lines for a ride, [{ at, text }]: the last one if it is worth a word, the reason for this one, then talk.
 * `earned` marks praise for a careful or a quick trip, which is only said if this was one (street-jobs-view.js chatter). */
export function riderLines(id, visit, mind) {
  const rider = RIDERS[id], said = lastRide(mind);
  return [
    ...(said ? [{ at: 0, text: rider.recall[said] }] : []),
    { at: said ? 0.12 : 0.02, text: visit.reason },
    { at: 0.5, text: visit.lines[0] },
    { at: 0.84, text: visit.lines[1], ...(visit.situation ? { earned: visit.situation } : {}) },
  ];
}

/** What the rider says getting out. Two stars is a ride that got there with a few knocks: thanks, but no praise. */
export const riderFarewell = (id, { stars, onTime }) => RIDERS[id].ends[stars === 3 ? 'great' : !onTime ? 'late' : stars === 1 ? 'rough' : 'fair'];

export const giftOpen = (riders, id) => Object.hasOwn(RIDERS, id) && RIDERS[id].need > 0 && (riders?.[id]?.trust ?? 0) >= RIDERS[id].need;
export const knowsNumber = (riders, id) => (riders?.[id]?.trust ?? 0) >= NUMBER_AT;

/**
 * Remember a paid ride, in place. @returns {{ rider: string, trust: number, need: number, number: boolean, gift: boolean }}
 * `number` and `gift` are true on the ride that earns them.
 */
export function rememberRide(riders, id, { visit, stars, onTime, bumps = 0 }) {
  const mind = riders[id] ??= freshRider();
  const had = { number: knowsNumber(riders, id), gift: giftOpen(riders, id) };
  mind.rides = Math.min(99_999, mind.rides + 1);
  mind.trust = Math.min(TRUST_LIMIT, mind.trust + (TRUST[stars] ?? 1));
  if (RIDERS[id].visits.some((v) => v.id === visit) && !mind.heard.includes(visit)) mind.heard.push(visit);
  mind.last = { stars, late: !onTime, bumps: whole(bumps, 99) };
  return { rider: id, trust: mind.trust, need: RIDERS[id].need, number: !had.number && knowsNumber(riders, id), gift: !had.gift && giftOpen(riders, id) };
}

/** Remember being left with the ride unfinished, in place. An opened gift stays open. */
export function rememberLeft(riders, id, reason) {
  if (!Object.hasOwn(RIDERS, id) || !LEFT.has(reason)) return false;
  const mind = riders[id] ??= freshRider();
  const floor = giftOpen(riders, id) ? RIDERS[id].need : knowsNumber(riders, id) ? NUMBER_AT : 0;
  mind.trust = Math.max(floor, mind.trust - LEFT_COST);
  mind.last = { left: reason };
  return true;
}

/** What new paint and plates cost you on Waples Street (car-theft-garage.js, police-getaway.js). */
export const bodyShopPrice = (town, full) => (giftOpen(town?.streetJobs?.riders, 'walt') ? Math.min(full, BODY_SHOP_PRICE) : full);
/** What the club's prize committee multiplies your golf purse by (town-tally.js golfPurse). */
export const purseShare = (town) => (giftOpen(town?.streetJobs?.riders, 'eli') ? PURSE_SHARE : 1);

/** Riders who gave you a number, as phone contacts (phone-system.js). */
export function riderContacts(town) {
  const riders = town?.streetJobs?.riders;
  return IDS.filter((id) => knowsNumber(riders, id)).map((id) => ({ id: 'rider:' + id, name: RIDERS[id].name, number: RIDERS[id].number, note: RIDERS[id].note }));
}

/** A rider asking for a ride by text: who and why, or null for a fare that comes through the courier. */
export function riderCall(plan, visit, town) {
  const id = riderFor(plan.id), why = id && riderVisit(id, visit)?.reason;
  return why && knowsNumber(town?.streetJobs?.riders, id) ? { from: RIDERS[id].name, text: why } : null;
}

/** Where you stand with a rider, for the Street jobs page. */
export function riderStanding(id, town) {
  const rider = RIDERS[id], mind = town?.streetJobs?.riders?.[id];
  if (!mind?.rides) return null;
  const rides = mind.rides + (mind.rides === 1 ? ' ride' : ' rides') + ' with ' + rider.name;
  if (!rider.need) return rides + '. ' + rider.gift.soon;
  return giftOpen(town.streetJobs.riders, id) ? rides + '. ' + rider.gift.open + '.' : rides + ' · trust ' + mind.trust + ' of ' + rider.need + '. ' + rider.gift.soon;
}
