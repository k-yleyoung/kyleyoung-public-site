// Police HUD: five wanted stars (the heat meter grows two pips at runtime), the scanner radio feed,
// the search area and police units on the radar, and the BUSTED / WASTED endings. Adds to hud-roam.js
// at runtime: two extra pips, one feed element, one overlay, and the layer painted over the radar.

const STYLE = `
.pz-radio { position: absolute; left: 0; bottom: calc(100% + 10px); width: min(360px, 46vw);
  display: flex; flex-direction: column; gap: 4px; pointer-events: none; font: 600 12px/1.35 var(--sans, system-ui); }
.pz-radio p { margin: 0; padding: 5px 9px 5px 22px; border-radius: 5px; background: rgba(10, 13, 18, .82); color: #d9e6f2;
  border-left: 3px solid #5aa8ff; position: relative; transition: opacity .6s linear; }
.pz-radio p::before { content: ''; position: absolute; left: 8px; top: 50%; width: 7px; height: 7px; margin-top: -3.5px; border-radius: 50%; background: #ff4b3e; }
.pz-radio p.old { opacity: .55; }
.pz-radio p.gone { opacity: 0; }
.pz-outcome { position: absolute; inset: 0; display: grid; place-items: center; pointer-events: none; opacity: 0; transition: opacity .5s ease; }
.pz-outcome.on { opacity: 1; }
.pz-outcome b { font: 900 clamp(48px, 11vw, 124px)/1 var(--sans, Impact, system-ui); letter-spacing: .04em; text-transform: uppercase;
  color: #f4f4f0; -webkit-text-stroke: 3px #0b0b0c; paint-order: stroke fill; text-shadow: 0 6px 24px rgba(0,0,0,.55); transform: scale(1.06); transition: transform 2.4s ease-out; }
.pz-outcome.on b { transform: scale(1); }
.pz-outcome.wasted b { color: #c8282a; }
.pz-outcome small { display: block; margin-top: 14px; text-align: center; font: 700 15px/1.3 var(--sans, system-ui); color: #e9eef2; -webkit-text-stroke: 0; text-shadow: 0 2px 8px #000; }
body.touch .pz-radio { position: static; width: 100%; font-size: 10.5px; }
body.touch .pz-radio:empty, body.touch .pz-radio p:not(:last-child) { display: none; }
`;

export class PoliceHud {
  constructor(roam) {
    this.roam = roam;
    const hud = roam.hud;
    this.hud = hud;
    if (!document.getElementById('pz-style')) {
      const s = document.createElement('style');
      s.id = 'pz-style';
      s.textContent = STYLE;
      document.head.append(s);
    }
    // Two more stars on the heat meter.
    if (hud.pips && hud.heatMeter && hud.pips.length < 5) {
      while (hud.pips.length < 5) {
        const pip = document.createElement('span');
        pip.className = 'rh-pip';
        hud.heatMeter.append(pip);
        hud.pips.push(pip);
      }
      hud.heatMeter.setAttribute('aria-valuemax', '5');
      hud.heatMeter.setAttribute('aria-label', 'Wanted stars');
    }
    this.radio = document.createElement('div');
    this.radio.className = 'pz-radio';
    this.radio.setAttribute('aria-live', 'polite');
    this.outcomeBox = document.createElement('div');
    this.outcomeBox.className = 'pz-outcome';
    this.outcomeBox.setAttribute('role', 'status');
    this.outcomeText = document.createElement('b');
    this.outcomeNote = document.createElement('small');
    this.outcomeText.append(this.outcomeNote);
    this.outcomeBox.append(this.outcomeText);
    // The touch layout stacks navigation and messages at the upper left.
    // On desktop, keep the feed directly above the variable-height radar.
    if (roam.touch) hud.job.after(this.radio);
    else hud.mapBox.append(this.radio);
    hud.root.append(this.outcomeBox);
    this.shownLine = null;
    this.items = [];
    this.outcomeKind = null;
    this.filter = '';
    // The search area and the units, drawn over the finished radar.
    hud.radarLayer = { active: () => this.onRadar(), draw: (...args) => this.drawRadar(...args) };
  }

  update(chase) {
    const r = this.roam;
    // The feed: one new line at a time, older lines fade.
    const line = chase.lastLine;
    if (line && line !== this.shownLine) {
      this.shownLine = line;
      const p = document.createElement('p');
      p.textContent = line.text;
      this.radio.append(p);
      this.items.push({ el: p, t: r.time });
      while (this.items.length > 3) this.items.shift().el.remove();
    }
    for (const it of this.items) {
      const age = r.time - it.t;
      const stage = age > 9 ? 2 : age > 4 ? 1 : 0;
      if (it.stage === stage) continue;
      it.stage = stage;
      it.el.classList.toggle('old', stage > 0);
      it.el.classList.toggle('gone', stage > 1);
    }
    if (this.items.length && r.time - this.items[0].t > 10) this.items.shift().el.remove();
    this.outcome(chase.outcome);
  }

  /** BUSTED / WASTED over the fade, with the screen drained of colour. */
  outcome(o) {
    const r = this.roam;
    const kind = o && o.t > 0.5 ? o.kind : null;
    if (kind !== this.outcomeKind) {
      this.outcomeKind = kind;
      this.outcomeBox.classList.toggle('on', !!kind);
      this.outcomeBox.classList.toggle('wasted', kind === 'wasted');
      this.outcomeText.firstChild?.nodeType === 3 && this.outcomeText.firstChild.remove();
      if (kind) {
        this.outcomeText.prepend(document.createTextNode(kind === 'busted' ? 'Busted' : 'Wasted'));
        this.outcomeNote.textContent = kind === 'busted' ? 'Weapons confiscated · released from the Chillicothe Police Department'
          : 'Taken to Hedrick Medical Center';
      }
      if (this.hud.fadeText) this.hud.fadeText.style.visibility = kind ? 'hidden' : '';
      // The scanner feed stacks up from the radar and ran over the subtitle: it waits until the screen clears.
      this.radio.style.visibility = kind ? 'hidden' : '';
    }
    // The picture turns grey as the word lands: on the WebGL canvas and, with the hybrid renderer, on the WebGPU
    // canvas laid over it (city-lighting.js), which is the one on screen. One change, not one a frame: a filter
    // that keeps changing over the 3D view is worked out again for every frame.
    const canvas = r.renderer?.domElement;
    const post = r.lighting?.canvas;
    const filter = kind ? 'grayscale(1) contrast(1.12)' : '';
    if (canvas && (filter !== this.filter || post !== this.post)) {
      if (this.post && this.post !== post) this.post.style.filter = '';
      this.filter = filter;
      this.post = post ?? null;
      canvas.style.filter = filter;
      if (post?.style) post.style.filter = filter;
    }
  }

  onRadar() {
    const chase = this.roam.chase;
    return !!chase && (chase.stars > 0 || !!chase.heli || !!chase.remote?.by.size);
  }

  /** `box` is the radar's size: W by H CSS pixels, and px, py device pixels for each. */
  drawRadar(g, { W, H, px, py }, x, z, yaw, radius) {
    const chase = this.roam.chase;
    const k = Math.min(W, H) / 2 / radius, reach = Math.hypot(W, H) / 2 + 5;
    g.save();
    g.setTransform(px, 0, 0, py, 0, 0);
    g.beginPath();
    g.rect(3, 3, W - 6, H - 6);
    g.clip();
    g.translate(W / 2, H / 2);
    g.rotate(-yaw);
    const sa = chase.search;
    const seen = !!this.roam.seenByPolice || chase.heliSees;
    if (sa.active && chase.stars > 0 && !seen) {
      g.beginPath();
      g.arc((sa.x - x) * k, (sa.z - z) * k, sa.r * k, 0, Math.PI * 2);
      g.fillStyle = 'rgba(255, 70, 60, 0.16)';
      g.fill();
      g.lineWidth = 1.5;
      g.strokeStyle = 'rgba(255, 110, 100, 0.75)';
      g.stroke();
    }
    const t = this.roam.time;
    for (const u of this.roam.systems?.police?.units ?? []) {
      const v = u.vehicle;
      const dx = (v.x - x) * k, dz = (v.z - z) * k;
      if (Math.hypot(dx, dz) > reach) continue; // turned with the camera, the corners reach farther than the sides
      g.beginPath();
      g.arc(dx, dz, 3.2, 0, Math.PI * 2);
      g.fillStyle = u.siren ? ((Math.floor(t * 4 + v.x) & 1) ? '#ff4b3e' : '#4b8dff') : '#7d8aa0';
      g.fill();
    }
    for (const h of chase.helicopters?.() ?? (chase.heli ? [chase.heli] : [])) {
      const dx = (h.x - x) * k, dz = (h.z - z) * k;
      g.beginPath();
      g.arc(dx, dz, 4.5, 0, Math.PI * 2);
      g.strokeStyle = h === chase.heli ? '#ffffff' : '#b9c4d6';
      g.lineWidth = 1.5;
      g.stroke();
    }
    g.restore();
  }
}
