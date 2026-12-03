// Public landmark meshes. No changes to course geometry, routings or roads.
import * as THREE from 'three';
import { CIVIC_MAP } from './civic-data.js';
import { hasChillicotheCivicMap, localPoint, trackLoop } from './civic-geometry.js';
import { addShrubs } from './clubhouse-grounds.js';
import { YARD } from './config.js';
import { entranceRailSegments, RAIL_WIDTH } from './green-hills-frontage.js';
import { buildingMaterial, GeoBuffer, MAT } from './houses.js';
import { isHighSchoolCampus } from './high-school-campus.js';
import { buildSimpsonSoftball } from './simpson-softball.js';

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

  function rect(frame, x0, x1, z0, z1, y, c, alpha, surface = null) {
    const w = Math.ceil((x1 - x0) / 2.2);
    const h = Math.ceil((z1 - z0) / 2.2);
    const p = (i, j) => {
      const u = x0 + (x1 - x0) * i / w;
      const v = z0 + (z1 - z0) * j / h;
      const [x, z] = localPoint(frame, u, v);
      return surface ? [x, surface(u, v) + y, z] : elev([x, z], y);
    };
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

  function polygon(poly, lift, c, subdivisions = 3) {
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
    for (const [i, j, k] of faces) subdivide(poly[i], poly[j], poly[k], subdivisions);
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

  function beam(a, b, width, bottom, top, color) {
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const half = width / (2 * Math.hypot(dx, dz));
    const left = [dz * half, -dx * half];
    const edge = (base, side) => [base[0] + left[0] * side, base[1] + left[1] * side];
    const [al, ar, bl, br] = [edge(a, 1), edge(a, -1), edge(b, 1), edge(b, -1)];
    const [A, B, C, D] = [al, bl, br, ar].map(p => elev(p, top));
    const [u, v, w, x] = [al, bl, br, ar].map(p => elev(p, bottom));
    quad(A, D, C, B, color);
    quad(u, A, B, v, color);
    quad(v, B, C, w, color);
    quad(w, C, D, x, color);
    quad(x, D, A, u, color);
    quad(x, w, v, u, color);
  }

  function mesh(name, concrete = false) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    if (concrete) {
      const count = positions.length / 3;
      const uv = new Float32Array(count * 2);
      const rgb = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        uv[2 * i] = positions[3 * i];
        uv[2 * i + 1] = positions[3 * i + 2];
        rgb.set(colors.slice(4 * i, 4 * i + 3), 3 * i);
      }
      g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      g.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
      g.setAttribute('aMat', new THREE.BufferAttribute(new Float32Array(count).fill(MAT.CONCRETE), 1));
      g.setAttribute('aCell', new THREE.BufferAttribute(new Float32Array(count), 1));
    } else {
      g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4));
    }
    g.computeVertexNormals();
    g.computeBoundingSphere();
    const result = new THREE.Mesh(g, concrete ? buildingMaterial() : material());
    result.name = name;
    return result;
  }
  return { rect, annulus, polygon, box, beam, quad, mesh };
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

function dannerPark(world, survey) {
  const park = new THREE.Group();
  park.name = 'Danner Park ballfields and courts';
  const fixtures = mesher(world);
  const play = mesher(world);
  const wire = [];

  function fence(pts, height, home) {
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const pieces = Math.max(1, Math.ceil(length / 3.25));
      let previousPoint = null;
      for (let j = 0; j <= pieces; j++) {
        const t = j / pieces;
        const x = a[0] + (b[0] - a[0]) * t;
        const z = a[1] + (b[1] - a[1]) * t;
        const y = world.heightAt(x, z);
        const h = home && Math.hypot(x - home[0], z - home[1]) < 12 ? 4.5 : height;
        if (j < pieces) fixtures.box(x - .035, x + .035, y, y + h + .06, z - .035, z + .035, 0x626f66);
        const point = [x, y, z, y + h];
        if (previousPoint) {
          const [px, py, pz, top] = previousPoint;
          wire.push(px, py + .12, pz, x, y + .12, z, px, top, pz, x, y + h, z,
            px, py + .58 * (top - py), pz, x, y + .58 * h, z);
        }
        previousPoint = point;
      }
    }
  }

  function line(a, b, width, height, color) {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const frame = { center: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2],
      skew: Math.atan2(b[0] - a[0], b[1] - a[1]) };
    play.rect(frame, -width / 2, width / 2, -length / 2, length / 2, height, color);
  }

  for (const diamond of survey.diamonds) {
    const { outline, home, center, baselines, lights } = diamond;
    fence(outline, 1.9, home);
    for (const end of baselines) line(home, end, .09, .065, PAINT);
    for (const [x, z, height] of lights) {
      const y = world.heightAt(x, z);
      const top = y + height;
      const dir = x < center[0] ? 1 : -1;
      fixtures.box(x - .24, x + .24, y, y + .44, z - .24, z + .24, 0xaaa69a);
      fixtures.box(x - .125, x + .125, y + .44, top - .13, z - .125, z + .125, 0x778286);
      for (const row of [top - .86, top - .18]) {
        fixtures.box(x - .16, x + .16, row - .04, row + .04, z - 1.26, z + 1.26, 0x775f51);
        for (const u of [-.91, -.30, .30, .91]) {
          fixtures.box(x + Math.min(dir * .02, dir * .28), x + Math.max(dir * .02, dir * .28),
            row - .14, row + .15, z + u - .19, z + u + .19, 0xd5d8d4);
        }
      }
    }
  }

  for (const apron of survey.courtAprons ?? []) {
    play.polygon(apron, .048, 0x416354, 3);
    fence(apron, 3);
  }
  for (const outline of survey.courts) {
    const center = outline.reduce(([x, z], p) => [x + p[0] / outline.length, z + p[1] / outline.length], [0, 0]);
    const a = outline[0];
    const b = Math.hypot(outline[1][0] - a[0], outline[1][1] - a[1]) > 16 ? outline[1] : outline.at(-1);
    const frame = { center, skew: Math.atan2(b[0] - a[0], b[1] - a[1]) };
    const w = 5.485;
    const l = 11.885;
    const singles = 4.115;
    const surveyed = (u, v) => world.heightAt(...localPoint(frame, u, v));
    const across = (surveyed(w, 0) - surveyed(-w, 0)) / (2 * w);
    const along = (surveyed(0, l) - surveyed(0, -l)) / (2 * l);
    // Match the fall of the court and keep the white paint on the same plane as the slab.
    let base = -Infinity;
    for (const u of [-w, 0, w]) for (const v of [-l, -l / 2, 0, l / 2, l]) {
      base = Math.max(base, surveyed(u, v) - u * across - v * along);
    }
    const plane = (u, v) => base + u * across + v * along;
    const stroke = (u0, u1, v0, v1) => play.rect(frame, u0, u1, v0, v1, .095, PAINT, 1, plane);
    play.rect(frame, -w - .12, w + .12, -l - .12, l + .12, .065, 0x557a61, 1, plane);
    for (const u of [-w, -singles, singles, w]) stroke(u - .025, u + .025, -l, l);
    for (const v of [-l, -6.4, 6.4, l]) {
      const half = Math.abs(v) < 10 ? singles : w;
      stroke(-half, half, v - .025, v + .025);
    }
    stroke(-.025, .025, -6.4, 6.4);
    const [ax, az] = localPoint(frame, -6.25, 0);
    const [bx, bz] = localPoint(frame, 6.25, 0);
    const ay = plane(-6.25, 0);
    const by = plane(6.25, 0);
    fixtures.box(ax - .038, ax + .038, ay, ay + 1.06, az - .038, az + .038, 0x4c5654);
    fixtures.box(bx - .038, bx + .038, by, by + 1.06, bz - .038, bz + .038, 0x4c5654);
    wire.push(ax, ay + 1.05, az, center[0], plane(0, 0) + .91, center[1],
      center[0], plane(0, 0) + .91, center[1], bx, by + 1.05, bz);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(wire, 3));
  geometry.computeBoundingSphere();
  const rails = new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({ color: 0x5b6b63 }));
  rails.name = 'Danner Park fence rails and court nets';
  park.add(play.mesh('Danner field and court paint'), fixtures.mesh('Danner Park lights and posts'), rails);
  return park;
}

function paintSchoolForecourt(world) {
  const m = mesher(world);
  // Pale concrete around the grass island in the district's 2024 resurfacing photo.
  const corners = [
    [-110, -1392], [-99, -1397], [-92, -1383], [-88, -1378], [-83, -1378],
    [-79, -1381], [-79, -1396], [-69, -1396], [-69, -1378], [-73, -1368],
    [-80, -1363], [-89, -1363], [-97, -1367], [-103, -1378],
  ];
  const paving = corners.flatMap(([x, z], i) => {
    const [nextX, nextZ] = corners[(i + 1) % corners.length];
    return [.18, .82].map(t => [x + (nextX - x) * t, z + (nextZ - z) * t]);
  });
  m.polygon(paving, .08, 0xd0c8b9);
  for (const [x, z, height] of [[-85.2, -1384, 10.5], [-88.2, -1385.3, 9.2]]) {
    const y = world.heightAt(x, z);
    m.box(x - .07, x + .07, y, y + height, z - .07, z + .07, 0x999b99);
    m.box(x - .34, x + .34, y - .06, y + .15, z - .34, z + .34, 0xbcb2a3);
  }
  return m.mesh('Chillicothe High School forecourt', true);
}

function greenHillsFrontage(world, { island, markings, shrubs }) {
  const m = mesher(world);
  const white = 0xe7e3d5;
  const post = (x, z) => {
    const y = world.heightAt(x, z);
    const half = RAIL_WIDTH / 2;
    m.box(x - half, x + half, y - .08, y + 1.09, z - half, z + half, white);
  };
  for (const { ax, az, bx, bz, dx, dz, length, end } of entranceRailSegments(world.course)) {
    const bays = Math.ceil(length / 2.75);
    for (let i = 0; i < bays; i++) {
      const a = [ax + dx * i / bays, az + dz * i / bays];
      const b = [ax + dx * (i + 1) / bays, az + dz * (i + 1) / bays];
      post(...a);
      m.beam(a, b, .085, .40, .52, white);
      m.beam(a, b, .085, .81, .93, white);
    }
    if (end) post(bx, bz);
  }
  for (const [a, b] of markings) {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const frame = { center: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2],
      skew: Math.atan2(b[0] - a[0], b[1] - a[1]) };
    m.rect(frame, -.053, .053, -length / 2, length / 2, .065, 0xd9d6c7);
  }
  m.polygon(island, .04, 0x817258);
  for (const [i, a] of island.entries()) {
    m.beam(a, island[(i + 1) % island.length], .17, -.03, .13, 0xb4ab9b);
  }
  const entrance = new THREE.Group();
  entrance.name = 'Green Hills Mohawk Road entrance';
  entrance.add(m.mesh('Green Hills entrance rails, parking lines and island curb'));
  if (shrubs?.length) {
    const planting = new GeoBuffer();
    addShrubs(planting, world, true, shrubs);
    const plants = new THREE.Mesh(planting.toGeometry(), buildingMaterial());
    plants.name = 'Green Hills turnaround planting';
    entrance.add(plants);
  }
  return entrance;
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
  const softball = buildSimpsonSoftball(world, mesher);
  softball.add(infield);
  const court = mesher(world);
  court.polygon(CIVIC_MAP.estatesCourt, .058, 0xaba69b, 4);
  group.add(stadium, softball, court.mesh('Chillicothe Estates concrete parking court', true));
  if (world.course.buildings?.some(isHighSchoolCampus)) group.add(paintSchoolForecourt(world));
  if (world.course.dannerPark) group.add(dannerPark(world, world.course.dannerPark));
  if (world.course.greenHillsFrontage) group.add(greenHillsFrontage(world, world.course.greenHillsFrontage));
  return group;
}
