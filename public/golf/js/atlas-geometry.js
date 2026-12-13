import { mapRoadRank } from './roam-map.js';
import { museumCampusWalks } from './museum-campus.js';
import { buildingPavements, pavementStations } from './pavement.js';
import { surveyedSidewalk } from './sidewalk-survey.js';

function shape(points, close) {
  const path = new Path2D();
  let left = Infinity,
    right = -Infinity,
    top = Infinity,
    bottom = -Infinity;
  points.forEach(([x, z], i) => {
    if (i) path.lineTo(x, z);
    else path.moveTo(x, z);
    left = Math.min(left, x);
    right = Math.max(right, x);
    top = Math.min(top, z);
    bottom = Math.max(bottom, z);
  });
  if (close) path.closePath();
  return { path, left, right, top, bottom };
}

// Cache world-space vectors. Zooming magnifies the surveyed shapes without softening their outlines.
const PAVING = {
  concrete: '#a8a598',
  asphalt: '#747d72',
  gravel: '#a39c82',
  paved: '#aaa68c',
};

function approachShape(spec, minWidth) {
  const stations = pavementStations(spec, minWidth);
  if (!stations.length) return null;
  const edge = side => stations.map(p => [p.x + p.nx * p.width * side, p.z + p.nz * p.width * side]);
  return shape([...edge(-0.5), ...edge(0.5).reverse()], true);
}

export class AtlasGeometry {
  constructor(course) {
    this.roads = [[], [], [], []];
    this.buildings = [];
    this.names = [];
    this.walks = [];
    this.lots = [];
    this.approaches = [];
    for (const spec of course.features?.surveyedPavement ?? []) {
      const colour = PAVING[spec.material];
      if (colour && spec.poly?.length >= 3) this.lots.push({ ...shape(spec.poly, true), colour });
    }
    for (const road of course.roads ?? []) {
      if (!road.pts?.length) continue;
      const walks = Array.isArray(road.sidewalkPaths)
        ? road.sidewalkPaths.map(({ path, width }) => ({ pts: path, width }))
        : ['left', 'right'].map(side => surveyedSidewalk(road, side)).filter(Boolean);
      for (const { pts, width } of walks) {
        if (pts?.length >= 2 && width > 0) this.walks.push({ ...shape(pts, false), width });
      }
      const rank = mapRoadRank(road.kind),
        geo = shape(road.pts, false);
      this.roads[rank].push({ ...geo, width: road.width ?? 5 });
      if (!rank || !road.name) continue;
      let longest = 0,
        mid,
        angle;
      for (let i = 1; i < road.pts.length; i++) {
        const [x, z] = road.pts[i - 1],
          dx = road.pts[i][0] - x,
          dz = road.pts[i][1] - z,
          d = Math.hypot(dx, dz);
        if (d <= longest) continue;
        longest = d;
        mid = [x + dx / 2, z + dz / 2];
        angle = Math.atan2(dz, dx);
        if (angle > Math.PI / 2) angle -= Math.PI;
        else if (angle < -Math.PI / 2) angle += Math.PI;
      }
      if (!mid) continue;
      const name = road.name.replace(
        /\b(Street|Road|Drive|Lane|Avenue|Terrace|Court|Boulevard)\b/g,
        (v) =>
          ({
            Street: 'St',
            Road: 'Rd',
            Drive: 'Dr',
            Lane: 'Ln',
            Avenue: 'Ave',
            Terrace: 'Ter',
            Court: 'Ct',
            Boulevard: 'Blvd',
          })[v]
      );
      this.names.push({ text: name, pos: mid, angle, rank, length: longest });
    }
    this.names.sort((a, b) => b.rank - a.rank || b.length - a.length);
    const air = course.airportMap; // airport-ground-map.js: aprons, runway and buildings stay crisp when zoomed in
    if (air) {
      for (const a of [...air.aprons, ...air.runways]) this.lots.push({ ...shape(a.poly, true), colour: PAVING.concrete });
      for (const b of air.buildings) this.buildings.push({ ...shape(b.poly, true), height: 6, fill: '#b9baa6' });
    }
    for (const b of course.buildings ?? []) {
      if (!b.poly?.length) continue;
      for (const walk of museumCampusWalks(b)) this.walks.push({ ...shape(walk.path, false), width: 1.55 });
      for (const [, spec, minWidth] of buildingPavements(b)) {
        const outline = approachShape(spec, minWidth);
        if (outline) this.approaches.push({ ...outline, colour: PAVING[spec.material] });
      }
      const height = Math.max(1, Math.min(18, b.height ?? 3)),
        res = b.kind === 'house',
        out = b.kind === 'garage' || b.kind === 'shed' || b.kind === 'carport';
      this.buildings.push({
        ...shape(b.poly, true),
        height,
        fill: b.venue ? '#c7b794' : res ? '#acb2a1' : out ? '#8e9d8e' : '#b9baa6',
      });
    }
  }
  paint(g, a, aerial, at) {
    const s = a.scale;
    if (s < 0.29) return;
    const [x0, z0] = a.worldAt(-12, -12),
      [x1, z1] = a.worldAt(a.width + 12, a.height + 12);
    const shows = (p) => p.right >= x0 && p.left <= x1 && p.bottom >= z0 && p.top <= z1;
    g.save();
    g.translate(...at([0, 0]));
    g.scale(s, s);
    g.lineJoin = 'round';
    g.lineCap = 'round';
    const detail = !aerial && s >= 1.05;
    if (detail) {
      for (const lot of this.lots.filter(shows)) {
        g.fillStyle = lot.colour;
        g.fill(lot.path);
      }
    }
    const fill = ['#77877d', '#a1ac9e', '#c0bfab', '#dfc58a'],
      edge = ['#44554c', '#536058', '#616454', '#7b714e'];
    for (let rank = aerial ? 1 : 0; rank < 4; rank++) {
      const visible = this.roads[rank].filter(shows);
      if (aerial) {
        g.strokeStyle = rank === 3 ? 'rgba(255,228,157,.70)' : 'rgba(243,237,213,.30)';
        for (const r of visible) {
          g.lineWidth = (rank === 3 ? 1.2 : 0.65) / s;
          g.stroke(r.path);
        }
        continue;
      }
      for (const r of visible) {
        g.strokeStyle = edge[rank];
        g.lineWidth = r.width * 0.76 + 1.3 / s;
        g.stroke(r.path);
      }
      for (const r of visible) {
        g.strokeStyle = fill[rank];
        g.lineWidth = r.width * 0.76;
        g.stroke(r.path);
      }
    }
    if (!aerial) {
      if (s >= 0.55) {
        if (detail) {
          for (const approach of this.approaches.filter(shows)) {
            g.fillStyle = approach.colour;
            g.fill(approach.path);
          }
        }
        g.strokeStyle = '#d2cfb7';
        for (const walk of this.walks.filter(shows)) {
          g.lineWidth = walk.width;
          g.stroke(walk.path);
        }
      }
      const visible = this.buildings.filter(shows);
      g.fillStyle = 'rgba(20,37,32,.42)';
      for (const b of visible) {
        const dx = Math.min(b.height * 0.5, 4.4),
          dz = dx * 0.84;
        g.translate(dx, dz);
        g.fill(b.path);
        g.translate(-dx, -dz);
      }
      for (const b of visible) {
        g.fillStyle = b.fill;
        g.fill(b.path);
        g.lineWidth = 0.68 / s;
        g.strokeStyle = 'rgba(40,56,48,.68)';
        g.stroke(b.path);
      }
    }
    g.restore();
  }
  streetNames(g, a, at, used) {
    if (a.scale < 0.4) return;
    const drawn = new Map(),
      w = a.width,
      h = a.height;
    g.save();
    g.font = '600 10px system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    for (const item of this.names) {
      if (item.rank === 1 && a.scale < 0.58) continue;
      const [x, y] = at(item.pos);
      if (x < 36 || x > w - 36 || y < 47 || y > h - 35) continue;
      const width = g.measureText(item.text).width + 6;
      if (item.length * a.scale < width * 0.76) continue;
      if (drawn.get(item.text)?.some(([px, py]) => Math.hypot(x - px, y - py) < 280)) continue;
      const co = Math.abs(Math.cos(item.angle)),
        si = Math.abs(Math.sin(item.angle)),
        rx = (co * width) / 2 + si * 6,
        ry = (si * width) / 2 + co * 6;
      if (
        used.some(([px, py, sx, sy]) => Math.abs(x - px) < rx + sx + 4 && Math.abs(y - py) < ry + sy + 4)
      )
        continue;
      used.push([x, y, rx, ry]);
      if (!drawn.has(item.text)) drawn.set(item.text, []);
      drawn.get(item.text).push([x, y]);
      g.save();
      g.translate(x, y);
      g.rotate(item.angle);
      g.lineWidth = 2.8;
      g.strokeStyle = '#32453b';
      g.strokeText(item.text, 0, 0);
      g.fillStyle = item.rank === 3 ? '#ffe0a4' : '#f4edda';
      g.fillText(item.text, 0, 0);
      g.restore();
    }
    g.restore();
  }
}
