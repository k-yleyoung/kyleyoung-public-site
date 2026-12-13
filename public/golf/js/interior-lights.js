// Light for the plain rooms (the cutaway interiors: shops, offices, stores, garages, homes): the
// ceiling fittings each room would have (2x4 troffers over a sales floor, tube strips in a back room
// or a garage, pendants over tables, a dome in a home, high-bays in a warehouse), their light baked
// into the walls and goods with a real falloff, the pools they throw on the floor, their reflections
// in a glossy floor (view-dependent: they slide over the tiles as the camera moves), a drop-ceiling
// grid, and daylight through a storefront's windows beside the door with its patch on the floor.
// `lightPlan` is pure (no three.js): where the fittings go. The rest builds the meshes: a few draws,
// built once per visit, nothing per frame.
import * as THREE from 'three';

/** Fittings: size (m), grid spacing, colour, how far their floor pool spreads and how strong it is. */
export const FITTINGS = {
  troffer: { w: 0.6, d: 1.2, spacing: [2.4, 3.0], tone: 0xf2f5ff, pool: 3.4, power: 0.15, gain: 1 },
  strip: { w: 0.12, d: 1.22, spacing: [2.6, 3.2], tone: 0xedf3ff, pool: 2.8, power: 0.13, gain: 0.9 },
  pendant: { w: 0.38, d: 0.38, spacing: [2.3, 2.3], tone: 0xffd29a, pool: 2.4, power: 0.2, gain: 0.85, round: true, drop: 0.6 },
  dome: { w: 0.4, d: 0.4, spacing: [3.6, 3.6], tone: 0xffe2bd, pool: 3, power: 0.14, gain: 0.8, round: true },
  highbay: { w: 0.52, d: 0.52, spacing: [4.2, 4.2], tone: 0xfff1d8, pool: 4.4, power: 0.15, gain: 1, round: true, drop: 0.35 },
};
export const MAX_FITTINGS = 40;

const HOMES = new Set(['house', 'apartments']);
const TABLES = /cafe|diner|bar|dining|grill|carhop|club room|lounge|buffet dining|seating/;
const WORK = /back room|stockroom|kitchen|prep|service bay|locker|wash floor|storage/;

/** Which fitting a room gets. */
export function fittingFor(kind, room = '') {
  const n = String(room).toLowerCase();
  if (HOMES.has(kind) || n === 'flat') return 'dome';
  if (kind === 'garage' || kind === 'shed') return 'strip';
  if (kind === 'industrial') return n.includes('open floor') ? 'highbay' : 'strip';
  if (TABLES.test(n)) return 'pendant';
  if (WORK.test(n)) return 'strip';
  return 'troffer';
}

/**
 * Where the fittings go: a centred grid over each room (at least one per room), the long side of a
 * strip or troffer along the room's long side. Thinned to MAX_FITTINGS for the floor shader.
 * @returns {{fittings: {x: number, z: number, w: number, d: number, style: string, room: number}[]}}
 */
export function lightPlan(layout) {
  const rooms = layout?.rooms ?? [];
  const out = [];
  let stretch = 1;
  for (let pass = 0; pass < 4; pass++) {
    out.length = 0;
    rooms.forEach((room, r) => {
      if (!(room.w > 0.8 && room.d > 0.8)) return;
      const style = fittingFor(layout.kind, room.name);
      const f = FITTINGS[style];
      const along = room.d >= room.w; // the room's long side runs along z
      const [sa, sb] = f.spacing.map((s) => s * stretch);
      const nx = Math.max(1, Math.round(room.w / (along ? sa : sb))), nz = Math.max(1, Math.round(room.d / (along ? sb : sa)));
      for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
        out.push({ x: room.x - room.w / 2 + (i + 0.5) * room.w / nx, z: room.z - room.d / 2 + (j + 0.5) * room.d / nz,
          w: along ? f.w : f.d, d: along ? f.d : f.w, style, room: r });
      }
    });
    if (out.length <= MAX_FITTINGS) break;
    stretch *= 1.3;
  }
  return { fittings: out.slice(0, MAX_FITTINGS) };
}

/**
 * Storefront windows: panes in the wall either side of the way out, where the wall runs on (no
 * corner or other doorway there). Pure. Returns [{x, z, tx, tz, fx, fz, w}] (centre on the wall
 * line, along-wall and inward unit vectors, width).
 */
export function storefront(layout, wallThickness = 0.15) {
  if (!['commercial', 'civic'].includes(layout?.kind)) return [];
  const door = (layout.doors ?? []).find((d) => d.exit);
  if (!door) return [];
  const h = Number.isFinite(door.heading) ? door.heading : 0;
  const fx = Math.sin(h), fz = -Math.cos(h), tx = Math.cos(h), tz = Math.sin(h);
  const half = (door.width ?? 1.2) / 2, w = 1.5, out = [];
  for (const s of [-1, 1]) {
    for (const gap of [0.45, 2.25]) {
      const c = half + gap + w / 2;
      const x = door.x + tx * s * c, z = door.z + tz * s * c;
      // On a wall segment, with room for the whole pane.
      const on = (layout.walls ?? []).some(([x1, z1, x2, z2]) => {
        const ux = x2 - x1, uz = z2 - z1, L = Math.hypot(ux, uz);
        if (L < w) return false;
        const t = ((x - x1) * ux + (z - z1) * uz) / L, off = Math.abs((x - x1) * uz - (z - z1) * ux) / L;
        return off < 0.06 && t > w / 2 + wallThickness && t < L - w / 2 - wallThickness;
      });
      if (on) out.push({ x, z, tx, tz, fx, fz, w });
    }
  }
  return out;
}

// ---------- baking ----------

/**
 * Multiply a Mesher's vertex colours by the fittings' light: each one lights what faces it, falling
 * off with distance, over a dim fill; daylight panes light what is near the windows.
 */
export function bakeFittings(m, plan, height, panes = []) {
  const { p, c, n } = m;
  const list = plan.fittings.map((f) => ({ x: f.x, z: f.z, y: height - 0.05, k: FITTINGS[f.style].gain }));
  for (const w of panes) list.push({ x: w.x + w.fx * 0.9, z: w.z + w.fz * 0.9, y: 1.5, k: 0.75 });
  for (let i = 0; i < p.length; i += 3) {
    let light = 0;
    const px = p[i], py = p[i + 1], pz = p[i + 2];
    for (const L of list) {
      const dx = px - L.x, dy = py - L.y, dz = pz - L.z;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > 49) continue;
      const facing = Math.max(0, -(n[i] * dx + n[i + 1] * dy + n[i + 2] * dz) / Math.sqrt(d2 + 1e-6));
      light += L.k * (0.35 + 0.65 * facing) / (1 + d2 / 5.5);
    }
    const k = 0.66 + 0.5 * Math.min(1.25, light);
    c[i] *= k; c[i + 1] *= k; c[i + 2] *= k;
  }
}

// ---------- meshes ----------

let poolMap = null, gridMap = null, sunMap = null;
function canvas(size, paint) {
  if (typeof document === 'undefined') return null;
  const el = document.createElement('canvas');
  el.width = el.height = size;
  paint(el.getContext('2d'), size);
  const t = new THREE.CanvasTexture(el);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
/** A soft round pool: bright under the fitting, falling away (shared by every room). */
function pool() {
  return poolMap ??= canvas(128, (g, s) => {
    const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    for (let k = 0; k <= 8; k++) { const t = k / 8; r.addColorStop(t, `rgba(255,255,255,${(Math.exp(-4.2 * t * t) * (1 - t)).toFixed(3)})`); }
    g.fillStyle = r; g.fillRect(0, 0, s, s);
  });
}
/** Sun through a pane: brightest at the wall, fading into the room. */
function sun() {
  return sunMap ??= canvas(64, (g, s) => {
    const r = g.createLinearGradient(0, 0, 0, s);
    r.addColorStop(0, 'rgba(255,255,255,0.95)'); r.addColorStop(0.55, 'rgba(255,255,255,0.4)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, s, s);
    g.fillStyle = 'rgba(0,0,0,1)'; g.globalCompositeOperation = 'destination-out';
    g.fillRect(s * 0.48, 0, s * 0.04, s); // the mullion's shadow
  });
}
/** Drop-ceiling tiles on a pale grid (one 1.2 x 0.6 m tile pair per repeat). */
function grid() {
  return gridMap ??= canvas(128, (g, s) => {
    g.fillStyle = '#c9c6be'; g.fillRect(0, 0, s, s);
    for (let k = 0; k < 900; k++) { g.fillStyle = `rgba(${k % 2 ? '255,255,255' : '90,86,80'},0.06)`; g.fillRect((k * 53) % s, (k * 97) % s, 2, 1); }
    g.fillStyle = '#efefe9'; g.fillRect(0, 0, s, 3); g.fillRect(0, s / 2, s, 3); g.fillRect(0, 0, 3, s);
  });
}

const FLOOR_VS = `
varying vec3 vWorld;
varying float vGloss;
attribute float gloss;
void main() {
  vGloss = gloss;
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const FLOOR_FS = `
uniform vec4 fittings[${MAX_FITTINGS}];
uniform vec3 tones[${MAX_FITTINGS}];
uniform int count;
uniform float ceiling;
uniform vec4 room;
varying vec3 vWorld;
varying float vGloss;
void main() {
  vec3 d = normalize(vWorld - cameraPosition);
  if (d.y > -0.02) discard;
  // The ceiling seen in the floor: the reflected ray meets it at q.
  float t = (ceiling - vWorld.y) / -d.y;
  vec2 q = vWorld.xz + d.xz * t;
  if (q.x < room.x || q.x > room.z || q.y < room.y || q.y > room.w) discard;
  float spread = 0.035 + 0.05 * t * (1.2 - vGloss);
  vec3 sum = vec3(0.0);
  for (int i = 0; i < ${MAX_FITTINGS}; i++) {
    if (i >= count) break;
    vec4 f = fittings[i];
    vec2 e = abs(q - f.xy) - f.zw;
    float s = max(max(e.x, e.y), 0.0);
    sum += tones[i] * exp(-s * s / (spread * spread));
  }
  float fres = 0.28 + 0.72 * pow(1.0 + d.y, 2.0);
  gl_FragColor = vec4(sum * fres * vGloss * 0.42, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/**
 * Build the light for a plain room into `group`: the floor pools and reflections (always seen) and
 * the fittings and ceiling grid (seen from below only; returned as `fittings`, hidden, for the
 * interior's ceiling to show and hide with itself).
 * @param {{x: number, z: number, w: number, d: number, gloss: number}[]} rooms with their floor's gloss (0 matt .. 1 polished)
 * @param {THREE.Group} glowParent where the always-lit storefront panes go
 */
export function buildLights(group, layout, plan, { height, rooms, panes = [], ceilingGrid = true }) {
  const fittings = new THREE.Group();
  fittings.name = 'Interior light fittings';
  fittings.visible = false;
  if (!plan?.fittings.length) return { fittings, ceilingGrid: null };
  const _c = new THREE.Color();
  // The fittings: a lit lens in a frame, hung on a rod where they drop.
  const lens = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), plan.fittings.length);
  const frame = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: 0x9c9a94 }), plan.fittings.length * 2);
  lens.name = 'Fitting lenses'; frame.name = 'Fitting frames';
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3();
  let frames = 0;
  plan.fittings.forEach((f, i) => {
    const F = FITTINGS[f.style], drop = F.drop ?? 0;
    const y = height - 0.02 - drop;
    M.compose(P.set(f.x, y - 0.012, f.z), q, S.set(f.w - 0.05, 0.012, f.d - 0.05));
    lens.setMatrixAt(i, M);
    lens.setColorAt(i, _c.setHex(F.tone).multiplyScalar(f.style === 'pendant' ? 1.05 : 1.15));
    M.compose(P.set(f.x, y + (F.round ? 0.09 : 0.005), f.z), q, S.set(f.w + (F.round ? 0.02 : 0.04), F.round ? 0.18 : 0.03, f.d + (F.round ? 0.02 : 0.04)));
    frame.setMatrixAt(frames++, M);
    if (drop > 0) {
      M.compose(P.set(f.x, height - drop / 2, f.z), q, S.set(0.012, drop, 0.012));
      frame.setMatrixAt(frames++, M);
    }
  });
  frame.count = frames;
  fittings.add(frame, lens);

  // Floor pools, each clipped to its room so no light spills through a wall.
  const pos = [], uv = [], col = [];
  const quad = (x0, z0, x1, z1, y, u, colour) => {
    const corners = [[x0, z0], [x1, z0], [x1, z1], [x0, z0], [x1, z1], [x0, z1]];
    for (const [x, z] of corners) { pos.push(x, y, z); uv.push(...u(x, z)); col.push(colour.r, colour.g, colour.b); }
  };
  for (const f of plan.fittings) {
    const F = FITTINGS[f.style], R = rooms[f.room] ?? layout.rooms[f.room];
    const r = F.pool / 2;
    const x0 = Math.max(f.x - r, R.x - R.w / 2), x1 = Math.min(f.x + r, R.x + R.w / 2);
    const z0 = Math.max(f.z - r, R.z - R.d / 2), z1 = Math.min(f.z + r, R.z + R.d / 2);
    _c.setHex(F.tone).multiplyScalar(F.power);
    quad(x0, z0, x1, z1, 0.0045, (x, z) => [0.5 + (x - f.x) / (2 * r), 0.5 - (z - f.z) / (2 * r)], _c);
  }
  // Sunlight from the storefront panes: a slanted patch running into the room.
  const sunPos = [], sunUv = [];
  for (const w of panes) {
    const reach = 2.3, shear = 0.7;
    const a = [w.x - w.tx * w.w / 2 + w.fx * 0.1, w.z - w.tz * w.w / 2 + w.fz * 0.1];
    const b = [w.x + w.tx * w.w / 2 + w.fx * 0.1, w.z + w.tz * w.w / 2 + w.fz * 0.1];
    const off = [w.fx * reach + w.tx * shear, w.fz * reach + w.tz * shear];
    const c = [b[0] + off[0], b[1] + off[1]], d = [a[0] + off[0], a[1] + off[1]];
    for (const [pt, u] of [[a, [0, 1]], [b, [1, 1]], [c, [1, 0]], [a, [0, 1]], [c, [1, 0]], [d, [0, 0]]]) { sunPos.push(pt[0], 0.005, pt[1]); sunUv.push(...u); }
  }
  const pools = flat(pos, uv, col, pool(), 'Ceiling light pools');
  if (pools) group.add(pools);
  if (sunPos.length) {
    const s = flat(sunPos, sunUv, null, sun(), 'Storefront daylight');
    s.material.color.setHex(0xffe9c4).multiplyScalar(0.34);
    group.add(s);
  }

  // The fittings and the panes in a polished floor.
  const tones = [], spots = [];
  plan.fittings.forEach((f) => {
    const F = FITTINGS[f.style];
    spots.push(new THREE.Vector4(f.x, f.z, f.w / 2, f.d / 2));
    tones.push(new THREE.Color(F.tone).multiplyScalar(F.round ? 0.75 : 1));
  });
  while (spots.length < MAX_FITTINGS) { spots.push(new THREE.Vector4(1e4, 1e4, 0, 0)); tones.push(new THREE.Color(0)); }
  const shared = { fittings: { value: spots }, tones: { value: tones }, count: { value: plan.fittings.length }, ceiling: { value: height + (group.position.y || 0) } };
  for (const R of rooms) {
    if (!(R.gloss > 0.02)) continue;
    const g = new THREE.BufferGeometry();
    const x0 = R.x - R.w / 2, x1 = R.x + R.w / 2, z0 = R.z - R.d / 2, z1 = R.z + R.d / 2;
    g.setAttribute('position', new THREE.Float32BufferAttribute([x0, 0.003, z0, x1, 0.003, z0, x1, 0.003, z1, x0, 0.003, z0, x1, 0.003, z1, x0, 0.003, z1], 3));
    g.setAttribute('gloss', new THREE.Float32BufferAttribute(new Array(6).fill(Math.min(1, R.gloss)), 1));
    const mat = new THREE.ShaderMaterial({
      uniforms: { ...shared, room: { value: new THREE.Vector4(x0, z0, x1, z1) } },
      vertexShader: FLOOR_VS, fragmentShader: FLOOR_FS,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const mesh = new THREE.Mesh(g, mat);
    mesh.name = 'Floor reflections';
    mesh.renderOrder = 1;
    group.add(mesh);
  }

  // A drop ceiling of tiles over shops and offices (the interior's own ceiling takes the texture).
  let tiles = null;
  if (ceilingGrid && grid()) {
    const [W, D] = layout.size ?? [8, 8];
    tiles = grid().clone();
    tiles.wrapS = tiles.wrapT = THREE.RepeatWrapping;
    tiles.repeat.set(W / 1.2, D / 1.2);
    tiles.needsUpdate = true;
  }
  return { fittings, ceilingGrid: tiles };
}

function flat(pos, uv, col, map, name) {
  if (!pos.length || !map) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  if (col) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map, vertexColors: !!col, transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  mesh.name = name;
  mesh.renderOrder = 1;
  mesh.userData.sharedTexture = true;
  return mesh;
}

/** The storefront panes themselves: bright sky behind glass with a mullion and a frame (into a Mesher). */
export function paneGlass(glow, m, panes, hex, wallThickness = 0.15) {
  const sky = hex(0xcfe3f2), frame = hex(0x3a3d40);
  for (const w of panes) {
    const inset = wallThickness / 2 + 0.006;
    const cx = w.x + w.fx * inset, cz = w.z + w.fz * inset;
    const at = (u, y) => [cx + w.tx * u, y, cz + w.tz * u];
    const half = w.w / 2;
    glow.quad(at(-half, 0.75), at(half, 0.75), at(half, 2.3), at(-half, 2.3), sky, [w.fx, 0, w.fz]);
    const rot = Math.atan2(w.tz, w.tx);
    for (const [u, y, a, b] of [[0, 1.525, 0.05, 1.6], [-half, 1.525, 0.06, 1.6], [half, 1.525, 0.06, 1.6]]) {
      m.box(a, b, 0.03, at(u, y)[0] + w.fx * 0.012, y, at(u, y)[2] + w.fz * 0.012, frame, 0, -rot, 0);
    }
    for (const y of [0.73, 2.32]) m.box(w.w + 0.06, 0.05, 0.04, cx + w.fx * 0.014, y, cz + w.fz * 0.014, frame, 0, -rot, 0);
  }
}
