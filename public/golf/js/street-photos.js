// Match nearby camera sites independently from shot direction. Several crops can
// share a single panorama. Never imply that a distant capture is the player view.
export function nearbyPhotos(records, x, z, yaw) {
  const facing = (yaw * 180) / Math.PI;
  const difference = (a) => Math.abs(((((a - facing) % 360) + 540) % 360) - 180);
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
  const { hud } = r;
  const [x, z] = r.focusXZ(),
    yaw = r.cam.yaw;
  const button = (text, onclick, disabled = false) =>
    h('button', { class: 'btn', type: 'button', text, onclick, disabled });
  const info = h('p', { role: 'status', text: 'Finding the nearest camera…' });
  const image = h('img', { alt: '', hidden: true, draggable: 'false' });
  const siteButtons = h('div', { class: 'town-actions' });
  const views = h('div', { class: 'town-actions' });
  const label = hud.street(x, z, yaw) || 'Chillicothe';
  const close = button('Resume', () => hud.emit('resume'));
  hud.open(
    h(
      'section',
      { class: 'town-panel street-photos', role: 'dialog', 'aria-label': 'Street view' },
      h('p', { class: 'eyebrow', text: 'Street view · Desktop references' }),
      h('h1', { class: 'title small', text: label }),
      info,
      image,
      views,
      siteButtons,
      close
    )
  );
  close.focus();
  try {
    const result = await fetch('/reference/index', { cache: 'no-store' });
    if (!result.ok) throw Error();
    const sites = nearbyPhotos(await result.json(), x, z, yaw);
    if (!info.isConnected) return;
    if (!sites.length) throw Error();
    function display(i, j = 0) {
      const { distance, shots } = sites[i],
        shot = shots[j];
      info.textContent =
        shot.street +
        ' · ' +
        Math.round(distance) +
        ' m from you · ' +
        shot.heading +
        '° · ' +
        shot.date +
        ' · #' +
        shot.ref;
      image.hidden = true;
      image.onload = () => {
        image.hidden = false;
      };
      image.onerror = () => {
        info.textContent = 'Photo unavailable. Try another direction.';
      };
      image.alt = 'Reference facing ' + shot.heading + '° on ' + shot.street;
      image.src = '/reference/' + shot.id;
      views.replaceChildren(...shots.map((s, k) => button(s.heading + '°', () => display(i, k), k === j)));
      siteButtons.replaceChildren(
        button('Closer', () => display(i - 1), i === 0),
        button('Next camera', () => display(i + 1), i === sites.length - 1),
        button('Nearest', () => display(0), i === 0 && j === 0)
      );
    }
    display(0);
  } catch {
    info.textContent = 'No local photos available. The compass below the minimap shows the nearest street.';
  }
}
