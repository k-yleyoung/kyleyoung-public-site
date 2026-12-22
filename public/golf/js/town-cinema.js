import * as THREE from 'three';
import { stationRoom } from './town-stations.js';

export const FILMS = [
  {
    id: 'grand-drive',
    title: 'Grand Drive in Motion',
    subject: 'An aerial tour of the lanes, the cinema and the Y.',
    color: '#315b57',
  },
  {
    id: 'last-green',
    title: 'The Last Green',
    subject: 'Three views from the country club course.',
    color: '#635936',
  },
  {
    id: 'sunday-run',
    title: 'Sunday Run',
    subject: 'A Ferrari Roma takes the long way home.',
    color: '#704737',
  },
];
export const screenFilm = (number) => FILMS[(number - 1) % FILMS.length];
const screenNumber = (room) => Number(/^auditorium (\d+)$/.exec(room)?.[1]) || 0;

function poster(film) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 288;
  const c = canvas.getContext('2d');
  c.fillStyle = film.color;
  c.fillRect(0, 0, 512, 288);
  c.strokeStyle = '#dac392';
  c.strokeRect(14, 14, 484, 260);
  c.textAlign = 'center';
  c.fillStyle = '#f4e5c7';
  c.font = '15px sans-serif';
  c.fillText('CHILLICOTHE SHORTS', 256, 93);
  c.font = 'italic 32px Georgia';
  c.fillText(film.title, 256, 151);
  c.font = '14px sans-serif';
  c.fillText('Take a seat for the full screening', 256, 206);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// Only the occupied auditorium decodes video. Its wall and the seated view use the same player.
export class CinemaProjector {
  constructor(inside) {
    this.layout = inside.layout;
    this.screens = new Map();
    this.posters = FILMS.map(poster);
    for (const prop of inside.layout.props.filter((p) => p.kind === 'screen')) {
      const n = screenNumber(stationRoom(inside.layout, prop.x, prop.z));
      if (!n) continue;
      const h = prop.h * 0.71,
        w = Math.min(Math.max(prop.w, prop.d) * 0.9, (h * 16) / 9);
      const material = new THREE.MeshBasicMaterial({
        map: this.posters[(n - 1) % 3],
        toneMapped: false,
      });
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
      const offset = Math.min(prop.w, prop.d) / 2 + 0.029;
      plane.position.set(
        prop.x + Math.sin(prop.rot) * offset,
        prop.h * 0.55,
        prop.z - Math.cos(prop.rot) * offset
      );
      plane.rotation.y = Math.PI - prop.rot;
      plane.name = 'Projection screen ' + n;
      inside.group.add(plane);
      this.screens.set(n, material);
    }
  }
  follow(x, z) {
    if (!this.seated) this.select(screenNumber(stationRoom(this.layout, x, z)));
  }
  select(n) {
    if (n === this.current) return;
    this.stop();
    if (!this.screens.has(n)) return;
    this.current = n;
    const film = screenFilm(n),
      v = document.createElement('video');
    v.muted = true;
    v.loop = true;
    v.playsInline = true;
    v.preload = 'auto';
    v.src = new URL('./films/' + film.id + '.mp4', import.meta.url).href;
    this.video = v;
    this.texture = new THREE.VideoTexture(v);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    v.addEventListener(
      'loadeddata',
      () => {
        if (this.video === v) this.screens.get(n).map = this.texture;
      },
      { once: true }
    );
    void v.play().catch(() => {});
  }
  takeSeat(n) {
    this.select(n);
    const v = this.video;
    if (!v) return null;
    this.seated = true;
    v.loop = false;
    v.currentTime = 0;
    void v.play().catch(() => {});
    return v;
  }
  leaveSeat() {
    this.seated = false;
    if (!this.video) return;
    this.video.muted = true;
    this.video.loop = true;
    if (this.video.ended) this.video.currentTime = 0;
    void this.video.play().catch(() => {});
  }
  stop() {
    if (this.current) this.screens.get(this.current).map = this.posters[(this.current - 1) % 3];
    if (this.video) {
      this.video.pause();
      this.video.removeAttribute('src');
      this.video.load();
    }
    this.texture?.dispose();
    this.video = null;
    this.texture = null;
    this.current = 0;
    this.seated = false;
  }
  dispose() {
    this.stop();
    for (const texture of this.posters) texture.dispose();
  }
}
