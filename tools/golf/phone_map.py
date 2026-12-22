"""Write public/golf/data2/phone/, the small copy of the map that phones download (public/golf/js/phone-map.js reads it).

    /usr/bin/python3 tools/golf/phone_map.py            (needs numpy and Pillow; run it after changing any source below)

Heights: every second sample in 2 cm steps, plus corrections where the line between two samples is over 10 cm off.
Far hills: every second sample in 10 cm steps. Pictures: 4 m a pixel. sources.json records what each file was made from;
tests/golf/phone-map.test.mjs fails when a source has changed since."""
import gzip, hashlib, io, json
from pathlib import Path
import numpy as np
from PIL import Image

DATA = Path(__file__).resolve().parents[2] / 'public/golf/data2'
OUT = DATA / 'phone'
STEP, FIX, OFF, HILL_STEP = .02, .04, .10, .10   # metres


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
    return words(0, 0, 0) + encode(samples)


def halved(samples, scale, base):
    metres = samples * scale + base
    half = np.round(metres[::2, ::2] / STEP).astype(np.int64)
    h, w = samples.shape
    j, i = np.arange(h), np.arange(w)
    a, l = j >> 1, i >> 1
    b, r = np.minimum(a + (j & 1), half.shape[0] - 1), np.minimum(l + (i & 1), half.shape[1] - 1)
    line = (half[a][:, l] + half[a][:, r] + half[b][:, l] + half[b][:, r]) * STEP / 4
    off = metres - line
    fixes = np.where(np.abs(off) > OFF, np.clip(np.round(off / FIX), -127, 127), 0).astype(np.int8)
    left = np.abs(off - fixes * FIX).max()
    assert left < .13, f'a height would be {left:.2f} m off'
    return words(1, round(STEP * 1000), round(FIX * 1000)) + encode(half) + fixes.tobytes()


def raw(path):
    return np.frombuffer(gzip.decompress((DATA / path).read_bytes()), '<u2')


sources, written = {}, set()


def write(path, data, source):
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


# quality for each picture; 0 is lossless, for pictures whose colours are blend weights
PICTURES = {'aerial.jpg': 80, 'shade.jpg': 78, 'ground-cover.webp': 0, 'ground-finish.webp': 0, 'scenic-aerial.webp': 72}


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
    write('height.bin.gz', packed(exact(inner) + halved(outer, height['scale'], height['min'])), 'height.bin.gz')
    manifests = [course]
    for path in sorted(DATA.glob('*/area.json')):
        area = json.loads(path.read_text())
        manifests.append(area)
        grid = area['elevation']
        samples = raw(grid['file'])
        full = decode(samples, grid['h'], grid['w']) if grid.get('encoding') == 'plane16' else samples.reshape(grid['h'], grid['w'])
        write(grid['file'], packed(halved(full, grid['scale'], grid['min'])), grid['file'])
    for manifest in manifests:
        if manifest.get('scenicTerrain'): hills(manifest)
    for folder in [DATA, *sorted(p.parent for p in DATA.glob('*/area.json'))]:
        for name, quality in PICTURES.items():
            if (folder / name).exists(): picture((folder / name).relative_to(DATA).as_posix(), quality)
    for old in OUT.rglob('*'):
        if old.is_file() and old not in written: old.unlink()
    (OUT / 'sources.json').write_text(json.dumps(dict(sorted(sources.items())), indent=1) + '\n')
    sizes = {}
    for path in written: sizes[path.name] = sizes.get(path.name, 0) + path.stat().st_size
    print(json.dumps(sizes), 'total', sum(sizes.values()))


if __name__ == '__main__':
    main()
