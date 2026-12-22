// Published scripts without comments and spare spaces (release.mjs). Nothing is renamed or moved to another line, so an
// error report still gives the function and the line of the source. Runs on plain Node: the parser is vendor/acorn.cjs,
// acorn 8.14.0 (MIT, vendor/ACORN-LICENSE.txt), the same file Node 22 carries inside it.
import acorn from './vendor/acorn.cjs';

const LEGAL = /^!|@license|@preserve/;
const WORD = /[\p{ID_Continue}$\\#]/u;

const parse = (code, extra) => acorn.parse(code, { ecmaVersion: 'latest', sourceType: 'module', allowHashBang: true, ...extra });

/** The first difference between two syntax trees apart from positions, or null. */
function difference(a, b, path = 'program') {
  if (typeof a !== 'object' || typeof b !== 'object' || !a || !b) return Object.is(a, b) ? null : path;
  if (a instanceof RegExp || b instanceof RegExp) return String(a) === String(b) ? null : path;
  const keys = Object.keys(a);
  if (keys.length !== Object.keys(b).length) return path;
  for (const key of keys) {
    if (key === 'start' || key === 'end') continue;
    const found = difference(a[key], b[key], path + '.' + key);
    if (found) return found;
  }
  return null;
}

/** `name` only labels an error. Throws when the result would not be the same program. */
export function stripScript(source, name = 'script') {
  const tokens = [], comments = [];
  const tree = parse(source, { onToken: tokens, onComment: comments });
  const legal = comments.filter(c => LEGAL.test(c.value));
  let out = '', at = 0, next = 0, regexp = false;
  const gap = to => {
    const between = source.slice(at, to);
    const lines = between.split('\n').length - 1;
    if (lines) out += '\n'.repeat(lines);
    else if (between) {
      const a = out.at(-1) ?? '', b = source[to] ?? '';
      if (WORD.test(b) && (WORD.test(a) || regexp) || a === b && '+-/'.includes(a) || a === '/' && b === '*' || b === '.' && /\d/.test(a)) out += ' ';
    }
    at = to;
  };
  for (const token of tokens) {
    for (; next < legal.length && legal[next].start < token.start; next++) {
      gap(legal[next].start);
      out += source.slice(at, at = legal[next].end);
    }
    gap(token.start);
    out += source.slice(at, at = token.end);
    regexp = token.type === acorn.tokTypes.regexp;
  }
  for (const c of legal.slice(next)) { gap(c.start); out += source.slice(at, at = c.end); }
  const wrong = difference(tree, parse(out));
  if (wrong) throw Error(`${name}: stripping would change the program at ${wrong}`);
  return out.trimEnd() + '\n';
}
