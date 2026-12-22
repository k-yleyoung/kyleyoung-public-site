#!/bin/bash
# Traces the town's paving from the aerial tiles into public/golf/js/paving-survey-data.js. Needs node, numpy and Pillow.
#   PAVING_DIR=<work folder, about 1 GB> tools/golf/paving/trace.sh [classify]
# 1. export.mjs, yards.mjs   the town without the survey: surfaces at 3 px/m, buildings, roads, trees, free front yards
# 2. classify*.py, lum.py    paved or not for every aerial pixel near a building (only with "classify": an hour)
#    shift.py                  how far the picture lies from the road map, tile by tile (shift.json), and those rasters moved onto it
# 3. strips.mjs, lots.mjs    parking lanes, walks and drives along the streets; lots and yards everywhere else
# 4. pick.mjs, pack.mjs      drops what the aerial does not bear out, adds the hand rows (hand.mjs), trims every piece clear
#                            of roads, walls and trees, and gives the houses no photo shows a likely drive (likely.mjs)
#    sidewalk.py, lanewalk.py  pale lines along the streets that no row has yet
#    kerbside.py, refine.py    each sidewalk where the aerial shows it, as wide as it is, none where there is none (hand-walks.json)
#    tidy.py                   fills what parked cars and shadows bit out of a lot, cuts it back at the lawn beside a sidewalk
#    pack.mjs, shade.py        the same trimming for the tidied lots; parking lanes that were only a tree's shade
# 5. encode.mjs, audit.mjs   writes the rows, then lists every place that breaks a rule of tests/golf/paving-survey.test.mjs
# 6. share.py                paved share of the ground near buildings: aerial, before and after
# turf.py write clears the grey patches the 2 m ground map shows on lawns.
set -e
HERE=$(cd "$(dirname "$0")" && pwd); ROOT=$(cd "$HERE/../../.." && pwd); export PAVING_DIR=${PAVING_DIR:-/tmp/paving}
mkdir -p "$PAVING_DIR/before" "$PAVING_DIR/after" "$PAVING_DIR/town/public/golf"; cd "$ROOT"
world() { node --import ./tests/golf/three-register.mjs "$HERE/$1" "${@:2}"; }
rm -rf "$PAVING_DIR/town/public/golf/js"; cp -R public/golf/js "$PAVING_DIR/town/public/golf/js"; ln -sfn "$ROOT/public/golf/data2" "$PAVING_DIR/town/public/golf/data2"
printf "export const PAVING_TREES = '';\nexport const PAVING_ROWS = '';\n" > "$PAVING_DIR/town/public/golf/js/paving-survey-data.js"
rm -f "$PAVING_DIR"/before/s*.bin "$PAVING_DIR"/after/s*.bin
for step in export yards; do TOWN="$PAVING_DIR/town" world $step.mjs "$PAVING_DIR/before"; done
if [ "$1" = classify ]; then (cd "$HERE" && export PAVING_RAW=1 && python3 classify.py && python3 classify2.py && python3 apply2.py 0 1 && python3 lum.py && rm -rf "$PAVING_DIR/before/raw" && python3 shift.py measure && python3 shift.py rasters); fi
node "$HERE/strips.mjs"; node "$HERE/lots.mjs"; node "$HERE/pick.mjs"
cp "$PAVING_DIR/before/keep.json" "$PAVING_DIR/before/tidy.json"; node "$HERE/pack.mjs"
(cd "$HERE" && for step in sidewalk lanewalk kerbside refine tidy; do python3 $step.py; done); node "$HERE/pack.mjs"; (cd "$HERE" && python3 shade.py)
world encode.mjs
world audit.mjs; world export.mjs "$PAVING_DIR/after"; python3 "$HERE/share.py"
