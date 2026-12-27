// The shared-world social panel, golf invitations, and the name tags over other
// players' heads. Text from other players only ever goes into textContent or a canvas, never HTML.
import * as THREE from 'three';
import { WORLD_STATUS } from './roam-net.js';
import { COUNTRY_CLUB, golfCourse, teeSet } from './golf-courses.js';
import { SocialView } from './social-view.js';
import { TogetherView } from './together-view.js';

const TAG_RANGE = 70; // metres
const TAG_NEAR = 7; // m from the camera
const CLUB_NAME = 'Chillicothe Country Club';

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

  /**
   * @param {{id: string, name: string, color: string, x: number, y: number, z: number}[]} list
   * @param {{x: number, z: number}} [me]
   * @param {{x: number, y: number, z: number}} [eye] the camera: a tag close to it stays as small as one at TAG_NEAR
   */
  update(list, me = null, eye = null) {
    const pass = this.pass = (this.pass ?? 0) + 1;
    for (const t of list) {
      let e = this.tags.get(t.id);
      if (me && Math.hypot(t.x - me.x, t.z - me.z) >= TAG_RANGE) {
        if (e) { e.sprite.visible = false; e.pass = pass; }
        continue;
      }
      if (e && (e.name !== t.name || e.color !== t.color)) { this.drop(t.id); e = null; }
      if (!e) {
        e = { name: t.name, color: t.color, sprite: this.make(t.name, t.color) };
        this.tags.set(t.id, e);
        this.group.add(e.sprite);
      }
      e.sprite.position.set(t.x, t.y, t.z);
      const size = eye ? Math.min(1, Math.hypot(t.x - eye.x, t.y - eye.y, t.z - eye.z) / TAG_NEAR) : 1;
      e.sprite.scale.set(1.9 * size, 0.475 * size, 1);
      e.sprite.visible = true;
      e.pass = pass;
    }
    for (const [id, e] of this.tags) if (e.pass !== pass) this.drop(id);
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

/** The shared-world launcher, social panel, and golf invitation card. */
export class NetHud {
  /**
   * @param {HTMLElement} root
   * @param {{net: import('./roam-net.js').RoamNet, link: import('./roam-net.js').NetLink, roam: object,
   *   together?: import('./together.js').Together}} deps
   */
  constructor(root, { net, link, roam, together = null }) {
    Object.assign(this, { net, link, roam });
    this.open = false;
    this.tab = 'people';
    this.rows = new Map();
    this.count = h('span', { class: 'nh-count', id: 'nh-online-count', role: 'status' });
    this.unread = h('span', { class: 'nh-unread', id: 'nh-new-activity', role: 'status' });
    this.dot = h('span', { class: 'nh-dot', 'aria-hidden': 'true' });
    this.buttonLabel = h('span', { text: 'Players' });
    this.button = h('button', { class: 'nh-btn btn small', type: 'button', 'aria-label': 'Players',
      'aria-describedby': this.count.id + ' ' + this.unread.id,
      'aria-expanded': 'false', 'aria-controls': 'nh-panel', title: 'Players (O)',
      onclick: () => this.toggle() }, this.dot, this.buttonLabel, this.count, this.unread);
    this.status = h('p', { class: 'nh-status' });
    this.list = h('ul', { class: 'nh-list' });
    const alternateCourses = (roam.world.course.golfCourses ?? []).filter(course => course.id !== COUNTRY_CLUB);
    this.courseChoice = h('select', { class: 'field', 'aria-label': 'Course for golf invitation',
      onchange: () => this.setTeeChoices(this.courseChoice.value) }, h('option', { value: COUNTRY_CLUB, text: CLUB_NAME }),
    ...alternateCourses.map(course => h('option', { value: course.id, text: course.name })));
    this.holes = h('select', { class: 'field', 'aria-label': 'Holes in golf invitation' },
      ...[3, 9, 18].map(n => h('option', { value: n, text: n + ' holes' })));
    this.holes.value = '9';
    this.tees = h('select', { class: 'field', 'aria-label': 'Tee set for golf invitation' });
    this.teeChoice = h('label', { class: 'nh-social-field', hidden: true }, 'Tees', this.tees);
    this.group = h('input', { type: 'checkbox', onchange: () => this.renderPanel() });
    this.roundChoice = h('fieldset', { class: 'nh-round-options', hidden: true },
      h('legend', { text: 'Golf invitation' }),
      h('label', { class: 'nh-social-field nh-round-course' }, 'Course', this.courseChoice),
      h('label', { class: 'nh-social-field' }, 'Holes', this.holes), this.teeChoice,
      h('label', { class: 'nh-check' }, this.group, 'Group round'));
    this.setTeeChoices(this.courseChoice.value);
    this.hint = h('p', { class: 'nh-hint' });
    this.inviteError = h('p', { class: 'nh-social-notice', role: 'status' });
    const invitations = h('input', { type: 'checkbox' });
    invitations.checked = net.allowInvites;
    invitations.addEventListener('change', () => {
      net.allowInvites = invitations.checked;
      if (!net.allowInvites && net.invites.state.kind === 'in') net.declineInvite();
    });
    this.invitePreference = h('label', { class: 'nh-check' }, invitations, 'Allow golf invitations');
    this.together = together;
    this.view = together && new TogetherView(h, together);
    if (this.view) {
      together.view = this.view;
      this.view.onclose = () => this.toggle(false);
    }
    this.meetLink = h('button', { class: 'btn small', type: 'button', text: 'Invite a friend', hidden: true, onclick: () => this.shareLink() });
    this.meetNote = h('p', { class: 'nh-social-notice', role: 'status' });
    this.shareMark = h('button', { class: 'btn small', type: 'button', text: 'Show my waypoint to the crew', hidden: true, onclick: () => {
      this.meetNote.textContent = together.shareMark() ? 'Your crew can see it on their maps.' : 'Set a waypoint on the map first.';
    } });
    this.people = h('section', { 'aria-label': 'People in the city' }, this.list, this.hint,
      h('div', { class: 'nh-cardrow' }, this.meetLink, this.shareMark), this.meetNote,
      ...(this.view ? this.view.section() : []), this.roundChoice, this.inviteError, this.invitePreference,
      h('p', { class: 'cta-links' }, h('a', { href: '/cta', target: '_blank', rel: 'noopener', text: 'Shared city link' })));
    this.social = new SocialView(h, () => this.render());
    this.tabs = new Map([
      ['people', 'People'], ['messages', 'Messages'], ['crew', 'Crew'],
    ].map(([id, label]) => [id, h('button', { class: 'btn small', type: 'button', 'aria-label': label,
      'aria-pressed': 'false', text: label, onclick: () => {
        this.tab = id;
        this.render();
      } })]));
    this.nav = h('nav', { class: 'nh-tabs', hidden: true, 'aria-label': 'Social sections' }, ...this.tabs.values());
    this.title = h('strong', { text: 'Players' });
    this.close = h('button', { class: 'nh-x', type: 'button', 'aria-label': 'Close', text: '×', onclick: () => this.toggle(false) });
    this.panel = h('div', { class: 'nh-panel', id: 'nh-panel', hidden: true, role: 'dialog', 'aria-label': 'Players in Chillicothe' },
      h('div', { class: 'nh-head' }, this.title, this.close), this.status, this.nav, this.people, this.social.messages, this.social.crew);
    this.card = h('div', { class: 'nh-card', hidden: true, role: 'alertdialog', 'aria-label': 'Golf invitation', 'aria-live': 'assertive' });
    this.el = h('div', { class: 'nh' }, this.button, this.card, ...(this.view ? [this.view.card] : []), this.panel);
    root.append(this.el, ...(this.view ? [this.view.emotes, this.view.chip, this.view.count, this.view.finish] : []));
    net.onChange(() => this.render());
    roam.on('golf-start', () => {
      if (this.open) this.toggle(false);
      this.renderButton();
    });
    roam.on('golf-end', () => this.renderButton());
    this.panel.addEventListener('keydown', e => {
      if (e.key !== 'Escape') return;
      e.preventDefault(); e.stopPropagation(); this.toggle(false);
    });
    addEventListener('keydown', (e) => {
      if (e.defaultPrevented || this.link.status !== 'online' || this.overlayOpen || e.code !== 'KeyO' || e.repeat
        || e.target.closest?.('input, textarea, select, [contenteditable]') || (this.golf && !this.supportsSocial)) return;
      e.preventDefault();
      this.toggle();
    });
    setInterval(() => { if (this.open || !this.card.hidden) this.render(); else { this.renderButton(); this.view?.render(); } }, 500);
    this.render();
  }

  get golf() { return this.roam.player.mode === 'golf'; }
  get supportsSocial() { return this.net.social?.supported === true; }
  get overlayOpen() { return this.roam.hud?.overlayOpen || this.roam.game?.hud?.overlayOpen; }

  toggle(on = !this.open) {
    if (on && (this.overlayOpen || this.golf && !this.supportsSocial)) return;
    this.open = on;
    this.roam.socialOpen = on;
    this.panel.hidden = !on;
    this.button.setAttribute('aria-expanded', String(on));
    if (on) {
      if (this.golf && this.tab === 'people') this.tab = 'messages';
      this.roam.wantLock = false;
      this.roam.input?.release?.();
      this.roam.touch?.release?.();
      this.roam.input?.unlock?.();
      this.render();
      this.close.focus({ preventScroll: true });
    } else {
      if (this.fromTee && this.net.invites.state.kind !== 'out') this.group.checked = false;
      this.fromTee = false;
      this.render();
      if (!this.overlayOpen) this.roam.input?.surface?.focus({ preventScroll: true });
    }
  }

  /** Give a friend a link that starts them next to me: the phone's own share sheet, or the clipboard. */
  async shareLink() {
    const url = this.together?.meetLink();
    if (!url) return;
    const say = (text) => { this.meetNote.textContent = text; };
    try {
      if (this.roam.touch && navigator.share) { await navigator.share({ title: 'CTA · Chillicothe', url }); say(''); return; }
      await navigator.clipboard.writeText(url);
      say('Link copied. It works while you’re in the city.');
    } catch (err) {
      if (err?.name !== 'AbortError') say(url);
    }
  }

  renderButton() {
    this.el.classList.toggle('nh-golf', this.golf);
    this.el.classList.toggle('nh-social', this.supportsSocial);
    const launcher = this.supportsSocial ? 'Social' : 'Players';
    if (this.buttonLabel.textContent !== launcher) {
      this.buttonLabel.textContent = launcher;
      this.button.setAttribute('aria-label', launcher);
      this.button.title = launcher + ' (O)';
    }
    const activity = this.supportsSocial ? this.net.social.unread + (this.net.social.invitation ? 1 : 0) : 0;
    const badge = activity ? `${activity} new` : '';
    if (this.unread.textContent !== badge) this.unread.textContent = badge;
    const n = this.net.activePlayers;
    const label = this.net.online ? `${n} online` : '';
    if (this.count.textContent !== label) this.count.textContent = label;
    if (this.dot.dataset.state !== this.link.status) this.dot.dataset.state = this.link.status;
    this.roam.game?.hud?.setCityPlayers(this.net.online ? n : null);
  }

  render() {
    if (this.open && (this.overlayOpen || this.golf && !this.supportsSocial)) {
      this.toggle(false);
      return;
    }
    const focused = document.activeElement;
    const hadPanelFocus = this.open && this.panel.contains(focused);
    const model = this.supportsSocial ? this.net.social : null;
    this.renderButton();
    if (this.open) this.renderPanel();
    const tab = this.open && this.supportsSocial ? this.tab : null;
    this.social.update(model, tab, this.net.online);
    this.renderCard();
    this.view?.render();
    if (hadPanelFocus && (!focused.isConnected || focused.closest('[hidden]'))) this.close.focus({ preventScroll: true });
  }

  setRoundChoices(holes, courseId, teeId) {
    this.tab = 'people';
    this.fromTee = true;
    this.group.checked = true;
    this.holes.value = String(holes);
    this.courseChoice.value = golfCourse(this.roam.world.course, courseId) ? courseId ?? COUNTRY_CLUB : COUNTRY_CLUB;
    this.setTeeChoices(this.courseChoice.value, teeId);
  }

  setTeeChoices(courseId, teeId) {
    const course = golfCourse(this.roam.world.course, courseId);
    if (this.teeCourse !== course) {
      const sets = course?.singleLoop ? course.teeSets ?? [] : [];
      this.tees.replaceChildren(...sets.map(set => h('option', { value: set.id, text: set.name })));
      if (sets.length) this.tees.value = course.defaultTee;
      this.teeChoice.hidden = sets.length <= 1;
      this.teeCourse = course;
    }
    if (teeId && teeSet(course, teeId)) this.tees.value = teeId;
  }

  renderPanel() {
    const { net, link } = this;
    const status = WORLD_STATUS[link.status];
    const onlineStatus = net.online && net.isHost ? `${status} · you keep the traffic going` : status ?? '';
    if (this.status.textContent !== onlineStatus) this.status.textContent = onlineStatus;
    const title = this.supportsSocial && !this.fromTee ? 'Social' : 'Players';
    const panelName = title + ' in Chillicothe';
    if (this.title.textContent !== title) this.title.textContent = title;
    if (this.panel.getAttribute('aria-label') !== panelName) this.panel.setAttribute('aria-label', panelName);
    this.nav.hidden = !this.supportsSocial;
    this.people.hidden = this.supportsSocial && this.tab !== 'people';
    for (const [id, button] of this.tabs) {
      const selected = String(this.tab === id);
      if (button.getAttribute('aria-pressed') !== selected) button.setAttribute('aria-pressed', selected);
    }
    if (this.supportsSocial) {
      const social = net.social;
      const dmUnread = social.conversations().reduce((count, row) => count + row.unread, 0);
      const crewInvite = !!social.invitation;
      const crewUnread = social.unread - dmUnread > 0;
      this.tabs.get('messages').classList.toggle('nh-new', dmUnread > 0);
      this.tabs.get('messages').title = dmUnread ? 'Unread direct messages' : '';
      this.tabs.get('crew').classList.toggle('nh-new', crewInvite || crewUnread);
      this.tabs.get('crew').title = crewInvite ? 'New crew invitation' : crewUnread ? 'Unread crew messages' : '';
    }
    if (this.people.hidden) return;
    const players = net.players();
    this.renderPlayers(players);
    this.view?.renderSection();
    this.meetLink.hidden = !net.online || !this.together?.meetLink();
    this.shareMark.hidden = !this.together?.canMark;
    this.roundChoice.hidden = this.golf || !net.online;
    this.roundChoice.disabled = net.invites.state.kind !== 'idle';
    this.invitePreference.hidden = this.golf;
    const hint = net.activePlayers < 2 ? 'Nobody else is here yet.'
      : this.golf || !net.online ? ''
      : this.group.checked ? 'Invite up to three players, then start when they’re ready.'
      : 'You’ll both move to the selected tee when they accept.';
    if (this.hint.textContent !== hint) this.hint.textContent = hint;
  }

  renderPlayers(players) {
    const focused = document.activeElement;
    const hasFocus = this.list.contains(focused);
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
      const blocked = !p.me && !!p.socialId && this.net.social?.isBlocked?.(p.socialId) === true;
      if (blocked) meta.push('blocked');
      else if (!p.me && this.net.social?.crew?.members.includes(p.socialId)) meta.push('crew');
      if (!p.connected) meta.push('away');
      else if (!p.me && p.distance != null) meta.push(`${Math.round(p.distance)} m`);
      const color = /^#[0-9a-f]{6}$/i.test(p.color ?? '') ? p.color : '#ccc';
      let entry = this.rows.get(p.id);
      if (!entry) {
        const swatch = h('span', { class: 'nh-swatch' });
        const name = h('span', { class: 'nh-name' });
        const note = h('span', { class: 'nh-meta' });
        const invite = h('button', { class: 'btn small primary', type: 'button', text: 'Invite to golf', onclick: () => {
          this.inviteError.textContent = this.net.invite(p.id, Number(this.holes.value), this.tees.value || undefined,
            this.courseChoice.value, { quick: !this.group.checked }) ? '' : 'Golf invitation could not be sent.';
        } });
        const message = h('button', { class: 'btn small', type: 'button', text: 'Message', onclick: () => {
          this.social.messagePeer(entry.socialId);
          this.tab = 'messages';
          this.render();
          this.social.dm.input.focus({ preventScroll: true });
        } });
        const find = h('button', { class: 'btn small', type: 'button', text: 'Find on map', onclick: () => {
          const atlas = this.roam.town?.atlas;
          if (!atlas) return;
          this.toggle(false);
          atlas.open();
          atlas.focusPlayer(p.id, true);
        } });
        const route = h('button', { class: 'btn small', type: 'button', text: 'Go to', onclick: () => {
          if (this.together?.goTo(p.id)) this.toggle(false);
        } });
        const block = h('button', { class: 'btn small nh-quiet', type: 'button', text: 'Block', onclick: () => {
          this.net.social.setBlocked(entry.socialId, !this.net.social.isBlocked(entry.socialId));
        } });
        const actions = h('div', { class: 'nh-row-actions' }, message, route, find, invite, block);
        entry = { row: h('li', { class: 'nh-row' }, swatch, name, note, actions), swatch, name, note, find, route, invite, message, block, actions };
        this.rows.set(p.id, entry);
      }
      if (entry.color !== color) { entry.swatch.style.backgroundColor = color; entry.color = color; }
      if (entry.name.textContent !== p.name) {
        entry.name.textContent = p.name;
        entry.message.setAttribute('aria-label', 'Message ' + p.name);
      }
      const description = meta.join(' · ');
      if (entry.note.textContent !== description) entry.note.textContent = description;
      entry.socialId = p.socialId;
      entry.message.hidden = !this.supportsSocial || !this.net.online || p.me || !p.connected || !p.socialId || blocked;
      entry.invite.hidden = this.golf || !p.invitable || blocked;
      entry.block.hidden = !this.supportsSocial || p.me || !p.socialId;
      const blockText = blocked ? 'Unblock' : 'Block';
      if (entry.block.textContent !== blockText) entry.block.textContent = blockText;
      entry.find.hidden = this.golf || !this.net.online || p.me || !p.connected || !p.mappable || !this.roam.town?.atlas;
      entry.route.hidden = entry.find.hidden || !this.together;
      entry.actions.hidden = entry.find.hidden && entry.invite.hidden && entry.message.hidden && entry.block.hidden;
      const before = this.list.children[index] ?? null;
      if (entry.row !== before) this.list.insertBefore(entry.row, before);
    }
    if (hasFocus && (!focused.isConnected || focused.hidden)) this.close.focus({ preventScroll: true });
  }

  renderCard() {
    const { net } = this;
    const s = this.golf ? { kind: 'idle' } : net.invites.state;
    const canStart = s.kind === 'out' && !s.quick && net.canStartMatch();
    const key = s.kind === 'out' ? `out:${s.id}:${canStart}:${[...s.guests].map(([id, ready]) => `${id}:${ready}`).join(',')}`
      : s.kind === 'in' || s.kind === 'accepted' ? `${s.kind}:${s.id}` : '';
    if (key === this.cardKey) return;
    this.cardKey = key;
    const name = (id) => net.players().find((p) => p.id === id)?.name ?? 'Someone';
    let content = null;
    const course = golfCourse(this.roam.world.course, s.courseId);
    const tee = teeSet(course, s.teeId)?.name;
    if (s.kind === 'in') {
      const courseName = course?.name ?? CLUB_NAME;
      content = [h('p', { text: `${name(s.from)} invites you to play ${s.holes} holes at ${courseName}.${tee ? ` ${tee} tees.` : ''}` }),
        h('p', { class: 'nh-card-detail', text: s.quick
          ? 'Accept to join and travel to the tee.'
          : 'You’ll travel to the tee when the host starts the round.' }),
        h('div', { class: 'nh-cardrow' },
          h('button', { class: 'btn small primary', type: 'button', text: 'Accept', onclick: () => net.acceptInvite() }),
          h('button', { class: 'btn small', type: 'button', text: 'Decline', onclick: () => net.declineInvite() }))];
    } else if (s.kind === 'out') {
      const guests = [...s.guests].map(([id, ready]) => h('li', { text: `${name(id)} · ${ready ? 'Ready' : 'Invited'}` }));
      if (this.outCard?.id === s.id && this.outCard.list.isConnected) {
        const { list, start, cancel } = this.outCard;
        if (!canStart && document.activeElement === start) cancel.focus({ preventScroll: true });
        start.disabled = !canStart;
        list.replaceChildren(...guests);
        return;
      }
      const list = h('ul', { class: 'nh-list nh-invited' }, ...guests);
      const start = h('button', { class: 'btn small primary', type: 'button', text: 'Start round', hidden: s.quick, disabled: !canStart,
        onclick: () => net.startMatchAsHost() });
      const cancel = h('button', { class: 'btn small', type: 'button', text: 'Cancel', onclick: () => net.cancelInvite() });
      this.outCard = { id: s.id, list, start, cancel };
      content = [h('p', { text: `${s.holes} holes at ${course?.name ?? CLUB_NAME}${tee ? ` · ${tee} tees` : ''}` }),
        list, h('div', { class: 'nh-cardrow' }, start, cancel)];
    } else if (s.kind === 'accepted') {
      content = [h('p', { text: s.quick ? 'Joining the round…' : 'Ready to tee off' }),
        h('button', { class: 'btn small', type: 'button', text: 'Leave invitation', onclick: () => net.declineInvite() })];
    }
    const cardHadFocus = this.card.contains(document.activeElement);
    this.card.hidden = !content;
    this.card.replaceChildren(...(content ?? []));
    if (cardHadFocus) (this.card.querySelector('button') ?? (this.open ? this.close : this.roam.input?.surface))
      ?.focus({ preventScroll: true });
  }
}
