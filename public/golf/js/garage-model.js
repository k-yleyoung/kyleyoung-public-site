// Still-life preview for the garage and dealer. Use the driving meshes and the same
// trim IDs, baking their per-instance finish flags into ordinary vertex colours.
import * as THREE from 'three';
import { VEHICLES, vehicleTrim } from './vehicle.js';
import { CrawlerTracks } from './vehicle-crawler.js';
import { Mesher, closeWheel, vehicleGeometry, vehicleWheelMounts } from './vehicles-view.js';
import { hasSunroof } from './fleet-detail.js';
import { renderGarage } from './garage-renderer.js';

export function showroomCar(car) {
  const trim = vehicleTrim(car.kind, car.trimId ?? car.id);
  const paint = new THREE.Color(car.colour);
  if (car.kind === 'truck') paint.lerp(new THREE.Color(0xffffff), .4);
  const body = vehicleGeometry(trim?.model ?? car.kind, VEHICLES, true);
  const { aFinish, color, position } = body.attributes;
  const sunroof = hasSunroof(car.kind, car.trimId ?? car.id);
  for (let i = 0; i < position.count; i++) {
    let finish = aFinish.getX(i);
    if (finish === 10) finish = sunroof ? 2 : 1;
    if (finish === 1 || (finish === 8 && !trim)) color.setXYZ(i, paint.r, paint.g, paint.b);
    if (finish === 2) {
      const h = position.getY(i) / VEHICLES[car.kind].height;
      const tint = .02 + .125 * h ** 4;
      color.setXYZ(i, tint*.72, tint*.92, tint*1.28);
    }
    if (finish === 9 && !trim) position.setXYZ(i, 0, 0, 0);
  }
  const mesh = new THREE.Mesh(body, new THREE.MeshPhongMaterial({
    vertexColors: true, shininess: 74, specular: 0x646767,
  }));
  const rubber = new THREE.MeshPhongMaterial({ vertexColors: true, specular: 0x262b30 });
  if (trim?.model === 'crawler') {
    const gear = new CrawlerTracks(Mesher,rubber,1);
    gear.add(new THREE.Matrix4(), {}, {x:0,z:0,heading:0});
    mesh.add(...gear.meshes);
    return mesh;
  }
  const wheel = closeWheel(car.kind);
  for (const { x, y, z, w, r } of vehicleWheelMounts(trim?.model ?? car.kind, VEHICLES)) {
    const tire = new THREE.Mesh(wheel, rubber);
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
