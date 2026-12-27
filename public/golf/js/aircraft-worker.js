// Builds aircraft geometry off the main thread: airshow-fleet.js asks for { id, level } and gets the arrays back.
import { build } from './aircraft-designs.js';
import { COCKPIT, buildCockpit } from './aircraft-cockpit.js';

self.postMessage(null); // here
self.onmessage = ({ data: { id, level } }) => {
  let done;
  const steps = level === COCKPIT ? buildCockpit(id) : build(id, level);
  do done = steps.next(); while (!done.done);
  const made = done.value;
  self.postMessage(made, [made.body, made.clear].flatMap((g) => [g.position, g.normal, g.aPaint, g.aSkin, g.uv, g.index].map((a) => a.buffer)));
};
