import { h } from './hud-roam.js';
import { proofFor, tourHomes } from './town-home-tours.js';
import { venueKey } from './town-stations.js';

const button = (text, onclick, disabled = false, primary = false) =>
  h('button', { type: 'button', class: 'btn' + (primary ? ' primary' : ''), text, onclick, disabled });

export function floorPlan(layout) {
  const W = 640,
    H = 285,
    pad = 21;
  const canvas = h('canvas', {
    class: 'realty-plan',
    width: W,
    height: H,
    role: 'img',
    'aria-label':
      'Floor plan with one marked entrance and ' +
      layout.doors.filter((d) => !d.exit).length +
      ' interior doorways. Rooms: ' +
      layout.rooms.map((r) => r.name).join(', '),
  });
  const c = canvas.getContext('2d');
  c.fillStyle = '#edf1e7';
  c.fillRect(0, 0, W, H);
  c.strokeStyle = '#d4ded2';
  c.lineWidth = 0.7;
  for (let x = 0; x < W; x += 16) {
    c.beginPath();
    c.moveTo(x, 0);
    c.lineTo(x, H);
    c.stroke();
  }
  for (let y = 0; y < H; y += 16) {
    c.beginPath();
    c.moveTo(0, y);
    c.lineTo(W, y);
    c.stroke();
  }
  const [w, d] = layout.size,
    scale = Math.min((W - 2 * pad) / w, (H - 2 * pad) / d);
  const X = (x) => W / 2 + x * scale,
    Z = (z) => H / 2 + z * scale;
  const style = {
    bedroom: '#e5d8bd',
    kitchen: '#c9dacc',
    bathroom: '#c6d9db',
    'living room': '#e3cfb2',
  };
  for (const room of layout.rooms) {
    c.fillStyle = style[room.name] ?? '#e7e2d3';
    c.fillRect(X(room.x - room.w / 2), Z(room.z - room.d / 2), room.w * scale, room.d * scale);
  }
  for (const p of layout.props) {
    c.fillStyle = '#a9b7a7';
    c.strokeStyle = '#798d80';
    c.lineWidth = 0.7;
    const x = X(p.x - p.w / 2),
      y = Z(p.z - p.d / 2);
    c.fillRect(x, y, p.w * scale, p.d * scale);
    c.strokeRect(x, y, p.w * scale, p.d * scale);
  }
  c.lineWidth = 3;
  c.lineCap = 'square';
  c.strokeStyle = '#354e48';
  c.beginPath();
  for (const [x, z, xx, zz] of layout.walls) {
    c.moveTo(X(x), Z(z));
    c.lineTo(X(xx), Z(zz));
  }
  c.stroke();
  for (const door of layout.doors) {
    const x = X(door.x),
      y = Z(door.z);
    c.fillStyle = door.exit ? '#a3573a' : '#417f7a';
    c.beginPath();
    c.arc(x, y, door.exit ? 4 : 2.2, 0, Math.PI * 2);
    c.fill();
  }
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  for (const room of layout.rooms) {
    const xx = X(room.x),
      yy = Z(room.z),
      max = room.w * scale - 4,
      size = Math.min(15, Math.max(9, room.d * scale * 0.29));
    c.font = '600 ' + size + 'px system-ui';
    const text = room.name,
      textW = Math.min(max, c.measureText(text).width);
    c.fillStyle = 'rgba(245,244,231,.86)';
    c.fillRect(xx - textW / 2 - 1, yy - size * 0.55, textW + 2, size * 1.13);
    c.fillStyle = '#293f38';
    c.fillText(text, xx, yy, max);
  }
  return canvas;
}

export class RealtyDesk {
  constructor(town) {
    this.town = town;
  }
  get homes() {
    return (this.tours ??= tourHomes(this.town.r.doors, this.town.doors.realty, this.town.r.world));
  }
  board(index) {
    const t = this.town;
    if (venueKey(t.r.inside?.b) !== 'realty') return;
    const list = this.homes,
      active = t.state.active;
    const ticket = active?.id === 'floorProof' && t.task[1] === 'listings' ? { ...active } : null;
    const brief = ticket && proofFor(ticket.run, list);
    const selected = brief?.index ?? index ?? 0,
      home = list[selected];
    if (!home) {
      t.show(
        'Home tours',
        [
          h('p', { text: 'No sample homes are available on this map.' }),
          button('Back', () => t.close()),
        ],
        'Gaslight Real Estate'
      );
      return;
    }
    const content = [
      h('p', {
        text: brief
          ? 'Proof the assigned ' + home.name.toLowerCase() + ' tour card.'
          : 'Preview furnished game interiors, then visit one on foot. These sample homes are part of CTA.',
      }),
    ];
    if (!brief)
      content.push(
        h(
          'div',
          { class: 'town-actions' },
          ...list.map((entry, i) => button(entry.name, () => this.board(i), false, selected === i))
        )
      );
    content.push(h('h2', { text: home.name + ' floor plan' }), floorPlan(home.layout));
    const rooms = home.layout.rooms.map((r) => r.name);
    content.push(
      h('p', {
        class: 'town-hint',
        text: 'Rust dot · entrance. Teal dots · interior doorways. Rooms · ' + rooms.join(', ') + '.',
      })
    );
    if (brief) {
      const feedback = h('p', {
        role: 'status',
        class: 'tg-status',
        text: 'How many ' + brief.label + ' appear on this plan?',
      });
      const lo = Math.max(0, brief.answer - 1 - (ticket.run.length % 2));
      const answer = async (n) => {
        if (t.state.active?.run !== ticket.run || t.task?.[1] !== 'listings') return;
        if (n !== brief.answer) {
          feedback.textContent = 'Check the plan again. Count the ' + brief.label + '.';
          return;
        }
        await t.advance('job-step', {}, ticket);
        if (t.panel?.isConnected) t.close();
      };
      content.push(
        feedback,
        h(
          'div',
          { class: 'town-actions' },
          ...Array.from({ length: 4 }, (_, i) => button(String(lo + i), () => answer(lo + i)))
        )
      );
    } else {
      const visit = async () => {
        await t.visit(home.door);
        if (t.r.inside?.b === home.door.b)
          t.hud.showNotice(home.name + ' tour · open Homes & land to buy', 5);
      };
      content.push(
        button(
          'Tour this home',
          visit,
          !!active || !!t.r.teeFavor?.active || !!t.r.heatState?.level,
          true
        )
      );
    }
    if (!brief && t.r.homes?.homes.length) content.push(button('Homes for sale', () => t.r.homes.market()));
    content.push(button('Leave listing board', () => t.close()));
    t.show('Home tours', content, 'Gaslight Real Estate');
  }
  desk() {
    const t = this.town;
    t.show(
      'Agent desk',
      [
        h('p', {
          text: 'Houses for sale across Chillicothe, from a single-wide to a farm with a machine shed. Each comes with its garage, and you can tour any of them first.',
        }),
        t.r.homes?.homes.length ? button('Homes for sale', () => t.r.homes.market(), false, true) : null,
        button('Browse home tours', () => this.board(), false, !t.r.homes?.homes.length),
        button('Homes & land', () => {
          t.close();
          t.r.emit('home-account', {});
        }),
        button('Town jobs', () => {
          t.guidePage = 'jobs';
          t.guide();
        }),
        button('Leave desk', () => t.close()),
      ],
      'Gaslight Real Estate'
    );
  }
}
