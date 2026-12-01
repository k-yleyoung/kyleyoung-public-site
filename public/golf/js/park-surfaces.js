// Flat recreation surfaces surveyed from the 2024 orthophoto.
import * as THREE from 'three';

function rectangle(minX, minZ, maxX, maxZ) {
  return [[minX, minZ], [maxX, minZ], [maxX, maxZ], [minX, maxZ]];
}

function addSurface(buffer, heightAt, polygon, value, lift) {
  const first = buffer.position.length / 3;
  const color = new THREE.Color(value);
  for (const [x, z] of polygon) {
    buffer.position.push(x, heightAt(x, z) + lift, z);
    buffer.color.push(color.r, color.g, color.b);
  }
  const ring = polygon.map(([x, z]) => new THREE.Vector2(x, z));
  for (const face of THREE.ShapeUtils.triangulateShape(ring, [])) {
    buffer.index.push(...face.map((i) => first + i));
  }
}

function finish(buffer) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(buffer.position, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(buffer.color, 3));
  geometry.setIndex(buffer.index);
  geometry.computeVertexNormals();
  return new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({
    vertexColors: true,
    side: THREE.DoubleSide,
  }));
}

function courtGrade(world, apron) {
  // Use one graded plane for the apron, paint and nets. Independently
  // interpolated quads can intersect on the slightly irregular terrain.
  const [minX, minZ] = apron[0];
  const [maxX, maxZ] = apron[2];
  const cx = (minX + maxX) / 2;
  const cz = (minZ + maxZ) / 2;
  const ground = world.heightAt(cx, cz);
  const sx = (world.heightAt(maxX, cz) - world.heightAt(minX, cz)) / (maxX - minX);
  const sz = (world.heightAt(cx, maxZ) - world.heightAt(cx, minZ)) / (maxZ - minZ);
  const plane = (x, z) => ground + sx * (x - cx) + sz * (z - cz);
  let drift = 0;
  for (let x = minX; x <= maxX; x += 1.5) {
    for (let z = minZ; z <= maxZ; z += 1.5) {
      drift = Math.max(drift, world.heightAt(x, z) - plane(x, z));
    }
  }
  return (x, z) => plane(x, z) + drift + 0.045;
}

function drawCourt(buffer, grade, x, z, dimensions) {
  const { width, length, nonVolley } = dimensions;
  const half = width / 2;
  const ends = length / 2;
  const minX = x - half;
  const maxX = x + half;
  const minZ = z - ends;
  const maxZ = z + ends;
  const line = 0.055;
  const pad = (x0, z0, x1, z1, color, lift) =>
    addSurface(buffer, grade, rectangle(x0, z0, x1, z1), color, lift);

  pad(minX, minZ, maxX, maxZ, 0xa46864, 0.014);
  pad(minX, z - nonVolley, maxX, z + nonVolley, 0x515b72, 0.020);
  for (const xx of [minX, maxX - line]) {
    pad(xx, minZ, xx + line, maxZ, 0xf1ece3, 0.026);
  }
  for (const zz of [minZ, z - nonVolley, z + nonVolley - line, maxZ - line]) {
    pad(minX, zz, maxX, zz + line, 0xf1ece3, 0.026);
  }
  pad(x - line / 2, minZ, x + line / 2, z - nonVolley, 0xf1ece3, 0.026);
  pad(x - line / 2, z + nonVolley, x + line / 2, maxZ, 0xf1ece3, 0.026);
}

function nets(group, grade, { width, centers }) {
  const net = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(width, 0.76),
    new THREE.MeshLambertMaterial({ color: 0x2b3236, transparent: true, opacity: 0.54, side: THREE.DoubleSide }),
    centers.length,
  );
  const cord = new THREE.InstancedMesh(
    new THREE.BoxGeometry(width, 0.047, 0.04),
    new THREE.MeshLambertMaterial({ color: 0xedebdd }),
    centers.length,
  );
  const transform = new THREE.Matrix4();
  for (let i = 0; i < centers.length; i++) {
    const [x, z] = centers[i];
    const base = grade(x, z);
    net.setMatrixAt(i, transform.makeTranslation(x, base + 0.51, z));
    cord.setMatrixAt(i, transform.makeTranslation(x, base + 0.91, z));
  }
  net.computeBoundingSphere();
  cord.computeBoundingSphere();
  group.add(net, cord);
}

export function buildParkSurfaces(world) {
  const group = new THREE.Group();
  group.name = 'Simpson Park recreation surfaces';
  const surfaces = world.course.parkSurfaces;
  if (!surfaces) return group;
  const { pickleball, volleyball } = surfaces;
  const grade = courtGrade(world, pickleball.apron);
  const buffer = { position: [], color: [], index: [] };
  addSurface(buffer, grade, pickleball.apron, 0xb8b7ae, 0);
  for (const [x, z] of pickleball.centers) drawCourt(buffer, grade, x, z, pickleball);
  addSurface(buffer, (x, z) => world.heightAt(x, z), volleyball, 0xbdad91, 0.07);
  group.add(finish(buffer));
  nets(group, grade, pickleball);
  return group;
}
