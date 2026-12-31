// Which cars and people can reach this frame's picture. They are drawn in instanced batches, which three.js
// cannot cull one by one, so everybody behind the camera was still sent through every vertex shader.
//
// A body counts when it is inside the view, or when the shadow it throws along the sun could be: both ends of
// the sphere swept from the body to where its shadow lands are tested against each side of the view, so a body
// is only left out when no part of that sweep can show. The view is a little wider than the camera's own (SPREAD),
// because the wide shadow map is up to three frames old while the camera turns.
import * as THREE from 'three';
import { sunDirection } from './terrain.js';
import { directSun, lowSunDirection } from './weather-light.js';

const SPREAD = 1.15;
/** Ground may fall away from a body: its shadow is taken this much longer than on level ground. */
const REACH = 1.5;

export class InView {
  constructor() {
    this.active = false;
    this.planes = new Float64Array(20);
    this.shift = new THREE.Vector3(); // how far a shadow lands from the body, per metre of height
    this.eye = new THREE.Vector3();
    this._m = new THREE.Matrix4();
    this._p = new THREE.Matrix4();
    this._noon = sunDirection().clone();
    this._low = new THREE.Vector3();
    this._sun = new THREE.Vector3();
  }

  /** Test nothing: every body is drawn (another camera, such as a car mirror, sees this frame too). */
  off() { this.active = false; return this; }

  /** Take a camera and the weather for the bodies of one frame. */
  set(camera, weather = null) {
    camera.updateMatrixWorld();
    const p = this._p.copy(camera.projectionMatrix), e = p.elements;
    e[0] /= SPREAD; e[5] /= SPREAD;
    const m = this._m.copy(camera.matrixWorld).invert().premultiply(p).elements;
    for (let k = 0; k < 5; k++) { // left, right, bottom, top, near
      const row = k >> 1, sign = k & 1 ? -1 : 1, o = k * 4;
      const a = m[3] + sign * m[row], b = m[7] + sign * m[4 + row], c = m[11] + sign * m[8 + row], d = m[15] + sign * m[12 + row];
      const l = Math.hypot(a, b, c) || 1;
      this.planes[o] = a / l; this.planes[o + 1] = b / l; this.planes[o + 2] = c / l; this.planes[o + 3] = d / l;
    }
    this.eye.setFromMatrixPosition(camera.matrixWorld);
    const night = weather?.night ?? 0;
    lowSunDirection(this._low, night, weather?.morning);
    const sun = directSun(this._sun, this._noon, this._low, weather?.twilight ?? 0, night);
    // Keep the whole sweep even as a shadow fades. The spread covers the
    // previous cascade too, and the body end always includes ambient contact.
    this.shift.set(-REACH * sun.x / sun.y, -REACH, -REACH * sun.z / sun.y);
    this.active = true;
    return this;
  }

  /** Whether a body of radius `r` around (x, y, z), standing `h` high, or its shadow can be in the picture. */
  has(x, y, z, r, h) {
    if (!this.active) return true;
    const P = this.planes, sx = this.shift.x * h, sy = this.shift.y * h, sz = this.shift.z * h;
    for (let o = 0; o < 20; o += 4) {
      const a = P[o], b = P[o + 1], c = P[o + 2], d = a * x + b * y + c * z + P[o + 3];
      if (d < -r && d + a * sx + b * sy + c * sz < -r) return false;
    }
    return true;
  }
}
