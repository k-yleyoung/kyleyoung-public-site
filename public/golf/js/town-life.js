import { isBike, isPedalled } from './bike-designs.js';
import { DEALER_PLACE, bikeId, bikeNumber, reseatBike } from './bike-places.js';
import { hashId, playerNumber } from './home-net.js';
import { squareActivity } from './square-activities.js';
import { openSparring } from './sparring-view.js';
import { MoonlightRun } from './moonlight-run.js';
import { jetpack } from './skyline-view.js';
import * as THREE from 'three';
import { VehicleViews } from './vehicles-view.js';
import { h } from './hud-roam.js';
import { padMenuButtons } from './input.js';
import { VEHICLES, CRAWLER_DEMO_ID, PIONEER, vehicleTrim, newVehicle, vehicleStep, doorPosition } from './vehicle.js';
/** Randy’s cars for sale beyond the two demonstrators (park:8000, park:7999), in yardPlan(...).stock order. */
const FLOOR_STOCK_IDS = ['park:7996', 'park:7997', 'park:7998'];
import { GAME_NAMES } from './town-games.js';
import { TownGameView } from './town-game-view.js';
import { CarRadio } from './town-radio.js';
import { CHAPTERS, RIDER_CHAPTERS, TAPE_CHAPTERS, TAPE_STATIONS } from './town-tape.js';
import { RIDERS } from './street-riders.js';
import { TapeView } from './town-tape-view.js';
import { CinemaProjector, screenFilm } from './town-cinema.js';
import { CityAtlas } from './city-atlas.js';
import { distanceText, drivingInstruction } from './city-navigation.js';
import { ParkPassport } from './park-passport.js';
import { TownWorkshop, carName } from './town-workshop.js';
import { wildlifeJournal } from './wildlife-journal.js';
import { FLEET } from './airshow-fleet.js';
import { previewAircraft } from './municipal-ramp.js';
import { previewCar } from './garage-model.js';
import { RealtyDesk } from './town-realty.js';
import { PARK_SHOPS, SWATCHES, cardSwatch } from './park-center.js';
import { layoutFor } from './interiors.js';
import { EXHIBITS, exhibitPicture } from './town-museum.js';
import {
  DEALER_STOCK, DEALER_CATALOG,
  DEMO_ID,
  activeStep,
  JOBS,
  LapSwim,
  PAINTS,
  PRICES,
  ROAD_CARS,
  VENUES,
} from './town-progress.js';
import { floorBays, stationRoom, townStations, venueKey } from './town-stations.js';
import { pickupOrder } from './town-supercenter.js';
import { openServiceCounter } from './service-venue-menu.js';
import { arcadeTenant } from './retail.js';
import { attachRetailDisplays } from './retail-displays.js';
import { retailCounter, shopDirectory } from './retail-view.js';
import { CityGoals } from './city-goals-view.js';
import { FIELD_STEPS, TapeField } from './town-tape-field.js';
import { dealerLot } from './town-dealer-lot.js';

const btn = (text, onclick, disabled = false, primary = false) =>
  h('button', { type: 'button', class: 'btn' + (primary ? ' primary' : ''), text, disabled, onclick });
const row = (...content) => h('div', { class: 'town-actions' }, ...content);
const health = (v) =>
  v.wrecked ? 0 : Math.max(0, Math.min(100, Math.round((v.health * 100) / VEHICLES[v.kind].health)));
const xy = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const keyIsGarage = (b) => venueKey(b) === 'garage';
// RoamNet.release leaves even a private garage:pN:slot in the host's world.
// Neither leaving the driver's seat nor sending a pose retires that car.
const roomActive = r => !!(r.net?.session || r.net?.online || r.net?.reconnecting);
const ROOM_CHECK_IN = 'Car check-in is available only offline. This room can’t remove parked cars for every player.';
const garageViews = new WeakMap();
const sameGarageCar = (a, b) => a && b && a.id === b.id && a.kind === b.kind &&
  a.colour === b.colour && a.condition === b.condition &&
  !!a.tune === !!b.tune && !!a.tires === !!b.tires && !!a.brakes === !!b.brakes;
const bayLabel = (car, i) => 'Bay ' + (i + 1) + ' · ' + (car ? carName(car) : 'Empty');
const LOT_REACH = 2.4;
const CHAPTER_THANKS = {
  sisterTape: 'June called. She CALLED. She said the pie part made her cry and I am not to let it go to my head. It has gone to my head. Thank you.',
  gutterGals: 'You are a Gutter Gal now, there is no way out of it. The truck keys are on the visor. It pulls left.',
};

export class TownLife {
  constructor(roam) {
    this.r = roam;
    this.wallet = roam.wallet;
    this.hud = roam.hud;
    this.guidePage = 'goals';
    this.heist = new MoonlightRun(this);
    this.issued = new Map();
    this.laps = new LapSwim();
    this.radio = new CarRadio(roam.game.sound);
    this.tapeView = new TapeView(this);
    this.tapeField = new TapeField(this);
    this.nextConditionSave = 0;
    this.savingCondition = false;
    this.doors = {};
    this.museum = roam.course.buildings.find((b) => b.venue === 'museum');
    this.stock = new Map();
    for (const v of roam.vehicles.values()) {
      if (v.id.startsWith('park:'))
        this.stock.set(v.id, { kind: v.kind, colour: v.colour, x: v.x, z: v.z, heading: v.heading });
    }
    for (const door of roam.doors) {
      const key = venueKey(door.b);
      if (key && door.allowed && !this.doors[key]) this.doors[key] = door;
    }
    if (!this.doors.dealer) {
      const lot = dealerLot(roam);
      if (lot) this.doors.dealer = lot;
    }
    this.parkPassport = new ParkPassport(this);
    this.atlas = new CityAtlas(this);
    this.hud.on('city-map', () => this.atlas.open());
    try { this.goals = new CityGoals(this); } catch (err) { console.error('City goals are off:', err); } // city-goals-view.js
    this.hud.on('city-goals', () => { this.guidePage = 'goals'; this.guide(); });
    this.workshop = new TownWorkshop(this);
    this.realty = new RealtyDesk(this);
    this.prepareDemonstrator();
    this.prepareDemonstrator(null, CRAWLER_DEMO_ID);
    this.prepareFloorStock();
    this.hud.on('town-guide', () => this.guide());
    this.hud.on('car-radio', () => this.tapeView.radioMenu());
    roam.on('enter', (e) => {
      if (e.vehicleId) {
        this.lastDriven = e.vehicleId;
        const slot = this.slotFor(e.vehicleId);
        if (slot >= 0) this.applyCar(roam.myVehicle(), this.state.bays[slot], false);
      }
      if (e.building != null && roam.inside) this.attachInterior(roam.inside);
    });
    roam.on('exit', (e) => {
      if (e.building != null && (this.game || this.panel?.isConnected)) this.close();
      if (!e.vehicleId) return;
      const slot = this.slotFor(e.vehicleId),
        car = this.state.bays[slot],
        v = roam.vehicles.get(e.vehicleId);
      if (car && v) void this.update({ type: 'condition', slot, id: car.id, value: health(v) });
    });
  }
  get state() {
    return this.wallet.town;
  }
  /** The id a bay's car goes by outside. A bike's says which bike it is (bike-places.js). */
  privateId(slot, seat = this.r.net?.me ?? 'p1') {
    const bays = this.state.bays;
    if (!isBike(bays[slot]?.kind)) return 'garage:' + seat + ':' + slot;
    // Reserve live bikes first. Emptying an earlier bay must not renumber a
    // bike already on the street. Allocate the rest in bay order, not checkout order.
    const owner = playerNumber(seat), numbers = [];
    for (const [i, v] of this.issued ?? []) {
      if (!isBike(v.kind) || v.trimId !== bays[i]?.id || this.r.vehicles.get(v.id) !== v) continue;
      const n = reseatBike(Number(v.id.slice(5)), owner);
      const other = this.r.vehicles.get('park:' + n);
      if (!other || other === v) numbers[i] = n;
    }
    const taken = n => this.r.vehicles.has('park:' + n) || numbers.includes(n);
    for (let i = 0; i <= slot; i++) {
      const car = bays[i];
      if (numbers[i] == null && isBike(car?.kind)) numbers[i] = bikeNumber(car.kind, hashId(car.id), owner, taken);
    }
    return numbers[slot] < 0 ? null : 'park:' + numbers[slot];
  }
  slotFor(id) {
    return this.state.bays.findIndex(
      (car, slot) => car && (this.privateId(slot) === id || this.issued.get(slot)?.id === id)
    );
  }
  changeSeat(owner) {
    const seat = owner === 'me' ? 'p1' : owner;
    if (!/^p[1-9]\d?$/.test(seat)) return;
    for (const [slot, car] of this.issued) {
      const id = this.privateId(slot, seat);
      if (!id || id === car.id || this.r.vehicles.get(car.id) !== car) continue;
      if (this.r.player.vehicleId === car.id) this.r.player.vehicleId = id;
      if (this.lastDriven === car.id) this.lastDriven = id;
      this.r.vehicles.delete(car.id);
      car.id = id;
      this.r.vehicles.set(id, car);
    }
  }

  // The player's registered car gets its own room seat and bay. A town vehicle returns to its
  // original parking space, and a retired traffic car stays out of the ambient simulation.
  depositVehicle(id) {
    const r = this.r;
    const v = r.vehicles.get(id);
    if (v?.driver) return;
    for (const [slot, car] of this.issued) if (car.id === id) this.issued.delete(slot);
    const original = this.stock.get(id);
    if (original) {
      const car = newVehicle(original.kind, [original.x, original.z], original.heading, {
        id,
        colour: original.colour,
      });
      car.y = r.world.heightAt(car.x, car.z);
      car.moved = true;
      r.addVehicle(car);
    } else {
      r.vehicles.delete(id);
      if (id.startsWith('traffic:')) r.systems.traffic.takeCar(Number(id.slice(8)));
    }
    if (this.lastDriven === id) this.lastDriven = null;
    r.inside?.updateGarage?.();
  }
  checkInBlock(slot, v) {
    if (roomActive(this.r)) return ROOM_CHECK_IN;
    const bay = this.state.bays[slot];
    if (!v || v.driver || v.remote || v.foreignOwner || v.ghostOf || this.r.vehicles.get(v.id) !== v)
      return 'This car is unavailable or in use.';
    if (v.id.startsWith('garage:')) {
      if (!bay || this.issued.get(slot) !== v || this.privateId(slot, 'p1') !== v.id || v.kind !== bay.kind ||
          (v.trimId != null && v.trimId !== bay.id) || (v.licence != null && v.licence !== bay.id))
        return 'Only the car you took out of this bay can be checked back in.';
    }
    return '';
  }

  async keep(slot, v, retry) {
    if (this.checkingIn || !this.atGarage()) return;
    if (roomActive(this.r)) {
      if (this.panel?.isConnected) this.openGarage(slot, ROOM_CHECK_IN);
      return;
    }
    const pending = this.wallet.pendingCar?.(slot);
    const confirmed = pending?.confirmed === 1;
    if (!v && !confirmed) return;
    const blocked = !confirmed && this.checkInBlock(slot, v);
    if (blocked) {
      if (this.panel?.isConnected) this.openGarage(slot, blocked);
      return;
    }
    const net = this.r.net;
    const stillSolo = () => this.r.net === net && !roomActive(this.r) && this.atGarage();
    const worldId = confirmed ? pending.worldId : v.id;
    const bay = this.state.bays[slot]?.id;
    // An owned car keeps its licence under a room alias (home-life.js).
    const source = bay ?? v?.licence ?? worldId;
    const car = confirmed ? pending.car : {
      id: source, kind: v.kind, colour: v.colour,
      get condition() { return health(v); }, // Read when townAction stages the bay under the lock.
      tune: v.engineTune === true, tires: v.tires === true, brakes: v.brakes === true,
    };
    const available = () => !confirmed && stillSolo() && this.parkedCar() === v &&
      v.id === worldId && v.kind === car.kind &&
      this.state.bays[slot]?.id === bay && !this.checkInBlock(slot, v) &&
      (bay ? this.slotFor(worldId) === slot : this.slotFor(worldId) < 0 && (v.licence ?? worldId) === source);
    let retired = false;
    const retire = () => {
      // A recovered receipt cannot identify a live vehicle by world id.
      if (confirmed || retired || v.id !== worldId || this.r.vehicles.get(worldId) !== v ||
          this.r.net !== net || roomActive(this.r) || v.driver) return;
      retired = true;
      this.depositVehicle(worldId);
    };
    const panel = this.panel;
    this.checkingIn = true;
    let result;
    try {
      result = await this.wallet.keepCar(slot, car, available, {
        worldId, local: true, available: stillSolo, retry: retry ?? (confirmed ? pending.attempt : undefined), retire,
      });
      if (result.status === 'stored') retire(); // Three-argument wallet adapters.
    } finally {
      this.checkingIn = false;
    }
    let notice = 'Check-in unavailable. Bring the car to the workshop again.';
    if (result.status === 'stored') notice = 'Car checked in.';
    else if (roomActive(this.r)) notice = ROOM_CHECK_IN;
    else if (result.status === 'pending') notice = 'Check-in pending.';
    else if (!confirmed) notice = this.checkInBlock(slot, v) || notice;
    this.refreshGarage(panel, slot, notice);
  }
  applyCar(v, car, condition = true) {
    if (!v || !car) return;
    v.colour = car.colour;
    v.engineTune = car.tune;
    v.tires = car.tires === true;
    v.brakes = car.brakes === true;
    // The room seat changes on checkout. Keep the factory handling and livery
    // keyed to the stored source without changing the multiplayer vehicle ID.
    v.trimId = car.id;
    v.garageFinish = true;
    if (condition) {
      v.health = (VEHICLES[v.kind].health * car.condition) / 100;
      v.wrecked = v.health <= 0;
      if (car.condition === 100) v.damageZone = null;
    }
  }
  async update(action, available) {
    if ((this.r.streetJobs?.active || this.heist?.run) && (action.type === 'job-start' || action.type === 'new-edition')) {
      return { status: 'unavailable', delta: 0 };
    }
    const result = await this.wallet.updateTown(action, available);
    this.hud.setCash(this.wallet.cash);
    this.r.mapClock = 0;
    return result;
  }
  attachInterior(inside) {
    const { layout, env, b } = inside;
    // Arrival belongs to the venue, including stops without an activity marker.
    const dest = venueKey(b);
    if (dest && this.waypoint === dest) {
      this.r.neighbor?.arrive(this.r, dest);
      this.waypoint = null;
    }
    inside.stations = townStations(b, layout, env);
    if (!inside.stations.length) return;
    const geometry = new THREE.RingGeometry(0.19, 0.28, 20),
      material = new THREE.MeshBasicMaterial({
        color: 0xf7cd76,
        transparent: true,
        opacity: 0.84,
        depthWrite: false,
      });
    const rings = new THREE.InstancedMesh(geometry, material, inside.stations.length);
    inside.stations.forEach((p, i) =>
      rings.setMatrixAt(i, new THREE.Matrix4().makeRotationX(-Math.PI / 2).setPosition(p.x, 0.035, p.z))
    );
    inside.markers = rings;
    inside.group.add(rings);
    attachRetailDisplays(inside);
    const tenant = arcadeTenant(b);
    if (tenant) this.hud.showNotice(tenant.name + ' · Try on outfits at the rack or play ' + tenant.game + ' at the counter', 6);
    const floor = this.floorOf(b);
    if (floor) this.vehicleFloor(inside, ...floor);
    if (b.parkTenants) this.shopSigns(inside);
    if (b.venue === 'cinema') inside.projector = new CinemaProjector(inside);
    if (b.venue === 'bowling alley')
      this.hud.showNotice('The Fast Lane · play at a marked lane, pool table or arcade cabinet', 5);
  }
  shopSigns(inside) {
    const {layout, group} = inside;
    const hall = layout.rooms.find(r => r.name === 'shopping concourse');
    if (!hall) return;
    const touches = (p, r) => Math.abs(p.x-r.x) <= r.w/2+0.01 && Math.abs(p.z-r.z) <= r.d/2+0.01;
    for (const shop of Object.values(PARK_SHOPS)) {
      const room = layout.rooms.find(r => r.name === shop.room);
      const door = room && layout.doors.find(d => !d.exit && touches(d,room) && touches(d,hall));
      if (!door) continue;
      const canvas = document.createElement('canvas');
      canvas.width = 512;
      canvas.height = 80;
      const c = canvas.getContext('2d');
      c.fillStyle = shop.sign;
      c.fillRect(0,0,512,80);
      c.strokeStyle = '#dfc9a2';
      c.strokeRect(5,5,502,70);
      c.fillStyle = '#fff7e7';
      c.font = '600 38px Georgia, serif';
      c.textAlign = 'center';
      c.fillText(shop.name,256,52,480);
      const map = new THREE.CanvasTexture(canvas);
      map.colorSpace = THREE.SRGBColorSpace;
      const mat = new THREE.MeshBasicMaterial({map, toneMapped:false});
      mat.addEventListener('dispose', () => map.dispose());
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.3,0.46),mat);
      const nx = Math.abs(door.x-room.x) > Math.abs(door.z-room.z) ? Math.sign(door.x-room.x) : 0;
      const nz = nx ? 0 : Math.sign(door.z-room.z);
      sign.rotation.y = Math.atan2(nx,nz);
      sign.position.set(door.x+0.112*nx,2.36,door.z+0.112*nz);
      sign.name = shop.name;
      group.add(sign);
    }
  }
  /** The room of a building that cars stand in, and which (null: the player's own), for vehicleFloor. */
  floorOf(b) {
    if (keyIsGarage(b)) return [null, 'service bay'];
    if (b.venue === 'showroom') return [Object.values(DEALER_STOCK), 'showroom'];
    if (b.venue === 'auto parts showroom') return [[
      {kind:'pickup', colour:0xa24133, condition:100}, {kind:'suv', colour:0x597887, condition:100},
    ], 'truck showroom'];
    return null;
  }
  /** The models of those cars, one car's body a step (roam.js roomSteps); vehicleFloor parks them. */
  *floorSteps(b, layout, group) {
    const [stock, roomName] = this.floorOf(b) ?? [];
    if (!layout.rooms.some((r) => r.name === roomName)) return null;
    yield;
    const models = new VehicleViews(VEHICLES, { max: 4, indoor: true });
    group.add(models.group);
    const cars = (stock ?? this.state.bays).filter(Boolean);
    for (let n = 1; n <= cars.length; n++) {
      yield;
      models.begin();
      for (const car of cars.slice(0, n)) models.add(this.floorModel(car, { x: 0, z: 0, heading: 0 }, n));
      models.end(0);
    }
    return models;
  }
  floorModel(car, place, i) {
    return { ...place, kind: car.kind, y: 0.025, id: 'display:' + i, trimId: car.id, colour: car.colour, health: car.condition, maxHealth: 100 };
  }
  vehicleFloor(inside, stock, roomName) {
    const room = inside.layout.rooms.find((r) => r.name === roomName);
    if (!room) return;
    const across = room.w >= room.d;
    const places = floorBays(room, stock ? stock.length : this.state.bays.length);
    const lines = new THREE.Group();
    for (const p of places) {
      for (const side of [-1, 1]) {
        const stripe = new THREE.Mesh(
          new THREE.BoxGeometry(0.07, 0.012, Math.min(6.7, (across ? room.d : room.w) - 2.4)),
          new THREE.MeshBasicMaterial({ color: 0xd7b76c })
        );
        stripe.rotation.y = p.heading;
        stripe.position.set(p.x + (across ? side * 1.55 : 0), 0.018, p.z + (across ? 0 : side * 1.55));
        lines.add(stripe);
      }
    }
    const base = inside.env, models = inside.vehicles;
    inside.group.add(lines);
    inside.bayObstacles = [];
    inside.env = {
      ...base,
      blocked: (x, z, radius = 0.35) =>
        base.blocked(x, z, radius) ||
        inside.bayObstacles.some(
          (b) =>
            Math.hypot(
              Math.max(0, Math.abs(x - b.x) - b.w / 2),
              Math.max(0, Math.abs(z - b.z) - b.d / 2)
            ) < radius
        ),
    };
    const arrange = () => {
      const obstacles = [];
      models.begin();
      (stock ?? this.state.bays).forEach((car, i) => {
        if (!car || (!stock && this.r.vehicles.has(this.privateId(i)))) return;
        const p = places[i],
          spec = VEHICLES[car.kind];
        models.add(this.floorModel(car, p, i));
        obstacles.push({
          ...p,
          w: across ? spec.width : spec.length,
          d: across ? spec.length : spec.width,
        });
      });
      models.end(0);
      inside.bayObstacles = obstacles;
    };
    if (!stock) inside.updateGarage = arrange;
    arrange();
  }
  get task() {
    return activeStep(this.state);
  }
  candidates() {
    const r = this.r,
      inside = r.inside;
    if (!inside || r.player.mode !== 'interior') return [];
    const key = venueKey(inside.b),
      task = this.task;
    const room = stationRoom(inside.layout, r.avatar.x, r.avatar.z);
    return (inside.stations ?? [])
      .filter((s) => s.room === room)
      .map((s) => {
        if (task && task[0] === key && task[1] === s.id && task[3])
          return { ...s, id: 'job:' + s.id, label: task[3] };
        return s;
      });
  }
  /**
   * The sales desk on Randy’s lot, outdoors. Offered through home-life.js with the other outdoor property
   * prompts (kind 'shelter', home: true), which routes the press back to use().
   */
  lotCandidates(player) {
    const lot = this.doors.dealer;
    if (!lot?.lot || Math.abs(lot.x - player.x) > 4 || Math.abs(lot.z - player.z) > 4) return [];
    if (this.waypoint === 'dealer' && Math.hypot(lot.x - player.x, lot.z - player.z) < 3) {
      this.waypoint = null;
      this.r.neighbor?.arrive?.(this.r, 'dealer');
    }
    const task = this.task;
    const job = task?.[0] === 'dealer' && task[1] === 'counter' && task[3];
    return [{ kind: 'shelter', home: true, action: 'lot', id: job ? 'job:counter' : 'lot:dealer', x: lot.x, z: lot.z, reach: LOT_REACH,
      label: job ? task[3] : 'Talk to Randy · cars for sale' }];
  }
  use(target) {
    const key = target.id;
    if (key === 'lot:dealer') {
      this.showroom();
      return;
    }
    const inside=this.r.inside;
    if (inside?.night && ['floor','dj','revue','lounge'].includes(key)) {
      inside.night.open(this,target);
      return;
    }
    if (squareActivity(this, target)) return;
    if (retailCounter(this, key)) return;
    if (key === 'service-counter') {
      openServiceCounter(this, target);
      return;
    }
    if (key.startsWith('job:')) {
      void this.advance();
      return;
    }
    const venue = venueKey(this.r.inside?.b);
    if (venue === 'walmart') { pickupOrder(this, key); return; }
    if (TAPE_STATIONS[venue]?.some(([, , id]) => id === key) && this.tapeView.use(key)) return;
    if (venue === 'lanes' && key === 'grill') {
      this.show('Jerseys Sports Grill',[row(btn('Watch game',()=>{this.close();this.r.setPaused(true);this.hud.emit('game-day')}),btn('Skyline getaway',()=>jetpack(this)),btn('Sparring',()=>openSparring(this)),btn('Town jobs',()=>{this.guidePage='jobs';this.guide()}),btn('Close',()=>this.close()))],'The Fast Lane');
      return;
    }
    if (venue === 'parts' && key === 'parts') { this.workshop.open(); return; }
    if (venue === 'realty' && key === 'listings') { this.realty.board(); return; }
    if (venue === 'realty' && key === 'broker') { this.realty.desk(); return; }
    if (key.startsWith('offer:')) {
      this.showroom(key.slice(6));
      return;
    }
    if (venueKey(this.r.inside?.b) === 'dealer') {
      this.showroom();
      return;
    }
    if (key.startsWith('film:')) {
      this.watchFilm(target.index);
      return;
    }
    if (Object.hasOwn(GAME_NAMES, key)) {
      this.openGame(key);
      return;
    }
    if (venueKey(this.r.inside?.b) === 'shops' && Object.hasOwn(PARK_SHOPS,key)) {
      this.shopCounter(key);
      return;
    }
    if (key === 'exhibits') {
      this.exhibits(0, true);
      return;
    }
    if (venueKey(this.r.inside?.b) === 'garage') {
      this.openGarage();
      return;
    }
    this.guidePage = 'jobs';
    this.guide();
  }
  objective() {
    if (this.heist?.run) return this.heist.objective();
    if (this.r.postcards?.tracked) return this.r.postcards.objective();
    const a = this.state.active,
      task = this.task,
      key = task?.[0] ?? this.waypoint,
      point = Array.isArray(key),
      door = point ? null : this.doors[key];
    const p = this.r.player;
    if (!a && this.r.teeFavor?.active) return null;
    if (a && FIELD_STEPS.has(task[1])) return this.tapeField.objective(task, a, CHAPTERS[a.id].name);
    const vehicle = p.mode === 'vehicle' ? this.r.myVehicle() : null;
    const driving = !!vehicle && vehicle.kind !== 'heli' && !vehicle.wrecked;
    if (!door) {
      const site = this.atlas?.place(key);
      if (!site) return a ? null : this.goals?.objective() ?? null;
      const direct = Math.hypot(p.x-site.pos[0], p.z-site.pos[1]);
      if (direct < 8) {
        if (p.mode === 'foot' || (point && vehicle && vehicle.kind !== 'heli')) {
          this.waypoint = null;
          if (point) this.hud.toast('Waypoint reached');
          return null;
        }
      }
      const navigation = this.atlas.routeFor(p, site.pos);
      const distance = navigation?.distance ?? direct;
      let text = point
        ? (navigation ? 'Follow the marked route.' : 'Head toward the marked point.')
        : 'Go to ' + site.name + '.';
      if (driving && site.accessPath && navigation) {
        const [px, pz] = site.accessPath[0];
        text = Math.hypot(p.x - px, p.z - pz) < 18
          ? 'Park here and follow the dashed path on foot.'
          : 'Drive to Green Hills clubhouse parking.';
      }
      const guidance = driving ? drivingInstruction(navigation, p.x, p.z, vehicle.heading) : null;
      return { title: site.name, text, pos: site.pos, detail: distanceText(distance), distance, active: true,
        navigation, route: navigation?.route, guidance, personalRoute: !a };
    }
    let pos = [door.x, door.z],
      distance = Math.round(xy(p, door)),
      detail = distance + ' m';
    const title = a ? (JOBS[a.id] ?? CHAPTERS[a.id]).name : VENUES[key].name;
    let text = task?.[2] ?? (door.openAir ? 'Walk to ' : 'Enter ') + VENUES[key].name + '.';
    if (task?.[1] === 'fitting') text = 'Find the ' + cardSwatch(a.run).name + ' gown at Clifton’s Couture.';
    if (task?.[1] === 'drive' || task?.[1] === 'demo') {
      pos = this.arrival(door);
      distance = Math.round(Math.hypot(p.x - pos[0], p.z - pos[1]));
      detail = distance + ' m';
    }
    if (a && venueKey(this.r.inside?.b) === key && p.local) {
      if (task[1] === 'laps') {
        detail = this.laps.lengths + ' / 2 lengths';
        text = !this.laps.start
          ? 'Step into the shallow end of the lap pool.'
          : this.laps.lengths
            ? 'Swim back to your starting end.'
            : 'Swim to the opposite end.';
      }
      const id = task[1],
        spots = (this.r.inside.stations ?? []).filter(
          (s) => s.id === id || (id === 'arcade' && ['river', 'signal'].includes(s.id))
        );
      const nearest = spots.sort((a, b) => xy(a, this.r.avatar) - xy(b, this.r.avatar))[0];
      if (nearest) {
        distance = Math.round(xy(nearest, this.r.avatar));
        detail = nearest.room + ' · ' + distance + ' m';
      }
    }
    const navigation = p.mode !== 'interior' && distance > 16 ? this.atlas?.routeFor(p, pos) : null;
    // The destination is already the title. Keep the instruction short enough
    // to leave room for movement controls even for the longest venue names.
    const personalStop = !a && !task && !door.openAir;
    if (personalStop) {
      const collecting = this.r.neighbor?.route?.id === key && !this.r.neighbor.visited.has(key);
      text = driving ? 'Park and go inside.' : collecting ? 'Go inside to save this stop.' : 'Use the marked entrance.';
    }
    if (navigation) {
      distance = Math.round(navigation.distance);
      detail = distanceText(distance) + (personalStop ? '' : ' via streets');
    }
    const guidance = driving ? drivingInstruction(navigation, p.x, p.z, vehicle.heading) : null;
    return { title, text, detail, pos, distance, active: true, navigation, route: navigation?.route,
      guidance, personalRoute: !a };
  }
  arrival(door) {
    if (!door.forecourt)
      door.forecourt = this.parkingSpot(door, 'car', null, false) ?? [door.x, door.z, door.heading];
    return door.forecourt;
  }
  rememberDamage() {
    const r = this.r;
    const v = r.myVehicle();
    if (!v?.garageFinish || this.savingCondition || r.time < this.nextConditionSave) return;
    this.nextConditionSave = r.time + 0.75;
    const slot = this.slotFor(v.id);
    const car = this.state.bays[slot];
    const value = health(v);
    if (!car || car.condition === value) return;
    this.savingCondition = true;
    void this.update({ type: 'condition', slot, id: car.id, value }, () => r.myVehicle() === v).finally(
      () => {
        this.savingCondition = false;
      }
    );
  }
  tick() {
    this.goals?.tick();
    this.heist?.tick();
    if (this.screening && !this.screening.video.isConnected) this.endScreening();
    this.r.inside?.projector?.follow(this.r.avatar.x, this.r.avatar.z);
    this.rememberDamage();
    const task = this.task,
      r = this.r;
    const dt = Math.min(0.25, Math.max(0, r.time - (this.tickedAt ?? r.time)));
    this.tickedAt = r.time;
    if (!task || this.advancing || r.hud.overlayOpen || r.streetJobs?.active) return;
    if (FIELD_STEPS.has(task[1])) return this.tapeField.tick(task, this.state.active, dt);
    if (task[1] === 'laps') {
      if (this.lapRun !== this.state.active.run) {
        this.laps.reset();
        this.lapRun = this.state.active.run;
      }
      const pool = r.inside?.layout.pool;
      const a = r.avatar;
      const wet = pool && r.player.mode === 'interior' && r.inside.env.waterAt(a.x, a.z);
      const fraction = wet ? (pool.alongX ? a.x - pool.x : a.z - pool.z) / (pool.length / 2) : null;
      if (this.laps.step(fraction, a.swimming)) void this.advance();
      return;
    }
    if (!['drive', 'demo'].includes(task[1]) || r.player.mode !== 'vehicle') return;
    const v = r.myVehicle(),
      door = this.doors[task[0]];
    if (!door || !v || !ROAD_CARS.includes(v.kind) || v.wrecked || Math.abs(v.speed) > 1.3) return;
    if (task[1] === 'demo' && !Object.hasOwn(DEALER_STOCK, v.kind) && vehicleTrim(v.kind,v.trimId ?? v.id) !== PIONEER) return;
    const [x, z] = this.arrival(door);
    if (Math.hypot(v.x - x, v.z - z) < 14) void this.advance();
  }
  /** Where a job begins: { id, name, pay, place, pos, distance }, or null when its venues are not in this build. */
  jobStart(id) {
    const job = JOBS[id];
    if (job.steps.some(([site]) => !this.doors[site])) return null;
    const door = this.doors[job.steps[0][0]], p = this.r.player;
    this.starts ??= new Map();
    if (!this.starts.has(id)) this.starts.set(id, [door.x, door.z]);
    return { id, name: job.name, pay: job.pay, place: VENUES[job.steps[0][0]].name, pos: this.starts.get(id), distance: Math.hypot(door.x - p.x, door.z - p.z) };
  }
  /** The closest town job, ones not done yet first. The 21+ jobs are in the list but never suggested. */
  nearestJob() {
    if (this.nearJob && this.r.time < this.nearJob.until) return this.nearJob.job; // the HUD asks every frame
    const jobs = Object.keys(JOBS).filter((id) => !JOBS[id].intro.startsWith('21+')).map((id) => this.jobStart(id)).filter(Boolean);
    const fresh = jobs.filter((job) => !this.state.jobs[job.id]);
    const job = (fresh.length ? fresh : jobs).sort((a, b) => a.distance - b.distance)[0] ?? null;
    this.nearJob = { job, until: this.r.time + 5 };
    return job;
  }
  advance(type = 'job-step', payload = {}, ticket = this.state.active) {
    if (this.advancing || !ticket) return this.advancing;
    const {id, stage, run} = ticket;
    this.advancing = this.update({type, id, stage, run, ...payload})
      .then(result => { this.jobNotice(id, result); return result; })
      .finally(() => {
        this.advancing = null;
      });
    return this.advancing;
  }
  jobNotice(id, result) {
    if (result.status === 'completed') {
      const name = (JOBS[id] ?? CHAPTERS[id]).name;
      // The pay-off: a banner and the completion sting, then what opens next.
      this.hud.showNotice(name + ' complete · +$' + result.delta, 4);
      this.r.game?.sound?.play?.('city-complete');
      if (RIDER_CHAPTERS.includes(id)) {
        const { name: who, car } = RIDERS[CHAPTERS[id].rider];
        this.r.phone?.later?.(8, () => this.r.phone.text(who, CHAPTER_THANKS[id]));
        if (car) setTimeout(() => this.hud.showNotice(car.name + ' is yours to borrow, by the Job Center', 5), 4200);
      } else if (CHAPTERS[id]) {
        const next = CHAPTERS[TAPE_CHAPTERS[this.state.tape.chapter]];
        setTimeout(() => this.hud.showNotice(id === 'signOn' ? 'Your master is on the car radio' : next ? 'Next chapter available in the Story journal' : 'The Washington Street Tape is finished', 5), 4000);
        const door = next && this.doors[next.steps[0][0]];
        if (door) this.r.phone?.later?.(14, () => this.r.phone.text('June Avery', next.name + ' is ready when you are. ' + next.intro, { type: 'map', pos: [door.x, door.z], name: VENUES[next.steps[0][0]].name }));
      }
      else this.hud.toast('Completed ' + (this.state.jobs[id] ?? 1) + '× · more jobs in Menu → Town guide & jobs', 'good');
      this.r.sfx('pickup');
    } else if (result.status === 'advanced') {
      this.hud.toast(this.task?.[2] ?? 'Objective complete', 'good');
      this.r.sfx('pickup');
    }
  }
  modal() {
    this.r.wantLock = false;
    this.r.input.keys.clear();
    this.r.input.unlock();
    this.r.touch?.release();
    if (this.r.paused) this.r.setPaused(false);
  }
  clearPreview() {
    this.stopPreview?.();
    this.stopPreview = null;
  }
  close() {
    this.clearPreview();
    this.atlas?.dispose();
    this.tapeView.dispose();
    this.endScreening();
    this.game?.dispose();
    this.game = null;
    this.panel = null;
    this.hud.close();
    this.r.input.surface.focus({ preventScroll: true });
  }
  show(title, content, sub) {
    this.clearPreview();
    this.tapeView.dispose();
    this.modal();
    this.panel = h(
      'section',
      { class: 'town-panel', role: 'dialog', 'aria-label': title },
      sub === false ? null : h('p', { class: 'eyebrow', text: sub ?? 'Chillicothe' }),
      h('h1', { class: 'title small', text: title }),
      ...content
    );
    this.hud.open(this.panel);
    this.panel.querySelector('button:not(:disabled)')?.focus({ preventScroll: true });
  }
  openLibraryElevator() {
    const inside = this.r.inside;
    const lift = inside?.layout.mainLibrary?.lift;
    if (!lift) return;
    const current = inside.layout.floor;
    const buttons = lift.floors.map(({ floor, label }) => btn(label, () => {
      this.close();
      if (this.r.inside !== inside || floor === current) return;
      this.r.rideLift(floor, lift.landing, () => this.hud.showNotice(label));
    }, floor === current));
    this.show('Elevator', [row(...buttons), row(btn('Close', () => this.close()))], 'Livingston County Library');
  }
  guide() {
    this.game?.dispose();
    this.game = null;
    this.wallet.refresh();
    const tabs = [...(this.goals ? ['goals'] : []), 'places','jobs','garage','shops','airport'];
    if (this.r.boat?.available) tabs.push('boating');
    if (this.r.world.course.outerEastAtlas) tabs.push('wildlife');
    if (this.tapeView.available) tabs.push('story');
    const content = [row(...tabs.map(id => btn(id[0].toUpperCase()+id.slice(1), () => {
      this.guidePage = id;
      this.guide();
    }, false, this.guidePage === id)), btn('Sparring',()=>openSparring(this)), btn('Close', () => this.close()))];
    for (const tab of content[0].children) tab.style.paddingInline = '10px';
    if (this.guidePage === 'goals' && this.goals) return this.goals.page(content);
    if (this.guidePage === 'shops') return shopDirectory(this, content);
    if (this.guidePage === 'boating' && this.r.boat?.available) return this.r.boat.guide(this, content);
    if (this.guidePage === 'wildlife') return wildlifeJournal(this,content);
    if (this.guidePage === 'airport') {
      const spec = this.aircraft ?? FLEET[0];
      const ready = this.r.flight?.available();
      const fleet = row(...FLEET.map(model => {
        const choose = btn(model.name, () => { this.aircraft = model; this.guide(); }, false, spec === model);
        choose.setAttribute('aria-pressed', String(spec === model));
        return choose;
      }));
      fleet.classList.add('air-fleet');
      content.push(fleet,
        h('h2', { text: spec.name + ' · ' + spec.type }),
        h('p', { class:'town-hint', text:spec.note }),
        row(btn('Take off', () => this.r.flight.start(spec,true), !ready, true),
          btn('Fly over Chillicothe', () => this.r.flight.start(spec), !ready)),
        h('p', {text:ready ? 'Take off for free flight or join the guided circuit over town. ' + (document.body.classList.contains('touch') ? 'Bank with the stick, climb and descend with Up and Down. Drag to orbit. View, Land and End flight are buttons in flight.' : 'Bank with A / D and climb or descend with W / S. Drag to orbit. V changes view, L starts landing and E returns to town.') : 'Finish your activity and return on foot to board.'}),
        h('p', {class:'town-hint',text:'Solo flight · Fictional visitor day at Chillicothe Municipal Airport. All aircraft fly unarmed.'}));
      return this.showModel('Town guide & jobs', content, 'Municipal airport', spec.name, 3,
        spec.id==='sky'?['Ramp','Side','Overhead','Tail','Hangar']:['Ramp','Side','Overhead','Tail'], (canvas,angle) => previewAircraft(canvas,angle,spec));
    }
    if (this.guidePage === 'garage') return this.collection(content);
    if (this.guidePage === 'story' && this.tapeView.available) {
      this.tapeView.journal(content);
    } else if (this.guidePage === 'jobs') {
      if (this.heist?.available) content.push(this.heist.card());
      // The job in hand, then the ones that start closest; each says where and how far.
      const starts = Object.keys(JOBS).map((id) => this.jobStart(id)).filter(Boolean)
        .sort((a, b) => (b.id === this.state.active?.id) - (a.id === this.state.active?.id) || a.distance - b.distance);
      for (const start of starts) {
        const { id } = start, job = JOBS[id];
        const active = this.state.active,
          here = active?.id === id;
        content.push(
          h(
            'article',
            { class: 'town-row' },
            h(
              'div',
              {},
              h('strong', { text: job.name + ' · $' + job.pay }),
              h('p', { text: here ? this.task[2] : job.intro }),
              h('small', { text: 'Starts at ' + start.place + ' · ' + distanceText(start.distance)
                + (this.state.jobs[id] ? ' · Completed ' + this.state.jobs[id] + '×' : '') })
            ),
            btn(
              here ? 'Abandon job' : this.state.jobs[id] ? 'Replay' : 'Take job',
              async () => {
                const result = await this.update({
                  type: here ? 'job-cancel' : 'job-start',
                  id,
                  run: active?.run,
                });
                if (result.status === 'started') {
                  this.waypoint = null;
                  this.close();
                  this.hud.toast(job.name + ' started', 'good');
                } else if (this.panel?.isConnected) this.guide();
              },
              (!here && !!active) || !!this.heist?.run || !!this.r.teeFavor?.active || !!this.r.streetJobs?.active
            )
          )
        );
      }
      if (this.r.teeFavor?.active)
        content.push(
          h('p', {
            text: 'Finish First Tee Favor or abandon it in the pause menu to start another job.',
          })
        );
    } else {
      for (const [id, d] of Object.entries(this.doors).sort(
        ([a], [b]) => Object.keys(VENUES).indexOf(a) - Object.keys(VENUES).indexOf(b)
      )) {
        const v = VENUES[id],
          canVisit =
            ['foot', 'interior'].includes(this.r.player.mode) &&
            !this.state.active &&
            !this.r.teeFavor?.active &&
            !this.r.streetJobs?.active &&
            !this.r.heatState?.level;
        content.push(
          h(
            'article',
            { class: 'town-row' },
            h('div', {}, h('strong', { text: v.name }), h('p', { text: id === 'shops' && d.b.parkTenants
              ? Object.values(PARK_SHOPS).filter(shop => d.b.parkFitness || shop.room !== 'strength gym').map(shop => shop.name).join(' · ')
              : v.note })),
            row(
              btn(
                'Mark',
                () => {
                  this.waypoint = id;
                  this.close();
                  this.hud.toast('Marked · ' + v.name);
                },
                !!this.state.active || !!this.r.teeFavor?.active || !!this.r.streetJobs?.active
              ),
              btn('Visit', () => this.visit(d), !canVisit),
              ...(id === 'museum' ? [btn('View exhibits', () => this.exhibits())] : [])
            )
          )
        );
      }
      if (this.museum && !this.doors.museum)
        content.push(
          h(
            'article',
            { class: 'town-row' },
            h(
              'div',
              {},
              h('strong', { text: 'Grand River Historical Society Museum' }),
              h('p', { text: 'Illustrated exhibits from the Chillicothe collection' })
            ),
            btn('View exhibits', () => this.exhibits())
          )
        );
      if (this.waypoint)
        content.push(
          btn('Clear marker', () => {
            this.waypoint = null;
            this.guide();
          })
        );
    }
    this.show('Town guide & jobs', content);
  }
  showCar(title, content, sub, car, insertAt, view) {
    this.showModel(title, content, sub, carName(car), insertAt, ['Front', 'Side', 'Rear'],
      (canvas, angle) => previewCar(canvas, car, angle), view);
  }
  showModel(title, content, sub, name, insertAt, angles, preview, view = {}) {
    const canvas = h('canvas', { width: 1000, height: 400, role: 'img' });
    const select = (angle) => {
      view.angle = angle;
      this.clearPreview();
      controls.forEach((b, i) => {
        b.classList.toggle('primary', angle === i);
        b.setAttribute('aria-pressed', String(angle === i));
      });
      canvas.setAttribute('aria-label', name + ' · ' + angles[angle] + ' view');
      this.stopPreview = preview(canvas, angle);
    };
    const controls = angles.map((name, i) => btn(name, () => select(i)));
    content.splice(insertAt, 0, canvas, row(...controls));
    this.show(title, content, sub);
    select(view.angle ?? 0);
  }
  collection(content) {
    const bays = this.state.bays;
    const inRoom = roomActive(this.r);
    const first = bays.findIndex(Boolean);
    const slot = bays[this.collectionSlot] ? this.collectionSlot : first;
    const car = bays[slot];
    const busy = this.state.active || this.r.teeFavor?.active || this.r.streetJobs?.active || this.r.circuit?.active;
    const canVisit = ['foot', 'interior'].includes(this.r.player.mode) && !busy && !this.r.heatState?.level;
    const mark = (point, label) => {
      if (busy) return;
      this.waypoint = point;
      this.close();
      this.hud.toast('Marked · ' + label);
    };
    content.push(h('h2', { text: 'My cars · ' + bays.filter(Boolean).length + ' of ' + bays.length + ' bays' }));
    content.push(row(...bays.map((stored, i) => {
      const b = btn('Bay ' + (i + 1), () => {
        this.collectionSlot = i;
        this.guide();
      }, !stored, i === slot);
      b.style.paddingInline = '8px';
      if (stored) {
        b.style.setProperty('--paint', '#' + stored.colour.toString(16).padStart(6, '0'));
        b.classList.add('paint-swatch');
      }
      return b;
    })));
    if (car) {
      const issued = this.r.vehicles.get(this.privateId(slot));
      const condition = issued ? health(issued) : car.condition;
      const parts = [car.tune && 'Street tune', car.brakes && 'Sport brakes', car.tires && 'Road tires'].filter(Boolean);
      content.push(
        h('h2', { text: carName(car) + ' · ' + condition + '%' }),
        h('p', { class: 'town-hint', text: (issued ? 'Checked out' : 'At Prenger’s') +
          ' · ' + (parts.join(' · ') || 'Factory equipment') })
      );
      if (issued && !issued.driver) content.push(btn('Mark parked car', () => {
        if (this.r.vehicles.get(this.privateId(slot)) === issued) mark([issued.x, issued.z], carName(car));
      }, !!busy));
    } else {
      content.push(h('p', { text: inRoom ? 'Buy a car at Randy’s Auto Sales to start your collection.'
        : 'Start your collection with a road car or buy one at Randy’s Auto Sales.' }));
    }
    content.push(h('p', { class: 'town-hint', text: inRoom ? ROOM_CHECK_IN
      : 'Park within 32 m of Prenger’s and use the workbench to store a car. Your collection saves in this browser.' }));
    for (const [key, name] of [['garage', 'Prenger’s garage'], ['dealer', 'Randy’s Auto Sales']]) {
      const door = this.doors[key];
      if (!door) continue;
      content.push(h('article', { class: 'town-row' }, h('strong', { text: name }),
        row(btn('Mark', () => mark(key, name), !!busy), btn('Visit', () => this.visit(door), !canVisit))));
    }
    if (car) this.showCar('Town guide & jobs', content, 'Personal garage', car, 4);
    else this.show('Town guide & jobs', content, 'Personal garage');
  }
  shopCounter(id) {
    const shop = PARK_SHOPS[id], active = this.state.active;
    const content = [h('p', {text: shop.description})];
    if (id === 'fitting' && this.task?.[1] === id) {
      const swatch = cardSwatch(active.run);
      const feedback = h('p', {role:'status', text: 'Sample card · ' + swatch.name + '. Select a matching gown.'});
      const choices = SWATCHES.map(({name, colour}) => {
        const choice = btn(name, async () => {
          if (this.state.active?.run !== active.run || this.task?.[1] !== id) return;
          if (name !== swatch.name) {
            feedback.textContent = name + ' does not match the ' + swatch.name + ' sample. Try another gown.';
            return;
          }
          await this.advance();
          this.close();
        });
        choice.style.borderBottom = '4px solid #' + colour.toString(16).padStart(6,'0');
        return choice;
      });
      content.push(feedback, row(...choices));
    } else {
      content.push(btn('Town jobs', () => { this.guidePage = 'jobs'; this.guide(); }));
    }
    content.push(btn('Back to shop', () => this.close()));
    this.show(shop.name, content, 'Park Center');
  }
  exhibits(index = 0, atRack = false) {
    if (!this.museum) return;
    this.museumLayout ??= layoutFor(this.museum, this.museum.id);
    const exhibit = EXHIBITS[index];
    const picture = exhibitPicture(this.r.renderer, this.museumLayout, exhibit);
    const content = [
      picture,
      h('h2', { text: exhibit.title }),
      h('p', { text: exhibit.text }),
      row(
        ...EXHIBITS.map((item, i) => btn(item.title, () => this.exhibits(i, atRack), false, i === index))
      ),
    ];
    const active = this.state.active;
    const atTaskVenue = () => this.task?.[0] === venueKey(this.r.inside?.b) && this.task?.[1] === 'exhibits';
    if (atRack && atTaskVenue() && exhibit.prop === 'bread-slicer-exhibit') {
      const feedback = h('p', {
        role: 'status',
        text: 'Which year belongs on the bakery’s history card?',
      });
      const choose = async (year) => {
        if (this.state.active?.run !== active.run || !atTaskVenue()) return;
        if (year !== 1928) {
          feedback.textContent = 'Check the date on the exhibit label and try again.';
          return;
        }
        await this.advance();
        this.close();
      };
      content.push(
        feedback,
        row(...[1918, 1928, 1938].map((year) => btn(String(year), () => choose(year))))
      );
    }
    content.push(
      btn(atRack ? 'Put guide back' : 'Back to places', () => (atRack ? this.close() : this.guide()))
    );
    this.show('Grand River Historical Society Museum', content, 'Local exhibit guide');
  }
  async visit(door) {
    const r = this.r;
    if (
      !['foot', 'interior'].includes(r.player.mode) ||
      this.state.active ||
      r.teeFavor?.active ||
      r.streetJobs?.active ||
      r.heatState?.level
    )
      return;
    this.close();
    await r.teleport(door.x, door.z, door.heading);
    if (r.player.mode === 'foot' && !door.openAir) r.enterInterior(door.b);
    if (door.openAir && this.waypoint === door.key) {
      this.r.neighbor?.arrive(this.r,door.key);
      this.waypoint = null;
    }
  }
  watchFilm(number) {
    const projector = this.r.inside?.projector;
    const video = projector?.takeSeat(number);
    if (!video) return;
    this.screening?.keys.abort();
    const keys = new AbortController();
    this.screening = { keys, projector, video };
    const film = screenFilm(number);
    const ticket = this.state.active ? { ...this.state.active } : null;
    const status = h('p', { class: 'tg-status', role: 'status', text: film.subject });
    const play = btn('Pause film', () => {
      if (video.paused || video.ended) {
        if (video.ended) video.currentTime = 0;
        void video.play().catch(() => {
          status.textContent = 'Select Play film to start.';
        });
      } else video.pause();
    });
    const sound = btn('Enable sound', () => {
      video.muted = !video.muted;
    });
    const sync = () => {
      play.textContent = video.ended ? 'Replay film' : video.paused ? 'Play film' : 'Pause film';
      sound.textContent = video.muted ? 'Enable sound' : 'Mute sound';
    };
    for (const event of ['play', 'pause', 'volumechange'])
      video.addEventListener(event, sync, { signal: keys.signal });
    video.addEventListener(
      'ended',
      () => {
        sync();
        status.textContent = 'End of the film · ' + film.title;
        const current = this.state.active;
        if (
          current &&
          current.run === ticket?.run &&
          current.stage === ticket.stage &&
          this.task?.[1] === 'film:' + number
        )
          void this.advance();
      },
      { signal: keys.signal }
    );
    video.addEventListener(
      'error',
      () => {
        status.textContent = 'The film could not load. Re-enter the screening to retry.';
      },
      { signal: keys.signal }
    );
    video.className = 'town-film';
    video.setAttribute('aria-label', film.title);
    this.show(
      film.title,
      [
        video,
        status,
        row(
          play,
          sound,
          btn('Return to auditorium', () => this.close())
        ),
      ],
      'Grand 6 · Auditorium ' + number
    );
    sync();
  }
  endScreening() {
    if (!this.screening) return;
    this.screening.keys.abort();
    this.screening.projector.leaveSeat();
    this.screening = null;
  }
  async openGame(key) {
    if (this.advancing) await this.advancing;
    const site = venueKey(this.r.inside?.b);
    const venues = key === 'hoops' ? ['lanes', 'ymca'] : key === 'lift' ? ['shops'] : ['lanes'];
    if (!venues.includes(site)) return;
    this.modal();
    this.game?.dispose();
    const started = this.state.active ? { ...this.state.active } : null;
    const view = this.game = new TownGameView(
      this.hud,
      key,
      this.state.best[key] ?? 0,
      async (id, score) => {
        const result = await this.update({ type: 'score', id, score, job: started, venue: site });
        if (started) this.jobNotice(started.id, result);
        if (this.game === view && started?.id === 'hardwood' && this.task?.[1] === 'hoops' && result.status === 'scored')
          view.game.message += site === 'ymca' ? ' Three baskets qualify the scorecard. Try another round.' : ' File the qualifying round at the YMCA hoop.';
      },
      () => this.close(),
      { venueName: site === 'ymca' ? VENUES.ymca.name : undefined, sound: this.r.game.sound }
    );
  }
  radioCar(v = this.r.myVehicle()) {
    return !!v && !v.wrecked && v.kind !== 'cart' && v.kind !== 'heli' && !isPedalled(v.kind);
  }
  driveAudio(v, audible) {
    const available = this.radioCar(v);
    if (this.hud.radioBtn.hidden === available) this.hud.radioBtn.hidden = !available;
    this.radio.sync(this.state.radio, available && audible);
    if (available && audible) this.tapeView.nowPlaying();
  }
  input(dt, pad, edges, pressed) {
    if (pressed.has('KeyM') && this.r.player.mode !== 'golf' && !this.hud.overlayOpen && !this.r.paused) {
      this.atlas.open();
      return true;
    }
    if (pressed.has('KeyT') && !this.r.hud.overlayOpen && this.radioCar()) {
      this.tapeView.radioMenu();
      return true;
    }
    const turn = pressed.has('BracketRight') || edges.has('right') ? 1 : pressed.has('BracketLeft') || edges.has('left') ? -1 : 0;
    if (turn && !this.r.hud.overlayOpen && !this.r.phone?.isOpen && this.radioCar()) this.tapeView.tuneStep(turn);
    if (this.game) {
      if (!this.game.panel.isConnected) {
        this.game.dispose();
        this.game = null;
        return false;
      }
      this.game.tick(dt, pad, edges, pressed);
      return true;
    }
    if (!this.panel?.isConnected) {
      this.clearPreview();
      if (this.panel) this.tapeView.dispose();
      this.panel = null;
      return false;
    }
    if (edges.has('b') || edges.has('start') || pressed.has('Escape')) this.close();
    else padMenuButtons(this.panel, edges);
    return true;
  }
  parkingSpot(door, kind, except, occupied = true) {
    const r = this.r,
      s = VEHICLES[kind],
      outward = door.heading + Math.PI;
    for (const radius of [7, 10, 13, 16, 20, 24])
      for (const offset of [0, 0.45, -0.45, 0.85, -0.85, 1.4, -1.4, 2, -2, Math.PI]) {
        const ang = outward + offset,
          x = door.x + Math.sin(ang) * radius,
          z = door.z - Math.cos(ang) * radius;
        if (
          !r.world.inBounds(x, z) ||
          r.env.blocked(x, z, s.length / 2 + 0.3) ||
          r.world.waterAt(x, z) ||
          r.world.safeZoneAt(x, z)
        )
          continue;
        if (occupied) {
          const others = [...r.vehicles.values(), ...r.systems.traffic.cars, ...(r.net?.bodies ?? [])];
          if (
            others.some(
              (v) =>
                v !== except &&
                v.id !== except?.id &&
                Math.hypot(v.x - x, v.z - z) < s.length / 2 + (VEHICLES[v.kind]?.length ?? 2) / 2 + 0.9
            )
          )
            continue;
        }
        return [x, z, outward];
      }
    return null;
  }
  atDealer() {
    const r = this.r, lot = this.doors.dealer;
    if (r.player.mode === 'interior') return venueKey(r.inside?.b) === 'dealer';
    return !!lot?.lot && r.player.mode === 'foot' && Math.hypot(r.player.x - lot.x, r.player.z - lot.z) < 6;
  }
  prepareDemonstrator(replace = null, id = DEMO_ID) {
    const r = this.r,
      door = this.doors.dealer;
    if (!door || (r.vehicles.has(id) && r.vehicles.get(id) !== replace)) return;
    if (replace && (r.net?.session || replace.driver)) return;
    const tracked = id === CRAWLER_DEMO_ID;
    const { kind, colour } = tracked ? PIONEER : DEALER_STOCK.roadster;
    const spot = this.parkingSpot(door, kind, replace, !!replace || tracked);
    if (!spot) return;
    const [x, z, heading] = spot;
    const v = newVehicle(kind, [x, z], heading, { id, colour });
    v.y = r.world.heightAt(x, z);
    vehicleStep(v, {}, r.world, 1 / 60);
    r.addVehicle(v);
    this.stock.set(id, { kind: v.kind, x, z, heading, colour });
    return v;
  }
  /**
   * The rest of the catalogue on Randy’s lot, nose to the street on the yard's spots (town-dealer-yard.js): the two
   * floor cars above are the test drives; these stand for sale. Fixed ids and spots, so every copy has the same cars.
   */
  prepareFloorStock() {
    const r = this.r, plan = r.dealerYard?.plan;
    if (!plan) return;
    const bikes = plan.bikes.map((spot) => ({ ...spot, id: bikeId(DEALER_PLACE, spot.kind) }));
    [...plan.stock, ...bikes].forEach((spot, i) => {
      const id = spot.id ?? FLOOR_STOCK_IDS[i], offer = DEALER_CATALOG[spot.kind], s = VEHICLES[offer?.kind];
      if (!id || !s || r.vehicles.has(id)) return;
      if (r.env.blocked(spot.x, spot.z, s.width / 2 + 0.2) || r.world.waterAt(spot.x, spot.z)) return;
      const clear = s.length / 2 + 0.6;
      // Bikes stand side by side, a metre and a half apart.
      if ([...r.vehicles.values()].some((v) => Math.hypot(v.x - spot.x, v.z - spot.z) < (s.bike && VEHICLES[v.kind]?.bike ? 1.3 : clear + (VEHICLES[v.kind]?.length ?? 4) / 2))) return;
      const heading = -Math.PI / 2;
      const v = newVehicle(offer.kind, [spot.x, spot.z], heading, { id, colour: offer.colour });
      v.y = r.world.heightAt(spot.x, spot.z);
      vehicleStep(v, {}, r.world, 1 / 60);
      r.addVehicle(v);
      this.stock.set(id, { kind: v.kind, x: spot.x, z: spot.z, heading, colour: offer.colour });
    });
  }
  showroom(kind = 'roadster', notice = '') {
    if (!this.atDealer() || !Object.hasOwn(DEALER_CATALOG, kind)) return;
    this.wallet.refresh();
    const tracked = kind === 'crawler', loan = tracked ? 'Ripsaw' : 'MX-5';
    const offer = DEALER_CATALOG[kind],
      name = carName(offer),
      r = this.r;
    const slot = this.state.bays.findIndex((b, i) => !b && !this.wallet.pendingCar?.(i)),
      v = r.vehicles.get(tracked ? CRAWLER_DEMO_ID : DEMO_ID);
    const idle = v && !v.driver && Math.abs(v.speed) < 1.3;
    const onLot = idle && !v.wrecked && xy(v, this.doors.dealer) < 33;
    const recall = idle && !onLot && !r.net?.session;
    const pickup = idle && !onLot && !v.wrecked && !recall;
    const loanLabel = onLot ? 'Test-drive the ' + loan : recall ? 'Recall and test-drive the ' + loan
      : pickup ? 'Pick up the parked ' + loan : 'Demonstrator unavailable';
    const description = {
      roadster: 'Light, open-top two-seater with a short wheelbase.',
      coupe: 'Low two-seat grand tourer with a short, responsive steering rack.',
      crawler: 'Tracked survey carrier · Steer at a standstill to pivot. Keep moving across grass, gravel and snow.',
      vesper: 'Special order · Two-tone body, taller gears and the quickest launch on pavement. Less grip on loose surfaces.',
      rally: 'Four-seat hatch with extra grip on loose surfaces.',
      cruiser: 'Big V-twin with a pillion seat. Steady, heavy and happiest on an open road.',
      sportbike: 'Light four-cylinder with clip-on bars. The quickest thing on the lot and the easiest to drop.',
      dirtbike: 'Tall single with long suspension. Jumps, wheelies and field tracks.',
      standard: 'Small old twin with a bench seat. Slow, friendly and cheap.',
    };
    const content = [
      row(
        ...Object.keys(DEALER_CATALOG).map((k) =>
          btn(carName(DEALER_CATALOG[k]), () => this.showroom(k), false, k === kind)
        )
      ),
      h('h2', { text: name + ' · $' + offer.price }),
      h('p', { text: description[kind] }),
      h('p', {
        class: 'tg-status',
        role: 'status',
        text:
          notice ||
          'Wallet · $' +
            this.wallet.cash +
            ' · ' +
            (slot < 0 ? 'All four bays occupied' : 'Next free bay ' + (slot + 1)),
      }),
      btn(
        slot < 0 ? 'Garage full' : 'Buy for $' + offer.price + ' · bay ' + (slot + 1),
        async () => {
          const result = await this.update({ type: 'buy-car', slot, kind },
            () => this.atDealer() && !this.wallet.pendingCar?.(slot));
          if (this.panel?.isConnected && this.atDealer())
            this.showroom(
              kind,
              result.status === 'purchased'
                ? name + ' delivered to bay ' + (slot + 1) + ' at Prenger’s.'
                : result.status === 'insufficient'
                  ? 'Cash balance is too low.'
                  : 'That bay is already occupied.'
            );
        },
        slot < 0 || this.wallet.cash < offer.price,
        true
      ),
      h('p', {text: onLot || recall || pickup
        ? 'The ' + loan + ' is a free loaner. Purchased cars are delivered to your personal garage.'
        : 'Any showroom car can complete the demonstration route.'}),
      btn(loanLabel, () => this.testDrive(tracked ? 'crawler' : 'roadster'), !(onLot || recall || pickup)),
      btn('Town jobs', () => {
        this.guidePage = 'jobs';
        this.guide();
      }),
      btn('Leave sales desk', () => this.close()),
    ];
    this.showCar('Showroom', content, 'Randy’s Auto Sales', offer, 2);
  }
  async testDrive(kind = 'roadster') {
    if (!this.atDealer()) return;
    const r = this.r;
    const id = kind === 'crawler' ? CRAWLER_DEMO_ID : DEMO_ID;
    let v = r.vehicles.get(id);
    if (!v || v.driver || Math.abs(v.speed) >= 1.3) return this.showroom(kind, 'The demonstrator is in use.');
    if (!r.net?.session && (v.wrecked || xy(v, this.doors.dealer) >= 33)) v = this.prepareDemonstrator(v, id);
    if (!v || v.wrecked) return this.showroom(kind, 'The demonstrator is unavailable.');
    const approach = ['left','right'].map(side => doorPosition(v,side)).find(([x,z]) =>
      !r.env.blocked(x,z,0.35) && !r.world.waterAt(x,z) && !r.vehicleAt(x,z,v));
    if (!approach) return this.showroom(kind, 'Both doors are blocked. Move the obstruction and try again.');
    this.close();
    if (r.player.mode === 'interior' && !r.leaveInterior()) return;
    await r.teleport(approach[0], approach[1], v.heading);
    if (r.player.mode !== 'foot' || r.vehicles.get(id) !== v || v.wrecked ||
        xy(v,r.avatar) > VEHICLES[v.kind].length) return;
    r.net?.syncPosition();
    if (!r.enterVehicle({ id })) r.hud.toast('The demonstrator is already in use.');
  }
  atGarage() {
    return this.r.player.mode === 'interior' && venueKey(this.r.inside?.b) === 'garage';
  }
  parkedCar() {
    const v = this.r.vehicles.get(this.lastDriven),
      door = this.doors.garage;
    return v &&
      door &&
      !v.driver &&
      !v.wrecked &&
      v.id !== DEMO_ID && v.id !== CRAWLER_DEMO_ID &&
      Math.abs(v.speed) < 2 &&
      ROAD_CARS.includes(v.kind) &&
      xy(v, door) <= 32
      ? v
      : null;
  }
  refreshGarage(origin, slot, notice) {
    const panel = this.panel;
    if (!panel?.isConnected || !this.atGarage()) return;
    const view = garageViews.get(panel);
    if (panel !== origin && view?.owner !== this) {
      this.workshop?.refreshOpen?.();
      return;
    }
    // Another occupied bay keeps its controls, focus and preview. Empty bays can
    // gain or lose check-in options when a parked car is stored elsewhere.
    if (view && view.selected !== slot && view.inRoom === roomActive(this.r) &&
        !view.pending && !this.wallet.pendingCar?.(view.selected) &&
        sameGarageCar(view.car, this.state.bays[view.selected]) &&
        view.outside === this.r.vehicles.get(this.privateId(view.selected))) {
      view.status.textContent = 'Wallet · $' + this.wallet.cash;
      view.tabs.forEach((tab, i) => { tab.textContent = bayLabel(this.state.bays[i], i); });
      this.r.inside.updateGarage?.();
      return;
    }
    this.openGarage(view?.selected ?? slot, panel === origin ? notice : '', view?.angle);
  }
  openGarage(selected = this.selected ?? 0, notice = '', angle = 0) {
    if (!this.atGarage()) return;
    const inRoom = roomActive(this.r);
    if (inRoom && notice === ROOM_CHECK_IN) notice = '';
    this.r.inside.updateGarage?.();
    this.selected = selected;
    const bays = this.state.bays,
      car = bays[selected],
      parked = this.parkedCar();
    const parkedSlot = parked ? this.slotFor(parked.id) : -1;
    const outside = car && this.r.vehicles.get(this.privateId(selected));
    const tabs = bays.map((c, i) => btn(bayLabel(c, i), () => this.openGarage(i), false, i === selected));
    const status = h('p', { class: 'tg-status', role: 'status', text: notice || 'Wallet · $' + this.wallet.cash });
    const pending = this.wallet.pendingCar?.(selected);
    const view = { owner: this, selected, angle, tabs, status, car: car && { ...car }, outside, inRoom, pending: !!pending };
    const content = [
      h('p', {
        class: 'town-hint',
        text: inRoom
          ? ROOM_CHECK_IN
          : 'Park a road car within 32 m of the workshop and use the bench. Your bays and upgrades save in this browser.',
      }),
      row(...tabs),
      status,
    ];
    const show = () => {
      content.push(btn('Leave bench', () => this.close()));
      if (car) this.showCar('Personal garage', content, 'Chillicothe workshop', car, content.length - 2, view);
      else this.show('Personal garage', content, 'Chillicothe workshop');
      garageViews.set(this.panel, view);
    };
    if (pending && (!car || car.id === pending.car.id)) {
      const confirmed = pending.confirmed === 1;
      content.push(
        h('p', { text: confirmed
          ? 'Check-in confirmed. Finish saving this bay offline. Free up storage if needed.'
          : 'This bay is waiting for room confirmation. Checking the status won’t send another request.' }),
        confirmed ? btn('Finish saving bay', () => this.keep(selected, null, pending.attempt), inRoom, true)
          : btn('Check confirmation', () => this.openGarage(selected))
      );
      if (!car) return show();
    }
    const operation = async (action, ok) => {
      const panel = this.panel;
      const result = await this.update({ ...action, slot: selected }, () => {
        const current = this.r.vehicles.get(this.privateId(selected));
        return this.atGarage() && !current?.driver &&
          (action.type !== 'release' || (!current && this.wallet.pendingCar?.(selected)?.car.id !== action.id));
      });
      const record = this.state.bays[selected];
      if (outside && !outside.driver && record && result.status === 'serviced')
        this.applyCar(outside, record, action.type === 'repair');
      this.refreshGarage(
        panel, selected,
        result.status === 'insufficient'
          ? 'Cash balance is too low.'
          : ['stored', 'serviced', 'released'].includes(result.status)
            ? ok
            : 'That bay or car has changed.'
      );
    };
    const blocked = inRoom ? ROOM_CHECK_IN : parked && this.checkInBlock(selected, parked);
    if (!car) {
      const eligible = parked && !blocked && parkedSlot < 0 && !bays.some((c) => c?.id === (parked.licence ?? parked.id));
      if (blocked && !inRoom) content.push(h('p', { text: blocked }));
      content.push(
        btn(
          eligible
            ? 'Keep ' + carName(parked) + ' in bay ' + (selected + 1)
            : blocked ? 'Check-in unavailable' : 'Park a car to store it',
          () => {
            if (eligible) void this.keep(selected, parked);
          },
          !eligible,
          true
        )
      );
    } else {
      if (parkedSlot === selected && !pending) {
        if (blocked && !inRoom) content.push(h('p', { text: blocked }));
        content.push(btn('Check car back in', () => this.keep(selected, parked), !!blocked, true));
      }
      content.push(
        h('h2', { text: carName(car) + (outside ? ' · checked out' : '') }),
        h('p', {
          text:
            'Condition ' +
            car.condition +
            '% · ' +
            (car.tune ? 'Street tune installed' : 'Factory engine'),
        }),
        row(
          btn(
            outside ? 'Bring to forecourt' : 'Take out car',
            () => this.retrieve(selected),
            car.condition <= 0,
            true
          ),
          btn(
            'Repair · $' + PRICES.repair,
            () => operation({ type: 'repair', id: car.id }, 'Repairs complete.'),
            car.condition === 100
          ),
          btn(
            'Tune engine · $' + PRICES.tune,
            () =>
              operation(
                { type: 'tune', id: car.id },
                'Street tune installed · 18% stronger acceleration.'
              ),
            car.tune
          )
        ),
        btn('Brakes & tires', () => this.workshop.open(selected)),
        h('h3', { text: 'Paint · $' + PRICES.paint }),
        row(
          ...Object.entries(PAINTS).map(([name, value]) => {
            const b = btn(
              name,
              () =>
                operation({ type: 'paint', id: car.id, paint: name }, 'Paint changed to ' + name + '.'),
              value === car.colour
            );
            b.style.setProperty('--paint', '#' + value.toString(16).padStart(6, '0'));
            b.classList.add('paint-swatch');
            return b;
          })
        ),
        btn(
          'Release bay…',
          () =>
            this.show(
              'Release this bay?',
              [
                h('p', {
                  text:
                    'Remove ' + carName(car) + ' and its upgrades from bay ' + (selected + 1) + '?',
                }),
                row(
                  btn('Keep car', () => this.openGarage(selected), false, true),
                  btn('Release car', () => operation({ type: 'release', id: car.id }, 'Bay released.'))
                ),
              ],
              'Personal garage'
            ),
          !!outside || pending?.car.id === car.id
        )
      );
    }
    show();
  }
  retrieve(slot) {
    if (!this.atGarage()) return;
    this.wallet.refresh();
    const car = this.state.bays[slot];
    if (!car || car.condition <= 0) {
      this.openGarage(slot, 'Repair this car first.');
      return;
    }
    const r = this.r;
    const id = this.privateId(slot);
    let v = r.vehicles.get(id);
    if (!id || (v && (v.driver || v.kind !== car.kind))) {
      this.openGarage(slot, 'This car is in use. Try again when it is free.');
      return;
    }
    const spot = this.parkingSpot(this.doors.garage, car.kind, v);
    if (!spot) {
      this.openGarage(slot, 'The forecourt is full. Clear a space and try again.');
      return;
    }
    const [x, z, heading] = spot;
    this.close();
    if (!r.leaveInterior()) return;
    if (!v) v = r.addVehicle(newVehicle(car.kind, [x, z], heading, { id, colour: car.colour }));
    Object.assign(v, {
      x,
      z,
      heading,
      y: r.world.heightAt(x, z),
      speed: 0,
      pitch: 0,
      roll: 0,
      steer: 0,
      moved: true,
    });
    this.applyCar(v, car);
    this.issued.set(slot, v);
    vehicleStep(v, {}, r.world, 1 / 60);
    Object.assign(r.avatar, { x: v.x, y: v.y, z: v.z });
    r.syncFromAvatar();
    r.net?.syncPosition();
    if (r.enterVehicle({ id })) {
      r.hud.toast(carName(car) + ' · bay ' + (slot + 1), 'good');
    }
  }
}
