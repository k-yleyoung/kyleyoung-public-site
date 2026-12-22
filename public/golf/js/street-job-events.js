// What makes one trip different from the last: the situation a fare or delivery comes with, and what
// riders and the dispatcher say on the way. Pure data and rules; street-jobs.js scores them,
// street-job-plans.js fits them to a route and street-jobs-view.js plays them.

/**
 * `extra` is added to the pay as a share of it; `time` scales the target time, `wear` scales handling
 * damage. `hot` brings police once the cargo is aboard, and it cannot be handed over with them on you.
 * `detour` adds a stop on the way.
 */
export const SITUATIONS = Object.freeze({
  hurry: { label: 'Running late', types: ['ride', 'cargo'], from: 1, extra: 0.35, time: 0.8,
    ride: 'I am so late. If you can get me there quick, there is a tip in it.', cargo: 'This one should have left ten minutes ago. Make it quick.' },
  tender: { label: 'Easy does it', types: ['ride', 'cargo'], from: 1, extra: 0.3, wear: 1.8, time: 1.12,
    ride: 'Big lunch. Could you take the corners gently? Please?', cargo: 'It is a layer cake. Three layers. Drive like it.' },
  detour: { label: 'One more stop', types: ['ride', 'cargo'], from: 2, extra: 0.4, detour: true,
    ride: 'Can we stop on the way? I will be ten seconds, I promise.', cargo: 'Drop one box on the way, would you? It is nearly on your route.' },
  hot: { label: 'Hot parcel', types: ['cargo'], from: 3, extra: 0.7, time: 1.6, hot: true,
    cargo: 'Do not open it. And if anybody with a siren asks, you never saw it.' },
});
const IDS = Object.keys(SITUATIONS);

/** The pay multiplier for a situation id; 1 for an ordinary trip, null for an unknown id. */
export function situationPay(id) {
  if (id == null) return 1;
  return Object.hasOwn(SITUATIONS, id) ? 1 + SITUATIONS[id].extra : null;
}

/**
 * The situation a job comes with. It turns over every time you finish that job, so a repeat trip is a
 * different trip, and it stays put while you look: reopening the menu does not reroll it.
 * @param {string} id job id @param {'ride'|'cargo'} type
 * @param {number} completed times this job is finished @param {number} trips all trips finished
 */
export function situationFor(id, type, completed, trips) {
  const open = IDS.filter((s) => SITUATIONS[s].types.includes(type) && trips >= SITUATIONS[s].from);
  if (!open.length || (!completed && trips < 2)) return null;
  let seed = 2166136261;
  for (const c of id) seed = Math.imul(seed ^ c.charCodeAt(0), 16777619) >>> 0;
  return [...open, null][((seed >>> 9) + completed) % (open.length + 1)];
}

// Said when the trip passes each share of the way. Riders talk; deliveries get the dispatcher.
const RIDES = {
  parkShuttle: [
    ['Thanks for coming out. Simpson Park, and I am in no rush to be cold.', 'My sister swears the best table is under the Rotary pavilion. I have a system.', 'That is it up ahead. You can let me out right in the bay.'],
    ['You again! Good. The last driver took the scenic route through a ditch.', 'I brought enough potato salad for forty. There are six of us.', 'Nearly there. I can smell the charcoal.'],
  ],
  greenHillsShuttle: [
    ['Green Hills, please. My tee time is a suggestion, but it is a strong one.', 'I shot a ninety once. I also shot a one-twenty. We do not talk about that one.', 'There is the clubhouse. Wish me luck off the first tee.'],
    ['Same place as last time. New putter, same hands.', 'The trick is to aim at the trouble. I never hit where I aim.', 'Here we are. If you see a ball on the road, it is mine.'],
  ],
  leagueShuttle: [
    ['The Fast Lane. It is league night and I have the good shoes.', 'We are called the Gutter Gals. We earned it.', 'Pull right up. If they started without me I will hear about it.'],
    ['Back to the lanes. We won last week. Do not ask by how much.', 'A strike is mostly confidence. The rest is physics, and I skip that part.', 'There it is. Save me a lane if you come in.'],
  ],
  airportShuttle: [
    ['The airport, please. It is a long way out, so I brought crossword clues.', 'Seven letters, first sold sliced right here in town. Never mind, it is five.', 'You can see the hangars now. I always look for the windsock first.'],
    ['Airport again. My cousin flies the little red one. Badly.', 'I like this road. Nothing on it but sky.', 'Right up by the terminal is perfect.'],
  ],
};
const CARGO = [
  ['Dispatch here. Load is on your ticket.', 'Dispatch. You are about halfway. Looking good.', 'Dispatch. They are waiting outside for you.'],
  ['Dispatch. That one is fragile, so no jumping anything.', 'Dispatch. Whoever packed it says thanks for not jumping anything.', 'Dispatch. Last stretch. Ease it into the bay.'],
  ['Dispatch. If it rattles, it was like that. If it leaks, call me.', 'Dispatch. Traffic looks clear on the map. The map is from Tuesday.', 'Dispatch. Drop is just ahead.'],
];
const AT = [0.04, 0.45, 0.82];

/** Lines for a trip, [{ at, text }]: the situation's own opening, then the rider's or the dispatcher's. */
export function tripLines(id, type, completed, situation) {
  const sets = type === 'ride' ? RIDES[id] ?? RIDES.parkShuttle : CARGO;
  const set = sets[completed % sets.length];
  return AT.map((at, i) => ({ at, text: i === 0 && situation ? SITUATIONS[situation][type] : set[i] }));
}

/** What the rider makes of the driving; null when there is nothing to say. */
export function rideRemark(kind, seed = 0) {
  const lines = {
    bump: ['Hey! I would like to arrive in one piece.', 'Was that the curb? That was the curb.', 'My coffee was in that cup holder.'],
    swerve: ['Easy on the corners!', 'Whoa. I am holding the door handle now.'],
    great: ['That was a lovely ride. Best one all week.', 'Smooth as anything. Keep the change.'],
    late: ['We got here. That is the main thing.', 'I will tell them there was a train.'],
    rough: ['I am going to go stand on something that does not move.', 'Next time I am calling my nephew.'],
  }[kind];
  return lines ? lines[Math.abs(Math.trunc(seed)) % lines.length] : null;
}
