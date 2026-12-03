// The shared-world panel (who is here, golf invitations) and the name tags over other
// players' heads. Text from other players only ever goes into textContent or a canvas, never HTML.
import * as THREE from 'three';
import { WORLD_STATUS } from './roam-net.js';
import { golfCourse } from './golf-courses.js';

const TAG_RANGE = 70; // metres

function h(tag, attrs = {}, ...children) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'text') e.textContent = v;
    else if (k === 'class') e.className = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (v === true) e.setAttribute(k, '');
    else if (v !== false && v != null) e.setAttribute(k, v);
  }
  e.append(...children);
  return e;
}

/** Canvas-sprite name tags above remote players; one sprite per player, redrawn only when the name changes. */
export class NameTags {
  constructor(scene) {
    this.group = new THREE.Group();
    this.group.renderOrder = 10;
    scene.add(this.group);
    this.tags = new Map();
  }

  make(name, color) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 64;
    const g = c.getContext('2d');
    g.font = '600 30px system-ui, -apple-system, Segoe UI, sans-serif';
    const w = Math.min(244, g.measureText(name).width + 34);
    const x0 = (256 - w) / 2;
    g.fillStyle = 'rgba(13, 15, 18, 0.72)';
    g.beginPath();
    g.roundRect(x0, 10, w, 44, 22);
    g.fill();
    g.fillStyle = color;
    g.beginPath();
    g.arc(x0 + 18, 32, 6, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#f4f1ea';
    g.textBaseline = 'middle';
    g.fillText(name, x0 + 30, 33, w - 40);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
    sprite.scale.set(1.9, 0.475, 1);
    return sprite;
  }

  /** @param {{id: string, name: string, color: string, x: number, y: number, z: number}[]} list @param {{x: number, z: number}} [me] */
  update(list, me = null) {
    const seen = new Set();
    for (const t of list) {
      seen.add(t.id);
      let e = this.tags.get(t.id);
      if (me && Math.hypot(t.x - me.x, t.z - me.z) >= TAG_RANGE) {
        if (e) e.sprite.visible = false;
        continue;
      }
      const key = `${t.id}|${t.name}|${t.color}`;
      if (e && e.key !== key) { this.drop(t.id); e = null; }
      if (!e) {
        e = { key, sprite: this.make(t.name, t.color) };
        this.tags.set(t.id, e);
        this.group.add(e.sprite);
      }
      e.sprite.position.set(t.x, t.y, t.z);
      e.sprite.visible = true;
    }
    for (const id of [...this.tags.keys()]) if (!seen.has(id)) this.drop(id);
  }

  drop(id) {
    const e = this.tags.get(id);
    if (!e) return;
    this.group.remove(e.sprite);
    e.sprite.material.map.dispose();
    e.sprite.material.dispose();
    this.tags.delete(id);
  }
}

/** The players button, panel and invitation card. Mounts itself into `root`. */
export class NetHud {
  /**
   * @param {HTMLElement} root
   * @param {{net: import('./roam-net.js').RoamNet, link: import('./roam-net.js').NetLink, roam: object}} deps
   */
  constructor(root, { net, link, roam }) {
    Object.assign(this, { net, link, roam });
    this.open = false;
    this.rows = new Map();
    this.count = h('span', { class: 'nh-count', text: '' });
    this.dot = h('span', { class: 'nh-dot' });
    this.button = h('button', { class: 'nh-btn btn small', type: 'button', 'aria-expanded': 'false', 'aria-controls': 'nh-panel', title: 'Players (O)',
      onclick: () => this.toggle() }, this.dot, h('span', { text: 'Players' }), this.count);
    this.status = h('p', { class: 'nh-status' });
    this.list = h('ul', { class: 'nh-list' });
    this.holes = h('select', { class: 'field', 'aria-label': 'Holes in golf invitation' },
      ...[3, 9, 18].map(n => h('option', { value: n, text: n + ' holes' })));
    this.holes.value = '9';
    this.roundChoice = h('label', { class: 'nh-hint', hidden: true }, 'Invite for ', this.holes);
    this.hint = h('p', { class: 'nh-hint' });
    const invitations = h('input', { type: 'checkbox' });
    invitations.checked = net.allowInvites;
    invitations.addEventListener('change', () => {
      net.allowInvites = invitations.checked;
      if (!net.allowInvites && net.invites.state.kind === 'in') net.declineInvite();
    });
    this.panel = h('div', { class: 'nh-panel', id: 'nh-panel', hidden: true, role: 'dialog', 'aria-label': 'Players in Chillicothe' },
      h('div', { class: 'nh-head' }, h('strong', { text: 'Players' }), h('button', { class: 'nh-x', type: 'button', 'aria-label': 'Close', text: '×', onclick: () => this.toggle(false) })),
      this.status, this.roundChoice, this.list, this.hint, h('label', {}, invitations, ' Allow golf invitations'),
      h('p', { class: 'cta-links' }, h('a', { href: '/cta', target: '_blank', rel: 'noopener', text: 'Shared city link' })));
    this.card = h('div', { class: 'nh-card', hidden: true, role: 'alertdialog', 'aria-live': 'assertive' });
    this.el = h('div', { class: 'nh' }, this.button, this.panel, this.card);
    root.append(this.el);
    net.onChange(() => this.render());
    roam.on('golf-start', () => this.renderButton());
    roam.on('golf-end', () => this.renderButton());
    this.panel.addEventListener('keydown', e => {
      if (e.key !== 'Escape') return;
      e.preventDefault(); e.stopPropagation(); this.toggle(false);
    });
    addEventListener('keydown', (e) => {
      if (e.defaultPrevented || this.roam.hud?.overlayOpen || this.link.status !== 'online' || e.code !== 'KeyO' || e.repeat || e.target instanceof HTMLInputElement || this.roam.player.mode === 'golf') return;
      this.toggle();
    });
    setInterval(() => { if (this.open || !this.card.hidden) this.render(); else this.renderButton(); }, 500);
    this.render();
  }

  toggle(on = !this.open) {
    this.open = on;
    this.panel.hidden = !on;
    this.button.setAttribute('aria-expanded', String(on));
    if (on) {
      this.roam.wantLock = false;
      this.roam.input?.unlock?.(); this.render();
      this.panel.querySelector('.nh-x').focus({ preventScroll: true });
    } else this.roam.input?.surface?.focus({ preventScroll: true });
  }

  renderButton() {
    const golf = this.roam.player.mode === 'golf';
    this.el.classList.toggle('nh-golf', golf);
    const n = this.net.session ? (this.net.session.players ?? []).filter((p) => p.connected !== false).length : 0;
    this.count.textContent = n ? String(n) : '';
    this.dot.dataset.state = this.link.status;
  }

  render() {
    this.renderButton();
    if (this.open) this.renderPanel();
    this.renderCard();
  }

  renderPanel() {
    const { net, link } = this;
    const status = WORLD_STATUS[link.status];
    this.status.textContent = net.online && net.isHost ? `${status} · you keep the traffic going` : status;
    const players = net.players();
    this.renderPlayers(players);
    const atGolf = this.roam.target?.kind === 'golf';
    this.roundChoice.hidden = !atGolf || !players.some(p => p.invitable);
    this.hint.textContent = !net.online ? '' : players.length < 2 ? 'Nobody else is here yet.'
      : atGolf ? 'Players within 80 m can be invited.' : 'To invite someone to golf, stand at the first tee or the pro shop counter.';
  }

  renderPlayers(players) {
    const active = new Set(players.map((p) => p.id));
    for (const [id, entry] of this.rows) {
      if (active.has(id)) continue;
      entry.row.remove();
      this.rows.delete(id);
    }
    for (const [index, p] of players.entries()) {
      const meta = [];
      if (p.me) meta.push('you');
      if (p.host) meta.push('host');
      if (p.golfing) meta.push('golfing');
      if (!p.connected) meta.push('away');
      else if (!p.me && p.distance != null) meta.push(`${Math.round(p.distance)} m`);
      const color = /^#[0-9a-f]{6}$/i.test(p.color ?? '') ? p.color : '#ccc';
      let entry = this.rows.get(p.id);
      if (!entry) {
        const swatch = h('span', { class: 'nh-swatch' });
        const name = h('span', { class: 'nh-name' });
        const note = h('span', { class: 'nh-meta' });
        const invite = h('button', { class: 'btn small primary', type: 'button', text: 'Invite to golf', onclick: () => this.net.invite(p.id, Number(this.holes.value)) });
        entry = { row: h('li', { class: 'nh-row' }, swatch, name, note, invite), swatch, name, note, invite };
        this.rows.set(p.id, entry);
      }
      if (entry.color !== color) { entry.swatch.style.backgroundColor = color; entry.color = color; }
      if (entry.name.textContent !== p.name) entry.name.textContent = p.name;
      const description = meta.join(' · ');
      if (entry.note.textContent !== description) entry.note.textContent = description;
      entry.invite.hidden = !p.invitable;
      const before = this.list.children[index] ?? null;
      if (entry.row !== before) this.list.insertBefore(entry.row, before);
    }
  }

  renderCard() {
    const { net } = this;
    const s = net.invites.state;
    const key = s.kind === 'in' || s.kind === 'out' || s.kind === 'accepted' ? `${s.kind}:${s.id}` : '';
    if (key === this.cardKey) return;
    this.cardKey = key;
    const name = (id) => net.players().find((p) => p.id === id)?.name ?? 'Someone';
    let content = null;
    if (s.kind === 'in') {
      const course = s.courseId && golfCourse(this.roam.world.course, s.courseId);
      content = [h('p', { text: `${name(s.from)} invites you to play ${s.holes} holes${course ? ` at ${course.name}` : ''}.` }),
        h('div', { class: 'nh-cardrow' },
          h('button', { class: 'btn small primary', type: 'button', text: 'Accept', onclick: () => net.acceptInvite() }),
          h('button', { class: 'btn small', type: 'button', text: 'Decline', onclick: () => net.declineInvite() }))];
    } else if (s.kind === 'out') {
      content = [h('p', { text: `Waiting for ${name(s.to)}…` }), h('button', { class: 'btn small', type: 'button', text: 'Cancel', onclick: () => net.cancelInvite() })];
    } else if (s.kind === 'accepted') {
      content = [h('p', { text: 'Starting the round…' })];
    }
    this.card.hidden = !content;
    this.card.replaceChildren(...(content ?? []));
  }
}
