export const MAX_VEHICLE_HEADLIGHTS = 3;

// One projection per vehicle. The two lenses share an optical axis and upper cutoff,
// with independent hotspots and a broader wash across the shoulder of the road.
export const HEADLIGHT_GLSL = /* glsl */ `
  uniform int uHeadlightCount;
  uniform vec4 uHeadlightOrigin[${MAX_VEHICLE_HEADLIGHTS}];
  uniform vec4 uHeadlightAim[${MAX_VEHICLE_HEADLIGHTS}];
  uniform vec4 uHeadlightSide[${MAX_VEHICLE_HEADLIGHTS}];
  uniform vec4 uHeadlightUp[${MAX_VEHICLE_HEADLIGHTS}];

  vec3 headlightAt(vec3 point, vec3 normal, float retroreflectivity) {
    if (uHeadlightCount == 0) return vec3(0.0);
    float lightLevel = 0.0;
    for (int i = 0; i < ${MAX_VEHICLE_HEADLIGHTS}; i++) {
      if (i >= uHeadlightCount) break;
      vec3 ray = point - uHeadlightOrigin[i].xyz;
      float range = uHeadlightAim[i].w;
      float along = dot(ray, uHeadlightAim[i].xyz);
      if (along < 0.45 || along >= range) continue;
      float distanceSq = dot(ray, ray);
      if (distanceSq >= range * range) continue;

      float side = dot(ray, uHeadlightSide[i].xyz);
      float halfSpacing = uHeadlightSide[i].w;
      float high = uHeadlightUp[i].w;
      float outerWidth = halfSpacing + 0.55 + along * mix(0.27, 0.195, high);
      if (abs(side) >= outerWidth) continue;
      float up = dot(ray, uHeadlightUp[i].xyz);
      // Low beams stay below eye level on the oncoming side and rise slightly toward the right shoulder.
      float shoulder = smoothstep(0.8, 3.5, side);
      float top = mix(0.035 + along * mix(-0.011, 0.008, shoulder), 0.30 + 0.155 * along, high);
      float feather = 0.08 + mix(0.009, 0.042, high) * along;
      float bottom = -0.16 - 0.29 * along;
      if (up >= top + feather || up <= bottom) continue;
      float heightMask = (1.0 - smoothstep(top - feather * 0.40, top + feather, up))
        * smoothstep(bottom, bottom * 0.55, up);
      float core = 0.19 + along * mix(0.115, 0.075, high);
      float left = 1.0 - smoothstep(core * 0.48, core * 1.9, abs(side + halfSpacing));
      float right = 1.0 - smoothstep(core * 0.48, core * 1.9, abs(side - halfSpacing));
      float spill = 1.0 - smoothstep(outerWidth * 0.55, outerWidth, abs(side));
      float optical = (left + right) * 0.385 + spill * 0.23;

      float invDistance = inversesqrt(distanceSq);
      float facing = max(0.0, -dot(ray, normal) * invDistance);
      // Asphalt scatters light back even at the shallow approach angle from a near-horizontal lamp.
      float diffuse = mix(facing, sqrt(facing), 0.68);
      if (retroreflectivity > 0.0) {
        // Glass beads send a narrow lobe back toward the lamp. A crossing observer sees the diffuse paint.
        float nearLamp = -dot(ray, normalize(cameraPosition - point)) * invDistance;
        diffuse += retroreflectivity * smoothstep(0.982, 0.9992, nearLamp);
      }
      float reach = range * 0.29;
      float fade = smoothstep(0.45, 3.6, along) * (1.0 - smoothstep(0.71 * range, range, along));
      float attenuation = reach * reach / (reach * reach + distanceSq);
      lightLevel += uHeadlightOrigin[i].w * optical * heightMask * diffuse * attenuation * fade;
    }
    return vec3(1.0, 0.91, 0.77) * min(lightLevel, 2.8);
  }

  vec3 headlightAt(vec3 point, vec3 normal) {
    return headlightAt(point, normal, 0.0);
  }
`;
