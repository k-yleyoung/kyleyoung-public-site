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

/** The pay multiplier for a situation id; 1 for an ordinary trip, null for an unknown id. The extra for a rush is only for making it in time. */
export function situationPay(id, onTime = true) {
  if (id == null || (id === 'hurry' && !onTime)) return 1;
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
// The people you drive again and again have their own (street-riders.js); these are for one-off passengers.
const RIDES = {
  any: [
    ['Thanks for coming out. No rush, but I will not complain.', 'You know your way around. I still get turned around by the square.', 'That is it up ahead. Right in the bay is fine.'],
    ['Good timing. I was about to start walking.', 'Quiet today. I like it quiet.', 'Nearly there. This will do nicely.'],
  ],
  hangarRide: [
    ['You are Mae’s driver! Wes. Library, please. I have been in the air since breakfast.', 'Did she say I fly badly? She says that. I have only ever landed in one field.', 'That is the place. Tell Mae I was on time.'],
    ['Same again. I brought the plane down without a single bounce. Nearly.', 'From up there this town is one long street and a water tower.', 'Right here. Good landing.'],
    ['Library, please. They are holding a book on engines for me.', 'I read them in the air. No, I do not. Mostly I do not.', 'Down safe. I say that every time.'],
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
  const sets = type === 'ride' ? RIDES[id] ?? RIDES.any : CARGO;
  const set = sets[completed % sets.length];
  return AT.map((at, i) => ({ at, text: i === 0 && situation ? SITUATIONS[situation][type] : set[i] }));
}

/** What the rider makes of the driving; null when there is nothing to say. */
export function rideRemark(kind, seed = 0) {
  const lines = {
    bump: ['Hey! I would like to arrive in one piece.', 'Was that the curb? That was the curb.', 'My coffee was in that cup holder.', 'I felt that one in my teeth.', 'The road is the flat part, for next time.', 'Did we need that wheel?', 'I have had softer landings in a rowboat.'],
    swerve: ['Easy on the corners!', 'Whoa. I am holding the door handle now.', 'Everything I own is on the other side of the seat now.', 'There is a brake too, you know. In the middle.', 'I just met your window with my shoulder.', 'Corners are not a race. I checked.', 'My groceries have changed places.'],
    great: ['That was a lovely ride. Best one all week.', 'Smooth as anything. Keep the change.'],
    late: ['We got here. That is the main thing.', 'I will tell them there was a train.'],
    rough: ['I am going to go stand on something that does not move.', 'Next time I am calling my nephew.'],
  }[kind];
  return lines ? lines[Math.abs(Math.trunc(seed)) % lines.length] : null;
}
