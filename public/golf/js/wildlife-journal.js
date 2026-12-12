import * as THREE from 'three';
import { h } from './hud-roam.js';
import { STATIONS } from './park-wildlife.js';

const button = (text,onclick,disabled=false) => h('button',{type:'button',class:'btn',text,onclick,disabled});
const row = (...children) => h('div',{class:'town-actions'},...children);
const byStation = (r,[x,z]) => r.player.mode==='foot' && Math.hypot(r.player.x-x,r.player.z-z)<1.8;

export function wildlifeJournal(town,content) {
  const r=town.r, photos=town.wildlifePhotos ??= new Map();
  const busy=town.state.active || r.teeFavor?.active || r.streetJobs?.active || r.circuit?.active;
  const canVisit=['foot','interior'].includes(r.player.mode) && !busy && !r.heatState?.level;
  content.push(h('h2',{text:'Simpson Park · '+photos.size+' of '+STATIONS.length+' photos'}),
    h('p',{text:photos.size===STATIONS.length ? 'Both species photographed. Download your favorites before leaving the game.' :
      'Visit a field camera or mark it and walk there. Time the shot to catch the buck looking up or both ducks in profile.'}),
    h('p',{class:'town-hint',text:canVisit ? 'Your latest photo from each camera stays in this journal until you reload.' :
      'Finish your activity and return on foot when the coast is clear.'}));
  for(const site of STATIONS) {
    const {id,name,spot,at}=site, here=byStation(r,spot), photo=photos.get(id);
    const visit=async()=>{
      if(here) return openLens(town,site);
      town.close();
      await r.teleport(...spot,Math.atan2(at[0]-spot[0],spot[1]-at[1]));
      if(!town.hud.overlayOpen && byStation(r,spot)) openLens(town,site);
    };
    content.push(h('article',{class:'town-row'},
      h('strong',{text:name+(photo?' ✓':'')}),
      row(button('Mark',()=>{
        town.waypoint=[...spot];
        town.close();
        town.hud.toast('Marked · '+name);
      },!!busy),button(here?'Open camera':'Visit',visit,!canVisit),
      photo ? h('a',{class:'btn',text:'Download',download:'Simpson-Park-'+id+'.jpg',href:photo}) : null)));
    if(photo) content.push(h('img',{src:photo,alt:name,style:'width:100%;border-radius:10px'}));
  }
  town.show('Town guide & jobs',content,'Wildlife journal');
}

// Photograph the running scene through a fixed telephoto lens. Reuse the city's
// WebGL context. Only request another frame once the previous readback finishes.
function openLens(town,site) {
  const {renderer,world,scene}=town.r;
  const width=832,height=468;
  const canvas=h('canvas',{width,height,role:'img','aria-label':site.name});
  const ctx=canvas.getContext('2d'), frame=ctx.createImageData(width,height);
  const pixels=new Uint8Array(width*height*4);
  const cam=new THREE.PerspectiveCamera(site.fov,width/height,2.2,2400);
  const [x,z]=site.at,[u,v]=site.spot;
  cam.position.set(u,world.heightAt(u,v)+1.44,v);
  cam.lookAt(x,(world.waterAt(x,z)?.level ?? world.heightAt(x,z))+site.height,z);
  const target=new THREE.WebGLRenderTarget(width,height);
  target.texture.colorSpace=THREE.SRGBColorSpace;
  const status=h('p',{class:'town-hint',text:'Focusing…'});
  const shutter=button('Take photo',()=>{
    town.wildlifePhotos.set(site.id,canvas.toDataURL('image/jpeg',.95));
    town.guide();
  },true);
  shutter.classList.add('primary');
  const zoom=button('Zoom in',()=>{
    cam.fov=cam.fov===site.fov?site.fov*.76:site.fov;
    cam.updateProjectionMatrix();
    zoom.textContent=cam.fov===site.fov?'Zoom in':'Zoom out';
  });
  town.show(site.name,[canvas,status,row(shutter,zoom,button('Journal',()=>town.guide()),button('Close',()=>town.close()))],'Simpson Park · Field camera');
  let timer,closed=false,pending=false;
  town.stopPreview=()=>{
    closed=true;
    clearTimeout(timer);
    if(!pending) target.dispose();
  };
  async function update() {
    if(!canvas.isConnected || !byStation(town.r,site.spot)) {
      shutter.disabled=true;
      status.textContent='Return to this field camera to take a photo.';
      return;
    }
    const previous=renderer.getRenderTarget();
    pending=true;
    try {
      try {
        renderer.setRenderTarget(target);
        renderer.render(scene,cam);
      } finally {
        renderer.setRenderTarget(previous);
      }
      await renderer.readRenderTargetPixelsAsync(target,0,0,width,height,pixels);
      if(closed) return;
      const stride=width*4;
      for(let y=0;y<height;y++) {
        const start=(height-y-1)*stride;
        frame.data.set(pixels.subarray(start,start+stride),y*stride);
      }
      ctx.putImageData(frame,0,0);
      status.textContent='Live · Take a photo to save this frame in your journal.';
      shutter.disabled=false;
      timer=setTimeout(update,210);
    } catch {
      status.textContent='Camera unavailable. Reopen it from the journal to try again.';
      shutter.disabled=true;
    } finally {
      pending=false;
      if(closed) target.dispose();
    }
  }
  update();
}
