// Pauses in long work, so that the page can draw and answer in between: `const pause = breather(); ... await pause();`
// A pause only happens once `ms` of work have gone by since the last one.
export function breather(ms = 50) {
  let since = performance.now();
  return async () => {
    if (performance.now() - since < ms) return;
    await new Promise((resolve) => setTimeout(resolve, 0));
    since = performance.now();
  };
}

/** Run work written in steps (a generator) with pauses in between; resolves with what it returns. */
export async function inPauses(steps, pause = breather()) {
  for (;;) {
    const { done, value } = steps.next();
    if (done) return value;
    await pause();
  }
}
