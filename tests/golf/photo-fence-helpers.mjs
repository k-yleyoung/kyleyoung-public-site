import assert from 'node:assert/strict';
import { PHOTO_SOURCE } from '../../public/golf/js/street-photo-fixtures.js';

/**
 * A building's own fitted features. The street-photo pass (street-photo-fixtures.js) hangs the fences, yard walls and
 * yard things it traced on the nearest building; those are checked here and left out, so a pass can compare what it fitted itself.
 */
export function ownFeatures(b) {
  const own = [];
  for (const f of b.fit.features ?? []) {
    if (f.source !== PHOTO_SOURCE) { own.push(f); continue; }
    assert.ok(['board-fence', 'site-wall', 'street-yard', 'yard-bin', 'yard-playset'].includes(f.kind), `${b.id}: ${f.kind} from the street photos`);
    assert.ok(Number.isInteger(f.photo) && (f.path ?? f.poly ?? f.c).length >= 2, `${b.id}: a traced fence, wall or yard thing names its photo`);
  }
  return own;
}
