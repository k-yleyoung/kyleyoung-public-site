// Freeze code, map and renderer independently. A published URL always addresses the same bytes.
import { createHash } from 'node:crypto';
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { basename, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { stripScript } from './strip-js.mjs';

export const GAME_DIR = process.env.CTA_PUBLIC_DIR ? join(resolve(process.env.CTA_PUBLIC_DIR), 'golf')
  : fileURLToPath(new URL('../../public/golf/', import.meta.url));
const groups = { code: ['js', 'golf.css'], data: ['data', 'data2'], vendor: ['vendor'], art: ['artwork'] };
const stamped = /\/golf\/r\/[0-9a-f]{10}\/([^"'\s]*)/g;
const groupOf = path => /^data2?\//.test(path) ? 'data' : path.startsWith('vendor/') ? 'vendor' : path.startsWith('artwork/') ? 'art' : 'code';

function files(path) {
  if (!statSync(path).isDirectory()) return [path];
  return readdirSync(path).filter(name => name !== '.DS_Store').sort().flatMap(name => files(join(path, name)));
}

/** What players download for a source file: scripts lose their comments and spare spaces, the rest stays as it is. */
const stripped = new Map();
function published(file) {
  if (!file.endsWith('.js')) return readFileSync(file);
  const source = readFileSync(file, 'utf8');
  if (!stripped.has(source)) stripped.set(source, stripScript(source, relative(GAME_DIR, file)));
  return stripped.get(source);
}

/** Stamp of a group of files: as they are on disk, or for the source tree as they will be `published`. */
function hash(root, entries, read = readFileSync) {
  const digest = createHash('sha256');
  for (const entry of entries) for (const file of files(join(root, entry))) {
    digest.update(relative(root, file)).update('\0').update(read(file)).update('\0');
  }
  return digest.digest('hex').slice(0, 10);
}

export function releaseIds() {
  return Object.fromEntries(Object.entries(groups).map(([part, entries]) => [part, hash(GAME_DIR, entries, published)]));
}

export function stampedIds(html = readFileSync(join(GAME_DIR, 'index.html'), 'utf8')) {
  return Object.fromEntries([...html.matchAll(stamped)].map(([url, rest]) => [groupOf(rest), url.split('/')[3]]));
}

function verify(root, id, entries) {
  if (readdirSync(root).filter(x => x !== '.DS_Store').sort().join('/') !== [...entries].sort().join('/') || hash(root, entries) !== id) {
    throw new Error('Immutable game asset group failed verification: ' + id);
  }
}

export function freeze(source, entries, id) {
  if (hash(source, entries, published) !== id) throw new Error('Source does not match release ' + id);
  const root = join(GAME_DIR, 'r');
  mkdirSync(root, { recursive: true });
  const dest = join(root, id);
  if (!existsSync(dest)) {
    const tmp = mkdtempSync(join(root, '.stage-'));
    try {
      for (const entry of entries) cpSync(join(source, entry), join(tmp, entry), { recursive: true, filter: p => basename(p) !== '.DS_Store' });
      for (const entry of entries) for (const file of files(join(source, entry))) {
        if (file.endsWith('.js')) writeFileSync(join(tmp, relative(source, file)), published(file));
      }
      verify(tmp, id, entries);
      chmodSync(tmp, 0o755);
      renameSync(tmp, dest);
    } finally { rmSync(tmp, { force: true, recursive: true }); }
  }
  verify(dest, id, entries);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const check = process.argv.includes('--check');
  const ids = releaseIds();
  for (const [part, entries] of Object.entries(groups)) {
    if (!check) freeze(GAME_DIR, entries, ids[part]);
    verify(join(GAME_DIR, 'r', ids[part]), ids[part], entries);
  }
  for (const id of readdirSync(join(GAME_DIR, 'r')).filter(id => id !== '.DS_Store')) {
    const path = join(GAME_DIR, 'r', id);
    if (!/^[0-9a-f]{10}$/.test(id)) throw Error('Unexpected release directory ' + id);
    const entries = [groups.code, groups.vendor, groups.art].find(group => existsSync(join(path, group[0])))
      ?? groups.data.filter(name => existsSync(join(path, name)));
    verify(path, id, entries);
  }
  for (const page of ['index.html', 'about.html', 'school-rooms.html', 'feedback.html']) {
    const path = join(GAME_DIR, page);
    const html = readFileSync(path, 'utf8');
    const next = html.replace(stamped, (_, rest) => '/golf/r/' + ids[groupOf(rest)] + '/' + rest);
    if (next !== html && check) throw Error('Run npm run release:cta to stamp ' + page);
    if (next !== html) writeFileSync(path, next);
  }
  console.log('Verified immutable CTA releases', ids);
}
