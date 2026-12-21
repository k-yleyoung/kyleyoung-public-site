// Road surface detail for the road ribbons (roads.js), modelled on the 2026 Street View
// captures: oxidised asphalt with aggregate, sealed and open cracks, tar snakes, patches,
// potholes, oil down the lane centres and polish in the wheel paths; chip seal on rural
// roads; crushed-limestone gravel with tyre tracks and windrows; jointed concrete; iron
// covers, curb grates and gutter sediment. Everything is in world or lane metres, so it
// never tiles, and filtered by the pixel footprint so it fades without shimmering.
//
// Outputs (globals): matRough, matF0, matHeight (bump, metres), matPool (where water
// collects, 0..1), matCavity (ambient occlusion in cracks and holes).
// Input (global): matCovers, 0 on county roads without sewers (no manholes or inlet grates).
// Needs NOISE_GLSL and MAT_PBR_GLSL.

export const MAT_ROAD_GLSL = /* glsl */ `
float matRough, matF0, matHeight, matPool, matCavity, matCracks;
float matCovers = 1.0;

// Gutter, crown and age shared by the paved surfaces.
float matRoadAge(vec2 w) {
  return smoothstep(0.30, 0.78, 0.62 * vnoise(w * 0.0105 + 3.7) + 0.38 * vnoise(w * 0.047 + 11.0));
}

// Hand-poured crack sealant: a wobbly band, wider where it was overbanded.
float matSealBand(float d, float along, float seed, float fw) {
  float width = 0.006 + 0.008 * vnoise(vec2(along * 2.3, seed)) + 0.011 * smoothstep(0.72, 0.95, vnoise(vec2(along * 0.45, seed + 4.0)));
  float edge = 0.004 * vnoise(vec2(along * 19.0, seed + 9.0));
  return matBand(d + edge, width, fw);
}

// Lines of cracks and sealant in lane coordinates (x across, v along) and world space.
void matCrackField(vec2 w, float x, float v, float hw, float laneFade, float age, float wheel, float fw,
                   float detail, float pass, out float open, out float seal) {
  open = 0.0; seal = 0.0;
  float ax = abs(x);
  // A fixed cell with a jittered centre places candidates 9-25 m apart.
  // Age controls the chance of a crack, never its position across the crown.
  float cellT = floor(v / 17.0);
  vec3 h = vec3(matHash(vec2(cellT, 91.0)), matHash(vec2(cellT, 92.0)), matHash(vec2(cellT, 93.0)));
  float at = (cellT + 0.27 + 0.46 * h.y) * 17.0;
  if (laneFade > 0.0 && h.x < 0.35 + 0.6 * age && abs(v - at) < 1.2) {
    float bend = (vnoise(vec2(x * 0.8, cellT * 3.1)) - 0.5) * 0.7 + x * (h.z - 0.5) * 0.16
      + (vnoise(vec2(x * 7.3, cellT)) - 0.5) * 0.05;
    float d = abs(v - at - bend);
    float reach = laneFade * (1.0 - smoothstep(0.80, 1.02, ax / hw + 0.5 * (h.z - 0.35)));
    if (h.y < 0.62) seal = max(seal, matSealBand(d, x, cellT, fw) * reach);
    else open = max(open, matBand(d, 0.004 + 0.003 * h.z, fw) * reach * detail);
  }
  // A longitudinal paving joint at the crown, opening up in segments.
  if (ax < 0.75 && laneFade > 0.0) {
    float joint = abs(x - 0.32 * (vnoise(vec2(v * 0.13, 0.0)) - 0.5) - 0.12 * (vnoise(vec2(v * 0.9, 7.0)) - 0.5)
      - 0.025 * (vnoise(vec2(v * 6.1, 3.0)) - 0.5));
    float segment = smoothstep(0.50, 0.62, vnoise(vec2(v * 0.06, 3.0)));
    float sealedJoint = step(0.45, matHash(vec2(floor(v / 60.0), 17.0)));
    seal = max(seal, matSealBand(joint, v, 2.0, fw) * segment * sealedJoint * laneFade);
    open = max(open, matBand(joint, 0.004, fw) * segment * (1.0 - sealedJoint) * laneFade * detail);
  }

  // Block cracking: an irregular world-space network, warped so the edges wander.
  float zone = smoothstep(0.35, 0.75, vnoise(w * 0.09 + 41.0) * 0.6 + age * 0.55);
  float id = 1.0, cell = 0.0;
  #ifdef MAT_LITE
  zone = 0.0;
  #endif
  if (detail > 0.0 && zone > 0.01) {
    vec2 q = w / 3.1;
    q += 0.38 * (vec2(vnoise(w * 0.71), vnoise(w * 0.71 + 17.0)) - 0.5) + 0.06 * (vnoise(w * 4.3) - 0.5);
    float e = matCellEdge(q, id, cell) * 3.1;
    if (id < 0.62 * zone) {
      if (id < 0.20 * zone) seal = max(seal, matSealBand(e, dot(w, vec2(0.7)), id * 40.0, fw) * 0.9);
      else open = max(open, matBand(e, 0.0035 + 0.003 * cell, fw) * detail);
    }
  }
  #ifndef MAT_LITE
  if (detail > 0.0 && wheel > 0.05 && fw < 0.02) {
    // Fatigue (alligator) cracking in irregular zones of the oldest wheel paths.
    float zoneShape = vnoise(vec2(x, v) * vec2(1.3, 0.45) + 13.0) * 0.55 + vnoise(vec2(v * 0.05, pass * 5.0)) * 0.6;
    float fatigue = smoothstep(0.25, 0.7, wheel + 0.3 * zoneShape) * smoothstep(0.80, 0.92, zoneShape + 0.3 * age);
    if (fatigue > 0.01) {
      vec2 g = w / 0.22;
      g += 0.7 * (vec2(vnoise(g * 0.6), vnoise(g * 0.6 + 9.0)) - 0.5) + 0.12 * (vec2(vnoise(g * 3.1), vnoise(g * 3.1 + 5.0)) - 0.5);
      float e2 = matCellEdge(g, id, cell) * 0.22;
      float broken = step(0.45, id) * smoothstep(0.2, 0.9, fatigue + 0.4 * cell - 0.2);
      open = max(open, 0.7 * matBand(e2, 0.0012 + 0.0012 * cell, fw) * broken * (1.0 - smoothstep(0.008, 0.02, fw)));
    }
  }
  #endif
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
  vec3 iron = mix(vec3(0.045, 0.043, 0.041), vec3(0.085, 0.055, 0.035), 0.5 * vnoise(d * 9.0 + seed));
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
  vec3 iron = mix(vec3(0.05, 0.047, 0.044), vec3(0.09, 0.06, 0.04), vnoise(d * 11.0));
  col = mix(col, mix(iron * 1.4, vec3(0.006), slot), frame);
  matHeight += frame * (-0.01 - 0.05 * slot);
  matRough = mix(matRough, 0.6, frame);
  matF0 = mix(matF0, 0.25, frame * (1.0 - slot));
  matCavity = max(matCavity, slot * 0.9);
}

vec3 matStones(vec2 w, float cellSize, float fw, out float height) {
  // At this footprint the packed grain already carries the averaged colour.
  if (fw >= 0.7 * cellSize) { height = 0.0; return vec3(1.0); }
  float id, cell;
  float e = matCellEdge(w / cellSize, id, cell);
  float visible = 1.0 - smoothstep(0.25, 0.7, fw / cellSize);
  float body = smoothstep(0.02, 0.32, e);
  height = body * (0.35 + 0.65 * cell) * cellSize * 0.45 * visible;
  vec3 tone = mix(vec3(0.62, 0.60, 0.55), vec3(0.86, 0.84, 0.78), cell);
  tone = mix(tone, vec3(0.70, 0.58, 0.46), step(0.82, id));
  return mix(vec3(1.0), mix(vec3(0.45), tone * 1.25, body), visible);
}

// surf: 0 asphalt, 1 concrete, 2 gravel, 3 county gravel, 4 chip seal, 5 brick.
void matRoadSurface(inout vec3 col, vec2 w, float x, float v, float hw, float surf, float style,
                    float laneFade, float dist, float fw, vec3 grit) {
  matRough = 0.86; matF0 = 0.035; matHeight = 0.0; matPool = 0.0; matCavity = 0.0; matCracks = 0.0;
  #ifdef MAT_OFF
  return;
  #endif
  if (dist > 150.0) {
    matRough = surf < 1.5 ? 0.80 : 0.92;
    matF0 = 0.035;
    matPool = 0.15;
    return;
  }
  float ax = abs(x);
  float side = x >= 0.0 ? 1.0 : 0.0;
  float junction = style == 4.0 ? 0.0 : laneFade;
  float age = matRoadAge(w);
  float near = 1.0 - smoothstep(60.0, 120.0, dist);
  float detail = 1.0 - smoothstep(0.035, 0.09, fw);
  float micro = 1.0 - smoothstep(0.004, 0.018, fw);
  float crown = smoothstep(0.35, 1.0, ax / max(hw, 0.5)) * junction;
  float basin = 0.68 * vnoise(w * vec2(0.23, 0.29) + 3.1) + 0.32 * vnoise(w * 0.93 + 8.0);
  float dip = smoothstep(0.55, 0.85, basin);
  matPool = 0.22 * crown * crown + 0.20 * basin + 0.62 * dip;

  // Wheel paths and the oil-stained strip between them, from the lane layout.
  float laneW = hw > 5.2 ? 3.5 : max(hw, 1.6);
  float laneC = hw > 5.2 ? (floor(ax / laneW) + 0.5) * laneW : 0.5 * hw;
  float wander = (vnoise(vec2(v * 0.045, side * 7.0)) - 0.5) * 0.30;
  float centre = abs(ax - laneC + wander);
  float wheel = (1.0 - smoothstep(0.12, 0.50, abs(centre - 0.86))) * junction;
  float drip = (1.0 - smoothstep(0.10, 0.52, centre)) * junction;
  float edge = smoothstep(hw - 0.6, hw - 0.04, ax) * junction;

  if (surf < 0.5 || (surf > 3.5 && surf < 4.5)) {
    bool chip = surf > 3.5;
    float pass = matHash(vec2(floor(v / 150.0), side + 3.0)) - 0.5;
    // Oxidised binder greys and warms with age; each paving pass reads slightly differently.
    vec3 tint = mix(vec3(0.86, 0.87, 0.9), vec3(1.16, 1.12, 1.05), age);
    col *= tint * (1.0 + 0.07 * pass * junction) * (0.94 + 0.12 * vnoise(w * 0.31 + 5.0));
    if (chip) {
      // Single-size chips in a dark binder: pale and coarse, bleeding black in the wheel paths.
      float stoneH;
      vec3 chips = matStones(w + 0.37 * vec2(grit.b), 0.016, fw, stoneH);
      col = mix(col, vec3(0.24, 0.225, 0.20) * (0.82 + 0.5 * grit.b), 0.55) * mix(vec3(1.0), chips, 0.55 * micro);
      matHeight += stoneH;
      float bleed = wheel * smoothstep(0.35, 0.75, vnoise(vec2(v * 0.11, ax * 2.0)) + 0.3 * (1.0 - age));
      col = mix(col, vec3(0.05, 0.048, 0.046), 0.62 * bleed);
      matRough = mix(0.9, 0.42, bleed);
      col = mix(col, col * vec3(1.12, 1.08, 1.0), 0.35 * (edge + drip * 0.5) * (1.0 - bleed));
    } else {
      // Exposed aggregate where traffic has worn away the binder film.
      float exposed = clamp(0.35 * age + 0.45 * wheel * age + 0.2 * (grit.r + 0.5) - 0.12, 0.0, 1.0);
      float meso = 1.0 - smoothstep(0.01, 0.05, fw);
      col *= 1.0 + micro * (exposed * (0.95 * grit.r + 0.12) + 0.28 * grit.g);
      // Mottling at the scale of a stride: binder rich and stone rich areas, old tyre marks.
      col *= 0.92 + 0.10 * vnoise(w * 1.1 + 2.0) + 0.06 * vnoise(w * 3.3) * meso;
      matHeight += grit.r * 0.003 * micro;
      matRough = 0.84 - 0.14 * wheel;
      col *= 1.0 - wheel * (0.10 - 0.06 * age);
      if (style > 2.5 && style < 3.5 && junction > 0.0) {
        // Town residential streets are seal-coated over old asphalt (sampled from the 2026
        // captures: brown-grey, R:G:B about 1.07:1:0.90): sections sealed in different years,
        // a dusty ravelled edge, and wide bands of crack sealant ("tar snakes").
        // Coarse age and compacted aggregate follow the block through a
        // bend. Do not reset the colour abruptly on a 38 m repeating grid.
        float fresh = 1.0 - smoothstep(0.02, 0.25, age);
        vec3 binder = mix(vec3(1.09, 1.01, 0.93), vec3(0.84, 0.82, 0.79), fresh);
        col *= mix(vec3(1.0), binder * (0.94 + 0.12 * vnoise(w * 0.17 + 9.0)), junction);
        // Exposed chips from the grain texture already sampled (no cellular noise: budget).
        float chipsUp = smoothstep(0.05, 0.35, grit.b) * micro * (1.0 - fresh);
        col *= 1.0 + junction * (0.45 * chipsUp - 0.12 * micro * (1.0 - fresh));
        matHeight += 0.004 * chipsUp * junction;
        float ravel = smoothstep(hw - 1.1 - 0.5 * vnoise(vec2(v * 0.3, side)), hw - 0.15, ax) * junction;
        col = mix(col, col * vec3(1.32, 1.28, 1.2) + vec3(0.025, 0.021, 0.015), ravel * (0.55 + 0.45 * vnoise(w * 2.3)));
        matRough = mix(matRough, 0.93, ravel);
        // Sealant: the paving joint near the crown, longitudinal cracks and transverse ones.
        float meander = 0.29 * (vnoise(vec2(v * 0.09, 17.0)) - 0.5) + 0.12 * (vnoise(vec2(v * 0.7, 3.0)) - 0.5);
        float wide = 0.016 + 0.022 * vnoise(vec2(v * 0.35, 5.0));
        float tar = matBand(abs(x - meander), wide, fw) * step(0.35, matHash(vec2(floor(v / 23.0), 61.0)));
        float lon = matBand(abs(ax - laneC - 0.9 + 0.32 * vnoise(vec2(v * 0.26, side + 8.0))), 0.018, fw)
          * smoothstep(0.55, 0.7, vnoise(vec2(v * 0.05, side + 2.0)));
        float cellT = floor(v / 9.0);
        float tv = (cellT + 0.5 + 0.35 * (matHash(vec2(cellT, 71.0)) - 0.5)) * 9.0 + 0.6 * (vnoise(vec2(x * 0.8, cellT)) - 0.5);
        float trans = matBand(abs(v - tv), 0.03, fw) * step(0.45, matHash(vec2(cellT, 72.0)));
        float sealant = clamp(max(tar, max(lon, trans)) * junction * (1.0 - fresh * 0.7), 0.0, 1.0);
        col = mix(col, vec3(0.045, 0.043, 0.040), (0.62 + 0.25 * grit.r) * sealant);
        matRough = mix(matRough, 0.32, sealant);
        matPool += 0.15 * sealant;
      }
    }
    // Ruts hold water in the wheel paths of old roads.
    matHeight -= wheel * age * 0.004;
    matPool += 0.28 * wheel * age;

    // Oil drips down the middle of each lane: a faint strip with soft blotches. The mean
    // darkening matches the old blotchy version, so the street grey stays where it was.
    float spots = smoothstep(0.45, 0.85, vnoise(vec2(v * 0.8, ax * 2.6 + side * 5.0)) + 0.25 * vnoise(w * 3.1));
    float oil = drip * (0.62 + 0.38 * spots) * (chip ? 0.6 : 1.0);
    col *= 1.0 - 0.24 * oil;
    matRough = mix(matRough, 0.55, oil * spots * 0.6);

    // Patches: utility cuts and skin patches with sealed seams, fewer cracks inside.
    float inside = 0.0;
    if (near > 0.0 && junction > 0.0) {
      float cellP = floor(v / 21.0);
      vec4 ph = vec4(matHash(vec2(cellP, 3.0)), matHash(vec2(cellP, 4.0)), matHash(vec2(cellP, 5.0)), matHash(vec2(cellP, 6.0)));
      if (ph.x < 0.40) {
        float len = mix(1.0, 5.0, ph.y * ph.y);
        float wid = mix(0.8, min(3.0, 2.0 * hw), ph.z);
        float cx = (ph.w - 0.5) * max(0.0, 2.0 * hw - wid);
        float cv = (cellP + 0.5) * 21.0 + (ph.y - 0.5) * (21.0 - len) * 0.8;
        vec2 dd = abs(vec2(x - cx, v - cv)) - 0.5 * vec2(wid, len);
        float sd = max(dd.x, dd.y) + 0.03 * (vnoise(vec2(x, v) * 2.7) - 0.5);
        inside = (1.0 - smoothstep(-fw, fw, sd)) * junction * near;
        float fresh = step(0.5, ph.w);
        vec3 patchCol = col * mix(1.12, 0.80, fresh) * (1.0 + 0.25 * grit.g);
        col = mix(col, patchCol, inside);
        matHeight += inside * 0.004;
        float seam = matSealBand(abs(sd), v + x, cellP, fw) * junction * near * step(0.3, ph.z);
        col = mix(col, vec3(0.045, 0.043, 0.040), seam * 0.85);
        matRough = mix(matRough, 0.34, seam);
        matRough = mix(matRough, 0.80, inside * fresh);
      }
    }

    // Cracks: thermal, joint and block cracks; fatigue in the wheel paths.
    if (near > 0.0) {
      float open, seal;
      matCrackField(w, x, v, hw, junction, age * (1.0 - 0.8 * inside), wheel, fw, detail, side, open, seal);
      open *= near * (1.0 - 0.85 * inside);
      seal *= near * (1.0 - 0.6 * inside);
      matCracks = open;
      col = mix(col, vec3(0.045, 0.043, 0.040), seal * 0.85);
      matRough = mix(matRough, 0.30, seal);
      matHeight += seal * 0.0015 - open * 0.006;
      col *= 1.0 - 0.72 * open;
      matCavity = max(matCavity, open);
      matPool += 0.2 * open;
    }

    // Potholes, mostly where old pavement meets the wheel paths and edges.
    if (near > 0.0 && junction > 0.0) {
      float cellH = floor(v / 31.0);
      vec4 hh = vec4(matHash(vec2(cellH, 7.0 + side)), matHash(vec2(cellH, 8.0)), matHash(vec2(cellH, 9.0)), matHash(vec2(cellH, 10.0)));
      if (hh.x < 0.04 + 0.30 * age * age) {
        float sideSign = hh.w < 0.5 ? -1.0 : 1.0;
        float across = hh.y < 0.45 ? hw - 0.45 : laneC + (hh.z < 0.5 ? -0.86 : 0.86);
        vec2 c = vec2(sideSign * across, (cellH + 0.2 + 0.6 * hh.z) * 31.0);
        vec2 d = vec2(x, v) - c;
        float radius = mix(0.16, 0.42, hh.y);
        float r = length(d * vec2(1.0, 0.82)) - radius * (0.75 + 0.5 * vnoise(d * 6.0 + cellH));
        float hole = (1.0 - smoothstep(-0.02, 0.012, r)) * junction;
        if (hole > 0.0) {
          float depth = 1.0 - smoothstep(-0.06, 0.012, r);
          vec3 base = vec3(0.13, 0.12, 0.105) * (0.65 + 0.9 * (grit.b + 0.5));
          col = mix(col, base * (1.0 - 0.45 * depth), hole);
          matHeight -= 0.045 * depth * hole;
          matRough = mix(matRough, 0.97, hole);
          matPool = max(matPool, 0.75 + 0.35 * depth * hole);
          matCavity = max(matCavity, 0.45 * depth * hole);
        }
        // Loose fragments thrown around the hole.
        float spill = (1.0 - smoothstep(0.0, 0.5, r)) * (1.0 - hole) * smoothstep(0.62, 0.8, vnoise(d * 18.0));
        col *= 1.0 + 0.4 * spill * junction;
      }
    }
  } else if (surf < 1.5) {
    // Jointed concrete: slabs of slightly different pours, sealed joints, spalls and faulting.
    float slabV = floor((v + 0.02) / 4.5);
    float slab = mix(0.5, matHash(vec2(slabV, side + 2.0 * floor(hw))), junction);
    col *= (0.92 + 0.14 * slab) * mix(vec3(1.0), vec3(1.04, 1.02, 0.97), age);
    float jv = abs(mod(v + 0.02, 4.5) - 2.25);
    float jointV = abs(jv - 2.25);
    float jointX = ax;
    float joints = max(matBand(jointV, 0.006, fw), matBand(jointX, 0.006, fw)) * junction;
    float spall = (1.0 - smoothstep(0.0, 0.06, min(jointV, jointX))) * smoothstep(0.66, 0.84, vnoise(w * 7.0)) * junction;
    col = mix(col, col * 0.62, spall * near);
    matHeight += (slab - 0.5) * 0.006 * junction - joints * 0.004 - spall * 0.006;
    col *= 1.0 - 0.45 * joints * near;
    matCavity = max(matCavity, joints * 0.6);
    matPool += 0.25 * joints + 0.15 * slab;
    // Broom finish across the slab, and tyre polish.
    float broom = micro > 0.0 ? (vnoise(vec2(v * 140.0, x * 3.0)) - 0.5) * micro * junction : 0.0;
    col *= 1.0 + 0.10 * broom - 0.05 * wheel;
    matHeight += broom * 0.0006;
    matRough = 0.80 - 0.16 * wheel;
    // Corner breaks and a few slabs patched with asphalt.
    if (near > 0.0) {
      if (slab >= 0.8 && detail > 0.0) {
        float id, cell;
        float e = matCellEdge(vec2(x, v) / vec2(1.7, 2.1) + slabV * 3.1, id, cell) * 1.8;
        float crack = matBand(e, 0.003, fw) * step(id, 0.5) * detail * near * junction;
        col *= 1.0 - 0.6 * crack;
        matCracks = crack;
        matCavity = max(matCavity, crack);
      }
      // Rare, and weathered grey rather than fresh black (photos 3203, 3218).
      float patched = step(0.975, matHash(vec2(slabV, 13.0 + side))) * junction * near;
      col = mix(col, vec3(0.12, 0.116, 0.11) * (1.0 + 0.6 * grit.r), patched);
      matRough = mix(matRough, 0.85, patched);
    }
  } else if (surf < 3.5) {
    // Crushed limestone: compacted tyre tracks, loose windrows, washboard and dust.
    float stoneH;
    vec3 stones = matStones(w, 0.034, fw, stoneH);
    float gravelMicro = 1.0 - smoothstep(0.006, 0.03, fw);
    float tracks = (1.0 - smoothstep(0.18, 0.55, abs(ax - min(0.9, 0.38 * hw) + wander))) * junction;
    float windrow = max(1.0 - smoothstep(0.0, 0.45, ax), smoothstep(hw - 0.9, hw - 0.3, ax)) * junction;
    vec3 loose = mix(vec3(0.33, 0.315, 0.285), vec3(0.40, 0.38, 0.345), vnoise(w * 0.9));
    vec3 compacted = mix(vec3(0.245, 0.23, 0.205), vec3(0.29, 0.27, 0.24), vnoise(w * 0.7));
    vec3 ground = mix(loose, compacted, tracks * 0.85);
    float dust = smoothstep(0.3, 0.8, vnoise(w * 0.18));
    ground = mix(ground, ground * vec3(1.1, 1.06, 1.0), dust * 0.5);
    ground = mix(ground, ground * vec3(1.02, 0.95, 0.85), 0.4 * smoothstep(0.5, 0.9, vnoise(w * 0.35 + 7.0)));
    col = mix(col, ground, 0.8) * (1.0 + gravelMicro * (0.9 - 0.5 * tracks) * grit.b)
      * mix(vec3(1.0), stones, 0.35 * (1.0 - 0.7 * tracks));
    matHeight += (grit.b * 0.012 * gravelMicro + stoneH * 0.6) * (1.0 - 0.6 * tracks) + 0.015 * windrow - 0.01 * tracks;
    float washboard = sin(v * 9.0 + 0.4 * vnoise(vec2(x, v) * 0.5)) * smoothstep(0.55, 0.8, vnoise(vec2(v * 0.02, 1.0)));
    matHeight += 0.0035 * washboard * tracks * (1.0 - smoothstep(0.012, 0.035, fw));
    matRough = 0.95;
    matPool = 0.5 * basin + 0.3 * tracks + 0.1 * (1.0 - windrow);
    // Shallow potholes and washouts.
    float holes = smoothstep(0.76, 0.88, vnoise(w * 0.55 + 21.0) * 0.6 + vnoise(w * 2.1) * 0.4) * junction * (0.4 + 0.6 * tracks);
    col *= 1.0 - 0.12 * holes;
    matHeight -= 0.03 * holes;
    matPool = max(matPool, 0.55 + 0.5 * holes * step(0.01, holes));
  }

  // Covers and inlets on town streets (county roads have no sewers).
  if (near > 0.0 && style != 4.0 && style < 4.5 && surf < 1.5 && hw >= 2.6 && junction > 0.9 && matCovers > 0.5) {
    float cellM = floor(v / 47.0);
    vec2 mh = vec2(matHash(vec2(cellM, 21.0 + floor(hw * 4.0))), matHash(vec2(cellM, 22.0)));
    if (mh.x < 0.55) {
      float mx = hw < 5.2 ? (mh.y - 0.5) * 0.9 : (mh.y < 0.5 ? -1.0 : 1.0) * laneC;
      matManhole(col, vec2(x - mx, v - (cellM + 0.3 + 0.4 * mh.y) * 47.0), fw, cellM);
    }
    float cellG = floor(v / 63.0);
    vec2 gh = vec2(matHash(vec2(cellG, 31.0 + floor(hw * 4.0))), matHash(vec2(cellG, 32.0)));
    if (gh.x < 0.45 && style < 3.5) {
      float gs = gh.y < 0.5 ? -1.0 : 1.0;
      matGrate(col, vec2(x * gs - (hw - 0.38), v - (cellG + 0.25 + 0.5 * gh.y) * 63.0), fw);
    }
  }

  // Gutter sediment, grit and leaves against the edges of paved streets.
  if (surf < 1.5 || (surf > 3.5 && surf < 4.5)) {
    float silt = edge * (0.45 + 0.55 * vnoise(w * 0.6)) * near;
    col = mix(col, vec3(0.13, 0.115, 0.092) * (0.8 + 0.6 * (grit.g + 0.5)), silt * 0.55);
    float leaves = smoothstep(0.80, 0.9, vnoise(w * 7.7)) * edge * detail;
    col = mix(col, mix(vec3(0.17, 0.085, 0.03), vec3(0.11, 0.09, 0.04), vnoise(w * 31.0)), leaves * 0.8);
    matPool += 0.25 * edge;
  }
  matPool = clamp(matPool, 0.0, 1.2);
}

// Paint film over the surface: thin where the aggregate shows, chipped along cracks,
// faded in segments between repaints, and scrubbed by tyres in the wheel paths.
float matPaintWear(vec2 w, float v, vec3 grit, float fw, float dist) {
  #ifdef MAT_OFF
  return 1.0;
  #endif
  if (dist > 140.0) return 0.82;
  float repaint = 0.70 + 0.30 * matHash(vec2(floor(v / 45.0), 51.0));
  float micro = 1.0 - smoothstep(0.006, 0.03, fw);
  float speckle = mix(1.0, smoothstep(-0.28, 0.12, grit.r + 0.35 * (vnoise(w * 23.0) - 0.5)), micro);
  float scuffed = 1.0 - 0.55 * smoothstep(0.55, 0.9, vnoise(w * vec2(0.6, 2.2)));
  return clamp(repaint * speckle * scuffed * (1.0 - 0.9 * matCracks), 0.0, 1.0);
}
`;
