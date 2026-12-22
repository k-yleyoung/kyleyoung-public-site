// Blood artwork for hit-effects.js: painted alpha atlases (drops, pools, smears, wounds, fabric
// soak, mist) and the decal material that every gore batch shares. Painted once per page on a
// 2D canvas; Node tests get tiny placeholders. Per-instance opacity, wetness and atlas tile come
// from one `goreInfo` attribute, so a whole batch of decals is still one draw call.
import * as THREE from 'three';
import { MAT_PBR_GLSL, matEnvironmentGLSL } from './mat-pbr.js';

const TILE = 128;

// Small deterministic generator so every page paints the same blood.
function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function canvas(size) {
  if (typeof OffscreenCanvas === 'function') return new OffscreenCanvas(size, size);
  if (typeof document !== 'undefined' && document.createElement) {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    return c;
  }
  return null;
}

// A closed blob: radius r with low-frequency wobble and fine ragged edge.
function blobPath(ctx, x, y, r, rand, { wobble = .18, rag = .05, stretch = 1, points = 40 } = {}) {
  const phase = [rand() * 6.3, rand() * 6.3, rand() * 6.3];
  ctx.beginPath();
  for (let i = 0; i <= points; i++) {
    const a = i / points * Math.PI * 2;
    const k = 1 + wobble * (.55 * Math.sin(2 * a + phase[0]) + .3 * Math.sin(3 * a + phase[1]) + .15 * Math.sin(5 * a + phase[2]))
      + rag * (rand() - .5);
    const px = x + Math.cos(a) * r * k * stretch, py = y + Math.sin(a) * r * k;
    if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
  }
  ctx.closePath();
}

function dot(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, Math.max(.4, r), 0, Math.PI * 2);
  ctx.fill();
}

// Fill white, then darken the rim: blood dries first at its edge (the coffee-ring effect).
function rimmed(ctx, path, rim = .55, width = 3) {
  path();
  ctx.fillStyle = '#fff';
  ctx.fill();
  ctx.save();
  path();
  ctx.clip();
  ctx.lineWidth = width * 2;
  const g = Math.round(255 * rim);
  ctx.strokeStyle = `rgb(${g},${g},${g})`;
  ctx.filter = 'blur(1.5px)';
  path();
  ctx.stroke();
  ctx.restore();
}

// --- tiles (each painter draws one TILE x TILE cell, origin at its top-left) ---

// 0 round drop, 1 directional streak (travel is +x), 2 fine spray, 3 high-energy splash.
const SPLATS = [
  (ctx, rand) => {
    const c = TILE / 2;
    rimmed(ctx, () => blobPath(ctx, c, c, TILE * .25, rand, { wobble: .12, rag: .04 }), .5, 2.5);
    ctx.fillStyle = '#fff';
    for (let i = 0; i < 9; i++) {
      const a = rand() * 6.28, d = TILE * (.3 + .14 * rand());
      dot(ctx, c + Math.cos(a) * d, c + Math.sin(a) * d, TILE * (.012 + .025 * rand()));
    }
  },
  (ctx, rand) => {
    const c = TILE / 2;
    rimmed(ctx, () => {
      ctx.beginPath();
      ctx.ellipse(c - TILE * .14, c, TILE * .16, TILE * .12, 0, Math.PI * .5, Math.PI * 1.5);
      ctx.bezierCurveTo(c + TILE * .05, c - TILE * .1, c + TILE * .22, c - TILE * .03, c + TILE * .3, c);
      ctx.bezierCurveTo(c + TILE * .22, c + TILE * .03, c + TILE * .05, c + TILE * .1, c - TILE * .14, c + TILE * .12);
      ctx.closePath();
    }, .55, 2);
    ctx.fillStyle = '#fff';
    for (let i = 0; i < 7; i++) {
      const d = TILE * (.33 + .13 * i * (.6 + .5 * rand()));
      dot(ctx, c - TILE * .14 + d, c + (rand() - .5) * TILE * .08, TILE * (.028 - .003 * i) * (.6 + .6 * rand()));
    }
  },
  (ctx, rand) => {
    const c = TILE / 2;
    ctx.fillStyle = '#fff';
    for (let i = 0; i < 90; i++) {
      const r = Math.sqrt(rand()) * TILE * .42, a = (rand() - .5) * Math.PI * 1.7;
      const x = c - TILE * .2 + Math.cos(a) * r * 1.1, y = c + Math.sin(a) * r * .8;
      dot(ctx, x, y, TILE * (.004 + .016 * rand() ** 2.5) * (1.2 - r / TILE));
    }
  },
  (ctx, rand) => {
    const c = TILE / 2;
    rimmed(ctx, () => blobPath(ctx, c, c, TILE * .17, rand, { wobble: .3, rag: .12 }), .5, 2);
    ctx.fillStyle = '#fff';
    ctx.strokeStyle = '#fff';
    for (let i = 0; i < 13; i++) {
      const a = rand() * 6.28, d0 = TILE * .14, d1 = TILE * (.24 + .19 * rand());
      ctx.lineWidth = TILE * (.012 + .02 * rand());
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(c + Math.cos(a) * d0, c + Math.sin(a) * d0);
      ctx.lineTo(c + Math.cos(a) * d1, c + Math.sin(a) * d1);
      ctx.stroke();
      dot(ctx, c + Math.cos(a) * (d1 + TILE * .03), c + Math.sin(a) * (d1 + TILE * .03), TILE * (.012 + .02 * rand()));
    }
  },
];

// Pools: overlapping lobes with a dark drying rim and a slightly lighter, glossy middle.
function poolTile(lobes, satellites) {
  return (ctx, rand) => {
    const c = TILE / 2;
    const parts = [[c, c, TILE * .3, Math.floor(rand() * 1e9)]];
    for (let i = 1; i < lobes; i++) {
      const a = rand() * 6.28, d = TILE * (.1 + .1 * rand());
      parts.push([c + Math.cos(a) * d, c + Math.sin(a) * d, TILE * (.13 + .1 * rand()), Math.floor(rand() * 1e9)]);
    }
    // Rim tone under everything, then the wet interior of every lobe inset by the rim width,
    // so only the outline of the union stays dark (not the seams between lobes).
    const fill = (inset, style, filter) => {
      ctx.save();
      ctx.filter = filter;
      ctx.fillStyle = style;
      for (const [x, y, r, seed] of parts) {
        blobPath(ctx, x, y, r - inset, seeded(seed), { wobble: .1, rag: .015, points: 48 });
        ctx.fill();
      }
      ctx.restore();
    };
    fill(0, 'rgb(125,125,125)', 'none');
    fill(TILE * .028, '#fff', 'blur(2px)');
    ctx.save();
    const g = ctx.createRadialGradient(c, c, 0, c, c, TILE * .42);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(1, 'rgba(150,150,150,.3)');
    ctx.fillStyle = g;
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillRect(0, 0, TILE, TILE);
    ctx.restore();
    ctx.fillStyle = '#fff';
    for (let i = 0; i < satellites; i++) {
      const a = rand() * 6.28, d = TILE * (.36 + .08 * rand());
      dot(ctx, c + Math.cos(a) * d, c + Math.sin(a) * d, TILE * (.01 + .018 * rand()));
    }
  };
}
const POOLS = [poolTile(3, 0), poolTile(5, 4), poolTile(6, 2), poolTile(4, 9)];

// 0 wall drip run (+y in the texture is down the wall), 1 drag smear along +x, 2 wiped smear,
// 3 several thin runs from a spatter line.
const SMEARS = [
  (ctx, rand) => {
    const c = TILE / 2;
    rimmed(ctx, () => {
      ctx.beginPath();
      ctx.ellipse(c, TILE * .16, TILE * .085, TILE * .07, 0, Math.PI, 0);
      ctx.bezierCurveTo(c + TILE * .06, TILE * .4, c + TILE * .025, TILE * .7, c + TILE * .03, TILE * .82);
      ctx.arc(c, TILE * .84, TILE * .033, 0, Math.PI);
      ctx.bezierCurveTo(c - TILE * .025, TILE * .7, c - TILE * .06, TILE * .4, c - TILE * .085, TILE * .16);
      ctx.closePath();
    }, .6, 1.5);
  },
  (ctx, rand) => {
    ctx.save();
    ctx.filter = 'blur(1.2px)';
    for (let i = 0; i < 26; i++) {
      const y = TILE * (.32 + .36 * rand()), w = TILE * (.004 + .016 * rand());
      const g = Math.round(150 + 105 * rand());
      ctx.strokeStyle = `rgba(${g},${g},${g},${.5 + .5 * rand()})`;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(TILE * (.04 + .12 * rand()), y);
      ctx.bezierCurveTo(TILE * .35, y + (rand() - .5) * 6, TILE * .65, y + (rand() - .5) * 6, TILE * (.8 + .16 * rand()), y + (rand() - .5) * 4);
      ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = '#fff';
    blobPath(ctx, TILE * .14, TILE * .5, TILE * .13, rand, { wobble: .2, rag: .05, stretch: .7 });
    ctx.fill();
  },
  (ctx, rand) => {
    ctx.save();
    ctx.filter = 'blur(2px)';
    ctx.lineCap = 'round';
    for (let i = 0; i < 18; i++) {
      const r = TILE * (.2 + .2 * rand()), w = TILE * (.01 + .04 * rand());
      ctx.strokeStyle = `rgba(255,255,255,${.25 + .6 * rand()})`;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.arc(TILE * .5, TILE * .95, r + TILE * .2, Math.PI * (1.15 + .1 * rand()), Math.PI * (1.6 + .25 * rand()));
      ctx.stroke();
    }
    ctx.restore();
  },
  (ctx, rand) => {
    ctx.fillStyle = '#fff';
    ctx.strokeStyle = '#fff';
    ctx.lineCap = 'round';
    for (let i = 0; i < 7; i++) {
      const x = TILE * (.15 + .7 * rand()), top = TILE * (.1 + .1 * rand()), len = TILE * (.2 + .6 * rand());
      ctx.lineWidth = TILE * (.01 + .015 * rand());
      ctx.beginPath();
      ctx.moveTo(x, top);
      ctx.lineTo(x + (rand() - .5) * 3, top + len);
      ctx.stroke();
      dot(ctx, x, top, TILE * (.03 + .025 * rand()));
      dot(ctx, x, top + len, TILE * .016);
    }
  },
];

// Wounds: RGB is depth (dark = deep), alpha the extent. 0 entry, 1 exit, 2 pellet cluster, 3 blunt abrasion.
const WOUNDS = [
  (ctx, rand) => {
    const c = TILE / 2;
    const g = ctx.createRadialGradient(c, c, 0, c, c, TILE * .45);
    g.addColorStop(0, 'rgba(40,40,40,1)');
    g.addColorStop(.18, 'rgba(60,60,60,1)');
    g.addColorStop(.3, 'rgba(170,170,170,.95)');
    g.addColorStop(.55, 'rgba(230,230,230,.55)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    blobPath(ctx, c, c, TILE * .45, rand, { wobble: .08, rag: .04 });
    ctx.fill();
  },
  (ctx, rand) => {
    const c = TILE / 2;
    ctx.fillStyle = 'rgba(235,235,235,.7)';
    blobPath(ctx, c, c, TILE * .42, rand, { wobble: .3, rag: .1 });
    ctx.fill();
    ctx.fillStyle = 'rgb(150,150,150)';
    blobPath(ctx, c, c, TILE * .27, rand, { wobble: .45, rag: .3, points: 26 });
    ctx.fill();
    ctx.fillStyle = 'rgb(35,35,35)';
    blobPath(ctx, c, c, TILE * .15, rand, { wobble: .5, rag: .35, points: 18 });
    ctx.fill();
  },
  (ctx, rand) => {
    const c = TILE / 2;
    ctx.fillStyle = 'rgba(200,200,200,.28)';
    blobPath(ctx, c, c, TILE * .4, rand, { wobble: .2, rag: .05 });
    ctx.fill();
    for (let i = 0; i < 14; i++) {
      const r = Math.sqrt(rand()) * TILE * .34, a = rand() * 6.28;
      const x = c + Math.cos(a) * r, y = c + Math.sin(a) * r;
      ctx.fillStyle = 'rgb(160,160,160)';
      dot(ctx, x, y, TILE * .035);
      ctx.fillStyle = 'rgb(35,35,35)';
      dot(ctx, x, y, TILE * .018);
    }
  },
  (ctx, rand) => {
    const c = TILE / 2;
    ctx.fillStyle = 'rgba(210,210,210,.6)';
    blobPath(ctx, c, c, TILE * .42, rand, { wobble: .25, rag: .08, stretch: 1.1 });
    ctx.fill();
    ctx.save();
    ctx.filter = 'blur(.8px)';
    for (let i = 0; i < 24; i++) {
      const y = c + (rand() - .5) * TILE * .45, x0 = c - TILE * (.1 + .25 * rand());
      const g = Math.round(90 + 90 * rand());
      ctx.strokeStyle = `rgb(${g},${g},${g})`;
      ctx.lineWidth = 1 + 2.5 * rand();
      ctx.beginPath();
      ctx.moveTo(x0, y);
      ctx.lineTo(x0 + TILE * (.2 + .3 * rand()), y + (rand() - .5) * 4);
      ctx.stroke();
    }
    ctx.restore();
  },
];

// Fabric soak: wicked, feathered blots. 0 round, 1 running down (+y), 2 two merged, 3 large saturated.
function soakTile(blots, run) {
  return (ctx, rand) => {
    const c = TILE / 2;
    ctx.save();
    ctx.filter = 'blur(3px)';
    ctx.fillStyle = 'rgba(235,235,235,.8)';
    for (let i = 0; i < blots; i++) {
      blobPath(ctx, c + (rand() - .5) * TILE * .2, c - TILE * .04 + (rand() - .5) * TILE * .16,
        TILE * (.18 + .12 * rand()) * (blots > 3 ? 1.25 : 1), rand, { wobble: .3, rag: .12 });
      ctx.fill();
    }
    if (run) {
      ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(225,225,225,.9)';
      for (let i = 0; i < 3; i++) {
        ctx.lineWidth = TILE * (.05 + .05 * rand());
        const x = c + (rand() - .5) * TILE * .25;
        ctx.beginPath();
        ctx.moveTo(x, c);
        ctx.lineTo(x + (rand() - .5) * 6, c + TILE * (.22 + .2 * rand()));
        ctx.stroke();
      }
    }
    ctx.filter = 'blur(5px)';
    ctx.fillStyle = 'rgba(110,110,110,.75)';
    blobPath(ctx, c, c - TILE * .04, TILE * .12, rand, { wobble: .3, rag: .1 });
    ctx.fill();
    ctx.restore();
  };
}
const SOAKS = [soakTile(2, false), soakTile(3, true), soakTile(3, false), soakTile(5, true)];

// Prints left by feet and tyres that went through a pool (travel is +x, the tile's y is across).
// 0 right shoe, 1 left shoe (mirrored), 2 tyre tread, 3 a tyre track running dry.
function shoe(mirror) {
  return (ctx, rand) => {
    ctx.save();
    if (mirror) { ctx.translate(0, TILE); ctx.scale(1, -1); }
    ctx.fillStyle = '#fff';
    // Forefoot and heel, a narrow arch between them.
    ctx.beginPath();
    ctx.ellipse(TILE * .66, TILE * .52, TILE * .27, TILE * .4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(TILE * .2, TILE * .47, TILE * .15, TILE * .32, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.45)';
    ctx.fillRect(TILE * .26, TILE * .3, TILE * .22, TILE * .3);
    // Tread: thin cuts across the sole, and blotches where the blood did not take.
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = 'rgba(0,0,0,.85)';
    for (let x = TILE * .07; x < TILE * .93; x += TILE * (.05 + .015 * rand())) {
      if (x > TILE * .34 && x < TILE * .42) continue;
      ctx.fillRect(x, TILE * .08, TILE * .018, TILE * .84);
    }
    ctx.fillStyle = 'rgba(0,0,0,.6)';
    for (let i = 0; i < 9; i++) {
      blobPath(ctx, TILE * (.08 + .84 * rand()), TILE * (.15 + .7 * rand()), TILE * (.03 + .06 * rand()), rand, { wobble: .4, rag: .2 });
      ctx.fill();
    }
    ctx.restore();
  };
}

function tread(dry) {
  return (ctx, rand) => {
    // The tyre's full width takes blood; the grooves and dry patches take less.
    ctx.fillStyle = `rgba(255,255,255,${dry ? .18 : .42})`;
    ctx.fillRect(0, TILE * .08, TILE, TILE * .84);
    // Two rows of staggered blocks and a centre rib, printed darkest.
    for (let x = -TILE * .05; x < TILE; x += TILE * .1) {
      for (const [y0, y1, off] of [[.1, .44, 0], [.56, .9, .05]]) {
        if (dry && rand() < .3) continue;
        ctx.fillStyle = `rgba(255,255,255,${dry ? .5 + .3 * rand() : .9 + .1 * rand()})`;
        ctx.beginPath();
        ctx.moveTo(x + TILE * off, TILE * y0);
        ctx.lineTo(x + TILE * (off + .065), TILE * y0);
        ctx.lineTo(x + TILE * (off + .09), TILE * y1);
        ctx.lineTo(x + TILE * (off + .025), TILE * y1);
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.fillStyle = `rgba(255,255,255,${dry ? .45 : .95})`;
    ctx.fillRect(0, TILE * .465, TILE, TILE * .07);
    // Grooves between the blocks.
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = 'rgba(0,0,0,.45)';
    for (let x = TILE * .03; x < TILE; x += TILE * .1) ctx.fillRect(x, TILE * .08, TILE * .012, TILE * .84);
    ctx.fillStyle = 'rgba(0,0,0,.8)';
    for (let i = 0; i < (dry ? 14 : 5); i++) {
      blobPath(ctx, TILE * rand(), TILE * (.1 + .8 * rand()), TILE * (.03 + .07 * rand()), rand, { wobble: .4, rag: .2, stretch: 1.8 });
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
  };
}
const PRINTS = [shoe(false), shoe(true), tread(false), tread(true)];

function mistTile(ctx, rand) {
  const c = TILE / 2;
  const g = ctx.createRadialGradient(c, c, 0, c, c, TILE * .48);
  g.addColorStop(0, 'rgba(255,255,255,.85)');
  g.addColorStop(.45, 'rgba(255,255,255,.4)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, TILE, TILE);
  ctx.fillStyle = 'rgba(255,255,255,.9)';
  for (let i = 0; i < 40; i++) {
    const r = Math.sqrt(rand()) * TILE * .4, a = rand() * 6.28;
    dot(ctx, c + Math.cos(a) * r, c + Math.sin(a) * r, TILE * (.004 + .01 * rand()));
  }
}

function placeholder() {
  // Node: a soft white disc so geometry, counts and colours can still be tested.
  const side = 8, data = new Uint8Array(side * side * 4);
  for (let i = 0; i < side * side; i++) {
    const x = (i % side) - 3.5, y = Math.floor(i / side) - 3.5;
    data.set([255, 255, 255, Math.max(0, 255 - Math.round(Math.hypot(x, y) * 64))], i * 4);
  }
  const t = new THREE.DataTexture(data, side, side);
  t.needsUpdate = true;
  return t;
}

function atlas(painters, seed) {
  const cells = painters.length > 1 ? 2 : 1;
  const c = canvas(TILE * cells);
  const ctx = c?.getContext?.('2d');
  if (!ctx) return placeholder();
  const rand = seeded(seed);
  painters.forEach((paint, i) => {
    ctx.save();
    ctx.translate((i % cells) * TILE, Math.floor(i / cells) * TILE);
    ctx.beginPath();
    ctx.rect(1, 1, TILE - 2, TILE - 2);
    ctx.clip();
    paint(ctx, rand);
    ctx.restore();
  });
  const t = new THREE.CanvasTexture(c);
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

let art = null;
/** The shared textures (painted on first use). */
export function goreArt() {
  if (art) return art;
  art = {
    splat: atlas(SPLATS, 11),
    pool: atlas(POOLS, 23),
    smear: atlas(SMEARS, 37),
    wound: atlas(WOUNDS, 41),
    soak: atlas(SOAKS, 53),
    mist: atlas([mistTile], 67),
    print: atlas(PRINTS, 71),
  };
  return art;
}

/**
 * A blood decal material. `atlas` 2x2 tiles chosen per instance; `nudge` metres pulls each
 * vertex toward the lens along its own view ray (same screen position) so a decal wins the
 * depth test against the cloth or paint it lies on; `billboard` faces the camera (mist).
 * The batch geometry must carry a `goreInfo` (opacity, wetness, tile, clotting) instance attribute.
 * `gloss` adds the reflection of the sky (or the lighting pass's environment, mat-pbr.js) in the
 * wet film, by Fresnel; `sky` supplies uZenith and uHorizon and, outdoors, the uGfx* sky uniforms
 * the environment hook reads (pass the weather uniforms themselves; indoors a warm ceiling tone). `clot` darkens the painted rim inward and dulls it as goreInfo.w rises 0..1.
 * The numbers are uniforms, not constants in the code, so all wet decals share one program, the wounds a second
 * and the mist a third: a program is made afresh for every number of lamps, and there used to be eight.
 */
export function goreMaterial({ map, atlas = true, roughness = .62, wet = .14, nudge = 0, billboard = false, metalness = 0, soft = false,
  gloss = 0, sky = null, clot = false } = {}) {
  const material = new THREE.MeshStandardMaterial({
    color: 0xffffff, map, roughness, metalness, transparent: true, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, side: billboard ? THREE.FrontSide : THREE.DoubleSide,
    forceSinglePass: true, // flat sheets; two passes would look the material's program up again twice a frame
  });
  const tile = atlas ? '0.5' : '1.0', film = gloss > 0;
  const dials = { value: new THREE.Vector4(nudge, wet, gloss, clot ? 1 : 0) };
  material.userData.dials = dials.value;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uGoreDials = dials;
    shader.vertexShader = 'uniform vec4 uGoreDials; // nudge, wet, gloss, clotting on\nattribute vec4 goreInfo;\nvarying vec2 vGore;\nvarying vec2 vGoreUv;\n' + (film ? 'varying float vGoreClot;\n' : '') + shader.vertexShader
      .replace('#include <uv_vertex>', `#include <uv_vertex>
        vGore = goreInfo.xy;
        vGoreUv = uv;${film ? '\n        vGoreClot = goreInfo.w;' : ''}
        #ifdef USE_MAP
          vMapUv = vMapUv * ${tile} + vec2(mod(goreInfo.z, 2.0), 1.0 - floor(goreInfo.z / 2.0)) * ${atlas ? '0.5' : '0.0'};
        #endif`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        ${billboard ? `#ifdef USE_INSTANCING
          vec4 goreCenter = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          mvPosition = goreCenter + vec4(position.xy * length(instanceMatrix[0].xyz), 0.0, 0.0);
          gl_Position = projectionMatrix * mvPosition;
        #endif` : ''}
        ${billboard ? '' : `if (uGoreDials.x > 0.0) {
          float goreDepth = length(mvPosition.xyz);
          mvPosition.xyz *= max(0.5, 1.0 - uGoreDials.x / max(goreDepth, 0.001));
          gl_Position = projectionMatrix * mvPosition;
        }`}`);
    if (billboard) {
      shader.vertexShader = shader.vertexShader.replace('#include <normal_vertex>', `#include <normal_vertex>
        #ifndef FLAT_SHADED
          vNormal = vec3(0.0, 0.0, 1.0);
        #endif`);
    }
    // soft: a round puff with a feathered edge (mist), no texture.
    const puff = soft ? `
        float goreR = length(vGoreUv * 2.0 - 1.0);
        float goreB = sin(vGoreUv.x * 23.0 + vGoreUv.y * 7.0) * sin(vGoreUv.y * 19.0 - vGoreUv.x * 5.0);
        diffuseColor.a *= pow(clamp(1.0 - goreR, 0.0, 1.0), 0.65) * (0.88 + 0.12 * goreB);` : '';
    // Clotting: the painted rim (darker texels) blackens and widens inward, and turns matte.
    const clotting = film ? `
        #ifdef USE_MAP
        if (uGoreDials.w > 0.5) {
          float goreShade = max(sampledDiffuseColor.r, 0.04);
          goreClot = clamp((1.0 - goreShade) * (1.2 + 3.4 * vGoreClot) + 0.18 * vGoreClot, 0.0, 1.0);
          diffuseColor.rgb *= (1.0 - 0.86 * goreClot) / goreShade;
        }
        #endif` : '';
    if (sky) Object.assign(shader.uniforms, sky);
    shader.fragmentShader = 'uniform vec4 uGoreDials;\nvarying vec2 vGore;\nvarying vec2 vGoreUv;\n' + (film ? 'varying float vGoreClot;\n' : '')
      + (film ? `uniform vec3 uZenith;\nuniform vec3 uHorizon;\n${MAT_PBR_GLSL}\n${matEnvironmentGLSL()}\n` : '')
      + shader.fragmentShader
      .replace('#include <map_fragment>', '#include <map_fragment>\n float goreClot = 0.0;\n diffuseColor.a *= vGore.x;' + puff + clotting)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, uGoreDials.y, vGore.y);
        roughnessFactor = mix(roughnessFactor, 0.82, goreClot);`)
      .replace('#include <opaque_fragment>', (film ? `{
        // The wet film mirrors the sky: Fresnel from the view angle, sharp while wet.
        vec3 goreV = normalize(vViewPosition);
        vec3 goreN = normalize(normal);
        float goreNv = abs(dot(goreN, goreV));
        vec3 goreR = inverseTransformDirection(reflect(-goreV, goreN * sign(dot(goreN, goreV) + 1e-4)), viewMatrix);
        float goreRough = clamp(roughnessFactor, 0.02, 1.0);
        vec3 goreEnv = matEnvironment(goreR, goreRough, matSky(goreR, goreRough));
        // A film over dark blood: keep the sky's brightness and shapes but little of its blue, so
        // a pool reads glossy red-black rather than violet; bright sun glare is capped.
        float goreLum = dot(goreEnv, vec3(0.2126, 0.7152, 0.0722));
        goreEnv = min(mix(vec3(goreLum), goreEnv, 0.3) * vec3(1.0, 0.94, 0.9), vec3(2.5));
        float goreF = matFresnel(0.022, goreNv);
        float goreGloss = uGoreDials.z * vGore.y * (1.0 - goreClot) * (1.0 - goreRough);
        outgoingLight = mix(outgoingLight, goreEnv, clamp(goreF * goreGloss, 0.0, 0.85));
      }
      ` : '') + '#include <opaque_fragment>');
  };
  material.customProgramCacheKey = () => `gore|${atlas}|${billboard}|${soft}|${film}`;
  return material;
}

/** An instanced batch of unit quads (or icosahedra) with goreInfo, colour and a fixed capacity. */
export function goreBatch(name, geometry, material, capacity) {
  const info = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4);
  info.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('goreInfo', info);
  const mesh = new THREE.InstancedMesh(geometry, material, capacity);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 3), 3).setUsage(THREE.DynamicDrawUsage);
  mesh.count = 0;
  mesh.frustumCulled = false;
  mesh.name = name;
  mesh.userData.goreInfo = info;
  return mesh;
}
