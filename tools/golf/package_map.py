"""Offer the exact player-facing map, source notices and geographic overlay as one reproducible ZIP."""
import argparse
import hashlib
from pathlib import Path
import re
from tempfile import TemporaryDirectory
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

GAME = Path(__file__).resolve().parents[2] / 'public/golf'
MAP_MODULES = ('civic-data.js', 'south-workshops.js', 'city-footprints.js',
               'survey-alignment.js', 'south-groves.js')
# Static imports and re-exports in the overlay sources, including multiline
# named lists and side-effect imports. Ignore paths in comments and JSDoc.
MODULE_REF = re.compile(
    r"""(?:^|;)[ \t]*(?:import|export)\b\s*(?:[\w$*,{}\s]+\bfrom\s*)?['"]([^'"\n]+)['"]""", re.MULTILINE)


def map_modules():
    """Collect the geographic overlays and their shared helpers once, even across cycles."""
    root = GAME / 'js'
    pending = [root / name for name in MAP_MODULES]
    seen = set()
    while pending:
        path = pending.pop()
        if path in seen:
            continue
        seen.add(path)
        for ref in MODULE_REF.findall(path.read_text(encoding='utf-8')):
            target = (path.parent / ref).resolve()
            if not ref.startswith(('./', '../')) or root not in target.parents or target.suffix != '.js':
                raise ValueError(f'Unsupported map dependency in {path.name}: {ref}')
            pending.append(target)
    return seen


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true')
    check = parser.parse_args().check
    inputs = [p for name in ('data', 'data2', 'licenses') for p in (GAME / name).rglob('*')
              if p.is_file() and p.name != '.DS_Store']
    inputs.extend(map_modules())
    with TemporaryDirectory() as tmp:
        path = Path(tmp) / 'map.zip'
        with ZipFile(path, 'w') as archive:
            for file in sorted(inputs):
                info = ZipInfo(file.relative_to(GAME).as_posix(), (2020, 1, 1, 0, 0, 0))
                info.external_attr = 0o644 << 16
                archive.writestr(info, file.read_bytes(), compress_type=ZIP_DEFLATED, compresslevel=6)
        data = path.read_bytes()
    digest = hashlib.sha256(data).hexdigest()[:10]
    dest = GAME / 'downloads' / ('cta-map-' + digest + '.zip')
    about = GAME / 'about.html'
    html = about.read_text()
    pattern = r'/golf/downloads/cta-map-[a-f0-9]{10}\.zip'
    updated, count = re.subn(pattern, '/golf/downloads/' + dest.name, html)
    if count != 1:
        raise ValueError('Expected one map download on the credits page')
    if check:
        if updated != html or not dest.exists() or dest.read_bytes() != data:
            raise SystemExit('Map download is stale. Run npm run release:cta.')
    else:
        dest.parent.mkdir(exist_ok=True)
        dest.write_bytes(data)
        about.write_text(updated)
    print(dest.name)


if __name__ == '__main__':
    main()
