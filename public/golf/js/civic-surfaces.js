// Public landmark meshes. No changes to course geometry, routings or roads.
import * as THREE from 'three';
import { CIVIC_MAP } from './civic-data.js';
import { hasChillicotheCivicMap, localPoint, trackLoop } from './civic-geometry.js';
import { YARD } from './config.js';

const TURF = [0x45784a, 0x528448];
const TRACK = [0xa36454, 0xa56858];
const PAINT = 0xeae5d6;
const SILVER = 0xaab3b3;
const material = () => new THREE.MeshLambertMaterial({ vertexColors: true });

function mesher(world) {
  const positions = [];
  const colors = [];
  const colour = new THREE.Color();
  function triangle(a, b, c, hex, alpha = 1) {
    colour.setHex(hex);
    positions.push(...a, ...b, ...c);
    for (let i = 0; i < 3; ++i) colors.push(colour.r, colour.g, colour.b, alpha);
  }
  function quad(a, b, c, d, hex, alpha) {
    triangle(a, b, c, hex, alpha);
    triangle(a, c, d, hex, alpha);
  }
  function elev([x, z], y) { return [x, world.heightAt(x, z) + y, z]; }

  function rect(frame, x0, x1, z0, z1, y, c, alpha) {
    const w = Math.ceil((x1 - x0) / 2.2);
    const h = Math.ceil((z1 - z0) / 2.2);
    const p = (i, j) => elev(localPoint(frame, x0 + (x1 - x0) * i / w, z0 + (z1 - z0) * j / h), y);
    let a = Array.from({ length: w + 1 }, (_, i) => p(i, 0));
    for (let j = 0; j < h; j++) {
      const b = Array.from({ length: w + 1 }, (_, i) => p(i, j + 1));
      // Up-facing triangles in x/east, z/south coordinates.
      for (let i = 0; i < w; i++) quad(a[i], b[i], b[i + 1], a[i + 1], c, alpha);
      a = b;
    }
  }

  function annulus(track, r0, r1, y, c) {
    const a = trackLoop(track, r0).map((p) => elev(p, y));
    const b = trackLoop(track, r1).map((p) => elev(p, y));
    for (let i = 0; i < a.length; ++i) {
      const j = (i + 1) % a.length;
      quad(a[i], a[j], b[j], b[i], c);
    }
  }

  function polygon(poly, lift, c) {
    const faces = THREE.ShapeUtils.triangulateShape(poly.map((p) => new THREE.Vector2(...p)), []);
    function subdivide(a, b, d, depth) {
      if (!depth) {
        triangle(elev(a, lift), elev(d, lift), elev(b, lift), c);
        return;
      }
      const mid = (v, w) => [(v[0] + w[0]) / 2, (v[1] + w[1]) / 2];
      const ab = mid(a, b);
      const bd = mid(b, d);
      const da = mid(d, a);
      subdivide(a, ab, da, depth - 1);
      subdivide(ab, b, bd, depth - 1);
      subdivide(da, bd, d, depth - 1);
      subdivide(ab, bd, da, depth - 1);
    }
    for (const [i, j, k] of faces) subdivide(poly[i], poly[j], poly[k], 3);
  }

  function box(x0, x1, y0, y1, z0, z1, c) {
    const a = [x0, y0, z0], b = [x1, y0, z0], d = [x0, y0, z1], e = [x1, y0, z1];
    const A = [x0, y1, z0], B = [x1, y1, z0], D = [x0, y1, z1], E = [x1, y1, z1];
    quad(A, D, E, B, c);
    quad(a, b, e, d, c);
    quad(a, A, B, b, c);
    quad(b, B, E, e, c);
    quad(e, E, D, d, c);
    quad(d, D, A, a, c);
  }

  function mesh(name) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4));
    g.computeVertexNormals();
    g.computeBoundingSphere();
    const result = new THREE.Mesh(g, material());
    result.name = name;
    return result;
  }
  return { rect, annulus, polygon, box, mesh };
}

function paintField(world, f) {
  const m = mesher(world);
  const halfWidth = f.width / 2;
  const goal = 50 * YARD;
  const end = f.length / 2;
  // Slightly reinforce the image's alternating turf stripes; leave its red end zones and
  // midfield art alone. Both are already supplied by the actual georeferenced aerial.
  for (let i = 0; i < 20; ++i) {
    m.rect(f, -halfWidth, halfWidth, -goal + i * 5 * YARD, -goal + (i + 1) * 5 * YARD, .105, TURF[i % 2], .27);
  }

  for (const x of [-halfWidth + .09, halfWidth - .09]) m.rect(f, x - .09, x + .09, -end, end, .123, PAINT, .80);
  for (const z of [-end + .09, end - .09]) m.rect(f, -halfWidth, halfWidth, z - .09, z + .09, .123, PAINT, .80);
  for (let yd = -50; yd <= 50; yd++) {
    const z = yd * YARD;
    if (yd % 5 === 0) {
      m.rect(f, -halfWidth, halfWidth, z - .065, z + .065, .123, PAINT, .80);
    } else {
      for (const x of [-halfWidth + .65, -f.width / 6, f.width / 6, halfWidth - .65]) {
        m.rect(f, x - .26, x + .26, z - .055, z + .055, .123, PAINT, .80);
      }
    }
  }
  const mesh = m.mesh('Bob Fairchild Field painted turf');
  // Blend in the original, geographically aligned turf lettering and source aerial details through
  // the material. Do not redraw the team artwork or suppress the image.
  mesh.material.transparent = true;
  mesh.material.depthWrite = false;
  mesh.material.onBeforeCompile = (shader) => {
    shader.uniforms.uFieldCenter = { value: new THREE.Vector2(...f.center) };
    shader.vertexShader = 'varying vec3 vCivicTurf;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\nvCivicTurf = position;',
    );
    shader.fragmentShader = 'varying vec3 vCivicTurf; uniform vec2 uFieldCenter;\n' + shader.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      // Close to the field, reduce blurry aerial detail between the surveyed paint lines.
      // Keep the real midfield art and the yard numbers near the sidelines.
      if (diffuseColor.a < 0.45) {
        vec2 offset = vCivicTurf.xz - uFieldCenter;
        float closeView = 1.0 - smoothstep(21.0, 97.0, length(cameraPosition - vCivicTurf));
        float reserve = smoothstep(6.0, 11.5, length(offset)) * (1.0 - smoothstep(15.0, 20.0, abs(offset.x)));
        diffuseColor.a = mix(diffuseColor.a, 0.88, closeView * reserve);
        vec2 weave = vCivicTurf.xz * vec2(31.0, 27.0);
        vec2 px = fwidth(weave);
        float grain = sin(weave.x) * cos(weave.y) * (1.0 - smoothstep(0.15, 0.9, max(px.x, px.y)));
        diffuseColor.rgb *= 1.0 + 0.024 * grain * closeView;
      }`,
    );
  };
  mesh.renderOrder = 1;
  return mesh;
}

function paintTrack(world, t) {
  const m = mesher(world);
  const width = (t.outerRadius - t.innerRadius) / t.lanes;
  const widthPaint = .075;
  // Contiguous paint and paving strips share the same elevation. This avoids depth fighting
  // between the running lines and the surface when viewed from the helicopter.
  for (let i = 0; i <= t.lanes; i++) {
    const r = t.innerRadius + i * width;
    m.annulus(t, r - widthPaint / 2, r + widthPaint / 2, .115, 0xd3bbb0);
    if (i < t.lanes) m.annulus(t, r + widthPaint / 2, r + width - widthPaint / 2, .115, TRACK[i % 2]);
  }
  return m.mesh('Jerry Litton Memorial Stadium eight-lane track');
}

function stadiumFurniture(world, { westStand: footprint, field, lightTowers, scoreboard }) {
  const m = mesher(world);
  const { x: [x0, x1], z: [z0, z1], frontY, rise, tread, rows } = footprint;
  const aisles = [[z0, z0 + 1.0], [-1672.5, -1671.2], [-1648.6, -1647.3], [z1 - 1.2, z1]];
  const blocks = aisles.slice(1).map((a, i) => [aisles[i][1], a[0]]);
  for (let i = 0; i < rows; i++) {
    const edge = x1 - i * tread;
    const y = frontY + i * rise;
    m.box(Math.max(x0, edge - tread), edge, y - .20, y, z0, z1, 0x919c9e);
    for (const [a, b] of blocks) {
      m.box(edge - tread + .09, edge - tread + .17, y + .04, y + .35, a, b, 0x858e91);
      m.box(edge - tread + .12, edge - tread + .40, y + .33, y + .40, a, b, SILVER);
    }
  }
  const railX = x1 - rows * tread - .02;
  const top = frontY + (rows - 1) * rise;
  for (let z = z0; z < z1; z += 3.8) m.box(railX, railX + .05, top - .10, top + .94, z, z + .05, SILVER);
  m.box(railX, railX + .05, top + .90, top + .95, z0, z1, SILVER);

  for (const dir of [-1, 1]) {
    const [x, z] = localPoint(field, 0, dir * (field.length / 2 + .9));
    const y = world.heightAt(x, z);
    const gold = 0xe9c85a;
    m.box(x - .07, x + .07, y, y + 3.12, z - .07, z + .07, gold);
    m.box(x - 3.56, x + 3.56, y + 3, y + 3.13, z - .05, z + .05, gold);
    for (const u of [-3.52, 3.52]) m.box(x + u - .047, x + u + .047, y + 3.04, y + 6.25, z - .045, z + .045, gold);
  }
  for (const [x, z, height] of lightTowers) {
    const base = world.heightAt(x, z);
    const top = base + height;
    const steel = 0x929ea2;
    const dir = x < field.center[0] ? 1 : -1;
    m.box(x - .245, x + .245, base, base + .60, z - .24, z + .24, 0xaaa59a);
    m.box(x - .16, x + .16, base + .4, base + 12.1, z - .16, z + .16, steel);
    m.box(x - .12, x + .12, base + 11.9, top, z - .12, z + .12, steel);
    for (const y of [top - 1.1, top - .3]) {
      m.box(x - .24, x + .24, y - .05, y + .05, z - 2.24, z + 2.24, steel);
      for (let n = -2; n <= 2; n++) {
        const w = z + n * .81;
        m.box(x - .25, x + .26, y - .23, y + .23, w - .28, w + .28, 0x7f898d);
        const face = x + dir * .264;
        m.box(Math.min(face, face + dir * .055), Math.max(face, face + dir * .055),
          y - .18, y + .18, w - .23, w + .23, 0xe1e3dc);
      }
    }
  }

  const {pos: [x, z], width: w, bottom, height} = scoreboard;
  const y = world.heightAt(x, z);
  const charcoal = 0x343f41;
  for (const u of [-w * .37, w * .37]) m.box(x + u - .20, x + u + .20, y, y + height - .20, z - .20, z + .20, charcoal);
  m.box(x - w / 2, x + w / 2, y + bottom, y + height, z - .33, z + .33, charcoal);
  m.box(x - w * .44, x + w * .44, y + bottom + .30, y + height - .36, z + .34, z + .40, 0x454a4c);
  m.box(x - w / 2, x + w / 2, y + height - .21, y + height, z + .34, z + .40, 0x9e544e);
  return m.mesh('Stadium stands, lights, scoreboard and goalposts');
}

export function buildCivicSurfaces(world) {
  const group = new THREE.Group();
  group.name = 'Chillicothe civic landmarks';
  if (!hasChillicotheCivicMap(world.course)) return group;
  const survey = CIVIC_MAP.northStadium;
  const { field, track } = survey;
  const stadium = new THREE.Group();
  stadium.name = 'Jerry Litton Memorial Stadium';
  stadium.add(paintField(world, field), paintTrack(world, track), stadiumFurniture(world, survey));
  const diamond = mesher(world);
  diamond.polygon(CIVIC_MAP.simpsonDiamond.infield, .075, 0xae8f66);
  const infield = diamond.mesh('Simpson Park softball infield');
  infield.material.transparent = true;
  infield.material.opacity = .55;
  infield.material.depthWrite = false;
  infield.renderOrder = 1;
  group.add(stadium, infield);
  return group;
}
