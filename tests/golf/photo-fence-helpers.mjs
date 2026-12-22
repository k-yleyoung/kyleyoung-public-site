import assert from 'node:assert/strict';
import { PHOTO_SOURCE } from '../../public/golf/js/street-photo-fixtures.js';

/**
 * A building's own fitted features. The street-photo pass (street-photo-fixtures.js) hangs the fences and yard walls it
 * traced on the nearest building; those are checked here and left out, so a pass can compare what it fitted itself.
 */
export function ownFeatures(b) {
  const own = [];
  for (const f of b.fit.features ?? []) {
    if (f.source !== PHOTO_SOURCE) { own.push(f); continue; }
    assert.ok(['board-fence', 'site-wall'].includes(f.kind), `${b.id}: ${f.kind} from the street photos`);
    assert.ok(Number.isInteger(f.photo) && (f.path ?? f.poly).length >= 2, `${b.id}: a traced fence or wall names its photo`);
  }
  return own;
}
