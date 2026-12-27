#!/bin/bash
# Traces the town's paving from the aerial tiles into public/golf/js/paving-survey-data.js. Needs node, numpy and Pillow.
#   PAVING_DIR=<work folder, about 1 GB> tools/golf/paving/trace.sh [classify]
# 1. export.mjs, yards.mjs   the town without the survey: surfaces at 3 px/m, buildings, roads, trees, free front yards
# 2. classify*.py, lum.py    paved or not for every aerial pixel near a building (only with "classify": some ten minutes)
# 3. strips.mjs, lots.mjs    parking lanes, walks and drives along the streets; lots and yards everywhere else
# 4. pick.mjs, pack.mjs      drops what the aerial does not bear out, adds the hand rows (hand.mjs), trims every piece clear
#                            of roads, walls and trees, and gives the houses no photo shows a likely drive (likely.mjs)
#    drivewidth.py             the drives as wide as the picture shows them
#    settle.py                 the drives laid on some evidence: where photos and picture have them, or out (needs PHOTO_INDEX)
#    sidewalk.py, lanewalk.py  pale lines along the streets that no row has yet
#    kerbside.py, refine.py    each sidewalk where the aerial shows it, as wide as it is, none where there is none (hand-walks.json)
#    parts.py                  proposes walks that show only in stretches, to be looked at (hand-walks.json, "seen")
#    join.py                   the gaps in a sidewalk where a tree or a drive hides it
#    tidy.py                   fills what parked cars and shadows bit out of a lot, cuts it back at the lawn beside a sidewalk
#    pack.mjs, shade.py        the same trimming for the tidied lots; parking lanes that were only a tree's shade
#    photocheck.py             leaves out what the street photos show to be grass (PHOTO_INDEX=<photo-index.json>)
#    settlewalks.py            front walks: kept, moved or out, by the photos and by how clear a line the picture shows
# 5. encode.mjs, audit.mjs   writes the rows, then lists every place that breaks a rule of tests/golf/paving-survey.test.mjs
# 6. share.py                paved share of the ground near buildings: aerial, before and after
# carry.py <earlier folder> takes the rasters of step 2 over from an earlier run after the town was exported anew.
# turf.py write clears the grey patches the 2 m ground map shows on lawns.
set -e
HERE=$(cd "$(dirname "$0")" && pwd); ROOT=$(cd "$HERE/../../.." && pwd); export PAVING_DIR=${PAVING_DIR:-/tmp/paving}
mkdir -p "$PAVING_DIR/before" "$PAVING_DIR/after" "$PAVING_DIR/town/public/golf"; cd "$ROOT"
world() { node --import ./tests/golf/three-register.mjs "$HERE/$1" "${@:2}"; }
rm -rf "$PAVING_DIR/town/public/golf/js"; cp -R public/golf/js "$PAVING_DIR/town/public/golf/js"; ln -sfn "$ROOT/public/golf/data2" "$PAVING_DIR/town/public/golf/data2"
printf "export const PAVING_TREES = '';\nexport const PAVING_ROWS = '';\n" > "$PAVING_DIR/town/public/golf/js/paving-survey-data.js"
rm -f "$PAVING_DIR"/before/s*.bin "$PAVING_DIR"/after/s*.bin
for step in export yards; do TOWN="$PAVING_DIR/town" world $step.mjs "$PAVING_DIR/before"; done
if [ "$1" = classify ]; then (cd "$HERE" && python3 classify.py && python3 classify2.py && python3 apply2.py && python3 lum.py); fi
node "$HERE/strips.mjs"; (cd "$HERE" && python3 drivewidth.py); node "$HERE/lots.mjs"; node "$HERE/pick.mjs"
cp "$PAVING_DIR/before/keep.json" "$PAVING_DIR/before/tidy.json"; rm -f "$PAVING_DIR/before/settled.json"; node "$HERE/pack.mjs"; (cd "$HERE" && python3 settle.py)
(cd "$HERE" && for step in sidewalk lanewalk kerbside refine join tidy; do python3 $step.py; done); node "$HERE/pack.mjs"; (cd "$HERE" && python3 shade.py && python3 photocheck.py && python3 settlewalks.py)
world encode.mjs
world audit.mjs; world export.mjs "$PAVING_DIR/after"; python3 "$HERE/share.py"
