// Gunfights inside an interior. roam.js keeps one InteriorFray per visit (inside.fray). It:
// - listens for the gunfire combat-play.js reports from inside ('fire' with `interior` set) and
//   resolves each pellet in 3D against the room's walls, lintels, counters, shelves and people
//   (interior-combat.js), so nothing passes through a wall or over a counter it should not; the
//   gunfire effects follow the corrected paths, and the impact, the breakage (glass cases, cooler
//   doors, screens, bottles, shelf stock, light fixtures) and a muzzle flash that lights the room
//   are drawn here (interior-fx.js), with blood from hit-effects.js;
// - resolves punches thrown inside;
// - runs the reactions of everyone in the room (interior-panic.js): shop visitors, a clerk and a
//   few customers in ordinary shops and offices (interior-occupants.js), the club's guests, staff
//   and stage performers, and the rink's skaters; screams, the club's music stopping, a clerk
//   handing over the till (the register robbery), 911 calls and heat through roam.reportHeat;
// - frames an over-the-shoulder camera while aiming indoors;
// - shares each shot and blow with the other players (interior-wire.js, live 'in-fire' and 'in-blow'
//   events): anyone on the same floor of the building sees it land and its people react; anyone
//   outside close by hears the shots; and where the player stands and what they hold ('in-pos'), so
//   the others there see them (interior-guests.js draws the other players inside);
// - lets players fight each other inside: shots and swings strike the other players drawn here and
//   are reported as claims that the struck player's client checks (interior-pvp.js) before the
//   damage (roam.receiveIndoorHit); a player killed inside goes down there and respawns as anywhere,
//   and the heat is the attacker's alone.
// Children are never hit, and no one marked protected (a golfer in a round, anyone at a school) can be hurt.
import * as THREE from 'three';
import * as combat from './combat.js';
import * as rc from './roam-combat.js';
import * as gore from './hit-effects.js';
import * as wanted from './wanted.js';
import { castInterior, personAlong, aimPoint, assistTarget, bodyPart, clearLine, interiorFire, interiorSolids, capInterior } from './interior-combat.js';
import { newCrowd, newPerson, joinCrowd, crowdShot, crowdHit, crowdStep } from './interior-panic.js';
import { frightPose } from './interior-poses.js';
import { genericOccupants } from './interior-occupants.js';
import { InteriorFx } from './interior-fx.js';
import { packIndoorShot, readIndoorShot, packIndoorBlow, readIndoorBlow, packIndoorPresence, readIndoorPresence, muffledGain,
  buildingKey, floorKey, IN_FIRE, IN_BLOW, IN_POS } from './interior-wire.js';
import { InteriorGuests, hearPresence, hearShot, hearBlow } from './interior-guests.js';
import { acceptIndoorShot, acceptIndoorBlow } from './interior-pvp.js';
import { ClubPeople } from './interior-club-people.js';

const SHOULDER = 0.22; // the right shoulder, where the gun arm starts
const SHARE_GAP = 0.16; // seconds between shots reported to other players
const PRESENCE_GAP = 0.25; // seconds between position reports while moving (the relay allows ten events a second)
const PRESENCE_IDLE = 1; // and while standing still
const AIM_CAM = Object.freeze({ back: 1.75, side: 0.44, height: 1.62, fov: 58, portraitFov: 70, centre: 1.175, scale: 1.6 });
const NONE = Object.freeze([]);
const _d = new THREE.Vector3();
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const wrap = (a) => a - Math.PI * 2 * Math.floor((a + Math.PI) / (Math.PI * 2));
const PED_HEALTH = Number.isFinite(rc.PED_HEALTH) ? rc.PED_HEALTH : 60;
const GOODS_BOOKS = /book|library|catalog|brochure|record/;

function unit(v) {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  v[0] /= l; v[1] /= l; v[2] /= l;
  return v;
}

export class InteriorFray {
  /**
   * @param {object} r the Roam controller
   * @param {object} inside roam.inside
   */
  constructor(r, inside) {
    this.r = r;
    this.inside = inside;
    this.dead = false;
    this.off = typeof r.on === 'function' ? r.on('fire', (e) => this.onFire(e)) : null;
    this.lastBlow = r.arms?.brawl?.landed ?? null;
    this.aimCam = false;
    this.camDist = AIM_CAM.back;
    this.build();
  }

  /** Per-floor state: rebuilt when the interior's group changes (stairs). */
  build() {
    const { layout, env, group } = this.inside;
    this.layout = layout;
    this.env = env;
    this.group = group;
    this.crowd = newCrowd(layout);
    this.byId = new Map();
    this.views = new Map();
    this.generic = null;
    this.hits = new Map();
    this.damage = new Map();
    this.visitorsWrapped = null;
    this.rinkWrapped = null;
    this.called = false;
    this.firstAlarm = -1;
    this.music = 1;
    this.fx = new InteriorFx(group, { floorAt: env.floorAt, height: layout.height ?? 3, particles: () => this.r.combatFx?.indoors ?? null });
    this.gore = typeof gore.HitEffects === 'function'
      ? new gore.HitEffects(group, (x, z) => env.floorAt(x, z), { people: this.r.interiorPeople, cast: (ro, rd, max) => castInterior(layout, ro, rd, max),
        walkers: () => this.crowd?.people, player: () => this.r.avatar }) : null; // blood on walls, counters and glass; wounds; prints (hit-effects.js)
    const player = { x: 0, z: 0, armed: false, aimYaw: null, atTill: false };
    this.threats = [player];
    this.targets = []; // the room's people and the other players drawn here: what a round or a swing can strike
    this.ctx = { dt: 0, rng: Math.random, layout, blocked: env.blocked, player, sees: (q) => this.sees(q), threats: this.threats,
      seesFrom: (q, T) => this.seesFrom(q, T), fieldBudget: 2500 };
    this.club = layout.nightclub ? this.setupClub() : null;
    this.guests = new InteriorGuests(this.r, group);
    this.closeRoom();
  }

  /**
   * Rooms drawn as a cutaway (walls 2.6 m, no ceiling, for the overhead view) get a plain ceiling
   * on their walls while the camera is down among them, and bullets meet it; rooms whose public
   * ceiling sits on the walls are closed there too. Rooms with their own tall ceiling keep it.
   */
  closeRoom() {
    const { layout, group, inside } = this;
    this.lid = null;
    const wallTop = interiorSolids(layout).wallHeight;
    let low = false, own = !!inside.ceiling || inside.b?.venue === 'supercenter';
    group.traverse((o) => {
      if (o.name === 'Public room ceilings and lights') low = true;
      else if (/ceiling|roof/i.test(o.name ?? '')) own = true;
    });
    if (own && !low) return;
    capInterior(layout, wallTop);
    if (low) return;
    const [W, D] = layout.size ?? [8, 8];
    // Flat and matte: the cutaway rooms' lights sit at wall height and would glare on a lit plane.
    const lid = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshBasicMaterial({ color: 0xb4afa5 }));
    lid.name = 'Interior combat ceiling';
    lid.rotation.x = Math.PI / 2; // facing down into the room
    lid.position.y = wallTop;
    lid.visible = false;
    lid.matrixAutoUpdate = false;
    lid.updateMatrix();
    group.add(lid);
    this.lid = lid;
  }

  // ---------- who is here ----------

  join(q, ringPose = true) {
    if (ringPose) q.ringPose = frightPose(q);
    joinCrowd(this.crowd, q);
    this.byId.set(q.id, q);
    return q;
  }

  /** A clerk and customers for ordinary shops, offices and workshops (none where others draw people). */
  ensureOccupants() {
    if (this.generic) return;
    const inside = this.inside;
    const list = inside.visitors || this.club ? [] : genericOccupants(this.layout, this.env.blocked,
      { checkout: inside.checkout ?? null, seed: inside.b?.id ?? 0 });
    this.generic = list.map((o) => {
      const s = { id: o.id, civilian: true, x: o.x, y: 0, z: o.z, heading: o.heading, t: 0, glance: 0, greeting: 0, look: o.look,
        floorAt: this.env.floorAt, anim: o.anim, ...(o.role === 'staff' ? { pack: false, outfit: 1, tint: o.tint } : {}) };
      const q = this.join(newPerson({ id: o.id, role: o.role, x: o.x, z: o.z, heading: o.heading, counter: !!o.counter,
        till: !!o.till && inside.checkout?.kind === 'register', health: PED_HEALTH }));
      q.base = o.anim;
      q.desk = o.heading;
      return { s, q, route: o.route ?? null, leg: 0, dwell: 5 + 9 * ((q.seed * 0.618) % 1), talk: (q.seed % 7) * 0.9 };
    });
    this.clerk = this.generic.find((g) => g.q.counter) ?? null;
  }

  /** Shop visitors (shop-visitors.js) are drawn through a stand-in for the people batch. */
  wrapVisitors() {
    const v = this.inside.visitors;
    if (!v || v === this.visitorsWrapped || typeof v.draw !== 'function') return;
    this.visitorsWrapped = v;
    const fray = this;
    const draw = v.draw.bind(v);
    this.visitorProxy ??= {
      add: (s) => fray.addVisitor(s),
      get count() { return fray.r.interiorPeople.count; },
      get parts() { return fray.r.interiorPeople.parts; },
    };
    v.draw = (people, ...rest) => draw(people === fray.r.interiorPeople && !fray.dead ? fray.visitorProxy : people, ...rest);
  }

  addVisitor(s) {
    const ip = this.r.interiorPeople;
    // Slots stay free for the other players inside (drawn after the visitors).
    if (this.guests?.count && ip.count >= ip.max - this.guests.count) return undefined;
    let q = this.byId.get(s.id);
    if (!q) q = this.join(newPerson({ id: s.id, role: s.tint != null ? 'staff' : 'patron', x: s.x, z: s.z, heading: s.heading,
      counter: s.tint != null, health: PED_HEALTH }));
    q.home.x = s.x; q.home.z = s.z; q.home.heading = s.heading;
    if (q.state === 'gone') return undefined;
    if (q.state === 'calm' && !q.away && !q.pose && !q.prevPose && !q.stagger) {
      q.x = s.x; q.z = s.z; q.heading = s.heading;
      return ip.add(s);
    }
    return ip.add(this.view(q, s));
  }

  /** The rink's skaters stop and shield their heads; they can never be hurt. */
  wrapRink() {
    const rink = this.inside.rink;
    if (!rink || rink === this.rinkWrapped || typeof rink.draw !== 'function') return;
    this.rinkWrapped = rink;
    const fray = this;
    const draw = rink.draw.bind(rink);
    this.rinkProxy ??= {
      add: (s) => fray.addSkater(s),
      get count() { return fray.r.interiorPeople.count; },
      get parts() { return fray.r.interiorPeople.parts; },
    };
    rink.draw = (ip, a, dt, still) => {
      if (fray.dead || ip !== fray.r.interiorPeople) return draw(ip, a, dt, still);
      const scared = fray.crowd.alarm >= 2;
      return draw(fray.rinkProxy, a, scared ? 0 : dt, still || scared);
    };
  }

  addSkater(s) {
    const ip = this.r.interiorPeople;
    if (typeof s.id !== 'string' || !s.id.startsWith('rink-skater')) return ip.add(s);
    let q = this.byId.get(s.id);
    if (!q) q = this.join(newPerson({ id: s.id, role: 'patron', x: s.x, z: s.z, heading: s.heading, fixed: true, protect: true }));
    q.x = s.x; q.z = s.z; q.heading = s.heading;
    if (!q.pose && !q.prevPose) return ip.add(s);
    const v = this.view(q, s);
    v.x = s.x; v.z = s.z; v.heading = s.heading; v.anim = s.anim;
    return ip.add(v);
  }

  /** A reusable copy of a drawn person's state with the reaction applied. */
  view(q, s) {
    let v = this.views.get(q.id);
    if (!v) { v = {}; this.views.set(q.id, v); }
    Object.assign(v, s);
    v.x = q.x; v.z = q.z; v.heading = q.heading;
    v.anim = q.state === 'calm' && !q.away && q.anim === 'idle' ? s.anim : q.anim;
    v.ringPose = q.pose || q.prevPose ? q.ringPose : undefined;
    v.stagger = v.anim === 'stagger' ? clamp(1 - q.stagger, 0, 1) : undefined;
    v.vx = q.fall?.vx; v.vz = q.fall?.vz;
    v.greeting = 0;
    v.hurt = this.gore?.hurtOf(q) ?? undefined; // a hand to the wound, a limp (gore-pose.js)
    return v;
  }

  // ---------- the club ----------

  setupClub() {
    const ud = this.group.userData;
    const rig = ud.crowd, revue = ud.revue;
    const club = { rig, revue, people: [], frozen: false, beat: 0, t: 0, audio: null, house: null, venue: ['glow','gilt'].includes(this.layout.nightclub) ? this.layout.nightclub : 'rail',
      clock: { t: 0, beat: 0, tip: 0, time: 0, frozen: false }, cast: null };
    (rig?.characters ?? []).forEach((ch, n) => {
      const [x, z] = ch.home ?? [0, 0];
      const e = ch.world?.[0]?.elements;
      const yaw = e ? Math.atan2(e[8], e[0]) : 0;
      const guest = ch.role === 'guest', staff = ch.role === 'bartender' || ch.role === 'dj';
      const q = this.join(newPerson({ id: `club-${n}`, role: staff ? 'staff' : 'patron', x, z, heading: wrap(Math.PI - yaw),
        seated: guest && z < 0, counter: staff, child: !(ch.age >= 18), health: PED_HEALTH }));
      q.rig = n; q.yaw0 = yaw; q.guest = guest;
      if (guest) q.h = 1.3; // sitting in the booth
      club.people.push(q);
    });
    (revue?.performers ?? []).forEach((pf, i) => {
      const p = pf.root.position;
      const q = this.join(newPerson({ id: `revue-${i}`, role: 'performer', x: p.x, z: p.z, y: p.y, heading: 0,
        escape: [p.x < -0.5 ? -4.6 : p.x > 0.5 ? 4.6 : 0, -10.5], health: PED_HEALTH }));
      q.pf = pf;
      q.rest = { x: p.x, y: p.y, z: p.z, yaw: pf.root.rotation.y };
      club.people.push(q);
      club.contacts ??= pf.root.parent?.getObjectByName?.('Revue stage contacts') ?? null;
    });
    const fray = this;
    // Everyone is drawn on the townspeople's bodies (interior-club-people.js); the rigid rigs rest.
    club.cast = new ClubPeople(club, this.env);
    club.view = (q, s) => this.view(q, s);
    club.hurt = (q) => this.gore?.hurtOf(q) ?? undefined;
    if (typeof rig?.update === 'function') {
      const update = rig.update;
      rig.update = (t, beat, tip) => { if (fray.dead || !club.cast) update(t, beat, tip); };
    }
    if (typeof revue?.update === 'function') {
      const update = revue.update;
      revue.update = (t, beat, tip) => { if (!club.frozen || fray.dead) update(t, beat, tip); };
    }
    if (typeof ud.updateNight === 'function') {
      const update = ud.updateNight;
      ud.updateNight = (t, beat, tip) => (club.frozen && !fray.dead ? update(club.t, club.beat, 0) : update(t, beat, tip));
    }
    // House lights come up when the music stops: present (dark) from the start so nothing recompiles.
    club.house = new THREE.HemisphereLight(0xfff1dc, 0x3b3530, 0);
    club.house.name = 'House lights';
    this.group.add(club.house);
    return club;
  }

  stepClub(dt) {
    const club = this.club, crowd = this.crowd, night = this.inside.night;
    // The music: a record scratch and silence once shots are fired; it comes back when the room settles.
    const au = night?.audio;
    if (au && au !== club.audio && typeof au.update === 'function') {
      club.audio = au;
      const update = au.update.bind(au);
      au.update = (t, mix, track) => update(t, (mix ?? 0) * (this.dead ? 1 : this.music), track);
    }
    // After a shooting with someone down the night is over; otherwise the DJ starts again once it is quiet.
    const quiet = crowd.time - crowd.lastShot;
    const want = crowd.shots > 0 && (quiet < 16 || club.people.some((q) => q.state === 'down')) ? 0 : 1;
    if (want === 0 && this.music >= 0.999 && dt > 0) this.scratch();
    this.music = want < this.music ? Math.max(want, this.music - dt / 0.35) : Math.min(want, this.music + dt / 4);
    const frozen = this.music < 0.05;
    if (frozen && !club.frozen) { club.beat = night?.beat ?? 0; club.t = night?.time ?? 0; }
    club.frozen = frozen;
    club.house.intensity += ((frozen ? 1.15 : 0) - club.house.intensity) * (1 - Math.exp(-dt * 3));
    // Everyone in the room, on the townspeople's bodies: the routine, the booths, the bar, the decks and the reactions.
    let offStage = false;
    for (const q of club.people) if (q.pf) offStage ||= q.state === 'gone' || q.state === 'down' || q.away;
    const clock = club.clock;
    clock.frozen = frozen;
    clock.t = frozen ? club.t : night?.time ?? 0;
    clock.beat = frozen ? club.beat : night?.beat ?? 0;
    clock.tip = frozen ? 0 : night?.pulse ?? 0;
    clock.time = this.r.time;
    club.cast?.draw(this.r.interiorPeople, club.view, clock, club.hurt);
    // The stage's contact shadows follow the dance; they go while anyone has left their pole.
    if (club.contacts) club.contacts.visible = !offStage;
  }

  // ---------- per frame ----------

  /** Every rendered frame inside, after the room's own people are drawn and before ip.end(). */
  frame(dt, live) {
    if (this.dead) return;
    const r = this.r, inside = this.inside;
    if (r.inside !== inside) return this.dispose();
    if (inside.group !== this.group) { this.release(); this.build(); }
    const step = live ? clamp(dt || 0, 0, 0.1) : 0;
    this.ensureOccupants();
    this.wrapVisitors();
    this.wrapRink();
    this.watchPunch();
    if (this.heldShot && r.time - (this.sharedAt ?? -Infinity) >= SHARE_GAP) this.flushShare();
    const a = r.avatar, l = r.loadout;
    const armed = !l.holstered && l.weapon !== 'fist' && !r.combatBlock && r.player.mode === 'interior';
    // With a gun out at eye level the body turns with the view.
    if (armed && (inside.eyeLevel || r.aiming)) { a.heading = r.cam.yaw; r.player.heading = r.cam.yaw; }
    const pl = this.ctx.player;
    pl.x = a.x; pl.z = a.z; pl.armed = armed;
    if (armed) this.mineAt = this.crowd.time; // the local player's own threat (heat is theirs only)
    pl.aimYaw = armed ? (r.aiming || inside.eyeLevel ? r.cam.yaw : a.heading) : null;
    const co = inside.checkout;
    pl.atTill = co?.kind === 'register' && typeof r.atCheckout === 'function' && !!r.atCheckout(co);
    // The other players inside with a gun out are watched too (as drawn last frame).
    const threats = this.threats;
    threats.length = 1;
    const targets = this.targets;
    targets.length = 0;
    for (const q of this.crowd.people) targets.push(q);
    for (const g of this.guests.list) {
      this.confirmDown(g);
      if (g.anim === 'down') continue;
      const T = g.threat ??= { id: 'remote:' + g.remote.id, x: 0, z: 0, armed: false, aimYaw: null };
      const at = g.drawn ?? { x: g.at[0], z: g.at[2], heading: g.at[3] };
      T.x = at.x; T.z = at.z; T.armed = !!g.weapon; T.aimYaw = g.weapon && g.aiming ? at.heading : null;
      threats.push(T);
      if (g.body && !g.remote.state?.protected) targets.push(g.body); // another player: fair game here
    }
    this.ctx.dt = step;
    if (step > 0) {
      crowdStep(this.crowd, this.ctx);
      if (this.crowd.alarm >= 1 && this.firstAlarm < 0) this.firstAlarm = this.crowd.time;
      if (this.crowd.alarm === 0) this.firstAlarm = -1;
    }
    for (const q of this.crowd.people) q.clock = r.time;
    this.events();
    // A drawn gun that stays out gets someone on the phone.
    if (!this.called && this.firstAlarm >= 0 && this.crowd.time - this.firstAlarm > 8 && this.witnesses()) this.call('brandish');
    if (this.club) this.stepClub(step);
    this.drawGeneric(step);
    this.guests.draw(r.interiorPeople, inside, step);
    this.sendPresence();
    this.fx.update(r.time, step, r.camera);
    this.gore?.draw(r.time);
    if (this.lid) this.lid.visible = r.camera.position.y < this.lid.position.y - 0.02;
    // The crosshair indoors is the guns' own (hud-roam.js): one crosshair, not drawn here.
  }

  drawGeneric(dt) {
    const ip = this.r.interiorPeople, t = this.r.time, a = this.r.avatar, calmRoom = this.crowd.alarm === 0;
    const clerk = this.clerk?.q;
    const serving = !!clerk && clerk.state === 'calm' && !clerk.away;
    for (const g of this.generic ?? NONE) {
      const { s, q } = g;
      if (q.state === 'gone') continue;
      const calm = q.state === 'calm' && !q.away;
      const pd = Math.hypot(a.x - q.x, a.z - q.z), toPlayer = Math.atan2(a.x - q.x, q.z - a.z);
      if (calm && calmRoom && dt > 0) this.routine(g, q, dt, pd, toPlayer, serving);
      else if (!calm || !calmRoom) g.anim = null;
      if (calm && dt > 0) q.heading = wrap(q.heading + wrap(q.home.heading - q.heading) * (1 - Math.exp(-3 * dt)));
      s.x = q.x; s.z = q.z; s.heading = q.heading; s.t = t;
      s.anim = calm && q.anim === 'idle' ? g.anim ?? q.base : q.anim;
      // A look at the player passing close by; the clerk keeps an eye on whoever comes to the counter.
      const near = q.counter ? pd < 4.2 : pd < 2.4;
      s.glance = calm && calmRoom && near ? clamp(wrap(toPlayer - q.heading), -0.69, 0.69) * (q.counter || pd < 1.6 ? 1 : 0.5) : 0;
      s.ringPose = q.pose || q.prevPose ? q.ringPose : undefined;
      s.stagger = s.anim === 'stagger' ? clamp(1 - q.stagger, 0, 1) : undefined;
      s.vx = q.fall?.vx; s.vz = q.fall?.vz;
      s.hurt = this.gore?.hurtOf(q) ?? undefined; // a hand to the wound, a limp (gore-pose.js)
      ip.add(s);
    }
  }

  /**
   * What a calm occupant does: browsers drift along their shelf, stopping a while at each spot; the
   * customer at the counter chats with the clerk now and then; the clerk turns to serve a player who
   * walks up to the counter.
   */
  routine(g, q, dt, pd, toPlayer, serving) {
    g.anim = null;
    if (q.counter) {
      const front = Math.abs(wrap(toPlayer - q.desk)) < 1.3;
      const serve = pd < 3.2 && front;
      q.home.heading = serve ? wrap(q.desk + wrap(toPlayer - q.desk) * 0.75) : q.desk;
      const waiting = this.generic.some((o) => o !== g && o.q.base === 'idle' && o.q.state === 'calm' && !o.q.away);
      g.anim = serve || (waiting && (this.r.time + g.talk) % 9 < 5) ? 'chat' : 'idle';
      return;
    }
    if (q.base === 'idle') {
      // Waiting at the counter: a word with the clerk now and then.
      g.anim = serving && (this.r.time + g.talk) % 9 < 4 ? 'chat' : 'idle';
      return;
    }
    const route = g.route;
    if (!route || pd < 1.2) return; // someone right beside them: they stay put
    g.dwell -= dt;
    if (g.dwell > 0) return;
    g.leg = (g.leg + 1) % route.length;
    const [x, z, heading] = route[g.leg];
    q.home.x = x; q.home.z = z; q.home.heading = heading;
    q.away = true; // the crowd model walks them there (interior-panic.js)
    g.dwell = 7 + 9 * Math.random();
  }

  events() {
    const ev = this.crowd.events;
    for (let i = 0; i < ev.length; i++) {
      const e = ev[i];
      if (e.type === 'scream') this.scream(e);
      else if (e.type === 'handover') this.handover();
      else if (e.type === 'fled' && !this.called && this.crowd.alarm >= 1) this.call(this.crowd.shots ? 'shot' : 'brandish');
    }
    ev.length = 0;
  }

  /** The clerk at the till hands the cash over: the existing register robbery runs. */
  handover() {
    const r = this.r;
    if (typeof r.startRegister !== 'function' || r.registerAction) return;
    r.startRegister();
    if (r.registerAction) r.hud?.showNotice?.('The clerk empties the register', 2.4);
  }

  /** Someone in the room calls the police, about the local player (not about another player's doing). */
  call(event) {
    if (!(this.crowd.time - (this.mineAt ?? -Infinity) < 30)) return;
    this.called = true;
    const points = wanted.HEAT?.events?.[event];
    this.heat(points ? event : 'shot');
    this.r.hud?.showNotice?.('Someone is calling 911', 2.4);
  }

  witnesses() {
    return this.crowd.people.some((q) => q.state !== 'down' && !q.protected) || this.streetWitness();
  }

  streetWitness() {
    const r = this.r, p = r.player;
    return typeof rc.witnessed === 'function' && !!rc.witnessed(r.systems?.peds?.peds ?? NONE, r.systems?.police?.units ?? NONE, p.x, p.z, 30);
  }

  heat(event) {
    const r = this.r;
    if (typeof r.reportHeat !== 'function') return;
    r.reportHeat(event);
    if (r.heatState?.value > 0 && this.inside.b?.id != null) r.heatIncidentInterior = this.inside.b.id;
  }

  /** Does this person see another player inside? Line of sight, refreshed a few times a second. */
  seesFrom(q, T) {
    const t = this.crowd.time;
    const seen = (q.seesOthers ??= new Map());
    let e = seen.get(T.id);
    if (!e) seen.set(T.id, (e = { at: -1, val: false }));
    if (t - e.at < 0.3) return e.val;
    e.at = t;
    e.val = clearLine(this.layout, [q.x, (q.y ?? 0) + (q.seated ? 1.15 : 1.55), q.z], [T.x, 1.3, T.z]);
    return e.val;
  }

  /** Does this person see the player? Line of sight, refreshed a few times a second. */
  sees(q) {
    const t = this.crowd.time;
    if (t - (q.seeAt ?? -1) < 0.3) return q.seeVal;
    q.seeAt = t;
    const a = this.r.avatar;
    q.seeVal = clearLine(this.layout, [q.x, (q.y ?? 0) + (q.seated ? 1.15 : 1.55), q.z], [a.x, a.y + 1.3, a.z]);
    return q.seeVal;
  }

  // ---------- shots and blows ----------

  /** The gunfire effects draw indoors (combat-fx.js) when the guns' frame put them in this room. */
  theirs() {
    const fx = this.r.combatFx;
    return !!fx && typeof fx.shot === 'function' && String(fx.spaceKey ?? '').startsWith('interior');
  }

  /** Where the shot should go: through the crosshair, at the person ahead (hip fire) or as fired. */
  aimCenter(origin, fired, w) {
    const r = this.r, inside = this.inside;
    if (this.aimCam || (inside.eyeLevel && !inside.night?.page)) {
      const cam = r.camera;
      cam.getWorldDirection(_d);
      const ro = [cam.position.x, cam.position.y, cam.position.z], f = [_d.x, _d.y, _d.z];
      const at = aimPoint(this.layout, ro, f, this.targets, (w.range ?? 60) + 10);
      const d = unit([at[0] - origin[0], at[1] - origin[1], at[2] - origin[2]]);
      return d[0] * f[0] + d[1] * f[1] + d[2] * f[2] > 0.3 ? d : f;
    }
    const target = assistTarget(this.layout, origin, r.avatar.heading, this.targets);
    if (target) return unit([target.point[0] - origin[0], target.point[1] - origin[1], target.point[2] - origin[2]]);
    return unit([...fired]);
  }

  /**
   * A shot fired inside this room ('fire' from combat-play.js shootIndoors, which already cast each
   * pellet against the room with castInterior and draws the impacts). Here: the people each pellet
   * passes through before its wall, the breakage where it lands, the muzzle light, the crowd's
   * reaction, and the report to the other players. The pellets' points are left as they were cast.
   */
  onFire(e) {
    if (this.dead) return;
    if (this.r.inside !== this.inside) { this.dispose(); return; }
    if (e?.interior == null || !Array.isArray(e.origin) || !Array.isArray(e.dir)) return;
    const w = combat.WEAPONS?.[e.weapon];
    if (!w || w.melee) return;
    const r = this.r, a = r.avatar, time = r.time;
    const h = a.heading;
    // From the shoulder, inside the body (as combat-play.js casts them).
    const origin = Array.isArray(e.from) && e.from.length === 3 && e.from.every(Number.isFinite) ? e.from
      : [a.x + Math.cos(h) * SHOULDER, Number.isFinite(e.origin[1]) ? e.origin[1] : a.y + 1.4, a.z + Math.sin(h) * SHOULDER];
    const center = e.cast ? unit([...e.dir]) : this.aimCenter(origin, e.dir, w);
    const pts = Array.isArray(e.pellets) && e.pellets.length ? e.pellets : NONE;
    const ends = [];
    const n = Math.max(1, pts.length);
    const theirs = this.theirs();
    const damageAt = combat.damageAt ?? ((weapon) => weapon.damage);
    const people = this.targets.length ? this.targets : this.crowd.people;
    this.damage.clear();
    const players = this.playerHits ??= new Map();
    players.clear();
    let stop = null;
    crowdShot(this.crowd, { x: a.x, z: a.z }, Math.random);
    this.mineAt = this.crowd.time;
    for (let i = 0; i < n; i++) {
      const pt = pts[i];
      const d = pt ? unit([pt[0] - origin[0], pt[1] - origin[1], pt[2] - origin[2]]) : [center[0], center[1], center[2]];
      const far = pt ? Math.hypot(pt[0] - origin[0], pt[1] - origin[1], pt[2] - origin[2]) : w.range;
      // The wall the pellet met (cast again only for which fixture it was, for the breakage).
      const wall = castInterior(this.layout, origin, d, Math.min(w.range, far + 0.05));
      const body = personAlong(origin, d, people, wall ? wall.t : Math.min(w.range, far));
      if (body) {
        const point = [origin[0] + d[0] * body.t, origin[1] + d[1] * body.t, origin[2] + d[2] * body.t];
        const part = bodyPart(body.person, point);
        const dmg = damageAt(w, body.t) * (part === 'head' ? 1.8 : part === 'legs' ? 0.7 : 1);
        const into = body.person.guest ? players : this.damage; // another player, or one of the room's people
        const prev = into.get(body.person);
        if (prev) { prev.damage += dmg; prev.point = point; }
        else into.set(body.person, { damage: dmg, point, dir: d, part });
        if (!stop) stop = point;
        if (body.person.guest) { ends.push(point); continue; } // the round stops in them (as the others see it)
      } else if (wall && wall.kind !== 'outside') {
        this.surface(wall, d, time, theirs);
        if (!stop) stop = wall.point;
      }
      ends.push(pt ? [pt[0], pt[1], pt[2]] : wall && wall.kind !== 'outside' ? wall.point : [origin[0] + d[0] * 250, origin[1] + d[1] * 250, origin[2] + d[2] * 250]);
    }
    const struck = [];
    for (const [q, hit] of this.damage) struck.push({ id: q.id, damage: hit.damage, kill: this.hurt(q, hit, origin, false, time) });
    const victims = this.strikePlayers(players, origin, e.weapon, false, time);
    this.share(e.weapon, e.origin, ends, struck, victims);
    this.fx.muzzle(e.origin, center, e.weapon, time, { sprite: !theirs });
    if (!theirs) {
      this.fx.tracer(e.origin, stop ?? [origin[0] + center[0] * 30, origin[1] + center[1] * 30, origin[2] + center[2] * 30], time);
      r.sfx?.(e.weapon);
    }
    if (this.witnesses()) { this.heat('shot'); this.called = true; }
  }

  /** A bullet meeting a wall, the floor, the ceiling or furniture: holes, chips and breakage. */
  surface(wall, d, time, theirs) {
    const fx = this.fx, s = wall.solid, hole = !theirs;
    if (wall.kind === 'ceiling') {
      fx.impact(wall.point, wall.normal, d, 'ceiling', time, { hole });
      if (Math.random() < 0.4) fx.fixture(wall.point, time);
      return;
    }
    if (!s || !s.breakable) { fx.impact(wall.point, wall.normal, d, wall.material, time, { hole }); return; }
    const count = (this.hits.get(s) ?? 0) + 1;
    this.hits.set(s, count);
    const { point, normal } = wall;
    switch (s.breakable) {
      case 'pane':
        fx.shatter(point, normal, d, time, { kind: 'pane', size: count === 1 ? 1 : 0.3 });
        break;
      case 'case':
        fx.shatter(point, normal, d, time, { kind: 'case', size: count === 1 ? 1.2 : 0.3 });
        if (count <= 3) fx.spill(point, d, time, { count: count === 1 ? 4 : 2 });
        break;
      case 'cooler':
        fx.shatter(point, normal, d, time, { kind: 'case', size: count === 1 ? 1 : 0.3 });
        if (count <= 6) fx.bottles(point, normal, d, time, count === 1 ? 2 : 1);
        break;
      case 'screen':
        if (count === 1) fx.shatter(point, normal, d, time, { kind: 'screen' });
        else fx.burstSparks(point, normal, time, 6);
        break;
      case 'bottles':
        if (count <= 10) fx.bottles(point, normal, d, time, 2);
        else fx.impact(point, normal, d, 'wood', time, { hole });
        break;
      case 'goods':
        fx.impact(point, normal, d, 'goods', time, { hole: false });
        if (count <= 8) fx.spill(point, d, time, { count: 2 + Math.floor(Math.random() * 3), books: GOODS_BOOKS.test(s.propKind ?? '') });
        break;
      default:
        fx.impact(point, normal, d, wall.material, time, { hole });
    }
  }

  /** A person struck by a bullet or a blow. */
  hurt(q, hit, from, blow, time) {
    const r = this.r;
    const kill = crowdHit(this.crowd, q, { damage: hit.damage, dir: hit.dir }, Math.random);
    this.gore?.burst(hit.point, from, time, { intense: kill, body: q, light: blow, weapon: hit.weapon, part: hit.part, dir: hit.dir, child: q.child });
    r.hud?.hitMarker?.(kill);
    this.heat(kill ? 'kill' : 'hitPed');
    this.called = true;
    return kill;
  }

  /**
   * Rounds or a swing that struck other players drawn here: blood on them and a hit marker; the
   * damage is theirs to apply (their client checks the claim). Returns the claims for the wire.
   * @param {Map<object, {damage: number, point: number[], dir: number[], part?: string}>} hits by player body
   */
  strikePlayers(hits, from, weapon, blow, time) {
    if (!hits.size) return NONE;
    const r = this.r, out = [];
    for (const [b, hit] of hits) {
      const g = b.guest;
      g.hitByMeAt = time;
      this.gore?.burst(hit.point, from, time, { body: b, light: blow && weapon === 'fist', weapon, part: hit.part ?? 'torso', dir: hit.dir });
      out.push({ id: g.remote.id, damage: hit.damage, point: hit.point, shots: 1 });
    }
    r.hud?.hitMarker?.(false);
    // Hurting another player in front of people: the attacker's heat, as with anyone else.
    if (this.witnesses()) { this.heat('hitPed'); this.called = true; }
    return out;
  }

  /** Another player drawn here has gone down: a kill marker and the kill's heat when it was this player's doing. */
  confirmDown(g) {
    if (g.anim !== 'down') { g.downSeen = false; return; }
    if (g.downSeen) return;
    g.downSeen = true;
    if (!(this.r.time - (g.hitByMeAt ?? -Infinity) < 3)) return;
    this.r.hud?.hitMarker?.(true);
    this.mineAt = this.crowd.time;
    if (this.witnesses()) this.heat('kill');
  }

  // ---------- other players ----------

  /**
   * Tell the other players in the city about a shot fired here (interior-wire.js). At most about
   * six reports a second leave (the relay allows ten events a second in all); the hits of a shot
   * that is not sent ride along with the next report.
   */
  share(weapon, origin, ends, hits, victims = NONE) {
    const net = this.r.net;
    if (!net?.online || typeof net.sendLiveEv !== 'function') return;
    const held = (this.heldHits ??= new Map());
    for (const h of hits) {
      const prev = held.get(h.id);
      held.set(h.id, prev ? { id: h.id, damage: prev.damage + h.damage, kill: prev.kill || h.kill } : h);
    }
    const struck = (this.heldVictims ??= new Map());
    for (const v of victims) {
      const prev = struck.get(v.id);
      struck.set(v.id, prev ? { id: v.id, damage: prev.damage + v.damage, point: v.point, shots: prev.shots + 1 } : v);
    }
    this.heldShot = { weapon, origin, ends };
    if (this.r.time - (this.sharedAt ?? -Infinity) >= SHARE_GAP) this.flushShare();
  }

  flushShare() {
    const net = this.r.net, shot = this.heldShot;
    this.heldShot = null;
    if (!shot || !net?.online) { this.heldHits?.clear(); this.heldVictims?.clear(); return; }
    const msg = packIndoorShot({ building: this.inside.b?.id, floor: this.floor(), at: this.place(), ...shot, hits: [...this.heldHits.values()],
      victims: this.heldVictims ? [...this.heldVictims.values()] : NONE });
    this.heldHits.clear();
    this.heldVictims?.clear();
    this.sharedAt = this.r.time;
    if (msg) net.sendLiveEv(msg);
  }

  /**
   * Another player's shot in this building (checked by interiorGunfire): the flash, tracer and
   * impacts, breakage, the people they hit, and everyone's reaction. Never hurts the local player.
   * @param {{weapon: string, origin: number[], ends: number[][], hits: {id: any, damage: number, kill: boolean}[]}} shot
   */
  remoteFire(shot) {
    if (this.dead || this.r.inside !== this.inside) return false;
    const r = this.r, time = r.time, { weapon, origin, ends } = shot;
    const theirs = this.theirs();
    const first = ends[0];
    const dir = unit([first[0] - origin[0], first[1] - origin[1], first[2] - origin[2]]);
    crowdShot(this.crowd, { x: origin[0], z: origin[2], remote: true }, Math.random);
    const marks = theirs ? [] : null;
    const victims = shot.victims ?? NONE;
    for (const end of ends) {
      const d = unit([end[0] - origin[0], end[1] - origin[1], end[2] - origin[2]]);
      const len = Math.hypot(end[0] - origin[0], end[1] - origin[1], end[2] - origin[2]);
      // A round that stopped in a player leaves no mark on the room.
      if (victims.length && victims.some((v) => Math.hypot(v.point[0] - end[0], v.point[1] - end[1], v.point[2] - end[2]) < 0.05)) continue;
      const wall = castInterior(this.layout, origin, d, len + 0.1);
      if (wall && wall.kind !== 'outside') this.surface(wall, d, time, theirs);
      marks?.push({ kind: 'world', id: null, damage: 0, point: wall && wall.kind !== 'outside' ? wall.point : end,
        normal: wall?.normal ?? [-d[0], -d[1], -d[2]], distance: wall ? wall.t : len });
    }
    for (const hit of shot.hits) {
      const q = this.byId.get(hit.id);
      if (!q || q.protected || q.child || q.state === 'down' || q.state === 'gone') continue;
      const at = [q.x, (q.y ?? 0) + (q.seated ? 0.95 : 1.3), q.z];
      const d = unit([at[0] - origin[0], at[1] - origin[1], at[2] - origin[2]]);
      const down = crowdHit(this.crowd, q, { damage: hit.damage, kill: hit.kill, dir: d }, Math.random);
      this.gore?.burst(at, origin, time, { intense: down, body: q, weapon, dir: d });
    }
    this.seePlayersStruck(victims, origin, weapon, time);
    if (theirs) {
      r.combatFx.shot({ weapon, origin, dir, end: marks[0]?.point ?? first, hits: marks, time, local: false, indoor: true });
    } else {
      this.fx.tracer(origin, first, time);
      r.sfx?.(weapon);
    }
    // The flash lights this room either way; the sprite is drawn here only without CombatFx.
    this.fx.muzzle(origin, dir, weapon, time, { sprite: !theirs });
    return true;
  }

  /** Blows thrown inside, at the moment they arrive (combat-brawl.js `landed`): struck here and shared. */
  watchPunch() {
    const r = this.r, blow = r.arms?.brawl?.landed ?? null;
    if (blow === this.lastBlow) return;
    this.lastBlow = blow;
    const weapon = blow?.weapon;
    if (!combat.WEAPONS?.[weapon]?.melee || !(r.time - blow.at < 0.25)) return;
    const a = r.avatar, h = a.heading;
    const origin = [a.x, a.y + 1.2, a.z];
    const hits = interiorFire(weapon, origin, [Math.sin(h), 0, -Math.cos(h)], this.layout, this.targets.length ? this.targets : this.crowd.people, Math.random);
    this.fightSeen(a.x, a.z);
    this.mineAt = this.crowd.time;
    const struck = [];
    const players = this.playerHits ??= new Map();
    players.clear();
    for (const hit of hits) {
      const dir = [Math.sin(h), 0, -Math.cos(h)];
      if (hit.person.guest) players.set(hit.person, { damage: hit.damage, point: [hit.point[0], hit.person.y + 1.45, hit.point[2]], dir, part: 'torso' });
      else {
        hit.damage *= blow.power; // another player's game takes a plain blow at most (interior-pvp.js)
        const kill = this.hurt(hit.person, { damage: hit.damage, point: [hit.point[0], a.y + 1.45, hit.point[2]], dir }, origin, weapon === 'fist', r.time);
        struck.push({ id: hit.person.id, damage: hit.damage, kill });
      }
      r.sfx?.('punch');
    }
    const victims = this.strikePlayers(players, origin, weapon, true, r.time);
    const net = r.net;
    if (!net?.online || typeof net.sendLiveEv !== 'function') return;
    const msg = packIndoorBlow({ building: this.inside.b?.id, floor: this.floor(), at: this.place(), weapon, hits: struck, victims });
    if (msg && net.sendLiveEv(msg)) this.sharedAt = r.time;
  }

  /** Everyone near a fistfight sees it. */
  fightSeen(x, z) {
    for (const q of this.crowd.people) {
      if (q.state !== 'calm' || Math.hypot(q.x - x, q.z - z) > 9) continue;
      q.seen = true; q.react = Math.min(q.react, this.crowd.time + 0.3); q.next ??= 'gun';
    }
    this.crowd.lastThreat = this.crowd.time;
    this.crowd.alarm = Math.max(this.crowd.alarm, 1);
  }

  /**
   * Another player's punch or swing on this floor (checked by interiorBlow): the people near see
   * the fight and anyone struck staggers or goes down. Never the local player.
   * @param {{at: number[], weapon: string, hits: {id: any, damage: number, kill: boolean}[]}} blow
   */
  remoteBlow(blow) {
    if (this.dead || this.r.inside !== this.inside) return false;
    const r = this.r, [x, y, z, h] = blow.at, time = r.time;
    const w = combat.WEAPONS?.[blow.weapon];
    this.fightSeen(x, z);
    const dir = [Math.sin(h), 0, -Math.cos(h)];
    let landed = false;
    for (const hit of blow.hits) {
      const q = this.byId.get(hit.id);
      if (!q || q.protected || q.child || q.state === 'down' || q.state === 'gone') continue;
      if (Math.hypot(q.x - x, q.z - z) > (w?.range ?? 1.6) + 1.2) continue; // out of reach of where they stand
      const down = crowdHit(this.crowd, q, { damage: hit.damage, kill: hit.kill, dir }, Math.random);
      this.gore?.burst([q.x, (q.y ?? 0) + 1.45, q.z], [x, y + 1.2, z], time, { intense: down, body: down ? q : null, light: blow.weapon === 'fist' });
      landed = true;
    }
    if (this.seePlayersStruck(blow.victims, [x, y + 1.2, z], blow.weapon, time, true)) landed = true;
    if (Math.hypot(r.avatar.x - x, r.avatar.z - z) < 14) r.sfx?.(landed ? 'punch' : 'swing');
    return true;
  }

  /** A third player watching: blood on the other players a shot or a blow struck (never the local player, see struckMe). */
  seePlayersStruck(victims, from, weapon, time, blow = false) {
    if (!victims?.length) return false;
    const me = this.r.net?.me;
    let seen = false;
    for (const v of victims) {
      if (v.id === me) continue;
      const g = this.guests.list.find((o) => o.remote.id === v.id);
      if (!g?.body || g.anim === 'down') continue;
      const point = blow ? [g.body.x, g.body.y + 1.45, g.body.z] : v.point;
      this.gore?.burst(point, from, time, { body: g.body, light: blow && weapon === 'fist', weapon });
      seen = true;
    }
    return seen;
  }

  /** Where the local player stands for another player's claim: their id and place in this room, or null. */
  meTarget() {
    const r = this.r, id = r.net?.me;
    if (this.dead || r.inside !== this.inside || r.player?.mode !== 'interior' || typeof id !== 'string') return null;
    const p = r.player;
    // Never a golfer in a round and never at a school (combat.js), as every other damage path.
    if (p.protected || (typeof combat.canDamage === 'function' && !combat.canDamage(r.world, { x: p.x, z: p.z, interior: this.inside.b }))) return null;
    const [x, y, z] = this.place();
    return { id, x, y, z };
  }

  /** Another player's shot that they say struck me: checked (interior-pvp.js), then taken. */
  shotAtMe(shot, since) {
    const me = this.meTarget();
    if (!me || !shot.victims?.length) return false;
    const hit = acceptIndoorShot(shot, me, { weapons: combat.WEAPONS ?? {}, damageAt: combat.damageAt,
      clear: (a, b) => clearLine(this.layout, a, b), since });
    return !!hit && this.takeHit(hit);
  }

  /** Another player's punch or swing that they say struck me. */
  blowAtMe(blow) {
    const me = this.meTarget();
    if (!me || !blow.victims?.length) return false;
    const hit = acceptIndoorBlow(blow, me, { weapons: combat.WEAPONS ?? {}, clear: (a, b) => clearLine(this.layout, a, b, { ignoreBelow: 0.95 }) });
    return !!hit && this.takeHit(hit);
  }

  /**
   * A checked hit on the local player: the wound, then the damage through roam.receiveIndoorHit.
   * Killed, the others still here see the body where it fell (a last presence, 'down').
   */
  takeHit(hit) {
    const r = this.r;
    if (typeof r.receiveIndoorHit !== 'function') return false;
    const at = this.place(), building = this.inside.b?.id, floor = this.floor();
    const lethal = hit.damage >= (r.player.health ?? Infinity);
    this.gore?.burst(hit.point, hit.from, r.time, { intense: lethal, light: hit.weapon === 'fist', weapon: hit.weapon, part: hit.part, dir: hit.dir });
    if (hit.weapon === 'fist' || combat.WEAPONS?.[hit.weapon]?.melee) r.sfx?.('punch');
    if (!r.receiveIndoorHit(hit.damage, hit.from, { part: hit.part, weapon: hit.weapon })) return false;
    if (r.player.mode === 'down') {
      const net = r.net;
      const msg = packIndoorPresence({ building, floor, at, anim: 'down' });
      if (msg && net?.online && typeof net.sendLiveEv === 'function') net.sendLiveEv(msg);
    }
    return true;
  }

  // ---------- where the player is, for the others ----------

  /** This floor, as sent. */
  floor() {
    return floorKey(this.layout?.floor ?? 0) ?? 0;
  }

  /** Where the local player is drawn: [x, y, z, heading]. */
  place() {
    const a = this.r.avatar, night = this.inside.night;
    if (night?.dancing) return [0, 0, 3.65, Math.PI];
    return [a.x, a.swimming ? a.waterLevel ?? a.y : a.y, a.z, a.heading];
  }

  /** Report where the player stands and what they hold a few times a second while it changes. */
  sendPresence() {
    const r = this.r, net = r.net;
    if (!net?.online || typeof net.sendLiveEv !== 'function' || r.player.mode !== 'interior') return;
    const t = r.time;
    // A shot or blow just reported carried the place along; otherwise look ten times a second.
    if (t - (this.sharedAt ?? -Infinity) < PRESENCE_GAP || t - (this.posAt ?? -Infinity) < PRESENCE_GAP) return;
    if (t - (this.posLook ?? -Infinity) < 0.1) return;
    this.posLook = t;
    const a = r.avatar, l = r.loadout, night = this.inside.night;
    const weapon = !l.holstered && !a.swimming && !night?.dancing && !this.inside.portrait ? l.weapon : null;
    const at = this.place();
    const anim = night?.dancing ? 'dance' : a.anim;
    const aiming = !!r.aiming || !!this.inside.eyeLevel;
    const reloading = (l.reload ?? 0) > 0;
    const guard = weapon === 'fist' && typeof r.guardWeight === 'function' && r.guardWeight() > 0.5;
    const key = `${Math.round(at[0] * 20)},${Math.round(at[2] * 20)},${Math.round(at[3] * 20)},${anim},${weapon},${aiming},${reloading},${guard},${this.floor()}`;
    if (key === this.posKey && t - this.posAt < PRESENCE_IDLE) return;
    const msg = packIndoorPresence({ building: this.inside.b?.id, floor: this.floor(), at, anim, weapon, aiming, reloading, guard });
    if (msg && net.sendLiveEv(msg)) { this.posAt = t; this.posKey = key; }
  }

  // ---------- sound ----------

  /** A short synthesized scream, quieter with distance. */
  scream(e) {
    const sound = this.r.game?.sound, ctx = sound?.ctx;
    if (!ctx || !sound.enabled || !sound.master || ctx.state !== 'running') return;
    const a = this.r.avatar;
    const dist = Math.hypot(e.x - a.x, e.z - a.z);
    const peak = 0.12 / (1 + dist * 0.15);
    const now = ctx.currentTime + 0.02, dur = 0.55 + Math.random() * 0.5;
    const f0 = 430 * (e.pitch || 1);
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(f0 * 0.8, now);
    o.frequency.exponentialRampToValueAtTime(f0 * 1.3, now + 0.1);
    o.frequency.exponentialRampToValueAtTime(f0 * 0.92, now + dur);
    const lfo = ctx.createOscillator(), depth = ctx.createGain();
    lfo.frequency.value = 5 + Math.random() * 3;
    depth.gain.value = f0 * 0.04;
    lfo.connect(depth).connect(o.frequency);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(peak, now + 0.05);
    g.gain.setValueAtTime(peak, now + dur * 0.6);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    for (const [freq, q, gain] of [[f0 * 2.2, 5, 1], [2700, 7, 0.6]]) {
      const bp = ctx.createBiquadFilter(), k = ctx.createGain();
      bp.type = 'bandpass'; bp.frequency.value = freq; bp.Q.value = q; k.gain.value = gain;
      o.connect(bp).connect(k).connect(g);
    }
    g.connect(sound.master);
    o.start(now); lfo.start(now);
    o.stop(now + dur + 0.05); lfo.stop(now + dur + 0.05);
  }

  /** The needle dragged off the record. */
  scratch() {
    const sound = this.r.game?.sound, ctx = sound?.ctx;
    if (!ctx || !sound.enabled || !sound.master) return;
    const now = ctx.currentTime;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(700, now);
    o.frequency.exponentialRampToValueAtTime(90, now + 0.32);
    g.gain.setValueAtTime(0.07, now);
    g.gain.exponentialRampToValueAtTime(0.0005, now + 0.34);
    o.connect(g).connect(sound.master);
    o.start(now); o.stop(now + 0.36);
    sound.noise?.(0.28, { type: 'bandpass', freq: 1500, q: 1.6, gain: 0.22 });
  }

  // ---------- camera ----------

  /**
   * While aiming indoors: an over-the-shoulder view kept clear of the room's walls, pitched with
   * the eye-level look or the overhead view's tilt. Returns false when it does not apply.
   */
  camera(dt) {
    const r = this.r, inside = this.inside;
    const ok = !this.dead && r.inside === inside && r.player.mode === 'interior' && r.aiming && !inside.night?.page && !inside.night?.dancing;
    if (!ok) {
      if (this.aimCam) { this.aimCam = false; r.cam.fresh = true; }
      return false;
    }
    const a = r.avatar, c = r.cam, cam = r.camera;
    const yaw = c.yaw;
    const pitch = clamp(inside.eyeLevel ? inside.eyePitch : (c.pitch - AIM_CAM.centre) * AIM_CAM.scale, -0.8, 0.8);
    a.heading = yaw;
    r.player.heading = yaw;
    const fx = Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = Math.sin(yaw);
    const body = [a.x, a.y + AIM_CAM.height, a.z];
    // Walls, furniture tops, the ceiling and the edge of the room (a doorway) all stop the camera.
    const side = castInterior(this.layout, body, [rx, 0, rz], AIM_CAM.side + 0.2);
    const reach = side ? clamp(side.t - 0.2, 0, AIM_CAM.side) : AIM_CAM.side;
    const head = [body[0] + rx * reach, body[1], body[2] + rz * reach];
    const cp = Math.cos(pitch), sp = Math.sin(pitch);
    const back = [-fx * cp, sp, -fz * cp];
    const hit = castInterior(this.layout, head, back, AIM_CAM.back + 0.25);
    const want = hit ? clamp(hit.t - 0.22, 0.2, AIM_CAM.back) : AIM_CAM.back;
    this.camDist = !this.aimCam || want < this.camDist ? want : this.camDist + (want - this.camDist) * (1 - Math.exp(-6 * dt));
    cam.position.set(head[0] + back[0] * this.camDist, head[1] + back[1] * this.camDist, head[2] + back[2] * this.camDist);
    cam.rotation.set(-pitch, -yaw, 0, 'YXZ');
    r.setRoamFov?.(cam.aspect < 1 ? AIM_CAM.portraitFov : AIM_CAM.fov);
    c.hideAvatar = this.camDist < 0.55;
    if (inside.ceiling) inside.ceiling.visible = true;
    this.aimCam = true;
    return true;
  }

  // ---------- teardown ----------

  /** Free this floor's effects (the group itself is freed by roam.js). */
  release() {
    if (this.lid) { this.lid.removeFromParent(); this.lid.geometry.dispose(); this.lid.material.dispose(); this.lid = null; }
    this.fx?.dispose();
    this.gore?.dispose?.();
    this.guests?.dispose();
    if (this.club?.house) { this.club.house.removeFromParent(); this.club.house.dispose?.(); }
    this.club?.cast?.restore();
    this.fx = this.gore = null;
  }

  dispose() {
    if (this.dead) return;
    if (this.heldShot) this.flushShare(); // the last shot before leaving still reaches the others
    this.dead = true;
    this.off?.();
    this.release();
    if (this.aimCam) { this.aimCam = false; this.r.cam.fresh = true; }
  }
}

// ---------- other players inside ----------

const lastHeard = new WeakMap();
const lastBlow = new WeakMap();
const lastSeen = new WeakMap();

/**
 * A live event from another player inside a building ('in-fire', 'in-blow' or 'in-pos', relayed by
 * roam-net.js as the roam event 'remote-interior' with { msg, remote }).
 * @returns {boolean} whether it was used
 */
export function interiorRemote(roam, e) {
  const k = e?.msg?.k;
  if (k === IN_FIRE) return interiorGunfire(roam, e);
  if (k === IN_BLOW) return interiorBlow(roam, e);
  if (k === IN_POS) return interiorPresence(roam, e);
  return false;
}

/** The sender is indoors (their position says so; down, for the last word of a player killed inside) and not a protected golfer. */
function indoorSender(remote, down = false) {
  const st = remote?.state;
  return !!st && (st.mode === 3 || (down && st.mode === 5)) && !st.protected && Number.isFinite(st.x) && Number.isFinite(st.z);
}

/** Is the local player on that floor of that building? */
function onFloor(roam, building, floor) {
  const inside = roam.inside;
  return roam.player?.mode === 'interior' && !!inside && buildingKey(inside.b?.id) === building
    && (floorKey(inside.layout?.floor ?? 0) ?? 0) === floor;
}

function sameBuilding(roam, building) {
  return roam.player?.mode === 'interior' && !!roam.inside && buildingKey(roam.inside.b?.id) === building;
}

/**
 * Another player fired inside a building. On the same floor it plays out in full; elsewhere in the
 * building or outside nearby it is heard as muffled shots. Never from a protected golfer, never in a school.
 * @returns {boolean} whether it was used
 */
export function interiorGunfire(roam, e) {
  const remote = e?.remote, st = remote?.state;
  const shot = readIndoorShot(e?.msg, combat.WEAPONS ?? {});
  if (!roam || !shot || !indoorSender(remote)) return false;
  const time = roam.time ?? 0;
  // At most one report per player per 50 ms (the fastest gun fires every 90 ms).
  const since = time - (lastHeard.get(remote) ?? -Infinity);
  if (since < 0.05) return false;
  lastHeard.set(remote, time);
  if (typeof combat.canFight === 'function' && !combat.canFight(roam.world, [st.x, st.z], sameBuilding(roam, shot.building) ? { interior: roam.inside.b } : undefined)) return false;
  hearShot(remote, shot, time);
  const inside = roam.inside;
  if (onFloor(roam, shot.building, shot.floor)) {
    const fray = (inside.fray ??= new InteriorFray(roam, inside));
    const seen = fray.remoteFire(shot);
    if (seen) fray.shotAtMe?.(shot, since); // a player fighting me here (checked there)
    return seen;
  }
  const p = roam.player;
  const gain = sameBuilding(roam, shot.building)
    ? muffledGain(4 + 4 * Math.abs((floorKey(inside.layout?.floor ?? 0) ?? 0) - shot.floor), true)
    : muffledGain(Math.hypot(st.x - p.x, st.z - p.z), p.mode === 'interior');
  if (gain > 0) muffledShot(roam.game?.sound, shot.weapon, gain);
  return gain > 0;
}

/**
 * Another player's punch or swing inside: on the same floor their avatar throws it and the people
 * there react to it and to whoever it struck.
 * @returns {boolean} whether it was used
 */
export function interiorBlow(roam, e) {
  const remote = e?.remote, st = remote?.state;
  const blow = readIndoorBlow(e?.msg, combat.WEAPONS ?? {});
  if (!roam || !blow || !indoorSender(remote)) return false;
  const time = roam.time ?? 0;
  if (time - (lastBlow.get(remote) ?? -Infinity) < 0.15) return false;
  lastBlow.set(remote, time);
  if (!onFloor(roam, blow.building, blow.floor)) { hearBlow(remote, blow, time); return false; }
  if (typeof combat.canFight === 'function' && !combat.canFight(roam.world, [st.x, st.z], { interior: roam.inside.b })) return false;
  hearBlow(remote, blow, time);
  const inside = roam.inside;
  const fray = (inside.fray ??= new InteriorFray(roam, inside));
  const seen = fray.remoteBlow(blow);
  if (seen) fray.blowAtMe?.(blow);
  return seen;
}

/**
 * Where another player inside stands and what they hold. Kept for drawing them while the local
 * player is on the same floor (interior-guests.js).
 * @returns {boolean} whether it was used
 */
export function interiorPresence(roam, e) {
  const remote = e?.remote, st = remote?.state;
  const p = readIndoorPresence(e?.msg, combat.WEAPONS ?? {});
  if (!roam || !p || !indoorSender(remote, p.anim === 'down')) return false;
  const time = roam.time ?? 0;
  if (p.anim !== 'down' && time - (lastSeen.get(remote) ?? -Infinity) < 0.08) return false; // a fall always gets through
  lastSeen.set(remote, time);
  // Their door and ours: the same building is never a city block away.
  const me = roam.player;
  if (sameBuilding(roam, p.building) && Number.isFinite(me?.x) && Math.hypot(st.x - me.x, st.z - me.z) > 250) return false;
  hearPresence(remote, p, time);
  return true;
}

/** A gunshot through walls: a low thump with a short, dull crack. */
function muffledShot(sound, weapon, gain) {
  if (!sound?.ctx || !sound.enabled || typeof sound.noise !== 'function') return;
  const heavy = weapon === 'shotgun' ? 1.35 : weapon === 'rifle' ? 1.15 : 1;
  sound.noise(0.32 * heavy, { type: 'lowpass', freq: 320, q: 0.8, gain: gain * heavy });
  sound.noise(0.09, { type: 'bandpass', freq: 900, q: 1.1, gain: gain * 0.35 });
}
