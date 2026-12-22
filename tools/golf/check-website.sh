#!/bin/sh
# Every website check. `check-website.sh tests 1/3` runs one third of the tests and `check-website.sh build` the rest,
# so GitHub can run the parts side by side; without arguments it runs everything.
set -eu
part=${1:-all}
if [ "$part" = all ] || [ "$part" = build ]; then
  find public/golf/js public/golf/vendor -type f -name '*.js' -print0 | xargs -0 -n 1 node --check
fi
if [ "$part" = all ] || [ "$part" = tests ]; then
  node --import ./tests/golf/three-register.mjs --test --test-shard="${2:-1/1}" tests/golf/*.test.mjs tests/golf/*.smoke.mjs
fi
if [ "$part" = all ] || [ "$part" = build ]; then
  python3 tools/golf/package_map.py
  node tools/golf/release.mjs
  python3 tools/golf/package_map.py --check
  node tools/golf/release.mjs --check
fi
