import { distanceText } from './city-navigation.js';

const directions = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
const degrees = angle => ((angle % 360) + 360) % 360;
const compass = angle => directions[Math.round(degrees(angle) / 45) % 8];
const viewAngle = shot => degrees(Math.round(shot.heading));
const heading = shot => compass(shot.heading) + ' ' + viewAngle(shot) + '°';

// Match nearby camera sites independently from shot direction. Several crops can
// share a single panorama. Never imply that a distant capture is the player view.
export function nearbyPhotos(records, x, z, yaw) {
  const facing = (yaw * 180) / Math.PI;
  const difference = (a) => Math.abs(degrees(a - facing + 180) - 180);
  const sites = new Map();
  for (const shot of records) {
    const id = shot.x + '/' + shot.z;
    if (!sites.has(id)) sites.set(id, { distance: Math.hypot(shot.x - x, shot.z - z), shots: [] });
    sites.get(id).shots.push(shot);
  }
  const list = Array.from(sites.values()).sort((a, b) => a.distance - b.distance);
  for (const site of list) site.shots.sort((a, b) => difference(a.heading) - difference(b.heading));
  return list;
}

export async function showStreetPhotos(r, h) {
  if (globalThis.location?.origin !== 'http://127.0.0.1:4187') return;
  const { hud } = r;
  const [x, z] = r.focusXZ(),
    yaw = r.cam.yaw;
  const button = (text, onclick, props) =>
    h('button', { class: 'btn', type: 'button', text, onclick, ...props });
  const info = h('p', { role: 'status', text: 'Finding the nearest camera…' });
  const image = h('img', { alt: '', hidden: true, draggable: 'false', style: 'height:48dvh' });
  const siteButtons = h('div', { class: 'town-actions', role: 'group', 'aria-label': 'Camera by distance' });
  const views = h('div', { class: 'town-actions', role: 'group', 'aria-label': 'View direction' });
  const label = hud.street(x, z, yaw) || 'Chillicothe';
  const close = button('Resume', () => hud.emit('resume'));
  const panel = h(
    'section',
    { class: 'town-panel street-photos', role: 'dialog', 'aria-label': 'Street view' },
    h('p', { class: 'eyebrow', text: 'Street view · Local photos' }),
    h('h1', { class: 'title small', text: label }),
    info,
    image,
    views,
    siteButtons,
    close
  );
  hud.open(panel);
  close.focus();
  try {
    const result = await fetch('/reference/index', { cache: 'no-store' });
    if (!result.ok) throw Error();
    const sites = nearbyPhotos(await result.json(), x, z, yaw);
    if (!info.isConnected) return;
    if (!sites.length) throw Error();
    let current, selected, ordered;
    const closer = button('Closer', () => display(current - 1));
    const next = button('Next camera', () => display(current + 1));
    const nearest = button('Nearest', () => display(0));
    siteButtons.append(closer, next, nearest);
    if (!r.touch) siteButtons.append(h('small', { text: '← → Turn · ↑ ↓ Change camera · Home to reset' }));
    image.hidden = false;
    let failed = false;
    image.onload = () => { image.style.visibility = 'visible'; };
    image.onerror = () => {
      failed = true;
      info.textContent += ' · Photo unavailable. Select a direction to retry.';
    };

    function display(i, shot = sites[i]?.shots[0]) {
      if (!shot || (selected === shot && !failed)) return;
      failed = false;
      const { distance, shots } = sites[i];
      // Start looking along the player's sightline, then turn in compass order.
      if (current !== i) ordered = [...shots].sort((a, b) => viewAngle(a) - viewAngle(b));
      current = i;
      selected = shot;
      const bearing = Math.atan2(shot.x - x, z - shot.z) * 180 / Math.PI;
      const offset = distance < 0.5 ? 'At your position' : distanceText(distance) + ' ' + compass(bearing) + ' of you';
      info.textContent = [
        'Camera ' + (i + 1) + ' of ' + sites.length, offset, shot.street, 'Facing ' + heading(shot),
        shot.date, shot.ref && '#' + shot.ref
      ].filter(Boolean).join(' · ');
      image.style.visibility = 'hidden';
      image.alt = 'Looking ' + heading(shot) + ' on ' + shot.street;
      image.src = '/reference/' + shot.id;

      const focus = panel.ownerDocument.activeElement;
      const turning = views.contains(focus);
      views.replaceChildren(...ordered.map(s => button(heading(s), () => display(i, s), {
        class: s === shot ? 'btn primary' : 'btn',
        'aria-pressed': String(s === shot),
        title: s.ref ? 'Photo #' + s.ref : undefined
      })));
      closer.disabled = i === 0;
      next.disabled = i === sites.length - 1;
      nearest.disabled = i === 0 && shot === shots[0];
      if (turning || (siteButtons.contains(focus) && focus.disabled)) {
        views.children[ordered.indexOf(shot)].focus({ preventScroll: true });
      }
    }
    panel.addEventListener('keydown', event => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
      if (step) display(current, ordered[(ordered.indexOf(selected) + step + ordered.length) % ordered.length]);
      else if (event.key === 'ArrowUp') display(current - 1);
      else if (event.key === 'ArrowDown') display(current + 1);
      else if (event.key === 'Home') display(0);
      else return;
      event.preventDefault();
    });
    display(0);
  } catch {
    info.textContent = 'No local photos available. The compass below the minimap shows the nearest street.';
  }
}
