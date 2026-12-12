import * as THREE from 'three';
import { People } from './people.js';
import { Mesher } from './vehicles-view.js';

const color = hex => new THREE.Color(hex).toArray();
const ivory = color(0xf4e8c9), dark = color(0x202631);
const red = color(0xda402f), blue = color(0x217ec6);
const flatFloor = () => 0;

function paint(n, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = n;
  draw(canvas.getContext('2d'));
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function ring(scene) {
  const m = new Mesher();
  const surface = new THREE.MeshLambertMaterial({ vertexColors:true });
  // Ring ropes and canvas straps. Omit the camera side for a clear view.
  const rope = (a,b,shade) => m.beam(a,b,.022,.022,shade,10);
  for (const [i,shade] of [blue,ivory,ivory,red].entries()) {
    const y = .37 + i * .302;
    rope([-3,y,-2.92],[3,y,-2.92],shade);
    for (const x of [-3,3]) rope([x,y,-2.92],[x,y,2.92],shade);
  }
  for (const x of [-1.66,0,1.66]) m.box(.038,.945,.05,x,.821,-2.92,ivory);
  for (const x of [-3,3]) {
    const shade = x < 0 ? blue : red;
    m.beam([x,0,-3],[x,1.5,-3],.072,.072,dark);
    m.box(.25,1.31,.25,x,.82,-2.925,shade,0,-Math.sign(x)*.74);
    for (const y of [.23,1.41]) m.box(.26,.036,.26,x,y,-2.925,ivory,0,-Math.sign(x)*.74);
    for (const z of [-1.37,.43,2]) m.box(.05,.945,.038,x,.821,z,ivory);
  }
  // Tiered benches, background aisle lights and balcony rail.
  for (let row=0; row<4; row++) {
    const z = -4.1 - row*.63, y = -.1 + row*.41;
    m.box(18,.46,.7,0,y,z,dark);
    m.box(18,.045,.69,0,y+.25,z,color(0xb27849));
    for (let j=-13; j<=13; j++) {
      m.box(.55,.12,.49,j*.63,y+.31,z,color(0x233544));
      m.box(.55,.47,.074,j*.63,y+.52,z-.23,color(0x2c465b),-.12);
    }
  }
  for (let x=-9; x<=9; x+=2) {
    m.box(.14,6,.14,x,2,-7.62,dark);
    m.beam([x,1,-6.4],[x,2.37,-6.4],.037,.037,dark);
  }
  m.beam([-9,2.37,-6.4],[9,2.37,-6.4],.047,.047,color(0x9ca5a0));
  scene.add(new THREE.Mesh(m.build(), surface));
  const canvas = paint(1024,c => {
    const g = c.createRadialGradient(512,512,52,512,512,610);
    g.addColorStop(0,'#6d97a9'); g.addColorStop(1,'#22384a');
    c.fillStyle = g; c.fillRect(0,0,1024,1024);
    c.strokeStyle = '#a0bac4'; c.lineWidth = 4;
    for (const r of [228,248]) { c.beginPath(); c.arc(512,512,r,0,Math.PI*2); c.stroke(); }
    c.strokeRect(48,48,928,928);
    c.textAlign = 'center'; c.fillStyle = '#9eb6be';
    c.font='900 italic 72px Arial'; c.fillText('BELL ST.',512,587);
    c.font='700 29px Arial'; c.fillText('C H I L L I C O T H E',512,632);
    for (let i=0;i<1024;i+=4) {
      c.fillStyle='#13263613'; c.fillRect(i,0,1,1024); c.fillRect(0,i,1024,1);
    }
  });
  const mat = new THREE.Mesh(new THREE.PlaneGeometry(6.5,6.5),new THREE.MeshLambertMaterial({map:canvas}));
  mat.rotation.x = -Math.PI/2;
  scene.add(mat);
  const wall = paint(1024,c => {
    c.fillStyle='#232938'; c.fillRect(0,0,1024,1024);
    for(let y=0;y<89;y++) for(let x=-1;x<29;x++) {
      c.fillStyle = ['#463d41','#483e40','#4e4344','#403940'][(x*y+87+y)%4];
      c.fillRect(x*36+y%2*18,y*12,35,11);
    }
    for(let x=0;x<1024;x+=128) {
      c.fillStyle='#dca962'; c.fillRect(x+9,94,110,86);
      for(let j=0;j<3;j++) for(let k=0;k<4;k++) {
        c.fillStyle = ['#a7d9e1','#c6e7e9','#80aab9'][j]; c.fillRect(x+12+k*26,97+j*27,23,24);
      }
    }
    c.fillStyle='#163347';c.fillRect(0,182,1024,278);
    c.fillStyle='#d4a057';c.fillRect(0,197,1024,5); c.fillRect(0,437,1024,5);
    c.fillStyle='#fff0cb'; c.textAlign='center'; c.font='italic 900 52px Arial';
    c.fillText('BELL STREET',512,299);
    c.font='bold 18px Arial'; c.fillText('C H I L L I C O T H E    •    M I S S O U R I',512,347);
    for(const x of [110,914]) {c.font='100px Arial'; c.fillText('★',x,351);}
  });
  const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(18,9),new THREE.MeshBasicMaterial({map:wall}));
  backdrop.position.set(0,1.25,-7.52); scene.add(backdrop);
}

function glove(shade, side) {
  const m = new Mesher();
  m.loft([[-.25,.066,.058],[-.164,.056,.054]],16,shade);
  m.loft([[-.216,.065,.059],[-.18,.061,.057]],16,ivory);
  m.loft([[-.187,.064,.059],[-.178,.062,.058]],16,dark);
  const shell = (x,y,z,w,h,d,tone) => m.geometry(new THREE.SphereGeometry(1,18,12).scale(w,h,d).translate(x,y,z),tone);
  shell(0,-.31,.009,.104,.118,.097,shade);
  shell(0,-.313,-.049,.079,.086,.057,dark);
  shell(side*.077,-.287,-.052,.043,.08,.04,shade);
  return new THREE.Mesh(m.build(),new THREE.MeshStandardMaterial({vertexColors:true,roughness:.36}));
}

function pose(p,actor,cue,time) {
  const recoil = Math.sin(2.56 * actor.recoil / .31);
  const windup = cue ? 1 - cue.left/cue.duration : 0;
  const block = Math.min(actor.guard*18,1);
  const side = cue?.action === 'cross' ? 1 : -1;
  const ready = actor.move ? 0 : 1;
  const contact = actor.move === 'jab' ? .104 : .186;
  const reach = actor.move && actor.age < 2*contact ? Math.sin(Math.PI * actor.age/(2*contact)) : 0;
  p.torsoRx += .31*recoil + .204*reach - .08*block + .024*Math.sin(time*6) + .1*windup;
  p.torsoRy -= .46*windup*side;
  p.headRy += .3*windup*side;
  p.headRx += .12*recoil;
  for (const sign of [-1,1]) {
    const arm = sign > 0 ? p.armR : p.armL;
    const elbow = sign > 0 ? 'elbowR' : 'elbowL';
    const coil = sign === side ? windup : 0;
    arm[0] += (.15 - .6*coil + .28*block + .05*Math.cos(time*8+sign)) * ready;
    arm[1] -= sign * ((.13*block + .055 - .31*recoil) * ready + .178*reach);
    p[elbow] += (.18 + .1*block)*ready;
  }
}

export class SparringStage {
  constructor(renderer, roam) {
    this.renderer = renderer;
    this.reduced = roam.reducedMotion?.matches;
    this.look = roam.cityLook;
    this.face = roam.wardrobe?.face;
    const scene = this.scene = new THREE.Scene();
    scene.background = new THREE.Color(0x1d2330);
    const camera = this.camera = new THREE.PerspectiveCamera(32,2,.06,30);
    camera.position.set(0,1.19,4);
    scene.add(new THREE.HemisphereLight(0xf1f7ff,0xf9d5bc,1.5));
    for (const [x,y,z,tone,power] of [[2,5,4,0xffedce,2.05],[-2,2,-2,0xb9e8ff,2.1]]) {
      const light = new THREE.DirectionalLight(tone,power);
      light.position.set(x,y,z);
      scene.add(light);
    }
    ring(scene);
    // A short, glove-anchored score flare, including during the contact hold.
    const burst = new Mesher();
    for (let i=0; i<12; i++) {
      const a=i*Math.PI/6;
      const point=(d,r)=>[r*Math.cos(a+d),r*Math.sin(a+d),0];
      burst.tri(point(-.057,.095),point(.057,.095),point(0,i%2?.16:.214),ivory,[0,0,1]);
    }
    this.flare = new THREE.Mesh(burst.build(), new THREE.MeshBasicMaterial({
      transparent:true,depthWrite:false,depthTest:false,
    }));
    this.flare.renderOrder=4;
    scene.add(this.flare);
    this.people = new People(16);
    scene.add(this.people.group);
    this.gloves = [];
    this.shadows = [];
    this.shoe = new THREE.Matrix4();
    const shade = paint(96,c=>{
      const g=c.createRadialGradient(48,48,0,48,48,48);
      g.addColorStop(0,'#111b28da');g.addColorStop(1,'#111b2800');
      c.fillStyle=g;c.fillRect(0,0,96,96);
    });
    const shadow = new THREE.MeshBasicMaterial({map:shade, transparent:true,depthWrite:false});
    for (let i=0;i<4;i++) {
      const mitt = glove(i<2?blue:red,i%2?-1:1);
      mitt.matrixAutoUpdate=false;
      this.gloves.push(mitt);
      const disk = new THREE.Mesh(new THREE.PlaneGeometry(.94,.56),shadow);
      disk.rotation.x=-Math.PI/2;
      this.shadows.push(disk);
      scene.add(mitt,disk);
    }
  }
  draw(game) {
    const {renderer,camera,scene,people} = this;
    const {me,foe,clock} = game;
    const canvas = renderer.domElement;
    const aspect = canvas.clientWidth / Math.max(1,canvas.clientHeight);
    const w = Math.min(1344,Math.round(canvas.clientWidth*Math.min(devicePixelRatio,2)));
    const h = Math.round(w/aspect);
    if (!w || !h) return;
    if (canvas.width!==w || canvas.height!==h) renderer.setSize(w,h,false);
    camera.aspect = aspect;
    const swing = this.reduced ? 0 : Math.sin(clock*.63)*.48;
    const t = game.phase==='ready' ? clock : game.time;
    const settled = game.phase==='done' && clock-(game.feedback?.at??0)>.3;
    const mid = (me.x+foe.x)/2;
    const zoom = this.reduced || settled ? 0 : game.freeze*2;
    camera.position.set(mid+swing,1.13,Math.max(4.25,(game.distance+1.35)/(aspect*.53))-zoom);
    camera.lookAt(mid,.91,0);
    camera.updateProjectionMatrix();
    people.begin(t,camera.position);
    for (const [i,p] of [me,foe].entries()) {
      const hand = p.move === 'jab';
      const progress = settled || !p.move ? 1 : Math.min(1, p.age / (hand ? .326 : .55));
      people.add({
        x:p.x,y:0,z:0,heading:p.side*Math.PI/2,id:'boxer-'+i,t:t+i,
        look:i?game.rival.look:this.look,face:i?57+game.level:this.face,tint:i?0xbb3d32:0x216baf,
        floorAt:flatFloor,guard:1,punch:progress,leftHand:hand,
        ringPose:settled ? null : body=>pose(body,p,i?game.cue:null,t+i),
      });
    }
    for (let i=0;i<4;i++) {
      const g = this.gloves[i];
      people.parts.forearm.getMatrixAt(i,g.matrix);
      g.matrixWorldNeedsUpdate=true;
      people.parts.shoe.getMatrixAt(i,this.shoe);
      this.shadows[i].position.setFromMatrixPosition(this.shoe);
      this.shadows[i].position.y=.004;
    }
    const flare = this.flare;
    const age = clock - (game.feedback?.at ?? -1);
    const kind = game.feedback?.kind;
    flare.visible = !this.reduced && age<.185 && (kind==='hit'||kind==='reply'||kind==='parry');
    if (flare.visible) {
      if (this.lastEvent !== game.feedback) {
        this.lastEvent = game.feedback;
        if (kind==='parry') flare.position.set(me.x+.39,1.39,0);
        else {
          const hand = (kind==='hit'?me:foe).move==='jab'?0:1;
          flare.position.set(0,-.34,0).applyMatrix4(this.gloves[hand+(kind==='hit'?0:2)].matrix);
        }
        flare.material.color.setHex(kind==='parry'?0x90ffcf:kind==='hit'?0xffdb7b:0xfe897c);
      }
      flare.material.opacity=1-age/.185;
      flare.scale.setScalar(.9+age*4);
    }
    for (let i=0;i<14;i++) {
      const row = i%2;
      people.add({x:(i%7-3)*1.18+row*.43,y:row*.41-.14,z:-3.89-row*.63,heading:Math.PI,
        anim:'sit', look:[i%6,i%10,i%4,i%14],t:t+i,tint:[0x34404c,0x654339,0x2b4e4c,0x52425a,0x726146][i%5]});
    }
    people.end();
    renderer.render(scene,camera);
  }
  dispose() {
    this.scene.remove(this.people.group);
    this.people.dispose();
    this.scene.traverse(obj=>{
      obj.geometry?.dispose();
      obj.material?.map?.dispose();
      obj.material?.dispose();
    });
    this.renderer.dispose();
    this.renderer.forceContextLoss?.();
  }
}
