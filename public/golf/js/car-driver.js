// The driver is traced inside the existing window shader. There is no separate
// character draw or animation rig, and seats still occlude the person behind them.
import { idHash, lookOf } from './traffic-drivers.js';

const DEFAULT_LOOK = [1, 0, 0, 1];

function identity(id) {
  if (typeof id !== 'string') return id | 0;
  if (id.startsWith('traffic:')) return Number(id.slice(8)) | 0;
  let n = 0;
  for (let j = 0; j < id.length; j++) n = Math.imul(31, n) + id.charCodeAt(j);
  return n;
}

// Cache the same look the walker receives when getting out. Normalized bytes
// carry three palette slots and a signed head turn, independent of paint damage.
export function seatDriver(attr, i, spin, v, steer, speed, time, detailed) {
  if (spin && !spin.driverLook) {
    const id = identity(v.id);
    spin.driverLook = lookOf(id);
    spin.glance = idHash(id, 51) * 11;
  }
  const look = v.driverLook ?? spin?.driverLook ?? DEFAULT_LOOK;
  // Follow the bend. While waiting, briefly check opposite sides of the
  // intersection, easing into and out of the glance instead of snapping.
  const phase = (time + (spin?.glance ?? 0)) % 11;
  let turn = steer * 1.55;
  if (detailed && Math.abs(speed) < 2) {
    const t = Math.max(0, 1 - Math.abs(phase - (phase < 5 ? 2 : 7.8)) / .88);
    turn += (phase < 5 ? -.76 : .68) * (1 - Math.abs(speed) / 2) * t * t * (3 - 2 * t);
  }
  attr.setXYZW(i, (look[0] % 6) / 5, v.kind === 'police' ? 1 : (look[1] % 10) / 10,
    (look[3] % 5) / 4, detailed ? (128 + 127 * Math.max(-1, Math.min(1, turn))) / 255 : 0);
}

export const CAR_DRIVER_GLSL = /* glsl */ `
  // Analytic ellipsoid in seat coordinates. Keep t in the same units as
  // the window ray so the wheel, dashboard and headrests win nearer hits.
  float driverOval(vec3 o, vec3 d, vec3 centre, vec3 invR) {
    vec3 p = (o-centre)*invR, q = d*invR;
    float a = dot(q,q), b = dot(p,q), h = b*b-a*(dot(p,p)-1.);
    return h < 0. ? 1e5 : max(0.,(-b-sqrt(h))/a);
  }

  vec3 driverSkin(float index) {
    return mix(vec3(.86,.58,.37),vec3(.12,.043,.021),sqrt(index));
  }

  vec3 driverShirt(float index) {
    const vec3 colours[11] = vec3[11](
      vec3(.03,.11,.34), vec3(.48,.04,.03), vec3(.81,.77,.69), vec3(.05,.19,.06),
      vec3(.025,.03,.035), vec3(.69,.38,.04), vec3(.19,.08,.27), vec3(.26,.29,.34),
      vec3(.014,.19,.19), vec3(.67,.16,.27), vec3(.023,.036,.067));
    return colours[int(index*10.+.5)];
  }

  vec3 driverFace(vec3 n, vec3 skin, float hairIndex, float turn) {
    // Rotate the face on the skull. A positive rack angle looks to the right.
    float sn = .71*turn, cs = sqrt(1.-sn*sn);
    vec3 f = vec3(cs*n.x+sn*n.z, n.y, cs*n.z-sn*n.x);
    float x = abs(f.x), y = f.y;
    float skylight = .75 + .30*n.y - .33*n.z - .12*n.x;
    vec3 hair = mix(vec3(.021,.014,.009), vec3(.28,.16,.064), hairIndex*hairIndex);
    if (hairIndex > .9) hair = vec3(.19,.18,.17);
    // Sweep the hairline behind the temples, leaving the ears exposed.
    float edge = .55+.07*f.x-.75*smoothstep(.55,.93,x)+.04*sin(f.x*9.);
    if (f.z > .12 || y > edge) {
      float ear = 1.-smoothstep(.1,.2,length(vec2(f.z*1.7,y+.11)));
      return mix(hair*(.68+.42*y),skin*.82,ear)*skylight;
    }
    // Cheek plane into jaw, and the soft shadow just under the chin.
    float jaw = smoothstep(-.11,.16,-y-.65+.34*x);
    vec3 face = skin*skylight*(1.-.32*jaw-.36*smoothstep(.71,.89,-y));
    if (f.z < -.38) {
      float brow = length(vec2((x-.36)*.23,y-.165+.52*(x-.3)*(x-.3)));
      float eye = length(vec2((x-.36)*.36,y-.038));
      float nose = length(vec2(x*.99,(y+.13)*.53));
      float mouth = length(vec2(x*.2,y+.43-.24*x*x));
      float socket = length(vec2((x-.35)*.64,y-.06+.09*f.x));
      face *= .51 + .49*smoothstep(.02,.21,socket);
      face = mix(face,vec3(.018,.013,.01),.91*(1.-smoothstep(.016,.052,min(brow,eye))));
      face += vec3(.12)*smoothstep(.04,.10,abs(x-.36))*(1.-smoothstep(.022,.045,eye));
      face += skin*.28*(1.-smoothstep(.018,.13,nose));
      face *= .84 + .16*smoothstep(.01,.1,abs(f.x-.105)+.32*abs(y+.06));
      face *= 1.-.27*(1.-smoothstep(.018,.069,length(vec2(x*.52,y+.25))));
      face *= mix(vec3(.72,.4,.35),vec3(1.),smoothstep(.02,.081,mouth));
    }
    return face;
  }

  // The shoulder line and hands are aligned with the left-hand wheel in
  // carCabin. A broad rejection avoids fine tests on unrelated window pixels.
  void carDriver(vec3 o, vec3 d, vec4 look, float light, inout float best, inout vec3 col, inout float clear) {
    if (carBox(o,d,vec3(-.28,.04,-.62),vec3(.28,.89,.15)) >= best) return;
    float turn = (look.w*255.-128.)/127.;
    vec3 skin = driverSkin(look.x);
    vec3 shirt = driverShirt(look.y);
    float t = driverOval(o,d,vec3(0.,.31,.01),vec3(4.46,3.43,7.8));
    if (t < best) {
      vec3 h = o+d*t;
      float belt = 1.-smoothstep(.022,.035,abs(h.x+.88*(h.y-.385)));
      col = mix(shirt*(.74+.38*h.y),vec3(.028),belt)*light;
      best=t; clear=0.;
    }
    t = driverOval(o,d,vec3(0.,.592,-.014),vec3(15.,8.2,14.));
    if (t < best) { col=skin*light*.59; best=t; clear=0.; }
    vec3 centre = vec3(turn*.032,.723,-.048);
    vec3 scale = vec3(10.7,7.6,8.9);
    t = driverOval(o,d,centre,scale);
    if (t < best) {
      vec3 n = (o+d*t-centre)*scale;
      // Clip the back of the jaw into the neck instead of an egg-shaped base.
      if (n.y > -.73+.35*n.z) {
        col = driverFace(n,skin,look.z,turn)*light*1.35;
        best=t; clear=0.;
      }
    }
    for (int arm=0; arm<2; arm++) {
      float side = arm==0 ? -1. : 1.;
      // Slightly bent elbow, sleeve then a forearm reaching up to the rim.
      vec3 shoulder = vec3(.183*side,.447,-.132);
      t = driverOval(o,d,shoulder,vec3(13.7,12.2,5.3));
      if (t < best) { col=shirt*light*(.72+5.*(o.y+d.y*t-.447)); best=t; clear=0.; }
      vec3 p=o;
      p.y += .29*(o.z+.37);
      t = driverOval(p,vec3(d.x,d.y+.29*d.z,d.z),vec3(.167*side,.457,-.37),vec3(21.,19.,5.1));
      if (t < best) { col=skin*light*(.76+7.*(p.y+(d.y+.29*d.z)*t-.457)); best=t; clear=0.; }
      t = driverOval(o,d,vec3(.145*side,.506,-.566),vec3(23.,19.,19.));
      if (t < best) { col=skin*light*(.9+9.*(o.y+d.y*t-.506)); best=t; clear=0.; }
    }
  }
`;
