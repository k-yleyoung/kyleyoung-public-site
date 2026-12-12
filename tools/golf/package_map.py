"""Offer the exact player-facing map, source notices and geographic overlay as one reproducible ZIP."""
import argparse
import hashlib
from pathlib import Path
import re
from tempfile import TemporaryDirectory
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

GAME = Path(__file__).resolve().parents[2] / 'public/golf'


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true')
    check = parser.parse_args().check
    inputs = [p for name in ('data', 'data2', 'licenses') for p in (GAME / name).rglob('*')
              if p.is_file() and p.name != '.DS_Store']
    inputs.append(GAME / 'js/civic-data.js')
    inputs.append(GAME / "js/south-workshops.js")
    inputs.append(GAME / "js/city-footprints.js")
    inputs.append(GAME / "js/survey-alignment.js")
    inputs.append(GAME / "js/south-groves.js")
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
