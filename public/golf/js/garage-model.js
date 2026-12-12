// Still-life preview for the garage and dealer. Use the driving meshes and the same
// trim IDs, baking their per-instance finish flags into ordinary vertex colours.
import * as THREE from 'three';
import { VEHICLES, vehicleTrim } from './vehicle.js';
import { Mesher, M, vehicleGeometry, vehicleWheelMounts } from './vehicles-view.js';
import { renderGarage } from './garage-renderer.js';

// Close-ups have their own split spokes and deep rim. Traffic keeps the 100-triangle wheel.
function studioWheel(sport) {
  const m = new Mesher();
  const rim = sport ? .794 : .676;
  const tyre = [.014,.016,.019], alloy = [.47,.508,.527], gunmetal = [.055,.061,.065];
  const sidewall = [[rim,-.47],[.915,-.504],[.981,-.44],[1,-.36],[1,.36],[.981,.44],[.915,.504],[rim,.47]];
  m.geometry(new THREE.LatheGeometry(sidewall.map(p => new THREE.Vector2(...p)), 36), tyre, M(0,0,0,0,0,-Math.PI/2));
  m.geometry(new THREE.CylinderGeometry(rim,rim,.89,36),gunmetal,M(0,0,0,0,0,Math.PI/2));
  for (const side of [-1,1]) {
    const point = (x,r,a) => [side*x,r*Math.cos(a),r*Math.sin(a)];
    const facing = [side,0,0];
    m.geometry(new THREE.TorusGeometry(rim,.031,6,36), alloy, M(side*.479,0,0,0,Math.PI/2));
    const disk = (x,r,shade) => m.geometry(new THREE.CircleGeometry(r,32),shade,M(side*x,0,0,0,side*Math.PI/2));
    disk(.45,rim*.8,[.145,.157,.174]);
    if (sport) m.box(.037,.275,.144,side*.465,.054,.57,[.7,.057,.012]);
    for (let i=0;i<5;i++) {
      const a=i*Math.PI*.4;
      for (const j of [-1,1]) {
        const split=sport ? j*.176 : j*.07;
        m.quad(point(.521,.133,a),point(.488,rim,a+split),point(.488,rim,a+split+j*.092),
          point(.523,.225,a+j*.32),alloy,facing);
      }
    }
    disk(.533,.196,gunmetal);
    disk(.54,.109,alloy);
  }
  return m.build();
}

export function showroomCar(car) {
  const trim = vehicleTrim(car.kind, car.trimId ?? car.id);
  const paint = new THREE.Color(car.colour);
  if (car.kind === 'truck') paint.lerp(new THREE.Color(0xffffff), .4);
  const body = vehicleGeometry(trim?.model ?? car.kind, VEHICLES);
  const { aFinish, color, position } = body.attributes;
  for (let i = 0; i < position.count; i++) {
    const finish = aFinish.getX(i);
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
  const wheel = studioWheel(['coupe', 'rally', 'roadster'].includes(car.kind));
  const rubber = new THREE.MeshPhongMaterial({ vertexColors: true, specular: 0x262b30 });
  for (const { x, y, z, w, r } of vehicleWheelMounts(trim?.model ?? car.kind, VEHICLES)) {
    const tire = new THREE.Mesh(wheel, rubber);
    tire.position.set(x, y, z);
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
