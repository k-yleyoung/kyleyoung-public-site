import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const base = process.env.TOWN ?? fileURLToPath(new URL('../../..', import.meta.url));
export const js = new URL(`file://${base}/public/golf/js/`), data = new URL(`file://${base}/public/golf/data2/`);
export const load = name => import(new URL(name, js));
export async function city() {
  const { loadCityWorld } = await load('world.js');
  return loadCityWorld('/d/', null, async path => new Response(await readFile(new URL(path.slice(3), data))));
}
