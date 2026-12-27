// Road surface detail for the road ribbons (roads.js), modelled on the 2026 Street View captures:
// asphalt that greys and opens with age, cracked across and along, some of it sealed; patches,
// potholes, oil down the lane centres and polish in the wheel paths; chip seal on rural roads;
// crushed-limestone gravel with tyre tracks and windrows; jointed concrete; brick; iron covers,
// curb grates and gutter silt. The stones, stains and crack lines come from mat-paving.js, which
// every other paved surface shares; what is here is laid out in lane metres, so it never tiles.
//
// Outputs (globals): matRough, matF0, matHeight (bump, metres), matPool (where water
// collects, 0..1), matCavity (ambient occlusion in cracks and holes), matCracks.
// Input (global): matCovers, 0 on county roads without sewers (no manholes or inlet grates).
// Needs NOISE_GLSL, MAT_PBR_GLSL and the host's paving tile, tGrain.
import { MAT_PAVING_GLSL } from './mat-paving.js';
import { LOT_ASPHALT, PAVING, paveVec } from './paving-colours.js';

export const MAT_ROAD_GLSL = /* glsl */ `
float matRough, matF0, matHeight, matPool, matCavity, matCracks;
float matCovers = 1.0;
${MAT_PAVING_GLSL}
// Cracks that follow the lane: thermal ones straight across every 9-25 m, the paving joint at the
// crown and the odd one beside a wheel path. 'seam' tells which stretches were sealed.
void matLaneCracks(float x, float v, float hw, float laneC, float laneFade, float age, float fw,
                   float detail, inout float open, inout float seal) {
  float ax = abs(x);
  // A fixed cell with a jittered centre places candidates 9-25 m apart.
  // Age controls the chance of a crack, never its position across the crown.
  float cellT = floor(v / 17.0);
  vec3 h = vec3(matHash(vec2(cellT, 91.0)), matHash(vec2(cellT, 92.0)), matHash(vec2(cellT, 93.0)));
  float at = (cellT + 0.27 + 0.46 * h.y) * 17.0;
  if (laneFade > 0.0 && h.x < 0.25 + 0.7 * age) {
    float d = v - at - 0.95 * matP3.g - x * (h.z - 0.5) * 0.16;
    float reach = laneFade * (1.0 - smoothstep(0.80, 1.02, ax / hw + 0.5 * (h.z - 0.35)));
    if (h.y < 0.55) seal = max(seal, matSeal(d, fw) * reach);
    else open = max(open, matCrack(d, fw) * reach * detail);
  }
  // The longitudinal joint between two paving passes, opening up in stretches.
  float joint = x - 0.55 * matP4.g - 0.16 * matP3.g;
  float stretch = smoothstep(-0.03, 0.03, matP4.g + 0.28 * age - 0.12);
  float poured = step(0.5, matHash(vec2(floor(v / 61.0), 17.0)));
  seal = max(seal, matSeal(joint, fw) * stretch * poured * laneFade);
  open = max(open, matCrack(joint, fw) * stretch * (1.0 - poured) * laneFade * detail);
  // Beside the outer wheel path.
  float along = ax - laneC - 0.95 - 0.8 * matP4.g - 0.5 * matP3.g;
  open = max(open, matCrack(along, fw) * laneFade * detail * smoothstep(0.02, 0.08, matP4.r * 0.2 + 0.5 * matP4.g + 0.2 * age - 0.12));
}

// One cast-iron cover: waffle tread, a tyre-polished rim and a sunken asphalt collar.
void matManhole(inout vec3 col, vec2 d, float fw, float seed) {
  float r = length(d);
  if (r > 0.52) return;
  float collar = 1.0 - smoothstep(0.37, 0.52, r);
  col = mix(col, col * vec3(0.66, 0.65, 0.63), collar * 0.8);
  matHeight -= collar * 0.006;
  matPool = max(matPool, collar * 0.55);
  float frame = 1.0 - smoothstep(0.365 - fw, 0.37 + fw, r);
  if (frame <= 0.0) return;
  float lid = 1.0 - smoothstep(0.30 - fw, 0.305 + fw, r);
  float gap = matBand(abs(r - 0.305), 0.006, fw);
  vec2 g = mat2(0.7071, -0.7071, 0.7071, 0.7071) * d / 0.045;
  vec2 cellG = abs(fract(g) - 0.5);
  float tread = smoothstep(0.30, 0.36, max(cellG.x, cellG.y)) * (1.0 - smoothstep(0.08, 0.3, fw / 0.045));
  float ring = matBand(abs(r - 0.21), 0.018, fw) + matBand(abs(r - 0.12), 0.014, fw);
  float raised = max(tread, min(ring, 1.0)) * lid;
  vec3 iron = mix(vec3(0.045, 0.043, 0.041), vec3(0.085, 0.055, 0.035), 0.5 + matP2.g);
  vec3 polished = vec3(0.16, 0.155, 0.15);
  vec3 cover = mix(iron, polished, raised * 0.75);
  vec3 rim = mix(iron, polished * 1.1, 0.7);
  col = mix(col, mix(rim, cover, lid), frame);
  col *= 1.0 - 0.85 * gap;
  matHeight += frame * (-0.008 + 0.003 * raised) - 0.004 * gap;
  matRough = mix(matRough, mix(0.62, 0.34, raised), frame);
  matF0 = mix(matF0, mix(0.18, 0.5, raised), frame);
  matCavity = max(matCavity, gap * 0.6);
}

// A curb-side inlet grate with bars across the flow.
void matGrate(inout vec3 col, vec2 d, float fw) {
  vec2 box = abs(d) - vec2(0.31, 0.50);
  float outer = max(box.x, box.y);
  if (outer > 0.16) return;
  float apron = 1.0 - smoothstep(0.02, 0.16, outer);
  col = mix(col, col * vec3(0.7, 0.68, 0.64), apron * 0.6);
  matHeight -= apron * 0.012;
  matPool = max(matPool, apron * 0.75);
  float frame = 1.0 - smoothstep(-fw, fw, outer);
  if (frame <= 0.0) return;
  float slot = matBand(abs(fract(d.y / 0.075) - 0.5) * 0.075, 0.022, fw) * step(max(box.x, box.y), -0.04);
  vec3 iron = mix(vec3(0.05, 0.047, 0.044), vec3(0.09, 0.06, 0.04), 0.5 + matP2.g);
  col = mix(col, mix(iron * 1.4, vec3(0.006), slot), frame);
  matHeight += frame * (-0.01 - 0.05 * slot);
  matRough = mix(matRough, 0.6, frame);
  matF0 = mix(matF0, 0.25, frame * (1.0 - slot));
  matCavity = max(matCavity, slot * 0.9);
}

// surf: 0 asphalt, 1 concrete, 2 gravel, 3 county gravel, 4 chip seal, 5 brick. 'tone' is the
// street's own bleaching (road-tones.js), 'fray' metres to its broken edge, 9 beside a kerb.
void matRoadSurface(inout vec3 col, vec2 w, float x, float v, float hw, float surf, float style,
                    float laneFade, float dist, float fw, float tone, float fray) {
  matRough = 0.86; matF0 = 0.035; matHeight = 0.0; matPool = 0.0; matCavity = 0.0; matCracks = 0.0;
  #ifdef MAT_OFF
  // The cheap path keeps the stones and the broad tone, nothing else.
  col *= (1.0 + (surf > 1.5 && surf < 4.5 ? matP1.b * 0.7 : matP1.r * (surf < 0.5 ? 0.7 : 0.3))) * (1.0 + 0.3 * matP4.g);
  return;
  #endif
  float ax = abs(x);
  float side = x >= 0.0 ? 1.0 : 0.0;
  float junction = style == 4.0 ? 0.0 : laneFade;
  float age = clamp(0.12 + 0.80 * tone + 0.75 * matP4.g, 0.0, 1.0);
  // A street resurfaced lately has hardly cracked yet, whatever stains it carries.
  float sound = 1.0 - smoothstep(0.17, 0.42, tone);
  float near = 1.0 - smoothstep(60.0, 130.0, dist);
  float detail = 1.0 - smoothstep(0.03, 0.08, fw);

  // Wheel paths and the oil-stained strip between them, from the lane layout.
  float laneW = hw > 5.2 ? 3.5 : max(hw, 1.6);
  float laneC = hw > 5.2 ? (floor(ax / laneW) + 0.5) * laneW : 0.5 * hw;
  float centre = abs(ax - laneC + 0.45 * matP4.g + 0.16 * matP3.g);
  // Tyres draw everything out along the lane: one more read of the tile, stretched fourteen times.
  float streaks = junction * (texture(tGrain, vec2(x / 2.3, v / 32.0)).g - 0.5);
  float wheel = (1.0 - smoothstep(0.10, 0.58, abs(centre - 0.84))) * junction * (0.70 + 1.3 * streaks + 0.6 * matP3.g + 0.6 * matP4.g);
  wheel = clamp(wheel, 0.0, 1.0);
  float drip = (1.0 - smoothstep(0.05, 0.62, centre)) * junction;
  float edge = smoothstep(hw - 0.75, hw - 0.05, ax + 0.5 * matP3.g) * junction;
  float crown = smoothstep(0.35, 1.0, ax / max(hw, 0.5)) * junction;
  // Streets are crowned: water runs to the gutter and stands only in the dips on its way there.
  matPool = 0.13 + 0.72 * matP4.g + 0.72 * matP3.g + 0.14 * matP2.g + 0.44 * crown * crown * crown;

  if (surf < 0.5 || (surf > 3.5 && surf < 4.5)) {
    bool chip = surf > 3.5;
    float bare = chip ? smoothstep(0.55, 0.85, tone) : 0.0;
    // Each paving pass reads a little differently.
    float pass = matHash(vec2(floor(v / 150.0), side + 3.0)) - 0.5;
    col *= 1.0 + 0.06 * pass * junction;
    float worn = clamp(age + 0.25 * wheel, 0.0, 1.0);
    if (chip) {
      // Pale chips in a dark binder, bleeding black in the wheel paths; an old seal has lost that binder.
      float bleed = wheel * smoothstep(-0.05, 0.25, matP4.g + 0.4 * matP3.g + 0.15 * (1.0 - age)) * (1.0 - bare);
      col *= matChips(bleed, matHeight);
      col = mix(col, vec3(0.058, 0.054, 0.050), 0.55 * bleed);
      matRough = mix(0.9, 0.42, bleed);
    } else {
      col *= matAsphalt(worn, matHeight) * (1.0 + 0.34 * streaks);
      matRough = 0.86 - 0.13 * wheel;
      // Tyres scrub the wheel paths clean and pale on old asphalt; dust stays between them.
      col *= 1.0 + wheel * mix(-0.07, 0.05, age);
    }
    // Ruts hold water in the wheel paths of old roads.
    matHeight -= wheel * age * 0.004;
    matPool += 0.24 * wheel * age;

    // Oil down the middle of each lane: a faint film with darker drops.
    float drops = smoothstep(0.10, 0.34, matP2.g + 0.45 * matP3.g);
    float oil = drip * clamp(0.55 + 1.7 * streaks + 0.8 * matP3.g + 0.8 * matP4.g, 0.0, 1.0);
    col *= 1.0 - 0.17 * oil - 0.13 * oil * drops;
    matRough = mix(matRough, 0.6, oil * drops * 0.6);

    // Patches: utility cuts and skin patches, fewer cracks inside.
    float inside = 0.0;
    if (near > 0.0 && junction > 0.0) {
      float cellP = floor(v / 26.0);
      vec4 ph = vec4(matHash(vec2(cellP, 3.0)), matHash(vec2(cellP, 4.0)), matHash(vec2(cellP, 5.0)), matHash(vec2(cellP, 6.0)));
      if (ph.x < 0.12 + 0.30 * tone) {
        float len = mix(0.9, 9.0, ph.y * ph.y * ph.y);
        float wid = mix(0.7, min(3.2, 1.4 * hw), ph.z * ph.z);
        float cx = (ph.w - 0.5) * max(0.0, 2.0 * hw - wid);
        float cv = (cellP + 0.5) * 26.0 + (ph.y - 0.5) * (26.0 - len) * 0.8;
        vec2 dd = abs(vec2(x - cx, v - cv)) - 0.5 * vec2(wid, len) + 0.12;
        float sd = length(max(dd, 0.0)) + min(max(dd.x, dd.y), 0.0) - 0.12 + 0.20 * matP3.g + 0.07 * matP2.g;
        inside = (1.0 - smoothstep(-0.02 - fw, 0.02 + fw, sd)) * junction * near;
        // Most are old hot mix, a shade darker or paler than the street; a few are concrete.
        float kind = matHash(vec2(cellP, 77.0));
        vec3 fill = kind < 0.16 ? ${paveVec(PAVING.concrete.map((v) => v * 0.9))} * (1.0 + 0.35 * matP1.r) : col * (kind < 0.6 ? 0.78 : 1.14);
        col = mix(col, fill, inside * 0.9);
        matHeight += inside * 0.005;
        float seam = matSeal(sd, fw) * junction * near * step(0.55, ph.z);
        col = mix(col, vec3(0.062, 0.058, 0.054), seam * 0.7);
        matRough = mix(matRough, 0.45, seam);
      }
    }

    // Cracks: shrinkage, thermal and joint ones; fatigue in the wheel paths and broken edges.
    if (near > 0.0) {
      float open, seal;
      matBlockCracks(age * (1.0 - 0.8 * inside) * (1.0 - 0.7 * sound), fw, open, seal);
      #ifndef MAT_LITE
      float tired = smoothstep(0.42, 0.85, 0.42 * wheel + 0.30 * edge + 0.9 * matP4.g + 1.1 * matP3.g + 0.45 * age - 0.06 - 0.5 * sound);
      open = max(open, 0.85 * matFatigue(tired * (1.0 - inside), fw));
      #endif
      if (bare > 0.0) open = max(open, 0.9 * bare * (1.0 - inside) * matMapCracks(0.25, fw));
      matLaneCracks(x, v, hw, laneC, junction * (1.0 - 0.8 * inside), age * (1.0 - 0.6 * sound), fw, detail, open, seal);
      open *= near;
      seal *= near;
      matCracks = max(open, 0.6 * seal);
      // Sealant greys within a few summers and picks up grit; new sealant shines.
      float fresh = step(0.62, matHash(vec2(floor(v / 140.0), floor(hw * 3.0) + 5.0))) * junction;
      vec3 tar = mix(vec3(0.088, 0.082, 0.076), vec3(0.040, 0.038, 0.036), fresh) * (1.0 + 0.8 * matP1.r);
      col = mix(col, tar, seal * mix(0.72, 0.92, fresh));
      matRough = mix(matRough, mix(0.62, 0.36, fresh), seal);
      matHeight += seal * 0.0016 - open * 0.007;
      col *= 1.0 - 0.70 * open;
      matCavity = max(matCavity, open);
      matPool += 0.18 * open;
    }

    // Potholes, mostly where old pavement meets the wheel paths and edges.
    if (near > 0.0 && junction > 0.0) {
      float cellH = floor(v / 31.0);
      vec4 hh = vec4(matHash(vec2(cellH, 7.0 + side)), matHash(vec2(cellH, 8.0)), matHash(vec2(cellH, 9.0)), matHash(vec2(cellH, 10.0)));
      if (hh.x < 0.02 + 0.20 * age * age) {
        float sideSign = hh.w < 0.5 ? -1.0 : 1.0;
        float across = hh.y < 0.45 ? hw - 0.45 : laneC + (hh.z < 0.5 ? -0.86 : 0.86);
        vec2 d = vec2(x, v) - vec2(sideSign * across, (cellH + 0.2 + 0.6 * hh.z) * 31.0);
        float r = length(d * vec2(1.0, 0.82)) - mix(0.14, 0.40, hh.y) + 0.34 * matP3.g + 0.16 * matP2.g;
        float hole = (1.0 - smoothstep(-0.014 - fw, 0.010 + fw, r)) * junction;
        float depth = 1.0 - smoothstep(-0.09, 0.012, r);
        vec3 base = vec3(0.190, 0.165, 0.135) * (1.0 + 1.1 * matP1.b);
        col = mix(col, base * (1.0 - 0.35 * depth), hole);
        matHeight -= 0.045 * depth * hole;
        matRough = mix(matRough, 0.97, hole);
        matPool = max(matPool, (0.75 + 0.35 * depth) * hole);
        matCavity = max(matCavity, 0.45 * depth * hole);
        // Loose fragments thrown around the hole.
        float spill = (1.0 - smoothstep(0.0, 0.45, r)) * (1.0 - hole) * step(0.23, matP1.b) * detail;
        col = mix(col, vec3(0.215, 0.195, 0.170), 0.6 * spill * junction);
      }
    }
  } else if (surf < 1.5) {
    // Jointed concrete: slabs of slightly different pours, sealed joints, spalls and faulting.
    float slabV = floor((v + 0.02) / 4.5);
    float slab = mix(0.5, matHash(vec2(slabV, side + 2.0 * floor(hw))), junction);
    float worn = clamp(0.25 + 0.6 * age + 0.3 * slab, 0.0, 1.0);
    col *= matConcrete(worn, matHeight) * (0.91 + 0.18 * slab) * (1.0 + 0.20 * streaks);
    float jv = abs(mod(v + 0.02, 4.5) - 2.25);
    float toV = abs(jv - 2.25) + 0.25 * matP1.g * 0.02;
    float toJoint = min(toV, ax);
    float spall = (1.0 - smoothstep(0.0, 0.03 + 0.20 * max(0.0, matP3.g + 0.7 * matP2.g), toJoint)) * junction * detail;
    float joints = matBand(toJoint + 0.004 * matP2.g, 0.0075, fw) * junction;
    // Old joints hold tar, silt and grass by turns.
    vec3 filler = mix(vec3(0.075, 0.069, 0.062), vec3(0.135, 0.150, 0.066), smoothstep(0.10, 0.22, matP3.g - 0.3 * wheel));
    col = mix(col, col * vec3(0.72, 0.68, 0.61), spall * near * 0.8);
    col = mix(col, filler, joints * 0.85 * near);
    matHeight += (slab - 0.5) * 0.006 * junction - joints * 0.004 - spall * 0.004;
    matCavity = max(matCavity, joints * 0.6);
    matPool += 0.25 * joints + 0.10 * slab;
    // Rubber and oil down each lane, tyre polish either side of it.
    col *= 1.0 - drip * clamp(0.10 + 0.55 * streaks + 0.25 * matP3.g + 0.3 * matP4.g, 0.0, 0.3);
    col *= 1.0 - 0.04 * wheel;
    matRough = 0.84 - 0.14 * wheel;
    if (near > 0.0) {
      // Broken slabs, and a few patched with asphalt that has weathered grey (photos 3203, 3218).
      // The oldest streets are map-cracked all over (4719, 4834); one just poured has none of it (5194).
      float set = smoothstep(0.12, 0.35, tone);
      float open, seal, broken = step(0.30, slab) * set;
      matBlockCracks(0.75 * broken + 0.2 * age, fw, open, seal);
      open *= broken * near * junction;
      open = max(open, 0.8 * set * matMapCracks((slab - 0.62) * 0.4 + 0.15 * (age - 0.5) + 0.7 * max(0.0, tone - 0.6), fw) * near * junction);
      seal *= broken * near * junction;
      col = mix(col, vec3(0.092, 0.086, 0.079), 0.8 * seal);
      col *= 1.0 - 0.62 * open;
      matHeight -= 0.004 * open;
      matCracks = max(open, seal);
      matCavity = max(matCavity, open);
      vec2 cut = abs(vec2(ax - 0.5 * hw, jv)) - vec2(0.42 * hw, 2.0);
      float patched = set * step(0.965, matHash(vec2(slabV, 13.0 + side))) * junction * near
        * (1.0 - smoothstep(-0.03, 0.03, max(cut.x, cut.y - 0.25) + 0.3 * matP3.g + 0.1 * matP2.g));
      float bump = 0.0;
      col = mix(col, ${paveVec(LOT_ASPHALT.map((v) => v * 0.85))} * matAsphalt(0.6, bump), patched);
      matRough = mix(matRough, 0.86, patched);
    }
  } else if (surf < 3.5) {
    // Crushed limestone: compacted tyre tracks, loose windrows, washboard and dust.
    float tracks = (1.0 - smoothstep(0.12, 0.72, abs(ax - min(0.9, 0.38 * hw) + 0.5 * matP4.g + 0.42 * matP3.g))) * junction;
    float windrow = max(1.0 - smoothstep(0.0, 0.55, ax + 0.5 * matP3.g), smoothstep(hw - 1.0, hw - 0.3, ax + 0.5 * matP3.g)) * junction;
    float packed = clamp(0.30 + 0.62 * tracks - 0.30 * windrow + 0.9 * matP3.g + 0.6 * matP4.g, 0.0, 1.0);
    // The tracks press grey fines and road dust to the top; loose stone stays almost white.
    col *= mix(vec3(1.0), vec3(0.86, 0.835, 0.79), packed) * matGravel(packed, matHeight);
    col *= mix(vec3(1.0), vec3(0.90, 0.84, 0.74), smoothstep(0.04, 0.30, matP4.g - 0.6 * matP3.g));
    matHeight += 0.015 * windrow - 0.012 * tracks;
    float washboard = sin(v * 9.0 + 3.0 * matP3.g) * smoothstep(0.02, 0.16, matP4.g);
    matHeight += 0.0035 * washboard * tracks * (1.0 - smoothstep(0.012, 0.035, fw));
    matRough = 0.95;
    // Shallow potholes and washouts.
    float holes = smoothstep(0.13, 0.24, matP3.g + 0.4 * matP4.g) * junction * (0.3 + 0.7 * tracks);
    col *= 1.0 - 0.13 * holes;
    matHeight -= 0.03 * holes;
    matPool = 0.22 + 0.7 * matP4.g + 0.7 * matP3.g + 0.18 * tracks + 0.35 * holes;
  } else {
    // Brick: matBrick() has coloured it. Tyres polish the tops, water stands in the joints.
    matHeight = matBrickH + 0.03 * matP3.g;
    matCavity = 0.55 * matBrickGap;
    matRough = 0.82 - 0.10 * wheel + 0.12 * matBrickGap;
    col *= 1.0 - 0.10 * drip;
    matPool += 0.22 * matBrickGap - 0.05;
  }

  // Covers and inlets on town streets (county roads have no sewers).
  if (near > 0.0 && style != 4.0 && style < 4.5 && surf < 1.5 && hw >= 2.6 && junction > 0.9 && matCovers > 0.5) {
    float cellM = floor(v / 47.0);
    vec2 mh = vec2(matHash(vec2(cellM, 21.0 + floor(hw * 4.0))), matHash(vec2(cellM, 22.0)));
    if (mh.x < 0.55) {
      float mx = hw < 5.2 ? (mh.y - 0.5) * 0.9 : (mh.y < 0.5 ? -1.0 : 1.0) * (fract(mh.y * 8.0) < 0.5 ? 1.75 : 5.25); // one lane of a wide street, not all of them
      matManhole(col, vec2(x - mx, v - (cellM + 0.3 + 0.4 * mh.y) * 47.0), fw, cellM);
    }
    float cellG = floor(v / 63.0);
    vec2 gh = vec2(matHash(vec2(cellG, 31.0 + floor(hw * 4.0))), matHash(vec2(cellG, 32.0)));
    // Inlets belong to a kerb: none along a grass edge.
    if (gh.x < 0.45 && style < 3.5 && fray > 5.0) {
      float gs = gh.y < 0.5 ? -1.0 : 1.0;
      matGrate(col, vec2(x * gs - (hw - 0.38), v - (cellG + 0.25 + 0.5 * gh.y) * 63.0), fw);
    }
  }

  if (fray > 5.0) {
    // Against a kerb: silt, grit and the odd leaf in the gutter of paved streets.
    if (surf < 1.5 || surf > 3.5) {
      float silt = edge * clamp(0.62 + 1.7 * matP3.g + 0.6 * matP2.g, 0.0, 1.0) * near;
      col = mix(col, vec3(0.178, 0.155, 0.122) * (1.0 + 0.9 * matP1.b), silt * 0.62);
      matRough = mix(matRough, 0.95, silt);
      float leaves = step(0.33, matP2.b) * step(0.10, matP3.g + 0.5 * matP4.g) * edge * detail;
      col = mix(col, mix(vec3(0.165, 0.112, 0.052), vec3(0.120, 0.118, 0.050), step(0.0, matP2.g)), leaves * 0.75);
      matPool += 0.26 * edge;
    }
  } else if (surf < 1.5 || surf > 3.5) {
    // An open edge: the last hand's width ravels into grit, dust and broken lumps over the soil.
    float ravel = 1.0 - smoothstep(0.02, 0.62, fray + 0.9 * matP3.g + 0.25 * matP2.g);
    float broken = 1.0 - smoothstep(0.0, 0.13, fray + 0.10 * matP1.b);
    vec3 grit = vec3(0.262, 0.232, 0.190) * (1.0 + 1.0 * matP1.b + 0.4 * matP2.b);
    vec3 soil = vec3(0.150, 0.122, 0.086) * (1.0 + 0.8 * matP1.r + 0.6 * matP2.g);
    col = mix(col, grit, ravel * 0.58 * near);
    col = mix(col, mix(soil, grit, step(0.06, matP2.b)), broken * 0.85 * near);
    matHeight += (matP1.b * 0.006 * ravel - 0.012 * broken) * near;
    matRough = mix(matRough, 0.95, ravel);
    matCavity = max(matCavity, 0.35 * broken * near * step(matP1.b, -0.1));
    matPool += 0.10 * ravel;
  }
  matPool = clamp(matPool, 0.0, 1.2);
  matHeight *= near;
}

// Paint film over the surface: thin where the stones stand proud, gone along cracks, scrubbed by
// tyres, faded in stretches between repaints and dulled by a film of road dirt.
float matPaintWear(vec2 w, float v, float fw, float dist) {
  #ifdef MAT_OFF
  return 0.9;
  #endif
  float repaint = 0.80 + 0.20 * matHash(vec2(floor(v / 45.0), 51.0));
  float thin = smoothstep(-0.10, 0.34, matP3.g + 0.55 * matP2.g + 0.5 * matP4.g + 0.02 + 0.5 * (1.0 - repaint));
  float flake = smoothstep(-0.34 + 0.52 * thin, 0.05 + 0.40 * thin, 0.5 - abs(matP1.r) * 0.9 - 0.42 * thin - 0.35 * matP2.g);
  float worn = mix(1.0 - 0.35 * thin, flake * (1.0 - 0.30 * thin), 1.0 - smoothstep(0.004, 0.02, fw));
  return clamp(repaint * worn * (1.0 - 0.9 * matCracks), 0.0, 1.0);
}
`;
