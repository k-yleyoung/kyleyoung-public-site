// Module resolve hook: map the bare specifier 'three' to the vendored build (the browser uses an import map).
const THREE_URL = new URL('../../public/golf/vendor/three.module.js', import.meta.url).href;

export async function resolve(specifier, context, nextResolve) {
  if (specifier === 'three') return { url: THREE_URL, shortCircuit: true };
  return nextResolve(specifier, context);
}
