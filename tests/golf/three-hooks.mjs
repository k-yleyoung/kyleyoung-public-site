// Module resolve hook: map the bare specifier 'three' to the vendored build (the browser uses an import map).
const THREE_URL = new URL('../../public/golf/vendor/three.module.js', import.meta.url).href;

const ADDONS_URL = new URL('../../public/golf/vendor/', import.meta.url).href;

export async function resolve(specifier, context, nextResolve) {
  if (specifier === 'three') return { url: THREE_URL, shortCircuit: true };
  // 'three/addons/…' maps to the vendored loaders and utilities, like the page's import map.
  if (specifier.startsWith('three/addons/')) return { url: new URL(specifier.slice('three/addons/'.length), ADDONS_URL).href, shortCircuit: true };
  return nextResolve(specifier, context);
}
