import * as THREE from 'three';
import { ATMOSPHERE_GLSL, NOISE_GLSL, SKY, sunDirection } from './terrain.js';

// Chillicothe "CHILLICOTHE" white steel water tower (Calhoun St). Original procedural
// model fitted to the 2020 USGS 3DEP returns and views 2530 and 2533.
export const CALHOUN_TOWER = Object.freeze({
  center: Object.freeze([1001.98, 1576.92]),
  datum: 237.89,
  height: 47.91,
  tankRadius: 6.0,
  shellBottom: 39.8,
  shellTop: 45.3,
  bellyDepth: 4.2,
  legCount: 8,
  legBaseRadius: 8.55,
  legTopRadius: 5.9,
  legTop: 39.3,
  braceLevels: Object.freeze([9, 19, 29]),
  catwalk: 38.3,
  text: 'CHILLICOTHE',
  textFacing: Object.freeze([-1, -0.25]),
});

const WHITE = [0.93, 0.94, 0.925];
const DECK = [0.84, 0.85, 0.84];
const CONCRETE = [0.6, 0.58, 0.54];
const NAVY = [0.07, 0.1, 0.23];

export class Mesher {
  constructor() { this.pos = []; this.nrm = []; this.tint = []; }
  vert(p, n, c) {
    this.pos.push(p[0], p[1], p[2]);
    this.nrm.push(n[0], n[1], n[2]);
    this.tint.push(c[0], c[1], c[2]);
  }
  quad(a, b, c, d, na, nb, nc, nd, col) {
    this.vert(a, na, col); this.vert(b, nb, col); this.vert(c, nc, col);
    this.vert(a, na, col); this.vert(c, nc, col); this.vert(d, nd, col);
  }
  // Open or capped polygonal tube between two points.
  tube(a, b, r, sides, col, cap = false) {
    const ax = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
    const ref = Math.abs(ax.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
    const e1 = new THREE.Vector3().crossVectors(ax, ref).normalize();
    const e2 = new THREE.Vector3().crossVectors(e1, ax).normalize();
    const ring = [];
    for (let i = 0; i <= sides; i++) {
      const t = (i / sides) * Math.PI * 2;
      const n = e1.clone().multiplyScalar(Math.cos(t)).addScaledVector(e2, Math.sin(t));
      ring.push([n.x, n.y, n.z]);
    }
    const at = (o, n) => [o[0] + n[0] * r, o[1] + n[1] * r, o[2] + n[2] * r];
    for (let i = 0; i < sides; i++) {
      const n0 = ring[i], n1 = ring[i + 1];
      this.quad(at(a, n0), at(a, n1), at(b, n1), at(b, n0), n0, n1, n1, n0, col);
    }
    if (cap) {
      const up = [ax.x, ax.y, ax.z];
      for (let i = 0; i < sides; i++) {
        this.vert(b, up, col); this.vert(at(b, ring[i]), up, col); this.vert(at(b, ring[i + 1]), up, col);
      }
    }
  }
  lathe(profile, segments, cx, y0, cz, col) {
    const g = new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(r, h)), segments).toNonIndexed();
    g.computeVertexNormals();
    const p = g.attributes.position.array, n = g.attributes.normal.array;
    for (let i = 0; i < p.length; i += 3) {
      this.vert([p[i] + cx, p[i + 1] + y0, p[i + 2] + cz], [n[i], n[i + 1], n[i + 2]], col);
    }
    g.dispose();
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nrm, 3));
    g.setAttribute('tint', new THREE.Float32BufferAttribute(this.tint, 3));
    g.computeBoundingBox();
    g.computeBoundingSphere();
    return g;
  }
}

// --- Procedural stroke font (centerlines in a unit-height box, width w) ---------------
function ellipse(w, from, to, steps) {
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const t = THREE.MathUtils.degToRad(from + ((to - from) * i) / steps);
    pts.push([w / 2 + (w / 2) * Math.cos(t), 0.5 + 0.5 * Math.sin(t)]);
  }
  return pts;
}
export const GLYPHS = {
  C: { w: 0.9, strokes: [ellipse(0.9, 42, 318, 18)] },
  O: { w: 0.95, strokes: [ellipse(0.95, 0, 360, 24)] },
  H: { w: 0.85, strokes: [[[0, 0], [0, 1]], [[0.85, 0], [0.85, 1]], [[0, 0.5], [0.85, 0.5]]] },
  I: { w: 0, strokes: [[[0, 0], [0, 1]]] },
  L: { w: 0.72, strokes: [[[0, 1], [0, 0], [0.72, 0]]] },
  T: { w: 0.9, strokes: [[[0, 1], [0.9, 1]], [[0.45, 1], [0.45, 0]]] },
  E: { w: 0.72, strokes: [[[0.72, 1], [0, 1], [0, 0], [0.72, 0]], [[0, 0.5], [0.6, 0.5]]] },
  N: { w: 0.85, strokes: [[[0, 0], [0, 1]], [[0, 1], [0.85, 0]], [[0.85, 0], [0.85, 1]]] },
  M: { w: 1, strokes: [[[0, 0], [0, 1], [0.5, 0.3], [1, 1], [1, 0]]] },
  F: { w: 0.7, strokes: [[[0.7, 1], [0, 1], [0, 0]], [[0, 0.5], [0.58, 0.5]]] },
  U: { w: 0.85, strokes: [[[0, 1], [0, 0.4], [0.08, 0.16], [0.24, 0.03], [0.425, 0], [0.61, 0.03], [0.77, 0.16], [0.85, 0.4], [0.85, 1]]] },
  Y: { w: 0.9, strokes: [[[0, 1], [0.45, 0.48], [0.9, 1]], [[0.45, 0.48], [0.45, 0]]] },
  ' ': { w: 0.5, strokes: [] },
  // Small letters, for the one line on a tank that has them.
  o: { w: 0.62, strokes: [[[0.31, 0], [0.09, 0.09], [0, 0.31], [0.09, 0.53], [0.31, 0.62], [0.53, 0.53], [0.62, 0.31], [0.53, 0.09], [0.31, 0]]] },
  u: { w: 0.55, strokes: [[[0, 0.62], [0, 0.18], [0.14, 0], [0.34, 0], [0.55, 0.18]], [[0.55, 0.62], [0.55, 0]]] },
  r: { w: 0.36, strokes: [[[0, 0], [0, 0.62]], [[0, 0.4], [0.16, 0.6], [0.36, 0.6]]] },
  m: { w: 0.9, strokes: [[[0, 0], [0, 0.62]], [[0, 0.42], [0.16, 0.62], [0.36, 0.6], [0.45, 0.42], [0.45, 0]], [[0.45, 0.42], [0.61, 0.62], [0.81, 0.6], [0.9, 0.42], [0.9, 0]]] },
  n: { w: 0.55, strokes: [[[0, 0], [0, 0.62]], [[0, 0.42], [0.18, 0.62], [0.42, 0.6], [0.55, 0.42], [0.55, 0]]] },
  i: { w: 0, strokes: [[[0, 0], [0, 0.62]], [[0, 0.84], [0, 0.88]]] },
  t: { w: 0.4, strokes: [[[0.18, 0.88], [0.18, 0.12], [0.28, 0], [0.4, 0.02]], [[0, 0.62], [0.4, 0.62]]] },
  y: { w: 0.55, strokes: [[[0, 0.62], [0.28, 0.02]], [[0.55, 0.62], [0.2, -0.26], [0.04, -0.28]]] },
  w: { w: 0.85, strokes: [[[0, 0.62], [0.2, 0], [0.425, 0.58], [0.65, 0], [0.85, 0.62]]] },
  e: { w: 0.58, strokes: [[[0.02, 0.33], [0.58, 0.33], [0.5, 0.54], [0.3, 0.62], [0.09, 0.53], [0, 0.31], [0.09, 0.09], [0.31, 0], [0.54, 0.09]]] },
  d: { w: 0.58, strokes: [[[0.58, 1], [0.58, 0]], [[0.58, 0.31], [0.49, 0.53], [0.29, 0.62], [0.08, 0.53], [0, 0.31], [0.08, 0.09], [0.29, 0], [0.49, 0.09], [0.58, 0.31]]] },
  l: { w: 0, strokes: [[[0, 0], [0, 1]]] },
  R: { w: 0.78, strokes: [[[0, 0], [0, 1], [0.5, 1], [0.72, 0.9], [0.78, 0.76], [0.72, 0.6], [0.5, 0.5], [0, 0.5]], [[0.42, 0.5], [0.78, 0]]] },
  S: { w: 0.78, strokes: [[[0.76, 0.82], [0.62, 0.96], [0.39, 1], [0.14, 0.95], [0.02, 0.77], [0.12, 0.6], [0.39, 0.5], [0.66, 0.4], [0.77, 0.23], [0.64, 0.05], [0.39, 0], [0.14, 0.04], [0, 0.19]]] },
};

const TEXT = { height: 2.1, xScale: 1.15, stroke: 0.3, gap: 0.36, radius: 6.06, centre: 42.55 };

function textLayout(text, TEXT) {
  let u = 0;
  const glyphs = [];
  for (const ch of text) {
    const glyph = GLYPHS[ch];
    const w = glyph.w * TEXT.xScale;
    glyphs.push({ ch, glyph, u0: u + TEXT.stroke / 2, width: w });
    u += w + TEXT.stroke + TEXT.gap;
  }
  const length = u - TEXT.gap;
  for (const g of glyphs) g.u0 -= length / 2;
  return { glyphs, length };
}

/** Letters wrapped round a tank; `radiusAt(height)` follows a bowl whose wall is not upright. */
export function addLettering(mesher, text, cx, cz, datum, facingAngle, side, letters, spec = TEXT) {
  const TEXT = spec, { glyphs } = textLayout(text, TEXT);
  const R = TEXT.radius, hw = TEXT.stroke / 2, base = datum + TEXT.centre - TEXT.height / 2;
  const map = (u, v) => {
    const a = facingAngle - u / R, r = TEXT.radiusAt ? TEXT.radiusAt(base + v - datum) : R;
    return [cx + r * Math.cos(a), base + v, cz + r * Math.sin(a)];
  };
  const normalAt = (u) => {
    const a = facingAngle - u / R;
    return [Math.cos(a), 0, Math.sin(a)];
  };
  glyphs.forEach((g, index) => {
    for (const stroke of g.glyph.strokes) {
      for (let s = 0; s < stroke.length - 1; s++) {
        let [u0, v0] = [g.u0 + stroke[s][0] * TEXT.xScale, stroke[s][1] * TEXT.height];
        let [u1, v1] = [g.u0 + stroke[s + 1][0] * TEXT.xScale, stroke[s + 1][1] * TEXT.height];
        const len = Math.hypot(u1 - u0, v1 - v0);
        if (len < 1e-6) continue;
        const du = (u1 - u0) / len, dv = (v1 - v0) / len;
        // Square caps keep corners closed; extend each segment by half the stroke.
        u0 -= du * hw; v0 -= dv * hw; u1 += du * hw; v1 += dv * hw;
        const pu = -dv * hw, pv = du * hw;
        const pieces = Math.max(1, Math.ceil(Math.abs(u1 - u0) / 0.3));
        for (let i = 0; i < pieces; i++) {
          const ta = i / pieces, tb = (i + 1) / pieces;
          const ua = u0 + (u1 - u0) * ta, va = v0 + (v1 - v0) * ta;
          const ub = u0 + (u1 - u0) * tb, vb = v0 + (v1 - v0) * tb;
          const na = normalAt(ua), nb = normalAt(ub);
          mesher.quad(map(ua - pu, va - pv), map(ub - pu, vb - pv), map(ub + pu, vb + pv), map(ua + pu, va + pv),
            na, nb, nb, na, TEXT.ink ?? NAVY);
        }
      }
    }
    const mid = g.u0 + g.width / 2;
    letters.push({ ch: g.ch, side, index, position: map(mid, TEXT.height / 2), normal: normalAt(mid) });
  });
}

export function towerMaterial(lighting, lettering, site = CALHOUN_TOWER) {
  const material = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    polygonOffset: lettering,
    polygonOffsetFactor: lettering ? -2 : 0,
    polygonOffsetUnits: lettering ? -2 : 0,
    uniforms: {
      uDatum: { value: site.datum },
      uCenter: { value: new THREE.Vector2(...site.center) },
      uSun: { value: sunDirection() },
      uFog: lighting?.ambient?.uFogColor ?? { value: SKY.fog },
      uOutdoorTint: lighting?.ambient?.uOutdoorTint ?? { value: new THREE.Color(1, 1, 1) },
      uFogDensity: lighting?.ambient?.uFogDensity ?? { value: SKY.fogDensity },
    },
    vertexShader: /* glsl */ `
      attribute vec3 tint;
      varying vec3 vWorld, vNormal, vTint;
      void main() {
        vWorld = position;
        vNormal = normal;
        vTint = tint;
        gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSun, uFog, uOutdoorTint;
      uniform vec2 uCenter;
      uniform float uDatum, uFogDensity;
      varying vec3 vWorld, vNormal, vTint;
      ${ATMOSPHERE_GLSL}
      ${NOISE_GLSL}
      float weld(float y, float level) {
        float pixel = max(fwidth(y), 0.001);
        return (1.0 - smoothstep(0.018, 0.018 + pixel, abs(y - level)))
          * (1.0 - smoothstep(0.048, 0.20, pixel));
      }
      void main() {
        float y = vWorld.y - uDatum;
        vec3 normal = normalize(vNormal);
        if (!gl_FrontFacing) normal = -normal;
        vec3 toEye = cameraPosition - vWorld;
        vec3 eyeDir = normalize(toEye);
        float sky = 0.5 + 0.5 * normal.y;
        float diffuse = max(dot(normal, uSun), 0.0);
        float specular = pow(max(dot(normal, normalize(uSun + eyeDir)), 0.0), 30.0);
        vec2 rel = vWorld.xz - uCenter;
        float onTank = step(35.5, y) * step(length(rel), 6.2);
        float seams = onTank * (weld(y, 39.8) + weld(y, 42.55) + weld(y, 45.3));
        // Faint vertical rain streaks below the rim and grime near the footings.
        float around = atan(rel.y, rel.x) * 9.5;
        float streak = onTank * smoothstep(0.55, 0.9, vnoise(vec2(around, y * 0.22)))
          * smoothstep(36.0, 44.5, y);
        float grime = (1.0 - smoothstep(0.1, 2.4, y)) * vnoise(vWorld.xz * 1.45 + vec2(0.19, 0.37) * y);
        float speckle = vnoise(vWorld.xz * 3.1 + y * 0.7);
        vec3 light = mix(vec3(0.49, 0.49, 0.47), vec3(0.63, 0.70, 0.80), sky);
        light += vec3(0.38, 0.35, 0.31) * diffuse;
        vec3 col = vTint * light * (1.0 - 0.06 * seams - 0.07 * streak - 0.12 * grime - 0.025 * speckle);
        col += vec3(0.09, 0.087, 0.077) * specular;
        col *= uOutdoorTint;
        vec3 haze = aerialHaze(length(toEye), cameraPosition.y, vWorld.y, uFogDensity);
        gl_FragColor = vec4(mix(col, uFog, haze), 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
  return material;
}

export function legPoint(k, h, bottomY) {
  const T = CALHOUN_TOWER;
  const a = (k / T.legCount) * Math.PI * 2 + Math.PI / T.legCount;
  const r = T.legBaseRadius + (T.legTopRadius - T.legBaseRadius) * (h / T.legTop);
  const y = h <= 0 && bottomY !== undefined ? bottomY : T.datum + h;
  return [T.center[0] + r * Math.cos(a), y, T.center[1] + r * Math.sin(a)];
}

export function buildCalhounTower(world, lighting) {
  const T = CALHOUN_TOWER;
  const [cx, cz] = T.center;
  const ground = (x, z) => {
    const h = world?.heightAt?.(x, z);
    return Number.isFinite(h) ? h : T.datum;
  };
  const steel = new Mesher();

  // Tank: rounded underbelly, cylindrical shell, rim lip, low conical roof and finial.
  const profile = [];
  for (let i = 0; i <= 10; i++) {
    const t = (i / 10) * (Math.PI / 2);
    profile.push([T.tankRadius * Math.sin(t), T.shellBottom - T.bellyDepth * Math.cos(t)]);
  }
  profile.push([T.tankRadius, T.shellTop], [6.12, T.shellTop], [6.12, 45.46], [5.96, 45.5],
    [3.4, 46.55], [0.5, 47.6], [0.24, 47.62], [0.24, T.height], [0, T.height]);
  steel.lathe(profile, 48, cx, T.datum, cz, WHITE);

  // Catwalk deck and handrail.
  steel.lathe([[5.45, T.catwalk - 0.12], [6.95, T.catwalk - 0.12], [6.95, T.catwalk], [5.45, T.catwalk]], 48,
    cx, T.datum, cz, DECK);
  const railY = T.datum + T.catwalk + 1.05;
  const railSides = 32;
  for (let i = 0; i < railSides; i++) {
    const a0 = (i / railSides) * Math.PI * 2, a1 = ((i + 1) / railSides) * Math.PI * 2;
    const p0 = [cx + 6.88 * Math.cos(a0), railY, cz + 6.88 * Math.sin(a0)];
    const p1 = [cx + 6.88 * Math.cos(a1), railY, cz + 6.88 * Math.sin(a1)];
    steel.tube(p0, p1, 0.045, 4, WHITE);
    steel.tube([p0[0], T.datum + T.catwalk, p0[2]], p0, 0.035, 4, WHITE);
  }

  // Central riser column into the underbelly.
  const cBase = Math.min(ground(cx, cz), T.datum) - 0.3;
  steel.tube([cx, cBase, cz], [cx, T.datum + T.shellBottom - T.bellyDepth + 0.6, cz], 0.95, 16, WHITE);
  steel.tube([cx, cBase, cz], [cx, cBase + 0.75, cz], 1.35, 12, CONCRETE, true);

  // Eight tapered legs on footings, horizontal braces, X-trusses and radial struts.
  const levels = [0, ...T.braceLevels, T.catwalk];
  for (let k = 0; k < T.legCount; k++) {
    const foot = legPoint(k, 0);
    const footY = Math.min(ground(foot[0], foot[2]), T.datum) - 0.25;
    steel.tube([foot[0], footY - 0.3, foot[2]], [foot[0], footY + 0.75, foot[2]], 0.62, 4, CONCRETE, true);
    steel.tube(legPoint(k, 0, footY), legPoint(k, T.legTop), 0.27, 8, WHITE);
    const next = (k + 1) % T.legCount;
    for (const h of T.braceLevels) {
      steel.tube(legPoint(k, h), legPoint(next, h), 0.1, 5, WHITE);
      const p = legPoint(k, h);
      steel.tube(p, [cx, p[1], cz], 0.07, 4, WHITE);
    }
    for (let l = 0; l < levels.length - 1; l++) {
      const lo = levels[l] + (l === 0 ? 0.9 : 0), hi = levels[l + 1];
      steel.tube(legPoint(k, lo), legPoint(next, hi), 0.05, 4, WHITE);
      steel.tube(legPoint(next, lo), legPoint(k, hi), 0.05, 4, WHITE);
    }
  }

  // Dark navy CHILLICOTHE on the WNW face and the opposite face.
  const letters = [];
  const text = new Mesher();
  const facing = Math.atan2(T.textFacing[1], T.textFacing[0]);
  addLettering(text, T.text, cx, cz, T.datum, facing, 0, letters);
  addLettering(text, T.text, cx, cz, T.datum, facing + Math.PI, 1, letters);

  const group = new THREE.Group();
  group.name = 'calhoun-tower';
  const steelMesh = new THREE.Mesh(steel.geometry(), towerMaterial(lighting, false));
  steelMesh.name = 'calhoun-tower-steel';
  const textGeometry = text.geometry();
  textGeometry.userData.letters = letters;
  const textMesh = new THREE.Mesh(textGeometry, towerMaterial(lighting, true));
  textMesh.name = 'calhoun-tower-lettering';
  textMesh.renderOrder = 1;
  group.add(steelMesh, textMesh);
  group.userData.letters = letters;
  return group;
}
