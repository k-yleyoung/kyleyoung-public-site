// Compact binary frames between the relay and the game. This file exists twice, byte for byte: golf-server/wire.mjs and
// public/golf/js/net-wire.js. A side only sends these frames after the other has said it reads them (`net` in the hello
// and in the room reply), so an older game or relay keeps getting plain JSON.
//
// A frame is one or more sections, each a tag byte and its content:
//   1 players   where other players are: one row per player who has moved
//   2 entities  the host's traffic, people and police near the reader
//   3 upload    the same from the host to the relay, with each car's place so the relay can tell who is near it
// Numbers keep exactly the precision the JSON arrays have (centimetres, thousandths of a radian). A row that does not
// fit the compact form travels as JSON text inside the frame, so nothing is ever rounded or lost.

/** Protocol number both sides announce. */
export const WIRE = 1;
export const SECTION = Object.freeze({ players: 1, entities: 2, upload: 3 });
/** Most rows of each kind in one entity section. */
export const ROW_LIMIT = Object.freeze({ tr: 160, pd: 160, mv: 40, cp: 8, ph: 160 });

const CAR_KINDS = ['car', 'suv', 'pickup', 'truck', 'coupe', 'rally'];
const RAW = 0xff; // first byte of a row sent as JSON text
const LISTS = ['tr', 'pd', 'mv', 'cp', 'ph'];
const COP = /^police-(\d{1,9})$/;
const SEAT = /^p([1-9]\d?)$/;
const COLOUR = /^#[0-9a-f]{6}$/;

const inRange = (v, lo, hi) => v >= lo && v <= hi; // false for NaN and for anything that is not a number
const whole = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
/** Whether `v` is a multiple of 1/scale that fits the given whole range, as the senders' rounding produces. */
const exact = (v, scale, lo, hi) => {
  if (typeof v !== 'number') return false;
  const n = Math.round(v * scale);
  return inRange(n, lo, hi) && n / scale === v;
};
const I24 = 0x7fffff;
const place = (v) => exact(v, 100, -I24, I24);
const angle = (v) => exact(v, 1000, -32767, 32767);

/** A growing byte buffer. `take()` copies the bytes out, because a socket may hold them after the next frame starts. */
export class Writer {
  constructor(size = 4096) { this.grow(size); this.at = 0; }

  grow(size) {
    const bytes = new Uint8Array(size);
    if (this.bytes) bytes.set(this.bytes);
    this.bytes = bytes;
    this.view = new DataView(bytes.buffer);
  }

  reset() { this.at = 0; return this; }
  /** Make sure `n` more bytes fit. Every row reserves its own space once. */
  room(n) { if (this.at + n > this.bytes.length) this.grow(Math.max(this.bytes.length * 2, this.at + n)); }
  take() { return this.bytes.slice(0, this.at); }

  u8(v) { this.bytes[this.at++] = v; }
  u16(v) { this.view.setUint16(this.at, v); this.at += 2; }
  i16(v) { this.view.setInt16(this.at, v); this.at += 2; }
  u24(v) { this.bytes[this.at++] = v >>> 16; this.bytes[this.at++] = v >>> 8; this.bytes[this.at++] = v; }
  i24(v) { this.u24(v & 0xffffff); }
  u32(v) { this.view.setUint32(this.at, v); this.at += 4; }
  f64(v) { this.view.setFloat64(this.at, v); this.at += 8; }
  /** A whole number from 0 to 2^53 in as few bytes as it needs. */
  uint(v) {
    while (v > 127) { this.bytes[this.at++] = (v % 128) | 128; v = Math.floor(v / 128); }
    this.bytes[this.at++] = v;
  }
  int(v) { this.uint(v < 0 ? -2 * v - 1 : 2 * v); }
  /** Plain ASCII of at most 255 characters. */
  ascii(s) { this.bytes[this.at++] = s.length; for (let i = 0; i < s.length; i++) this.bytes[this.at++] = s.charCodeAt(i); }
}

const utf8Out = new TextEncoder();
const utf8In = new TextDecoder();

/** Reads what Writer wrote. Running past the end throws a RangeError, which readers treat as a bad frame. */
export class Reader {
  /** @param {ArrayBuffer|Uint8Array} data */
  open(data) {
    this.bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
    this.view = new DataView(this.bytes.buffer, this.bytes.byteOffset, this.bytes.byteLength);
    this.at = 0;
    return this;
  }

  get done() { return this.at >= this.bytes.length; }
  u8() { const v = this.view.getUint8(this.at); this.at += 1; return v; }
  u16() { const v = this.view.getUint16(this.at); this.at += 2; return v; }
  i16() { const v = this.view.getInt16(this.at); this.at += 2; return v; }
  u24() { const v = this.view.getUint8(this.at) * 65536 + this.view.getUint16(this.at + 1); this.at += 3; return v; }
  i24() { const v = this.u24(); return v > I24 ? v - 0x1000000 : v; }
  u32() { const v = this.view.getUint32(this.at); this.at += 4; return v; }
  f64() { const v = this.view.getFloat64(this.at); this.at += 8; return v; }
  uint() {
    let v = 0;
    for (let scale = 1; scale < 2 ** 53; scale *= 128) {
      const b = this.u8();
      v += (b & 127) * scale;
      if (b < 128) return v;
    }
    throw new RangeError('number too long');
  }
  int() { const v = this.uint(); return v % 2 ? -(v + 1) / 2 : v / 2; }
  slice(n) {
    if (this.at + n > this.bytes.length) throw new RangeError('frame too short');
    const part = this.bytes.subarray(this.at, this.at + n);
    this.at += n;
    return part;
  }
  ascii() { const b = this.slice(this.u8()); let s = ''; for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]); return s; }
}

// ---------- players ----------

const HAS_VEHICLE = 1;
const NAMES_VEHICLE = 2; // the vehicle's id, kind and colour follow; without it they are the ones last sent for this player
const AT_VEHICLE = 4; // the player's own x, y, z are the vehicle's
const HAS_COLOUR = 8;

function plainPlayer(p) {
  if (!Array.isArray(p) || (p.length !== 10 && p.length !== 11)) return false;
  const v = p.length === 11 ? p[10] : null;
  if (!place(p[0]) || !place(p[1]) || !place(p[2]) || !angle(p[3]) || !whole(p[4], 0, 15) || !whole(p[5], 0, 15)
    || !whole(p[7], -1, 14) || !whole(p[8], 0, 255) || !whole(p[9], 0, 15)) return false;
  if (p.length === 10) return p[6] === null;
  if (!Array.isArray(v) || (v.length !== 11 && (v.length !== 12 || typeof v[11] !== 'string' || !COLOUR.test(v[11])))) return false;
  return p[6] === (p[4] === 1 ? v[0] : null) && typeof v[0] === 'string' && /^[\x21-\x7e]{1,48}$/.test(v[0]) && whole(v[1], 0, 254)
    && place(v[2]) && place(v[3]) && place(v[4]) && angle(v[5]) && angle(v[6]) && angle(v[7])
    && exact(v[8], 100, -32767, 32767) && angle(v[9]) && whole(v[10], 0, 255);
}

/**
 * Add one player's row. `known` is the vehicle row last sent to this reader for this player, or null.
 * Returns false, writing nothing, when the array is not in the compact form: send it as JSON instead.
 * @param {Writer} w @param {number} seat 1 to 255 @param {number} time sender's clock, ms
 * @param {Array} p packPlayer's array, with a packVehicle array as an 11th entry when driving
 * @param {Array|null} known
 */
export function writePlayer(w, seat, time, p, known) {
  if (!plainPlayer(p)) return false;
  const v = p.length === 11 ? p[10] : null;
  const named = !!v && !(known && known[0] === v[0] && known[1] === v[1] && known[11] === v[11]);
  const together = !!v && p[0] === v[2] && p[1] === v[3] && p[2] === v[4];
  w.room(110);
  w.u8(seat);
  w.u8((v ? HAS_VEHICLE : 0) | (named ? NAMES_VEHICLE : 0) | (together ? AT_VEHICLE : 0) | (named && v.length === 12 ? HAS_COLOUR : 0));
  w.u32(Math.max(0, Math.floor(time)) >>> 0);
  if (!together) { w.i24(Math.round(p[0] * 100)); w.i24(Math.round(p[1] * 100)); w.i24(Math.round(p[2] * 100)); }
  w.i16(Math.round(p[3] * 1000));
  w.u8(p[4] << 4 | p[5]);
  w.u8((p[7] + 1) << 4 | p[9]);
  w.u8(p[8]);
  if (!v) return true;
  if (named) {
    w.ascii(v[0]);
    w.u8(v[1]);
    if (v.length === 12) w.u24(Number.parseInt(v[11].slice(1), 16));
  }
  w.i24(Math.round(v[2] * 100)); w.i24(Math.round(v[3] * 100)); w.i24(Math.round(v[4] * 100));
  w.i16(Math.round(v[5] * 1000)); w.i16(Math.round(v[6] * 1000)); w.i16(Math.round(v[7] * 1000));
  w.i16(Math.round(v[8] * 100)); w.i16(Math.round(v[9] * 1000));
  w.u8(v[10]);
  return true;
}

/** Read one player's row into `out` ({time, p, v}), reusing its arrays: they change with the player's next row. */
function readPlayer(r, out) {
  const bits = r.u8();
  const { p, v } = out;
  out.time = r.u32();
  if (!(bits & AT_VEHICLE)) { p[0] = r.i24() / 100; p[1] = r.i24() / 100; p[2] = r.i24() / 100; }
  p[3] = r.i16() / 1000;
  const pose = r.u8();
  p[4] = pose >> 4;
  p[5] = pose & 15;
  const hold = r.u8();
  p[7] = (hold >> 4) - 1;
  p[9] = hold & 15;
  p[8] = r.u8();
  if (!(bits & HAS_VEHICLE)) { p[6] = null; p.length = 10; return; }
  if (bits & NAMES_VEHICLE) {
    v[0] = r.ascii();
    v[1] = r.u8();
    if (bits & HAS_COLOUR) v[11] = '#' + r.u24().toString(16).padStart(6, '0');
    else v.length = 11;
  } else if (typeof v[0] !== 'string') {
    throw new RangeError('vehicle never named');
  }
  v[2] = r.i24() / 100; v[3] = r.i24() / 100; v[4] = r.i24() / 100;
  v[5] = r.i16() / 1000; v[6] = r.i16() / 1000; v[7] = r.i16() / 1000;
  v[8] = r.i16() / 100; v[9] = r.i16() / 1000;
  v[10] = r.u8();
  if (bits & AT_VEHICLE) { p[0] = v[2]; p[1] = v[3]; p[2] = v[4]; }
  p[6] = p[4] === 1 ? v[0] : null;
  p[10] = v;
}

// ---------- entities ----------

const plainRow = {
  // [id, kind, lane, s, speed, colour, path, back, factor, held, ...ahead] (traffic.js snapshot)
  tr: (e) => e.length >= 10 && e.length <= 40 && whole(e[0], 0, 2 ** 31) && CAR_KINDS.includes(e[1]) && whole(e[2], 0, 2 ** 31)
    && exact(e[3], 100, 0, 2 ** 31) && exact(e[4], 100, 0, 65535) && whole(e[5], 0, 0xffffff) && whole(e[6], -(2 ** 31), 2 ** 31)
    && whole(e[7], -(2 ** 31), 2 ** 31) && exact(e[8], 1000, 0, 65535) && (e[9] === 0 || e[9] === 1)
    && e.every((v, i) => i < 10 || whole(v, -(2 ** 31), 2 ** 31)),
  // [id, x, z, heading, state, look, walkway, s, dir, timer, flags] (peds.js snapshot)
  pd: (e) => e.length === 11 && whole(e[0], 0, 2 ** 31) && place(e[1]) && place(e[2]) && angle(e[3]) && whole(e[4], 0, 15)
    && Array.isArray(e[5]) && e[5].length === 4 && e[5].every((v) => whole(v, 0, 255)) && whole(e[6], -1, 2 ** 31)
    && exact(e[7], 100, -(2 ** 31), 2 ** 31) && whole(e[8], -1, 1) && exact(e[9], 100, 0, 65535) && whole(e[10], 0, 2 ** 31),
  // [id, kind, x, y, z, heading, colour, health %, wrecked]
  mv: (e) => e.length === 9 && typeof e[0] === 'string' && /^[\x21-\x7e]{1,48}$/.test(e[0]) && whole(e[1], 0, 254) && place(e[2])
    && place(e[3]) && place(e[4]) && angle(e[5]) && whole(e[6], 0, 0xffffff) && whole(e[7], 0, 255) && (e[8] === 0 || e[8] === 1),
  // [id, x, z, heading, speed, state, suspect, health]
  cp: (e) => e.length === 8 && typeof e[0] === 'string' && COP.test(e[0]) && 'police-' + Number(e[0].slice(7)) === e[0]
    && place(e[1]) && place(e[2]) && angle(e[3])
    && exact(e[4], 100, -32767, 32767) && whole(e[5], 0, 254) && (e[6] === null || (typeof e[6] === 'string' && SEAT.test(e[6])))
    && exact(e[7], 100, 0, 65535),
  // [pedestrian id, health]
  ph: (e) => e.length === 2 && whole(e[0], 0, 2 ** 31) && Number.isFinite(e[1]),
};

const writeRow = {
  tr(w, e) {
    w.u8(CAR_KINDS.indexOf(e[1]) << 1 | e[9]);
    w.uint(e[0]); w.uint(e[2]); w.uint(Math.round(e[3] * 100)); w.u16(Math.round(e[4] * 100)); w.u24(e[5]);
    w.int(e[6]); w.int(e[7]); w.u16(Math.round(e[8] * 1000));
    w.u8(e.length - 10);
    for (let i = 10; i < e.length; i++) w.int(e[i]);
  },
  pd(w, e) {
    w.u8(e[4] << 2 | (e[8] + 1));
    w.uint(e[0]); w.i24(Math.round(e[1] * 100)); w.i24(Math.round(e[2] * 100)); w.i16(Math.round(e[3] * 1000));
    for (let i = 0; i < 4; i++) w.u8(e[5][i]);
    w.int(e[6]); w.int(Math.round(e[7] * 100)); w.u16(Math.round(e[9] * 100)); w.uint(e[10]);
  },
  mv(w, e) {
    w.u8(e[1]);
    w.ascii(e[0]); w.i24(Math.round(e[2] * 100)); w.i24(Math.round(e[3] * 100)); w.i24(Math.round(e[4] * 100));
    w.i16(Math.round(e[5] * 1000)); w.u24(e[6]); w.u8(e[7]); w.u8(e[8]);
  },
  cp(w, e) {
    w.u8(e[5]);
    w.uint(Number(e[0].slice(7))); w.i24(Math.round(e[1] * 100)); w.i24(Math.round(e[2] * 100)); w.i16(Math.round(e[3] * 1000));
    w.i16(Math.round(e[4] * 100)); w.u8(e[6] === null ? 0 : Number(e[6].slice(1))); w.u16(Math.round(e[7] * 100));
  },
  ph(w, e) { w.u8(0); w.uint(e[0]); w.f64(e[1]); },
};

const readRow = {
  tr(r, tag) {
    const e = [r.uint(), CAR_KINDS[tag >> 1], r.uint(), r.uint() / 100, r.u16() / 100, r.u24(), r.int(), r.int(), r.u16() / 1000, tag & 1];
    for (let n = r.u8(); n > 0; n--) e.push(r.int());
    return e;
  },
  pd(r, tag) {
    return [r.uint(), r.i24() / 100, r.i24() / 100, r.i16() / 1000, tag >> 2, [r.u8(), r.u8(), r.u8(), r.u8()],
      r.int(), r.int() / 100, (tag & 3) - 1, r.u16() / 100, r.uint()];
  },
  mv(r, tag) {
    return [r.ascii(), tag, r.i24() / 100, r.i24() / 100, r.i24() / 100, r.i16() / 1000, r.u24(), r.u8(), r.u8()];
  },
  cp(r, tag) {
    const id = 'police-' + r.uint(), x = r.i24() / 100, z = r.i24() / 100, h = r.i16() / 1000, speed = r.i16() / 100, seat = r.u8();
    return [id, x, z, h, speed, tag, seat ? 'p' + seat : null, r.u16() / 100];
  },
  ph(r) { return [r.uint(), r.f64()]; },
};

function putRow(w, list, e) {
  if (Array.isArray(e) && plainRow[list](e)) {
    w.room(300);
    writeRow[list](w, e);
  } else {
    const text = utf8Out.encode(JSON.stringify(e ?? null));
    w.room(text.length + 8);
    w.u8(RAW);
    w.uint(text.length);
    w.bytes.set(text, w.at);
    w.at += text.length;
  }
}

/** One row as bytes, for writing the same row to several readers. */
export function packRow(list, e) {
  putRow(rowWriter.reset(), list, e);
  return rowWriter.take();
}
const rowWriter = new Writer(1024);

function putHead(w, { t, n }, section) {
  w.room(32);
  w.u8(section);
  w.f64(t);
  w.uint(whole(n, 1, 2 ** 31) ? n : 0);
}

/**
 * Add an entity section from rows packed with packRow.
 * @param {Writer} w @param {{t: number, n: number|null}} head the snapshot's time and next car number
 * @param {{tr: Uint8Array[], pd: Uint8Array[], mv: Uint8Array[], cp: Uint8Array[], ph: Uint8Array[]}} rows
 */
export function writeEntities(w, head, rows) {
  putHead(w, head, SECTION.entities);
  for (const list of LISTS) {
    const from = rows[list];
    w.room(4);
    w.uint(from.length);
    for (let i = 0; i < from.length; i++) {
      w.room(from[i].length);
      w.bytes.set(from[i], w.at);
      w.at += from[i].length;
    }
  }
}

function readEntities(r) {
  const out = { t: r.f64(), n: r.uint() || null };
  for (const list of LISTS) {
    const count = r.uint();
    if (count > ROW_LIMIT[list]) throw new RangeError('too many rows');
    const rows = out[list] = [];
    for (let i = 0; i < count; i++) {
      const tag = r.u8();
      rows.push(tag === RAW ? JSON.parse(utf8In.decode(r.slice(r.uint()))) : readRow[list](r, tag));
    }
  }
  return out;
}

/**
 * The host's snapshot for the relay: packEnt's object with `at`, the cars' places [x, z] in the order of `tr`.
 * Returns the frame's bytes.
 */
export function packUpload(e, at) {
  const w = uploadWriter.reset(); // up to eight a second from the browser that runs the city, so straight into one buffer
  putHead(w, e, SECTION.upload);
  for (const list of LISTS) {
    const from = e[list] ?? [], count = Math.min(from.length, ROW_LIMIT[list]);
    w.room(4);
    w.uint(count);
    for (let i = 0; i < count; i++) putRow(w, list, from[i]);
  }
  const cars = Math.min(e.tr?.length ?? 0, ROW_LIMIT.tr);
  w.room(cars * 4);
  for (let i = 0; i < cars; i++) { w.i16(metres(at[i]?.[0])); w.i16(metres(at[i]?.[1])); }
  return w.take();
}
const uploadWriter = new Writer(8192);
const metres = (v) => Math.max(-32767, Math.min(32767, Math.round(v) || 0));

/** Read a host's upload: `{e, at}` as given to packUpload. Throws on a broken frame. */
export function readUpload(data) {
  const r = new Reader().open(data);
  if (r.u8() !== SECTION.upload) throw new RangeError('not an upload');
  const e = readEntities(r);
  const at = [];
  for (let i = 0; i < e.tr.length; i++) at.push([r.i16(), r.i16()]);
  return { e, at };
}

/** Reads the relay's frames for one connection. It remembers each player's vehicle, so use a new one per connection. */
export class FrameReader {
  constructor() {
    this.reader = new Reader();
    this.players = new Map();
  }

  /**
   * @param {ArrayBuffer|Uint8Array} data
   * @param {{player: (seat: number, time: number, p: Array) => void, entities: (e: object) => void}} to `p` is reused:
   *   it holds the player's newest values and changes when their next row arrives
   */
  read(data, to) {
    const r = this.reader.open(data);
    while (!r.done) {
      const section = r.u8();
      if (section === SECTION.players) {
        for (let n = r.u8(); n > 0; n--) {
          const seat = r.u8();
          let row = this.players.get(seat);
          if (!row) this.players.set(seat, row = { time: 0, p: [0, 0, 0, 0, 0, 0, null, -1, 0, 0], v: [null, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] });
          readPlayer(r, row);
          to.player(seat, row.time, row.p);
        }
      } else if (section === SECTION.entities) {
        to.entities(readEntities(r));
      } else {
        return; // from a newer relay: nothing after it can be read
      }
    }
  }
}
