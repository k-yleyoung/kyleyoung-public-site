// Overhead wires without jaggies. A wire is 2-5 cm thick: from 25 m on it is thinner than a pixel, and drawn as plain
// triangles it breaks into crawling dashes. Here every wire turns to the camera, is never thinner than a pixel, and
// fades by the share of that pixel it really covers, so it thins out with distance the way it does in a photo.
//
// The wires stay in the vertex buffers of their street tile and only have their own index. destruct-fixtures.js takes
// a knocked-down pole out of those buffers by position; its wires go with it.
import * as THREE from 'three';
import { GeoBuffer } from './houses.js';
import { ATMOSPHERE_GLSL } from './terrain.js';

// Beyond this even the thickest cable covers less than a fifth of a pixel; it has faded out by then.
export const WIRE_RANGE = 260;
const THICKEST = 0.055, SHORTEST = 0.5, DARK = 0.07;

/**
 * The thickness of a wire, or 0 for anything else. streetkit.js, transmission-poles.js and utility-lines.js all hang a
 * wire as long, thin, dark ribbons without texture coordinates: [from, to, to across the wire, from across the wire].
 */
function wireThickness([a, b, c, d], color) {
  const across = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], along = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const t = Math.hypot(...across), l = Math.hypot(...along);
  if (!(t > 0.005 && t < THICKEST && l > SHORTEST) || Math.max(...color) > DARK) return 0;
  if (across.some((v, k) => Math.abs(c[k] - b[k] - v) > 1e-6)) return 0;
  return Math.abs(across[0] * along[0] + across[1] * along[1] + across[2] * along[2]) < 0.7 * t * l ? t : 0;
}

/** A GeoBuffer for street furniture that keeps the wires' triangles apart in `wires`. */
export class StreetBuffer extends GeoBuffer {
  constructor() { super(); this.wires = []; this.hung = []; }

  face(pts, color, mat, uvs, eaveY = null) {
    const t = uvs || pts.length !== 4 ? 0 : wireThickness(pts, color);
    if (!t) return super.face(pts, color, mat, uvs, eaveY);
    const [a, b, c, d] = pts, up = d[1] - a[1];
    const middle = [a[0] + d[0], a[1] + d[1], a[2] + d[2], b[0] + c[0], b[1] + c[1], b[2] + c[2]].map(v => v / 2);
    if (Math.abs(up) < 0.2 * t) {
      // The flat one of two crossed ribbons: the other is this wire already, turned to the camera.
      if (this.hung.some(m => m.every((v, k) => Math.abs(v - middle[k]) < 1e-3))) return;
      return super.face(pts, color, mat, uvs, eaveY);
    }
    // A span comes in up to eight pieces, first all of them on edge, then all of them flat.
    if (this.hung.push(middle) > 8) this.hung.shift();
    const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), base = this.pos.length / 3, upper = up < 0 ? 1 : -1;
    // The normal holds the direction of the wire, uv its radius and the edge (+1 upper, -1 lower).
    pts.forEach((p, i) => this.vertex(p, (b[0] - a[0]) / l, (b[1] - a[1]) / l, (b[2] - a[2]) / l, color, mat, [t / 2, i < 2 ? upper : -upper]));
    this.wires.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
}

export function wireMaterial(weather) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uFogColor: weather.uFogColor, uFogDensity: weather.uFogDensity, uNight: weather.uNight,
      // Pixels per metre at one metre: set per draw, because the picture may be drawn at another size than the canvas.
      uPixels: { value: 900 },
    },
    vertexShader: /* glsl */ `
      uniform float uPixels, uFogDensity;
      varying vec3 vLight;
      varying float vAcross, vRadius, vHaze, vReach;
      ${ATMOSPHERE_GLSL}
      void main() {
        vec3 centre = position - vec3(0.0, uv.y * uv.x, 0.0);
        vec4 view = viewMatrix * vec4(centre, 1.0);
        float d = length(view.xyz), pixels = uPixels / max(-view.z, 0.2);
        vec3 side = cross(mat3(viewMatrix) * normal, view.xyz);
        side /= max(length(side), 1e-5);
        vRadius = uv.x * pixels;
        float reach = max(vRadius, 0.5) + 0.5;
        vAcross = uv.y * reach;
        view.xyz += side * (vAcross / pixels);
        vLight = color;
        vReach = 1.0 - smoothstep(${(0.6 * WIRE_RANGE).toFixed(1)}, ${WIRE_RANGE.toFixed(1)}, d);
        vHaze = aerialHaze(d, cameraPosition.y, centre.y, uFogDensity).g;
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uFogColor;
      uniform float uNight;
      varying vec3 vLight;
      varying float vAcross, vRadius, vHaze, vReach;
      void main() {
        float cover = clamp(max(vRadius, 0.5) + 0.5 - abs(vAcross), 0.0, 1.0) * min(1.0, vRadius * 2.0) * vReach;
        gl_FragColor = vec4(mix(vLight * mix(1.2, 0.12, uNight), uFogColor, vHaze), cover);
        #include <colorspace_fragment>
      }`,
    vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide,
  });
}

const size = new THREE.Vector2();
function measurePixels(renderer, _scene, camera) {
  const target = renderer.getRenderTarget();
  const height = target ? target.height : renderer.getDrawingBufferSize(size).y;
  this.material.uniforms.uPixels.value = 0.5 * height * camera.projectionMatrix.elements[5];
}

/** The wires of a tile, drawn from the tile's own `geometry`; null without wires. Dispose of both together. */
export function wireMesh(buf, geometry, material) {
  if (!buf.wires.length) return null;
  const own = new THREE.BufferGeometry(), { position, normal, uv, color } = geometry.attributes;
  for (const [name, attribute] of Object.entries({ position, normal, uv, color })) own.setAttribute(name, attribute);
  const Type = position.count > 65535 ? Uint32Array : Uint16Array;
  own.setIndex(new THREE.BufferAttribute(new Type(buf.wires), 1));
  own.boundingSphere = geometry.boundingSphere;
  const mesh = new THREE.Mesh(own, material);
  mesh.name = 'power lines';
  mesh.matrixAutoUpdate = false;
  // No cast shadow: from 8 m up, the width of the sun blurs a 3 cm wire away.
  mesh.onBeforeRender = measurePixels;
  return mesh;
}

/**
 * One hidden wire that stays in the scene, so the wires' program is made with the others behind the loading screen
 * (program-warmup.js) and not in the frame that first streams in a street with poles.
 */
export function wireSample(material) {
  const buf = new StreetBuffer();
  buf.face([[0, 1, 0], [1, 1, 0], [1, 0.98, 0], [0, 0.98, 0]], [0, 0, 0], 0);
  const mesh = wireMesh(buf, buf.toGeometry(), material);
  mesh.visible = false;
  return mesh;
}
