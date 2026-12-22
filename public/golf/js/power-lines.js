// Overhead wires without jaggies. A wire is 2-3 cm thick: from 25 m on it is thinner than a pixel, and drawn as plain
// triangles it breaks into crawling dashes. Here every wire turns to the camera, is never thinner than a pixel, and
// fades by the share of that pixel it really covers, so it thins out with distance the way it does in a photo.
//
// The wires stay in the vertex buffers of their street tile and only have their own index. destruct-fixtures.js takes
// a knocked-down pole out of those buffers by position; its wires go with it.
import * as THREE from 'three';
import { GeoBuffer } from './houses.js';
import { ATMOSPHERE_GLSL } from './terrain.js';

const THICKEST = 0.035;
// Beyond this a wire covers less than a tenth of a pixel, even on a large screen.
export const WIRE_RANGE = 260;

// streetkit.js hangs a wire as upright quads: [from, to, to lowered by the thickness, from lowered by the thickness].
function wireThickness(pts, color) {
  if (pts.length !== 4 || Math.max(...color) > 0.03) return 0;
  const [a, b, c, d] = pts, t = a[1] - d[1];
  if (!(t > 0.005 && t <= THICKEST) || Math.abs(b[1] - c[1] - t) > 1e-6) return 0;
  if (a[0] !== d[0] || a[2] !== d[2] || b[0] !== c[0] || b[2] !== c[2]) return 0;
  return Math.hypot(b[0] - a[0], b[2] - a[2]) > 0.5 ? t : 0;
}

/** A GeoBuffer for street furniture that keeps the wires' triangles apart in `wires`. */
export class StreetBuffer extends GeoBuffer {
  constructor() { super(); this.wires = []; }

  face(pts, color, mat, uvs, eaveY = null) {
    const t = wireThickness(pts, color);
    if (!t) return super.face(pts, color, mat, uvs, eaveY);
    const [a, b] = pts, dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz), base = this.pos.length / 3;
    // The normal holds the direction of the wire, uv its radius and the edge (+1 upper, -1 lower).
    pts.forEach((p, i) => this.vertex(p, dx / l, (b[1] - a[1]) / l, dz / l, color, mat, [t / 2, i < 2 ? 1 : -1]));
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
      varying float vAcross, vRadius, vHaze;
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
        vHaze = aerialHaze(d, cameraPosition.y, centre.y, uFogDensity);
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uFogColor;
      uniform float uNight;
      varying vec3 vLight;
      varying float vAcross, vRadius, vHaze;
      void main() {
        float cover = clamp(max(vRadius, 0.5) + 0.5 - abs(vAcross), 0.0, 1.0) * min(1.0, vRadius * 2.0);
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
