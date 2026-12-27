// The faces of photographed buildings, and strips of ground, as rows of numbers. A face is written as [[[x, y, z], ...], colour, material];
// the town has 60,000 of them, and as lists in lists they take four times the room. Phones pack them once the map is
// ready: industrial-road.js, which draws them, goes through them one by one in either form.

class PackedFaces {
  constructor(faces, points) {
    this.length = faces.length;
    this.starts = new Uint32Array(faces.length + 1);
    // Measured from the first corner, so that small numbers keep a hundredth of a millimetre.
    this.origin = faces[0][0][0];
    this.at = new Float32Array(3 * points);
    this.paints = []; // colour and material of each run of faces that share them, and the face it begins with
    this.runs = [];
    const { starts, at, origin: [ox, oy, oz] } = this;
    let n = 0, colour, material;
    for (let i = 0; i < faces.length; i++) {
      const face = faces[i], pts = face[0];
      for (let k = 0; k < pts.length; k++) {
        const p = pts[k];
        at[n++] = p[0] - ox;
        at[n++] = p[1] - oy;
        at[n++] = p[2] - oz;
      }
      starts[i + 1] = n / 3;
      if (i && face[1] === colour && face[2] === material) continue;
      this.paints.push([colour = face[1], material = face[2]]);
      this.runs.push(i);
    }
  }
  * [Symbol.iterator]() {
    const [ox, oy, oz] = this.origin;
    for (let i = 0, run = 0; i < this.length; i++) {
      if (this.runs[run + 1] === i) run++;
      const pts = [];
      for (let k = this.starts[i]; k < this.starts[i + 1]; k++) pts.push([ox + this.at[3 * k], oy + this.at[3 * k + 1], oz + this.at[3 * k + 2]]);
      yield [pts, ...this.paints[run]];
    }
  }
}

/** How many corners the faces have, or 0 if they are not plain lists of [x, y, z]. */
function corners(faces) {
  let n = 0;
  if (Array.isArray(faces)) for (const [pts] of faces) {
    for (let k = 0; k < pts.length; k++) if (pts[k].length !== 3) return 0;
    n += pts.length;
  }
  return n;
}

/** Pack the faces of every photographed building in place. A group that two buildings share is packed once. */
export function packBuildingFaces(buildings) {
  for (const b of buildings) for (const groups of [b.industrialSite?.groups, b.fit?.streetDetails]) {
    for (const g of groups ?? []) {
      const points = corners(g.faces);
      if (points) g.faces = new PackedFaces(g.faces, points);
    }
  }
}

/** Strips of ground, each `{ sections: [[left, right], ...] }` with points [x, z], gone through in the same way as the list. */
class PackedStrips {
  constructor(strips) {
    this.length = strips.length;
    this.starts = new Uint32Array(strips.length + 1);
    strips.forEach(({ sections }, i) => { this.starts[i + 1] = this.starts[i] + sections.length; });
    this.at = new Float32Array(4 * this.starts[strips.length]);
    let n = 0;
    for (const { sections } of strips) for (const [[ax, az], [bx, bz]] of sections) { this.at.set([ax, az, bx, bz], n); n += 4; }
  }
  * [Symbol.iterator]() {
    const { starts, at } = this;
    for (let i = 0; i < this.length; i++) {
      const sections = [];
      for (let k = 4 * starts[i]; k < 4 * starts[i + 1]; k += 4) sections.push([[at[k], at[k + 1]], [at[k + 2], at[k + 3]]]);
      yield { sections };
    }
  }
}

/** The strips packed, or as they are when one is more than a row of left and right points. */
export const packStrips = (strips) => (strips?.length && strips.every(({ sections }) => sections.every((s) => s.length === 2 && s[0].length === 2 && s[1].length === 2)) ? new PackedStrips(strips) : strips);
