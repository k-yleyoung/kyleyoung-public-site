import { h } from './hud-roam.js';
import {
  CHAPTERS,
  CUTS,
  DIALOGUE,
  DIAL,
  EDITION_END,
  RIDER_CHAPTERS,
  TAPE_CHAPTERS,
  TAPE_TITLE,
  canTuneRadio,
  chapterDialogue,
  hasChapter,
  matchesTake,
} from './town-tape.js';
import { PROGRAMS, trackUrl } from './town-radio.js';
import { RIDERS, giftOpen } from './street-riders.js';
import { stationRoom, venueKey } from './town-stations.js';

const button = (text, onclick, disabled = false, primary = false) =>
  h('button', { type: 'button', class: 'btn' + (primary ? ' primary' : ''), text, disabled, onclick });
const row = (...children) => h('div', { class: 'town-actions' }, ...children);
const line = (text) => h('p', { text });
const status = (text) => h('p', { class: 'tg-status', role: 'status', text });
const contactName = 'June Avery';
const contactLook = [2, 5, 1, 3];

export class TapeView {
  constructor(town) {
    this.town = town;
  }
  get state() {
    return this.town.state;
  }
  dispose() {
    this.cleanup?.();
    this.cleanup = null;
  }
  get available() {
    return ['resale', 'drivein', 'lanes', 'pizza', 'caseys', 'cinema'].every(
      (key) => this.town.doors[key]
    );
  }
  journal(content) {
    const t = this.town,
      tape = this.state.tape,
      active = this.state.active;
    const current = TAPE_CHAPTERS[tape.chapter];
    content.push(
      h('h2', { text: TAPE_TITLE }),
      line(
        'June Avery is piecing together a radio show from sounds along Washington Street. Your recording decides what goes on the air.'
      )
    );
    TAPE_CHAPTERS.forEach((id, index) => {
      const chapter = CHAPTERS[id],
        here = active?.id === id;
      const label =
        index < tape.chapter
          ? 'Completed'
          : index > tape.chapter
            ? 'Locked'
            : here
              ? 'Abandon chapter'
              : 'Start chapter';
      const desc = here
        ? t.task[2]
        : index > tape.chapter
          ? 'Opens after ' + CHAPTERS[TAPE_CHAPTERS[index - 1]].name + '.'
          : chapter.intro;
      const control = button(
        label,
        async () => {
          if (here) {
            await t.update({ type: 'job-cancel', id, run: active.run });
            if (t.panel?.isConnected) t.guide();
          } else await this.start(id);
        },
        id !== current || (!here && (!!active || !!t.r.teeFavor?.active)),
        !active && id === current
      );
      content.push(
        h(
          'article',
          { class: 'town-row' },
          h(
            'div',
            {},
            h('strong', { text: index + 1 + '. ' + chapter.name + ' · $' + chapter.pay }),
            line(desc)
          ),
          control
        )
      );
    });
    // Chapters that riders bring, once they trust you.
    for (const id of RIDER_CHAPTERS) {
      const chapter = CHAPTERS[id], rider = RIDERS[chapter.rider], here = active?.id === id, done = tape.extras.includes(id);
      const trust = this.state.streetJobs.riders[chapter.rider]?.trust ?? 0, open = giftOpen(this.state.streetJobs.riders, chapter.rider);
      content.push(h('article', { class: 'town-row' },
        h('div', {}, h('strong', { text: rider.name + ' · ' + chapter.name + ' · $' + chapter.pay }),
          line(here ? t.task[2] : open || done ? chapter.intro : 'Opens when ' + rider.name + ' trusts you: ' + trust + ' of ' + rider.need + '. Drive ' + rider.name + ' from Menu → Street jobs.')),
        button(done ? 'Completed' : here ? 'Abandon chapter' : open ? 'Start chapter' : 'Locked', async () => {
          if (here) {
            await t.update({ type: 'job-cancel', id, run: active.run });
            if (t.panel?.isConnected) t.guide();
          } else await this.start(id);
        }, done || !open || (!here && (!!active || !!t.r.teeFavor?.active)), !active && open && !done)));
    }
    if (tape.side) content.push(line('This edition · ' + CUTS[tape.side].title));
    if (tape.aired.length)
      content.push(line('On your car radio · ' + tape.aired.map((id) => CUTS[id].title).join(' and ')));
    if (tape.chapter >= EDITION_END) {
      content.push(
        button(
          'Record another edition',
          () => this.start('fieldRecording', true),
          !!active || !!t.r.teeFavor?.active
        )
      );
    }
  }
  async start(id, newEdition = false, atCounter = false) {
    const t = this.town;
    const result = await t.update(
      { type: newEdition ? 'new-edition' : 'job-start', id },
      () => !t.r.teeFavor?.active
    );
    if (result.status !== 'started') {
      if (t.panel?.isConnected) t.guide();
      return;
    }
    t.waypoint = null;
    t.close();
    t.hud.toast(CHAPTERS[id].name + ' started', 'good');
    if (atCounter && t.r.inside) this.use(t.task[1]);
  }
  contact(inside) {
    const t = this.town,
      a = this.state.active;
    const step = a
      ? hasChapter(a.id)
        ? t.task
        : null
      : CHAPTERS[TAPE_CHAPTERS[this.state.tape.chapter]]?.steps[0];
    if (!step || !Object.hasOwn(DIALOGUE, step[1]) || venueKey(inside.b) !== step[0]) return null;
    const station = inside.stations.find((s) => s.id === step[1]);
    if (!station) return null;
    if (!station.contact) {
      for (let i = 0; i < 12; i++) {
        const angle = (i * Math.PI) / 6,
          x = station.x + Math.sin(angle) * 1.06,
          z = station.z + Math.cos(angle) * 1.06;
        if (stationRoom(inside.layout, x, z) === station.room && !inside.env.blocked(x, z, 0.39)) {
          station.contact = { x, z };
          break;
        }
      }
    }
    if (!station.contact) return null;
    const { x, z } = station.contact,
      player = t.r.avatar;
    return {
      x,
      y: 0,
      z,
      heading: Math.atan2(player.x - x, z - player.z),
      anim: 'idle',
      t: t.r.time,
      look: contactLook,
    };
  }
  use(key) {
    const t = this.town,
      venue = venueKey(t.r.inside?.b),
      active = this.state.active;
    const step = t.task;
    const ticket =
      active && hasChapter(active.id) && step?.[0] === venue && step[1] === key ? { ...active } : null;
    if (key === 'receiver') {
      this.tuner(ticket);
      return true;
    }
    if (key === 'take') {
      this.recorder(venue === 'lanes' ? 'pins' : 'supper', ticket);
      return true;
    }
    if (key === 'air') {
      this.listeningDesk(ticket);
      return true;
    }
    if (!Object.hasOwn(DIALOGUE, key)) return false;
    if (!ticket) {
      const next = TAPE_CHAPTERS[this.state.tape.chapter],
        first = CHAPTERS[next]?.steps[0];
      if (!active && first?.[0] === venue && first[1] === key) {
        t.show(
          contactName,
          [
            line(CHAPTERS[next].intro),
            row(
              button(
                'Start ' + CHAPTERS[next].name,
                () => this.start(next, false, true),
                !!t.r.teeFavor?.active,
                true
              ),
              button('Leave', () => t.close())
            ),
          ],
          TAPE_TITLE
        );
      } else {
        const notes = {
          producer: 'Collectible records and old receivers fill the two shop rooms.',
          'choose-side': 'The order bell and the shake mixers share the carhop counter.',
          handoff: 'Boxed orders wait on the carryout shelf beside the pizza kitchen.',
          master: 'Coffee urns and a hot pizza case line the market kitchen.',
        };
        t.show(
          {
            producer: 'Trader Jon’s',
            'choose-side': 'Hicks Hometown Drive-In',
            handoff: 'Domino’s',
            master: 'Casey’s General Store',
          }[key],
          [
            line(notes[key]),
            row(
              button('Story journal', () => {
                t.guidePage = 'story';
                t.guide();
              }),
              button('Leave', () => t.close())
            ),
          ]
        );
      }
      return true;
    }
    const content = [line(chapterDialogue(ticket.id, ticket.stage, key))];
    if (key === 'choose-side') {
      content.push(
        row(
          ...Object.entries(CUTS).map(([id, cut]) =>
            button(cut.title, () => this.submit(ticket, 'tape-choose', { side: id }))
          )
        )
      );
    } else {
      const action = {
        producer: ticket.id === 'deadAir' ? 'Take the cue card' : ticket.id === 'sisterTape' ? 'Play the tape' : ticket.stage ? 'Hand over the reel' : 'Take the recorder',
        handoff: 'Hand over the reel',
        master: 'Collect the master',
      };
      if (key !== 'producer' && ticket.id !== 'hotReel') content.push(line('Tape label · ' + CUTS[this.state.tape.side].title));
      content.push(button(action[key], () => this.submit(ticket, 'job-step'), false, true));
    }
    content.push(button('Leave', () => t.close()));
    t.show(contactName, content, CHAPTERS[ticket.id].name);
    return true;
  }
  async submit(ticket, type, payload = {}) {
    const t = this.town,
      panel = t.panel;
    const result = await t.advance(type, payload, ticket);
    if (panel === t.panel && panel?.isConnected && result && result.status !== 'unavailable') t.close();
  }
  tuner(ticket) {
    const t = this.town;
    let frequency = DIAL.start;
    const readout = h('output', { class: 'tape-frequency' });
    const meter = h('meter', { min: 0, max: 100, 'aria-label': 'Signal strength' });
    const slider = h('input', {
      type: 'range',
      min: DIAL.min,
      max: DIAL.max,
      step: 1,
      value: frequency,
      'aria-label': 'Receiver frequency',
    });
    const message = status('The penciled cue card reads 90.1 FM.');
    const select = () => {
      if (frequency !== DIAL.target) {
        message.textContent = 'Static. Fine-tune the dial to the cue card.';
        return;
      }
      if (ticket) void this.submit(ticket, 'tape-tune', { frequency });
      else message.textContent = 'Cue received. The opening tone is clear.';
    };
    const update = (value, audition = true) => {
      frequency = Math.max(DIAL.min, Math.min(DIAL.max, value));
      slider.value = frequency;
      slider.setAttribute('aria-valuetext', (frequency / 10).toFixed(1) + ' FM');
      readout.textContent = slider.getAttribute('aria-valuetext');
      meter.value = Math.max(0, 100 - 9 * Math.abs(frequency - DIAL.target));
      if (audition) {
        if (frequency === DIAL.target) t.r.game.sound?.tone(659, 0.22, { gain: 0.15 });
        else
          t.r.game.sound?.noise(0.07, {
            freq: 880 + meter.value * 9,
            gain: 0.1 * (1 - meter.value / 125),
          });
      }
      message.textContent =
        frequency === DIAL.target
          ? 'Clear signal. The cue tone is steady.'
          : 'The penciled cue card reads 90.1 FM.';
    };
    slider.addEventListener('input', () => update(Number(slider.value)));
    update(frequency, false);
    t.show(
      'Tabletop receiver',
      [
        h('div', { class: 'tape-tuner' }, readout, h('div', { class: 'tape-scale' }, slider), meter),
        message,
        row(
          button('Tune down', () => update(frequency - 1)),
          button('Tune up', () => update(frequency + 1)),
          button('Capture cue', select, false, true)
        ),
        button('Step away', () => t.close()),
      ],
      ticket ? 'Dead Air · Trader Jon’s' : 'Trader Jon’s'
    );
  }
  recorder(side, ticket) {
    const t = this.town,
      cut = CUTS[side],
      timers = [];
    let take = [],
      reference = false;
    const message = status('Listen to the reference, then tap the four sounds in order.');
    const display = h('div', { class: 'tape-steps', 'aria-label': 'Recorded sounds' });
    const redraw = () =>
      display.replaceChildren(
        ...cut.pattern.map((_, i) => h('span', { text: take[i] == null ? '—' : cut.pads[take[i]] }))
      );
    const tone = (i) =>
      t.r.game.sound?.tone(440 * 2 ** ((cut.notes[i] - 69) / 12), 0.16, {
        type: i === 2 ? 'triangle' : 'sine',
        gain: 0.16,
      });
    const pads = cut.pads.map((name, i) =>
      button(name, () => {
        if (reference || take.length >= cut.pattern.length) return;
        take.push(i);
        tone(i);
        redraw();
        if (take.length === cut.pattern.length) {
          const ok = matchesTake(side, take);
          message.textContent = ok
            ? 'Clean take. The reel is ready.'
            : 'The pattern differs. Clear the take and try again.';
          keep.disabled = !ok;
        }
      })
    );
    const keep = button(
      'Keep take',
      () => (ticket ? this.submit(ticket, 'tape-record', { take: [...take] }) : t.close()),
      true,
      true
    );
    const clear = button('Clear take', () => {
      take = [];
      keep.disabled = true;
      redraw();
      message.textContent = 'Recorder ready.';
    });
    const play = button('Play reference', () => {
      if (reference) return;
      reference = true;
      play.disabled = true;
      clear.disabled = true;
      pads.forEach((p) => (p.disabled = true));
      cut.pattern.forEach((n, i) => {
        timers.push(
          setTimeout(() => {
            tone(n);
            pads.forEach((p, k) => p.classList.toggle('tape-lit', k === n));
            message.textContent = 'Beat ' + (i + 1) + ' · ' + cut.pads[n];
          }, i * 520)
        );
      });
      timers.push(
        setTimeout(() => {
          reference = false;
          play.disabled = false;
          clear.disabled = false;
          pads.forEach((p) => {
            p.disabled = false;
            p.classList.remove('tape-lit');
          });
          message.textContent = 'Your turn. Tap the four sounds in order.';
        }, cut.pattern.length * 520)
      );
    });
    redraw();
    t.show(
      cut.title,
      [
        line(cut.cue),
        display,
        message,
        row(...pads),
        row(play, clear, keep),
        h(
          'details',
          {},
          h('summary', { text: 'Read the cue sheet' }),
          line(cut.pattern.map((i) => cut.pads[i]).join(' · '))
        ),
        button('Put recorder down', () => t.close()),
      ],
      cut.place + ' · Field recorder'
    );
    this.cleanup = () => timers.forEach(clearTimeout);
  }
  listeningDesk(ticket) {
    const t = this.town,
      tape = this.state.tape;
    if (!ticket) {
      const options = tape.aired.map((id) => button(CUTS[id].title, () => this.broadcast(id, null)));
      t.show(
        'Listening deck',
        [
          line(
            options.length
              ? 'Choose a finished master to hear it again.'
              : 'June’s finished editions can be heard here after their first broadcast.'
          ),
          row(
            ...options,
            button('Story journal', () => {
              t.guidePage = 'story';
              t.guide();
            })
          ),
          button('Leave deck', () => t.close()),
        ],
        'Grand 6'
      );
      return;
    }
    this.broadcast(tape.side, ticket);
  }
  broadcast(side, ticket) {
    const t = this.town,
      cut = CUTS[side];
    const audio = new Audio(trackUrl(side));
    audio.preload = 'metadata';
    audio.volume = 0.46;
    const sound = t.r.game.sound;
    if (sound?.attachMedia) sound.attachMedia(audio); // audio.js: muted with the game's sound switch
    else audio.muted = !sound?.enabled;
    audio.hidden = true;
    audio.setAttribute('aria-label', cut.title + ' master');
    const keys = new AbortController(),
      opts = { signal: keys.signal };
    const message = status('Master loaded · ' + cut.title);
    const progress = h('progress', { max: 1, value: 0, 'aria-label': 'Broadcast playback' });
    const elapsed = h('output', { class: 'tape-clock', text: '0:00' });
    const face = h(
      'div',
      { class: 'tape-deck' },
      h('i', { 'aria-hidden': 'true' }),
      h('span', { text: side === 'supper' ? 'Side A · Master' : 'Side B · Master' }),
      h('i', { 'aria-hidden': 'true' })
    );
    const play = button(
      'Start broadcast',
      () => {
        if (!audio.paused) {
          audio.pause();
          return;
        }
        if (audio.ended) audio.currentTime = 0;
        void audio.play().catch(() => {
          message.textContent = 'Playback could not start. Select Start broadcast to retry.';
        });
      },
      false,
      true
    );
    const mute = button(audio.muted ? 'Enable sound' : 'Mute sound', () => {
      audio.muted = !audio.muted;
      mute.textContent = audio.muted ? 'Enable sound' : 'Mute sound';
    });
    const leave = button('Leave deck', () => t.close());
    const sync = () => {
      const playing = !audio.paused && !audio.ended;
      face.classList.toggle('on-air', playing);
      play.textContent = playing
        ? 'Pause broadcast'
        : audio.ended
          ? 'Replay master'
          : audio.currentTime > 0
            ? 'Resume broadcast'
            : 'Start broadcast';
      if (playing) message.textContent = 'On air · ' + cut.title;
    };
    audio.addEventListener('playing', sync, opts);
    audio.addEventListener('pause', sync, opts);
    audio.addEventListener(
      'timeupdate',
      () => {
        const seconds = Math.floor(audio.currentTime);
        elapsed.textContent = Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
        progress.value = audio.duration > 0 ? Math.min(1, audio.currentTime / audio.duration) : 0;
      },
      opts
    );
    audio.addEventListener(
      'ended',
      async () => {
        sync();
        message.textContent = contactName + ' · “' + cut.signoff + '”';
        if (!ticket) return;
        const result = await t.advance('tape-air', {}, ticket);
        if (result?.status === 'completed' && message.isConnected)
          message.textContent += ' ' + cut.title + ' is now on your car radio.';
      },
      opts
    );
    audio.addEventListener(
      'error',
      () => {
        message.textContent = 'The master could not load. Reopen the deck to retry.';
      },
      opts
    );
    document.addEventListener(
      'visibilitychange',
      () => {
        if (document.hidden) audio.pause();
      },
      opts
    );
    t.show(
      cut.title,
      [audio, face, row(progress, elapsed), message, row(play, mute, leave)],
      'Grand 6 · Listening deck'
    );
    this.cleanup = () => {
      keys.abort();
      sound?.detachMedia?.(audio);
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
    };
  }
  /** Tune the car radio and say what is on. */
  async tune(id) {
    const t = this.town;
    t.r.game.sound?.unlock?.();
    const result = await t.update({ type: 'radio', id }, () => !!t.radioCar());
    if (result.status !== 'tuned') return false;
    t.radio.retry();
    if (id !== 'off') t.radio.live.hiss();
    if (t.panel) t.close();
    t.radio.sync(id, true);
    t.hud.showNotice(id === 'off' ? 'Car radio off' : t.radio.announce() ?? `${PROGRAMS[id].name} · “${PROGRAMS[id].title}”`, 3);
    return true;
  }
  /** One station up or down the dial without taking the eyes off the road; 'off' is one of the stops. */
  async tuneStep(d) {
    if (this.tuning) return;
    const { tape, radio } = this.state, dial = ['off', ...Object.keys(PROGRAMS).filter((id) => canTuneRadio(id, tape))];
    this.tuning = true;
    try { await this.tune(dial[(dial.indexOf(radio) + d + dial.length) % dial.length]); } finally { this.tuning = false; }
  }
  /** A new song: its name for a moment, when nothing more important is being said. */
  nowPlaying() {
    const { hud, radio, r } = this.town;
    if (!hud.notice.hidden) return;
    const line = radio.announce();
    if (!line) return;
    const how = this.toldHow || r.device === 'touch' ? '' : r.device === 'pad' ? ' · D-pad left and right change station' : ' · [ and ] change station';
    this.toldHow = true;
    hud.showNotice(line + how, how ? 6 : 4);
  }
  radioMenu() {
    const t = this.town;
    if (!t.radioCar()) return;
    t.radio.pause();
    const state = this.state;
    const choose = (id) => this.tune(id);
    // Station badges sit around a dark ring, the focused station owns the
    // cyan-ringed centre badge, and the tuned station is marked in the ring.
    const stations = [
      { id: 'off', name: 'Radio Off', title: 'Radio Off', detail: 'Radio Off · Silence the car radio.', badge: 'OFF', mark: 'SILENT' },
      ...Object.entries(PROGRAMS).map(([id, s]) => ({
        id, name: s.name, title: s.band ? s.name : s.title, // a live station's song changes, its name does not
        detail: s.band ? `“${s.title}” by ${s.band}` : `${s.name} · ${s.detail}`,
        badge: s.badge ?? (id === 'county' ? 'CL' : id === 'supper' ? 'TT·A' : 'TT·B'),
        mark: s.dial ?? (id === 'county' ? '96.5' : id === 'supper' ? 'SIDE A' : 'SIDE B'),
      })),
    ].map((s) => ({ ...s, allowed: canTuneRadio(s.id, state.tape) }));
    let preview = stations.find((s) => s.id === state.radio) ?? stations[0];
    const touch = document.body.classList.contains('touch'), pad = t.r.device === 'pad';
    const centre = h('div', { class: 'gta-radio-centre', 'aria-live': 'polite' });
    const badges = new Map();
    const paintCentre = () => {
      centre.replaceChildren(
        h('div', { class: 'gta-radio-bigbadge', 'aria-hidden': 'true' }, h('b', { text: preview.badge }), h('small', { text: preview.mark })),
        h('strong', { text: preview.title }),
        h('span', { text: preview.allowed ? preview.detail : `${preview.name} · Locked — record The Washington Street Tape to unlock.` }),
        h('em', { text: state.radio === preview.id ? 'Tuned' : !preview.allowed ? 'Locked' : touch ? 'Tap to tune in' : pad ? 'Press A to tune in' : 'Click or press Enter to tune in' }));
      for (const [id, b] of badges) {
        b.classList.toggle('preview', id === preview.id);
        b.classList.toggle('tuned', id === state.radio);
      }
    };
    const many = stations.length > 6, reach = many ? 40 : 33; // more stations: smaller badges on a wider ring
    const stage = h('div', { class: `gta-radio-stage${many ? ' many' : ''}` });
    stations.forEach((s, i) => {
      const a = ((i / stations.length) * 360 * Math.PI) / 180;
      const b = h('button', {
        type: 'button',
        class: `gta-station${s.allowed ? '' : ' locked'}${s.id === state.radio ? ' tuned' : ''}`,
        style: `--x:${(50 + Math.sin(a) * reach).toFixed(2)}%;--y:${(50 - Math.cos(a) * reach).toFixed(2)}%`,
        'data-station': s.id,
        'aria-label': `${s.allowed ? '' : 'Locked: '}${s.name}${s.title === s.name ? '' : ' — ' + s.title}`,
        'aria-disabled': String(!s.allowed), 'aria-pressed': String(s.id === state.radio),
        onclick: () => { if (s.allowed) choose(s.id); },
        onpointerenter: () => { preview = s; paintCentre(); },
        onfocus: () => { preview = s; paintCentre(); },
      }, h('span', { class: 'gta-station-badge', 'aria-hidden': 'true' }, h('b', { text: s.badge }), h('small', { text: s.mark })),
      h('span', { class: 'gta-station-name', text: s.name }),
      s.allowed ? null : h('span', { class: 'gta-station-lock', text: 'Locked' }));
      badges.set(s.id, b);
      stage.append(b);
    });
    stage.append(centre);
    paintCentre();
    const wheel = h('section', { class: 'gta-radio', role: 'dialog', 'aria-label': 'Car radio wheel' },
      h('header', { class: 'gta-radio-head' },
        h('p', { text: 'Washington Street · Car radio' }),
        h('h1', { text: 'Radio wheel' })),
      stage,
      t.radio.blocked ? h('p', { class: 'gta-radio-status', role: 'status', text: 'Playback stopped. Tune the station again to retry.' }) : null,
      h('div', { class: 'gta-radio-foot' },
        h('button', { type: 'button', class: 'btn', text: 'Radio off', onclick: () => choose('off') }),
        h('button', { type: 'button', class: 'btn primary', text: 'Back to driving', onclick: () => t.close() }),
        touch ? null : h('span', { class: 'gta-radio-keys' }, h('kbd', { text: pad ? 'B' : 'Esc' }), 'Back')));
    t.clearPreview();
    t.tapeView.dispose();
    t.modal();
    t.panel = wheel;
    t.hud.open(wheel);
    badges.get(preview.id).focus({ preventScroll: true });
  }
}
