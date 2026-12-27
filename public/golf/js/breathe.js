// Pauses in long work, so that the page can draw and answer in between: `const pause = breather(); ... await pause();`
// A pause only happens once `ms` of work have gone by since the last one.
export function breather(ms = 30) {
  let since = performance.now();
  return async () => {
    if (performance.now() - since < ms) return;
    await new Promise((resolve) => setTimeout(resolve, 0));
    since = performance.now();
  };
}
