// Original artwork for the club counters and simulated views through the glass.
// Share one small atlas across the room. No photograph or online request at runtime.
import * as THREE from 'three';
import { CHILLICOTHE_CLUBHOUSE, GREEN_HILLS_CLUBHOUSE } from './interiors.js';

function clubArt(hills) {
  if (typeof document === 'undefined') return null;
  const sheet = document.createElement('canvas');
  sheet.width=1024; sheet.height=1024;
  const c = sheet.getContext('2d');
  if (!c?.fillText || !c.createLinearGradient) return null;
  const gold = '#ecc988', ivory = '#fff5da', green = hills ? '#16413b':'#203a34';
  function line(t,x,y,style,fill=ivory) {
    c.font=style; c.fillStyle=fill; c.textAlign='center'; c.fillText(t,x,y,935);
  }
  c.fillStyle=green; c.fillRect(0,0,1024,1024);
  c.strokeStyle=gold; c.lineWidth=3; c.strokeRect(13,13,998,230);
  c.fillStyle=gold; c.fillRect(53,64,174,3); c.fillRect(797,64,174,3);
  line(hills?'C H I L L I C O T H E    •    M I S S O U R I':'C H I L L I C O T H E    •    M O',512,72,'bold 24px sans-serif',gold);
  line(hills?'Green Hills Golf Course':'Chillicothe Country Club',512,158,'bold 76px Georgia');
  line('PRO SHOP      /      CHECK-IN     +     PRACTICE',512,211,'bold 27px sans-serif',gold);
  // Sky, successive stands of trees, closely mown apron, small pin.
  const sky=c.createLinearGradient(0,260,0,615);
  sky.addColorStop(0,'#87c1e6'); sky.addColorStop(.8,'#fff8d3'); sky.addColorStop(1,'#dee89a');
  c.fillStyle=sky;c.fillRect(0,256,1024,512);
  const oval=(x,y,a,b,paint)=>{
    c.fillStyle=paint;c.beginPath();c.ellipse(x,y,a,b,0,0,Math.PI*2);c.fill();
  };
  for(let i=0;i<65;i++) {
    const x=(i*252.3)%1090;
    oval(x,344+58*Math.sin(i*98),29+i%85,6+i%17,'#fffaf147');
  }
  for(let i=0;i<103;i++) {
    const y=548+Math.sin(i*.15)*13;
    oval(i*10,y,12+8*Math.abs(Math.sin(i)),17+12*Math.cos(i*1.92),'#829881');
  }
  c.fillStyle='#a6b666';c.fillRect(0,552,1024,216);
  for(let i=0;i<12;i++) oval(230+35*i,569+4*i,690,17,i%2?'#aaba64':'#a5b760');
  oval(575,673,445,78,'#b5c675');
  for (const x of [40,145,803,911,1006]) {
    const y=568+13*Math.cos(x);
    c.fillStyle='#645e48';c.fillRect(x-6,y-94,12,110);
    oval(x+58,y+17,88,8,'#779154');
    for(let j=0;j<13;j++)oval(x+47*Math.sin(j*12),y-93+Math.cos(x+j)*36,41,40,['#3d6755','#517941','#739048'][j%3]);
  }
  c.fillStyle='#fff5dd';c.fillRect(580,505,4,146);
  c.fillStyle=hills?'#252f36':'#edbf3b';c.fillRect(584,505,48,30);
  if(hills)for(let i=0;i<12;i+=1)if((i+Math.floor(i/4))%2===0){
    c.fillStyle='#fff';c.fillRect(584+12*(i%4),505+10*Math.floor(i/4),12,10);
  }
  // Pack a chalkboard into the unused half of the snack sign.
  if (hills) {
    c.fillStyle='#202827';c.fillRect(512,768,512,256);
    c.strokeStyle=gold;c.lineWidth=2;c.strokeRect(527,783,482,225);
    line('AT THE TURN',768,829,'bold 29px Georgia',gold);
    c.fillStyle=gold;c.fillRect(578,846,380,2);
    for(const [i,txt] of ['Fresh coffee    /    Iced tea','Soft drinks    /    Water','Chips    /    Candy'].entries())
      line(txt,768,890+40*i,'italic 28px Georgia');
    c.save(); c.scale(.5,1);
  }
  c.strokeStyle=ivory;c.lineWidth=2;c.strokeRect(14,780,996,229);
  line(hills?'GREEN HILLS':'Mulligan’s',512,891,hills?'bold 76px Georgia':'italic 82px Georgia');
  line(hills?'COLD DRINKS     •     COFFEE     •     SNACKS':'DINING     •     CLUB LOUNGE',512,957,'600 26px sans-serif',gold);
  if(hills)c.restore();
  const texture = new THREE.CanvasTexture(sheet);
  texture.colorSpace=THREE.SRGBColorSpace;
  texture.anisotropy=4;
  return texture;
}

export function clubDisplays(group,m,glow,layout,hex) {
  const hills=layout.profile===GREEN_HILLS_CLUBHOUSE;
  if(!hills && layout.profile!==CHILLICOTHE_CLUBHOUSE) return;
  const [width,depth]=layout.size, wood=hex(hills?0xb88352:0x724327), edge=hex(0x382920);
  const gold=hex(0xccab6a), white=hex(0xf0e9d7);
  const points=[],uv=[];
  // Angle is the inward normal of a wall, zero facing positive Z.
  function frame(x,z,angle) {
    const a=Math.cos(angle), b=Math.sin(angle);
    const P=(u,y,d)=>[x+u*a+d*b,y,z-u*b+d*a];
    const box=(u,y,d,w,h,t,col,light=false)=>(light?glow:m).box(w,h,t,...P(u,y,d),col,0,angle);
    function art(y,w,h,row,out=.148,bay=0){
      const x=w/2, b=y-h/2, t=y+h/2;
      // Neighbouring windows share one landscape, with a sliver hidden by the wall.
      const top=bay ? .565 : [.995,.744,.244,.244][row];
      const bot=bay ? .331 : [.756,.256,.006,.006][row];
      const left=row===3 || bay>0 ? .505 : .005;
      const right=(hills && row===2) || bay<0 ? .495 : .995;
      for(const [a0,a1,s,v] of [[-x,b,0,bot],[x,b,1,bot],[x,t,1,top],[-x,b,0,bot],[x,t,1,top],[-x,t,0,top]]){
        points.push(...P(a0,a1,out)); uv.push(s?right:left,v);
      }
      box(0,y,out-.035,w+.11,h+.11,.058,edge);
      box(0,y,out-.015,w+.042,h+.042,.023,gold);
    }
    return {box,art,P};
  }
  for (const prop of layout.props) {
    const desk=prop.kind==='counter';
    if (!desk && prop.kind!=='bar') continue;
    const angle=hills ? -Math.PI/2 : 0;
    // Build behind the actual counter, independent of its generated position.
    const back=(hills ? prop.w : prop.d)/2+.09;
    const {box,art}=frame(prop.x+(hills?back:0),prop.z-(hills?0:back),angle);
    if (desk) {
      for(let i=-9;i<=9;i++) box(.147*i,1.6,.1,.14,1.78,.045,i%2?wood:edge);
      art(1.98,2.66,.665,0,.161);
      for(const i of [-1,1]){
        box(i*1.26,2.415,.26,.06,.04,.36,edge);
        box(i*1.26,2.37,.425,.15,.105,.14,edge);
        box(i*1.26,2.31,.425,.13,.016,.125,white,true);
      }
    } else art(hills?2.26:2.06,hills?1.16:2.67,hills?.48:.66,2,.192);
  }
  // A run of deep, oak-framed shop windows and low radiators.
  const shop=layout.rooms.find(q=>q.name==='pro shop');
  if (shop && hills) {
    function windowBay(x,end,radiator,bay) {
      const {box,art}=frame(x,depth/2*end,end>0?Math.PI:0);
      art(1.58,3.18,1.52,1,.148,bay);
      for(const j of [-1,0,1])box(j*.795,1.58,.17,.037,1.58,.06,wood);
      box(0,1.99,.177,3.23,.042,.067,edge);
      box(0,.765,.21,3.45,.082,.28,wood);
      box(0,2.41,.18,3.4,.13,.15,edge);
      for(let i=0;i<8;i++)box(0,2.34-.026*i,.193,3.17,.019,.09,white);
      if(!radiator)return;
      box(0,.334,.13,1.92,.44,.105,white);
      for(let i=-11;i<=11;i++)box(i*.077,.434,.19,.036,.14,.014,wood);
    }
    for(const end of [-1,1]) for(const side of [-1,1]) windowBay(shop.x+side*shop.w*.212,end,true,-end*side);
    // Oak chair rail, course view, service menu and illuminated clock. Keep
    // the wall art on the clear side of the bar even when the layout seed changes.
    const bar=layout.rooms.find(q=>q.name==='snack bar');
    if(bar){
      const {box}=frame(width/2,bar.z,-Math.PI/2);
      box(0,1.26,.079,bar.d-.14,2.5,.006,hex(0xbd9052));
      box(0,2.49,.1,bar.d-.15,.095,.11,edge);
      box(0,.86,.1,bar.d-.15,.075,.07,wood);
      const end=Math.sign(bar.z);
      if(Math.abs(bar.z+end*bar.d/2-end*depth/2)<.05 && bar.w>8.7) {
        for(const s of [-1,1])windowBay(bar.x+s*bar.w*.195,end,false,-end*s);
        const side=frame(bar.x,end*depth/2,end>0?Math.PI:0);
        side.box(0,.78,.105,bar.w-.23,.06,.066,wood);
        side.box(0,.10,.095,bar.w-.23,.17,.05,edge);
      }
      const counter=layout.props.find(q=>q.kind==='bar');
      if(counter){
        const dir=counter.z>bar.z?-1:1;
        const edgeZ=bar.z+dir*(bar.d/2-.16);
        const low=counter.z+dir*counter.d/2, span=Math.abs(edgeZ-low);
        const back=t=>frame(width/2,low+dir*span*t,-Math.PI/2);
        if(span>3.6){
          const tv=back(.29);
          tv.box(0,1.85,.148,1.34,.725,.105,hex(0x171b1c));
          tv.art(1.85,1.2,.59,1,.207);
          tv.box(.55,1.516,.203,.027,.009,.007,hex(0x91ffd6),true);
          back(.74).art(1.71,1.65,.83,3,.17);
        }
        // Concentric tubes and tick marks are visible from the shop entrance.
        const clock=frame(width/2,counter.z+dir*1.25,-Math.PI/2);
        const tube=(r,d,col,mesh)=>mesh.beam(clock.P(0,2.17,d),clock.P(0,2.17,d+.022),r,r,col,32);
        tube(.287,.135,edge,m);tube(.263,.159,hex(0x79ffd0),glow);tube(.234,.183,hex(0x152f35),m);
        for(let i=0;i<12;i++){
          const a=i*Math.PI/6;
          clock.box(.196*Math.cos(a),2.17+.196*Math.sin(a),.208,.018,.018,.008,white,true);
        }
        for(const [u,v] of [[.088,.079],[-.134,.063]])
          glow.beam(clock.P(0,2.17,.219),clock.P(u,2.17+v,.219),.012,.008,white,5);
      }
    }
    for(const room of layout.rooms) {
      for(let x=-room.w/2+.61;x<room.w/2;x+=.61)
        m.box(.019,.009,room.d,room.x+x,2.542,room.z,hex(0xa7a398));
      for(let z=-room.d/2+.61;z<room.d/2;z+=.61)
        m.box(room.w,.01,.019,room.x,2.542,room.z+z,hex(0xa7a398));
    }
  }
  // Framed landscape studies in the club. Stay within continuous wall spans.
  if (!hills && shop) {
    for (const f of [.25,.52,.79])frame(shop.x+shop.w*(f-.5),depth/2,Math.PI).art(1.76,2.15,1.03,1,.213);
    frame(shop.x-shop.w/2,shop.z,Math.PI/2).art(1.77,2.14,1.04,1,.19);
  }
  if(!points.length)return;
  const map=clubArt(hills);
  if(!map)return;
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  const signs=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({map,toneMapped:false}));
  signs.name='Golf shop signs and window views';
  signs.userData.ownedTexture=map;
  group.add(signs);
}
