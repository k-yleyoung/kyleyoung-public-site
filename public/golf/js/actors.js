// Things that move: ball, golfer, golf cart, plus the aiming guide, beacon and name labels.
import * as THREE from 'three';
import { CART } from './cartmodel.js';
import { cartDriver } from './golf-cart-driver.js';
import { Mesher, buildGolfCart, cartSteeringWheel, wheelGeometry } from './vehicles-view.js';

const lambert = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, ...extra });

function box(w, h, d, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  return m;
}

// ---------- ball ----------

export function makeBall() {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.02135, 16, 12), lambert(0xffffff, { emissive: 0x555555 }));
  const max = 160;
  const positions = new Float32Array(max * 3);
  const colors = new Float32Array(max * 3);
  const trailGeo = new THREE.BufferGeometry();
  trailGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  trailGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  trailGeo.setDrawRange(0, 0);
  const trail = new THREE.Line(trailGeo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.85, depthWrite: false }));
  trail.frustumCulled = false;
  const pts = [];
  const group = new THREE.Group();
  group.add(mesh, trail);
  return {
    group, mesh,
    set(p) { mesh.position.set(p[0], p[1] + 0.02135, p[2]); },
    /** Keep the ball visible at range by growing it with distance from the camera. */
    update(camera) {
      const d = camera.position.distanceTo(mesh.position);
      mesh.scale.setScalar(THREE.MathUtils.clamp(d / 9, 1.4, 60));
    },
    trailPoint(p) {
      pts.push(p[0], p[1] + 0.03, p[2]);
      if (pts.length > max * 3) pts.splice(0, 3);
      const n = pts.length / 3;
      for (let i = 0; i < n; i++) {
        positions[i * 3] = pts[i * 3]; positions[i * 3 + 1] = pts[i * 3 + 1]; positions[i * 3 + 2] = pts[i * 3 + 2];
        const f = i / n;
        colors[i * 3] = 1; colors[i * 3 + 1] = .35 + .55 * f; colors[i * 3 + 2] = .1;
      }
      trailGeo.attributes.position.needsUpdate = true;
      trailGeo.attributes.color.needsUpdate = true;
      trailGeo.setDrawRange(0, n);
    },
    clearTrail() { pts.length = 0; trailGeo.setDrawRange(0, 0); },
  };
}

export { makeGolfer } from './golfer.js';

// ---------- cart ----------

export function makeCart(color) {
  const group = new THREE.Group();
  const tilt = new THREE.Group();
  const driver = cartDriver(color);
  tilt.add(driver.mesh);
  group.add(tilt);
  // The body shares the town cart's footprint, seats, luggage rack and wheel rims.
  const builder = new Mesher();
  buildGolfCart(builder, new THREE.Color(0xe7e4ce).toArray(), new THREE.Color(color).toArray());
  const coachwork = new THREE.Mesh(builder.build(), new THREE.MeshPhongMaterial({
    vertexColors: true, specular: 0x242724, shininess: 23,
  }));
  tilt.add(coachwork);
  const lenses = new Mesher();
  for (const x of [-0.37, 0.37]) lenses.box(0.135, 0.069, 0.016, x, 0.69, 1.153, [1, 0.08, 0.035]);
  const stopLights = new THREE.Mesh(lenses.build(), new THREE.MeshBasicMaterial({ vertexColors: true }));
  stopLights.visible = false;
  tilt.add(stopLights);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(1.01, 0.51), new THREE.MeshLambertMaterial({
    color: 0xbfd8e6, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide,
  }));
  glass.position.set(0, 1.24, -0.75);
  glass.rotation.x = 0.21;
  tilt.add(glass);
  const rubber = lambert(0xffffff, { vertexColors: true });
  const wheelGeo = wheelGeometry();
  const wheels = [[-0.49, -0.82, true], [0.49, -0.82, true], [-0.49, 0.82, false], [0.49, 0.82, false]].map(([x, z, front]) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, 0.23, z);
    const w = new THREE.Mesh(wheelGeo, rubber);
    w.scale.set(0.20, 0.23, 0.23);
    pivot.add(w);
    tilt.add(pivot);
    return { pivot, w, front };
  });
  const wheel = new THREE.Mesh(cartSteeringWheel(), rubber);
  wheel.name = 'Golf cart steering wheel';
  wheel.position.set(-0.28, 1.12, -0.42);
  wheel.rotation.x = -1.0;
  tilt.add(wheel);
  driver.followWheel(wheel);

  let spin = 0, previousSpeed = 0, brakeHold = 0;
  return {
    group,
    /** @param cart cart state from cartmodel.js */
    sync(cart, dt = 0, occupied = true) {
      driver.mesh.visible = occupied;
      const speed = Math.abs(cart.speed || 0);
      brakeHold = dt > 0 && previousSpeed - speed > 2.6 * dt ? 0.22 : Math.max(0, brakeHold - dt);
      previousSpeed = speed;
      stopLights.visible = !!cart.braking || brakeHold > 0;
      const steer = THREE.MathUtils.clamp(Number.isFinite(cart.steer) ? cart.steer : 0, -CART.maxSteer, CART.maxSteer);
      wheel.rotation.z = -steer * 1.4;
      if (occupied) driver.followWheel(wheel);
      group.position.set(cart.x, cart.y, cart.z);
      group.rotation.y = -cart.heading;
      tilt.rotation.x = cart.pitch || 0;
      tilt.rotation.z = -(cart.roll || 0);
      spin += ((cart.speed || 0) * dt) / 0.23;
      for (const wh of wheels) {
        wh.w.rotation.x = -spin;
        if (wh.front) wh.pivot.rotation.y = -steer;
      }
    },
  };
}

// ---------- guides ----------

/** Flight preview: an arc, a line on the ground and a landing ring. */
export function makeAimGuide(world) {
  const group = new THREE.Group();
  const arcGeo = new THREE.BufferGeometry();
  arcGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(200 * 3), 3));
  const arc = new THREE.Line(arcGeo, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false }));
  arc.frustumCulled = false;
  const lineGeo = new THREE.BufferGeometry();
  lineGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(64 * 3), 3));
  const line = new THREE.Line(lineGeo, new THREE.LineDashedMaterial({ color: 0xffe36b, dashSize: 2.2, gapSize: 1.6, transparent: true, opacity: 0.85, depthTest: false }));
  line.frustumCulled = false;
  line.renderOrder = 5;
  const ringGeo = new THREE.BufferGeometry();
  ringGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(49 * 3), 3));
  const ring = new THREE.LineLoop(ringGeo, new THREE.LineBasicMaterial({ color: 0xffe36b, depthTest: false, transparent: true, opacity: 0.95 }));
  ring.frustumCulled = false;
  ring.renderOrder = 5;
  group.add(arc, line, ring);
  return {
    group,
    /** The solid line shows flight; a dotted line follows the sampled short-game rollout. */
    set(path, from, to, ringRadius = 3, rollout = []) {
      const a = arcGeo.attributes.position;
      const n = Math.min(a.count, path.length);
      for (let i = 0; i < n; i++) {
        const point = path[Math.round(i * (path.length - 1) / Math.max(1, n - 1))];
        a.setXYZ(i, ...point);
      }
      a.needsUpdate = true;
      arcGeo.setDrawRange(0, n);
      const l = lineGeo.attributes.position;
      const groundOffset = rollout.length ? 0.035 : 0.10;
      line.material.dashSize = rollout.length ? (path.length ? 0.65 : 0.20) : 2.2;
      line.material.gapSize = line.material.dashSize * 0.7;
      for (let i = 0; i < l.count; i++) {
        const t = i / (l.count - 1);
        const point = rollout[Math.round(t * (rollout.length - 1))];
        const x = point ? point[0] : from[0] + (to[0] - from[0]) * t;
        const z = point ? point[2] : from[2] + (to[1] - from[2]) * t;
        l.setXYZ(i, x, world.heightAt(x, z) + groundOffset, z);
      }
      l.needsUpdate = true;
      // Reuse the distance buffer while aiming instead of allocating a new GPU attribute each frame.
      let distances = lineGeo.getAttribute('lineDistance');
      if (!distances) {
        distances = new THREE.BufferAttribute(new Float32Array(l.count), 1);
        lineGeo.setAttribute('lineDistance', distances);
      }
      let distance = 0;
      for (let i = 1; i < l.count; i++) {
        distance += Math.hypot(l.getX(i) - l.getX(i - 1), l.getY(i) - l.getY(i - 1), l.getZ(i) - l.getZ(i - 1));
        distances.setX(i, distance);
      }
      distances.needsUpdate = true;
      const r = ringGeo.attributes.position;
      for (let i = 0; i < 49; i++) {
        const ang = (i / 49) * Math.PI * 2;
        const x = to[0] + Math.cos(ang) * ringRadius;
        const z = to[1] + Math.sin(ang) * ringRadius;
        r.setXYZ(i, x, world.heightAt(x, z) + groundOffset + 0.005, z);
      }
      r.needsUpdate = true;
    },
    setVisible(v) { group.visible = v; },
  };
}

/** A tall marker over a ball or tee so it can be found from a cart. */
export function makeBeacon(color) {
  const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.42, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 46, 10, 1, true).translate(0, 23, 0), mat);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.15, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.8, depthTest: false, fog: false }));
  ring.position.y = 0.1;
  ring.renderOrder = 4;
  const group = new THREE.Group();
  group.add(mesh, ring);
  return {
    group,
    set(x, y, z) { group.position.set(x, y, z); },
    update(camera, time) {
      const d = camera.position.distanceTo(group.position);
      const s = THREE.MathUtils.clamp(d / 55, 0.6, 9);
      mesh.scale.set(s, 1, s);
      ring.scale.setScalar(s * (1 + 0.12 * Math.sin(time * 4)));
    },
    setVisible(v) { group.visible = v; },
  };
}

/** Floating name tag. */
export function makeLabel(text, color) {
  const canvas = document.createElement('canvas');
  canvas.width = 256; canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.font = '600 30px -apple-system, "Segoe UI", Helvetica, Arial, sans-serif';
  const w = Math.min(244, ctx.measureText(text).width + 51);
  const left = (256 - w) / 2;
  ctx.fillStyle = 'rgba(17,31,27,0.84)';
  ctx.beginPath();
  ctx.roundRect(left, 9, w, 46, 20);
  ctx.fill();
  ctx.fillStyle = `#${new THREE.Color(color).getHexString()}`;
  ctx.beginPath();
  ctx.arc(left + 17, 32, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff8e9';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, left + 30, 33, w - 42);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true, fog: false }));
  sprite.renderOrder = 6;
  return {
    sprite,
    update(camera) {
      const d = camera.position.distanceTo(sprite.position);
      const s = THREE.MathUtils.clamp(d * 0.034, 0.42, 6.5);
      sprite.scale.set(s * 2.4, s * 0.6, 1);
    },
  };
}

/** Short lines on the green that point downhill, longer and redder where it is steeper. */
export function makeSlopeGrid(world) {
  const max = 600;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(max * 6), 3));
  geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(max * 6), 3));
  const lines = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.8, depthWrite: false }));
  lines.frustumCulled = false;
  lines.visible = false;
  return {
    group: lines,
    /** @param from ball [x, z]; @param to hole [x, z] */
    show(from, to) {
      const pos = geo.attributes.position;
      const col = geo.attributes.color;
      const cx = (from[0] + to[0]) / 2;
      const cz = (from[1] + to[1]) / 2;
      const reach = Math.min(16, Math.hypot(to[0] - from[0], to[1] - from[1]) / 2 + 5);
      const step = reach > 9 ? 1.5 : 1;
      let n = 0;
      for (let x = cx - reach; x <= cx + reach && n < max; x += step) {
        for (let z = cz - reach; z <= cz + reach && n < max; z += step) {
          const s = world.surfaceAt(x, z);
          if (s !== 2 && s !== 3) continue; // green and fringe only
          const nrm = world.normalAt(x, z, 0.8);
          const slope = Math.hypot(nrm[0], nrm[2]) / nrm[1];
          if (slope < 0.004) continue;
          const len = Math.min(step * 0.85, 0.15 + slope * 14);
          const dx = (nrm[0] / (slope * nrm[1])) * len;
          const dz = (nrm[2] / (slope * nrm[1])) * len;
          const hot = Math.min(1, slope / 0.05);
          pos.setXYZ(n * 2, x, world.heightAt(x, z) + 0.035, z);
          pos.setXYZ(n * 2 + 1, x + dx, world.heightAt(x + dx, z + dz) + 0.035, z + dz);
          col.setXYZ(n * 2, 1, 1, 1);
          col.setXYZ(n * 2 + 1, 1, 1 - hot * 0.75, 1 - hot * 0.85);
          n += 1;
        }
      }
      pos.needsUpdate = true;
      col.needsUpdate = true;
      geo.setDrawRange(0, n * 2);
      lines.visible = n > 0;
    },
    hide() { lines.visible = false; },
  };
}
