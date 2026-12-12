import { h } from './hud-roam.js';

// Original short fiction for the three displays, not transcriptions of shop books.
const stories = [
  ['The Last Roll', 'On Saturday mornings I could hear the wheels from the alley. Dad always said it was too early for skating. One morning we went round to the front and found the same four women doing laps under the globe lights. They had been skating together since 1978. Dad sat on the bench for a minute, then asked for a pair of tens.'],
  ['Table for Six', 'I set out six chairs and five plates. “You forgot mine,” said Aunt May. We hadn’t seen her in three years. All the way down Locust she’d been watching the lit shop windows for the silver lanterns from her wedding. She’d given them to us the summer before she left.'],
  ['Window Seat', 'Mae drew the same corner every morning before school. In September she got the bricks right. In October she figured out the iron steps. Then a man with a blue hat sat down across the street, and for the rest of the year she drew hats.'],
];
const action = (text, onclick) => h('button', { class: 'btn', type: 'button', text, onclick });

export function squareActivity(town, target) {
  const r = town.r, room = r.inside;
  if (!room?.b.photoVenue || !room.stations?.includes(target) ||
      Math.hypot(r.avatar.x-target.x,r.avatar.z-target.z) > target.reach) return false;
  if (room.rink && target.id === 'skates') {
    const message = room.rink.toggle();
    target.label = room.rink.rented ? 'Return rental skates' : 'Pick up rental skates';
    r.hud.showNotice(room.rink.rented ? 'Skates on · Circle the rink to time a lap. Reverse to brake.' : message, 5);
    return true;
  }
  if (target.id === 'books' && room.layout.boji) {
    const read = index => {
      const [title, excerpt] = stories[index];
      town.show(title, [
        h('p',{ text: excerpt }),
        h('div',{class:'town-actions'},
          action('Next story',()=>read((index+1)%stories.length)),
          action('Put back',()=>town.close())),
      ], 'Boji Stone · Stories from the square · '+(index+1)+' / '+stories.length);
    };
    read(target.index);
    return true;
  }
  if (target.id === 'portrait' && room.layout.seasons) {
    room.portrait = true;
    return true;
  }
  return false;
}

// One rendered frame, with the avatar posed at the actual lit nook. Keep the
// game camera and player coordinates unchanged, including in first person.
export function printPortrait(r, camera) {
  const room = r.inside;
  room.portrait = false;
  const [x,z] = room.layout.seasons.nook;
  const lens = camera.clone();
  lens.position.set(x-4.4, 1.45, z);
  lens.lookAt(x-1.38, 1.02, z);
  lens.fov = 43;
  lens.aspect = Math.max(1, camera.aspect);
  lens.updateProjectionMatrix();
  const markers = room.markers;
  const visible = markers?.visible;
  if (markers) markers.visible = false;
  try {
    r.renderer.render(r.interiorScene, lens);
  } finally {
    if (markers) markers.visible = visible;
  }
  const source = r.renderer.domElement;
  const picture = h('canvas', { width:810, height:940, 'aria-label':'Your Joyful Seasons portrait',
    style:'display:block;max-width:100%;max-height:46vh;margin:0 auto 14px' });
  const g = picture.getContext('2d');
  g.fillStyle='#fff9ec';
  g.fillRect(0,0,810,940);
  // Center crop, adjusting for the square projection on portrait screens.
  const size = Math.min(source.width, source.height);
  g.drawImage(source, (source.width-size)/2,0,size,source.height,25,25,760,760);
  g.fillStyle='#492930';
  g.textAlign='center';
  g.font='italic 54px Georgia,serif';
  g.fillText('Joyful Seasons',405,854);
  g.font='500 22px system-ui';
  g.fillText('443 LOCUST  •  CHILLICOTHE, MO',405,901);
  const save = action('Save portrait', () => {
    const a = h('a', { href:picture.toDataURL('image/jpeg', .93), download:'Chillicothe-Joyful-Seasons.jpg' });
    a.click();
  });
  r.town.show('A night on Locust', [picture,
    h('div',{class:'town-actions'},save,action('Done',()=>r.town.close()))], 'Joyful Seasons');
}
