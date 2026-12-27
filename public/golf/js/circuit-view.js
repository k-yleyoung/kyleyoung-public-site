import * as THREE from 'three';

const STRIPE_DASHES = 12;
const COLUMN = { height: 85, radius: 0.8, sides: 6 }; // m: over every roof and tree of the town

/** Upright, open at both ends, with positions only, as the stripe has. */
function columnGeometry() {
  const { height, radius, sides } = COLUMN, at = [];
  for (let i = 0; i < sides; i++) {
    const [ax, az, bx, bz] = [i, i + 1].flatMap((n) => [radius * Math.cos(n / sides * 2 * Math.PI), radius * Math.sin(n / sides * 2 * Math.PI)]);
    at.push(ax, 0, az, ax, height, az, bx, 0, bz, bx, 0, bz, ax, height, az, bx, height, bz);
  }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(at), 3));
}

// A single reusable gate. Start and finish share a street, so only the current line is drawn.
export class CircuitView {
  constructor(scene, world, vehicles) {
    this.world = world;
    this.vehicles = vehicles;
    const group = this.group = new THREE.Group();
    group.name = 'Time trial gate';
    group.visible = false;

    const accent = this.accent = new THREE.MeshBasicMaterial();
    const frame = new THREE.MeshBasicMaterial({ color: 0x172326 });
    const box = (w, h, d, material) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    this.posts = [-1, 1].map(() => {
      const post = new THREE.Group();
      const foot = box(0.49, 0.24, 0.45, frame);
      foot.position.y = 0.12;
      const upright = box(0.22, 1, 0.23, frame);
      const light = box(0.10, 1, 0.24, accent);
      post.add(foot, upright, light);
      group.add(post);
      return { post, upright, light };
    });
    this.crossbar = box(1, 0.10, 0.13, accent);
    group.add(this.crossbar);
    this.signs = new THREE.Group();
    group.add(this.signs);

    this.stripe = new THREE.BufferGeometry();
    this.stripe.setAttribute('position', new THREE.BufferAttribute(new Float32Array(STRIPE_DASHES * 18), 3));
    this.stripeMaterial = new THREE.MeshBasicMaterial({
      opacity: 0.83, transparent: true, side: THREE.DoubleSide, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -5,
    });
    const stripe = new THREE.Mesh(this.stripe, this.stripeMaterial);
    stripe.frustumCulled = false;
    stripe.renderOrder = 2;
    group.add(stripe);

    // A column of light above the gate, to be seen from streets away. Made as the stripe is, so it needs no shader of its own.
    this.columnMaterial = this.stripeMaterial.clone();
    this.column = new THREE.Mesh(columnGeometry(), this.columnMaterial);
    this.column.renderOrder = 2;
    group.add(this.column);

    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    this.label = canvas.getContext('2d');
    this.texture = new THREE.CanvasTexture(canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    const signGeometry = new THREE.PlaneGeometry(3.2, 0.8);
    const signMaterial = new THREE.MeshBasicMaterial({ map: this.texture });
    for (const angle of [0, Math.PI]) {
      const sign = new THREE.Mesh(signGeometry, signMaterial);
      sign.position.z = 0.08 * Math.cos(angle);
      sign.rotation.y = angle;
      this.signs.add(sign);
    }
    this.ghostCar = new THREE.Group();
    this.ghostCar.name = 'Personal-best ghost';
    this.ghostCar.visible = false;
    this.ghostPaint = new THREE.MeshLambertMaterial({ transparent: true, depthWrite: false, vertexColors: true });
    scene.add(group, this.ghostCar);
  }

  update(gate, index, plan, player = null) {
    this.group.visible = !!gate;
    if (!gate) return;
    // Faint close by, where the gate itself is enough.
    const far = player ? Math.hypot(player.x - gate.pos[0], player.z - gate.pos[1]) : 200;
    this.columnMaterial.opacity = 0.08 + 0.34 * THREE.MathUtils.smoothstep(far, 25, 160);
    if (gate === this.gate) return;
    this.gate = gate;
    this.accent.color.set(plan.colour);
    this.stripeMaterial.color.set(plan.colour);
    this.columnMaterial.color.set(plan.colour);
    const { pos: [x, z], forward, right, y, halfWidth } = gate;
    this.group.position.set(x, y, z);
    // Three's positive Y rotation turns the local X axis toward negative Z.
    this.group.rotation.y = Math.atan2(-forward[0], -forward[1]);
    const ground = (u, v = 0) => this.world.heightAt(x + right[0] * u - forward[0] * v, z + right[1] * u - forward[1] * v) - y;
    const edges = [-halfWidth, halfWidth].map((u) => ({ u, base: ground(u) }));
    const beamHeight = 4.65 + Math.max(0, ...edges.map(({ base }) => base));
    this.posts.forEach(({ post, upright, light }, i) => {
      const { u, base } = edges[i];
      const height = beamHeight - base;
      post.position.set(u, base, 0);
      upright.scale.y = height;
      upright.position.y = height / 2;
      light.scale.y = height - 0.66;
      light.position.y = height / 2 + 0.12;
    });
    this.crossbar.position.y = beamHeight;
    this.crossbar.scale.x = halfWidth * 2 + 0.08;
    this.signs.position.y = beamHeight + 0.12;
    this.column.position.y = beamHeight + 1.1;
    const attr = this.stripe.attributes.position;
    const cell = halfWidth * 2 / STRIPE_DASHES;
    for (let i = 0; i < STRIPE_DASHES; i++) {
      const a = -halfWidth + i * cell + 0.04;
      const b = a + cell - 0.08;
      const corners = [[a, -0.36], [a, 0.36], [b, -0.36], [b, -0.36], [a, 0.36], [b, 0.36]];
      corners.forEach(([u, v], j) => attr.setXYZ(i * 6 + j, u, ground(u, v) + 0.17, v));
    }
    attr.needsUpdate = true;

    const ctx = this.label;
    ctx.fillStyle = '#172326';
    ctx.fillRect(0, 0, 512, 128);
    ctx.fillStyle = plan.colour;
    ctx.fillRect(0, 0, 512, 6);
    ctx.fillRect(0, 122, 512, 6);
    ctx.textAlign = 'center';
    ctx.font = '750 58px system-ui, sans-serif';
    const endGate = index === 0 || index === plan.gates.length - 1;
    ctx.fillText(index === 0 ? 'START' : endGate ? 'FINISH' : 'GATE ' + index, 256, 83);
    if (endGate) {
      for (const x of [22, 434]) {
        for (let i = 0; i < 3; i++) {
          ctx.fillRect(x + i * 18, 47 + (i % 2) * 18, 18, 18);
        }
      }
    }
    this.texture.needsUpdate = true;
  }

  updateGhost(ghost, player, colour) {
    const group = this.ghostCar;
    if (!ghost) {
      group.visible = false;
      return;
    }
    if (ghost.kind !== this.ghostKind) {
      const { mesh, wheels } = this.vehicles.kinds[ghost.kind];
      group.clear();
      group.add(new THREE.Mesh(mesh.geometry, this.ghostPaint));
      this.wheels = wheels.map((mount) => {
        const wheel = new THREE.Mesh(this.vehicles.wheels.geometry, this.ghostPaint);
        wheel.position.set(mount.x, mount.y, mount.z);
        wheel.scale.set(mount.w, mount.r, mount.r);
        group.add(wheel);
        return { wheel, mount };
      });
      this.ghostKind = ghost.kind;
    }
    const separation = Math.hypot(ghost.x - player.x, ghost.z - player.z);
    const fade = THREE.MathUtils.smoothstep(separation, 1.4, 6);
    const movement = group.visible ? (ghost.x - group.position.x) * Math.sin(ghost.heading) -
      (ghost.z - group.position.z) * Math.cos(ghost.heading) : 0;
    this.ghostPaint.color.set(colour);
    this.ghostPaint.emissive.set(colour).multiplyScalar(0.45);
    this.ghostPaint.opacity = 0.47 * fade;
    group.visible = fade > 0;
    group.position.set(ghost.x, ghost.y, ghost.z);
    group.rotation.set(ghost.pitch, -ghost.heading, -ghost.roll, 'YXZ');
    for (const { wheel, mount } of this.wheels) {
      wheel.rotation.x = (wheel.rotation.x - movement / mount.r) % (2 * Math.PI);
      wheel.rotation.y = mount.front ? -ghost.steer : 0;
    }
  }
}
