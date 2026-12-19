// Visual response to rain. Time and gait are sampled, never advanced here.
// A walker's umbrella choice is stable across stops, crossings and host changes.
const ease = v => v <= 0 ? 0 : v >= 1 ? 1 : v * v * (3 - 2 * v);
const mix = (a, b, w) => a + (b - a) * w;

export function rainWeight(rain) {
  return Number.isFinite(rain) ? ease((rain - .09) / .64) : 0;
}

export function hasUmbrella(seed, rain) {
  const threshold = .16 + ((seed >>> 8) % 54) * .01;
  return rain > threshold && (seed >>> 23) % 6 !== 1;
}

// Current wind in the walker's frame. +X points right, +Z is a headwind.
// The canopy is aimed in world space by StreetProps after both arms are solved.
export function rainPose(p, seed, t, gait, anim, prop, carrying, greeting, wet, wind, heading, still) {
  const crossing = anim === 'watch-traffic' || anim === 'sidestep';
  if (!wet || !(crossing || anim === 'walk' || anim === 'idle' || anim === 'chat' || anim === 'browse')) return 0;
  const phase = (seed & 255) * .02454;
  const strength = Math.min(1, wind.z / 6);
  const cross = strength * (wind.x * Math.cos(heading) + wind.y * Math.sin(heading));
  const into = strength * (wind.y * Math.cos(heading) - wind.x * Math.sin(heading));
  const weight = gait?.weight || 0;
  const step = still ? 0 : weight * Math.sin((gait?.phase || 0) * Math.PI * 2);
  const gust = still ? 0 : Math.sin(1.41 * t + phase);
  const braced = wet * (.76 + .24 * into + .085 * gust);
  if (prop === 'umbrella') {
    // Lift the grip while walking. Override the swinging arm *after* the
    // normal gait and inertia layers, so the pole never dips on a hard stop.
    p.armR[0] = .185 + .026 * gust + .021 * step + .043 * weight;
    p.armR[1] = .105 - .05 * cross + .025 * step;
    p.elbowR = 1.82 + ((seed >>> 12) & 7) * .018 - .029 * step + .048 * braced;
    p.roll += .036 * wet * cross;
    p.torsoRx -= .04 * braced;
    return 0;
  }

  // The head stays up to look for traffic and to acknowledge a passerby.
  // A shopping bag, cup, phone, conversation or wave keeps its own hand pose.
  const exposed = braced * (.82 + ((seed >>> 13) & 15) * .022);
  p.torsoRx -= exposed * (.078 + .06 * weight);
  p.roll += .061 * wet * cross;
  p.headRoll += .078 * wet * cross;
  if (crossing || greeting || anim === 'chat' || anim === 'browse') return 0;
  p.headRx -= exposed * (.088 + .032 * step);
  if (!carrying) {
    p.armL[0] *= 1 - .27 * wet;
    p.elbowL += .29 * exposed;
  }
  if (!prop) {
    p.armR[0] *= 1 - .27 * wet;
    p.elbowR += .29 * exposed;
  }
  if (still || (carrying && prop)) return 0;

  // A few seconds at a time under a raised sleeve. Rotate the upper arm
  // about its own long axis so the forearm crosses in front of the brow
  // without drawing the elbow through the chest. Signed twist selects side.
  const period = 6.7 + ((seed >>> 4) & 7) * .51;
  const u = (t + phase * 1.9) % period;
  const lift = ease((wet - .2) / .7) * ease(u / .68) * ease((period * .62 - u) / .72);
  if (lift <= 0) return 0;
  const right = carrying || (!prop && !!(seed & 1));
  const sign = right ? 1 : -1;
  const arm = right ? p.armR : p.armL;
  arm[0] = mix(arm[0], 1.75 + .031 * gust + .018 * step, lift);
  arm[1] = mix(arm[1], sign * .23, lift);
  const elbow = 1.72 - .025 * gust;
  if (right) p.elbowR = mix(p.elbowR, elbow, lift);
  else p.elbowL = mix(p.elbowL, elbow, lift);
  return sign * .72 * lift;
}
