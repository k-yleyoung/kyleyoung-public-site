"""Write public/golf/data2/phone/, the small copy of the map that phones download (public/golf/js/phone-map.js reads it).

    /usr/bin/python3 tools/golf/phone_map.py            (needs numpy and Pillow; run it after changing any source below)

Heights: from coarse to fine. Every 32nd sample, then at 16, 8, 4 and 2 samples and finally at every one the difference
from halfway between its neighbours, in the steps below: a smooth field costs almost nothing. Far hills: every second sample in 25 cm steps. Trees: whole numbers by column. Pictures: 4 m a pixel. The two paving and lawn textures: smaller files. sources.json records what each file was made from;
tests/golf/phone-map.test.mjs fails when a source has changed since."""
import gzip, hashlib, io, json
from pathlib import Path
import numpy as np
from PIL import Image

DATA = Path(__file__).resolve().parents[2] / 'public/golf/data2'
OUT = DATA / 'phone'
TOP = 32
STEPS, RUNWAY_STEPS = (4, 6, 20), (4, 4, 20)   # cm: down to every 4th sample, every 2nd, every one (at most half a step off)
HILL_STEP = .25   # metres


def decode(z, h, w):
    z = z.reshape(h, w).astype(np.int64)
    return np.cumsum(np.cumsum((z >> 1) ^ -(z & 1), 0), 1) & 0xffff


def encode(a):
    a = a.astype(np.int64)
    p = np.pad(a, ((1, 0), (1, 0)))
    r = ((a - (p[1:, :-1] + p[:-1, 1:] - p[:-1, :-1]) + 32768) & 0xffff) - 32768
    z = ((r << 1) ^ (r >> 63)) & 0xffff
    return (z & 255).astype(np.uint8).tobytes() + (z >> 8).astype(np.uint8).tobytes()


def words(*values):
    return np.array(values, '<u2').tobytes()


def exact(samples):
    return words(0, 0, 0, 0) + encode(samples)


def refined(samples, scale, base, steps=STEPS):
    cm = np.round((samples * scale + base) * 100).astype(np.int64)
    h, w = cm.shape
    out, parts = np.zeros((h, w), np.int64), [words(1, *steps), encode(cm[::TOP, ::TOP])]
    out[::TOP, ::TOP] = cm[::TOP, ::TOP]

    def fill(rows, cols, before, after, step):
        halfway = (before + after) >> 1
        d = np.round((cm[np.ix_(rows, cols)] - halfway) / step).astype(np.int64)
        out[np.ix_(rows, cols)] = halfway + d * step
        z = ((d << 1) ^ (d >> 63)).ravel()
        large = z[z >= 255]
        parts.append(np.array([len(large)], '<u4').tobytes() + np.minimum(z, 255).astype(np.uint8).tobytes() + large.astype('<u2').tobytes())

    space = TOP
    while space > 1:
        half = space // 2
        step = steps[2] if half == 1 else steps[1] if half == 2 else steps[0]
        rows, cols = np.arange(0, h, space), np.arange(half, w, space)
        fill(rows, cols, out[np.ix_(rows, cols - half)], out[np.ix_(rows, np.where(cols + half < w, cols + half, cols - half))], step)
        rows, cols = np.arange(half, h, space), np.arange(0, w, half)
        fill(rows, cols, out[np.ix_(rows - half, cols)], out[np.ix_(np.where(rows + half < h, rows + half, rows - half), cols)], step)
        space = half
    assert np.abs(out - cm).max() <= max(steps) / 2
    return b''.join(parts)


def raw(path):
    return np.frombuffer(gzip.decompress((DATA / path).read_bytes()), '<u2')


sources, written = {}, set()


def write(path, data, source):
    """`source` is relative to data2."""
    sources[source] = hashlib.sha256((DATA / source).read_bytes()).hexdigest()[:16]
    written.add(OUT / path)
    (OUT / path).parent.mkdir(parents=True, exist_ok=True)
    (OUT / path).write_bytes(data)


def packed(data):
    return gzip.compress(data, 9, mtime=0)


def hills(manifest):
    grid = manifest['scenicTerrain']['height']
    samples = raw(grid['file']).reshape(grid['h'], grid['w'])
    metres = grid['min'] + samples[::2, ::2] * grid['scale']
    write(grid['file'], packed(words(round(HILL_STEP * 1000), 2) + encode(np.round(metres / HILL_STEP).astype(np.int64))), grid['file'])


def trees(path, at):
    """x and z in steps of 1/`at` metre, exactly; height and radius to the centimetre; the kind."""
    rows = np.frombuffer(gzip.decompress((DATA / path).read_bytes()), '<f4').reshape(-1, 5)
    columns, heads = [], []
    for c, scale in enumerate((at, at, 100, 100, 2)):
        whole = np.round(rows[:, c].astype(np.float64) * scale).astype(np.int64)
        assert c in (2, 3) or (np.float32(whole / scale) == rows[:, c]).all(), f'{path} column {c} is not in steps of 1/{scale}'
        if c < 2: whole = np.diff(whole, prepend=0)
        z = (whole << 1) ^ (whole >> 63)
        width = max(1, (int(z.max()).bit_length() + 7) // 8)
        heads.append(words(scale, width))
        columns += [((z >> 8 * i) & 255).astype(np.uint8).tobytes() for i in range(width)]
    write(path, packed(np.array([len(rows)], '<u4').tobytes() + b''.join(heads) + b''.join(columns)), path)


# quality for each picture; 0 is lossless, for pictures whose colours are blend weights
PICTURES = {'aerial.jpg': 72, 'shade.jpg': 72, 'ground-cover.webp': 0, 'ground-finish.webp': 0, 'scenic-aerial.webp': 72}


def picture(path, quality):
    # The aerial is 2 m a pixel; the town's ground cover is 4 m already.
    halve = path.endswith('scenic-aerial.webp') or Image.open(DATA / path).width >= Image.open((DATA / path).parent / 'aerial.jpg').width
    image = Image.open(DATA / path)
    image = image.convert('L' if path.endswith('shade.jpg') else 'RGB')
    small = image.resize((image.width // 2, image.height // 2), Image.BOX) if halve else image
    if not quality: small = small.point([round(round(v / 17) * 17) for v in range(256)] * 3)   # weights: 16 steps are plenty
    out = io.BytesIO()
    small.convert('RGB').save(out, 'WEBP', lossless=not quality, quality=quality or 90, method=6)
    write(path.replace('.jpg', '.webp'), out.getvalue(), path)


def main():
    course = json.loads((DATA / 'course.json').read_text())
    height = course['height']
    samples = raw('height.bin.gz')
    inner, outer = (decode(samples[g['offset']:g['offset'] + g['w'] * g['h']], g['h'], g['w']) for g in (height['inner'], height['outer']))
    write('height.bin.gz', packed(exact(inner) + refined(outer, height['scale'], height['min'])), 'height.bin.gz')
    trees('trees.bin.gz', 100)
    manifests = [course]
    for path in sorted(DATA.glob('*/area.json')):
        area = json.loads(path.read_text())
        manifests.append(area)
        grid = area['elevation']
        samples = raw(grid['file'])
        full = decode(samples, grid['h'], grid['w']) if grid.get('encoding') == 'plane16' else samples.reshape(grid['h'], grid['w'])
        write(grid['file'], packed(refined(full, grid['scale'], grid['min'], RUNWAY_STEPS if path.parent.name == 'airport' else STEPS)), grid['file'])
        trees(area['trees']['file'], 2)
    for manifest in manifests:
        if manifest.get('scenicTerrain'): hills(manifest)
    for folder in [DATA, *sorted(p.parent for p in DATA.glob('*/area.json'))]:
        for name, quality in PICTURES.items():
            if (folder / name).exists(): picture((folder / name).relative_to(DATA).as_posix(), quality)
    # The same size, saved smaller. Each channel is a pattern of its own, so none may be stored at half size, as WebP does
    # with colour: that took up to 45% of the contrast.
    for name in ('terrain-detail.webp', 'paving.jpg'):
        out = io.BytesIO()
        Image.open(DATA / '../js/materials' / name).convert('RGB').save(out, 'JPEG', quality=55, subsampling=0, optimize=True, progressive=True)
        write('materials/' + name.replace('.webp', '.jpg'), out.getvalue(), '../js/materials/' + name)
    for name in ('masks0', 'masks1', 'masks2'):   # the golf course's fine masks: the same pixels, half the bytes
        out = io.BytesIO()
        Image.open(DATA / f'{name}.png').convert('RGB').save(out, 'WEBP', lossless=True, quality=100, method=6)
        write(f'{name}.webp', out.getvalue(), f'{name}.png')
    for old in OUT.rglob('*'):
        if old.is_file() and old not in written: old.unlink()
    (OUT / 'sources.json').write_text(json.dumps(dict(sorted(sources.items())), indent=1) + '\n')
    sizes = {}
    for path in written: sizes[path.name] = sizes.get(path.name, 0) + path.stat().st_size
    print(json.dumps(sizes), 'total', sum(sizes.values()))


if __name__ == '__main__':
    main()
