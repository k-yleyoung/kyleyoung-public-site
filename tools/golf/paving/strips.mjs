// Lanes, sidewalks, drives and walks along every town street, read from the paving maps.
import { writeFileSync } from 'node:fs';
import { M, px, resample, median, TOWN, tileAt, leafOff, W } from './base.mjs';
import { P, L, S, buildingAt, inside, otherRoad, smooth, dp, r1 } from './geo.mjs';
import { WALKS, NOLANE } from './hand.mjs';
export const out = { lanes: [], walks: [], drives: [], paths: [] };
const off = (p, d) => [p.x - p.tz * d, p.z + p.tx * d];
const SKIPNAME = /Expressway|Highway|Liv \d|State Route/;
for (const [ri, r] of M.roads.entries()) {
  if (!TOWN.has(r.kind) || r.bridge) continue;
  const st = resample(r.pts, .5), half = r.width / 2, rural = r.kind === 'trunk' || SKIPNAME.test(r.name ?? '') || !r.name;
  if (st.length < 12) continue; const t0 = tileAt(st[st.length >> 1].x, st[st.length >> 1].z); if (!t0) continue;
  const split = leafOff(t0) ? 167 : 150, tone = median(st.map(p => L(p.x, p.z))), dark = tone < split;
  for (const side of [-1, 1]) {
    // --- parking lanes: how far the street's own paving runs past the mapped carriageway
    const free = st.map(p => { const [x, z] = off(p, (half + .5) * side), s = S(x, z); return s === 0 || s === 7; });
    const E = st.map((p, i) => { if (!free[i]) return null; let run = 0; for (let d = half - .7; d < half + 9; d += 1 / 3) { const [x, z] = off(p, d * side), q = P(x, z), l = L(x, z); const end = (q < .45 && l > 78) || (dark && q > .5 && l > split + 4); run = end ? run + 1 : 0; if (run >= 3) return d - 2 / 3; } return null; });
    const e = smooth(E, 14).map((v, i) => { if (v == null || !free[i]) return null; let lim = v; for (let d = half + .3; d < v; d += .33) { const [x, z] = off(st[i], d * side); if (S(x, z) !== 0 || buildingAt(x, z)) { lim = d - .35; break; } } return lim - half; });
    const K = st.map((_, i) => half); let from = -1;
    if (!rural && r.width < 10) for (let i = 0; i <= st.length; i++) {
      const ok = i < st.length && e[i] != null && e[i] >= 1.1 && !NOLANE.some(([a, b, c, d]) => st[i].x > a && st[i].x < c && st[i].z > b && st[i].z < d);
      if (ok && from < 0) from = i;
      if (!ok && from >= 0) { if ((i - from) * .5 >= 12) { const xs = [], ys = []; for (let j = from; j < i; j++) { xs.push(j); ys.push(e[j]); K[j] = half + e[j]; } 
        const q = [...ys].sort((a, b) => a - b), md = q[q.length >> 1]; if (md < 1.3) { from = -1; continue; } const flat = q[Math.floor(q.length * .85)] - q[Math.floor(q.length * .15)] < 1.1; if (flat) ys.fill(md);
        for (let j = from; j < i; j++) K[j] = half + ys[j - from]; const idx = flat ? [0, xs.length - 1] : dp(xs, ys, .7); const bend = []; for (let q = 1; q < idx.length; q++) { bend.push(idx[q - 1]); const n = Math.ceil((xs[idx[q]] - xs[idx[q - 1]]) * .5 / 40); for (let m = 1; m < n; m++) bend.push(Math.round(idx[q - 1] + (idx[q] - idx[q - 1]) * m / n)); } bend.push(idx.at(-1));
        // follow the road's own bends
        const keep = new Set(bend); for (let q = 1; q < xs.length - 1; q++) { const a = st[xs[q - 1]], b = st[xs[q + 1]]; if (Math.abs(a.tx * b.tz - a.tz * b.tx) > .035 && ![...keep].some(k => Math.abs(k - q) < 5)) keep.add(q); }
        const ids = [...keep].sort((a, b) => a - b); out.lanes.push({ road: r.id, ri, side, name: r.name, sections: ids.map(q => [off(st[xs[q]], (half - .1) * side), off(st[xs[q]], (half + ys[q]) * side)]) }); } from = -1; }
    }
    // --- sidewalks: a narrow paved ridge along the street
    const D = []; for (let d = .6; d <= 9.4; d += 1 / 3) D.push(d);
    if (!rural) {
      const raw = st.map((p, i) => D.map(d => { let a = 0, b = 0, c = 0, base = K[i] + d; for (const o of [-.33, 0, .33]) { a += P(...off(p, (base + o) * side)); } for (const o of [1.2, 1.55]) { b += P(...off(p, (base - o) * side)); c += P(...off(p, (base + o) * side)); } return a / 3 - Math.max(b, c) / 2; }));
      const n = 9, R = D.map((_, k) => { const c = [0]; raw.forEach((row, i) => c.push(c[i] + row[k])); return st.map((_, i) => { const a = Math.max(0, i - n), b = Math.min(st.length, i + n + 1); return (c[b] - c[a]) / (b - a); }); });
      const cost = D.map((_, k) => [-R[k][0]]), back = D.map(() => [k => k]); const prev = [];
      for (let i = 1; i < st.length; i++) { const pr = []; for (let k = 0; k < D.length; k++) { let m = 1e9, a = k; for (let q = Math.max(0, k - 2); q <= Math.min(D.length - 1, k + 2); q++) { const v = cost[q][i - 1] + Math.abs(q - k) * .55; if (v < m) { m = v; a = q; } } cost[k][i] = m - R[k][i]; pr.push(a); } prev.push(pr); }
      let k = 0; for (let q = 1; q < D.length; q++) if (cost[q].at(-1) < cost[k].at(-1)) k = q; const ks = [k]; for (let i = st.length - 1; i > 0; i--) { k = prev[i - 1][k]; ks.unshift(k); }
      const good = ks.map((k, i) => R[k][i] > .3), runs = [];
      // Block by block: photos show these walks unbroken from corner to corner, so a block seen in part gets the whole run.
      const cross = st.map(p => otherRoad(p.x, p.z, ri, r.name) < 0); const seen = /^(East Bridge|Webster|Jackson|Clay|(West )?Calhoun|Dickinson|Graves|Bryan|Cherry|Commercial|Ann|Vine|West 3rd) St/.test(r.name ?? '') ? .16 : .42;
      const shown = i => { const [x, z] = off(st[i], (K[i] + 3) * side); return WALKS.some(([a, b, c, d]) => x > a && x < c && z > b && z < d); };
      const part = (a, b) => { let u = -1, v = -1; for (let q = a; q <= b; q++) if (shown(q)) { if (u < 0) u = q; v = q; } return v - u >= 32 ? [u, v] : null; }; // the length of a block a photo shows
      for (let i = 0, a = -1; i <= st.length; i++) { const open = i < st.length && !cross[i]; if (open && a < 0) a = i; if (open || a < 0) continue; let b = i - 1; const n = b - a + 1; let g = 0, f = -1, l = -1; for (let q = a; q <= b; q++) if (good[q]) { g++; if (f < 0) f = q; l = q; }
        if (n * .5 >= 24 && (g / n >= seen || shown((a + b) >> 1))) { if (!g) { const usual = D.findIndex(d => d > 3.3); for (let q = a; q <= b; q++) ks[q] = usual; } runs.push([a, b, g / n]); }
        else if (part(a, b)) { const [u, v] = part(a, b); let h = 0; for (let q = u; q <= v; q++) h += good[q]; if (!h) { const usual = D.findIndex(d => d > 3.3); for (let q = u; q <= v; q++) ks[q] = usual; } runs.push([u, v, h / (v - u + 1) - 1e-6]); }
        else { let s0 = -1, gap = 0; for (let q = a; q <= b + 1; q++) { if (q <= b && good[q]) { if (s0 < 0) s0 = q; gap = 0; } else if (s0 >= 0 && (++gap > 28 || q === b + 1)) { runs.push([s0, q - gap, 1]); s0 = -1; gap = 0; } } } a = -1; }
      for (const [a, b, block] of runs) { if ((b - a) * .5 < 16) continue; const share = ks.slice(a, b).filter((_, q) => good[a + q]).length / (b - a); if (share < .55 && block === 1) continue;
        { const at = []; for (let i = a; i <= b; i++) if (good[i]) at.push(D[ks[i]]); const m = median(at); let last = -1; for (let i = a; i <= b; i++) if (good[i] && Math.abs(D[ks[i]] - m) < 1.6) { if (last < 0) for (let q = a; q < i; q++) ks[q] = ks[i]; else for (let q = last + 1; q < i; q++) ks[q] = Math.round(ks[last] + (ks[i] - ks[last]) * (q - last) / (i - last)); last = i; } if (last >= 0) for (let q = last + 1; q <= b; q++) ks[q] = ks[last]; }
        const xs = [], ys = []; for (let i = a; i <= b; i++) { xs.push(i); ys.push(K[i] + D[ks[i]]); } const ym = smooth(ys, 6); const idx = dp(xs, ym, .4); const keep = new Set(idx);
        for (let q = 1; q < xs.length - 1; q++) { const u = st[Math.max(0, xs[q] - 1)], v = st[Math.min(st.length - 1, xs[q] + 1)]; if (Math.abs(u.tx * v.tz - u.tz * v.tx) > .035 && ![...keep].some(k => Math.abs(k - q) < 6)) keep.add(q); }
        const ids = [...keep].sort((x, y) => x - y), pts = ids.map(q => off(st[xs[q]], ym[q] * side)); const mapped = xs.filter((i, q) => { const [x, z] = off(st[i], ym[q] * side); const s = S(x, z); return s !== 0; }).length / xs.length;
        out.walks.push({ road: r.id, ri, side, name: r.name, pts, score: +share.toFixed(2), mapped: +mapped.toFixed(2), offset: r1(median(ym) - half) }); }
    }
    // --- mouths of drives and front walks through the verge
    const verge = st.map((p, i) => { if (!free[i]) return -1; let q = 0, n = 0; for (const d of [.7, 1.1, 1.5, 1.9]) { q += P(...off(p, (K[i] + d) * side)); n++; } return q / n; });
    const on = verge.map(v => v > .52); for (let i = 1; i < on.length - 1; i++) if (!on[i] && on[i - 1] && on[i + 1] && verge[i] >= 0) on[i] = true;
    for (let i = 0, a = -1; i <= on.length; i++) {
      if (on[i] && a < 0) a = i; if (on[i] || a < 0) continue; const b = i - 1, w0 = (b - a + 1) * .5; const from = a; a = -1;
      if (w0 < 1 || w0 > 11 || from === 0 || b === on.length - 1) continue;
      const m = st[(from + b) >> 1], k0 = K[(from + b) >> 1], O = [m.x, m.z], N = [-m.tz * side, m.tx * side], T = [m.tx, m.tz]; const at = (s, d) => [O[0] + T[0] * s + N[0] * d, O[1] + T[1] * s + N[1] * d];
      const walkish = w0 <= 2; let c = 0, w = w0, bad = 0, ends = 'faded'; const rows = [];
      for (let d = k0 + .4; d < k0 + 62; d += .5) {
        const mid = at(c, d), bl = buildingAt(...mid); if (bl) { ends = 'wall'; out.last = bl.id; rows.end = { d, b: bl.n }; break; } const s = S(...mid); if (s === 8 || s === 6 || s === 9) { ends = s === 8 ? 'road' : 'blocked'; break; }
        const reach = w / 2 + 4; const seg = []; let cur = null; for (let u = c - reach; u <= c + reach; u += 1 / 3) { const q = at(u, d), ok = P(...q) > .5 && !buildingAt(...q); if (ok) { if (!cur) cur = [u, u]; cur[1] = u; } else if (cur && P(...at(u + 1 / 3, d)) <= .5) { seg.push(cur); cur = null; } } if (cur) seg.push(cur);
        let best = null, bo = .3; for (const g of seg) { const o = Math.min(g[1], c + w / 2) - Math.max(g[0], c - w / 2) + 1 / 3; if (o > bo) { bo = o; best = g; } }
        const gw = best ? best[1] - best[0] + 1 / 3 : 0; const maxw = walkish ? Math.max(2.3, w * 1.6) : Math.max(w * 1.45, w + 1.6);
        if (best && gw <= maxw && gw >= w * .45) { const cc = (best[0] + best[1]) / 2, move = Math.max(-.4, Math.min(.4, cc - c)); c += move * .6; if (d > k0 + 2) w += (gw - w) * .08; rows.push([d, cc, gw]); bad = 0; }
        else { bad++; rows.push(null); if (bad > (walkish ? 7 : best ? 8 : 11)) { ends = best ? 'open' : 'faded'; break; } }
      }
      while (rows.length && !rows.at(-1)) rows.pop(); const good = rows.filter(Boolean); const len = good.length ? good.at(-1)[0] - k0 : 0;
      if (len < (walkish ? 2 : 4) || good.length / rows.length < .5) continue; if (walkish && (len > 30 && ends !== 'wall')) continue; if (ends === 'road' && len > 40) continue;
      // straight unless the ground says otherwise
      const xs = good.map(g => g[0]), cs = good.map(g => g[1]); const mx = xs.reduce((a, b) => a + b, 0) / xs.length; let sl = 0, ic = median(cs);
      if (len > 5) { const sx = xs.reduce((a, x) => a + (x - mx) ** 2, 0), sy = xs.reduce((a, x, i) => a + (x - mx) * (cs[i] - ic), 0); sl = sy / sx; ic = cs.reduce((a, b) => a + b, 0) / cs.length; if (Math.abs(sl) < .035) { sl = 0; ic = median(cs); } }
      const resid = Math.max(...smooth(cs.map((c, i) => Math.abs(c - ic - sl * (xs[i] - mx))), 2).filter(v => v != null)); const body = good.filter(g => g[0] > k0 + 2.5); const width = median((body.length > 2 ? body : good).map(g => g[2])), mouth = median(good.slice(0, 3).map(g => g[2]));
      let stops; if (resid < 1.05 || walkish || len < 9) stops = [half - .05, xs.at(-1) + .25].map(d => [ic + sl * (d - mx), d]); else { const ym = smooth(cs, 3); const idx = dp(xs, ym, .5); stops = idx.map(i => [ym[i], xs[i]]); stops[0] = [ym[idx[0]], half - .05]; stops.at(-1)[1] += .25; }
      if (ends === 'wall' && rows.end.d - stops.at(-1)[1] < 3) stops.at(-1)[1] = rows.end.d + .1;
      const widths = stops.map(() => width); if (!walkish && mouth > width + .7) { const d1 = Math.min(k0 + 2.2, (stops[0][1] + stops[1][1]) / 2), f = (d1 - stops[0][1]) / (stops[1][1] - stops[0][1]); stops.splice(1, 0, [stops[0][0] + (stops[1][0] - stops[0][0]) * f, d1]); widths.unshift(Math.min(mouth, width + 2.4)); widths.length = stops.length; widths[1] = width; }
      if (!walkish && width > 6.2 && (resid > 1.05 || len > 32)) continue; // a yard or a lot, not a drive: the lot tracer has it
      const path = stops.map(([s, d]) => at(s, d)); if (Math.abs(sl) > .75) continue;
      if (otherRoad(...path[0], ri, r.name) < 5.5 || otherRoad(...at(ic, k0 + 3), ri, r.name) < width / 2 + .5 || otherRoad(...path.at(-1), ri, r.name) < 1.2 && len < 12) continue;
      // is it really a strip: paved within, not beside
      let pin = 0, pout = 0, pn = 0, have = 0; for (let q = 1; q < path.length; q++) { const [ax, az] = path[q - 1], [bx, bz] = path[q], l = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / l, uz = (bz - az) / l; for (let e = q === 1 ? k0 - half + .5 : .25; e < l; e += .5) { const X = ax + ux * e, Z = az + uz * e; pn++; for (const f of [-.3, 0, .3]) pin += P(X - uz * width * f, Z + ux * width * f) / 3; pout += Math.min(P(X - uz * (width / 2 + 1), Z + ux * (width / 2 + 1)), P(X + uz * (width / 2 + 1), Z - ux * (width / 2 + 1))) * .5 + .25 * (P(X - uz * (width / 2 + 1), Z + ux * (width / 2 + 1)) + P(X + uz * (width / 2 + 1), Z - ux * (width / 2 + 1))); if (S(X, Z) === 7) have++; } }
      pin /= pn; pout /= pn; if (!(pin > .55) || pin - pout < (walkish ? .4 : .22)) continue; const tones = good.map(g => L(...at(g[1], g[0]))), warm = good.map(g => px('w', ...at(g[1], g[0]))); 
      (walkish || width < 1.9 ? out.paths : out.drives).push({ road: r.id, ri, side, name: r.name, path, widths, len: r1(len), ends, wall: rows.end ? M.buildings[rows.end.b].id : undefined, fill: +(good.length / rows.length).toFixed(2), resid: +resid.toFixed(2), L: median(tones), warm: median(warm) - 100, off: leafOff(t0), kerb: k0 - half, pin: +pin.toFixed(2), pout: +pout.toFixed(2), have: +(have / pn).toFixed(2) });
    }
  }
}
delete out.last; writeFileSync(`${W}/strips.json`, JSON.stringify(out));
console.log(Object.entries(out).map(([k, v]) => `${k} ${v.length}`).join(', ')); console.log('drive ends', out.drives.reduce((o, d) => (o[d.ends] = (o[d.ends] ?? 0) + 1, o), {}), 'median width', median(out.drives.map(d => d.widths.at(-1))), 'median length', median(out.drives.map(d => d.len)));
