// Fictional launches on the actual city water polygons. x increases east, z south.
export const BANK = [828, 41];
export const BEACH = [981, -432];
export const LAKE = {
  id:'lake', label:'North Beach', start:[831,29], heading:.17,
  gates:[[845,-50],[918,-141],[973,-244],[1007,-346],[987,-418]],
};

// USGS National Hydrography Dataset, NHDFlowline "Medicine Creek", Livingston
// County, MO. https://hydro.nationalmap.gov/arcgis/rest/services/nhd/MapServer/6
// Centerline projected via city-coordinates.js to whole metres in the game's
// UTM frame. Widths, depth, flow and bank scenery are artistic approximations.
const channel = [
  [12158,8866],[12239,9013],[12272,9088],[12305,9148],[12314,9157],
  [12314,9163],[12461,9445],[12479,9493],[12482,9520],[12512,9595],
  [12527,9619],[12527,9628],[12554,9691],[12581,9796],[12650,9952],
];
export function section(z) {
  const i=channel.findIndex(p=>p[1]>=z);
  const [ax,az]=channel[Math.max(0,i-1)], [bx,bz]=channel[Math.max(1,i)];
  return [ax+(bx-ax)*(z-az)/(bz-az),19+2.9*Math.sin(z*.046)+1.5*Math.cos(z*.107)];
}
const coursePoint=z=>[section(z)[0],z];
export const CREEK = {
  id:'creek',label:'Medicine Creek', start:coursePoint(8998), heading:Math.PI-.45,
  gates:[9068,9159,9270,9390,9493,9610,9736,9843].map(coursePoint),
};
export function creekWorld() {
  const sides=[[],[]];
  for(let z=8866;z<=9952;z+=2) {
    const [x,w]=section(z);
    sides[0].push([x-w,z]);
    sides[1].push([x+w,z]);
  }
  const water={level:0,depth:1.4};
  return {poly:[...sides[0],...sides[1].reverse()],waterAt(x,z){
    if(z<8900 || z>9900) return null;
    const [c,w]=section(z);
    return Math.abs(x-c)<w-1 ? water : null;
  }};
}

export function launch(route) {
  const [x,z]=route.start;
  return {x,z,heading:route.heading,speed:0,turn:0,slip:0,elapsed:0,next:0,finished:false,warning:0};
}

// Check both sides at the widest point too. The dock tip can fit between the fore and aft samples.
const samples=[[0,0],[0,2.65],[0,-2.5],[-.95,-1.85],[.95,-1.85],[-.99,0],[.99,0],[.85,1.42],[-.85,1.42]];
export function navigable(world,level,x,z,heading) {
  const c=Math.cos(heading),s=Math.sin(heading);
  for(const [side,ahead] of samples) {
    const u=x+c*side+s*ahead,v=z+s*side-c*ahead;
    if(Math.abs(u-828)<1.1 && v>26 && v<40) return false; // floating dock
    const wet=world.waterAt(u,v);
    if(!wet || wet.depth<.31 || Math.abs(wet.level-level)>.02) return false;
  }
  return true;
}

// Prop thrust versus quadratic hull drag, delayed yaw and decaying lateral slip.
// Substeps keep the hull from skipping across a narrow spit on a slow frame.
export function cruise(b,dt,i,route,world,level) {
  const steer=i.strafe||i.dpadSteer||0;
  const thrust=Math.max(i.forward||0,i.throttle||0)-Math.max(-i.forward||0,i.brake||0);
  b.thrust=thrust; // for the sound of the outboard
  dt=Math.min(dt,.3);
  while(dt>0) {
    const h=Math.min(dt,1/60);
    dt-=h;
    const v=b.speed;
    const slow=route===LAKE && Math.hypot(b.x-828,b.z-33)<18;
    const drag=.24+.025*Math.abs(v)+(i.jumpHeld||i.handbrake?1.9:0)+(slow?1.4:0);
    b.speed=v+h*((thrust>0?5.5:v>0?5:1.6)*thrust-v*drag);
    const rudder=steer*(v<-.2?-1:1)*(.5+.64*Math.min(1,Math.abs(v)*.32));
    b.turn+=(rudder-b.turn)*h*5;
    b.slip+=(-v*b.turn-b.slip*4.2)*h;
    const a=b.heading+b.turn*h;
    const flow=route===CREEK?.55:0;
    const x=b.x+(b.speed*Math.sin(a)+b.slip*Math.cos(a)+flow*.4)*h;
    const z=b.z+(-b.speed*Math.cos(a)+b.slip*Math.sin(a)+flow)*h;
    if(navigable(world,level,x,z,a)) {
      b.x=x; b.z=z; b.heading=a;
    } else {
      if(navigable(world,level,b.x,b.z,a)) b.heading=a;
      b.warning=1.1;
      b.speed*=-.2;
      b.slip=0;
    }
    b.warning=Math.max(0,b.warning-h);
    if(b.finished) continue;
    if(Math.abs(thrust)>.02 || b.elapsed>0 || flow) b.elapsed+=h;
    const [gx,gz]=route.gates[b.next];
    if(Math.hypot(gx-b.x,gz-b.z)<7) b.finished=++b.next===route.gates.length;
  }
}
