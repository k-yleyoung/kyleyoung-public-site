import { h } from './hud-roam.js';
import { VENUES } from './town-progress.js';
import { CityNavigation, cityStreets, distanceText } from './city-navigation.js';
import { circuitGoalText, formatCircuitTime } from './circuit.js';
import { CATEGORIES, clusterPlayerPins, drawAtlas, icon, landmarkLabels } from './city-map-view.js';
import { giveBack } from './gpu-release.js';
import { GREEN_HILLS_PARKING, greenHillsPracticePath, joinWalkingAccess, nearbyWalkingAccess } from './atlas-destinations.js';

const DEV_HOST = globalThis.location?.origin === 'http://127.0.0.1:4187'; // the same gate as Street view (hud-roam.js)

/**
 * Developer teleport from the city map: lands on the nearest road point, facing along it (in a car), or on the exact
 * spot (on foot). A shared car is first released where it stands, so other players never see it jump across town.
 */
export function devTravel(r, [x, z], exact = false) {
  const parked = r.net?.online && r.myVehicle();
  if (parked) {
    const hint = r.vehicleExitHint(parked);
    if (hint) {
      r.hud.toast(hint);
      return null;
    }
    if (!r.exitVehicle()) return null;
    r.seatMotion = null;
  }
  let best = null,
    d = 150;
  if (!exact) for (const road of r.course.roads ?? []) (road.pts ?? []).forEach((p, i) => {
    const k = Math.hypot(p[0] - x, p[1] - z);
    if (k < d) {
      d = k;
      const q = road.pts[i + 1] ?? road.pts[i - 1] ?? p;
      best = [p[0], p[1], Math.atan2(q[0] - p[0], p[1] - q[1])];
    }
  });
  if (r.town?.atlas?.active) r.town.close();
  if (parked) r.hud.toast('Vehicle parked. Arriving on foot.');
  return r.teleport(...(best ?? [x, z]));
}
import { storefrontFor } from './storefronts.js';

const LEGACY_NORTHERN_PLACE_IDS = new Map([
  ['Resthaven Memorial Gardens', 'resthavenMemorialGardens'],
  ['Heritage Funeral Home', 'heritageFuneralHome'],
]);

const symbol = {
  rail: ['play','music'],
  glow: ['play','music'],
  kingdom: ['town', 'cafe'],
  boji: ['town', 'book'],
  roller: ['play', 'game'],
  seasons: ['town', 'home'],
  welcomeCenter: ['town', 'home'],
  buffet: ['town', 'cafe'],
  gallery: ['town', 'film'],
  garage: ['auto', 'car'],
  dealer: ['auto', 'car'],
  parts: ['auto', 'car'],
  fuel: ['auto', 'car'],
  ymca: ['play', 'ball'],
  lanes: ['play', 'game'],
  cinema: ['play', 'film'],
  careers: ['town', 'case'],
  realty: ['town', 'home'],
  drivein: ['town', 'cafe'],
  pizza: ['town', 'cafe'],
  coffee: ['town', 'cafe'],
  sonic: ['town', 'cafe'],
  pizzaHut: ['town', 'cafe'],
  tacoBell: ['town', 'cafe'],
  burgerKing: ['town', 'cafe'],
  mcdonalds: ['town', 'cafe'],
  museum: ['town', 'museum'],
  library: ['town', 'book'],
};
const text = (tag, cls, value) => h(tag, { class: cls, text: value });
const control = (id, name, fn) =>
  h('button', { type: 'button', 'aria-label': name, title: name, onclick: fn }, icon(id));
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const displayType = (place) => place.type[0].toUpperCase() + place.type.slice(1);
const PLAYER_ACTIVITY = { foot: 'On foot', vehicle: 'In a vehicle', swim: 'Swimming', interior: 'Indoors', golf: 'Golfing', down: 'Down' };

export class CityAtlas {
  constructor(town) {
    this.town = town;
    this.places = [];
    for (const [id, door] of Object.entries(town.doors)) {
      const v = VENUES[id];
      if (!v) continue;
      const [category, glyph] = symbol[id] ?? (door.openAir ? ['park', 'tree'] : ['town', 'bag']);
      this.places.push({ ...v, id, category, icon: glyph, pos: [door.x, door.z] });
    }
    const armory = town.r.doors?.find(({ b, allowed }) => allowed && storefrontFor(b)?.kind === 'armory');
    if (armory) this.places.push({ id: 'ridgeRailArmory', name: 'Rogers Pawn & Gun', type: 'equipment shop',
      note: 'See the collection and choose a finish at the counter.', category: 'town', icon: 'bag', pos: [armory.x, armory.z] });
    const tee = town.r.course.holes?.[0]?.tees?.[0]?.pos;
    if (tee)
      this.places.push({
        id: 'firstTee',
        name: 'Country Club first tee',
        type: 'golf course',
        note: 'Play three, nine or eighteen holes at the country club.',
        category: 'play',
        icon: 'flag',
        pos: tee.slice(0, 2),
      });
    for (const { plan } of town.r.circuits?.values() ?? []) {
      this.places.push({ id: plan.id, name: plan.name, type: 'time trial', category: 'play', icon: 'flag',
        pos: plan.gates[0].pos, note: plan.note });
    }
    const course = town.r.course;
    if (course.eastAtlas) {
      const greenHills = course.places.find((p) => p.name === 'Green Hills Golf Course');
      const round = course.golfCourses?.find((p) => p.id === 'green-hills');
      const danner = course.places.find((p) => p.name === 'Daryl Danner Memorial Park');
      if (greenHills) this.places.push({
        ...greenHills,
        // Guide arrivals to the parking-side approach visible in the atlas orthophoto.
        pos: round ? GREEN_HILLS_PARKING : greenHills.pos,
        id: 'greenHills',
        type: 'golf course',
        note: round ? 'Follow the path around the south side of the clubhouse to start a scored round.'
          : 'Explore the Green Hills grounds and cart paths in free roam.',
        category: 'play',
        icon: 'flag',
      });
      if (round?.clubhouse) this.places.push({ id: 'greenHillsClubhouse', name: 'Green Hills Clubhouse', type: 'clubhouse',
        pos: round.clubhouse.access, note: 'Start a round or practice at the pro shop. Golf carts are parked outside.',
        category: 'play', icon: 'pin' });
      if (round?.drivingRange) this.places.push({ id: 'greenHillsRange', name: round.drivingRange.name, type: 'driving range',
        pos: round.drivingRange.access, accessPath: greenHillsPracticePath(round.drivingRange.access, true),
        note: 'Practice on the grass tee or wet-weather mat.', category: 'play', icon: 'flag' });
      if (round?.puttingGreen) this.places.push({ id: 'greenHillsPuttingGreen', name: round.puttingGreen.name, type: 'putting green',
        pos: round.puttingGreen.access, accessPath: greenHillsPracticePath(round.puttingGreen.access),
        note: 'Practice short and long putts beside the clubhouse.', category: 'play', icon: 'flag' });
      if (danner) this.places.push({ ...danner, pos: danner.access ?? danner.pos, id: 'dannerPark', name: 'Danner Park', type: 'park',
        note: 'Ballfields, courts, and the walking trail off Litton Road.', category: 'park', icon: 'tree' });
    }
    if (course.southAtlas) {
      for (const [id, name, category, type, glyph] of [
        ['highwayJunction', 'US 36 / US 65 Interchange', 'auto', 'highway interchange', 'car'],
        ['silverMoon', 'Silver Moon Plaza', 'park', 'public plaza', 'tree'],
        ['courthouse', 'Livingston County Courthouse', 'town', 'civic landmark', 'home'],
      ]) {
        const mapped = course.places.find(place => place.name === name);
        if (mapped) this.places.push({ ...mapped, id, category, type, icon: glyph, note: '' });
      }
    }
    if (course.westernAtlas) {
      const edgewood = course.places.find((p) => p.name === 'Edgewood Cemetery');
      if (edgewood?.access) this.places.push({ ...edgewood, pos: edgewood.access, id: 'edgewoodCemetery',
        type: 'cemetery', note: 'Historic cemetery west of town, with lanes off Old Highway 190.',
        category: 'town', icon: 'pin' });
    }
    for (const place of course.northernPlaces ?? []) {
      const id = place.id ?? LEGACY_NORTHERN_PLACE_IDS.get(place.name) ?? `north:${place.name}`;
      this.places.push({ ...place, id, pos: place.access ?? place.pos,
        type: place.type ?? place.kind.replaceAll('_', ' '), category: 'town', icon: 'pin' });
    }
    const air = course.airportMap; // airport-ground-map.js: routes end in the terminal car park
    if (air) this.places.push({ id: 'airport', name: air.name, type: 'airport', category: 'play', icon: 'plane', pos: air.lot,
      note: 'Terminal, hangars and runway 14/32. Walk up to a parked plane to fly it.' });
    this.landmarks = landmarkLabels(course);
  }
  get active() {
    return !!this.panel?.isConnected;
  }
  get activeJob() {
    return this.town.state.active || this.town.r.streetJobs?.active || this.town.r.teeFavor?.active || this.town.r.circuit?.active;
  }
  place(id) {
    if (Array.isArray(id)) {
      const [x, z] = id;
      const { course, world } = this.town.r;
      const { minX, maxX, minZ, maxZ } = course.bounds;
      if (id.length !== 2 || !Number.isFinite(x) || !Number.isFinite(z) ||
          x < minX || x > maxX || z < minZ || z > maxZ ||
          world?.inBounds?.(x, z) === false) return undefined;
      return { id, name: 'Waypoint', category: 'all', icon: 'pin', pos: id };
    }
    return this.places.find((p) => p.id === id);
  }
  directions(x, z, pos, driving = false) {
    this.navigation ??= cityStreets(this.town.r.course);
    return this.navigation.directions(x, z, pos, driving);
  }
  routeFor(player, pos) {
    const { x, z, mode } = player;
    const driving = mode === 'vehicle';
    const path = this.places.find((place) =>
      place.accessPath && place.pos[0] === pos[0] && place.pos[1] === pos[1])?.accessPath;
    if (!driving && path) {
      const onFoot = nearbyWalkingAccess(this.town.r.world, [x, z], path);
      if (onFoot) return onFoot;
    }
    let streets;
    if (driving) {
      streets = this.directions(x, z, path?.[0] ?? pos, true);
    } else {
      this.walkingNavigation ??= new CityNavigation(this.town.r.course.roads, { walking: true });
      streets = this.walkingNavigation.directions(x, z, path?.[0] ?? pos);
    }
    return path ? joinWalkingAccess(streets, path) : streets;
  }
  visiblePlaces() {
    const query = this.search.value.trim().toLowerCase();
    return this.places.filter(
      (p) =>
        (this.category === 'all' || p.category === this.category) &&
        (!query || (p.name + ' ' + p.type + ' ' + p.note).toLowerCase().includes(query))
    );
  }
  open() {
    const town = this.town;
    for (const s of town.r.local?.crime.sites() ?? []) if (!this.places.some(p => p.name === s.name))
      this.places.push({ id: 'local:' + s.name, name: s.name, type: { guns: 'gun store', weed: 'dispensary', bank: 'bank' }[s.kind], note: 'Walk up to the door.', category: 'town', icon: 'bag', pos: s.pos });
    if (
      this.active ||
      town.r.player.mode === 'golf' ||
      town.r.player.mode === 'down' ||
      town.r.homeAccountOpen
    )
      return;
    town.modal();
    this.category = 'all';
    this.pointers = new Map();
    this.hits = [];
    this.layer ??= 'street';
    this.lastTick = null;
    this.width = 0;
    this.height = 0;
    const selected = town.r.streetJobs?.active ? null
      : town.r.circuit?.active ? town.r.circuit.plan.id : town.task?.[0] ?? town.waypoint;
    this.selected = this.place(selected) ?? null;
    this.canvas = h('canvas', {
      class: 'at-canvas at-aim',
      tabindex: 0,
      'aria-label': 'Chillicothe city map. Use arrow keys to pan and plus or minus to zoom. Press Enter to choose the center as a waypoint.',
    });
    this.search = h('input', {
      type: 'search',
      'aria-label': 'Search places',
      placeholder: 'Search places',
      oninput: () => this.filter(),
    });
    this.list = h('div', { class: 'at-list', 'aria-label': 'Destinations' });
    this.tally = text('span', 'at-tally', '');
    this.filters = h(
      'div',
      { class: 'at-filters', 'aria-label': 'Place categories' },
      ...Object.entries(CATEGORIES).map(([key, c]) =>
        h('button', {
          type: 'button',
          text: key === 'all' ? 'All' : c.name,
          'data-category': key,
          onclick: () => {
            this.category = key;
            this.filter();
          },
        })
      )
    );
    this.detail = h('section', {
      class: 'at-detail',
      'aria-label': 'Selected place',
      'aria-live': 'polite',
    });
    const searchBox = h('label', { class: 'at-search' }, icon('search'), this.search);
    const heading = h(
      'header',
      { class: 'at-heading' },
      text('p', 'at-locator', 'Livingston County · Missouri'),
      text('h1', 'at-title', 'Chillicothe')
    );
    const directory = h(
      'aside',
      { class: 'at-directory' },
      heading,
      h(
        'div',
        { class: 'at-browse' },
        searchBox,
        this.filters,
        h('div', { class: 'at-list-head' }, text('span', '', 'Places'), this.tally),
        this.list
      ),
      this.detail
    );
    this.browseButton = control('list', 'Browse places', () =>
      this.browse(!this.panel.classList.contains('at-browsing'))
    );
    this.browseButton.className = 'at-browse-button';
    this.browseButton.append('Places');
    this.browseButton.setAttribute('aria-expanded', 'false');
    const layerRow = h('div', { class:'at-layers', role:'group', 'aria-label':'Map imagery' });
    if (town.r.view?.textures?.aerial?.image) {
      for (const [id,label] of [['street','Street'],['aerial','Aerial']]) layerRow.append(h('button', {
        type:'button', text:label, 'aria-pressed':String(this.layer===id), 'data-layer':id, onclick:()=>{
          this.layer=id;
          for(const b of layerRow.children)b.setAttribute('aria-pressed',String(b.dataset.layer===id));
          this.credit.hidden=id!=='aerial';this.schedule();
        }
      }));
    }
    this.credit = h('span',{class:'at-photo-credit',hidden:this.layer!=='aerial',text:town.r.course.imagery??'Aerial photography'});
    this.notice = h('p', { class: 'at-notice', role: 'status', 'aria-atomic': 'true' });
    const close = control('close', 'Close city map', () => town.close());
    close.className = 'at-close';
    this.pinButton = control('pin', 'Choose waypoint at map center', () => this.selectPoint(this.width / 2, this.height / 2));
    this.playerLayer = h('div', { class: 'at-player-layer', role: 'group', 'aria-label': 'Players on the map' });
    this.playerMarkers = new Map();
    this.playerRefreshAt = -Infinity;
    this.onlineCount = h('span', { class: 'at-online-count', role: 'status' });
    this.rosterButton = h('button', { class: 'at-online-button', type: 'button', hidden: true,
      'aria-label': 'Players on the city map', 'aria-controls': 'at-roster', 'aria-expanded': 'false',
      onclick: () => this.togglePlayerRoster(this.playerRoster.hidden) }, this.onlineCount);
    this.rosterRows = new Map();
    this.rosterList = h('div', { class: 'at-roster-list' });
    this.rosterEmpty = text('p', 'at-empty', 'Nobody else is here yet.');
    this.rosterClose = control('close', 'Close player list', () => this.togglePlayerRoster(false));
    this.playerRoster = h('section', { class: 'at-roster', id: 'at-roster', 'aria-label': 'City map players', hidden: true },
      h('header', {}, text('strong', '', 'Players'), this.rosterClose),
      this.rosterList, this.rosterEmpty);
    this.fitPlayersButton = control('players', 'Show all players', () => this.fitPlayers());
    this.fitPlayersButton.hidden = true;
    this.stage = h(
      'div',
      { class: 'at-stage' },
      this.canvas,
      h('span', { class: 'at-crosshair', 'aria-hidden': 'true' }),
      this.playerLayer,
      h(
        'div',
        { class: 'at-top' },
        h(
          'div',
          { class: 'at-map-title' },
          h('div', { class: 'at-map-heading' }, text('span', 'at-north', 'N'), text('span', '', 'City map'), this.rosterButton),
          h('a', { class: 'at-school-link', href: '/golf/school-rooms.html', target: '_blank', rel: 'noopener', text: 'School interiors' })
        ),
        h('div', { class: 'at-top-actions' }, layerRow, this.browseButton, close)
      ),
      this.playerRoster,
      this.credit,
      this.notice,
      h(
        'div',
        { class: 'at-map-tools' },
        this.pinButton,
        control('plus', 'Zoom in', () => this.zoom(1.4)),
        control('minus', 'Zoom out', () => this.zoom(1 / 1.4)),
        control('locate', 'Center on player', () => this.centerPlayer()),
        this.fitPlayersButton,
        control('fit', 'Show whole city', () => this.fitCity())
      )
    );
    this.panel = h(
      'section',
      {
        class: 'city-atlas',
        role: 'dialog',
        'aria-modal': 'true',
        'aria-label': 'Chillicothe city map',
        onkeydown: (e) => this.key(e),
      },
      directory,
      this.stage
    );
    town.panel = this.panel;
    town.hud.open(this.panel);
    this.gestures();
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(this.stage);
    this.resize();
    this.filter();
    this.detailView();
    this.canvas.focus({ preventScroll: true });
  }
  dispose() {
    this.observer?.disconnect();
    this.observer = null;
    this.photoTiles?.clear();
    this.photoTiles = null;
    giveBack(this.town.r.view?.textures?.aerial);
    if (this.refresh) cancelAnimationFrame(this.refresh);
    this.refresh = 0;
    this.panel = null;
    this.pointers?.clear();
    this.playerMarkers?.clear();
    this.rosterRows?.clear();
  }
  browse(open) {
    this.panel.classList.toggle('at-browsing', open);
    this.browseButton.setAttribute('aria-expanded', String(open));
    if (!open) this.canvas.focus({ preventScroll: true });
  }
  filter() {
    for (const btn of this.filters.children)
      btn.setAttribute('aria-pressed', String(btn.dataset.category === this.category));
    const places = this.visiblePlaces().sort((a, b) => a.name.localeCompare(b.name));
    this.tally.textContent = String(places.length);
    this.list.replaceChildren(
      ...places.map((place) => {
        const indicator = h('span', { class: 'at-symbol' }, icon(place.icon));
        indicator.style.color = CATEGORIES[place.category].colour;
        const b = h(
          'button',
          {
            type: 'button',
            'data-place': place.id,
            class: 'at-place',
            'aria-pressed': String(place === this.selected),
            onclick: () => this.select(place, true),
          },
          indicator,
          h('span', {}, text('strong', '', place.name), text('small', '', displayType(place))),
          text('i', '', '›')
        );
        return b;
      })
    );
    if (!places.length) this.list.append(text('p', 'at-empty', 'No matching places.'));
    this.schedule();
  }
  select(place, frame) {
    this.selected = place;
    this.notice.textContent = '';
    this.canvas.classList.remove('at-aim');
    this.browse(false);
    for (const b of this.list.querySelectorAll('[data-place]'))
      b.setAttribute('aria-pressed', String(b.dataset.place === place.id));
    this.detailView();
    if (frame) this.frameRoute();
    this.schedule();
  }
  selectPoint(x, y) {
    const place = this.place(this.worldAt(x, y));
    if (!place) {
      this.notice.textContent = 'Choose a point inside the playable city.';
      return false;
    }
    this.select(place, false);
    return true;
  }
  focusPlayer(id, center = false) {
    if (!this.active) return false;
    const p = this.town.r.net?.mapPeers().find(peer => peer.id === id);
    if (!p) return false;
    const place = this.place([p.x, p.z]);
    if (!place) return false;
    if (center) {
      this.cx = p.x;
      this.cz = p.z;
      this.scale = Math.max(this.scale, 0.9);
      this.constrain();
    }
    this.select({ ...place, name: p.name, peerId: id }, false);
    if (!center) this.playerMarkers.get(id)?.button.focus({ preventScroll: true });
    return true;
  }
  fitPlayers() {
    const { r } = this.town;
    const peers = r.net?.mapPeers();
    if (!peers?.length) return;
    let minX = r.player.x, maxX = minX, minZ = r.player.z, maxZ = minZ;
    for (const p of peers) {
      minX = Math.min(minX, p.x);
      maxX = Math.max(maxX, p.x);
      minZ = Math.min(minZ, p.z);
      maxZ = Math.max(maxZ, p.z);
    }
    this.cx = (minX + maxX) * 0.5;
    this.cz = (minZ + maxZ) * 0.5;
    this.scale = Math.min(1.8, (this.width * 0.72) / Math.max(80, maxX - minX), (this.height * 0.68) / Math.max(80, maxZ - minZ));
    this.constrain();
    this.schedule();
  }
  renderPeers(now = performance.now(), force = false) {
    if (!this.width || !this.height || (!force && now - this.playerRefreshAt < 100)) return;
    this.playerRefreshAt = now;
    const net = this.town.r.net;
    const amount = net?.online ? `${net.activePlayers} online` : '';
    if (this.onlineCount.textContent !== amount) this.onlineCount.textContent = amount;
    this.rosterButton.hidden = !amount;
    if (!amount && !this.playerRoster.hidden) this.togglePlayerRoster(false, this.canvas);
    const peers = net?.mapPeers() ?? [];
    this.fitPlayersButton.hidden = !peers.length;
    if (!this.playerRoster.hidden) this.renderPlayerRoster(net.players(), peers);
    const pins = peers.map(p => ({
      id: p.id, x: Math.round((p.x - this.cx) * this.scale + this.width / 2),
      y: Math.round((p.z - this.cz) * this.scale + this.height / 2),
    })).filter(({ x, y }) => x >= 0 && y >= 0 && x <= this.width && y <= this.height);
    const groups = new Map(clusterPlayerPins(pins).map(group => [group.ids[0], group]));
    const active = new Set();
    for (const p of peers) {
      active.add(p.id);
      let marker = this.playerMarkers.get(p.id);
      if (!marker) {
        const label = text('span', 'at-peer-name', '');
        const count = h('span', { class: 'at-peer-count', 'aria-hidden': 'true', hidden: true });
        const button = h('button', { type: 'button', class: 'at-peer', onclick: () => {
          if (marker.group.ids.length > 1) this.togglePlayerRoster(true, button, marker.group.ids);
          else this.focusPlayer(p.id);
        } }, label, count);
        this.playerLayer.append(button);
        marker = { button, label, count };
        this.playerMarkers.set(p.id, marker);
      }
      const { button, label, count } = marker;
      const group = groups.get(p.id);
      if (!group && button === document.activeElement) this.canvas.focus({ preventScroll: true });
      button.hidden = !group;
      if (!group) continue;
      marker.group = group;
      const { x, y, ids } = group;
      const transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
      if (button.style.transform !== transform) button.style.transform = transform;
      if (marker.color !== p.color) { button.style.setProperty('--peer-color', p.color); marker.color = p.color; }
      const clustered = ids.length > 1;
      const labelText = clustered ? `${ids.length} players` : p.name;
      if (label.textContent !== labelText) label.textContent = labelText;
      if (clustered && count.textContent !== String(ids.length)) count.textContent = String(ids.length);
      count.hidden = !clustered;
      button.classList.toggle('at-peer-cluster', clustered);
      const activity = PLAYER_ACTIVITY[p.mode];
      const description = activity ? `${p.name} · ${activity}` : p.name;
      const title = clustered ? `Show ${ids.length} nearby players` : description;
      if (button.title !== title) { button.title = title; button.setAttribute('aria-label', clustered ? title : `Locate ${description}`); }
      const selected = String(ids.includes(this.selected?.peerId));
      if (button.getAttribute('aria-pressed') !== selected) button.setAttribute('aria-pressed', selected);
    }
    for (const [id, marker] of this.playerMarkers) {
      if (active.has(id)) continue;
      if (marker.button === document.activeElement) this.canvas.focus({ preventScroll: true });
      marker.button.remove();
      this.playerMarkers.delete(id);
    }
  }
  togglePlayerRoster(open, trigger = this.rosterButton, ids = []) {
    this.playerRoster.hidden = !open;
    this.rosterButton.setAttribute('aria-expanded', String(open));
    if (open) {
      this.rosterReturnFocus = trigger;
      this.renderPeers(performance.now(), true);
      const first = ids.map(id => this.rosterRows.get(id)?.button).find(Boolean);
      (first ?? this.rosterList.querySelector('button:not(:disabled)') ?? this.rosterClose).focus({ preventScroll: true });
    } else {
      const returnTo = trigger === this.rosterButton ? this.rosterReturnFocus : trigger;
      (returnTo?.isConnected && !returnTo.hidden ? returnTo : this.canvas).focus({ preventScroll: true });
      this.rosterReturnFocus = null;
    }
  }
  renderPlayerRoster(players, peers) {
    const positions = new Map(peers.map(p => [p.id, p]));
    const active = new Set();
    for (const p of players) {
      if (p.me || !p.connected) continue;
      active.add(p.id);
      const at = positions.get(p.id);
      let entry = this.rosterRows.get(p.id);
      if (!entry) {
        const name = text('strong', '', '');
        const detail = text('small', '', '');
        const dot = h('i', { class: 'at-roster-dot', 'aria-hidden': 'true' });
        const button = h('button', { class: 'at-place', type: 'button', onclick: () => {
          if (this.focusPlayer(p.id, true)) this.togglePlayerRoster(false, this.canvas);
        } }, dot, h('span', {}, name, detail), icon('locate'));
        this.rosterList.append(button);
        entry = { name, detail, dot, button };
        this.rosterRows.set(p.id, entry);
      }
      const summary = at ? [PLAYER_ACTIVITY[at.mode], distanceText(p.distance)].filter(Boolean).join(' · ') : 'Locating player…';
      if (entry.name.textContent !== p.name) entry.name.textContent = p.name;
      if (entry.detail.textContent !== summary) entry.detail.textContent = summary;
      if (entry.color !== p.color) { entry.dot.style.backgroundColor = p.color; entry.color = p.color; }
      entry.button.disabled = !at;
    }
    for (const [id, entry] of this.rosterRows) {
      if (active.has(id)) continue;
      if (entry.button === document.activeElement) this.rosterClose.focus({ preventScroll: true });
      entry.button.remove();
      this.rosterRows.delete(id);
    }
    this.rosterEmpty.hidden = active.size > 0;
  }
  detailView() {
    const t = this.town,
      p = t.r.player,
      sel = this.selected,
      job = this.activeJob;
    this.pinButton.hidden = !!job;
    const circuit = sel && t.r.circuits?.get(sel.id);
    const current = t.r.circuit;
    const active = current?.active ? t.r.circuitObjective()
      : t.r.streetJobs?.active ? t.r.streetJobs.objective()
      : t.objective() ?? (t.r.teeFavor?.active ? t.r.firstTeeObjective() : null);
    this.jobPos = active?.pos;
    const missionHere = !!sel && job && (t.task?.[0] === sel.id || (current?.active && circuit === current));
    const preview = circuit && !missionHere;
    this.path = preview ? circuit.plan : sel && !missionHere ? this.routeFor(p, sel.pos) : (active?.navigation ?? active);
    this.routeColour = preview ? circuit.plan.colour : (!sel || missionHere) ? active?.colour : null;
    const isMarked = !!sel && sel.id === t.waypoint;
    const point = Array.isArray(sel?.id);
    const routeLabel = p.mode !== 'vehicle' ? 'Walking route'
      : sel?.accessPath ? 'Drive and walk' : 'Driving route';
    const markerLabel = sel
      ? isMarked
        ? 'Marked destination'
        : job
          ? (missionHere ? 'Current objective' : 'Place details')
          : (this.path ? (preview ? 'Route preview' : routeLabel) : point ? 'Map waypoint' : 'Place details')
      : job
        ? 'Current objective'
        : 'Map key';
    if (!sel && !job) {
      this.detail.replaceChildren(
        text('p', 'at-kicker', markerLabel),
        text('p', 'at-description', 'Select a place or choose a waypoint on the map.'),
        h(
          'div',
          { class: 'at-legend' },
          h('span', {}, text('i', 'at-player-key', '▲'), 'Your position'),
          h('span', {}, text('i', 'at-peer-key', '◆'), 'Other players'),
          h('span', {}, text('i', 'at-route-key', ''), routeLabel)
        )
      );
      return;
    }
    const d = this.path?.distance;
    const readout = sel && Number.isFinite(d) ? distanceText(d) : point
      ? distanceText(Math.hypot(p.x - sel.pos[0], p.z - sel.pos[1])) + ' direct'
      : null;
    const heading = h(
      'div',
      { class: 'at-detail-head' },
      text('p', 'at-kicker', markerLabel),
      readout ? text('span', 'at-distance', readout) : null
    );
    const parts = [heading, text('h2', '', sel?.name ?? active?.title ?? 'First Tee Favor')];
    const accessNote = sel?.accessPath && this.path
      ? p.mode === 'vehicle' ? 'Park by the Green Hills clubhouse, then follow the dashed path on foot.'
        : 'Follow the dashed cart path to the practice area.'
      : '';
    const description = sel?.peerId ? 'Waypoint preview at the selected player’s position.' : point
      ? (job ? 'Your current objective has priority.' : this.path ? '' : 'Street route unavailable for this point.')
      : ((missionHere ? active?.text : accessNote || sel?.note) ?? active?.text);
    if (description) parts.push(text('p', 'at-description', description));
    const focused = this.detail.contains(document.activeElement) ? document.activeElement : null;
    let route, rivals, riders;
    if (circuit) {
      const ghostMs = circuit.replay?.splits.at(-1);
      const target = circuitGoalText(circuit.plan.id, t.state?.circuits?.[circuit.plan.id]?.tier);
      if (target) parts.push(text('p', 'at-description', target));
      if (circuit.bestMs !== null) parts.push(text('p', 'at-description', 'Personal best · ' + formatCircuitTime(circuit.bestMs)));
      if (!job) parts.push(text('p', 'at-description', ghostMs === undefined ? 'Finish a run to unlock your ghost.'
        : ghostMs === circuit.bestMs ? 'Race your personal-best ghost.' : 'Ghost pace · ' + formatCircuitTime(ghostMs)));
    }
    if (circuit && circuit === current && current.active) {
      route = h('button', { type: 'button', class: 'at-action', onclick: () => { t.r.stopCircuit(); t.close(); } },
        icon('close'), t.r.together?.race.racing ? 'Leave the race' : 'Cancel time trial');
    } else if (circuit && !job) {
      route = h('button', { type: 'button', class: 'at-action', onclick: () => t.r.startCircuit(circuit.plan.id) },
        icon('flag'), 'Start time trial');
      // The same course against rivals, for money (street-race.js).
      const { race } = t.r.together ?? {}, { plan } = circuit;
      if (race && plan.entry) {
        const pays = race.prizes(plan, race.rivals + 1);
        parts.push(text('p', 'at-description', 'Street race · $' + plan.entry + ' to enter · pays $' + pays.join(', $') + (plan.night ? ' · after dark' : '')));
        const enter = (ride) => h('button', { type: 'button', class: 'at-action', 'data-action': ride === 'cars' ? 'race' : 'ride', onclick: () => {
          const why = race.enter(plan.id, race.rivals, ride);
          if (why) this.notice.textContent = why;
        } }, icon('car'), 'Race ' + race.rivals + (ride === 'cars' ? ' drivers' : ' motorcycles'));
        rivals = enter('cars');
        riders = enter('bikes');
      }
    } else if (sel && !job) {
      const clearLabel = point ? 'Clear waypoint' : 'Clear route';
      const setLabel = point ? 'Set waypoint' : this.path ? 'Set route' : 'Mark place';
      route = h(
        'button',
        {
          type: 'button',
          class: 'at-action',
          onclick: () => {
            t.waypoint = isMarked ? null : sel.id;
            t.r.mapClock = 0;
            t.close();
            if (point) t.hud.toast(isMarked ? 'Waypoint cleared' : 'Waypoint set');
            else t.hud.toast(isMarked ? 'Route cleared' : 'Marked · ' + sel.name);
          },
        },
        icon(isMarked ? 'close' : 'route'),
        isMarked ? clearLabel : setLabel
      );
    }
    // Travel across town: Grand River Cab (phone-taxi.js) comes to the curb and drives you there.
    let cab;
    if (sel && !sel.peerId && t.r.phone?.bookCab) {
      cab = h('button', { type: 'button', class: 'at-action', 'data-action': 'cab', onclick: () => {
        const res = t.r.phone.bookCab({ name: point ? 'your pin' : sel.name, pos: sel.pos });
        if (!res.ok) { this.notice.textContent = res.message; return; }
        t.close();
        t.hud.toast(res.message);
      } }, icon('car'), 'Call a cab here');
    }
    // Developers only, on the street-view host (hud-roam.js): jump straight there.
    const jump = sel && DEV_HOST && !sel.peerId ? h('button', { type: 'button', class: 'at-action', onclick: () => {
      t.close();
      void devTravel(t.r, sel.pos, !t.r.myVehicle?.());
    } }, icon('locate'), 'Teleport (dev)') : null;
    let feedback;
    if (sel && !sel.peerId) {
      const place = point ? `City map pin (${sel.pos.map(n => n.toFixed(1)).join(', ')})` : sel.name;
      const params = new URLSearchParams({ kind: 'map', place });
      feedback = h('a', { class: 'at-feedback', target: '_blank', rel: 'noopener',
        href: `/golf/feedback.html?${params}`, text: 'Send map feedback' });
    }
    if (route || cab || jump || feedback) parts.push(h('div', { class: 'at-detail-actions' }, rivals, riders, route, cab, jump, feedback));
    this.detail.replaceChildren(...parts);
    if (focused) ((focused.matches('.at-feedback') ? feedback : focused.dataset.action === 'cab' ? cab : focused.dataset.action === 'race' ? rivals : focused.dataset.action === 'ride' ? riders : route) ?? this.canvas).focus({ preventScroll: true });
  }
  resize() {
    const box = this.stage.getBoundingClientRect(),
      w = Math.round(box.width),
      h = Math.round(box.height);
    if (!w || !h) return;
    const first = !this.width;
    this.width = w;
    this.height = h;
    const b = this.town.r.course.bounds;
    this.minimum = 0.94 * Math.min(w / (b.maxX - b.minX), h / (b.maxZ - b.minZ));
    if (first) {
      const p = this.town.r.player;
      this.scale = Math.max(this.minimum, clamp(w / 1300, 0.42, 0.8));
      this.cx = p.x - (w * 0.13) / this.scale;
      this.cz = p.z;
      if (this.selected) this.frameRoute();
    }
    this.constrain();
    this.schedule();
  }
  constrain() {
    const b = this.town.r.course.bounds;
    this.scale = clamp(this.scale, this.minimum, 3.5);
    const bound = (v, lo, hi, pixels) => {
      const half = pixels / (2 * this.scale);
      return 2 * half > hi - lo ? (lo + hi) / 2 : clamp(v, lo + half, hi - half);
    };
    this.cx = bound(this.cx, b.minX, b.maxX, this.width);
    this.cz = bound(this.cz, b.minZ, b.maxZ, this.height);
  }
  worldAt(x, y) {
    return [this.cx + (x - this.width / 2) / this.scale, this.cz + (y - this.height / 2) / this.scale];
  }
  zoom(factor, x = this.width / 2, y = this.height / 2) {
    const point = this.worldAt(x, y);
    this.scale = clamp(this.scale * factor, this.minimum, 3.5);
    this.cx = point[0] - (x - this.width / 2) / this.scale;
    this.cz = point[1] - (y - this.height / 2) / this.scale;
    this.constrain();
    this.schedule();
  }
  centerPlayer() {
    const p = this.town.r.player;
    this.cx = p.x;
    this.cz = p.z;
    this.scale = Math.max(this.scale, 0.9);
    this.constrain();
    this.schedule();
  }
  fitCity() {
    this.scale = this.minimum;
    this.constrain();
    this.schedule();
  }
  frameRoute() {
    if (!this.selected || !this.width) return;
    const p = this.town.r.player,
      points = this.path?.route?.length ? this.path.route : [[p.x, p.z], this.selected.pos];
    const xx = points.map((v) => v[0]),
      zz = points.map((v) => v[1]),
      lo = Math.min(...xx),
      hi = Math.max(...xx),
      top = Math.min(...zz),
      bot = Math.max(...zz);
    this.cx = (lo + hi) / 2;
    this.cz = (top + bot) / 2;
    this.scale = clamp(
      Math.min(
        (this.width - 84) / Math.max(hi - lo, 230),
        (this.height - 134) / Math.max(bot - top, 230)
      ),
      this.minimum,
      1.15
    );
    this.constrain();
    this.schedule();
  }
  schedule() {
    if (this.refresh || !this.active) return;
    this.refresh = requestAnimationFrame(() => {
      this.refresh = 0;
      if (this.active) {
        drawAtlas(this);
        this.renderPeers(performance.now(), true);
      }
    });
  }
  tick() {
    const t = this.town, p = t.r.player;
    const mission = t.r.streetJobs?.active ? t.r.streetJobs.run.stop
      : t.r.circuit?.active ? t.r.circuit.plan.id : t.task?.[0] ?? t.r.teeFavor?.active;
    this.renderPeers();
    // A coasting vehicle and live mission can move while a player is looking at the atlas.
    if (
      !this.lastTick ||
      Math.hypot(this.lastTick.x - p.x, this.lastTick.z - p.z) > 3 ||
      this.lastTick.mission !== mission || this.lastTick.waypoint !== t.waypoint || this.lastTick.mode !== p.mode
    ) {
      this.lastTick = { x: p.x, z: p.z, mission, waypoint: t.waypoint, mode: p.mode };
      this.detailView();
      this.schedule();
    }
  }
  key(e) {
    if (e.key === 'Enter' && e.repeat) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    if (e.key === 'Tab') {
      const items = [...this.panel.querySelectorAll('button, input, a[href], [tabindex="0"]')].filter(el => !el.disabled && el.getClientRects().length);
      const first = items[0], last = items.at(-1);
      if (e.shiftKey && e.target === first || !e.shiftKey && e.target === last) {
        e.preventDefault(); (e.shiftKey ? last : first)?.focus();
      }
      e.stopPropagation(); return;
    }
    if (e.code === 'KeyO' || e.code === 'KeyH') e.stopPropagation();
    if (e.key === 'Escape' && !this.playerRoster.hidden) {
      e.preventDefault();
      e.stopPropagation();
      this.togglePlayerRoster(false);
      return;
    }
    if (e.key === 'Escape' || (e.code === 'KeyM' && e.target !== this.search)) {
      e.preventDefault();
      e.stopPropagation();
      this.town.close();
      return;
    }
    if (e.target !== this.canvas) return;
    const delta = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key];
    if (delta) {
      this.cx += (delta[0] * 80) / this.scale;
      this.cz += (delta[1] * 80) / this.scale;
      this.constrain();
      this.schedule();
    } else if (e.key === '+' || e.key === '=') this.zoom(1.4);
    else if (e.key === '-') this.zoom(1 / 1.4);
    else if (e.key === 'Enter') {
      if (this.selectPoint(this.width / 2, this.height / 2))
        this.detail.querySelector('.at-action')?.focus({ preventScroll: true });
    } else return;
    if (e.key !== 'Enter') this.canvas.classList.add('at-aim');
    e.preventDefault();
    e.stopPropagation();
  }
  gestures() {
    const c = this.canvas,
      here = (e) => {
        const r = c.getBoundingClientRect();
        return [e.clientX - r.left, e.clientY - r.top];
      };
    const pair = () => {
      const [a, b] = this.pointers.values();
      return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) };
    };
    c.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        this.zoom(Math.exp(clamp(-e.deltaY * 0.002, -0.7, 0.7)), ...here(e));
      },
      { passive: false }
    );
    c.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      c.classList.remove('at-aim');
      c.setPointerCapture(e.pointerId);
      const [x, y] = here(e);
      this.pointers.set(e.pointerId, { x, y, ox: x, oy: y, moved: false });
      if (this.pointers.size > 1) for (const p of this.pointers.values()) p.moved = true;
    });
    c.addEventListener('pointermove', (e) => {
      const p = this.pointers.get(e.pointerId);
      if (!p) return;
      const old = this.pointers.size === 2 ? pair() : null,
        [x, y] = here(e),
        dx = x - p.x,
        dy = y - p.y;
      p.x = x;
      p.y = y;
      if (Math.hypot(x - p.ox, y - p.oy) > 4) p.moved = true;
      if (old) {
        const n = pair();
        this.cx -= (n.x - old.x) / this.scale;
        this.cz -= (n.y - old.y) / this.scale;
        if (old.d > 2 && n.d > 2) this.zoom(n.d / old.d, n.x, n.y);
      } else if (p.moved) {
        this.cx -= dx / this.scale;
        this.cz -= dy / this.scale;
      }
      this.constrain();
      this.schedule();
    });
    c.addEventListener('pointerup', (e) => {
      const p = this.pointers.get(e.pointerId);
      this.pointers.delete(e.pointerId);
      if (!p || p.moved) return;
      const [x, y] = here(e);
      if (Math.hypot(x - p.ox, y - p.oy) > 4) return;
      const target = this.hits.find((h) => Math.hypot(h.x - x, h.y - y) <= h.r);
      if (target) this.select(target.place, false);
      else this.selectPoint(x, y);
    });
    c.addEventListener('pointercancel', (e) => this.pointers.delete(e.pointerId));
  }
}
