#!/usr/bin/env python3
"""Make the baked airport ground agree with the drawn paving.

The airfield's paving is drawn as its own mesh from the traced outlines (public/golf/js/airport-ground-paved.js). Two baked
files still held an older, blobby copy of it: the walking surface (data2/airport/surface.bin.gz, 1 m cells) and the hard
ground in the terrain's finish texture (data2/airport/ground-finish.webp, 2 m pixels), which showed as a wavy concrete
fringe round every apron. This rewrites both from the outlines; rerun it after changing them.

    /usr/bin/python3 tools/golf/airport_surface.py          (needs node, numpy and Pillow with WebP)
"""
import gzip, json, pathlib, subprocess
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = pathlib.Path(__file__).resolve().parents[2]
DATA = ROOT / 'public/golf/data2/airport'
ROUGH, PATH, ROAD, BUILDING = 0, 7, 8, 9
# The part of the tract the airfield covers; the farm drives further out keep their traced ground.
FIELD = (4680, 2500, 5490, 3640)

plan, walls = json.loads(subprocess.run(['node', '--import', './tests/golf/three-register.mjs', '-e', '''
  const { pavementPlan } = await import('./public/golf/js/airport-ground-paving.js');
  const { BUILDINGS, rectangle } = await import('./public/golf/js/airport-buildings-data.js');
  process.stdout.write(JSON.stringify([pavementPlan().pieces.map((p) => p.poly), BUILDINGS.map((b) => rectangle(b))]));
''', '--input-type=module'], cwd=ROOT, check=True, capture_output=True, text=True).stdout)


def mask(polys, x0, z0, w, h, cell, over=4):
    """Share of each cell under the polygons, from an oversampled drawing of them."""
    img = Image.new('L', (w * over, h * over), 0)
    draw = ImageDraw.Draw(img)
    for poly in polys:
        draw.polygon([((x - x0) / cell * over - 0.5, (z - z0) / cell * over - 0.5) for x, z in poly], fill=255)
    return np.asarray(img.resize((w, h), Image.BOX), dtype=np.float32) / 255


fx0, fz0, fx1, fz1 = FIELD
area = json.loads((DATA / 'area.json').read_text())['surface']
grid = np.frombuffer(gzip.decompress((DATA / 'surface.bin.gz').read_bytes()), np.uint8).reshape(area['h'], area['w']).copy()
view = grid[fz0 - area['z0']:fz1 - area['z0'], fx0 - area['x0']:fx1 - area['x0']]
size = (fx0, fz0, fx1 - fx0, fz1 - fz0, 1)
paved, indoors = mask(plan, *size) >= 0.5, mask(walls, *size) > 0.3
before = view.copy()
keep = (view == ROAD) | (view == BUILDING) | indoors  # hangar floors stay as they are
view[paved & ~keep] = PATH
view[~paved & ~keep & (view == PATH)] = ROUGH
(DATA / 'surface.bin.gz').write_bytes(gzip.compress(grid.tobytes(), 9, mtime=0))
print('surface cells changed:', int((view != before).sum()), 'paved', int(paved.sum()))

finish = Image.open(DATA / 'ground-finish.webp').convert('RGB')
px = np.asarray(finish).copy()
cell = 2
i0, j0 = (fx0 - area['x0']) // cell, (fz0 - area['z0']) // cell
w, h = (fx1 - fx0) // cell, (fz1 - fz0) // cell
cover = Image.fromarray((mask(plan + walls, fx0, fz0, w, h, cell) > 0).astype(np.uint8) * 255)
# Two pixels of margin: the old outline wandered up to 4 m outside the slabs.
near = np.asarray(cover.filter(ImageFilter.MaxFilter(5))) > 0
block = px[j0:j0 + h, i0:i0 + w].astype(np.float32)
# Hard ground (red) and bare paving (green full, blue half) give way to the turf around them, spread inwards.
stale = near & ((block[..., 0] > 8) | ((block[..., 1] > 225) & (block[..., 2] < 190)))
print('finish pixels cleared:', int(stale.sum()))
known = ~stale
while not known.all():
    total, count = np.zeros_like(block), np.zeros(known.shape, np.float32)
    for dz, dx in ((0, 1), (0, -1), (1, 0), (-1, 0), (1, 1), (1, -1), (-1, 1), (-1, -1)):
        ok = np.roll(known, (dz, dx), (0, 1))
        total += np.roll(block, (dz, dx), (0, 1)) * ok[..., None]
        count += ok
    fill = ~known & (count > 0)
    block[fill] = total[fill] / count[fill][..., None]
    known |= fill
px[j0:j0 + h, i0:i0 + w] = np.clip(block + 0.5, 0, 255).astype(np.uint8)
draft = DATA / 'ground-finish.new'
Image.fromarray(px).save(draft, 'WEBP', lossless=True, quality=80, method=4)
draft.replace(DATA / 'ground-finish.webp')
print('ground-finish.webp', (DATA / 'ground-finish.webp').stat().st_size, 'bytes')
