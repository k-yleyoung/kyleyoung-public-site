import * as THREE from 'three';
import { COUNTRY_CLUB, GREEN_HILLS_COURSE } from './golf-courses.js';
import { CUP_RADIUS } from './physics.js';
import { countryClubPracticeGreen } from './golf-practice.js';
import { buildPracticeScenery } from './course-practice-view.js';
import { buildCourseShadows } from './course-shadows.js';
import { buildTeeBoards, teeMarkerPaint } from './tee-boards.js';

const FLAG_HEIGHT = 2.2;
const FLAG_WIDTH = 0.60;

/** Per-course pin dressing, from the club reference photos (painted as original stylized art). */
export const PIN_STYLES = Object.freeze({
  [COUNTRY_CLUB]: { pole: 0xe3c22c, cloth: 'club' },
  [GREEN_HILLS_COURSE]: { pole: 0xf1f0ea, cloth: 'checks' },
});

function flagstick() {
  // White base paint is tinted per course by instance colour; ferrules stay darker metal.
  const pole = new THREE.CylinderGeometry(0.011, 0.012, FLAG_HEIGHT, 8, 12).translate(0, FLAG_HEIGHT / 2, 0).toNonIndexed();
  const colors = new Float32Array(pole.attributes.position.count * 3);
  for (let i = 0; i < pole.attributes.position.count; i += 3) {
    const p = pole.attributes.position;
    const y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3;
    const tone = y < 0.06 ? 0.42 : y > FLAG_HEIGHT - 0.04 ? 0.78 : 1;
    colors.fill(tone, i * 3, i * 3 + 9);
  }
  pole.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return pole;
}

const YELLOW = [238, 204, 46], TEAL = [26, 96, 78], INK = [24, 25, 28], WHITE = [246, 245, 238], CREAM = [236, 229, 206];

/** Country Club: yellow field, teal sleeve and piping, round script crest. Variant 1 adds a back-nine bar. */
export function clubClothPixel(u, v, variant) {
  if (u < 0.07 || u > 0.95 || v < 0.045 || v > 0.955) return TEAL;
  const dx = (u - 0.53) * 1.5, dy = v - 0.54;
  const d = Math.hypot(dx, dy) / 0.33;
  if ((d > 0.86 && d < 0.95) || (d > 0.63 && d < 0.68)) return TEAL;
  const angle = Math.atan2(dy, dx);
  if (d >= 0.68 && d <= 0.86 && Math.sin(angle * 23) > 0.35 && angle > -2.4 && angle < 2.9) return TEAL; // lettering ticks
  const swirl = Math.abs(d - 0.36 - 0.06 * Math.sin(angle * 2)) < 0.06 && Math.cos(angle) < 0.55; // script "C"
  if (swirl || Math.hypot(dx - 0.03, dy + 0.02) < 0.028) return TEAL;
  if (variant && u > 0.83 && u < 0.885) return TEAL;
  return YELLOW;
}

/** Green Hills: 4x3 black/white checks, black sleeve and hem, framed cream centre panel with swoosh + pin mark. */
export function checkClothPixel(u, v, variant) {
  if (u < 0.07 || u > 0.955 || v < 0.05 || v > 0.95) return INK;
  const pu = (u - 0.07) / 0.885, pv = (v - 0.05) / 0.9;
  const inPanel = pu > 0.22 && pu < 0.86 && pv > 0.3 && pv < 0.7;
  if (inPanel) {
    if (pu < 0.235 || pu > 0.845 || pv < 0.32 || pv > 0.68) return INK;
    const wave = 0.47 + 0.1 * Math.sin((pu - 0.27) * 11);
    if (pu < 0.6 && Math.abs(pv - wave) < 0.026) return INK; // swoosh
    if (Math.abs(pu - 0.47) < 0.011 && pv > 0.47 && pv < 0.64) return INK; // pin
    if (pu > 0.47 && pu < 0.53 && pv > 0.58 && pv < 0.64 && (pv - 0.58) > (pu - 0.47) * 0.4) return INK; // pennant
    if (pu > 0.6 && pu < 0.81 && pv > 0.44 && pv < 0.54 && (Math.floor(pu * 90) % 3) && pv < 0.52) return INK; // wordmark bar
    return CREAM;
  }
  const dark = (Math.floor(pu * 4) + Math.floor(pv * 3)) % 2 === (variant ? 1 : 0);
  return dark ? INK : WHITE;
}

function clothTexture() {
  // Atlas: columns = course (club, checks), rows = pin variant.
  const panel = 96, height = 72, edge = 0.0625;
  const pixels = new Uint8Array(panel * 2 * height * 2 * 4);
  for (let y = 0; y < height * 2; y++) for (let x = 0; x < panel * 2; x++) {
    const u = THREE.MathUtils.clamp((x % panel / (panel - 1) - edge) / (1 - 2 * edge), 0, 0.9999);
    const v = THREE.MathUtils.clamp((y % height / (height - 1) - edge) / (1 - 2 * edge), 0, 0.9999);
    const variant = y >= height ? 1 : 0;
    const pigment = x < panel ? clubClothPixel(u, v, variant) : checkClothPixel(u, v, variant);
    const sleeve = u < 0.065;
    const stitchLine = u > 0.961 || v < 0.026 || v > 0.974 || (u > 0.072 && u < 0.082);
    const stitch = (x + 3 * y) % 6 < 2 && stitchLine;
    const weave = ((x & 1) - (y & 1)) * 0.019;
    const tone = 1 + weave - (sleeve ? 0.14 : 0);
    const at = (y * panel * 2 + x) * 4;
    for (let c = 0; c < 3; c++) {
      const base = pigment[c] * tone;
      pixels[at + c] = Math.min(255, Math.round(stitch ? base * 0.8 + 52 : base));
    }
    pixels[at + 3] = 255;
  }
  const texture = new THREE.DataTexture(pixels, panel * 2, height * 2);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = true;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.needsUpdate = true;
  return texture;
}

function clothMaterial(uniforms) {
  const material = new THREE.MeshLambertMaterial({ map: clothTexture(), side: THREE.DoubleSide });
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', /* glsl */ `
        #include <common>
        attribute float aPinPattern;
        attribute float aFlagStyle;
        uniform vec2 uClothDirection;
        uniform float uClothFill, uClothTime;
        vec3 windFrame(vec3 local) {
          return vec3(local.x * uClothDirection.x - local.z * uClothDirection.y,
            local.y, local.x * uClothDirection.y + local.z * uClothDirection.x);
        }
      `)
      .replace('#include <uv_vertex>', /* glsl */ `
        #include <uv_vertex>
        vMapUv = vec2((aFlagStyle + 0.0625 + vMapUv.x * 0.875) * 0.5, (aPinPattern + 0.0625 + vMapUv.y * 0.875) * 0.5);
      `)
      .replace('#include <beginnormal_vertex>', /* glsl */ `
        #include <beginnormal_vertex>
        float u = uv.x, v = uv.y;
        float fill = uClothFill;
        float width = ${FLAG_WIDTH.toFixed(2)} * mix(0.49, 1.0, fill);
        float droop = mix(0.27, 0.032, fill);
        float seed = instanceMatrix[3].x * 0.23 + instanceMatrix[3].z * 0.035;
        float travel = uClothTime * mix(1.7, 6.2, fill);
        float longWave = 8.2 * u + 0.78 * v - travel + seed;
        float shortWave = 18.3 * u - 1.27 * v - 1.42 * travel + 0.37 * seed;
        float longAmp = mix(0.018, 0.057, fill), shortAmp = 0.012 * fill;
        float billow = longAmp * sin(longWave) + shortAmp * sin(shortWave);
        float l = longAmp * cos(longWave), s = shortAmp * cos(shortWave);
        float dzdu = 2.0 * u * billow + u * u * (8.2 * l + 18.3 * s);
        float dzdv = u * u * (0.78 * l - 1.27 * s);
        objectNormal = normalize(windFrame(cross(vec3(width, -2.0 * droop * u, dzdu), vec3(0.0, 0.40, dzdv))));
        vec3 clothVertex = windFrame(vec3(width * u, 1.78 + 0.40 * v - droop * u * u, u * u * billow));
      `)
      .replace('#include <begin_vertex>', 'vec3 transformed = clothVertex;');
  };
  return material;
}

function cupMaterial(night) {
  return new THREE.ShaderMaterial({
    uniforms: { uNight: night, uCupRadius: { value: CUP_RADIUS } },
    vertexShader: /* glsl */ `
      varying vec2 vOpening;
      varying vec3 vEye;
      void main() {
        mat4 frame = modelMatrix * instanceMatrix;
        vec4 point = frame * vec4(position, 1.0);
        vec3 toEye = cameraPosition - point.xyz;
        vOpening = position.xz;
        vEye = vec3(dot(toEye, frame[0].xyz), dot(toEye, frame[1].xyz), dot(toEye, frame[2].xyz));
        gl_Position = projectionMatrix * viewMatrix * point;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uCupRadius, uNight;
      varying vec2 vOpening;
      varying vec3 vEye;
      void main() {
        // Trace a short cylinder below the turf plane. The rim and liner stay inside
        // the physics opening even when viewed from a low putting camera.
        vec3 ray = -normalize(vEye);
        vec2 mouth = vOpening / uCupRadius;
        float down = max(0.025, -ray.y);
        float a = max(0.00001, dot(ray.xz, ray.xz));
        float b = dot(mouth, ray.xz);
        float radius2 = min(1.0, dot(mouth, mouth));
        float wallTime = (-b + sqrt(max(0.0, b * b + a * (1.0 - radius2)))) / a;
        const float depth = 1.92;
        float bottomTime = depth / down;
        vec3 colour;
        if (wallTime < bottomTime) {
          vec2 wall = mouth + wallTime * ray.xz;
          float nearRim = 1.0 - smoothstep(0.24, 0.47, wallTime * down);
          float shade = mix(0.38, 0.90, 0.5 - 0.5 * dot(wall, vec2(0.69, -0.72)));
          float below = 1.0 - smoothstep(0.36, 1.9, wallTime * down);
          vec3 liner = vec3(0.61, 0.64, 0.58) * shade * mix(0.12, 0.70, below);
          vec3 cutTurf = vec3(0.105, 0.068, 0.032) * shade;
          colour = mix(liner, cutTurf, nearRim);
        } else {
          vec2 floor = mouth + ray.xz * bottomTime;
          float ferrule = smoothstep(0.21, 0.27, length(floor));
          float channels = max(0.76, 1.0 - 0.14 * cos(atan(floor.y, floor.x) * 6.0) * smoothstep(0.32, 0.52, length(floor)));
          colour = mix(vec3(0.012, 0.014, 0.01), vec3(0.081, 0.093, 0.084) * channels, ferrule);
        }
        float turfLip = smoothstep(0.976, 1.0, radius2);
        colour = mix(colour, vec3(0.069, 0.049, 0.027), 0.84 * turfLip) * mix(1.0, 0.27, uNight);
        gl_FragColor = vec4(colour, 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
}

function teeMarker() {
  const outline = [[0, 0], [0.050, 0], [0.063, 0.008], [0.068, 0.020], [0.064, 0.048],
    [0.054, 0.071], [0.039, 0.086], [0.019, 0.094], [0, 0.096]].map(([r, y]) => new THREE.Vector2(r, y));
  const marker = new THREE.LatheGeometry(outline, 10);
  const p = marker.attributes.position;
  const tint = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    const paint = y < 0.011 ? 0.34 : 0.82 + 0.18 * Math.min(1, y / 0.06);
    tint.fill(paint, 3 * i, 3 * i + 3);
  }
  marker.setAttribute('color', new THREE.BufferAttribute(tint, 3));
  return marker;
}

function courseTees(courses, world) {
  const markers = [];
  for (const course of courses) for (const hole of course.holes) for (const tee of hole.tees) {
    const next = (tee.path ?? hole.path)[1] ?? hole.pins[0];
    const dx = next[0] - tee.pos[0], dz = next[1] - tee.pos[1];
    const l = Math.hypot(dx, dz) || 1;
    const color = new THREE.Color(teeMarkerPaint(course, tee).color);
    for (const side of [-1, 1]) {
      const x = tee.pos[0] - dz / l * 1.9 * side;
      const z = tee.pos[1] + dx / l * 1.9 * side;
      markers.push({ x, z, color, y: world.heightAt(x, z) });
    }
  }
  return markers;
}

function batch(group, name, geometry, material, count) {
  const mesh = new THREE.InstancedMesh(geometry, material, Math.max(1, count));
  mesh.count = count;
  mesh.name = name;
  group.add(mesh);
  return mesh;
}

export function buildCourseFurniture(world, weather = {}) {
  const group = new THREE.Group();
  group.name = 'golf course furniture';
  const courses = [{ id: COUNTRY_CLUB, holes: world.course.holes ?? [] }, ...(world.course.golfCourses ?? [])];
  const flags = courses.flatMap(course => course.holes.map(hole => ({ courseId: course.id, hole, position: new THREE.Vector3() })));
  const markers = courseTees(courses, world);
  const wind = { uClothDirection: { value: new THREE.Vector2(1, 0) }, uClothFill: { value: 1 / 3 }, uClothTime: { value: 0 } };
  const pole = batch(group, 'flagsticks', flagstick(), new THREE.MeshLambertMaterial({ vertexColors: true }), flags.length);
  const cloth = new THREE.PlaneGeometry(FLAG_WIDTH, 0.40, 10, 5);
  cloth.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.96, 0), 0.75);
  const patterns = new THREE.InstancedBufferAttribute(new Float32Array(flags.length), 1).setUsage(THREE.DynamicDrawUsage);
  cloth.setAttribute('aPinPattern', patterns);
  const styles = new THREE.InstancedBufferAttribute(new Float32Array(flags.map(flag =>
    PIN_STYLES[flag.courseId]?.cloth === 'checks' ? 1 : 0)), 1);
  cloth.setAttribute('aFlagStyle', styles);
  const pennants = batch(group, 'pin flags', cloth, clothMaterial(wind), flags.length);
  const poleTint = new THREE.Color();
  for (const [i, flag] of flags.entries()) pole.setColorAt(i, poleTint.setHex(PIN_STYLES[flag.courseId]?.pole ?? 0xf1f0ea));
  if (pole.instanceColor) pole.instanceColor.needsUpdate = true;
  const cups = batch(group, 'recessed cup liners', new THREE.CircleGeometry(CUP_RADIUS, 40).rotateX(-Math.PI / 2),
    cupMaterial(weather.uNight ?? { value: 0 }), flags.length);
  const tees = batch(group, 'tee markers', teeMarker(),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.65 }), markers.length);
  const boardBatch = buildTeeBoards(world, courses);
  for (const mesh of boardBatch.meshes) group.add(mesh);
  const shadows = buildCourseShadows(world, {
    markers, boards: boardBatch.boards, flagHeight: FLAG_HEIGHT, flagWidth: FLAG_WIDTH, weather, wind,
  });
  group.add(shadows.mesh);
  const eastPractice = courses.find(course => course.id === GREEN_HILLS_COURSE);
  const practiceViews = [
    ...buildPracticeScenery(world, eastPractice?.drivingRange, eastPractice?.puttingGreen),
    ...buildPracticeScenery(world, null, countryClubPracticeGreen(world)),
  ];
  for (const mesh of practiceViews) group.add(mesh);
  tees.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const up = new THREE.Vector3(0, 1, 0), n = new THREE.Vector3(), p = new THREE.Vector3(), scale = new THREE.Vector3(1, 1, 1);
  const tilt = new THREE.Quaternion(), matrix = new THREE.Matrix4();
  for (const marker of markers) {
    tilt.setFromUnitVectors(up, n.fromArray(world.normalAt(marker.x, marker.z)).normalize());
    p.set(marker.x, marker.y, marker.z).addScaledVector(n, -0.003);
    marker.matrix = new THREE.Matrix4().compose(p, tilt, scale);
  }
  const visibleTees = new Int16Array(markers.length).fill(-1);
  let teeViewX = Infinity, teeViewZ = Infinity;

  function showTees(cameraPosition) {
    let count = 0;
    let changed = false;
    for (let i = 0; i < markers.length; i++) {
      const marker = markers[i];
      // At 160 m these fixtures are subpixel. Keep slack so they stay visible between updates.
      if (cameraPosition && (marker.x - cameraPosition.x) ** 2 + (marker.z - cameraPosition.z) ** 2 > 160 ** 2) continue;
      if (visibleTees[count] !== i) {
        visibleTees[count] = i;
        tees.setMatrixAt(count, marker.matrix);
        tees.setColorAt(count, marker.color);
        changed = true;
      }
      count++;
    }
    if (changed) {
      tees.instanceMatrix.needsUpdate = true;
      tees.instanceColor.needsUpdate = true;
    }
    if (changed || count !== tees.count) {
      tees.count = count;
      if (count) tees.computeBoundingSphere();
    }
  }
  showTees();
  tees.instanceColor?.setUsage(THREE.DynamicDrawUsage);

  function setPins(loop, courseId = COUNTRY_CLUB) {
    for (const [i, flag] of flags.entries()) {
      const pattern = flag.courseId === courseId && loop === 2 ? 1 : 0;
      const [x, z] = flag.hole.pins[pattern] ?? flag.hole.pins[0];
      const y = world.heightAt(x, z);
      flag.position.set(x, y, z);
      pole.setMatrixAt(i, matrix.makeTranslation(x, y, z));
      pennants.setMatrixAt(i, matrix);
      patterns.setX(i, pattern);
      tilt.setFromUnitVectors(up, n.fromArray(world.normalAt(x, z)).normalize());
      p.set(x, y, z).addScaledVector(n, 0.009);
      cups.setMatrixAt(i, matrix.compose(p, tilt, scale));
    }
    patterns.needsUpdate = true;
    for (const mesh of [pole, pennants, cups]) {
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
    shadows.setPins(flags);
  }
  function setWind([x, z]) {
    const speed = Math.hypot(x, z);
    if (!Number.isFinite(speed)) return;
    wind.uClothFill.value = Math.min(1, speed / 4.5);
    if (speed > 0.02) wind.uClothDirection.value.set(x / speed, z / speed);
  }
  function update(time, cameraPosition) {
    wind.uClothTime.value = time;
    shadows.update(cameraPosition);
    if (cameraPosition && (cameraPosition.x - teeViewX) ** 2 + (cameraPosition.z - teeViewZ) ** 2 >= 16 ** 2) {
      teeViewX = cameraPosition.x;
      teeViewZ = cameraPosition.z;
      showTees(cameraPosition);
      const boardsNearby = boardBatch.boards.some(b => (b.x - teeViewX) ** 2 + (b.z - teeViewZ) ** 2 < 104 ** 2);
      for (const mesh of boardBatch.meshes) mesh.visible = boardsNearby;
      for (const mesh of practiceViews) {
        const { center, radius } = mesh.geometry.boundingSphere;
        const reach = radius + mesh.userData.practiceDrawDistance;
        mesh.visible = (center.x - teeViewX) ** 2 + (center.z - teeViewZ) ** 2 < reach ** 2;
      }
    }
  }
  function dispose() {
    for (const mesh of group.children) {
      mesh.geometry.dispose();
      mesh.material.map?.dispose();
      mesh.material.dispose();
      mesh.dispose?.();
    }
  }
  setPins(1);
  return { group, setPins, setWind, update, flags, dispose };
}
