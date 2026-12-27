// Unpacks the map files away from the thread that builds the city (map-unpack.js).
import { unpackFile } from './map-unpack.js';

postMessage(null); // here
onmessage = async ({ data: { id, bytes, how } }) => {
  try {
    const out = await unpackFile(bytes, how);
    postMessage({ id, out }, [out.buffer]);
  } catch (err) {
    postMessage({ id, error: String(err?.message ?? err) });
  }
};
