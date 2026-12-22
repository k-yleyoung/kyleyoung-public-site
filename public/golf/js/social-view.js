const CREW_CHANNEL = 'crew';
const MAX_VISIBLE_MESSAGES = 40;

function setText(element, text) {
  if (element.textContent !== text) element.textContent = text;
}

function selectOptions(h, select, options, value) {
  const key = JSON.stringify(options);
  if (select.optionKey !== key) {
    select.optionKey = key;
    select.replaceChildren(...options.map(([id, text]) => h('option', { value: id, text })));
  }
  if (select.value !== value) select.value = value;
}

class ChatThread {
  constructor(h, { label, sendLabel, send }) {
    this.h = h;
    this.send = send;
    this.drafts = new Map();
    this.rows = new Map();
    this.channel = null;
    this.input = h('textarea', { class: 'field', rows: 2, maxlength: 200, 'aria-label': label, placeholder: label,
      oninput: () => this.updateSendButton() });
    this.button = h('button', { class: 'btn small primary', type: 'submit', text: sendLabel, disabled: true });
    this.notice = h('p', { class: 'nh-social-notice', role: 'status' });
    this.log = h('ol', { class: 'nh-chat-log', role: 'log', 'aria-label': label + ' history', tabindex: '0' });
    this.empty = h('p', { class: 'nh-hint', text: 'No messages yet.' });
    this.el = h('div', { class: 'nh-thread', hidden: true }, this.empty, this.log,
      h('form', { class: 'nh-compose', onsubmit: (event) => { event.preventDefault(); this.submit(); } },
        this.input, this.button), this.notice);
  }

  updateSendButton() {
    this.button.disabled = this.pending || !this.canSend || !this.input.value.trim();
  }

  update(channel, messages, canSend, hint = '') {
    const changed = channel !== this.channel;
    if (changed) {
      if (this.channel && this.input.value) this.drafts.set(this.channel, this.input.value);
      else if (this.channel) this.drafts.delete(this.channel);
      this.channel = channel;
      this.input.value = this.drafts.get(channel) ?? '';
      this.log.replaceChildren();
      this.rows.clear();
      this.notice.textContent = '';
    }
    this.el.hidden = !channel;
    this.input.readOnly = !canSend;
    this.canSend = canSend;
    this.updateSendButton();
    if (!channel) return;
    if (hint && !this.pending) setText(this.notice, hint);
    else if (this.notice.textContent === 'This player is away.') this.notice.textContent = '';

    const visible = messages.slice(-MAX_VISIBLE_MESSAGES);
    this.empty.hidden = visible.length !== 0;
    this.log.hidden = !visible.length;
    const atEnd = changed || this.log.scrollHeight - this.log.scrollTop - this.log.clientHeight < 32;
    const active = new Set(visible.map(message => message.id));
    let logChanged = changed;
    for (const [id, row] of this.rows) {
      if (active.has(id)) continue;
      row.remove();
      this.rows.delete(id);
      logChanged = true;
    }
    for (const [index, message] of visible.entries()) {
      let row = this.rows.get(message.id);
      if (!row) {
        row = this.h('li', { class: message.mine ? 'nh-chat-mine' : '' },
          this.h('strong', { text: message.mine ? 'You' : message.name }), this.h('p', { text: message.text }));
        this.rows.set(message.id, row);
      }
      const before = this.log.children[index] ?? null;
      if (row !== before) {
        this.log.insertBefore(row, before);
        logChanged = true;
      }
    }
    if (logChanged && atEnd) this.log.scrollTop = this.log.scrollHeight;
  }

  async submit() {
    const channel = this.channel;
    const draft = this.input.value;
    const text = draft.trim();
    if (this.pending || !this.canSend || !text) return;
    this.pending = true;
    this.updateSendButton();
    this.notice.textContent = 'Sending…';
    let result;
    try {
      result = await this.send(channel, text);
    } catch {
      result = null;
    }
    this.pending = false;
    if (result?.ok) {
      if (this.channel === channel && this.input.value === draft) this.input.value = '';
      if (this.drafts.get(channel) === draft) this.drafts.delete(channel);
    }
    if (this.channel === channel) this.notice.textContent = result?.ok ? '' : result?.error || 'Message could not be sent.';
    this.updateSendButton();
  }
}

/** Direct messages and the current room's invited crew. Form elements stay mounted between updates. */
export class SocialView {
  constructor(h, redraw) {
    this.h = h;
    this.redraw = redraw;
    this.peer = null;
    this.dm = new ChatThread(h, { label: 'Direct message', sendLabel: 'Send message',
      send: (peer, text) => this.model.dm(peer, text) });
    this.peerSelect = h('select', { class: 'field', 'aria-label': 'Message player', onchange: () => {
      this.peer = this.peerSelect.value || null;
      this.redraw();
    } });
    this.messageEmpty = h('p', { class: 'nh-hint', text: 'Messages are available when other players join.' });
    this.messageChoice = h('label', { class: 'nh-social-field' }, 'Message player', this.peerSelect);
    this.messages = h('section', { class: 'nh-social-section', 'aria-label': 'Direct messages', hidden: true },
      this.messageChoice, this.messageEmpty, this.dm.el);

    this.crewName = h('input', { class: 'field', maxlength: 24, autocomplete: 'off', 'aria-label': 'Crew name', placeholder: 'Crew name',
      oninput: () => this.updateCrewButtons() });
    this.create = h('button', { class: 'btn small primary', type: 'submit', text: 'Create crew' });
    this.createForm = h('form', { class: 'nh-compose', onsubmit: (event) => {
      event.preventDefault();
      const draft = this.crewName.value;
      if (!draft.trim()) return;
      this.crewAction(() => this.model.createCrew(draft.trim()), '', () => {
        if (this.crewName.value === draft) this.crewName.value = '';
        if (!this.crew.hidden) this.crewHeading.focus({ preventScroll: true });
      });
    } }, this.crewName, this.create);
    this.crewIntro = h('p', { class: 'nh-hint', text: 'Create an invite-only crew for this session.' });
    this.crewHeading = h('h2', { class: 'nh-crew-name', tabindex: '-1' });
    this.members = h('ul', { class: 'nh-crew-members nh-list', 'aria-label': 'Crew members' });
    this.crewPeer = h('select', { class: 'field', 'aria-label': 'Crew invitee' });
    this.invite = h('button', { class: 'btn small', type: 'submit', text: 'Invite to crew' });
    this.crewInviteForm = h('form', { class: 'nh-compose', onsubmit: (event) => {
      event.preventDefault();
      if (this.crewPeer.value) this.crewAction(() => this.model.inviteCrew(this.crewPeer.value), 'Crew invitation sent.');
    } }, this.crewPeer, this.invite);
    this.leave = h('button', { class: 'btn small', type: 'button', text: 'Leave crew',
      onclick: () => this.crewAction(() => this.model.leaveCrew(), '', () => {
        if (!this.crew.hidden) this.crewName.focus({ preventScroll: true });
      }) });
    this.crewLog = new ChatThread(h, { label: 'Crew message', sendLabel: 'Send to crew', send: (id, text) =>
      this.model.crew?.id === id ? this.model.crewChat(text) : { ok: false, error: 'Open your current crew to send a message.' } });
    this.crewDetails = h('div', { class: 'nh-crew-details' }, this.crewHeading, this.members, this.crewInviteForm, this.crewLog.el, this.leave);
    this.crewInviteTitle = h('strong');
    this.crewInviteByline = h('p', { class: 'nh-hint' });
    this.crewAccept = h('button', { class: 'btn small primary', type: 'button', text: 'Join crew', 'aria-label': 'Accept crew invitation',
      onclick: () => this.crewAction(() => this.model.replyCrew(true), '', () => {
        if (!this.crew.hidden) this.crewHeading.focus({ preventScroll: true });
      }) });
    this.crewDecline = h('button', { class: 'btn small', type: 'button', text: 'Decline', 'aria-label': 'Decline crew invitation',
      onclick: () => this.crewAction(() => this.model.replyCrew(false), '', () => {
        if (!this.crew.hidden) this.crewName.focus({ preventScroll: true });
      }) });
    this.crewInvitation = h('div', { class: 'nh-crew-invite' }, this.crewInviteTitle, this.crewInviteByline,
      h('div', { class: 'nh-cardrow' }, this.crewAccept, this.crewDecline));
    this.crewNotice = h('p', { class: 'nh-social-notice', role: 'status' });
    this.crew = h('section', { class: 'nh-social-section', 'aria-label': 'Crew', hidden: true },
      this.crewInvitation, this.crewIntro, this.createForm, this.crewDetails, this.crewNotice);
  }

  messagePeer(id) {
    this.peer = id;
  }

  markOpen(channel, scope = channel) {
    const model = this.model;
    if (this.readModel === model && this.readScope === scope) return;
    const previous = this.readModel;
    this.readModel = model;
    this.readScope = scope;
    if (previous && previous !== model) previous.open(null);
    model?.open(channel);
  }

  update(model, tab, online) {
    this.model = model;
    this.online = online;
    this.messages.hidden = !model || tab !== 'messages';
    this.crew.hidden = !model || tab !== 'crew';
    if (!online) {
      this.markOpen(null);
      return;
    }
    if (!this.messages.hidden) {
      this.renderMessages();
      this.markOpen(this.peer);
    } else if (!this.crew.hidden) {
      this.renderCrew();
      this.markOpen(model.crew ? CREW_CHANNEL : null, model.crew?.id ?? null);
    } else this.markOpen(null);
  }

  renderMessages() {
    const model = this.model;
    const peers = new Map(model.players().filter(player => !player.me && player.connected && !player.blocked).map(player => [player.id, player]));
    for (const conversation of model.conversations()) {
      if (conversation.id !== CREW_CHANNEL) peers.set(conversation.id, { ...peers.get(conversation.id), ...conversation });
    }
    const options = [...peers].map(([id, peer]) => [id,
      peer.name + (peer.unread ? ' (' + peer.unread + ' unread)' : '') + (peer.connected ? '' : ' · Away')]);
    // Keep the selected thread stable even if someone else joins or sends a message.
    if (!peers.has(this.peer)) this.peer = options[0]?.[0] ?? null;
    selectOptions(this.h, this.peerSelect, options, this.peer ?? '');
    this.messageChoice.hidden = !options.length;
    this.messageEmpty.hidden = !!options.length;
    const ready = !!this.peer && peers.get(this.peer).connected;
    this.dm.update(this.peer, this.peer ? model.messages(this.peer) : [], ready && this.online,
      this.peer && this.online && !ready ? 'This player is away.' : '');
  }

  renderCrew() {
    const { crew, invitation } = this.model;
    const players = this.model.players();
    const byId = new Map(players.map(player => [player.id, player]));
    this.crewIntro.hidden = this.createForm.hidden = !!crew;
    this.crewDetails.hidden = !crew;
    this.crewInvitation.hidden = !invitation;
    if (invitation) {
      setText(this.crewInviteTitle, invitation.name);
      setText(this.crewInviteByline, (byId.get(invitation.from)?.name ?? 'A player') + ' invited you to join.');
    }
    if (crew) {
      setText(this.crewHeading, crew.name);
      const members = crew.members.map(id => (byId.get(id)?.name ?? 'Crew member') +
        (id === crew.leader ? ' · Leader' : '') + (byId.get(id)?.connected ? '' : ' · Away'));
      const membersKey = JSON.stringify(members);
      if (this.membersKey !== membersKey) {
        this.membersKey = membersKey;
        this.members.replaceChildren(...members.map(text => this.h('li', { text })));
      }
      const leader = byId.get(crew.leader)?.me;
      const eligible = leader ? players.filter(player => player.connected && !player.blocked && !crew.members.includes(player.id)) : [];
      const selected = eligible.find(player => player.id === this.crewPeer.value) ?? eligible[0];
      selectOptions(this.h, this.crewPeer, eligible.map(player => [player.id, player.name]), selected?.id ?? '');
      this.crewInviteForm.hidden = !selected;
    }
    this.crewLog.update(crew?.id ?? null, crew ? this.model.messages(CREW_CHANNEL) : [], this.online);
    this.updateCrewButtons();
  }

  updateCrewButtons() {
    const blocked = !this.online || this.crewPending;
    this.create.disabled = blocked || !this.crewName.value.trim();
    this.invite.disabled = blocked;
    this.leave.disabled = blocked;
    this.crewAccept.disabled = blocked;
    this.crewDecline.disabled = blocked;
  }

  async crewAction(action, confirmation, onSuccess) {
    if (this.crewPending || !this.online) return;
    this.crewPending = true;
    this.crewNotice.textContent = '';
    this.updateCrewButtons();
    let result;
    try {
      result = await action();
    } catch {
      result = null;
    }
    this.crewPending = false;
    this.crewNotice.textContent = result?.ok ? confirmation : result?.error || 'Crew request could not be completed.';
    this.redraw();
    if (result?.ok) onSuccess?.();
  }
}
