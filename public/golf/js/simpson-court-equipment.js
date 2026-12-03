// Simpson Park court fence follows the 2024 aerial. The north, east and
// west rail runs also register against elevated 2020 LiDAR returns.
import * as THREE from 'three';

const WEST_GATE = [[-34.37, 293.55], [-34.37, 295.25]];
const NORTHWEST = [-34.36, 276.16];

const FENCES = [
  {
    points: [WEST_GATE[0], NORTHWEST, [-1.83, 275.98], [-1.65, 311.58],
      [-34.38, 311.70], WEST_GATE[1]],
    height: 2.90,
  },
  // The 2024 image shows the divider between the banks leaving space at each end.
  { points: [[-32.70, 294.22], [-4.12, 294.16]], height: 1.06 },
];

const FENCE_POST = 0x62706b;
const FENCE_WIRE = 0x65736b;
const NET_POST = 0x424f50;
const NET_WIRE = 0x343e3c;
const NET_TAPE = 0xeae6d6;

function buildEquipmentBatch() {
  const tubes = [];
  const wire = [];
  const wireColors = [];
  const color = new THREE.Color();

  function addWire(a, b, value) {
    wire.push(...a, ...b);
    color.setHex(value);
    wireColors.push(color.r, color.g, color.b, color.r, color.g, color.b);
  }

  function tube(a, b, radius, value, thickness = radius) {
    tubes.push({ a, b, radius, value, thickness });
  }

  function meshes() {
    const steel = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(1, 1, 1, 8),
      new THREE.MeshLambertMaterial({ color: 0xffffff }),
      tubes.length,
    );
    steel.name = 'Simpson court posts, rails and net tape';
    const matrix = new THREE.Matrix4();
    const orientation = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    const direction = new THREE.Vector3();
    const center = new THREE.Vector3();
    const size = new THREE.Vector3();

    for (let i = 0; i < tubes.length; i++) {
      const { a: from, b: to, radius, value, thickness } = tubes[i];
      a.fromArray(from);
      b.fromArray(to);
      center.addVectors(a, b).multiplyScalar(0.5);
      direction.subVectors(b, a);
      const length = direction.length();
      orientation.setFromUnitVectors(up, direction.multiplyScalar(1 / length));
      steel.setMatrixAt(i, matrix.compose(center, orientation, size.set(radius, length, thickness)));
      steel.setColorAt(i, color.setHex(value));
    }
    steel.computeBoundingSphere();

    const lattice = new THREE.BufferGeometry();
    lattice.setAttribute('position', new THREE.Float32BufferAttribute(wire, 3));
    lattice.setAttribute('color', new THREE.Float32BufferAttribute(wireColors, 3));
    lattice.computeBoundingSphere();
    const mesh = new THREE.LineSegments(
      lattice,
      new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.62, depthWrite: false }),
    );
    mesh.name = 'Simpson chain-link and sport net mesh';
    return [steel, mesh];
  }

  return { tube, addWire, meshes };
}

function fencePanel(batch, at, length, height) {
  const bottom = 0.075;
  batch.tube(at(0, height), at(length, height), 0.024, FENCE_POST);
  batch.tube(at(0, bottom), at(length, bottom), 0.017, FENCE_POST);
  // Clip both diagonal wire families to the panel, so none crosses an entrance.
  for (const slope of [-1, 1]) {
    const first = slope === 1 ? -height : 0;
    const last = slope === 1 ? length : length + height;
    for (let offset = first; offset <= last; offset += 0.155) {
      const y0 = (0 - offset) / slope;
      const y1 = (length - offset) / slope;
      const start = Math.max(bottom, Math.min(y0, y1));
      const end = Math.min(height, Math.max(y0, y1));
      if (end - start < 0.025) continue;
      batch.addWire(at(offset + slope * start, start), at(offset + slope * end, end), FENCE_WIRE);
    }
  }
}

function fence(batch, grade, { points, height }) {
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const panels = Math.ceil(length / 3.1);
    const step = length / panels;
    const along = (station, y) => {
      const t = station / length;
      const x = a[0] + (b[0] - a[0]) * t;
      const z = a[1] + (b[1] - a[1]) * t;
      return [x, grade(x, z) + y, z];
    };
    for (let j = 0; j < panels; j++) {
      const offset = j * step;
      fencePanel(batch, (s, y) => along(offset + s, y), step, height);
      batch.tube(along(offset, -0.04), along(offset, height + 0.045), j ? 0.037 : 0.051, FENCE_POST);
    }
    if (i === points.length - 1) {
      batch.tube(along(length, -0.04), along(length, height + 0.045), 0.051, FENCE_POST);
    }
  }
}

function sportNet(batch, grade, [x, z], { halfSpan, top, dip, drop, radius, spacing, tape, centerStrap }) {
  const side = (u, y) => [x + u, grade(x + u, z) + y, z];
  const netTop = u => top - dip * (1 - Math.abs(u) / halfSpan);
  for (const sign of [-1, 1]) {
    const post = sign * (halfSpan + radius);
    batch.tube(side(post, -0.04), side(post, top + 0.055), radius, NET_POST);
    batch.tube(side(sign * halfSpan, top), side(0, top - dip), tape, NET_TAPE);
    batch.tube(side(sign * halfSpan, top - drop), side(0, top - dip - drop), tape * 0.45, NET_WIRE);
  }
  const divisions = 2 * Math.ceil(halfSpan / spacing);
  for (let i = 0; i <= divisions; i++) {
    const u = -halfSpan + (2 * halfSpan * i) / divisions;
    const t = netTop(u);
    batch.addWire(side(u, t - drop), side(u, t), NET_WIRE);
  }
  for (let down = spacing; down < drop; down += spacing) {
    batch.addWire(side(-halfSpan, top - down), side(0, top - dip - down), NET_WIRE);
    batch.addWire(side(0, top - dip - down), side(halfSpan, top - down), NET_WIRE);
  }
  if (centerStrap) batch.tube(side(0, 0.02), side(0, top - dip), 0.012, NET_TAPE);
}

const PICKLEBALL_NET = {
  halfSpan: 3.355, top: 0.914, dip: 0.050, drop: 0.78,
  radius: 0.036, spacing: 0.09, tape: 0.017, centerStrap: true,
};

const VOLLEYBALL_NET = {
  halfSpan: 4.65, top: 2.43, dip: 0.035, drop: 0.95,
  radius: 0.045, spacing: 0.13, tape: 0.031,
};

function spectatorSeating(batch, heightAt) {
  // The pale strip outside the west fence has three steps in the 2020 point
  // cloud. The same end points are visible in both of the dated orthophotos.
  const north = 293.57;
  const south = 297.94;
  const frame = 0x788281;
  const seat = 0xbac3c0;
  const footboard = 0x9ca6a3;
  const point = (x, z, y) => [x, heightAt(x, z) + y, z];
  const rows = [[-39.08, 0.48], [-39.95, 0.81], [-40.82, 1.04]];
  for (const [x, y] of rows) {
    batch.tube(point(x, north, y), point(x, south, y), 0.16, seat, 0.026);
    const stepX = x + 0.34;
    batch.tube(point(stepX, north, y - 0.32), point(stepX, south, y - 0.32), 0.19, footboard, 0.024);
    for (const z of [north + 0.22, (north + south) / 2, south - 0.22]) {
      batch.tube(point(x, z, 0.015), point(x, z, y - 0.025), 0.031, frame);
      batch.tube(point(x, z, y - 0.39), point(stepX, z, y - 0.34), 0.025, frame);
    }
  }
}

export function buildSimpsonCourtEquipment(world, pickleball, volleyball, grade) {
  const batch = buildEquipmentBatch();
  const fenceGrade = (x, z) => Math.max(grade(x, z), world.heightAt(x, z));
  for (const run of FENCES) fence(batch, fenceGrade, run);
  spectatorSeating(batch, (x, z) => world.heightAt(x, z));
  for (const center of pickleball.centers) sportNet(batch, grade, center, PICKLEBALL_NET);

  const center = volleyball.reduce(([x, z], [vx, vz]) => [x + vx / 4, z + vz / 4], [0, 0]);
  const sandGrade = (x, z) => world.heightAt(x, z) + 0.07;
  sportNet(batch, sandGrade, center, VOLLEYBALL_NET);
  return batch.meshes();
}
