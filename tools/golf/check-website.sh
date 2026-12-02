#!/bin/sh
set -eu
find public/golf/js public/golf/vendor -type f -name '*.js' -print0 | xargs -0 -n 1 node --check
node --import ./tests/golf/three-register.mjs --test tests/golf/*.test.mjs tests/golf/*.smoke.mjs
python3 tools/golf/package_map.py
node tools/golf/release.mjs
python3 tools/golf/package_map.py --check
node tools/golf/release.mjs --check
