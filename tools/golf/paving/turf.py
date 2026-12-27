"""Takes the old grey patches out of the 2 m ground-finish maps. They stood in for paving before it was surveyed; now every
piece is drawn to its own outline, and a patch beside it shows on the lawn. A hard cell goes where
  - a drawn piece of paving touches it but does not cover it, or
  - it lies within 4 m of one, uncovered, and is no paved gap between two pieces, or
  - it is part of a small island joined to no paving, road or building, or
  - it lies on its own with neither the survey nor the aerial to back it, or
  - it is the verge of a street whose sidewalk only the road map claimed, or lies in a box of LAWN,
unless it lies amid open paving that has not been drawn yet.
Run it again after outlines change:  node --import ./tests/golf/three-register.mjs tools/golf/paving/cells.mjs /tmp/cells.bin
                                     python3 tools/golf/paving/turf.py /tmp/cells.bin [write]
aerial-paving.png is the share of paving the aerial survey shows (classify.py), white where it is half a cell or more."""
import os, sys, numpy as np
from PIL import Image
from scipy import ndimage
HERE = os.path.dirname(os.path.abspath(__file__)); D = os.environ.get('MAPS', HERE + '/../../../public/golf/data2/')
X0, Z0, X1, Z1 = -2752, -2924, 5696, 4756; W, H = (X1 - X0) // 2, (Z1 - Z0) // 2
MAPS = [('ground-finish.webp', -960, -1900, 560, 1240), ('west-chillicothe/ground-finish.webp', -1472, -1900, -960, 2708), ('green-hills/ground-finish.webp', 560, -1900, 1440, 1240),
        ('downtown/ground-finish.webp', -960, 1240, 1440, 4304), ('outer-west/ground-finish.webp', -2752, 916, -1472, 2196), ('outer-east/ground-finish.webp', 1440, 404, 3392, 4244), ('airport/ground-finish.webp', 3392, 404, 5696, 4244)]
LAWN = [(-620, 1198, -604, 1222)]   # x0, z0, x1, z1: mown grass in photo 4684
def grow(m):
    g = m.copy(); g[1:] |= m[:-1]; g[:-1] |= m[1:]; r = g.copy(); r[:, 1:] |= g[:, :-1]; r[:, :-1] |= g[:, 1:]; return r
cells = np.fromfile(sys.argv[1], np.uint8).reshape(H, W); touched, covered, road = cells & 1 > 0, cells & 2 > 0, cells & 4 > 0
paved = np.asarray(Image.open(HERE + '/aerial-paving.png').convert('L')) > 127; near = grow(grow(touched))
known = np.asarray(Image.open(HERE + '/aerial-known.png').convert('L')) > 127   # roads, buildings and paving of the town map
F = np.zeros((H, W), np.uint8); images = {}
for f, x0, z0, x1, z1 in MAPS:
    a = images[f] = np.asarray(Image.open(D + f).convert('RGB')).copy(); w, h = (x1 - x0) // 2, (z1 - z0) // 2
    F[(z0 - Z0) // 2:(z0 - Z0) // 2 + h, (x0 - X0) // 2:(x0 - X0) // 2 + w] = a[..., 0] if a.shape[:2] == (h, w) else np.asarray(Image.fromarray(a).resize((w, h), Image.BOX))[..., 0]
# Cars, shade and stacked goods hide paving from the aerial: what lies amid open paving that nobody has drawn stays grey.
bare = np.pad((paved & ~covered).astype(np.int32), ((5, 4), (5, 4))).cumsum(0).cumsum(1); amid = bare[9:, 9:] - bare[:-9, 9:] - bare[9:, :-9] + bare[:-9, :-9]
yard = np.zeros((H, W), bool); yard[:amid.shape[0], :amid.shape[1]] = amid[:H, :W] > 20
# A gap of a few metres between two pieces, or a piece and the road, that the aerial shows paved is paving too.
def reach(m, axis, way):
    r = np.zeros_like(m)
    for k in (1, 2, 3): r |= np.roll(m, way * k, axis)
    return r
firm = covered | road; gap = paved & ((reach(firm, 0, 1) & reach(firm, 0, -1)) | (reach(firm, 1, 1) & reach(firm, 1, -1)))
rim = touched & ~covered & ~road & ~gap; beside = near & ~touched & ~covered & ~gap & ~yard
alone = (F > 96) & ~grow(known) & ~near & ~paved & ~yard; alone = grow(alone) & ~known & ~near
verge = (cells & 8 > 0) & ~covered & ~road & ~gap; lawn = np.zeros((H, W), bool)
for x0, z0, x1, z1 in LAWN: lawn[(z0 - Z0) // 2:(z1 - Z0) // 2, (x0 - X0) // 2:(x1 - X0) // 2] = True
lawn &= ~covered & ~road; clear = (rim | beside | alone | verge | lawn) & (F > 24)
# An island of paving in a lawn, up to 200 m2 and joined to nothing, is a parked trailer, a pool or bare soil.
lab, n = ndimage.label((F > 96) & ~clear & ~covered, np.ones((3, 3))); size = np.bincount(lab.ravel(), minlength=n + 1); joined = np.zeros(n + 1, bool); joined[np.unique(lab[grow(covered | road | known)])] = True
island = (~joined & (size <= 50))[lab] & (lab > 0); clear |= grow(island) & ~covered & ~known & (F > 24)
for name, m in (('rim', rim), ('beside', beside), ('alone', alone), ('island', island), ('verge', verge), ('lawn', lawn)): print(name, int((m & (F > 127)).sum()) * 4, 'm2 of grey')
if len(sys.argv) > 2:
    for f, x0, z0, x1, z1 in MAPS:
        a = images[f]; w, h = (x1 - x0) // 2, (z1 - z0) // 2; m = clear[(z0 - Z0) // 2:(z0 - Z0) // 2 + h, (x0 - X0) // 2:(x0 - X0) // 2 + w]
        k = a.shape[1] / w
        if k != int(k): print('left as it is, other scale:', f, a.shape); continue
        m = m.repeat(int(k), 0).repeat(int(k), 1); before = os.path.getsize(D + f)
        if not (m & (a[..., 0] > 0)).any(): continue
        a[m, 0] = 0; Image.fromarray(a).save(D + f, 'WEBP', lossless=True, method=6, quality=100)
        assert (np.asarray(Image.open(D + f).convert('RGB')) == a).all(); print(f, a.shape[:2], int(m.sum()), 'cells,', before, '->', os.path.getsize(D + f), 'bytes')
