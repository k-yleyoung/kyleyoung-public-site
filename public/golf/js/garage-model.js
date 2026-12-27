// Still-life preview for the garage and dealer. Use the driving meshes and the same
// trim IDs, baking their per-instance finish flags into ordinary vertex colours.
import * as THREE from 'three';
import { BIKES } from './bike-designs.js';
import { VEHICLES, vehicleTrim } from './vehicle.js';
import { CrawlerTracks } from './vehicle-crawler.js';
import { Mesher, closeWheel, vehicleGeometry, vehicleWheelMounts } from './vehicles-view.js';
import { hasSunroof } from './fleet-detail.js';
import { renderGarage } from './garage-renderer.js';
import { weldVertices } from './weld-vertices.js';

// Lamps, grilles, plates and shut lines are drawn by the driving shader from a place on the part (car-lens.js). The
// preview has standard materials only, so it looks the same places up in a small sheet of cells: plain, shut line,
// lamp, grille and plate.
const CELL = 32, PLAIN = 0, SEAM = 1, LAMP = 2, GRILLE = 3, PLATE = 4, CELLS = 8;
let sheet;
function stillSheet() {
  if (sheet) return sheet;
  const data = new Uint8Array(CELL * CELL * CELLS * 4);
  for (let cell = 0; cell < CELLS; cell++) for (let y = 0; y < CELL; y++) for (let x = 0; x < CELL; x++) {
    const u = (x + .5) / CELL * 2 - 1, v = (y + .5) / CELL * 2 - 1;
    let k = 1;
    if (cell === SEAM) k = 1 - .92 * Math.max(0, 1 - (Math.abs(u) / .3) ** 4);
    if (cell === LAMP) k = Math.max(Math.abs(u), Math.abs(v)) > .9 ? .25 : .4 + .6 * Math.exp(-3 * ((Math.abs(u) - .45) ** 2 * 4 + v * v * 1.6));
    if (cell === GRILLE) k = Math.abs(v) > .92 ? 1 : .22 + .78 * (Math.sin(v * 22) > .3);
    if (cell === PLATE) k = Math.abs(v) < .42 && Math.abs(u) < .84 && Math.sin((u + 1) * 23.6) > -.3 && Math.abs(Math.sin(x * 2.4 + y)) > .3 ? .18 : 1;
    data.fill(Math.round(255 * k), 4 * ((cell * CELL + y) * CELL + x), 4 * ((cell * CELL + y) * CELL + x) + 3);
    data[4 * ((cell * CELL + y) * CELL + x) + 3] = 255;
  }
  sheet = new THREE.DataTexture(data, CELL, CELL * CELLS);
  sheet.magFilter = THREE.LinearFilter;
  sheet.minFilter = THREE.LinearFilter;
  sheet.needsUpdate = true;
  return sheet;
}
/** Sheet place for a vertex, and its flat colour when its own colour carried the details. */
const STILL = { 4: [LAMP, [.62, .67, .7]], 5: [LAMP, [.42, .03, .035]], 6: [LAMP, [.5, .52, .53]], 7: [LAMP, [.3, .02, .03]], 13: [SEAM, [.8, .82, .83]], 14: [GRILLE, [.045, .047, .05]], 15: [PLATE, [.78, .8, .8]] };

export function showroomCar(car) {
  const trim = vehicleTrim(car.kind, car.trimId ?? car.id);
  const paint = new THREE.Color(car.colour);
  if (car.kind === 'truck') paint.lerp(new THREE.Color(0xffffff), .4);
  const body = weldVertices(vehicleGeometry(trim?.model ?? car.kind, VEHICLES, true));
  const { aFinish, color, position } = body.attributes;
  const sunroof = hasSunroof(car.kind, car.trimId ?? car.id);
  const place = new THREE.Float32BufferAttribute(new Float32Array(position.count * 2), 2);
  for (let i = 0; i < position.count; i++) {
    let finish = aFinish.getX(i);
    const r = color.getX(i), g = color.getY(i), code = color.getZ(i), lines = finish === 1 || finish === 13;
    let cell = PLAIN, u = 0, v = 0;
    if (finish === 15) {
      // A plate's own place already runs from -1 to 1.
      [cell, u, v] = [PLATE, r, g];
      color.setXYZ(i, ...STILL[15][1]);
    } else if (lines ? code > .999 && Math.abs(r) <= 1 : STILL[finish] && code > 1.5) {
      const half = Math.floor(code + .5) - 2;
      cell = lines ? SEAM : STILL[finish][0];
      u = lines ? r : r / Math.max(.01, Math.floor(half / 8) % 64 * .01);
      v = lines ? 0 : g / Math.max(.01, Math.floor(half / 512) * .01);
      if (!lines) color.setXYZ(i, ...STILL[finish][1]);
    }
    if (finish === 13) color.setXYZ(i, ...STILL[13][1]);
    const edge = 1 / CELL, keep = (t) => .5 + THREE.MathUtils.clamp(t, -1, 1) * (.5 - edge);
    place.setXY(i, keep(u), (cell + keep(v)) / CELLS);
    if (finish === 10) finish = sunroof ? 2 : 1;
    if (finish === 1 || (finish === 8 && !trim)) color.setXYZ(i, paint.r, paint.g, paint.b);
    if (finish === 2) {
      const h = position.getY(i) / VEHICLES[car.kind].height;
      const tint = .02 + .125 * h ** 4;
      color.setXYZ(i, tint*.72, tint*.92, tint*1.28);
    }
    if (finish === 9 && !trim) position.setXYZ(i, 0, 0, 0);
  }
  body.setAttribute('uv', place);
  const mesh = new THREE.Mesh(body, new THREE.MeshPhongMaterial({
    vertexColors: true, map: stillSheet(), shininess: 74, specular: 0x646767,
  }));
  const rubber = new THREE.MeshPhongMaterial({ vertexColors: true, specular: 0x262b30 });
  if (trim?.model === 'crawler') {
    const gear = new CrawlerTracks(Mesher,rubber,1);
    gear.add(new THREE.Matrix4(), {}, {x:0,z:0,heading:0});
    mesh.add(...gear.meshes);
    return mesh;
  }
  const styles = VEHICLES[car.kind].bike ? BIKES[car.kind].wheels : null, wheel = styles ? null : closeWheel(car.kind); // a bike's two differ
  for (const [n, { x, y, z, w, r }] of vehicleWheelMounts(trim?.model ?? car.kind, VEHICLES).entries()) {
    const tire = new THREE.Mesh(wheel ?? closeWheel(styles[n]), rubber);
    tire.position.set(x, y, z);
    if (x < 0) tire.rotation.y = Math.PI;
    tire.scale.set(w, r, r);
    mesh.add(tire);
  }
  return mesh;
}

// Bake a soft shadow into the floor. The studio is static and needs no shadow-map pass.
function studioFloor(spec, wheels) {
  const floor = new THREE.PlaneGeometry(spec.length * 4, spec.length * 4, 180, 180);
  const positions = floor.attributes.position;
  const colours = new THREE.BufferAttribute(new Float32Array(positions.count * 3), 3);
  const base = new THREE.Color(0xb1bcb8);
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i), z = -positions.getY(i);
    const d = (x / (spec.width * .54)) ** 4 + (z / (spec.length * .53)) ** 4;
    const radial = (x*x + z*z) / (spec.length ** 2);
    let light = (.075 + .95 * Math.exp(-2.96*radial)) * (1 - .94 * Math.exp(-1.7 * d));
    for (const tire of wheels) {
      light *= 1 - .99 * Math.exp(-((x - tire.position.x) ** 2 + (z - tire.position.z) ** 2) / .053);
    }
    colours.setXYZ(i, light * base.r, light * base.g, light * base.b);
  }
  floor.setAttribute('color', colours);
  const plane = new THREE.Mesh(floor, new THREE.MeshBasicMaterial({vertexColors:true}));
  plane.rotation.x = -Math.PI / 2;
  return plane;
}

export function garageStudio(car, angle = 0) {
  const scene = new THREE.Scene();
  const spec = VEHICLES[car.kind];
  const mesh = showroomCar(car);
  scene.background = new THREE.Color(0xb1bcb8).multiplyScalar(.075);
  scene.add(mesh, studioFloor(spec, mesh.children), new THREE.HemisphereLight(0xe6f0ff, 0xd8bcae, 1.44));
  for (const [x,y,z,colour,intensity] of [
    [-3,4,-2,0xfff3e0,2.24], [2,1,3,0xbaddff,2.9], [1,2,-4,0xffffee,1.36],
  ]) {
    const light = new THREE.DirectionalLight(colour, intensity);
    light.position.set(x, y, z);
    scene.add(light);
  }
  const camera = new THREE.PerspectiveCamera(16, 2.5, .1, 60);
  const yaw = [.84, Math.PI/2, Math.PI-.84][angle];
  const elevation = angle === 1 ? .075 : .177;
  const distance = Math.max(spec.length * 1.93, spec.height * 5.45);
  const centre = spec.height * .36;
  camera.position.set(-distance * Math.sin(yaw), centre + distance * elevation, -distance * Math.cos(yaw));
  camera.lookAt(0, centre, 0);
  return { scene, camera, dispose() {
    const resources = new Set();
    scene.traverse(o => {
      if (o.isInstancedMesh) o.dispose();
      if (o.isMesh) { resources.add(o.geometry); resources.add(o.material); }
    });
    for (const resource of resources) resource.dispose();
  } };
}

export function previewCar(canvas, car, angle) {
  const { scene, camera, dispose } = garageStudio(car, angle);
  const cancel = renderGarage(canvas, scene, camera);
  return () => { cancel(); dispose(); };
}
