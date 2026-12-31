import { readComfort, saveComfort, tuneMovement, comfortSettings } from './player-comfort.js';
import { trafficSignalList } from './streetscape-photo-fixtures.js';
import { Indicators } from './road-instruments.js';
import { signalLit, trafficSignalSide } from './car-signals.js';
import { sceneOf } from './indoor-audio.js';
import { CrossingCourtesy } from './crossing-courtesy.js';
import { NightSession } from './night-session.js';
import { printPortrait } from './square-activities.js';
import { RinkSession } from './rink-session.js';
import { Collection, edition } from './pawn-collection.js';
import { supercenterLift } from './retail-frontage.js';
import { cityLine } from './city-line.js';
import { jetpack } from './skyline-view.js';
import { watchGame } from './game-day-view.js';
import { SKY_OPTIONS, localForecast, weatherParticles, snowCover } from './seasonal-weather.js';
import { propertyDesk } from './property-view.js';
import { showStreetPhotos } from './street-photos.js';
import { PostcardTrail } from './postcard-trail.js';
import { h as makeHudElement } from './hud-roam.js';
// Free roam: the local player on foot, swimming, in vehicles and interiors, the golf hand-off,
// ambient traffic and pedestrians, the third-person and vehicle cameras, and drawing all of it.
// The rules live in roam-core.js (pure, tested); this file wires them to the simulation modules,
// three.js views, input devices and the HUD.
import * as THREE from 'three';
import { roadCamera } from './drive-motion.js';
import { ChassisLean, DriftChain, surfaceGrip, gearLabel } from './drive-dynamics.js';
import { DrivePlay } from './drive-play.js';
import { hasCafe, WEBSTER_BAYS } from './webster-square.js';
import { parkSteps } from './parked-streets.js';
import { trafficLevel } from './town-clock.js';
import { RiverAir } from './river-air.js';
import { heliLean, heliLook } from './flight-camera.js';
import { LakeTrip } from './lake-trip.js';
import { TownLife } from './town-life.js';
import { HomeLife } from './home-life.js';
import { DEMO_ID } from './town-progress.js';
import { StreetJobs } from './street-jobs-view.js';
import { RoadsideAssist } from './roadside-assist-view.js';
import { StreetEvents } from './street-events-view.js';
import { SURFACE, graphicsQuality, saveGraphicsQuality } from './config.js';
import { newAvatar, avatarStep, worldEnv, moveFromInput, AVATAR, bodyHeight, struckByVehicle } from './avatar.js';
import { footCamera, footInput, moveLabels } from './foot-moves.js';
import { stamina } from './stamina.js';
import { aimHelp } from './aim-help.js';
import { footEnv } from './foot-solids.js';
import { readPad, PadEdges, firstPad } from './gamepad.js';
import { padMenuButtons } from './input.js';
import { LocalMenu } from './local-menu.js';
import { TOWER, placeInTower } from './local-tower.js';
import { VEHICLES, CRAWLER_DEMO_ID, PARKED_TRIMS, parkedVehicleKind, newVehicle, newHeli, vehicleFeel, vehicleStep, heliStep, seatPosition, isDeepVehicleWater } from './vehicle.js';
import { parkedBikes } from './bike-places.js';
import { bikeHint, bikeWeight, drawRiders, onBike, rideCamera, throwRider, trafficRide } from './bike-ride.js';
import { getIn, getOut, boardingPose, boardingDoor, stillOutside, lowSeat } from './vehicle-boarding.js';
import { buildLanes, Traffic } from './traffic.js';
import { streetStopSigns } from './streetkit.js';
import { physique } from './npc-wardrobe.js';
import { streetSeed } from './street-gestures.js';
import { buildWalkways, Peds, pedestrianAnimation, pedestrianLook, pedestrianMover, STAGGER_SECONDS } from './peds.js';
import { layoutFor, canEnter, interiorEnv, interiorSightPitch, exitPoint, exteriorAccess, roofOnly } from './interiors.js';
import { tradeName } from './place-rooms.js';
import { stairLanding } from './dale-interior.js';
import { respawnPoint, MAX_HEALTH, WEAPONS, fire, vehicleHitDamage, canDamage, combatWorld, noCombatZoneAt, bodyPart } from './combat.js';
import { newHeat, report, heatStep, clearHeat, timeToClearHeat, HEAT, Police, activePolice } from './wanted.js';
import { PoliceCrews } from './npc-officers.js';
import { StreetFoes } from './combat-foes.js';
import { Duel, placeFor } from './combat-duel.js';
import { PoliceChase } from './police-chase.js';
import * as cmb from './roam-combat.js';
import { savedStyle, saveStyle, cleanStyle, savedLook, saveLook, starterLook, validLook, VOLUNTEER_LOOK } from './appearance.js';
import { editAppearance } from './appearance-view.js';
import { People } from './people.js';
import { shopVisitors, SHOP_VISITORS } from './shop-visitors.js';
import { NeighborGreeting } from './neighbor.js';
import { GroundContacts } from './ground-contacts.js';
import { TireTrails } from './tire-trails.js';
import { VehicleViews, vehicleHoodMount, vehicleSeatOffsets } from './vehicles-view.js';
import { InView } from './view-cull.js';
import { buildVehicleCockpit, vehicleCockpitMount } from './vehicle-cockpit.js';
import { CockpitView, cockpitFov } from './cockpit-view.js';
import { StreetWeatherEffects } from './street-weather-effects.js';
import { finish } from './stream-work.js';
import { automaticHeadlights, blendStreetWeather, streetWeatherAt, townWeatherAt, DAY_CYCLE } from './street-weather.js';
import { createFray, disposeInterior, interiorRemote, interiorSteps, loadRooms, roomsReady } from './rooms.js';
import { CrashEffects } from './crash-effects.js';
import { WheelDust } from './wheel-dust.js';
import { WaterFx } from './water-fx.js';
import { HitEffects } from './hit-effects.js';
import { Arrival } from './arrival.js';
import { CombatFx } from './combat-fx.js';
import * as gunplay from './combat-play.js';
import { CombatArms } from './combat-arms.js'; // weapon wheel, melee, grenades, armour, scopes, bullets on the city
import { counterBlock } from './combat-shop.js';
import * as driveby from './combat-driveby.js';
import { LocalSession, WORLD_PLAYER_LIMIT } from './net.js';
import * as core from './roam-core.js';
import { nearTrunks, trunkHit, settleArm } from './camera-occluders.js';
import { CameraFeel } from './camera-feel.js';
import { ArmoryGear, ECONOMY, LocalWallet, SHOP_ITEMS, WALLET_KEY, storeCheckout } from './roam-economy.js';
import { storefrontFor } from './storefronts.js';
import { buildCheckoutView } from './economy-view.js';
import { NearList } from './near-list.js';
import { FirstTeeFavor, FIRST_TEE_FAVOR_REACH } from './first-tee-favor.js';
import { firstTeeRoute } from './first-tee-route.js';
import { COUNTRY_CLUB, golfCourse } from './golf-courses.js';
import { practiceFacilities } from './golf-practice.js';
import { GOLF_STAGE, golfStage } from './golf-presence.js';
import { FirstTeeView } from './first-tee-view.js';
import { cityCircuitPlans } from './circuit-route.js';
import { drivingInstruction } from './city-navigation.js';
import { CircuitTrial, circuitGap, circuitGoalText, circuitVehicle, formatCircuitTime, gateOffset } from './circuit.js';
import { CircuitView } from './circuit-view.js';
import { canRobPedestrian, PED_REACH } from './street-encounters.js';
import { roundLength } from './rules.js';
import { DestructionView } from './destruct-view.js';
import { FireSystem } from './fire-system.js';
import { CarTheft } from './car-theft-play.js';
import { PhoneSystem } from './phone-system.js';
import { TrainRoam } from './train-roam.js';
import { AmbientLife } from './ambient-life.js';
import { inSight, nearestPlayer, SIGHT } from './despawn-sight.js';
import { drawFrame, drawOwn } from './linear-frame.js';
import { easeWater } from './water-reflection.js';

const PEDS_FOR = { low: 12, medium: 20, high: 30 };

const CORA_LOOK = [1, 6, 3, 4];
const CART_COLOUR = 0xf1f0ea;
// Camera per view: default distance, zoom range, default pitch.
const CAM = {
  foot: { dist: 6.2, min: 1.8, max: 14, pitch: 0.2, height: 1.65 },
  vehicle: { dist: 11, min: 4.5, max: 24, pitch: 0.2, height: 2 },
  heli: { dist: 17, min: 9, max: 40, pitch: 0.24, height: 2.2 },
  interior: { dist: 8, min: 3, max: 14, pitch: 1.15, height: 1.1 },
};
const DRIVE_VIEWS = [
  { label: 'Chase camera', distance: CAM.vehicle.dist, tilt: 0 },
  { label: 'Close chase camera', distance: 7.8, tilt: -0.04 },
  { label: 'Wide chase camera', distance: 16, tilt: 0.07 },
  { label: 'Hood camera', distance: CAM.vehicle.dist, tilt: 0, hood: true },
  { label: "Driver's-eye camera", distance: CAM.vehicle.dist, tilt: 0, cockpit: true },
];
const TAU = Math.PI * 2;
const wrap = (a) => a - TAU * Math.floor((a + Math.PI) / TAU);
const { clamp, lerp } = THREE.MathUtils;

function jobTime(seconds) {
  const tenths = Math.round(seconds * 10);
  return `${Math.floor(tenths / 600)}:${((tenths % 600) / 10).toFixed(1).padStart(4, '0')}`;
}

/**
 * Ambient life behind one update: traffic, pedestrians and unattended vehicles. With authority
 * 'host' this client simulates; with 'client' it applies the latest snapshot a network layer gave
 * it (applySnapshot) instead. The local player's own body and vehicle are never in here: each
 * player is the authority for those.
 */
export class Systems {
  constructor({ world, quality, tier, rng }) {
    const c = world.course;
    // Signalised junctions, with the downtown Washington St timing group (streetscape-photo-fixtures.js).
    const signals = trafficSignalList(c);
    this.world = world;
    this.traffic = new Traffic(buildLanes(c.roads, c.junctions, c.bounds), { rng, maxCars: quality.cars, signals, stopSigns: streetStopSigns(c), performanceCars: true, bikes: true, streetLife: true,
      demand: trafficLevel, // by the hour and the part of town (town-clock.js)
      roadHeight: (x, z, road) => world.roadHeightAt?.(x, z, road) ?? world.heightAt(x, z), drivers: true,
      physics: { world, newVehicle, vehicleStep } }); // hard-hit cars slide off their lane (traffic.js)
    this.peds = new Peds(buildWalkways(c, world), world, { rng, max: PEDS_FOR[tier] ?? 20, streetLife: true });
    // Police cars on the real vehicle model; their steering is scaled for it (roam-combat.js).
    // Near the player they break fences, poles and weak walls like the player's car (traffic.js breakables).
    const breakStep = (v, input, w, dt, near) => vehicleStep(v, input, w, dt, this.traffic.breakables(v, near));
    this.police = new Police(c, world, { rng, vehicleApi: cmb.policeVehicleApi({ newVehicle, vehicleStep: breakStep }) });
    this.weather = streetWeatherAt(0);
    this.authority = 'host';
    this.pending = null;
  }

  /** 'host' simulates; 'client' applies snapshots. Becoming host carries on from the newest snapshot. */
  setAuthority(a) {
    const next = a === 'client' ? 'client' : 'host';
    if (next === 'host' && this.authority === 'client') this.applyPending();
    this.authority = next;
  }

  /** A player has just come from far away (arrival.js). */
  arrived() { this.traffic.arrived(); this.peds.arrived(); }

  sampleWeather() {
    return townWeatherAt(this.traffic.time, this.weather);
  }

  /** Host: the state another client needs to carry on. */
  snapshot() {
    return { time: this.traffic.time, nextCar: this.traffic._id, cars: this.traffic.snapshot(), peds: this.peds.snapshot(), police: this.police.snapshot() };
  }

  /** Client: queue a snapshot from the host; applied on the next update. */
  applySnapshot(s) { this.pending = s; }

  applyPending() {
    const s = this.pending;
    this.pending = null;
    if (!s) return;
    if (Array.isArray(s.cars)) this.traffic.applySnapshot(s.cars, s.time);
    this.sampleWeather();
    if (s.peds) this.peds.applySnapshot(s.peds);
    if (Array.isArray(s.police)) this.police.applySnapshot(s.police);
  }

  /**
   * @param {number} dt
   * @param {{obstacles: object[], players: object[], movers: object[], idle: object[],
   *   suspects?: object[], copVehicles?: object[], copBodies?: object[], threats?: object[]}} ctx
   */
  update(dt, ctx) {
    if (this.authority === 'host') {
      this.traffic.setObstacles(ctx.obstacles);
      // Drivers pull over for sirens; their horns warn pedestrians and are played by updateCityAudio (traffic-drivers.js).
      const sirens = this.sirenList ??= [];
      sirens.length = 0;
      for (const u of this.police.units) if (u.siren && u.vehicle) sirens.push(u.vehicle);
      for (const e of ctx.sirens ?? []) sirens.push(e);
      this.traffic.setSirens(sirens);
      this.traffic.setThreats?.(ctx.threats ?? []); // drivers get clear of gunfire, blasts and fires (traffic.js)
      this.traffic.step(dt, this.weather.wetness, ctx.players);
      this.trafficEvents = this.traffic.drainEvents();
      for (const e of this.trafficEvents) {
        if (e.type === 'horn') this.peds.warnOfHorn(e);
        else if (e.type === 'crash' && e.impact > 4) this.peds.witnessCrash(e.x, e.z); // onlookers flinch, stare or run
      }
      this.sampleWeather();
      this.peds.step(dt, { weather: this.weather, players: ctx.players, vehicles: ctx.movers, parked: ctx.parked, threats: ctx.threats ?? [] });
      // Police: suspects carry their own heat level; sight and arrests of the local player are judged locally.
      this.police.step(dt, { suspects: ctx.suspects ?? [], vehicles: ctx.copVehicles ?? [], bodies: ctx.copBodies ?? [],
        players: ctx.players, wetness: this.weather.wetness });
    } else {
      this.applyPending();
      // Between snapshots, police cars roll on along their heading.
      for (const u of this.police.units) {
        const v = u.vehicle;
        v.x += Math.sin(v.heading) * v.speed * dt;
        v.z -= Math.cos(v.heading) * v.speed * dt;
        v.y = this.world.heightAt(v.x, v.z, v.y);
      }
    }
    const footing = { wetness: this.weather.wetness };
    for (const v of ctx.idle) {
      if (!coastingVehicle(v)) continue;
      if (v.kind === 'heli') heliStep(v, { engine: false, lift: -1 }, this.world, dt);
      else {
        // An unattended car can push the next parked one. Driven cars are simulated by their owners.
        const others = [];
        for (const u of ctx.parked?.values() ?? []) {
          if (u !== v && !u.driver && u.kind !== 'heli' && Math.abs(u.x - v.x) < 12 && Math.abs(u.z - v.z) < 12) others.push(u);
        }
        const { hits } = vehicleStep(v, {}, this.world, dt, { ...footing, others });
        for (const hit of hits) if (hit.kind === 'vehicle' && ctx.parked?.has(hit.id)) ctx.parked.get(hit.id).moved = true;
      }
    }
  }
}

function coastingVehicle(v) {
  return !v.driver && (v.kind === 'heli' ? !v.landed || v.rotor > 0 :
    !!v.unsettled || Math.abs(v.speed) > .05 || Math.abs(v.lat) > .05 || Math.abs(v.crashYaw) > .005 || !!v.impactMotion);
}

/** "Days Inn" or "motel", where the map alone would say "shop" or "house". */
const placeName = (b) => (!storefrontFor(b) && !b.venueName && !b.venue && tradeName(b)) || core.buildingLabel(b);
const LATER = Symbol('set up in steps');

/** Whether a townsperson's body (npc-wardrobe.js) is a woman's: their voice follows (street-voices.js). */
const isWoman = (id) => physique(streetSeed(id)).female;

/** How loud hand-audio.js's sounds of the body are. */
const HANDS = Object.freeze({ punch: 0.55, swing: 0.14, landing: 0.5, vault: 0.26, climb: 0.22 });

export class Roam {
  /**
   * @param {object} deps world, scene, camera, renderer, view (createWorldView), input (Input), hud (RoamHud),
   *   touch (TouchControls|null), game (Game, embedded), quality, tier, name
   */
  constructor(deps) {
    if (deps === LATER) return; // inSteps
    for (const _ of this.setUp(deps));
  }

  /** The same, in steps city.js pauses between for the loading screen; returned after the last. */
  static *inSteps(deps) {
    const roam = new Roam(LATER);
    yield* roam.setUp(deps);
    return roam;
  }

  *setUp({ world, scene, camera, renderer, view, input, hud, touch, game, quality, tier, name }) {
    Object.assign(this, { world, scene, camera, renderer, view, input, hud, touch, game, quality, tier });
    this.course = world.course;
    this.rng = core.seededRng((Date.now() ^ 0x5bd1e995) >>> 0);
    this.env = worldEnv(world);
    this.handlers = new Map();
    this.time = 0;
    this.paused = false;
    this.device = input.touch ? 'touch' : 'keys';
    this.padEdges = new PadEdges();
    this.sinkTimer = 0;
    this.driveLoad = 0;
    this.driveLean = { pitch: 0, roll: 0 };
    this.chassis = new ChassisLean();
    this.driftChain = new DriftChain();
    this.drivePlay = new DrivePlay(this); // the feel of speed (drive-play.js)
    this.driveHandbrake = false;
    this.seatMotion = null;
    this.impactAt = -1;
    this.baseFov = camera.fov;
    this.comfort = readComfort();
    touch?.setComfort(this.comfort);
    this.indicators = new Indicators();
    const media = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
    const settings = this.comfort;
    this.reducedMotion = { get matches() { return settings.motion === 'reduce' || !!media?.matches; } };
    this.feel = new CameraFeel(this); // camera-feel.js: train and aircraft rumble on foot, focus blur, film grain
    this.inside = null;
    this.golfSpot = null;
    this.mapClock = 0;
    this.perf = { step: 0, render: 0, frames: 0 };
    const spawn = this.course.spawn ?? { pos: [160, 215], heading: 0 };
    this.player = core.newPlayer({ pos: spawn.pos, heading: spawn.heading, name: name || 'Player' });
    this.avatar = newAvatar(spawn.pos, spawn.heading, this.env);
    this.syncFromAvatar();
    this.cam = { yaw: spawn.heading, pitch: CAM.foot.pitch, dist: CAM.foot.dist, idle: 9, fresh: true };
    this.zoom = { foot: CAM.foot.dist, vehicle: CAM.vehicle.dist, heli: CAM.heli.dist, interior: CAM.interior.dist };
    this.driveView = 0;
    this.highBeams = false;
    this.nextHornAt = 0;

    yield;
    this.systems = new Systems({ world, quality, tier, rng: this.rng });
    yield;
    this.sky = 'auto';
    this.visibleWeather = streetWeatherAt(0);
    this.weatherFrame = { camera, cars: this.systems.traffic.cars, graphicsRung: 0 };
    this.weatherEffects = null;
    this.headlightTraffic = [];
    this.vehicles = new Map();
    yield* this.vehicleSteps();
    yield;
    this.doors = this.course.buildings.flatMap((b) => {
      if ((b.closed === true && !b.roomDoor) || roofOnly(b)) return [];
      const exit = exteriorAccess(b, this.env);
      if (!exit && !(Array.isArray(b.door) && b.door.length >= 3 && b.door.every(Number.isFinite))) return [];
      const [x, z, outward] = exit ?? exitPoint(b);
      return [{ b, x, z, heading: wrap(outward + Math.PI), exit, allowed: !!exit && canEnter(world, b) }];
    });
    this.doorById = new Map(this.doors.map((d) => [d.b.id, d]));
    this.doorsClose = new NearList(this.doors, 5);
    this.tees = (this.course.holes?.[0]?.tees ?? []).map((t) => t.pos);
    this.golfStarts = (this.course.golfCourses ?? []).flatMap((course) =>
      [course.start, ...course.holes[0].tees.map((tee) => tee.pos)].filter(Boolean)
        .map(([x, z]) => ({ kind: 'golf', id: course.id, courseId: course.id, x, z, label: `Play ${course.name}` })));
    this.golfPractice = practiceFacilities(world);
    this.teePlan = firstTeeRoute(world, this.env);
    this.teeFavor = this.teePlan ? new FirstTeeFavor(this.teePlan) : null;
    if (this.teeFavor && !this.teeFavor.unlocked) {
      const [x, z] = this.teePlan.board;
      this.player.heading = this.avatar.heading = this.cam.yaw = Math.atan2(x - this.player.x, this.player.z - z);
    }
    this.teeView = this.teePlan ? new FirstTeeView(scene, world, this.teePlan) : null;
    this.circuits = new Map(cityCircuitPlans(world).map(plan => [plan.id, new CircuitTrial(plan)]));
    this.circuit = this.circuits.values().next().value ?? null;
    this.circuitResultUntil = 0;

    // Views.
    yield;
    const shadows = view?.textures?.canopyShadows;
    const weather = view?.textures?.weatherUniforms;
    this.people = new People(Math.max(64, WORLD_PLAYER_LIMIT + this.systems.peds.max), shadows, weather);
    this.vviews = new VehicleViews(VEHICLES, { max: 128, shadows, weather });
    this.inView = new InView();
    yield;
    this.circuitView = this.circuit ? new CircuitView(scene, world, this.vviews) : null;
    this.contacts = new GroundContacts(world, 176, weather?.uCloud, weather?.uNight, weather);
    this.people.contacts = this.vviews.contacts = this.contacts;
    this.tireTrails = new TireTrails(world, this.vviews.kinds, tier === 'low' ? 80 : 160);
    scene.add(this.people.group, this.vviews.group, this.contacts.mesh, this.tireTrails.mesh);
    this.interiorScene = new THREE.Scene();
    this.interiorScene.background = new THREE.Color(0x15181c);
    this.interiorScene.add(new THREE.HemisphereLight(0xfff6e8, 0x4a4038, 1.9));
    const sun = new THREE.DirectionalLight(0xffffff, 1.1);
    sun.position.set(4, 10, 6);
    this.interiorScene.add(sun);
    this.interiorPeople = new People(10 + SHOP_VISITORS); // + the club's cast and other players (interior-club-people.js, interior-guests.js)
    this.interiorScene.add(this.interiorPeople.group);
    this.arrival = new Arrival(this); // arrival.js: a dark screen while the city far away is built
    this.interiorWarmup = null; // interior-warmup.js: the rooms' programs; city.js loads it once the city is showing
    this.seatOffsets = Object.fromEntries(Object.keys(VEHICLES).map((k) => [k, vehicleSeatOffsets(k, VEHICLES)]));
    this.hoodMounts = Object.fromEntries(Object.keys(VEHICLES).map((kind) => [kind, vehicleHoodMount(kind, VEHICLES)]));
    this.cockpitMounts = Object.fromEntries(Object.keys(VEHICLES).map(kind => [kind, vehicleCockpitMount(kind, VEHICLES)]));
    this.cockpit = new CockpitView(buildVehicleCockpit, VEHICLES, tier);

    this.solidAt = (x, y, z) => {
      const g = world.terrainHeightAt?.(x, z) ?? world.heightAt(x, z);
      if (y < g + 0.3 || world.bridgeSolidAt?.(x, y, z)) return true;
      const b = world.buildingAt(x, z, true);
      if (b?.pavilion) {
        const grade = b.roofParts?.[0]?.datum ?? g;
        return y >= grade + b.height - 0.15 && y <= grade + b.ridge + 0.25;
      }
      return !!b && b.kind !== 'carport' && y < g + (b.ridge ?? b.height ?? 6) + 0.3;
    };

    this.customLook = savedLook();
    this.startLook = starterLook(); // your own from the first visit, so strangers in the city don't all look alike
    this.volunteerLook = VOLUNTEER_LOOK.map((n, i) => (i === 0 || i === 3 ? this.startLook[i] : n)); // the outfit on the same person
    this.wardrobe = savedStyle();
    this.neighbor = new NeighborGreeting();
    const resumeKeys = () => { if (!this.input.touch) this.input.surface.focus({preventScroll:true}); };
    hud.on('greet', () => { this.neighbor.tapped = true; resumeKeys(); });
    hud.on('revisit',id=>{
      if (this.neighbor.revisit(this,id)) this.setPaused(false);
    });
    hud.on('end-conversation', () => { this.neighbor.cancel(); resumeKeys(); });
    hud.on('another-tip', () => { this.neighbor.more = true; resumeKeys(); });
    hud.on('signal', value => { this.signalTap=value; resumeKeys(); });
    hud.on('comfort', values => {
      Object.assign(this.comfort,comfortSettings(values));
      this.touch?.setComfort(this.comfort);
      if (!saveComfort(this.comfort)) hud.toast('Control changes apply for this session.');
    });
    this.bindUi();
    this.initCombat();
    this.initEconomy();
    yield;
    this.town = new TownLife(this);
    try { this.homes = new HomeLife(this); } catch (err) { console.error('Homes are off:', err); } // home-life.js
    yield;
    this.postcards = new PostcardTrail(this, makeHudElement);
    this.boat = new LakeTrip(this);
    this.flight = new RiverAir(this);
    this.streetJobs = new StreetJobs(this);
    this.roadside = new RoadsideAssist(this);
    this.streetEvents = new StreetEvents(this);
    yield;
    try { this.destruct = new DestructionView(this); } catch (err) { console.error('Destruction is off:', err); } // destruct-view.js
    if (this.destruct) this.systems.traffic.setBreakables((v) => this.destruct.near(v)); // traffic and police cars too
    try { this.blaze = new FireSystem(this); } catch (err) { console.error('Fire is off:', err); } // fire-system.js
    try { this.arms = new CombatArms(this); } catch (err) { console.error('Weapon wheel is off:', err); } // combat-arms.js
    this.duel = new Duel(this); // fights between players (combat-duel.js)
    this.foes = new StreetFoes(this); // people on the street who fight back (combat-foes.js)
    try { this.carTheft = new CarTheft(this); } catch (err) { console.error('Car theft is off:', err); } // car-theft-play.js
    try { this.phone = new PhoneSystem(this); } catch (err) { console.error('Phone is off:', err); } // phone-system.js
    yield;
    try { this.trains = new TrainRoam(this); } catch (err) { console.error('Trains are off:', err); } // train-roam.js
    try { this.ambientLife = new AmbientLife(this); } catch (err) { console.error('Ambient life is off:', err); } // birds, fireflies, yards (ambient-life.js)
    if (this.course.phone) this.systems.traffic.packLanes(); // after everything that looks at every lane
  }

  // ---------- events (seams for networking, weapons and police) ----------

  /** 'enter' | 'exit' | 'hit' | 'down' | 'respawn' | 'golf-start' | 'golf-end'. Returns an unsubscribe function. */
  on(name, fn) {
    if (!this.handlers.has(name)) this.handlers.set(name, new Set());
    this.handlers.get(name).add(fn);
    return () => this.handlers.get(name)?.delete(fn);
  }

  emit(name, value) {
    for (const fn of this.handlers.get(name) ?? []) {
      try { fn(value); } catch (err) { console.error(err); }
    }
  }

  // ---------- setup ----------

  buildVehicles() { for (const _ of Roam.prototype.vehicleSteps.call(this)); }

  *vehicleSteps() {
    const w = this.world;
    (this.course.parked ?? []).forEach(([x, z, heading, k, colour], i) => {
      // Use existing bays for the performance cars and an undriven patrol cruiser.
      const id = `park:${i}`;
      let kind = parkedVehicleKind(k) ?? 'car';
      if (k === 0 && i === 4) { kind = 'rally'; colour = 0x328aa1; }
      if (k === 0 && i === 7) { kind = 'coupe'; colour = 0xe36738; }
      if (k === 0 && i === 12) { kind = 'police'; colour = 0xe2e5df; }
      const trim = PARKED_TRIMS[id];
      if (trim) { kind = trim.kind; colour = trim.colour; }
      this.addVehicle(newVehicle(kind, [x, z], heading, { id, colour }));
    });
    (this.course.helipads ?? []).forEach(([x, z, heading], i) => this.addVehicle(newHeli([x, z], heading ?? 0, { id: `heli:${i}` })));
    this.findCartSpots(3).forEach(([x, z, heading], i) => this.addVehicle(newVehicle('cart', [x, z], heading, { id: `cart:${i}`, colour: CART_COLOUR })));
    if (this.course.buildings?.some(hasCafe)) {
      WEBSTER_BAYS.forEach(([x,z,heading,kind,colour], i) =>
        this.addVehicle(newVehicle(kind, [x,z], heading, { id: 'park:' + (91000+i), colour })));
    }
    // Cars at the airport terminal (airport-ground-layout.js TERMINAL_CARS), with their own ids
    (this.course.airportParked ?? []).forEach(([x, z, heading, kind, colour], i) =>
      this.addVehicle(newVehicle(parkedVehicleKind(kind) ?? 'car', [x, z], heading, { id: 'park:' + (92000 + i), colour })));
    for (const [id, x, z, heading, kind, colour] of parkedBikes()) this.addVehicle(newVehicle(kind, [x, z], heading, { id, colour }));
    // Surveyed bays keep their own save IDs even if a lot is replaced.
    for (const [id, x, z, heading, kind, colour, variant] of [
      ...(this.course.thirdStreetParking ?? []), ...(this.course.residentialParking ?? []), ...(this.course.siteParking ?? []),
    ]) {
      this.addVehicle(newVehicle(kind, [x, z], heading, { id: 'park:' + id, colour, variant }));
    }
    this.parkedFleet = yield* parkSteps(this); // drive, lot and kerb cars, dormant until near (parked-streets.js)
    this.systems?.traffic.setKerbCars(this.parkedFleet?.inLane);
    // Local test cars in a row beside the spawn point.
    const sp = this.course.spawn ?? { pos: [160, 215], heading: 0 };
    // The downloaded cars live in the parking tower by the Dale Drive house.
    const exotics = ["mclaren", "bolide", "divo", "mustang", "mache", "rb22", "supra", "gt3rs", "f1", "f40", "huayra", "revuelto", "laferrari", "countach", "fordgt", "amg", "jesko", "attack", "m600lt", "mp45", "mp421", "gt3", "c8", "tesla"];
    for (const name of exotics) this.addVehicle(Object.assign(newVehicle('coupe', [...TOWER], 0, { id: 'exotic:' + name }), {}));
    for (const v of this.vehicles.values()) {
      if (v.kind === 'heli') heliStep(v, { engine: false }, w, 1 / 60);
      else if (!v.id.startsWith('exotic:')) vehicleStep(v, {}, w, 1 / 60);
    }
    placeInTower(this, exotics);
  }

  addVehicle(v) {
    this.vehicles.set(v.id, v);
    return v;
  }

  /** Free spots for golf carts beside the clubhouse, on cart path where possible. */
  findCartSpots(n) {
    const club = this.course.buildings.find((b) => b.kind === 'clubhouse');
    const from = club?.door ?? this.course.spawn?.pos ?? [140, 205];
    const face = Array.isArray(club?.door) ? club.door[2] + Math.PI : 0;
    const spec = VEHICLES.cart;
    const others = [...this.vehicles.values()];
    const out = [];
    const ok = (x, z, strict) => {
      if (!this.world.inBounds(x, z) || this.world.waterAt(x, z)) return false;
      const s = this.world.surfaceAt(x, z);
      if (strict && s !== SURFACE.PATH) return false;
      if (s === SURFACE.BUILDING || s === SURFACE.WATER) return false;
      if (this.env.blocked(x, z, spec.length / 2 + 0.3)) return false;
      return [...others, ...out.map(([ox, oz]) => ({ x: ox, z: oz }))].every((o) => Math.hypot(o.x - x, o.z - z) > 3.6);
    };
    for (const strict of [true, false]) {
      for (let r = 6; r <= 60 && out.length < n; r += 2) {
        for (let k = 0; k < 32 && out.length < n; k++) {
          const a = (k / 32) * TAU;
          const x = from[0] + Math.cos(a) * r;
          const z = from[1] + Math.sin(a) * r;
          if (ok(x, z, strict)) out.push([x, z, face]);
        }
      }
      if (out.length >= n) break;
    }
    return out;
  }

  get cityLook() {
    return this.customLook ?? (this.teeFavor?.unlocked ? this.volunteerLook : this.startLook);
  }

  bindUi() {
    const hud = this.hud;
    hud.on('pause', () => this.setPaused(true));
    this.local = new LocalMenu(this);
    hud.on('resume', () => { if (this.paused) this.setPaused(false); else hud.close(); });
    hud.on('back', () => this.input.pressed.add('Escape')); // the sheets' touch Close button does what Esc does
    hud.on('respawn', () => { this.setPaused(false); this.respawnStuck(); });
    hud.on('quality', saveGraphicsQuality);
    hud.on('sound', on => this.game.setSound(on)); // the one master switch (audio.js), shared with the golf menu
    hud.on('sky', value => {
      if (!Object.hasOwn(SKY_OPTIONS,value)) return;
      this.sky=value;
      this.particles?.dispose();
      this.particles=value==='snow'||value==='funnel'?weatherParticles(this,value==='funnel'):null;
    });
    hud.on('jetpack', () => jetpack(this.town));
    hud.on('city-line', () => cityLine(this.town));
    hud.on('game-day', () => watchGame(hud));
    hud.on('homes', () => propertyDesk(this.town));
    this.on('home-account', () => propertyDesk(this.town));
    hud.on('appearance', () => editAppearance(hud, this.cityLook, this.teeFavor?.unlocked, this.wardrobe));
    hud.on('postcards', () => this.postcards.album());
    hud.on('street-photos', () => showStreetPhotos(this, makeHudElement));
    hud.on('save-look', ({look, style}) => {
      if (!validLook(look)) return;
      this.customLook = look.slice();
      this.wardrobe = cleanStyle(style);
      if (!saveLook(look) || !saveStyle(this.wardrobe)) hud.toast('Look changed for this visit. Storage is unavailable.');
      this.setPaused(false);
    });
    hud.on('equipment', () => this.openEquipment());
    hud.on('equip', (id) => {
      if (hud.equipmentOpen && this.player.mode === 'foot' && cmb.selectWeapon(this.loadout, id)) hud.close();
    });
    hud.on('golf', (setup) => this.startGolf(setup?.holes ?? setup, null, setup?.guests, setup?.courseId, setup?.teeId));
    hud.on('circuit', () => {
      if (this.circuit?.active) {
        this.stopCircuit();
        this.setPaused(false);
      } else this.startCircuit();
    });
    hud.on('street-jobs', () => this.streetJobs?.menu());
    hud.on('restart-circuit', () => this.startCircuit(this.circuit?.plan.id, { restart: true }));
    hud.on('abandon-job', () => {
      this.firstTeeEvent(this.teeFavor?.reset());
      this.setPaused(false);
    });
    this.on('down', () => {
      this.firstTeeEvent(this.teeFavor?.recover());
      this.streetJobs?.end('interrupted');
    });
    this.on('respawn', () => this.streetJobs?.end('interrupted'));
    this.on('golf-start', () => this.streetJobs?.end('interrupted'));
    this.input.controlsBlocked = () => this.socialOpen;
    this.wantLock = false;
    this.input.surface.addEventListener('click', () => {
      if (this.boat?.active || this.flight?.active || this.player.mode === 'golf' || this.paused || this.socialOpen || hud.overlayOpen || this.input.touch) return;
      this.wantLock = true;
      this.input.lock();
    });
    document.addEventListener('pointerlockchange', () => {
      if (this.input.locked) return;
      // Esc while the mouse is captured releases it without a key event reaching the page: pause.
      if (this.wantLock && !this.paused && this.player.mode !== 'golf' && !hud.overlayOpen) this.setPaused(true);
      this.wantLock = false;
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { this.updateCityAudio(this.myVehicle(), false); this.inside?.night?.silence(); }
    });
  }

  // ---------- frame ----------

  /** Read every device into one intent for this frame. */
  gatherIntent(dt) {
    const input = this.input;
    const signal = this.signalTap;
    this.signalTap = 0;
    if (this.socialOpen) {
      input.golfPad = null;
      return core.neutralIntent();
    }
    const golf = this.player.mode === 'golf';
    const pressed = input.takePressed();
    const locked = input.takeLook();
    // The golf controller reads drags and pinches itself during a round.
    const drag = golf ? { dx: 0, dy: 0 } : input.takeDrag();
    let pinch = golf ? 0 : input.takePinch();
    // On foot with a gun the mouse wheel switches weapons instead of zooming.
    const wheel = input.takeWheel?.() ?? { pixels: 0, notches: 0 };
    const l = this.loadout;
    const wheelSwitch = !golf && this.player.mode === 'foot' && cmb.ownsAny(l);
    if (wheelSwitch) pinch += wheel.pixels * 0.4;
    const raw = firstPad(navigator);
    const pad = raw ? readPad(raw) : null;
    const padPressed = this.padEdges.update(pad).pressed;
    const touch = this.touch ? this.touch.take() : null;
    if (!this.arms && !this.boat?.active && !this.flight?.active && (pressed.has('KeyQ') || touch?.pressed.has('weapon')) && this.openEquipment()) return core.neutralIntent();
    let look = locked;
    if (input.touch && touch) touch.look = this.touch.look(drag); // touch.js: also a thumb sliding on Fire or Aim
    else look = { dx: locked.dx + drag.dx, dy: locked.dy + drag.dy };
    const intent = core.intentFrom({ keys: input.keys, pressed, look, wheel: -pinch / 0.4, weaponWheel: wheelSwitch ? wheel.notches : 0, pad, padPressed, touch }, dt);
    if (!golf && !this.boat?.active && !this.flight?.active) this.arms?.wheelFrame(intent, { keys: input.keys, pressed, touch, pad, padPressed, dt }); // hold Q / LB: the weapon wheel
    if (intent.device) this.device = intent.device;
    if (!this.flight?.active && !this.boat?.active && !golf) {
      tuneMovement(intent,this.player.mode,this.comfort);
      if (this.player.mode==='foot') intent.anotherTip = pressed.has('KeyJ') || padPressed.has('right');
      if (this.player.mode==='vehicle') {
        const bumper = padPressed.has('lb') || padPressed.has('rb');
        intent.signal = signal || ((pressed.has('KeyX') && !VEHICLES[this.myVehicle()?.kind]?.bike) || (bumper && pad?.lb && pad?.rb) ? 2
          : pressed.has('KeyZ') || padPressed.has('lb') ? -1 : pressed.has('KeyC') || padPressed.has('rb') ? 1 : 0);
      }
    }
    intent.weight = bikeWeight({ keys: input.keys, pad, touch });
    this.input.golfPad = golf && this.device === 'pad' ? pad : null;
    if (!golf) this.together?.view?.take(intent, pressed, touch, padPressed); // together-view.js: the row of emotes
    const phoned = this.phone?.intent(intent, { pad, padPressed, dt }); // phone-system.js: out in hand, or held D-pad up
    if (phoned) return phoned;
    if (this.boat?.active || this.flight?.active) return intent;
    if (this.town?.input(dt, pad, padPressed, pressed)) return core.neutralIntent();
    if (this.paused && this.hud.overlayOpen && padPressed.size) {
      if (padPressed.has('start') || padPressed.has('b')) this.setPaused(false);
      else if (this.hud.turnTab && (padPressed.has('lb') || padPressed.has('rb'))) this.hud.turnTab(padPressed.has('rb') ? 1 : -1);
      else padMenuButtons(this.hud.overlay, padPressed);
      return core.neutralIntent();
    }
    if (golf) {
      if (padPressed.size) this.game.handlePad(padPressed);
      return core.neutralIntent();
    }
    if (padPressed.size && this.hud.overlayOpen && this.hud.overlay.querySelector('[data-holes], [data-practice], [data-equipment]')) {
      if (padPressed.has('b') || padPressed.has('start')) this.hud.close();
      else padMenuButtons(this.hud.overlay, padPressed);
      return core.neutralIntent();
    }
    if (this.hud.shopOpen) {
      const direction = Number(padPressed.has('down')) - Number(padPressed.has('up'));
      if (direction || padPressed.has('a')) this.hud.shopControl(direction, padPressed.has('a'));
      return { ...core.neutralIntent(), pause: intent.pause || padPressed.has('b') };
    }
    return intent;
  }

  /** One real-time frame: input, simulation, camera, HUD, drawing. */
  frame(dt) {
    const t0 = performance.now();
    const intent = this.gatherIntent(dt);
    this.step(dt * (this.arms?.timeScale(dt) ?? 1), intent); // the weapon wheel slows time offline
    const t1 = performance.now();
    this.render(dt);
    const t2 = performance.now();
    const k = this.perf.frames ? 0.05 : 1;
    this.perf.step += (t1 - t0 - this.perf.step) * k;
    this.perf.render += (t2 - t1 - this.perf.render) * k;
    this.perf.frames += 1;
  }

  /** Advance the simulation by dt with a given intent (no input devices are read). */
  step(dt, intent) {
    this.emit('tick', dt); // the shared world (roam-net.js) runs even while paused
    if (this.arrival?.building) return;
    if (this.arrival?.dark) intent = core.neutralIntent();
    if (this.paused) {
      if (intent.pause) this.setPaused(false);
      return;
    }
    this.time += dt;
    intent = this.carTheft?.step(dt, intent) ?? intent; // car-theft-play.js: walk to the door, break in, hotwire, carjack
    intent = this.trains?.intercept(dt, intent) ?? intent; // train-roam.js: the locomotive's controls while in the cab
    this.roadSnow = snowCover(this.roadSnow, this.sky === 'snow' && this.player.mode !== 'golf', dt);
    intent = this.flight?.runs?.step(dt, intent) ?? intent; // flight-runs-view.js: things to do in an aircraft, the helicopter or under a parachute
    if (this.flight?.active) return this.flight.step(dt, intent);
    if (this.flight?.chute?.active) return this.flight.chute.step(dt, intent);
    if (this.boat?.active) return this.boat.step(dt, intent);
    const p = this.player;
    if (p.mode === 'golf') {
      this.game.update(dt);
      this.syncGolfPosition();
    } else {
      const i = this.hud.overlayOpen ? { ...core.neutralIntent(), pause: intent.pause } : intent;
      aimHelp(this, i, dt); // aim-help.js: a controller's or a thumb's aim, never the mouse's
      this.look(i, dt);
      if (p.mode === 'foot' || p.mode === 'swim') this.stepFoot(i, dt, this.env);
      else if (p.mode === 'interior') this.stepFoot(i, dt, this.inside.env);
      else if (p.mode === 'vehicle') this.stepVehicle(i, dt);
      else if (p.mode === 'down' && core.stepDown(p, dt)) this.respawnAt(this.chase?.respawnPoint(this.busted) ?? respawnPoint(this.course, this.rng), this.busted ? 'busted' : 'down');
      if (p.mode === 'down' && this.avatar.knocked && !(this.avatar.restT > 0)) avatarStep(this.avatar, {}, this.env, dt); // a thrown body lands and slides
      this.target = this.postcards?.target() ?? core.pickInteraction(p, this.candidates(), this.cam.yaw, VEHICLES[this.vehicles.get(p.vehicleId)?.kind]?.bike ? 'Get off' : undefined);
      this.town?.tick();
      this.stepRegister(dt, i.pause || this.hud.overlayOpen);
      this.neighbor.update(this, i);
      if ((this.neighbor.pending != null || this.neighbor.tip) && this.target?.kind==='pedestrian') this.target=null;
      if (i.interact && this.player.mode !== 'golf') this.interact();
      if (this.teeFavor?.active && !i.pause && !this.hud.overlayOpen && !this.homeAccountOpen) {
        this.firstTeeEvent(this.teeFavor.step(dt, p, this.myVehicle()));
      }
      if (i.pause && !this.hud.overlayOpen) this.setPaused(true);
      else if (i.pause && this.hud.overlayOpen) this.hud.close();
    }
    core.regen(p, dt);
    const sys = this.systems;
    sys.update(dt, sys.authority === 'host' ? this.systemsContext() : { idle: this.vehicles.values() });
    if (sys.authority === 'host') for (const call of sys.peds.takeCalls()) if (call.id === this.playerId) this.chase ? this.chase.call(call) : this.reportHeat(HEAT.events[call.crime] ? call.crime : 'brandish', [call.x, call.z]); // 911 calls (peds.js)
    this.stepCombat(this.postcards?.lens || p.mode === 'golf' || this.hud.overlayOpen ? core.neutralIntent() : intent, dt);
    this.stepCircuit(dt);
    this.streetJobs?.step(dt);
    this.roadside?.step(dt);
    this.streetEvents?.step(dt); // street-events-view.js: random moments on the street
    this.blaze?.step(dt);
    this.trains?.step(dt); // train-roam.js: scheduled trains, crossings, riders, train collisions
    this.sweepVehicles(dt);
  }

  /**
   * Cars that came out of traffic (stolen, shot, blasted, burnt, crashed and left) are cleared once nobody can
   * see them: beyond 150 m of every player and out of everyone's view, or past the draw distance. Parked, owned
   * and fleet vehicles stay where they are; the player's last ride stays until it is past the draw distance.
   */
  sweepVehicles(dt) {
    if ((this.sweepClock = (this.sweepClock ?? 2) - dt) > 0) return;
    this.sweepClock = 2;
    const p = this.player;
    if (p.vehicleId) this.lastRide = p.vehicleId;
    const players = this.systems.authority === 'host' && this.sightPlayers ? this.sightPlayers
      : [{ x: p.x, z: p.z, heading: p.heading, view: this.cam.yaw }];
    let gone = null;
    for (const v of this.vehicles.values()) {
      if (v.driver || typeof v.id !== 'string' || !v.id.startsWith('traffic:') || v.id === p.vehicleId) continue;
      const keep = v.id === this.lastRide ? SIGHT.far : 150;
      if (nearestPlayer(players, v.x, v.z) < keep || inSight(players, v.x, v.z)) continue;
      (gone ??= []).push(v.id);
    }
    for (const id of gone ?? []) this.dropVehicle(id);
  }

  /** Forget a vehicle everywhere roam-side modules keep it. */
  dropVehicle(id) {
    this.vehicles.delete(id);
    this.stolen.delete(id);
    this.carHeatAt?.delete(id);
    this.carTheft?.cars?.delete(id);
    this.blaze?.forgetVehicle?.(id);
    if (this.lastRide === id) this.lastRide = null;
  }

  look(i, dt) {
    const c = this.cam;
    if (this.player.mode === 'interior' && this.inside) {
      if (i.camera) {
        this.inside.eyeLevel = !this.inside.eyeLevel;
        c.fresh = true;
        this.hud.showNotice(this.inside.eyeLevel ? 'Eye level' : 'Overhead', 1.2);
      }
      if (this.inside.eyeLevel) {
        c.yaw = wrap(c.yaw + (i.lookX || 0));
        this.inside.eyePitch = core.clampPitch(this.inside.eyePitch + (i.lookY || 0), -.96, 1.18);
        return;
      }
    }
    if ((c.hoodActive || c.cockpitActive) && this.player.mode === 'vehicle') {
      if (i.lookX || i.lookY) {
        const turn = c.cockpitActive ? 0.96 : 0.69;
        c.mountYaw = clamp(c.mountYaw + i.lookX, -turn, turn);
        c.mountPitch = clamp(c.mountPitch + i.lookY, c.cockpitActive ? -0.22 : -0.19, 0.29);
        c.idle = 0;
      } else c.idle += dt;
      return;
    }
    if (i.lookX || i.lookY) {
      c.yaw = wrap(c.yaw + i.lookX);
      c.pitch = core.clampPitch(c.pitch + i.lookY, this.player.mode === 'interior' ? 0.9 : -0.4, this.player.mode === 'interior' ? 1.45 : 1.35);
      c.idle = 0;
    } else c.idle += dt;
    if (i.zoom) {
      const kind = this.viewKind();
      this.zoom[kind] = core.zoomDist(this.zoom[kind], i.zoom, CAM[kind].min, CAM[kind].max);
    }
  }

  viewKind() {
    const p = this.player;
    if (p.mode === 'vehicle') return this.seatedIn()?.kind === 'heli' ? 'heli' : 'vehicle';
    if (p.mode === 'interior') return 'interior';
    return 'foot';
  }

  stepFoot(i, dt, env) {
    const a = this.avatar;
    const wasZ = a.z;
    const move = moveFromInput({ forward: i.forward, strafe: i.strafe }, this.cam.yaw);
    // Third-person follow: while moving forward, swing the camera in behind the runner.
    if (i.forward > 0 && !this.aiming && !(this.hipAim > 0) && this.cam.idle > 0.3) this.cam.yaw = wrap(this.cam.yaw + wrap(a.heading - this.cam.yaw) * (1 - Math.exp(-6 * dt)));
    if (env === this.env) env = this.footEnv = a.swimming ? env : footEnv(this, a); // foot-solids.js: parked cars and the like
    const input = footInput(this, i, move); // foot-moves.js
    const glide = this.inside?.rink?.step(a, input, dt);
    if (!glide) { avatarStep(a, input, env, dt); stamina(this, input, dt); }
    else if (typeof glide === 'string') this.hud.showNotice(glide, 2);
    if (this.inside?.layout.stair) {
      const floor = stairLanding(this.inside.layout, wasZ, a.x, a.z);
      if (floor !== this.inside.layout.floor) this.changeInteriorFloor(floor);
    }
    const dmg = core.landingDamage(a);
    if (!glide && a.impact > 3) this.sfx('landing', a.impact / 10);
    if (a.climb && a.climb !== this.climbing) this.sfx(a.climb.kind === 'vault' ? 'vault' : 'climb');
    this.climbing = a.climb;
    this.syncFromAvatar();
    if (dmg > 0) this.damage(dmg, 'fall');
    const p = this.player;
    if (p.mode === 'foot' && a.swimming) core.transition(p, 'swim');
    else if (p.mode === 'swim' && !a.swimming) core.transition(p, 'foot');
    if (a.stuck && !this.stuckShown) { this.stuckShown = true; this.hud.showNotice("Stuck? Open the menu and choose Respawn (I'm stuck)."); }
    if (!a.stuck) this.stuckShown = false;
  }

  syncFromAvatar() {
    const a = this.avatar;
    const p = this.player;
    p.heading = a.heading;
    if (p.mode === 'down') return;
    p.anim = a.anim;
    if (p.mode === 'interior') { p.local = [a.x, a.z]; return; }
    p.x = a.x;
    p.y = a.y;
    p.z = a.z;
  }

  /** The car I drive: null for a rider in another player's car (ride-along.js), so nothing takes it for theirs. */
  myVehicle() { return this.player.seat > 0 ? null : this.seatedIn(); }

  /** The car I sit in, at the wheel or not. */
  seatedIn() { return this.player.vehicleId ? this.vehicles.get(this.player.vehicleId) ?? null : null; }

  /** The next camera view that suits the car (and `allow`, for a rider). */
  cycleDriveView(v, allow = null) {
    do {
      this.driveView = (this.driveView + 1) % DRIVE_VIEWS.length;
    } while (!this.supportsDriveView(DRIVE_VIEWS[this.driveView], v.kind) || (allow && !allow(DRIVE_VIEWS[this.driveView])));
    const view = DRIVE_VIEWS[this.driveView];
    this.zoom.vehicle = view.distance;
    this.hud.showNotice(view.label, 1.4);
  }

  supportsDriveView(view, kind) {
    if (view.hood) return !!this.hoodMounts[kind];
    if (view.cockpit) return !!this.cockpitMounts[kind] || !!VEHICLES[kind]?.bike;
    return true;
  }

  stepVehicle(i, dt) {
    const p = this.player;
    if (p.seat > 0) { this.together.ride.step(i, dt); return; } // ride-along.js
    this.together?.race.hold(i); // street-race.js: nobody leaves the line before GO
    const v = this.myVehicle();
    if (!v) { core.transition(p, 'foot'); return; }
    this.indicators.update(v,i.signal,dt);
    const previousSpeed = v.speed;
    let hits;
    if (v.kind === 'heli') {
      const control = core.heliControl(i);
      this.driveLoad = control.lift;
      hits = heliStep(v, control, this.world, dt).hits;
    } else {
      if (i.beams && !v.wrecked) {
        this.highBeams = !this.highBeams;
        if (!this.touch) this.hud.showNotice(this.highBeams ? 'High beams on' : 'Automatic headlights', 1.6);
      }
      if (i.camera) this.cycleDriveView(v);
      if (i.horn && !v.wrecked && this.time >= this.nextHornAt) {
        this.nextHornAt = this.time + 0.28;
        this.game.sound?.horn?.(v);
        this.emit('horn', v); // others hear it (together.js)
        if (this.systems.authority === 'host') this.systems.peds.warnOfHorn(v);
      }
      let control = core.driveControl(i);
      this.driveLoad = control.throttle;
      this.driveBraking = control.brake || control.handbrake || v.speed * control.throttle < -0.05;
      // Test cars: Space is a real brake, Shift is the handbrake; all other cars use Shift for arcade turbo boost.
      if (v.id?.startsWith('exotic:')) control = { ...control, brake: control.brake || !!i.jumpHeld || !!i.handbrake, handbrake: !!i.run };
      else control = { ...control, boost: !!i.run, lean: i.weight };
      const flown = this.local?.extras.roadster.step(v, control, dt);
      hits = flown ? [] : vehicleStep(v, control, this.world, dt, { others: this.othersNear(v), bodies: this.bodiesNear(v),
        snow: this.roadSnow, wetness: this.systems.weather.wetness, assist: true, ...this.destruct?.near(v) }).hits;
      if (this.together?.struck) hits.push(...this.together.takeStruck(v)); // another player's car ran into this one
      this.tireTrails.observe(v, this.time, this.roadSnow, this.systems.weather.wetness);
      this.driveHandbrake = !!control.handbrake;
      // Grip-aware sprung weight transfer from the simulated motion.
      this.chassis.step(v, dt, { grip: surfaceGrip(this.systems.weather.wetness, this.roadSnow), feel: vehicleFeel(v) });
      this.driveLean.pitch = this.chassis.pitch;
      this.driveLean.roll = this.chassis.roll;
      this.drivePlay.step(v, dt, this._othersNear, hits);
    }
    v.moved = true;
    let impact = 0, strongest = null;
    for (const h of hits) {
      if (h.kind === 'vehicle' && this.vehicles.has(h.id)) this.vehicles.get(h.id).moved = true;
      if (h.kind === 'body' && Number.isInteger(h.id)) {
        const q = this.systems.peds.peds.find(o => o.id === h.id);
        const point = [q?.x ?? v.x, (q?.y ?? v.y) + .88, q?.z ?? v.z];
        const from = [point[0] - (h.dir?.[0] ?? 0), point[1] - .3, point[2] - (h.dir?.[1] ?? 0)];
        if (this.systems.authority === 'host') {
          this.systems.peds.hit(h.id, { from: [from[0], from[2]], force: h.speed / 12, vehicle: { ...VEHICLES[v.kind], speed: h.speed, x: v.x, z: v.z, heading: v.heading } }); // thrown (peds.js)
        }
        // Thrown: up and along the car's path, the harder the hit the further.
        if (q) (this.flung ??= new Map()).set(q.id, { t: this.time, up: 2.5 + h.speed * .3,
          vx: (h.dir?.[0] ?? 0) * h.speed * .85, vz: (h.dir?.[1] ?? 0) * h.speed * .85, at: this.time });
        this.sfx('person', 1, h);
        if (h.speed >= 12 || !this.streetEvents?.culprit(h.id)) this.reportHeat(h.speed >= 12 ? 'kill' : 'hitPed');
        // Contract fields (kind, damage, weapon, point, from) plus the collision details.
        this.emit('hit', { by: 'me', target: 'ped', id: h.id, speed: h.speed, vehicleId: v.id,
          kind: 'ped', damage: vehicleHitDamage(h.speed), weapon: 'vehicle', point, from, intense: h.speed >= 12 });
      } else if (h.kind !== 'body' && (h.speed > 3 || (h.scrape > 7 && h.speed > .35))) {
        const strength = Math.max(h.absorbed ?? h.speed, (h.scrape ?? 0) * .32);
        if (strength > impact) { impact = strength; strongest = h; }
        this.emit('hit', { by: 'me', target: h.kind, id: h.id, speed: h.speed, vehicleId: v.id,
          kind: h.kind === 'vehicle' ? 'vehicle' : 'world', damage: 0, weapon: 'vehicle', nx: h.nx, nz: h.nz, point: [v.x, v.y + 1, v.z], from: [v.x, v.y + 1, v.z] });
      }
    }
    if (impact > 0 && this.time >= this.impactAt + 0.23) {
      this.impactAt = this.time;
      const strength = Math.min(1, impact / 14);
      this.sfx('impact', strength, { ...strongest, vehicle: v, mass: VEHICLES[v.kind].mass, side: ((strongest.x - v.x) * Math.cos(this.cam.yaw) + (strongest.z - v.z) * Math.sin(this.cam.yaw)) / 2 });
      this.crashEffects.hit(v, strongest, this.time, this.systems.weather.wetness);
      if (strength > .35 && this.systems.authority === 'host') this.systems.peds.witnessCrash(v.x, v.z); // onlookers (peds.js)
      this.crashKick = { strength, side: (strongest.nx ?? 0) * Math.cos(this.cam.yaw) + (strongest.nz ?? 0) * Math.sin(this.cam.yaw) };
    }
    if (v.kind !== 'heli' && v.kind !== 'cart' && this.comfort.bonus !== 'off') {
      const drift = this.driftChain.step(v, dt, { impact: hits.some(h => h.kind === 'body') ? Infinity : impact });
      if (drift?.type === 'bank' && drift.points >= 25) {
        if (v.boost !== undefined) v.boost = Math.min(1, v.boost + 0.35);
        const bonus = Math.min(400, Math.max(25, Math.round(drift.points / 150) * 25));
        this.wallet?.awardCash?.(bonus)?.then?.(earned => {
          if (earned > 0) {
            this.hud.setCash(this.wallet.cash);
            this.hud.showNotice(`Drift +$${earned}`, 1.7);
          }
        });
        if (drift.record) this.sfx?.('pickup', 0.4);
      }
    }
    if (v.spill) { throwRider(this, v); return; } // bike-ride.js
    const seat = seatPosition(v, 0);
    p.x = v.x;
    p.y = seat[1];
    p.z = v.z;
    p.heading = v.heading;
    p.anim = 'sit';
    const dmg = core.crashDamage(hits);
    if (dmg > 0) this.damage(dmg, 'crash');
    // Use the same waterline as the vehicle simulation so a wreck always releases its driver.
    const w = this.world.waterAt(v.x, v.z);
    const sunk = isDeepVehicleWater(w) && (v.kind !== 'heli' ? v.wrecked : v.landed || v.y < w.level);
    this.sinkTimer = sunk ? this.sinkTimer + dt : 0;
    if (this.sinkTimer > 1.2 && this.player.mode === 'vehicle') {
      v.wrecked = true;
      this.exitVehicle();
      this.hud.toast(v.kind === 'heli' ? 'The helicopter went under' : 'The car is under water', 'bad');
    }
  }

  othersNear(v) {
    const out = this._othersNear ??= [];
    out.length = 0;
    for (const o of this.vehicles.values()) if (Math.abs(o.x - v.x) < 30 && Math.abs(o.z - v.z) < 30 && o !== v && !(Math.abs(o.y - v.y) > 2.5)) out.push(o);
    for (const c of this.systems.traffic.cars) if (Math.abs(c.x - v.x) < 30 && Math.abs(c.z - v.z) < 30) out.push(c);
    for (const u of this.systems.police.units) if (Math.abs(u.vehicle.x - v.x) < 30 && Math.abs(u.vehicle.z - v.z) < 30) out.push(u.vehicle);
    this.trains?.appendOthers(v, out); // train-roam.js: train cars are solid
    this.ems?.appendOthers(v, out); // ems-system.js: ambulances are solid
    this.flight?.appendOthers?.(v, out); // river-air.js: aircraft on the ground and their wrecks are solid
    return out;
  }

  bodiesNear(v) {
    const out = this._bodiesNear ??= [];
    out.length = 0;
    // Local copy: cars hit walking people everywhere, including safe zones.
    for (const q of this.systems.peds.peds) {
      if (q.state === 'down' || q.state === 'gone') continue;
      if (Math.abs(q.x - v.x) < 20 && Math.abs(q.z - v.z) < 20) out.push({ id: q.id, x: q.x, y: this.world.terrainHeightAt?.(q.x, q.z), z: q.z, r: 0.35 });
    }
    // Other players (roam-net.js); golfers carry protected: true and are passed through.
    if (canDamage(this.world, v)) for (const b of this.net?.bodies ?? []) if (Math.abs(b.x - v.x) < 20 && Math.abs(b.z - v.z) < 20) out.push(b);
    return out;
  }

  /** Lose health; at zero, go down. Nothing happens to a golfer (protected). */
  damage(amount, cause, from, hit = null) {
    const p = this.player;
    if (this.arrival?.dark || (this.inside && this.interiorWarmup?.holding)) return { health: p.health, down: false }; // they can't see the place yet (arrival.js, interior-warmup.js)
    if (this.arms) amount = this.arms.take(amount, cause, from, hit); // a block or a roll, then body armour (combat-arms.js)
    if (amount === 0) return { health: p.health, down: false };
    const before = p.health;
    const r = core.hurt(p, amount);
    if (r.health < before) {
      const bearing = from ? Math.atan2(from[0] - p.x, p.z - from[2]) : null;
      this.hud.hurt?.(before - r.health, from ? bearing - this.cam.yaw : null);
      this.hurtMotion = from ? { vx: -2 * Math.sin(bearing), vz: 2 * Math.cos(bearing) } : null;
    }
    if (r.down && this.player.mode !== 'down') this.goDown(cause);
    return r;
  }

  goDown(cause) {
    const p = this.player;
    if (p.mode === 'vehicle') this.leaveSeat();
    if (p.mode === 'interior') this.dropInterior(true);
    if (!core.transition(p, 'down')) return;
    this.wantLock = false; // a deliberate release: no pause menu over the busted or wasted scene
    this.input.unlock();
    this.emit('down', { cause });
  }

  // ---------- combat, heat and police (rules in roam-combat.js, combat.js, wanted.js) ----------

  initCombat() {
    this.loadout = cmb.newLoadout();
    this.heatState = newHeat();
    this.arrest = cmb.newArrest();
    this.playerId = 'me';
    this.remoteTargets = [];
    this.remoteSuspects = [];
    this.remoteMotion = new Map(); // remote vehicle id -> {x, z, t, speed, heading}, for being struck
    this.pickups = new cmb.Pickups(cmb.pickupSpots(this.course, this.world));
    this.pedHealth = new Map();
    this.pedHits = new Map(); // where bullets struck people, for their flinch (combat-play.js)
    this.punchAt = -Infinity;
    this.carHeatAt = new Map();
    this.touchingMe = new Set();
    this.threats = [];
    this.stolen = new Set();
    this.blockKey = null;
    this.blockShown = false;
    this.aiming = false;
    this.holdAim = false; // scripts: keep aiming while the real-time loop runs
    this.busted = false;
    this.seenByPolice = false;
    this.hadPoliceContact = false;
    this.heatIncidentInterior = null;
    this.lastLevel = 0;
    this.lastArmed = false;
    this.combatClock = 0;
    this.sirenClock = 0;
    this.simMs = 0;
    this.player.armed = false;
    this.buildCombatViews();
    this.chase = new PoliceChase(this); // crimes, stars, pursuit, Busted/Wasted (police-chase.js)
    this.on('respawn', ({ reason }) => {
      if (reason === 'busted') this.hud.toast('Busted · your weapons were taken', 'bad');
      this.busted = false;
      cmb.clearArrest(this.arrest);
      this.touchingMe.clear();
      if (reason === 'busted' || reason === 'down') this.setHeatLevel(0);
    });
    this.on('enter', (e) => this.reportTheft(e));
    this.on('hit', ({ kind, point, from, damage, weapon, intense, id, part, speed, vehicleId }) => {
      if (kind === 'ped' || kind === 'player') {
        const body = kind === 'ped' ? this.systems.peds.peds.find(o => o.id === id) ?? null : null;
        this.hitEffects.burst(point, from, this.time, { intense: intense ?? (damage >= cmb.PED_HEALTH), body, light: weapon === 'fist', weapon, part,
          damage, speed, vehicle: weapon === 'vehicle' ? this.vehicles.get(vehicleId) ?? null : null });
      }
    });
  }

  buildCombatViews() {
    const g = new THREE.Group();
    g.name = 'combat';
    // Pickup crates: a painted crate with a pale band, floating and turning over a glowing ring.
    const crateGeo = new THREE.BoxGeometry(0.62, 0.4, 0.4);
    const bandGeo = new THREE.BoxGeometry(0.64, 0.09, 0.42);
    const ringGeo = new THREE.RingGeometry(0.55, 0.7, 24);
    const paint = { pistol: 0x2e8f86, shotgun: 0xb5642c, rifle: 0x55682c };
    const band = new THREE.MeshStandardMaterial({ color: 0xf4efe2, emissive: 0x5a5240, roughness: 0.5 });
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false });
    this.crates = this.pickups.spots.map((s) => {
      const m = new THREE.Group();
      m.position.set(s.x, this.world.heightAt(s.x, s.z), s.z);
      const crate = new THREE.Group();
      crate.add(new THREE.Mesh(crateGeo, new THREE.MeshStandardMaterial({ color: paint[s.weapon] ?? cmb.pickupPaint(s.weapon), roughness: 0.65 })), new THREE.Mesh(bandGeo, band));
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.06;
      m.add(crate, ring);
      m.userData.crate = crate;
      m.visible = false;
      g.add(m);
      return m;
    });
    // Match the raised road and walkway ribbons, including the lower level
    // under bridges. Particles and resting fragments share that visual floor.
    const hasLot = !!this.course.features?.supercenterLot;
    const lift = (x, z) => {
      const lot = hasLot && supercenterLift(x, z);
      if (lot) return lot;
      const surface = this.world.streetSurfaceAt(x, z);
      return surface === SURFACE.ROAD ? .07 : surface === SURFACE.PATH ? .038 : 0;
    };
    this.people.streetLift = this.vviews.streetLift = lift;
    const surfaceHeight = (x, z, y) => this.world.heightAt(x, z, y) + lift(x, z);
    this.hitEffects = new HitEffects(g, (x, z, y) => {
      const height = surfaceHeight(x, z, y);
      const water = this.world.waterAt(x, z);
      return water && water.level > height ? null : height;
    }, { host: this });
    this.systems.peds.hurtOf = (q) => this.hitEffects.hurtOf(q); // wounded pedestrians limp (peds.js)
    this.crashEffects = new CrashEffects(() => this.combatFx.outdoors, surfaceHeight);
    Object.assign(this.vviews, { groundAt: surfaceHeight, wallAt: (x, z) => !!this.world.buildingAt(x, z) }); // wheels that come off
    // Muzzle flash, smoke, tracers, casings, bullet impacts, recoil and gun sounds (combat-fx.js).
    this.combatFx = new CombatFx(g, { world: this.world, floorAt: surfaceHeight, sound: () => this.game?.sound, tier: this.tier, lamps: this.view?.textures?.weatherUniforms });
    this.vviews.effects = () => this.combatFx.outdoors; // what cars smoke and strike goes into the same particles
    this.vviews.dust = this.tireTrails.dust = new WheelDust(this.world, this.vviews.effects);
    this.waterFx = new WaterFx(this);
    this.scene.add(g);
    this.combatGroup = g;
  }

  /** Every frame after the systems: loadout, protection, firing, pickups, heat, police, being struck. */
  stepCombat(i, dt) {
    const p = this.player;
    const l = this.loadout;
    const world = this.world;
    const ride = p.mode === 'vehicle' ? this.myVehicle() : null;
    if (ride) i = gunplay.seatIntent(this, i); // drive-bys: mouse, or the pad's bumpers (its triggers drive)
    cmb.loadoutStep(l, dt); // reload sounds: combat-fx.js
    const eye = this._eye ??= [{ x: 0, z: 0, heading: 0, view: 0 }];
    Object.assign(eye[0], { x: p.x, z: p.z, heading: p.heading, view: this.cam.yaw });
    this.pickups.step(dt, this._pickupSeen ??= (x, z) => inSight(eye, x, z, 220)); // back only out of view (shown within 220 m)
    if (this.threats.length) {
      let live = 0;
      for (let k = 0; k < this.threats.length; k++) {
        const t = this.threats[k];
        t.t -= dt;
        if (t.t > 0) this.threats[live++] = t;
      }
      this.threats.length = live;
    }

    const block = cmb.fightBlock(p, world, this.inside?.layout ?? null, ride, l);
    this.combatBlock = block;
    const key = block ? `${block.reason}:${block.text}` : null;
    if (key !== this.blockKey) { this.blockKey = key; this.blockShown = false; }
    l.holstered = !!block;
    if (p.mode !== 'golf' && p.mode !== 'down') {
      if (i.weaponSlot) { if (this.arms) this.arms.slot(i.weaponSlot); else cmb.selectWeapon(l, cmb.SLOTS[i.weaponSlot - 1]); }
      else if (i.weaponNext) cmb.cycleWeapon(l, i.weaponNext);
      if (i.reload) cmb.startReload(l);
    }
    // In a seat, aiming or firing brings out a firearm the seat allows (drivers: a handgun).
    const seatWeapon = ride && !block ? driveby.drivebyWeapon(l, ride.kind, p.seat ?? 0) : null;
    if (seatWeapon && seatWeapon !== l.weapon && (i.aim || i.firePressed)) cmb.selectWeapon(l, seatWeapon);
    const seatReady = !ride || seatWeapon === l.weapon;
    const tried = i.firePressed || (i.aim && l.weapon !== 'fist');
    if (block?.text && tried && !this.blockShown && p.mode !== 'golf') { this.hud.showNotice(block.text); this.blockShown = true; }
    this.aiming = !block && seatReady && !!(i.aim || this.holdAim) && (p.mode === 'foot' || p.mode === 'interior' || !!ride) && !WEAPONS[l.weapon]?.melee; // with fists or a melee weapon, aim is the block
    if (this.aiming && ride) this.cam.idle = 0; // the chase camera holds still while aiming from a seat
    gunplay.stepAim(this, i, dt); // the aim coming up, the camera for hip fire, no sprint while fighting (combat-play.js)
    this.duel?.step(bodyHeight(this.avatar));
    this.foes?.step(dt); // passers-by and owners who fight back (combat-foes.js)
    const hands = this.arms?.brawl.step(i, dt, !!block); // blows, the block and takedowns (combat-brawl.js)
    if (!block && seatReady && !hands && !(p.mode === 'foot' && this.avatar.climb)) { // both hands are on the wall while climbing
      const r = cmb.pullTrigger(l, { pressed: i.firePressed, held: i.fire });
      if (r.fired) this.shoot();
      else if (r.empty) this.combatFx.dry();
    }
    p.armed = cmb.isArmed(l);
    if (p.armed !== this.lastArmed) { this.lastArmed = p.armed; this.emit('armed', { armed: p.armed }); }
    if (!block && p.armed && (p.mode === 'foot' || (ride && this.aiming))) this.addThreat(p.x, p.z, this.aiming ? 9 : 4, 0.2, 'drawn');

    // Pickups.
    if (p.mode === 'foot') {
      const got = this.pickups.take(p.x, p.z, 1.3);
      if (got) {
        const n = cmb.giveWeapon(l, got.weapon, cmb.PICKUP_AMMO[got.weapon]);
        this.hud.toast(`${WEAPONS[got.weapon].label} +${n}`);
        this.sfx('pickup');
      }
    }
    gunplay.stepDrops(this, dt); // weapons knocked out of hands (combat-play.js)

    this.chase?.step(dt); // crimes reported, stars, search area, response (police-chase.js)
    // Heat: decays out of sight; police see, chase and arrest.
    const units = this.systems.police.units;
    const mine = units.filter((u) => u.suspectId === this.playerId);
    const me = this.policeSuspect();
    this.seenByPolice = this.heatState.level > 0 && (cmb.policeSees(units, me, world, this.chase?.sightRange?.(me)) || !!this.chase?.sees());
    if (this.seenByPolice) this.hadPoliceContact = true;
    // A reported register incident stays open while the player is still in that store.
    const atIncident = this.heatIncidentInterior !== null && this.inside?.b.id === this.heatIncidentInterior;
    const dispatching = !this.hadPoliceContact && mine.some(u => u.state === 'chase' && activePolice(u));
    if (!atIncident) heatStep(this.heatState, dt, { seen: this.seenByPolice, dispatching });
    if (this.heatState.level > 0 && cmb.arrestStep(this.arrest, { units: mine, me, world, dt, ...this.chase?.arrestTerms() })) this.bust();
    if (this.heatState.level === 0) {
      cmb.clearArrest(this.arrest);
      this.heatIncidentInterior = null;
      this.hadPoliceContact = false;
    }
    if (this.heatState.level !== this.lastLevel) {
      if (this.heatState.level === 0 && this.lastLevel > 0 && p.mode !== 'down') this.hud.toast('Police search cleared', 'good');
      this.lastLevel = this.heatState.level;
      this.emit('heat', { level: this.heatState.level });
    }

    // Being struck by a vehicle on foot (traffic, police, runaway and other players' vehicles).
    if ((p.mode === 'foot' || p.mode === 'swim') && canDamage(world, p)) {
      const movers = this.strikeMovers();
      const hit = cmb.struckBy({ x: p.x, z: p.z, r: AVATAR.radius + 0.1 }, movers, this.touchingMe);
      if (hit) {
        if (p.mode === 'foot') struckByVehicle(this.avatar, movers.find((m) => m.id === hit.id), hit.speed);
        const dmg = vehicleHitDamage(hit.speed);
        this.damage(dmg, 'vehicle');
        this.hud.toast('Hit by a vehicle', 'bad');
      }
    } else this.touchingMe.clear();

    // Housekeeping and the siren.
    this.combatClock -= dt;
    if (this.combatClock <= 0) {
      this.combatClock = 2;
      const live = new Set(this.systems.peds.peds.map((q) => q.id));
      for (const id of this.pedHealth.keys()) if (!live.has(id)) this.pedHealth.delete(id);
    }
    this.sirenClock -= dt;
    if (this.sirenClock <= 0) {
      this.sirenClock = 0.9;
      const near = units.some((u) => u.siren && Math.hypot(u.vehicle.x - p.x, u.vehicle.z - p.z) < 160);
      if (near && p.mode !== 'golf' && !this.chase) this.sfx('siren'); // police-audio.js has the sirens
    }
  }

  /** Vehicles that could run the player over, as boxes with speeds. */
  strikeMovers() {
    const p = this.player;
    const out = [];
    const near = (x, z) => Math.abs(x - p.x) < 15 && Math.abs(z - p.z) < 15;
    for (const c of this.systems.traffic.cars) if (near(c.x, c.z)) out.push({ id: `traffic:${c.id}`, x: c.x, z: c.z, heading: c.heading, length: c.length, width: c.width, speed: c.speed });
    for (const u of this.systems.police.units) {
      const v = u.vehicle;
      if (near(v.x, v.z)) out.push({ id: u.id, x: v.x, z: v.z, heading: v.heading, length: VEHICLES.police.length, width: VEHICLES.police.width, speed: Math.hypot(v.speed, v.lat ?? 0) });
    }
    for (const v of this.vehicles.values()) {
      if (v.driver === 'me' || v.kind === 'heli' || !near(v.x, v.z) || !canDamage(this.world, v)) continue;
      out.push({ id: v.id, x: v.x, z: v.z, heading: v.heading, length: VEHICLES[v.kind].length, width: VEHICLES[v.kind].width, speed: Math.hypot(v.speed, v.lat ?? 0) });
    }
    for (const t of this.remoteTargets) {
      if (t.kind !== 'vehicle' || t.protected || this.vehicles.has(t.id) || !near(t.x, t.z)) continue;
      const m = this.remoteMotion.get(t.id);
      const size = 2 * (t.r || 1.2);
      out.push({ id: t.id, x: t.x, z: t.z, heading: m?.heading ?? 0, length: size, width: size, speed: Number.isFinite(t.speed) ? t.speed : m?.speed ?? 0 });
    }
    return out;
  }

  /** Adds to the systems context: police suspects, what police drive around and brake for, threats for pedestrians. */
  combatContext(ctx) {
    const v = this.myVehicle();
    const units = this.systems.police.units;
    ctx.suspects = [this.policeSuspect(v), ...this.remoteSuspects];
    const copVehicles = [];
    const copBodies = [];
    if (units.length) {
      const near = cmb.nearUnits(units);
      if (v && v.kind !== 'heli') copVehicles.push(v);
      for (const c of this.systems.traffic.cars) if (near(c)) copVehicles.push(c);
      for (const u of this.vehicles.values()) if (u !== v && u.kind !== 'heli' && near(u)) copVehicles.push(u);
      for (const q of this.systems.peds.peds) if (q.state !== 'gone' && near(q)) copBodies.push({ id: q.id, x: q.x, z: q.z, r: 0.35 });
      this.flight?.appendSolids?.(copVehicles, near); // river-air.js: police cars meet aircraft on the ground too
    }
    ctx.copVehicles = copVehicles;
    ctx.copBodies = copBodies;
    ctx.threats = this.threats;
  }

  policeSuspect(v = this.myVehicle()) {
    const p = this.player;
    const grounded = v ? v.kind !== 'heli' || (v.landed && v.y - this.world.heightAt(v.x, v.z) < 1.25)
      : p.mode === 'foot' && this.avatar.onGround;
    return { id: this.playerId, x: p.x, z: p.z, level: this.heatState.level, heading: v?.heading ?? p.heading,
      protected: p.protected || p.mode === 'golf' || p.mode === 'down', indoors: p.mode === 'interior', grounded,
      calm: this.chase?.stars === 1 && !this.chase.weaponsFree && !cmb.isArmed(this.loadout), // one star, nothing in hand: officers keep theirs holstered
      inVehicle: !!v, speed: v ? Math.hypot(v.speed, v.lat ?? 0) : Math.hypot(this.avatar.vx, this.avatar.vz) };
  }

  /**
   * A danger people and drivers react to. A repeat of the same kind within a few metres refreshes the one listed,
   * and a full list drops whichever ends soonest, so a fire's steady pulses or a drawn gun never push a gunshot
   * or a blast out before anyone has heard it.
   */
  addThreat(x, z, r, t, kind) {
    const list = this.threats;
    for (const o of list) {
      if (o.kind !== kind || Math.abs(o.x - x) > 3 || Math.abs(o.z - z) > 3) continue;
      if (t >= o.t) { o.x = x; o.z = z; o.r = r; o.t = t; } else o.r = Math.max(o.r, r);
      return;
    }
    if (list.length >= 32) {
      let k = 0;
      for (let i = 1; i < list.length; i++) if (list[i].t < list[k].t) k = i;
      if (list[k].t >= t) return;
      list.splice(k, 1);
    }
    list.push({ x, z, r, t, kind });
  }

  /** Targets for a shot from `origin`: pedestrians, traffic, vehicles (not mine), police cars and remote targets. */
  shotTargetsFor(origin, range) {
    const vehicles = [...this.vehicles.values()];
    for (const u of this.systems.police.units) vehicles.push(u.vehicle);
    return cmb.shotTargets({
      peds: this.systems.peds.peds, cars: this.systems.traffic.cars, vehicles,
      remote: [...this.remoteTargets.filter((t) => t.kind !== 'vehicle' || !this.vehicles.has(t.id)), ...(this.chase?.targets() ?? [])],
      exclude: this.player.vehicleId, origin, range, heightAt: (x, z) => this.world.heightAt(x, z),
    });
  }

  /** Restore a small adrenaline burst of health on combat takedowns and vehicle wrecks. */
  adrenalineHeal(amount) {
    if (this.player.health > 0 && this.player.health < MAX_HEALTH) {
      this.player.health = Math.min(MAX_HEALTH, this.player.health + amount);
      this.player.sinceHurt = Math.max(this.player.sinceHurt ?? 0, core.REGEN_DELAY * 0.5);
    }
  }

  /** How far along a ray before ground or a building, or Infinity within `max`. */
  solidAlong(ro, rd, max) {
    for (let t = 0.5; t <= max; t += 0.5) {
      const x = ro[0] + rd[0] * t;
      const z = ro[2] + rd[2] * t;
      if (noCombatZoneAt(this.world, x, z) || this.solidAt(x, ro[1] + rd[1] * t, z)) return t;
    }
    return Infinity;
  }

  /**
   * Fire the drawn weapon once (the trigger rules already passed). Aiming shoots through the
   * crosshair; otherwise level along the camera's direction. `opts.dir` forces a direction.
   * @returns {{hits: object[], origin: number[], dir: number[]}}
   */
  shoot(opts = {}) {
    const p = this.player;
    const a = this.avatar;
    const l = this.loadout;
    const w = WEAPONS[l.weapon];
    const c = this.cam;
    const swung = this.arms?.attack(opts); // a blow, or a grenade throw (combat-arms.js)
    if (swung) return swung;
    if (p.mode === 'interior') return gunplay.shootIndoors(this, opts);
    if (p.mode === 'vehicle') return gunplay.shootFromSeat(this, this.myVehicle(), opts);
    const heading = opts.dir ? Math.atan2(opts.dir[0], -opts.dir[2]) : c.yaw;
    a.heading = heading;
    p.heading = heading;
    const origin = gunplay.muzzleAt(a, heading);
    let dir = opts.dir ?? gunplay.shotLine(this, origin, w.range, CAM.foot.pitch); // through the crosshair
    const len = Math.hypot(dir[0], dir[1], dir[2]) || 1;
    dir = dir.map((d) => d / len);
    const shooter = { x: p.x, z: p.z, protected: p.protected || p.mode === 'golf', interior: this.inside?.layout ?? null };
    const targets = this.shotTargetsFor(origin, w.range);
    const cone = gunplay.coneNow(this);
    let raw = fire(gunplay.steadied(w, cone), origin, dir, this.world, targets, this.rng, { shooter, sway: cone.sway });
    if (this.arms) raw = this.arms.penetrate(l.weapon, origin, raw, targets, shooter); // fixtures, thin walls, trains (combat-penetration.js)
    const hits = cmb.groupHits(raw);
    this.emit('fire', { weapon: l.weapon, origin, dir, hits, t: this.time });
    const reach = Math.min(w.range, 120);
    const first = raw.reduce((m, h) => (!m || h.distance < m.distance ? h : m), null);
    const stop = first?.distance ?? Math.min(reach, this.solidAlong(origin, dir, reach));
    const end = first?.point ?? origin.map((o, k) => o + dir[k] * stop);
    this.combatFx.shot({ weapon: l.weapon, origin, dir, end, hits: raw, time: this.time, local: true, aiming: this.aiming, aim: this.aimK, crouch: a.crouch, device: this.device });
    this.arms?.bullet(l.weapon, origin, dir, raw); // walls and street furniture take the round (destruct-state.js)
    this.addThreat(p.x, p.z, 35, 5);
    if (cmb.witnessed(this.systems.peds.peds, this.systems.police.units, p.x, p.z, 60)) this.reportHeat('shot');
    for (const h of hits) this.applyMyHit(h, origin, l.weapon);
    return { hits, origin, dir };
  }

  /** A hit my shot landed: damage what this client owns, mark it, raise heat, tell the network. */
  applyMyHit(h, from, weapon, { heavy = false } = {}) {
    const remote = this.remoteTargets.some((t) => t.id === h.id);
    const host = this.systems.authority === 'host';
    let kill = false;
    if (!remote && h.kind === 'ped') {
      const share = host ? this.foes?.guards(h.id, { weapon, heavy, from }) ?? 1 : 1; // someone in a fight may block it
      const r = cmb.pedDamage(this.pedHealth.get(h.id) ?? cmb.PED_HEALTH, h.damage * share, { part: h.part, weapon, heavy, speed: this.systems.peds.peds.find((q) => q.id === h.id)?.speed });
      if (host) {
        this.pedHealth.set(h.id, r.health);
        if (share === 1) this.systems.peds.hit(h.id, { from: [from[0], from[2]], force: r.force, stagger: r.stagger });
        this.foes?.struck(h.id, this.playerId, { weapon, part: h.part, kill: r.kill });
      }
      gunplay.recordHit(this.pedHits, h.id, h.part, from, h.point, this.time);
      kill = r.kill;
      if (kill) this.adrenalineHeal(12);
      if (kill || !this.streetEvents?.culprit(h.id)) this.reportHeat(kill ? 'kill' : 'hitPed'); // stopping a thief is no crime
    } else if (!remote && h.kind === 'vehicle') {
      let v = this.vehicles.get(h.id) ?? this.systems.police.units.find((u) => u.id === h.id)?.vehicle ?? null;
      // A shot traffic car's driver reacts and only a car shot to a wreck is taken over (only the host owns traffic).
      let inTraffic = false;
      if (!v && String(h.id).startsWith('traffic:') && host) {
        v = this.shootTraffic(Number(String(h.id).slice(8)), h.damage, from);
        inTraffic = !v;
      }
      if (v && host && !inTraffic) {
        const before = !!v.wrecked;
        cmb.vehicleDamage(v, h.damage);
        if (this.vehicles.has(v.id)) v.moved = true;
        kill = !!v.wrecked && !before;
        if (kill) {
          this.adrenalineHeal(15);
          this.wallet?.awardCash?.(75)?.then?.(earned => {
            if (earned > 0) { this.hud.setCash(this.wallet.cash); this.hud.showNotice(`Vehicle wrecked +$${earned}`, 1.8); }
          });
        }
      }
      // One car's worth of heat every few seconds, not one per bullet.
      if (!(this.carHeatAt.get(h.id) > this.time - 3)) { this.carHeatAt.set(h.id, this.time); this.reportHeat('hitCar'); }
      if (this.carHeatAt.size > 64) this.carHeatAt.clear();
    }
    if (remote && h.kind === 'player') this.duel?.struck(h.id);
    this.hud.hitMarker(kill, h.part);
    this.emit('hit', { kind: h.kind, id: h.id, damage: h.damage, weapon, point: h.point, from, intense: kill, part: h.part, heavy });
  }

  reportHeat(event, at = [this.player.x, this.player.z]) {
    if (this.chase?.crime(event, at)) return; // witnesses and 911 calls first (police-chase.js)
    const p = this.player;
    const added = report(this.heatState, event, { protected: p.protected || p.mode === 'golf', world: combatWorld(this.world), at });
    if (added > 0) {
      this.systems.police.noteIncident(this.playerId, at);
      if (event === 'register' && this.inside) this.heatIncidentInterior = this.inside.b.id;
    }
  }

  /** Taking a car from traffic is always theft; a parked one only with someone watching. */
  reportTheft(e) {
    const id = String(e?.vehicleId ?? '');
    if (!id || this.stolen.has(id) || id === DEMO_ID || id === CRAWLER_DEMO_ID) return;
    if ((this.teeFavor?.active && id === this.teePlan.loanerId) || this.streetJobs?.canBorrow(id)) return;
    if (this.vehicles?.get(id)?.licence) return; // home-life.js: your own car (a park: alias in a shared room)
    const traffic = id.startsWith('traffic:');
    const parked = id.startsWith('park:');
    if (!traffic && !parked) return;
    if (parked && (this.town?.slotFor?.(id) ?? -1) >= 0) return; // checked out of our workshop
    this.stolen.add(id);
    const p = this.player;
    if (traffic || cmb.witnessed(this.systems.peds.peds, this.systems.police.units, p.x, p.z, 30)) this.reportHeat('theft');
  }

  /** Arrested: weapons and heat gone, a fade, then a respawn (the down state). */
  bust() {
    const p = this.player;
    if (p.mode === 'down' || p.mode === 'golf') return;
    this.busted = true;
    cmb.loseWeapons(this.loadout);
    this.setHeatLevel(0);
    this.aiming = false;
    this.goDown('busted');
    this.sfx('busted');
    this.emit('busted', {});
  }

  setHeatLevel(n) {
    const lv = Math.max(0, Math.min(3, Math.round(n)));
    if (lv === 0) {
      clearHeat(this.heatState);
      cmb.clearArrest(this.arrest);
      this.heatIncidentInterior = null;
      this.hadPoliceContact = false;
    }
    else {
      this.heatState.value = HEAT.levels[lv - 1] + 1;
      this.heatState.level = lv;
      this.heatState.quiet = 0;
    }
    if (this.heatState.level !== this.lastLevel) { this.lastLevel = this.heatState.level; this.emit('heat', { level: this.heatState.level }); }
  }

  /** Small synthesised sounds through the golf game's Sound (audio.js noise and tone). */
  sfx(name, gain = 1, contact = null) {
    const s = this.game?.sound;
    if (!s?.noise || !s?.tone || !(gain > 0.02)) return;
    const g = Math.min(1, gain);
    if (name === 'pistol') { s.noise(0.14, { type: 'lowpass', freq: 2200, gain: 0.8 * g }); s.tone(160, 0.08, { type: 'square', gain: 0.12 * g, slide: -90 }); }
    else if (name === 'shotgun') { s.noise(0.3, { type: 'lowpass', freq: 1200, gain: 1 * g }); s.tone(90, 0.16, { type: 'square', gain: 0.16 * g, slide: -50 }); }
    else if (name === 'rifle') { s.noise(0.09, { type: 'bandpass', freq: 2600, q: 0.6, gain: 0.7 * g }); s.tone(220, 0.05, { type: 'square', gain: 0.1 * g, slide: -120 }); }
    else if (name === 'punch' || name === 'swing' || name === 'landing' || name === 'vault' || name === 'climb') s.handle?.(name, HANDS[name] * g); // hand-audio.js
    else if (name === 'empty') s.tone(1900, 0.025, { type: 'square', gain: 0.06 });
    else if (name === 'reload') { s.tone(700, 0.03, { type: 'square', gain: 0.06 }); setTimeout(() => s.tone(520, 0.04, { type: 'square', gain: 0.07 }), 90); }
    else if (name === 'pickup') s.handle?.('pickup', 0.16 * g, { bus: s.alert }); // chime-audio.js, through hand-audio.js
    else if (name === 'siren') { s.tone(740, 0.4, { type: 'triangle', gain: 0.05 }); setTimeout(() => s.tone(560, 0.4, { type: 'triangle', gain: 0.05 }), 450); }
    else if (name === 'busted') s.handle?.('busted', 0.3, { bus: s.alert });
    else if (name === 'impact') s.crash?.(g, this.player?.mode === 'interior' ? { ...contact, inside: true } : { ...contact }); // crash-audio.js
    else if (name === 'person') s.struck?.(contact?.speed ?? 0);
    else if (name === 'door') s.door?.(g);
    else if (name === 'horn') contact && s.listener && s.horn?.(contact, s.listener);
  }

  /** Sky light, wind and fog on smoke and dust (effect-particles.js surroundings). */
  effectLight() {
    const w = this.visibleWeather, around = this.effectAround ??= {};
    around.night = w?.night ?? 0; around.windX = w?.windX ?? 0; around.windZ = w?.windZ ?? 0; around.cloud = w?.cloud ?? 0;
    around.sky = this.view?.textures?.weatherUniforms; around.fog = this.scene?.fog; around.camera = this.camera; around.height = this.drawnHeight;
    return around;
  }

  /** The shared particles in a frame that is not the town's own: out on the water or in the air. */
  awayEffects(scene) {
    const P = this.combatFx.outdoors;
    if (P.mesh.parent !== scene) scene.add(P.mesh);
    P.surroundings(this.effectLight());
    P.update(this.time, this.camera);
  }

  /** Crates, tracers and muzzle flashes. */
  renderCombat() {
    this.arms?.frame(); // grenades, gas, the armour bar, the scope
    this.hitEffects.draw(this.time);
    const inside = this.player.mode === 'interior';
    this.combatGroup.visible = !inside;
    if (inside) return;
    const [fx, fz] = this.player.mode === 'golf' ? [this.camera.position.x, this.camera.position.z] : this.focusXZ();
    this.pickups.spots.forEach((s, k) => {
      const m = this.crates[k];
      const show = s.wait <= 0 && Math.abs(s.x - fx) < 220 && Math.abs(s.z - fz) < 220;
      m.visible = show;
      if (!show) return;
      m.userData.crate.position.y = 0.75 + Math.sin(this.time * 2 + k) * 0.1;
      m.userData.crate.rotation.y = this.time * 1.1 + k;
    });
    this.waterFx.update();
    if (this.combatFx.outdoors.mesh.parent !== this.combatGroup) this.combatGroup.add(this.combatFx.outdoors.mesh); // back from awayEffects
    gunplay.frameGunfire(this);
    this.chase?.render();
  }

  updateCombatHud() {
    const p = this.player;
    const l = this.loadout;
    const w = WEAPONS[l.weapon];
    const guns = cmb.ownsAny(l);
    const live = p.mode !== 'golf' && p.mode !== 'down';
    const restricted = this.combatBlock?.reason === 'zone';
    const reload = cmb.reloadProgress(l);
    this.hud.setWeapon({ show: guns && live, selectable: p.mode === 'foot' || p.mode === 'interior', label: w.label, cat: w.cat, clip: l.clip[l.weapon], clipMax: w.clip, reserve: cmb.reserveOf(l, l.weapon),
      reload, reloading: l.reload > 0, holstered: l.holstered, restricted });
    const canFire = (p.mode === 'foot' || p.mode === 'interior' || p.mode === 'vehicle') && !this.combatBlock;
    // Indoors the overhead camera's centre is not the aim: a crosshair only with the interior's aim
    // camera (interior-fray.js) or at eye level. This is the one place the crosshair is set.
    const inside = this.inside, drawn = l.weapon !== 'fist' && !l.holstered;
    const cross = !canFire || this.paused || this.arms?.scope.on ? 'off'
      : p.mode === 'interior' ? (drawn && inside?.fray?.aimCam ? 'aim' : drawn && inside?.eyeLevel && !inside.night?.page ? 'dot' : 'off')
        : this.aiming || this.hipAim > 0 ? 'aim' : !w.melee && p.mode === 'foot' ? 'dot' : 'off';
    gunplay.turnWarning(this);
    const mark = cross === 'aim' ? gunplay.crosshairNow(this) : null;
    this.hud.setCrosshair(cross, mark?.gap, mark?.blocked);
    const search = this.hadPoliceContact || this.systems.police.units.some((u) =>
      u.suspectId === this.playerId && u.state === 'hold' && activePolice(u));
    const phase = this.arrest.progress > 0 ? 'arrest' : this.seenByPolice ? 'pursuit' : search ? 'search' : 'dispatch';
    const atIncident = this.heatIncidentInterior != null && this.inside?.b.id === this.heatIncidentInterior;
    const clearIn = phase === 'search' && !atIncident ? timeToClearHeat(this.heatState) : 0;
    this.hud.setHeat(this.chase ? this.chase.stars : this.heatState.level, this.seenByPolice, phase, this.arrest.progress, clearIn);
    this.hud.setFadeText(this.busted ? 'Busted' : 'Knocked out');
    // Keep conversation taps separate from touch actions, including during the greeting wave.
    const talking = this.neighbor?.tip != null || this.neighbor?.pending != null;
    this.touch?.setMoves(moveLabels(this)); // foot-moves.js
    this.touch?.setCombat({ show: canFire && p.mode !== 'vehicle' && !talking, guns: guns && (p.mode === 'foot' || p.mode === 'interior') && !talking,
      drawn, canReload: w.clip > 0 && l.clip[l.weapon] < w.clip && cmb.reserveOf(l, l.weapon) > 0,
      seatGun: canFire && p.mode === 'vehicle' && !!driveby.drivebyWeapon(l, this.myVehicle()?.kind, p.seat ?? 0),
      block: canFire && w.melee && (drawn || !!this.arms?.brawl.fighting()), label: canFire && w.melee && this.arms?.brawl.canTakeDown() ? 'Take down' : l.weapon === 'fist' ? 'Punch' : w.melee ? 'Swing' : w.thrown ? 'Throw' : 'Fire' });
  }

  openEquipment() {
    if ((this.player.mode !== 'foot' && this.player.mode !== 'interior') || this.paused || this.hud.overlayOpen || this.homeAccountOpen) return false;
    if (this.arms) return this.arms.toggleWheel(); // the weapon wheel (combat-arms.js)
    const loadout = this.loadout;
    const slots = cmb.SLOTS.map(id => ({ id, owned: loadout.owned[id], label: id === 'fist' ? 'Fists' : this.collection.name(id,WEAPONS[id].label) }));
    if (!slots.some(slot => slot.id !== 'fist' && slot.owned)) return false;
    this.wantLock = false;
    this.input.keys.clear();
    this.input.unlock();
    this.touch?.release();
    this.hud.showEquipment({ slots, selected: loadout.weapon,
      restricted: this.combatBlock?.reason === 'zone' });
    return true;
  }

  // ---------- the contract with the network layer ----------

  /** The id the host's police use for this player (set it to the network id). */
  setPlayerId(id) {
    if ((typeof id !== 'string' && !Number.isInteger(id)) || id === this.playerId) return;
    for (const u of this.systems.police.units) if (u.suspectId === this.playerId) u.suspectId = id;
    this.playerId = id;
    this.town?.changeSeat(id);
  }

  /**
   * Remote players and vehicles other players drive, merged into the targets of every local
   * shot: `{id, kind: 'player'|'vehicle', x, y, z, r, h, protected}`. Protected ones take nothing.
   */
  setRemoteTargets(list) {
    // Called every frame: the same list and rows are filled in again.
    const out = this.remoteTargets, rows = this.remoteTargetRows ??= [];
    out.length = 0;
    // A remote golfer can contribute both a body and a cart.
    for (const t of Array.isArray(list) ? list : []) {
      if (out.length >= 2 * (WORLD_PLAYER_LIMIT - 1)) break;
      if (!t || !Number.isFinite(t.x) || !Number.isFinite(t.z) || (t.kind !== 'player' && t.kind !== 'vehicle')) continue;
      const row = rows[out.length] ??= {};
      out.push(row);
      row.id = t.id; row.kind = t.kind; row.x = t.x; row.y = Number.isFinite(t.y) ? t.y : this.world.heightAt(t.x, t.z); row.z = t.z;
      row.r = t.r > 0 ? Math.min(t.r, 3) : t.kind === 'vehicle' ? 1.1 : 0.35;
      row.h = t.h > 0 ? Math.min(t.h, 4) : 1.8;
      row.protected = !!t.protected;
      row.speed = Number.isFinite(t.speed) ? t.speed : undefined;
      if (t.kind === 'vehicle') {
        const m = this.remoteMotion.get(t.id);
        if (!m) this.remoteMotion.set(t.id, { x: t.x, z: t.z, t: this.time, speed: 0, heading: 0 });
        else if (this.time - m.t > 1e-3) {
          const d = Math.hypot(t.x - m.x, t.z - m.z);
          const sp = d / (this.time - m.t);
          m.speed = sp < 90 ? sp : 0;
          if (d > 0.01) m.heading = Math.atan2(t.x - m.x, -(t.z - m.z));
          m.x = t.x; m.z = t.z; m.t = this.time;
        }
      }
    }
    if (this.remoteMotion.size > 128) this.remoteMotion.clear();
  }

  /** Host: other players as police suspects in the same form as policeSuspect(). */
  setRemoteSuspects(list) {
    this.remoteSuspects = (Array.isArray(list) ? list.slice(0, WORLD_PLAYER_LIMIT - 1) : []).filter((s) => s && Number.isFinite(s.x) && Number.isFinite(s.z) && s.id !== this.playerId)
      .map((s) => ({ id: s.id, x: s.x, z: s.z, level: Math.max(0, Math.min(3, s.level | 0)), protected: !!s.protected, inVehicle: !!s.inVehicle,
        indoors: !!s.indoors, grounded: !!s.grounded,
        heading: Number.isFinite(s.heading) ? s.heading : 0, speed: Number.isFinite(s.speed) ? s.speed : 0 }));
  }

  /** A shot another player fired: flash, tracer and sound only. Never damages anything. */
  receiveShot(shot) {
    const w = Object.hasOwn(WEAPONS, shot?.weapon) ? WEAPONS[shot.weapon] : null;
    const o = shot?.origin;
    const d = shot?.dir;
    if (!w || !Array.isArray(o) || o.length !== 3 || !Array.isArray(d) || d.length !== 3 || ![...o, ...d].every(Number.isFinite)) return false;
    const len = Math.hypot(d[0], d[1], d[2]);
    if (!(len > 1e-6) || !this.world.inBounds(o[0], o[2])) return false;
    const p = this.player;
    if (w.thrown) return this.arms ? this.arms.receiveThrown(shot) : true; // their grenade going off here
    const dist = Math.hypot(o[0] - p.x, o[2] - p.z);
    if (!w.melee) {
      const u = d.map((x) => x / len);
      // Their bullets mark the world here too: impacts only (hits are the shooter's to claim).
      const near = dist < 160 && p.mode !== 'interior';
      const raw = near ? fire(shot.weapon, o, u, this.world, [], Math.random, { shooter: { x: o[0], z: o[2] } }) : [];
      const T = raw[0]?.distance ?? Math.min(w.range, this.solidAlong(o, u, Math.min(w.range, 150)));
      if (dist < 400 && p.mode !== 'interior') this.combatFx.shot({ weapon: shot.weapon, origin: o, dir: u, end: o.map((x, k) => x + u[k] * T), hits: raw, time: this.time });
      if (near) this.arms?.bullet(shot.weapon, o, u, raw); // damage is local to each browser: their rounds mark this city too
      this.addThreat(o[0], o[2], 35, 5);
    }
    return true;
  }

  /**
   * A hit another player claims on me: re-checked here (roam-sync acceptHit and combat canDamage)
   * before any damage. `{weapon, damage, point, from, shooter: {x, y, z, protected}}`. Returns true when applied.
   */
  receiveHit(claim) {
    const p = this.player;
    if (p.mode !== 'foot' && p.mode !== 'swim') return false;
    const thrown = !!WEAPONS[claim.weapon]?.thrown, me = { x: p.x, y: p.y, z: p.z, protected: p.protected || p.mode === 'golf' };
    const at = this.duel ? placeFor(claim, this.duel.track, me, thrown) : me; // where I was when it struck me on their screen
    const amount = at ? cmb.acceptRemoteHit(claim, at, this.world) : 0;
    if (!(amount > 0)) return false;
    const part = claim.weapon === 'fist' || thrown ? 'torso' : bodyPart({ y: at.y, h: at.h ?? 1.8 }, claim.point[1]);
    const health = p.health;
    this.damage(amount, 'shot', claim.from, { part, weapon: claim.weapon, heavy: !!claim.heavy });
    if (WEAPONS[claim.weapon]?.melee && this.arms?.brawl.warded()) return true;
    this.hitEffects.burst([p.x, p.y + 1.05, p.z], claim.from, this.time, { intense: amount >= health, light: claim.weapon === 'fist', weapon: claim.weapon, part });
    gunplay.recordHit(this.pedHits, 'local-avatar', part, claim.from, claim.point, this.time);
    return true;
  }

  /**
   * Another player's shot or blow on me inside a building, already checked by interior-fray.js
   * (interior-pvp.js); `from` is in the interior's frame. A killing hit goes down as anywhere (goDown).
   */
  receiveIndoorHit(amount, from, hit) {
    const p = this.player, a = this.avatar;
    if (p.mode !== 'interior' || !this.inside || !(amount > 0) || !canDamage(this.world, { x: p.x, z: p.z, protected: p.protected, interior: this.inside.b })) return false;
    this.damage(amount, 'shot', Array.isArray(from) ? [p.x + from[0] - a.x, from[1], p.z + from[2] - a.z] : null, hit); // hurt arrow: same offset from the door
    return true;
  }

  /** An occupied vehicle is damaged only by its driver's client. */
  receiveVehicleHit(claim) {
    const v = this.myVehicle();
    if (!v || v.id !== claim.id || !canDamage(this.world, this.player)) return false;
    return this.damageVehicleFromShot(v, claim);
  }

  damageVehicleFromShot(v, claim) {
    const amount = cmb.acceptRemoteHit(claim, v, this.world, 8);
    if (!(amount > 0)) return false;
    cmb.vehicleDamage(v, amount);
    v.moved = true;
    return true;
  }

  /**
   * Host: apply a hit another player's shot landed on a pedestrian, a traffic car or an
   * unattended vehicle (their 'hit' event). Players never go through here. Returns true when applied.
   */
  applyHit(hit, by = null) {
    if (!hit || this.systems.authority !== 'host') return false;
    if (hit.kind === 'ped') {
      const q = this.systems.peds.peds.find((o) => o.id === hit.id);
      if (!q || q.child || q.state === 'gone' || q.state === 'down') return false; // never a child, whatever another game claims
      const target = { x: q.x, y: this.world.heightAt(q.x, q.z), z: q.z };
      const amount = cmb.acceptRemoteHit(hit, target, this.world);
      if (!(amount > 0)) return false;
      const part = hit.weapon === 'fist' ? 'torso' : bodyPart({ ...target, h: 1.8 }, hit.point[1]);
      const share = this.foes?.guards(q.id, { weapon: hit.weapon, heavy: !!hit.heavy, from: hit.from }) ?? 1;
      const r = cmb.pedDamage(this.pedHealth.get(q.id) ?? cmb.PED_HEALTH, amount * share, { part, weapon: hit.weapon, heavy: !!hit.heavy, speed: q.speed });
      this.pedHealth.set(q.id, r.health);
      this.hitEffects?.burst([q.x, target.y + 1.12, q.z], hit.from, this.time, { intense: r.kill, body: q, light: hit.weapon === 'fist', weapon: hit.weapon, part });
      gunplay.recordHit(this.pedHits, q.id, part, hit.from, hit.point, this.time);
      const moved = share < 1 || this.systems.peds.hit(q.id, { from: [hit.from[0], hit.from[2]], force: r.force, stagger: r.stagger });
      if (by) this.foes?.struck(q.id, by, { weapon: hit.weapon, part, kill: r.kill });
      return moved;
    }
    if (hit.kind === 'vehicle') {
      let v = this.vehicles.get(hit.id) ?? this.systems.police.units.find((u) => u.id === hit.id)?.vehicle ?? null;
      if (v) return !v.driver && this.damageVehicleFromShot(v, hit);
      if (typeof hit.id !== 'string' || !hit.id.startsWith('traffic:')) return false;
      const id = Number(hit.id.slice(8));
      const car = this.systems.traffic.cars.find((c) => c.id === id);
      if (!car) return false;
      const target = { x: car.x, y: this.world.heightAt(car.x, car.z), z: car.z };
      const amount = cmb.acceptRemoteHit(hit, target, this.world, 8);
      if (!(amount > 0)) return false;
      v = this.shootTraffic(id, amount, hit.from ?? null);
      return !v || this.damageVehicleFromShot(v, hit);
    }
    return false;
  }

  /** The host validates a driven car's collision against its own pedestrian state. */
  receiveRam(hit, id) {
    const v = this.vehicles.get(id);
    const q = this.systems.peds.peds.find((o) => o.id === hit.id);
    const at = hit.at;
    if (!v || v.kind === 'heli' || !q || q.child || !Array.isArray(at) || at.length !== 4 || !at.every(Number.isFinite)
      || !Number.isFinite(hit.speed) || !canDamage(this.world, q) || !canDamage(this.world, { x: at[0], z: at[2] })) return false;
    const r = VEHICLES[v.kind].length / 2 + 0.9;
    const delay = Math.min(3, Math.abs(hit.speed) * 0.12);
    if (Math.hypot(q.x - at[0], q.z - at[2]) > r + delay) return false;
    return this.systems.peds.hit(q.id, { from: [at[0], at[2]], force: hit.speed / 12, vehicle: { ...VEHICLES[v.kind], speed: Math.abs(hit.speed), x: v.x, z: v.z, heading: v.heading } });
  }

  // ---------- storefronts ----------

  initEconomy() {
    this.wallet = new LocalWallet();
    this.collection = new Collection();
    this.hud.on('shop-finish', ({weapon,index}) => {
      const checkout=this.inside?.checkout;
      if (!this.hud.shopOpen || this.economyBusy || checkout?.kind!=='armory' || !this.atCheckout(checkout)) return;
      if (this.collection.choose(weapon,index)) {
        this.armoryNotice=this.loadout.owned[weapon]?'Finish equipped':'Finish selected';
        this.showArmory();
      }
    });
    this.armoryGear = new ArmoryGear();
    this.armoryGear.restore(this.loadout);
    this.registerAction = null;
    this.economyBusy = false;
    this.armoryNotice = '';
    this.hud.setCash(this.wallet.cash);
    this.hud.on('buy-weapon', (weapon) => this.buyFromArmory(weapon));
    this.hud.on('pause', () => this.cancelRegister());
    this.on('exit', () => this.cancelRegister());
    this.on('down', () => this.cancelRegister());
    this.on('golf-start', () => this.cancelRegister());
    this.on('remote-interior', (e) => interiorRemote(this, e)); // other players inside: shots, blows, where they stand (interior-fray.js)
    this.on('busted', () => this.armoryGear.save(this.loadout));
    this.on('enter', ({ building }) => {
      const inside = this.inside;
      if (!inside || inside.b.id !== building) return;
      const store = storefrontFor(inside.b);
      const spot = store && storeCheckout(inside.layout, inside.env);
      if (!spot) return;
      inside.checkout = { ...spot, store, id: building, kind: store.kind === 'fuel' ? 'register' : 'armory', reach: ECONOMY.reach };
      inside.group.add(buildCheckoutView(store, spot));
      this.hud.showNotice(store.name);
    });
    addEventListener('pagehide', () => this.armoryGear.save(this.loadout));
    addEventListener('storage', (event) => {
      if (event.key !== WALLET_KEY) return;
      this.wallet.refresh();
      this.hud.setCash(this.wallet.cash);
      if (this.hud.shopOpen) this.showArmory();
    });
  }

  atCheckout(checkout) {
    const p = this.player;
    return checkout && p.mode === 'interior' && p.local && p.health > 0 && !p.protected && this.inside?.checkout === checkout &&
      !this.world.safeZoneAt(p.x, p.z) && Math.hypot(p.local[0] - checkout.x, p.local[1] - checkout.z) <= checkout.reach;
  }

  registerLabel() {
    if (this.registerAction) return `Collecting cash · ${Math.ceil(this.registerAction.seconds)} s`;
    if (this.economyBusy) return 'Collecting cash…';
    const seconds = this.wallet.restockSeconds();
    return seconds ? `Register restocks in ${seconds} s` : 'Take register cash';
  }

  startRegister() {
    const checkout = this.inside?.checkout;
    if (checkout?.kind !== 'register' || !this.atCheckout(checkout) || this.registerAction || this.economyBusy) return;
    this.wallet.refresh();
    this.hud.setCash(this.wallet.cash);
    const seconds = this.wallet.restockSeconds();
    if (seconds) {
      this.hud.showNotice(`Register restocks in ${seconds} s`);
      return;
    }
    this.registerAction = { checkout, seconds: ECONOMY.registerSeconds };
  }

  cancelRegister() {
    if (!this.registerAction) return;
    this.registerAction = null;
    this.hud.toast('Register run canceled');
  }

  stepRegister(dt, interrupted) {
    const action = this.registerAction;
    if (!action) return;
    if (interrupted || !this.atCheckout(action.checkout)) { this.cancelRegister(); return; }
    action.seconds -= dt;
    if (action.seconds <= 0) this.finishRegister(action.checkout);
  }

  async finishRegister(checkout) {
    this.registerAction = null;
    this.economyBusy = true;
    const at = [this.player.x, this.player.z];
    try {
      const result = await this.wallet.claimRegister(() => !this.paused && !this.hud.overlayOpen && this.atCheckout(checkout));
      this.hud.setCash(this.wallet.cash);
      if (result.status === 'claimed') {
        this.reportHeat('register', at);
        this.hud.toast(`+$${result.earned} · Police alerted`);
        this.sfx('pickup');
      } else if (result.status === 'restocking') this.hud.toast(`Register restocks in ${result.seconds} s`);
    } catch {
      this.hud.toast('Cash could not be collected', 'bad');
    } finally {
      this.economyBusy = false;
    }
  }

  showArmory() {
    const checkout = this.inside?.checkout;
    if (checkout?.kind !== 'armory' || !this.atCheckout(checkout)) return;
    const items = (checkout.store.items ?? SHOP_ITEMS).map((item) => ({ ...item, finish:this.collection.selected[item.weapon]??0, owned: item.supply ? counterBlock(item, this.loadout) : this.loadout.owned[item.weapon] }));
    this.hud.showShop({ name: checkout.store.name, cash: this.wallet.cash, items, busy: this.economyBusy, notice: this.armoryNotice });
  }

  openArmory() {
    const checkout = this.inside?.checkout;
    if (checkout?.kind !== 'armory' || !this.atCheckout(checkout)) return;
    this.wallet.refresh();
    this.hud.setCash(this.wallet.cash);
    this.armoryNotice = '';
    this.wantLock = false;
    this.input.unlock();
    this.touch?.release();
    this.showArmory();
  }

  async buyFromArmory(weapon) {
    const checkout = this.inside?.checkout;
    if (this.economyBusy || !this.hud.shopOpen || checkout?.kind !== 'armory' || !this.atCheckout(checkout)) return;
    if (checkout.store.items && !checkout.store.items.some((item) => item.weapon === weapon)) return; // a department's own stock (combat-shop.js)
    this.economyBusy = true;
    this.armoryNotice = '';
    this.showArmory();
    try {
      const { wallet, loadout, armoryGear } = this;
      const result = await wallet.purchase(weapon, loadout, () => !!armoryGear && this.hud.shopOpen && this.atCheckout(checkout)
        && this.wallet === wallet && this.loadout === loadout && this.armoryGear === armoryGear, armoryGear);
      this.hud.setCash(this.wallet.cash);
      if (result.status === 'bought') {
        this.armoryNotice = `${result.item.label} purchased`;
        this.sfx('pickup');
      } else if (result.status === 'unaffordable') this.armoryNotice = 'Cash balance is too low';
      else if (result.status === 'unavailable') this.armoryNotice = 'Gear could not be saved. Reload before buying again.';
    } catch {
      this.armoryNotice = 'Purchase could not be completed';
    } finally {
      this.economyBusy = false;
      if (this.hud.shopOpen) this.showArmory();
    }
  }

  // ---------- Time trials ----------

  startCircuit(id = this.circuit?.plan.id, { restart = false } = {}) {
    const run = this.circuits.get(id);
    if (!run || this.player.mode === 'golf' || this.player.mode === 'down') return false;
    if (this.circuit?.active && (!restart || run !== this.circuit)) return false;
    if (this.teeFavor?.active || this.town?.state.active || this.streetJobs?.active) {
      this.hud.toast('Finish or abandon your current job first.');
      return false;
    }
    const car = this.player.mode === 'vehicle' ? this.myVehicle() : null;
    if (!run.start(car, { restart })) return false;
    if (this.town?.atlas.active) this.town.close();
    if (this.paused) this.setPaused(false);
    this.hud.showJobLine('');
    this.circuit = run;
    this.circuitResultUntil = 0;
    this.mapClock = 0;
    if (restart) this.hud.toast('Return to the start line to begin timing.');
    return true;
  }

  stopCircuit(message = 'Time trial canceled.') {
    if (!this.circuit?.cancel()) return;
    this.mapClock = 0;
    this.hud.toast(message);
  }

  stepCircuit(dt) {
    const run = this.circuit;
    if (!run?.active) return;
    const mode = this.player.mode;
    if (this.teeFavor?.active || this.town?.state.active || this.streetJobs?.active || mode === 'golf' || mode === 'down') {
      this.stopCircuit();
      return;
    }
    const event = run.step(dt, mode === 'vehicle' ? this.myVehicle() : null);
    if (!event) return;
    this.mapClock = 0;
    if (event === 'vehicle') this.hud.toast('Time trial ended. Stay in the same road vehicle to finish.');
    else if (event === 'moved') this.hud.toast('Time trial ended after vehicle position changed.');
    else {
      this.sfx('pickup', event === 'gate' ? 0.55 : 1);
      if (event === 'record' || event === 'finish') {
        this.circuitResultUntil = this.time + 8;
        if (run.result?.medal) void this.settleCircuitAward(run, run.result);
      }
    }
  }

  async settleCircuitAward(run, result) {
    try {
      const paid = await this.wallet.updateTown({ type: 'circuit-finish', id: run.plan.id, elapsedMs: run.lastMs });
      this.hud.setCash(this.wallet.cash);
      if (this.circuit === run && run.result === result && paid.delta > 0) {
        result.paid = paid.delta;
        this.hud.toast(paid.medal.name + ' milestone · +$' + paid.delta, 'good');
      }
    } catch {
      if (this.circuit === run && run.result === result) this.hud.toast('Time recorded. Medal payout could not be saved.');
    }
  }

  circuitObjective() {
    const run = this.circuit;
    if (!run) return null;
    const objective = { title: run.plan.name, colour: run.plan.colour, active: run.active };
    const best = run.bestMs === null ? null : formatCircuitTime(run.bestMs);
    if (!run.active) {
      if (run.phase !== 'complete' || this.time >= this.circuitResultUntil || this.teeFavor?.active || this.town?.state.active) return null;
      const result = run.result;
      const badge = result.medal ? result.medal.name + (result.paid ? ' +$' + result.paid : '') : '';
      const summary = result.record ? 'Personal best' : result.tied ? 'Tied personal best' : 'Best ' + best;
      const prefix = badge || (result.record || result.tied ? '' : 'Finished');
      return { ...objective, result: true, clock: formatCircuitTime(run.lastMs),
        text: prefix ? prefix + ' · ' + summary : summary,
        pace: circuitGap(result.ghostDeltaMs, 'your ghost') ?? (run.newGhost
          ? { text: 'Ghost ready for your next run', tone: 'ahead' } : circuitGap(result.bestDeltaMs, 'your best')) };
    }

    const { x, z, mode } = this.player;
    const vehicle = mode === 'vehicle' ? this.myVehicle() : null;
    const car = circuitVehicle(vehicle);
    const gate = run.gate;
    const distance = Math.hypot(x - gate.pos[0], z - gate.pos[1]);
    const ahead = gateOffset(gate, x, z);
    const approachLane = ahead <= 0 && distance < 38 && Math.abs(gateOffset(gate, x, z, gate.right)) <= gate.halfWidth + 1.6;
    const staged = run.phase === 'approach';
    const missed = !staged && ahead > 4 && distance < 38;
    const guideTo = staged || missed ? gate.approach : gate.pos;
    const fixedLeg = !staged && !missed;
    let navigation, route;
    if (fixedLeg) navigation = run.plan.legs[run.next - 1];
    else if (approachLane) route = [[x, z], gate.pos];
    else navigation = this.town?.atlas.routeFor(this.player, guideTo);
    const [dx, dz] = gate.forward;
    const direction = Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 'east' : 'west') : (dz > 0 ? 'south' : 'north');
    const text = run.off ? 'Get back on the motorcycle · ' + Math.ceil(run.off.left) + ' s' : staged
      ? (car ? 'Cross START heading ' + direction + '.' : 'Get behind the wheel of a road vehicle.')
      : missed ? 'Return to the approach side of the gate.'
      : run.next === run.plan.gates.length - 1 ? 'Cross FINISH heading ' + direction + '.'
      : 'Gate ' + run.next + ' of ' + (run.plan.gates.length - 2);
    const ms = Math.round(run.elapsed * 1000);
    let pace = null;
    if (staged) {
      const target = circuitGoalText(run.plan.id, this.wallet?.town?.circuits?.[run.plan.id]?.tier);
      if (target) pace = { text: target, tone: 'even' };
    } else if (run.split && ms - run.split.atMs < 3800) {
      pace = circuitGap(run.split.deltaMs, 'your ghost');
    }
    const guidance = car && navigation ? drivingInstruction(navigation, x, z, vehicle.heading, fixedLeg) : null;
    return { ...objective, pos: gate.pos, distance, text, route: navigation?.route ?? route, navigation, guideTo, fixedLeg, pace, guidance,
      clock: staged ? (best ? 'Best ' + best : 'Ready') : formatCircuitTime(ms) };
  }

  // ---------- First Tee Favor ----------

  firstTeeCandidate() {
    const job = this.teeFavor;
    if (!job || this.town?.state.active || this.circuit?.active || this.streetJobs?.active) return null;
    const { board, pickup } = this.teePlan;
    let spot, id, label;
    if (!job.active) {
      spot = board;
      id = 'brief';
      label = job.unlocked ? 'Replay First Tee Favor' : 'Talk to Cora';
    } else if (job.stage === 'pickup') {
      spot = pickup;
      id = 'collect';
      label = 'Collect the sign kit';
    } else if (job.stage === 'turn-in') {
      spot = board;
      id = 'deliver';
      label = 'Hand the signs to Cora';
    } else return null;
    return { kind: 'mission', id, label, x: spot[0], z: spot[1], reach: FIRST_TEE_FAVOR_REACH };
  }

  firstTeeObjective() {
    const job = this.teeFavor;
    if (!job || this.player.mode === 'golf') return null;
    const { board, pickup, parkStop, bay, loanerId, outbound, inbound } = this.teePlan;
    const p = this.player;
    let pos = board;
    let route = null;
    let text = job.unlocked ? 'Talk to Cora to replay.' : 'Talk to Cora at clubhouse check-in.';
    const truck = this.vehicles.get(loanerId);
    const truckFree = truck && !truck.driver && !truck.wrecked;
    // On foot with a drive ahead and the pickup wrecked or gone: another car is lent, as on every other job (town-tape-field.js car).
    const walking = p.mode === 'foot' && (job.stage === 'ride' ? !truckFree : job.stage === 'return' || (job.stage === 'pickup' && Math.hypot(p.x - pickup[0], p.z - pickup[1]) > 120));
    const lent = walking ? (truckFree && Math.hypot(truck.x - p.x, truck.z - p.z) < 120 ? truck : this.town?.tapeField?.car()) : null;
    if (lent) {
      pos = [lent.x, lent.z];
      text = lent === truck ? 'Get back in the club pickup.' : 'Take the marked car, it is lent to you.';
    } else if (job.stage === 'ride') {
      if (truckFree) {
        pos = [truck.x, truck.z];
        text = 'Get in the marked club pickup.';
      } else {
        const ride = this.find('vehicle').find((v) => v.kind !== 'heli');
        if (ride) pos = [ride.x, ride.z];
        text = 'Find another roadworthy vehicle.';
      }
    } else if (job.stage === 'pickup') {
      const driving = p.mode === 'vehicle';
      pos = driving ? parkStop : pickup;
      if (driving) route = outbound;
      const close = Math.hypot(p.x - parkStop[0], p.z - parkStop[1]) < 22;
      text = driving ? (close ? 'Park at the marker, then step out.' : 'Drive to Simpson Park.') : 'Collect the sign kit at Simpson Park.';
    } else if (job.stage === 'return') {
      pos = bay;
      route = inbound;
      text = p.mode === 'vehicle' ? 'Stop in the marked clubhouse bay.' : 'Get in a vehicle and bring the kit back.';
    } else if (job.stage === 'turn-in') {
      text = p.mode === 'vehicle' ? 'Step out and bring the signs to Cora.' : 'Hand the signs to Cora.';
    }
    const distance = Math.round(Math.hypot(p.x - pos[0], p.z - pos[1]));
    const detail = !job.active && job.bestSeconds ? `Best ${jobTime(job.bestSeconds)}` : `${distance} m`;
    return { pos, route, text, detail, active: job.active, distance };
  }

  firstTeeEvent(result) {
    if (!result) return;
    this.mapClock = 0;
    if (result.event === 'started') {
      this.hud.showJobLine('Cora · The fundraiser signs are ready at Simpson Park. The pickup is yours for the run.');
      this.sfx('pickup');
    } else if (result.event === 'collected') {
      this.hud.toast('Sign kit collected', 'good');
      this.sfx('pickup');
    } else if (result.event === 'parked') this.hud.toast('Parked · bring the signs to Cora', 'good');
    else if (result.event === 'completed') {
      const time = jobTime(result.elapsed);
      const finish = result.newlyUnlocked ? 'Volunteer outfit unlocked' : result.newBest ? 'New best time' : 'First Tee Favor complete';
      this.hud.showJobLine(`Cora · The signs made it! ${finish} · ${time}`, 7);
      this.sfx('pickup');
    } else if (result.event === 'abandoned') {
      this.hud.showJobLine('');
      this.hud.toast('First Tee Favor abandoned');
    }
    else if (result.event === 'recovered') this.hud.toast('The sign kit is back at the park stand');
  }

  async collectPedestrianCash(id) {
    this.reportHeat('robbery');
    const earned = await this.wallet.collectPocketCash(id);
    this.hud.setCash(this.wallet.cash);
    this.hud.toast(earned ? `Took $${earned} · robbery reported` : 'Wallet full · robbery reported');
  }

  // ---------- interaction ----------

  candidates() {
    const p = this.player;
    const out = [];
    if (p.mode === 'interior' && this.inside) {
      const exit = this.inside.layout.doors.find((d) => d.exit);
      if (exit) out.push({ kind: 'exit', id: 'exit', x: exit.x, z: exit.z, reach: 1.3 });
      const lift = this.inside.layout.mainLibrary?.lift;
      if (lift) out.push({ kind: 'elevator', id: 'elevator', x: lift.landing[0], z: lift.landing[1], reach: 1.18, label: 'Use the elevator' });
      if (this.inside.counter) out.push({ kind: 'golf', id: 'counter', courseId: this.inside.b.golfClub ?? COUNTRY_CLUB, x: this.inside.counter[0], z: this.inside.counter[1], reach: 2.3 });
      out.push(...(this.town?.candidates() ?? []));
      out.push(...(this.homes?.candidates() ?? [])); // home-life.js
      const checkout = this.inside.checkout;
      if (checkout) out.push({ ...checkout, label: checkout.kind === 'register' ? this.registerLabel() : undefined });
      return out;
    }
    if (p.mode !== 'foot') return out;
    const bank = this.town?.heist?.candidate();
    if (bank) out.push(bank);
    const launch = this.boat?.candidate(p);
    if (launch) out.push(launch);
    const plane = this.flight?.candidate?.(p);
    if (plane) out.push(plane);
    if (this.town?.parkPassport) out.push(...this.town.parkPassport.nearby(p));
    if (this.roadside) out.push(...this.roadside.candidates());
    if (this.streetEvents) out.push(...this.streetEvents.candidates());
    if (this.trains) out.push(...this.trains.candidates()); // train-roam.js: climb on, climb down, take the controls
    if (this.homes) out.push(...this.homes.candidates()); // home-life.js
    const job = this.firstTeeCandidate();
    if (job) out.push(job);
    const near = (x, z, r) => Math.abs(x - p.x) < r && Math.abs(z - p.z) < r;
    for (const ped of this.systems.peds.peds) {
      if (!this.neighbor.tip && this.neighbor.pending == null && canRobPedestrian(p, ped, this.world)) out.push({ kind: 'pedestrian', id: ped.id, x: ped.x, z: ped.z, reach: PED_REACH });
    }
    for (const v of this.vehicles.values()) {
      if (v.id?.startsWith('garage:') && !v.id.startsWith('garage:' + (this.net?.me ?? 'p1') + ':')) continue;
      if (v.foreignOwner) continue; // home-life.js: another player's own car stays locked
      if (v.driver || v.wrecked || !near(v.x, v.z, 12) || v.y - p.y > 2) continue;
      const s = VEHICLES[v.kind];
      out.push({ kind: 'vehicle', id: v.id, x: v.x, z: v.z, heading: v.heading, length: s.length, width: s.width, vehicleKind: v.kind, trimId: v.trimId });
    }
    for (const c of this.systems.traffic.cars) {
      if (!near(c.x, c.z, 10)) continue;
      out.push({ kind: 'vehicle', id: `traffic:${c.id}`, traffic: c.id, x: c.x, z: c.z, heading: c.heading, length: c.length, width: c.width, vehicleKind: c.kind });
    }
    for (const d of this.doorsClose.around(p.x, p.z)) {
      if (!near(d.x, d.z, 5)) continue;
      out.push({ kind: 'door', id: d.b.id, x: d.x, z: d.z, label: placeName(d.b), allowed: this.canEnter(d.b), building: d.b });
    }
    for (const t of this.tees) if (near(t[0], t[1], 6)) out.push({ kind: 'golf', id: 'tee', x: t[0], z: t[1] });
    for (const start of this.golfStarts ?? []) if (near(start.x, start.z, 6)) out.push(start);
    for (const practice of this.golfPractice ?? []) if (near(practice.x, practice.z, 6)) out.push(practice);
    const fare = this.streetJobs?.candidate(p); // street-jobs-view.js: a waiting rider, or another try
    if (fare) out.push(fare);
    this.together?.ride.candidates(p, out); // ride-along.js: a seat in another player's car
    return out;
  }

  canEnter(b) {
    return this.doorById.get(b.id)?.allowed ?? false;
  }

  interact() {
    const t = this.target;
    if (!t) return;
    if (t.target?.home && this.homes?.interact(t.target)) return; // home-life.js
    if (t.kind === 'exit-vehicle') {
      const hint = this.vehicleExitHint(this.myVehicle());
      if (this.player.seat > 0) this.together.ride.ask();
      else if (hint) this.hud.showNotice(hint);
      else this.exitVehicle();
    }
    else if (t.kind === 'vehicle') this.enterVehicle(t.target);
    else if (t.kind === 'ride') this.together.ride.board(t.id);
    else if (t.kind === 'door') {
      if (t.allowed) this.enterInterior(t.target.building);
      else this.hud.showNotice(`${t.prompt}. Protected places cannot be entered.`);
    } else if (t.kind === 'exit') this.leaveInterior();
    else if (t.kind === 'elevator') this.town?.openLibraryElevator();
    else if (t.kind === 'golf') this.openGolf(t.target?.courseId);
    else if (t.kind === 'range' || t.kind === 'putting') this.openGolfPractice(t.target);
    else if (t.kind === 'activity') this.town.use(t.target);
    else if (t.kind === 'shelter') this.town.parkPassport.sign(t.id);
    else if (t.kind === 'moonlight') this.town.heist.open();
    else if (t.kind === 'boat') void this.boat.board(this.town);
    else if (t.kind === 'plane') this.flight?.board();
    else if (t.kind === 'postcard') this.postcards.interact();
    else if (t.kind === 'roadside') this.roadside?.interact(t.id);
    else if (t.kind === 'street-event') this.streetEvents.interact();
    else if (t.kind === 'train') this.trains?.interact(t.target); // train-roam.js
    else if (t.kind === 'register') this.startRegister();
    else if (t.kind === 'armory') this.openArmory();
    else if (t.kind === 'mission' && t.target.fare) void this.streetJobs.take(t.target);
    else if (t.kind === 'mission') this.firstTeeEvent(this.teeFavor?.interact(t.id, this.player));
    else if (t.kind === 'pedestrian') {
      if (this.systems.authority === 'client') this.net?.requestPedestrianCash(t.id);
      else if (this.systems.peds.rob(t.id, { ...this.player, id: this.playerId })) {
        this.net?.publishEntities(true);
        void this.collectPedestrianCash(t.id);
      }
    }
  }

  enterVehicle(c) {
    const p = this.player;
    const v = c.traffic != null ? this.takeTraffic(c.traffic, true) : this.vehicles.get(c.id);
    if (!v || v.driver || p.mode !== 'foot') return false;
    if (this.homes?.canBoardVehicle?.(v) === false) return false;
    if (!core.transition(p, 'vehicle', { vehicleId: v.id, seat: 0 })) return false;
    v.driver = 'me';
    this.highBeams = false;
    this.seatMotion = getIn(v, [p.x, p.y, p.z], this.time);
    this.cam.alignUntil = this.time + 0.55;
    this.cam.idle = 9;
    if (v.kind !== 'heli' && !this.supportsDriveView(DRIVE_VIEWS[this.driveView], v.kind)) {
      this.driveView = 0;
      this.zoom.vehicle = DRIVE_VIEWS[0].distance;
    }
    this.driveLoad = 0;
    this.driveBraking = false;
    this.driveLean.pitch = this.driveLean.roll = 0;
    this.driveHandbrake = false;
    this.chassis.reset();
    this.driftChain.cancel();
    this.drivePlay.reset();
    this.sinkTimer = 0;
    this.game.sound?.board?.(v, c.traffic != null); // door and starter (audio.js)
    if (v.kind === 'heli') this.hud.showNotice(this.device === 'pad' ? 'Hold RT to spin up and lift off' : this.device === 'touch' ? 'Hold Up to spin up and lift off' : 'Hold Space to spin up and lift off');
    const hint = VEHICLES[v.kind].bike && bikeHint(VEHICLES[v.kind], this.device);
    if (hint) this.hud.showNotice(hint, 3);
    this.emit('enter', { vehicleId: v.id, kind: v.kind, seat: 0 });
    return true;
  }

  /**
   * A traffic car shot from `from` [x, y, z] (host): the driver reacts (floors it, or stops, gets out and runs:
   * traffic-drivers.js) and the car takes the damage. Only a car shot to a wreck is taken over, its driver bailing
   * out first. Returns the taken-over vehicle, or null while the car is still in traffic.
   */
  shootTraffic(id, damage, from) {
    const traffic = this.systems.traffic;
    const car = traffic.cars.find((c) => c.id === id);
    if (!car) return null;
    if (Number.isFinite(car.health) && Number.isFinite(damage) && car.health > damage) {
      traffic.struck(id, { x: from?.[0], z: from?.[2], armed: true, speed: 0 });
      car.health -= damage;
      car._healthSeen = car.health; // already reacted to: not a crash as well
      return null;
    }
    return this.takeTraffic(id, false, true);
  }

  /**
   * A traffic car becomes the player's vehicle (it keeps its id with a 'traffic:' prefix). `bail`: it was shot up,
   * blasted or caught fire, and its driver jumps out and runs (traffic.js takeCar).
   */
  takeTraffic(id, driving = false, bail = false) {
    const st = this.systems.traffic.takeCar(id, { bail });
    if (!st) return null;
    const v = newVehicle(VEHICLES[st.kind] ? st.kind : 'car', [st.x, st.z], st.heading, { id: `traffic:${st.id}`, colour: st.colour });
    v.y = st.y ?? this.world.heightAt(st.x, st.z);
    vehicleStep(v, {}, this.world, 1 / 60);
    v.speed = driving ? Math.min(st.speed, VEHICLES[v.kind].topSpeed) : 0;
    if (Number.isFinite(st.health) && st.maxHealth > 0) v.health = Math.min(v.health, v.health * st.health / st.maxHealth); // dents carry over
    if (st.damageZone) v.damageZone = { ...st.damageZone };
    if (st.lastHit) v.lastHit = { ...st.lastHit };
    return this.addVehicle(v);
  }

  /** Put the avatar beside the vehicle and free the seat (no mode change). */
  leaveSeat() {
    this.indicators.clear();
    const v = this.seatedIn();
    if (!v) return null;
    this.highBeams = false;
    const s = VEHICLES[v.kind];
    const blocked = (x, z) => this.env.blocked(x, z, AVATAR.radius + 0.1, v.y) || this.vehicleAt(x, z, v, v.y);
    const body = { x: v.x, z: v.z, heading: v.heading, length: s.length, width: s.width };
    const [x, z] = (this.player.seat > 0 && this.together.ride.way(body, blocked)) || core.chooseExit(body, blocked); // a rider's own side first
    if (!(this.player.seat > 0)) v.driver = null; // a rider leaves the driver at the wheel
    this.avatar = newAvatar([x, z], v.heading, this.env, v.y);
    // Stepping out of a hovering helicopter: start from the skids and fall.
    if (!this.avatar.swimming && v.y - this.avatar.y > 1.2) { this.avatar.y = v.y; this.avatar.onGround = false; }
    const p = this.player;
    p.x = this.avatar.x;
    p.y = this.avatar.y;
    p.z = this.avatar.z;
    return v;
  }

  exitVehicle() {
    const p = this.player;
    if (p.mode !== 'vehicle') return false;
    const seat = p.seat ?? 0;
    const v = this.leaveSeat();
    if (v && v.kind !== 'heli' && Math.hypot(v.speed, v.lat ?? 0) < 1.2) v.speed = v.lat = 0; // parked: the brake is on, so it stays put on a hill
    core.transition(p, this.avatar.swimming ? 'swim' : 'foot');
    this.syncFromAvatar();
    this.seatMotion = this.avatar.onGround && v ? getOut(v, this.avatar, this.time, seat) : null;
    this.cam.alignUntil = this.time + 0.35;
    if (seat > 0) { this.sfx('door', 0.7); return true; } // the car drives on: nothing was left standing
    this.game.sound?.leave?.(v); // the engine runs down, then the door
    this.emit('exit', { vehicleId: v?.id ?? null, kind: v?.kind ?? null });
    return true;
  }

  /** On your feet at [x, z], when the car you sat in is gone. */
  standUp(x, z) {
    this.avatar = newAvatar([x, z], this.player.heading, this.env);
    core.transition(this.player, this.avatar.swimming ? 'swim' : 'foot');
    this.syncFromAvatar();
  }

  /** Normal exit is slower than emergency ejection, which must always release the seat. */
  vehicleExitHint(v) {
    if (!v || v.wrecked) return '';
    if (v.kind === 'heli') {
      return !v.landed || v.y - this.world.heightAt(v.x, v.z) > 1.25 ? 'Land on open ground to exit' : '';
    }
    return Math.abs(v.speed) > 4 ? 'Slow down to exit' : '';
  }

  vehicleAt(x, z, except, elevation = this.world.heightAt(x, z)) {
    for (const o of this.vehicles.values()) {
      if (o === except || Math.abs(o.y - elevation) > 3) continue;
      const s = VEHICLES[o.kind];
      if (core.distToBox({ x: o.x, z: o.z, heading: o.heading, length: s.length, width: s.width }, x, z) < AVATAR.radius + 0.1) return true;
    }
    for (const c of this.systems.traffic.cars) if (Math.abs((c.y ?? elevation) - elevation) <= 3 && core.distToBox(c, x, z) < AVATAR.radius + 0.1) return true;
    return false;
  }

  /** `room`: what roomSteps built, when that took several frames. */
  enterInterior(b, room = null) {
    const p = this.player;
    if (!b || !this.canEnter(b) || p.mode !== 'foot') return false;
    if (!room && this.local?.crime.takeOver(b)) return true;
    if (!roomsReady()) return this.enterWhenLoaded(b);
    const home = this.homes?.layoutFor(b); // home-life.js: owned homes
    if (!room && !home && this.interiorWarmup) return this.openRoom(b);
    const exit = this.doorById.get(b.id).exit;
    const { layout, group, vehicles } = room ?? finish(this.roomSteps(b, home));
    const env = interiorEnv(layout);
    let counter = null;
    if (layout.kind === 'clubhouse') {
      const room = layout.rooms.find((r) => r.name === 'pro shop');
      const inRoom = (q) => room && Math.abs(q.x - room.x) <= room.w / 2 && Math.abs(q.z - room.z) <= room.d / 2;
      const prop = layout.props.find((q) => q.kind === 'counter' && inRoom(q)) ?? layout.props.find((q) => q.kind === 'counter');
      counter = prop ? [prop.x, prop.z] : room ? [room.x, room.z] : null;
    }
    const eyeLevel = true || !!b.nightclub || !!b.golfClub || !!b.photoVenue || b.venue === 'supercenter' || storefrontFor(b)?.kind === 'armory';
    this.inside = { b, layout, env, group, vehicles, counter, exit, eyeLevel, eyePitch: b.nightclub ? .025 : b.photoVenue ? .035 : b.venue==='supercenter' ? -.02 : .08 };
    if (layout.nightclub) this.inside.night=new NightSession(this.inside);
    if (layout.rink) this.inside.rink = new RinkSession(this.inside);
    this.inside.ceiling = group.getObjectByName('Cutaway ceiling');
    this.interiorScene.add(group);
    const [ex, ez, eh] = layout.entry;
    this.avatar = newAvatar([ex, ez], eh, env);
    core.transition(p, 'interior', { interior: b.id });
    [p.x, p.z] = exit;
    p.y = this.world.heightAt(p.x, p.z);
    this.syncFromAvatar();
    // Look down the checkout row from Grocery instead of into the blank side wall.
    const rows = layout.props.find(q=>q.checkout===3);
    const entryYaw = b.golfClub && counter ? Math.atan2(counter[0]-ex,ez-counter[1])
      : b.venue==='supercenter' && rows ? Math.atan2(rows.x-ex,ez-rows.z-2.58) : layout.look ?? eh;
    Object.assign(this.cam, { yaw: entryYaw, pitch: CAM.interior.pitch, fresh: true });
    this.hud.showNotice(layout.kind === 'clubhouse' ? 'Clubhouse · the pro shop counter books a round' : `Inside · ${placeName(b)}`);
    this.emit('enter', { building: b.id, kind: layout.kind });
    if (layout.nightclub) {
      this.hud.showNotice(b.venueName+' · Walk to the stage, dance floor, DJ or bar',6);
    } else if (eyeLevel) {
      const viewKey = this.input.touch ? 'Camera' : this.device === 'pad' ? 'Right stick' : 'V';
      this.hud.showNotice((b.golfClub ? b.name : placeName(b)) + ' · ' + viewKey + ' for overhead view');
    }
    return true;
  }

  /** What is behind a door, a step at a time: the plan, the room, and the cars on its floor (town-life.js). */
  *roomSteps(b, home = null) {
    const layout = home ?? layoutFor(b, (b.id ?? 0) >>> 0);
    yield;
    const group = yield* interiorSteps(layout, { world: this.world, exit: this.doorById.get(b.id).exit, night: this.visibleWeather?.night ?? 0 });
    const vehicles = this.town ? yield* this.town.floorSteps(b, layout, group) : null;
    return { layout, group, vehicles };
  }

  /** Go in at once, or in the few frames a big room takes to build (interior-warmup.js), unless the player leaves meanwhile. */
  openRoom(b) {
    const { x, z } = this.player;
    return this.interiorWarmup.open(b, this.roomSteps(b), (room, dropped = room) => {
      if (room && Math.hypot(this.player.x - x, this.player.z - z) < 3 && this.enterInterior(b, room)) return true;
      if (dropped) disposeInterior(dropped.group);
      return false;
    }, null);
  }

  /** In the first seconds of a visit the rooms can still be downloading (rooms.js): go in then, unless the player left. */
  enterWhenLoaded(b) {
    const { x, z } = this.player;
    this.hud.showNotice('Opening the door…');
    loadRooms().then(() => { if (Math.hypot(this.player.x - x, this.player.z - z) < 3) this.enterInterior(b); },
      () => this.hud.showNotice('The door will not open. Check your connection and try again.'));
    return true;
  }

  interiorExit() {
    const { b, exit } = this.inside;
    if (!this.vehicleAt(exit[0], exit[1], null)) return exit;
    return exteriorAccess(b, this.env, (x, z) => this.vehicleAt(x, z, null)) ?? exit;
  }

  /** One floor of the building the player is in, a step at a time. */
  *floorSteps(b, floor) {
    const layout = layoutFor(b, (b.id ?? 0) >>> 0, floor);
    yield;
    return { layout, group: yield* interiorSteps(layout) };
  }

  /** The library's lift: its next floor is built over a few indoor frames (interior-warmup.js) and `arrived` is told when it is there. */
  rideLift(floor, landing, arrived) {
    const { inside } = this, from = inside.layout, go = (room) => { this.changeInteriorFloor(floor, landing, room); arrived?.(); return true; };
    if (!this.interiorWarmup) return go(null);
    return this.interiorWarmup.open(inside.b, this.floorSteps(inside.b, floor), (room, dropped = room) => {
      if (room && this.inside === inside && inside.layout === from && this.player.mode === 'interior') return go(room);
      if (dropped) disposeInterior(dropped.group); // the player left, fell or took the stairs meanwhile
      return false;
    }, inside.group);
  }

  changeInteriorFloor(floor, landing, room = null) {
    const inside = this.inside;
    const { layout, group } = room ?? finish(this.floorSteps(inside.b, floor));
    this.interiorScene.remove(inside.group);
    disposeInterior(inside.group);
    this.interiorScene.add(group);
    Object.assign(inside, { layout, group, env: interiorEnv(layout) });
    if (landing) {
      const [x, z, heading] = landing;
      this.avatar = newAvatar([x, z], heading, inside.env);
      this.syncFromAvatar();
      Object.assign(this.cam, { yaw: heading, pitch: CAM.interior.pitch, fresh: true });
    }
  }

  dropInterior(keepMode = false) {
    if (!this.inside) return;
    const exit = keepMode ? this.interiorExit() : null;
    this.interiorScene.remove(this.inside.group);
    this.inside.projector?.dispose();
    this.inside.night?.dispose();
    this.inside.fray?.dispose();
    disposeInterior(this.inside.group);
    this.inside = null;
    if (exit) {
      const [x, z, h] = exit;
      this.avatar = newAvatar([x, z], h, this.env);
      Object.assign(this.player, { x, z, y: this.avatar.y });
    }
  }

  leaveInterior() {
    const p = this.player;
    if (p.mode !== 'interior' || !this.inside) return false;
    const b = this.inside.b;
    const [x, z, h] = this.interiorExit();
    this.dropInterior();
    this.avatar = newAvatar([x, z], h, this.env);
    core.transition(p, 'foot');
    this.syncFromAvatar();
    Object.assign(this.cam, { yaw: h, pitch: CAM.foot.pitch, fresh: true });
    this.emit('exit', { building: b.id });
    return true;
  }

  // ---------- golf ----------

  openGolf(courseId = COUNTRY_CLUB) {
    if (!core.golfAllowed(this.player)) return;
    const course = golfCourse(this.course, courseId);
    if (!course) return;
    this.input.unlock();
    this.touch?.release();
    const practice = (this.golfPractice ?? []).filter(f => f.courseId === courseId);
    this.hud.showGolf({ courseId, course, device: this.device, friends: !!this.net?.online,
      practice, onPractice: facility => this.openGolfPractice(facility, () => this.openGolf(courseId)) });
  }

  openGolfPractice(facility, back) {
    if (!core.golfAllowed(this.player)) return;
    this.input.unlock();
    this.touch?.release();
    this.hud.showPractice(facility, (practice) => this.startGolf(1, null, [], facility.courseId, undefined, practice), back);
  }

  /**
   * Start a round on a LocalSession, or on `match.session` (a MatchSession with others, `match.seed`
   * shared by all of them); the golf controller runs embedded until the round is left.
   */
  startGolf(holes = 9, match = null, guests = [], courseId = match?.courseId ?? COUNTRY_CLUB, teeId = match?.teeId, practice = null) {
    const p = this.player;
    const shared = !!match?.session;
    if (!(shared ? core.golfTravelAllowed(p) : core.golfAllowed(p)) || !golfCourse(this.course, courseId)) return false;
    if (shared) {
      this.wantLock = false;
      if (this.paused) this.setPaused(false);
      if (this.hud.overlayOpen && (this.town?.game || this.town?.panel?.isConnected || this.town?.atlas?.active)) this.town.close();
      if (this.circuit?.active) this.stopCircuit('Time trial canceled when you joined golf.');
      if (p.mode === 'vehicle') this.exitVehicle();
      if (p.mode === 'swim') core.transition(p, 'foot');
    }
    this.hud.close();
    const from = this.inside ? this.interiorExit() : [p.x, p.z, p.heading];
    if (this.inside) this.dropInterior();
    if (!core.transition(p, 'golf')) return false;
    this.golfFrom = from;
    this.golfSpot = null;
    this.game.lastSpot = null;
    this.game.sound?.drive?.(null);
    this.setRoamFov(this.baseFov);
    this.input.unlock();
    this.touch?.release();
    this.hud.visible = false;
    if (this.touch) this.touch.visible = false;
    const session = match?.session ?? new LocalSession([p.name, ...guests.slice(0, 3)].map((name, i) => ({ id: `p${i + 1}`, name })));
    const count = practice ? 1 : roundLength(holes);
    this.game.begin(session, count, match ? match.seed >>> 0 : (this.rng() * 2 ** 31) >>> 0, courseId, teeId,
      practice && { ...practice, returnSpot: from });
    this.syncGolfPosition();
    this.emit('golf-start', { holes: count });
    return true;
  }

  syncGolfPosition() {
    const spot = this.game.whereAmI();
    if (!spot) return;
    this.golfSpot = spot;
    const [x, z, heading] = spot;
    const stage = golfStage(this.game.me?.mode);
    Object.assign(this.player, {
      x, z, y: this.world.heightAt(x, z), heading, anim: stage === GOLF_STAGE.cart ? 'sit' : 'swing',
    });
  }

  /** The golf controller's onExit: back to free roam standing where the golfer was. */
  endGolf(message) {
    const p = this.player;
    if (p.mode !== 'golf') return;
    // The round already handled the keys used to leave its menu.
    this.input.takePressed();
    const spot = this.game.lastSpot ?? this.golfSpot ?? this.golfFrom ?? [p.x, p.z, p.heading];
    this.game.lastSpot = null;
    core.transition(p, 'foot');
    this.avatar = newAvatar([spot[0], spot[1]], spot[2], this.env);
    this.syncFromAvatar();
    if (this.avatar.swimming) core.transition(p, 'swim');
    Object.assign(this.cam, { yaw: spot[2], pitch: CAM.foot.pitch, fresh: true });
    this.hud.visible = true;
    if (this.touch) this.touch.visible = true;
    if (message) this.hud.toast(message);
    this.emit('golf-end', { spot, message: message ?? null });
  }

  // ---------- respawn ----------

  respawnAt(pt, reason) {
    const p = this.player;
    if (p.mode === 'golf') return false;
    if (p.mode === 'vehicle') this.leaveSeat();
    if (this.inside) this.dropInterior();
    if (!core.respawn(p, pt)) return false;
    this.avatar = newAvatar([pt[0], pt[1]], pt[2], this.env);
    this.syncFromAvatar();
    if (this.avatar.swimming) core.transition(p, 'swim');
    Object.assign(this.cam, { yaw: pt[2], pitch: CAM.foot.pitch, fresh: true });
    this.hud.setFade(0);
    this.emit('respawn', { reason, at: pt });
    void this.arrival?.to(pt[0], pt[1]);
    return true;
  }

  /** Pause-menu "I'm stuck": out of an interior through its door, otherwise the nearest road verge (or the spawn). */
  respawnStuck() {
    const p = this.player;
    if (p.mode === 'golf') return false;
    if (p.mode === 'interior') return this.leaveInterior();
    const blocked = (x, z) => this.env.blocked(x, z, 0.6) || !!this.world.waterAt(x, z) || this.vehicleAt(x, z, null);
    const spot = core.nearestRoadSpot(this.course.roads, p.x, p.z, blocked) ?? respawnPoint(this.course, this.rng);
    const health = p.mode === 'down' ? null : p.health;
    const ok = this.respawnAt(spot, 'stuck');
    if (ok && health != null) p.health = health;
    return ok;
  }

  setPaused(on) {
    if (on === this.paused) return;
    if (this.player.mode === 'golf') return;
    this.paused = on;
    if (on) {
      if (this.town?.game || this.town?.panel?.isConnected) this.town.close();
      this.wantLock = false;
      this.input.unlock();
      this.touch?.release();
      this.neighbor.cancel();
      this.hud.showPause({ comfort:this.comfort, favorites:this.neighbor.favorites(this), sky:this.sky, quality: graphicsQuality(this.tier), sound: this.game.settings?.sound !== false, jobActive: this.teeFavor?.active,
        radio: this.town?.radioCar(), streetJobs: this.streetJobs?.available, circuit: this.circuit, racing: this.together?.race.racing, device: this.device, position: this.focusXZ(),
        heading: this.myVehicle()?.heading ?? this.player.heading,
        job: this.streetJobs?.objective() ?? this.circuitObjective() ?? this.town?.objective() ?? this.firstTeeObjective(),
        name: this.player.name, online: this.net?.online ? this.net.remotes().length + 1 : 0 });
    } else {
      this.hud.close();
      if (!this.input.touch) this.input.surface.focus({ preventScroll: true });
    }
  }

  // ---------- systems ----------

  /** Where the world is being looked at: the player, the vehicle, the door of an interior, or the golfer. */
  focusXZ() {
    const p = this.player;
    if (p.mode === 'golf') {
      const me = this.game.me;
      if (me) return me.mode === 'cart' || me.mode === 'done' ? [me.cart.x, me.cart.z] : [me.ballPos[0], me.ballPos[2]];
      return [this.camera.position.x, this.camera.position.z];
    }
    return [p.x, p.z];
  }

  systemsContext() {
    const authoritative = this.systems.authority === 'host';
    const p = this.player;
    const [fx, fz] = this.focusXZ();
    const v = this.myVehicle();
    const players = [{ id: this.playerId, onFoot: p.mode === 'foot', x: fx, y: p.y, z: fz, heading: p.heading,
      armed: p.mode === 'foot' && !!p.armed, aim: this.aiming ? this.cam.yaw : null, // armed/aim: street reactions (peds.js)
      view: Number.isFinite(this.cam.yaw) ? this.cam.yaw : undefined }]; // what the camera faces: nothing despawns there (despawn-sight.js)
    const obstacles = [];
    const movers = [];
    const idle = [];
    if (v) {
      const size = VEHICLES[v.kind];
      const mover = pedestrianMover(v, size);
      if (!mover.airborne) obstacles.push(mover);
      movers.push(mover);
    } else if (p.mode === 'foot' || p.mode === 'swim') obstacles.push({ x: p.x, y: p.y, z: p.z, r: 0.6 });
    else if (p.mode === 'golf' && this.game.me) obstacles.push({ x: this.game.me.cart.x, z: this.game.me.cart.z, r: 1.8 });
    for (const c of this.systems.traffic.cars) movers.push(pedestrianMover(c));
    for (const u of this.vehicles.values()) {
      if (u === v) continue;
      // Vehicles the player has moved and left about (parked ones never sit in a lane).
      if (u.moved && !u.driver && u.kind !== 'heli' && Math.abs(u.x - fx) < 150 && Math.abs(u.z - fz) < 150) {
        const mover = pedestrianMover(u, VEHICLES[u.kind]);
        mover.empty = true; // left standing: drivers go round it (traffic.js _mayRound)
        obstacles.push(mover);
        movers.push(mover);
      }
      if ((authoritative || u.unsettled) && coastingVehicle(u)) idle.push(u); // everyone sees a riderless bike fall
    }
    this.systems.peds.appendCrossingObstacles(obstacles);
    this.trains?.appendContext(obstacles, movers); // train-roam.js: traffic waits at crossings in use
    for (const { vehicle } of this.systems.police.units) {
      const r = VEHICLES.police.length / 2;
      obstacles.push({ x: vehicle.x, z: vehicle.z, r });
      movers.push({ x: vehicle.x, z: vehicle.z, heading: vehicle.heading, speed: vehicle.speed, r });
    }
    const ctx = { obstacles, players, movers, idle, parked: authoritative ? this.vehicles : null };
    this.sightPlayers = players; // with everyone else once roam-net.js adds them below (sweepVehicles)
    if (authoritative) this.combatContext(ctx); // police steering and pedestrian threats are host inputs
    this.net?.context(ctx); // other players (roam-net.js)
    if (authoritative) this.ems?.context(ctx); // ems-system.js: ambulances and the cab, sirens that clear the road
    if (authoritative) this.blaze?.context?.(ctx); // fire-system.js: fire engines, sirens that clear the road
    if (authoritative) this.together?.race.context(ctx); // street-race.js: rivals, and horns that clear the road
    if (authoritative) this.streetEvents?.context(ctx); // a car the police are after
    return ctx;
  }

  // ---------- camera ----------

  updateMountedLook(fresh, dt) {
    const cam = this.cam;
    if (fresh || cam.fresh) {
      cam.mountYaw = 0;
      cam.mountPitch = 0;
      cam.idle = 1;
    } else if (cam.idle > 0.85) {
      const damping = Math.exp(-4.8 * dt);
      cam.mountYaw *= damping;
      cam.mountPitch *= damping;
    }
  }

  /** Add visual weight transfer to the rigid stance used by both cabin and exterior. */
  vehicleViewLean(vehicle) {
    return vehicle.kind !== 'heli' && vehicle.kind !== 'cart' && !VEHICLES[vehicle.kind].bike && !this.reducedMotion?.matches;
  }

  updateCockpitCamera(vehicle, mount, dt, reducedMotion) {
    const cam = this.cam;
    const lean = this.vehicleViewLean(vehicle);
    const pitch = vehicle.pitch + (lean ? this.driveLean.pitch : 0);
    const roll = vehicle.roll + (lean ? this.driveLean.roll : 0);
    const changed = !cam.cockpitActive || this.cockpit.vehicle !== vehicle;
    if (!this.cockpit.seat(vehicle, mount, pitch, roll, this.solidAt)) return false;
    this.updateMountedLook(changed, dt);
    if (!cam.cockpitActive) this.hud.setDriverView(true);
    cam.cockpitActive = true;
    cam.hoodActive = false;
    cam.fresh = false;
    cam.hideAvatar = true;
    cam.yaw = wrap(vehicle.heading + cam.mountYaw);
    this.cockpit.point(this.camera, cam.mountYaw, cam.mountPitch, reducedMotion);
    this.setRoamFov(cockpitFov(this.camera.aspect, vehicle.speed, reducedMotion));
    return true;
  }

  updateHoodCamera(vehicle, mount, dt, reducedMotion) {
    const cam = this.cam;
    const [side, height, anchor] = mount;
    const fore = anchor + 0.38;
    const c = Math.cos(vehicle.heading);
    const s = Math.sin(vehicle.heading);
    const x = vehicle.x + side * c - fore * s;
    const z = vehicle.z + side * s + fore * c;
    const pitch = reducedMotion ? 0 : clamp(vehicle.pitch, -0.26, 0.26);
    const rise = -Math.sin(pitch) * fore;
    const grade = this.world.heightAt(x, z, vehicle.y);
    const y = Math.max(grade + 0.68, vehicle.y + height + 0.18 + rise);
    if (this.solidAt(x, y, z)) return false;

    this.updateMountedLook(!cam.hoodActive, dt);
    cam.hoodActive = true;
    cam.fresh = false;
    cam.hideAvatar = false;
    cam.yaw = wrap(vehicle.heading + cam.mountYaw);
    const down = 0.095 + cam.mountPitch - pitch * 0.62;
    this.camera.position.set(x, y, z);
    this.camera.lookAt(x + Math.sin(cam.yaw) * 12, y - Math.tan(down) * 12, z - Math.cos(cam.yaw) * 12);
    this.setRoamFov(this.baseFov + (reducedMotion ? 0 : Math.min(6, Math.abs(vehicle.speed) * 0.19)));
    return true;
  }

  guardWeight() {
    const age = this.time - this.punchAt, block = this.loadout.weapon === 'fist' ? this.arms?.brawl.guardK ?? 0 : 0;
    return Math.max(block, clamp((this.time - (this.guardAt ?? this.time)) / .12, 0, 1) * clamp((1.35 - age) / .45, 0, 1));
  }

  updateCamera(dt) {
    if (this.local?.extras.launch.frame(dt)) return;
    if (this.local?.extras.tower.frame(dt)) return;
    if (this.flight?.chute?.camera(dt)) return; // parachute.js: a bail-out from river-air.js
    const p = this.player;
    const c = this.cam;
    if (p.mode === 'golf' && !c.cockpitActive) return;
    const kind = this.viewKind();
    const spec = CAM[kind];
    const reduced = this.reducedMotion?.matches;
    const mine = this.seatedIn();
    const preset = DRIVE_VIEWS[this.driveView];
    const bike = kind === 'vehicle' && !!VEHICLES[mine?.kind]?.bike;
    if (bike && preset.cockpit && rideCamera(this, mine, dt, reduced)) return; // bike-ride.js
    const eye = mine && kind === 'vehicle' && preset.cockpit && this.cockpitMounts[mine.kind];
    if (eye && this.updateCockpitCamera(mine, eye, dt, reduced)) return;
    if (c.cockpitActive) {
      this.cockpit.clear();
      this.hud.setDriverView(false);
      c.cockpitActive = false;
      c.fresh = true;
      this.camera.up.set(0, 1, 0);
    }
    if (p.mode === 'golf') return;
    const mount = kind === 'vehicle' && preset.hood && this.hoodMounts[mine?.kind];
    if (mount && this.updateHoodCamera(mine, mount, dt, reduced)) return;
    if (c.hoodActive) {
      c.hoodActive = false;
      c.fresh = true;
    }
    if (kind === 'interior' && this.inside.fray?.camera(dt)) return; // aiming indoors: over the shoulder (interior-fray.js)
    if (kind === 'interior' && this.inside.eyeLevel) {
      const a=this.avatar;
      c.hideAvatar=true;
      c.fresh=true;
      const step = !reduced && a.onGround && a.anim==='walk' ? .012*Math.sin(10*this.time) : 0;
      this.camera.position.set(a.x, a.y+1.615+step, a.z);
      this.camera.rotation.set(-this.inside.eyePitch, -c.yaw, 0, 'YXZ');
      this.setRoamFov(this.camera.aspect < 1 ? 78 : 67);
      return;
    }
    if (kind === 'foot' && this.arms?.scopeCamera()) return; // through a riflescope (combat-arms.js)
    const aligning = this.time < (c.alignUntil ?? 0) && c.idle > 0.35;
    if (aligning) c.pitch = lerp(c.pitch, spec.pitch, 1 - Math.exp(-9 * dt));
    let focus, road, onFoot;
    // Ground, buildings and any vehicle near the player except the one being driven.
    const boxes = [];
    for (const u of this.vehicles.values()) {
      if (u === mine || Math.abs(u.x - p.x) > 25 || Math.abs(u.z - p.z) > 25) continue;
      const s = VEHICLES[u.kind];
      boxes.push({ x: u.x, z: u.z, heading: u.heading, length: s.length, width: s.width, base: u.y, top: u.y + s.height });
    }
    for (const t of this.systems.traffic.cars) {
      if (Math.abs(t.x - p.x) > 25 || Math.abs(t.z - p.z) > 25) continue;
      const base = t.y ?? this.world.heightAt(t.x, t.z);
      boxes.push({ x: t.x, z: t.z, heading: t.heading, length: t.length, width: t.width, base, top: base + 1.9 });
    }
    const trunks = nearTrunks(this.world, p.x, p.z, 16, this._camTrunks ??= []); // camera-occluders.js
    let solid = boxes.length || trunks.length
      ? (x, y, z) => this.solidAt(x, y, z) || trunkHit(trunks, x, y, z) || boxes.some((b) => y >= b.base - 0.2 && y < b.top + 0.2 && core.distToBox(b, x, z) < 0.25)
      : this.solidAt;
    if (kind === 'vehicle' || kind === 'heli') {
      const v = mine;
      focus = [v.x, v.y + (bike ? 1.35 : spec.height), v.z];
      if (kind === 'vehicle') road = roadCamera(c, v, dt, reduced, aligning);
      else c.yaw = aligning ? wrap(c.yaw + wrap(v.heading - c.yaw) * (1 - Math.exp(-9 * dt)))
        : core.chaseYaw(c.yaw, v.heading, c.idle, dt, v.speed);
    } else if (kind === 'interior') {
      const a = this.avatar;
      const surface = a.swimming ? a.waterLevel : null;
      focus = [a.x, surface != null ? surface + 0.35 : a.y + spec.height, a.z];
      // The roofless cut-away lets the camera pass over walls and follow swimmers across the pool.
      solid = (x, y, z) => y < this.inside.env.floorAt(x, z) + 0.25;
    } else {
      const a = this.avatar;
      onFoot = footCamera(c, a, { height: p.mode === 'down' ? 0.4 : spec.height, want: this.zoom[kind], aiming: this.aiming, hip: this.hipAim > 0 && p.mode === 'foot', solid, dt }); // foot-moves.js
      focus = onFoot.focus;
      if (p.mode === 'down' && !this.chase?.frameDown?.(c, focus, dt)) c.pitch += (0.9 - c.pitch) * (1 - Math.exp(-1.5 * dt));
    }
    if (!road) c.roadId = null;
    // Aiming: an over-the-shoulder camera, close behind the right shoulder; the crosshair is its centre.
    const aim = this.aiming && kind === 'foot';
    const seatAim = this.aiming && kind === 'vehicle'; // drive-by: close, over the shooter's seat
    if (seatAim) {
      const seat = gunplay.seatPoint(this, this.myVehicle());
      focus = core.shoulderPoint(seat ? [seat[0], focus[1] + 0.45, seat[2]] : focus, c.yaw, 0.6);
    }
    const w = this.loadout?.weapon;
    const aimZoom = aim && w ? (w === 'sniper' || w === 'hunting' ? -14 : w === 'rifle' || w === 'compact' || w === 'rimfire' || w === 'smg' ? -10 : -7) : seatAim ? -5 : 0;
    const wide = (road?.wide ?? 0) + (kind === 'vehicle' && mine?.boosting ? 4 : 0) + (reduced ? 0 : kind === 'heli' ? Math.min(11, Math.abs(mine.speed) * 0.17) : onFoot?.wide ?? 0);
    this.setRoamFov(lerp(this.camera.fov, this.baseFov + wide + aimZoom, 1 - Math.exp(-(aim || seatAim ? 9 : 5) * dt)));
    let want = onFoot ? onFoot.want : seatAim ? Math.min(this.zoom[kind], 3.0) : this.zoom[kind];
    let orbitPitch = c.pitch;
    if (kind === 'vehicle') {
      const { tilt } = DRIVE_VIEWS[this.driveView];
      const blend = c.fresh || reduced ? 1 : 1 - Math.exp(-8 * dt);
      c.chaseDistance = lerp(c.chaseDistance ?? want, want, blend);
      c.chaseTilt = lerp(c.chaseTilt ?? tilt, tilt, blend);
      want = c.chaseDistance * (bike ? 0.6 : 1) + road.extension;
      orbitPitch = core.clampPitch(c.pitch + c.chaseTilt + road.tilt, -0.4, 1.35);
    } else if (kind === 'heli') orbitPitch = core.clampPitch(c.pitch + heliLook(mine, c, dt), -0.4, 1.35); // flight-camera.js: down at the landing spot
    else if (kind === 'interior') {
      const clear = interiorSightPitch(this.inside.layout, focus, c.yaw, c.pitch, want);
      // Clear the view immediately, then ease back to the player's selected angle.
      c.indoorPitch = c.fresh ? clear : Math.max(clear, (c.indoorPitch ?? clear) - 1.4*dt);
      orbitPitch = c.indoorPitch;
    }
    if (kind !== 'interior') {
      const ceiling = this.world.bridgeCeilingAt?.(focus[0], focus[2], focus[1]);
      if (ceiling != null) {
        orbitPitch = Math.min(orbitPitch, Math.asin(clamp((ceiling - focus[1] - .33) / want, 0, 1)));
      }
    }
    // Frame both actors a little off-axis for close encounters. Keep input
    // yaw independent, and sweep both the moving pivot and the camera arm.
    const framing = p.mode === 'foot' && !aim && this.loadout.weapon === 'fist' && !reduced && !this.combatBlock;
    const blend = framing ? this.guardWeight() : 0;
    c.spar = framing ? lerp(c.spar ?? 0, blend, 1 - Math.exp(-11 * dt)) : 0;
    if (c.spar > .002) {
      const shift = [Math.sin(c.yaw) * .57, -.43, -Math.cos(c.yaw) * .57];
      const max = Math.hypot(...shift);
      const clear = core.cameraDistance(focus, shift, solid, { min: 0, margin: .16 });
      focus = focus.map((x, i) => x + shift[i] * c.spar * clear / max);
      want = lerp(want, Math.min(want, 3.05), c.spar);
    }
    const off = core.orbitOffset(c.yaw - .49 * c.spar, orbitPitch, want);
    const d = core.cameraDistance(focus, off, solid);
    settleArm(c, d, want, this.time, dt); // in at once, held a moment, then out (camera-occluders.js)
    // When a wall pushes the camera against the avatar, keep the sightline clear.
    c.hideAvatar = (kind === 'foot' || kind === 'interior') && p.mode !== 'down'
      && c.dist < (c.hideAvatar ? 1.35 : 1.1);
    c.fresh = false;
    const k = c.dist / want;
    this.camera.position.set(focus[0] + off[0] * k, focus[1] + off[1] * k, focus[2] + off[2] * k);
    let [x, y, z] = focus;
    const lead = Math.max(-c.dist * .31, road?.lead ?? 0);
    if (Math.abs(lead) > .1) {
      const dx = Math.sin(mine.heading) * lead;
      const dz = -Math.cos(mine.heading) * lead;
      const clear = core.cameraDistance(focus, [dx, 0, dz], solid, { min: 0, margin: 0.25 });
      x += dx * clear / Math.abs(lead);
      z += dz * clear / Math.abs(lead);
    }
    this.camera.lookAt(x, y, z);
    if (kind === 'heli') heliLean(this.camera, mine, c, dt, reduced);
  }

  setRoamFov(fov) {
    if (Math.abs(this.camera.fov - fov) < 0.02) return;
    this.camera.fov = fov;
    this.camera.updateProjectionMatrix();
    this.setPixelScale();
  }

  // ---------- drawing ----------

  updateCityAudio(vehicle, live) {
    const sound = this.game.sound;
    const p = this.player;
    const outdoors = live && (p.mode === 'foot' || p.mode === 'vehicle' || p.mode === 'swim');
    const driving = outdoors && p.mode === 'vehicle' && vehicle != null;
    this.town?.driveAudio(vehicle, driving);
    if (!sound || sound.enabled === false || sound.ctx === null) return;
    const cover = p.mode === 'interior' ? 0.94 : driving && !VEHICLES[vehicle.kind]?.openCabin ? 0.61 : 0;
    sound.rain?.(live ? this.visibleWeather?.rain ?? 0 : 0, cover);
    if (driving) {
      const surface = this.world.streetSurfaceAt?.(vehicle.x, vehicle.z) ?? this.world.surfaceAt(vehicle.x, vehicle.z);
      const braking = vehicle.kind !== 'heli' && this.driveBraking;
      const wetness = this.systems.weather?.wetness ?? 0;
      if (wetness > 0) sound.drive?.(vehicle, this.driveLoad, surface, braking, !!this.cam.cockpitActive, wetness);
      else if (this.cam.cockpitActive) sound.drive?.(vehicle, this.driveLoad, surface, braking, true);
      else sound.drive?.(vehicle, this.driveLoad, surface, braking);
    } else sound.drive?.(null);

    if (!sound.street) return;
    if (!outdoors) {
      sound.street(null);
      sound.around?.(live ? sceneOf(this) : null); // a room, with the town through its walls, or the golf course
      return;
    }
    const heading = vehicle?.heading ?? p.heading;
    const forward = vehicle?.speed ?? 0;
    const side = vehicle?.lat ?? 0;
    const vx = vehicle?.vx ?? (vehicle ? Math.sin(heading) * forward + Math.cos(heading) * side : this.avatar.vx);
    const vz = vehicle?.vz ?? (vehicle ? -Math.cos(heading) * forward + Math.sin(heading) * side : this.avatar.vz);
    const ear = this.cam.cockpitActive ? this.camera.position : null;
    const listener = {
      ...(this.systems.peds ? { walkers: this.systems.peds.peds, isWoman } : {}),
      x: ear?.x ?? p.x, y: ear?.y ?? p.y + (driving ? 0.7 : 1.55), z: ear?.z ?? p.z, yaw: this.cam.yaw, vx, vz,
      groundY: this.world.heightAt(p.x, p.z), cabin: driving && !VEHICLES[vehicle.kind]?.openCabin,
      weather: this.visibleWeather, world: this.world, // the town's birds, insects and bells (ambient-audio.js)
      swim: p.mode === 'swim', fall: this.flight?.chute?.c, // strokes, and the wind of a parachute jump (audio.js)
    };
    if (driving) sound.signals?.(this.indicators?.side, signalLit(this.time)); // the relay ticks with the lamps
    const budget = this.tier === 'low' ? 2 : this.tier === 'high' ? 4 : 3;
    sound.street(listener, this.systems.traffic.cars, this.chase ? [] : this.systems.police.units, budget);
    for (const e of this.systems.trafficEvents ?? []) if (e.type === 'horn') sound.horn?.(e, listener, e.brief);
  }

  playFootfall(side, live, indoors = false) {
    const a = this.avatar;
    if (!live || !(side >= 0) || !a.onGround || a.swimming || !this.game.sound?.footfall) return;
    const surface = indoors ? SURFACE.BUILDING
      : this.world.streetSurfaceAt?.(a.x, a.z) ?? this.world.surfaceAt(a.x, a.z);
    this.game.sound.footfall(surface, Math.hypot(a.vx, a.vz), side);
  }

  updateWeatherView(dt, vehicle) {
    const { mode } = this.player;
    const sky = mode==='golf'?'auto':this.sky;
    const weather = blendStreetWeather(this.visibleWeather, localForecast(this.systems.sampleWeather(),sky), dt);
    // The town has one sky, the forecast's or the chosen one (Kyle, 27 Dec 2026: "just make it really nice weather"). The
    // cloud banks of the photographs (outdoor-weather.js) stay with the picture comparisons in dev-world.js.
    weather.manualSky = true;
    weather.morning = sky === 'dawn' || (sky === 'auto' && weather.time % DAY_CYCLE > DAY_CYCLE / 2);
    weather.snow = mode === 'golf' ? 0 : (this.roadSnow ?? 0);
    this.particles?.update(dt,mode!=='interior' && mode!=='golf');
    this.view.setWeather?.(weather, mode === 'golf', this.camera.position);
    this.cockpit.setCloud(weather.cloud, weather.night);
    if (!this.weatherEffects && (weather.rain > 0.02 || weather.wetness > 0.1)) {
      this.weatherEffects = new StreetWeatherEffects(this.scene, this.tier, this.world, this.view.textures?.weatherUniforms, this.vviews.effects);
    }
    if (!this.weatherEffects) return;
    Object.assign(this.weatherFrame, weather);
    this.weatherFrame.time = this.time;
    this.weatherFrame.cars = this.systems.traffic.cars;
    this.weatherFrame.vehicle = vehicle;
    this.weatherFrame.sheltered = mode === 'interior';
    this.weatherFrame.reducedMotion = this.reducedMotion?.matches;
    this.weatherEffects.update(this.weatherFrame);
  }

  updateHeadlights(vehicle, strength, sheltered) {
    const traffic = this.headlightTraffic;
    traffic.length = 0;
    if (strength > 0 && !sheltered) {
      for (const car of this.systems.traffic.cars) traffic.push(car);
      for (const other of this.vehicles.values()) if (other !== vehicle && other.driver) traffic.push(other);
    }
    this.view.headlights?.update({
      camera: this.camera, vehicle, traffic, responders: this.systems.police.units,
      strength, highBeam: this.highBeams, sheltered, tier: this.weatherFrame.graphicsRung >= 2 ? 'low' : this.tier,
    });
  }

  render(dt) {
    if (this.arrival?.building) return; // the screen is dark, or about to be
    this.feel.frame(dt); // camera-feel.js: this frame's focus and film grain, in every view
    if (this.flight?.active) return this.flight.render(dt);
    if (this.boat?.active) return this.boat.render(dt);
    if (this.town?.atlas?.active) {
      this.inside?.night?.silence();
      this.town.atlas.tick();
      this.updateCityAudio(this.seatedIn(), false);
      return;
    }
    const p = this.player;
    const inside = p.mode === 'interior' && this.inside;
    this.updateCamera(dt);
    this.postcards?.camera();
    if (this.local?.crime.render(dt)) return;
    this.trains?.camera(dt); // train-roam.js: cab camera, then trains, crossing lights and train sounds
    this.phone?.frame(dt); // phone-system.js: status, timers, camera-app viewpoint
    this.feel.turn(); // camera-feel.js: the ground shaking under a passing train or a low aircraft
    const age = this.time - this.impactAt;
    if (this.crashKick && p.mode === 'vehicle' && age < .55 && !this.reducedMotion?.matches) {
      const scale = this.crashKick.strength * Math.exp(-8.5 * age);
      this.camera.rotateX(.056 * scale * Math.sin(32 * age));
      this.camera.rotateZ(.065 * scale * this.crashKick.side * Math.sin(26 * age));
    }
    this.drivePlay.frame(dt);
    const v = this.seatedIn();
    this.updateWeatherView(dt, v);
    if (this.houseFire && !this.houseFire.update()) this.houseFire = null;
    const lampStrength = automaticHeadlights(this.visibleWeather);
    this.updateHeadlights(v, lampStrength, p.mode === 'interior');
    const [fx, fz] = p.mode === 'golf' ? [this.camera.position.x, this.camera.position.z] : this.focusXZ();
    if (!inside) {
      this.view.update(fx, fz, dt);
      this.view.trafficSignals?.update(this.systems.traffic, fx, fz);
    }
    const jobVisible = p.mode !== 'golf' && p.mode !== 'interior';
    const circuit = jobVisible && p.mode !== 'down' ? this.circuitObjective() : null;
    const streetJob = jobVisible ? this.streetJobs?.objective() : null;
    const mainJob = streetJob?.active || streetJob?.result ? streetJob : circuit ?? this.town?.objective() ?? streetJob;
    const help = jobVisible && (!mainJob || mainJob.personalRoute) ? this.roadside?.objective() : null;
    const first = !mainJob && jobVisible ? this.firstTeeObjective() : null;
    const atBoard = first && !this.teeFavor.unlocked && first.distance < 10 && this.target?.kind !== 'roadside';
    const event = jobVisible ? this.streetEvents?.objective() : null;
    const job = event && (event.active || event.result || !mainJob) ? event
      : help && ((!mainJob && !atBoard) || help.active || help.result) ? help : mainJob ?? first;
    this.updateHud(dt, job);
    const a = this.avatar;
    const look = this.cityLook;
    const live = !this.paused && !this.hud.overlayOpen && !this.homeAccountOpen && !document.hidden;
    this.updateCityAudio(v, live);
    if (inside) {
      const ip = this.interiorPeople;
      inside.night?.frame(this,dt,live);
      ip.begin(this.time, this.camera.position, { tier: this.tier, reducedMotion: this.reducedMotion?.matches });
      const portrait = inside.portrait && inside.layout.seasons;
      const held = !this.loadout.holstered && this.loadout.weapon !== 'fist' && !a.swimming && !portrait && !inside.night?.dancing ? this.loadout.weapon : null;
      const stride = ip.add({ ...this.wardrobe, id: 'local-avatar', ringPose: this.arms ? this.arms.ringPose(this.phone?.ringPose) : this.phone?.ringPose, hidden: this.cam.hideAvatar, x: a.x, y: a.swimming ? a.waterLevel ?? a.y : a.y,
        z: a.z, heading: a.heading, anim: a.anim, t: this.time, look, floorAt: inside.env.floorAt, blocked: inside.env.blocked, skate: inside.rink?.playerPose(), body: a, hurt: this.hitEffects?.hurtOf(this.player),
        weapon: held, finish: held ? edition(this.collection.selected[held])[2] : null, pitch: this.combatFx?.gunKick ?? 0,
        reloadProgress: held ? cmb.reloadProgress(this.loadout) : 0, gun: held ? this.arms?.gunState() : null,
        guard: !held && this.loadout.weapon === 'fist' ? this.guardWeight() : 0, leftHand: this.leftHand, aiming: this.aiming || this.hipAim > 0,
        punch: !held ? this.arms?.brawl.punch() ?? 1 : 1, blow: this.arms?.brawl.blow,
        ...(inside.night?.dancing ? { hidden:false, x:0, z:3.65, heading:Math.PI, anim:'dance',
          danceBeat:this.reducedMotion?.matches ? 0 : inside.night.beat } : {}),
        ...(portrait ? { x:portrait.nook[0]-1.38, z:portrait.nook[1], y:0, anim:'idle', heading:-Math.PI/2, hidden:false } : {}) });
      this.phone?.placeHand(ip, this.interiorScene); // phone-system.js: handset in the avatar's hand
      if (!inside.rink?.skating) this.playFootfall(stride, live, true);
      inside.rink?.draw(ip, this.cam.hideAvatar ? null : a, live ? dt : 0, this.reducedMotion?.matches);
      if (inside.ceiling) inside.ceiling.visible = this.camera.position.y < inside.layout.height - .35;
      const contact = this.town?.tapeView.contact(inside);
      if (contact) ip.add(contact);
      if (inside.visitorLayout !== inside.layout) {
        inside.visitors = inside.night ? null : shopVisitors(inside);
        inside.visitorLayout = inside.layout;
      }
      inside.visitors?.draw(ip, a, contact, live ? dt : 0, this.reducedMotion?.matches);
      (inside.fray ??= createFray(this, inside)).frame(dt, live); // indoor gunfights and reactions (interior-fray.js)
      ip.end();
      this.waterFx.update();
      gunplay.frameGunfire(this, inside);
      if (this.interiorWarmup?.show(inside.group) === false) return; // its programs are linking: the street stays on screen meanwhile
      if (this.interiorWarmup?.door) this.interiorWarmup.opening(); // the lift's next floor
      this.lighting?.hide();
      if (portrait) printPortrait(this, this.camera);
      this.renderer.render(this.interiorScene, this.camera);
      return;
    }
    this.interiorWarmup?.near(this.player.x, this.player.z, this.doors, v?.speed);
    this.circuitView?.update(jobVisible ? this.circuit.gate : null, this.circuit.next, this.circuit.plan, p);
    this.circuitView?.updateGhost(jobVisible ? this.circuit.ghost() : null, p, this.circuit.plan.colour);
    const atCheckIn = this.target?.kind === 'mission' && this.target.id === 'brief' && job === first;
    const teeMarker = atCheckIn || this.postcards?.lens || circuit || this.streetJobs?.active || job === help || !job?.pos ? null : job;
    this.teeView?.update(this.teeFavor, teeMarker, this.time, { visible: jobVisible, driving: p.mode === 'vehicle', reducedMotion: this.reducedMotion?.matches });
    // People.
    const people = this.people;
    this.contacts.begin(fx, fz);
    const inView = this.cam.cockpitActive ? this.inView.off() : this.inView.set(this.camera, this.visibleWeather); // view-cull.js; a car's mirrors look back
    if (p.mode === 'golf') for (const golfer of this.game.players.values()) this.contacts.vehicle(golfer.cart, VEHICLES.cart);
    people.begin(this.time, this.camera.position, { tier: this.tier, rain: this.visibleWeather?.rain, reducedMotion: this.reducedMotion?.matches, view: inView });
    if (p.mode === 'golf') for (const g of this.game.players.values()) g.golfer.person(people, g === this.game.me ? { ...this.wardrobe, id: 'local-avatar', look } : null); // golfer.js
    const motion = this.seatMotion && this.seatMotion.until > this.time ? this.seatMotion : null;
    const boarding = motion && motion.out === (p.mode === 'foot') ? boardingPose(motion, this.time, a) : null; // vehicle-boarding.js
    if (p.mode === 'foot' || p.mode === 'swim' || p.mode === 'down') {
      const drawn = p.mode === 'foot' && !this.loadout.holstered && this.loadout.weapon !== 'fist' ? this.loadout.weapon : null;
      const reloadProgress = drawn ? cmb.reloadProgress(this.loadout) : 0;
      const steppingOut = p.mode === 'foot' && !!boarding;
      const stride = people.add({ ...this.wardrobe, id: 'local-avatar', ringPose: this.arms ? this.arms.ringPose(this.phone?.ringPose) : this.phone?.ringPose, hidden: this.cam.hideAvatar, greeting: this.neighbor.weight(), x: a.x,
        guard: p.mode === 'foot' && !drawn ? this.guardWeight() : 0, leftHand: this.leftHand, aiming: this.aiming || this.hipAim > 0,
        punch: p.mode === 'foot' && !drawn ? this.arms?.brawl.punch() ?? 1 : 1, blow: this.arms?.brawl.blow,
        y: p.mode === 'swim' ? a.waterLevel ?? a.y : a.y, z: a.z, heading: a.heading,
        anim: p.mode === 'down' ? (this.busted ? this.chase?.arrestAnim() ?? 'idle' : 'down') : a.anim,
        floorAt: p.mode === 'foot' || p.mode === 'down' ? (this.footEnv ?? this.env).floorAt : null, blocked: (this.footEnv ?? this.env).blocked,
        vx: this.hurtMotion?.vx, vz: this.hurtMotion?.vz, staticPose: this.reducedMotion?.matches, body: a,
        hit: gunplay.hitFor(this.pedHits, 'local-avatar', this.time), hurt: this.hitEffects?.hurtOf(this.player),
        t: this.time, look, weapon: drawn, finish: drawn ? edition(this.collection.selected[drawn])[2] : null, reloadProgress, gun: drawn ? this.arms?.gunState() : null,
        pitch: -this.cam.pitch * (this.gunUp ?? 0) + (this.combatFx?.gunKick ?? 0), ...(steppingOut ? boarding : this.together?.mine()), ...this.carTheft?.avatarPose() });
      this.phone?.placeHand(people, this.scene); // phone-system.js: handset in the avatar's hand
      if (!steppingOut && p.mode === 'foot' && !a.slide && !a.dodge) this.playFootfall(stride, live);
    } else if (v && !this.cam.cockpitActive && boarding) {
      people.add({ ...this.wardrobe, id: 'local-avatar', t: this.time, look, ...boarding });
    } else if (v && p.seat > 0) {
      this.together.ride.drawMe(people, v, look, this.wardrobe);
    } else if (v && !this.cam.cockpitActive && VEHICLES[v.kind]?.bike) {
      people.add({ ...this.wardrobe, id: 'local-avatar', t: this.time, look, noHead: this.cam.hoodActive, ...onBike(v, 0, this.time) });
    } else if (v && !this.cam.cockpitActive && VEHICLES[v.kind]?.openCabin) {
      const [sx, sy, sz] = this.seatOffsets[v.kind][0];
      const cs = Math.cos(v.heading);
      const sn = Math.sin(v.heading);
      people.add({ ...this.wardrobe, id: 'local-avatar', x: v.x + sx * cs - sz * sn, y: v.y + sy, z: v.z + sx * sn + sz * cs, heading: v.heading, anim: 'sit', lowSeat: lowSeat(v.kind), t: this.time, look });
    }
    if (jobVisible && this.teePlan) {
      const [x, z] = this.teePlan.board;
      if (Math.hypot(x - fx, z - fz) < 120) {
        people.add({ x, y: this.world.heightAt(x, z), z, heading: Math.atan2(p.x - x, z - p.z), anim: 'idle', t: this.time, look: CORA_LOOK });
      }
    }
    if (p.mode !== 'interior') {
      const courtesy = this.courtesy ??= new CrossingCourtesy();
      courtesy.begin(this.time, v, v && VEHICLES[v.kind].length, this.systems.traffic.cars);
      for (const q of this.systems.peds.peds) {
        const air = this.flung?.get(q.id);
        let lift = 0;
        if (air) {
          const t = this.time - air.t, step = Math.max(0, this.time - air.at);
          air.at = this.time;
          lift = air.up * t - 4.9 * t * t;
          if (lift <= 0 && t > 0) { lift = 0; this.flung.delete(q.id); }
          else { q.x += air.vx * step; q.z += air.vz * step; q.y = this.world.heightAt(q.x, q.z); }
        }
        if (q.state === 'gone' || Math.abs(q.x - fx) > 120 || Math.abs(q.z - fz) > 120) continue;
        const d2 = (q.x - fx) * (q.x - fx) + (q.z - fz) * (q.z - fz);
        const thanks = !air && !people.still && d2 < 36*36 && courtesy.sample(q, this.systems.peds._ww);
        people.add({ id: q.id, civilian: true, thanks, glance: thanks?.glance ?? q.glance, greeting: Math.max(q.greeting || 0, this.neighbor.weight(q)), x: q.x, y: (Number.isFinite(q.y) ? q.y : this.world.heightAt(q.x, q.z)) + lift, z: q.z, heading: q.heading,
          vx: q._vx, vz: q._vz, rise: !q._hard && q.state === 'down' ? 1 - q.downFor / .94 : 0, body: q._body, blocked: this.env.blocked, // body: thrown (human-body.js)
          stagger: 1 - q._timer / STAGGER_SECONDS, floorAt: !air && (q.state === 'down' || (q.state === 'walk' && d2 < 100)) ? this.env.floorAt : null,
          staticPose: d2 > 2025, chatRemaining: q._timer,
          anim: pedestrianAnimation(q), t: this.time + q.id * 0.37, look: pedestrianLook(q), hit: gunplay.hitFor(this.pedHits, q.id, this.time), hurt: this.hitEffects?.hurtOf(q) });
      }
      // Police officers on foot around stopped cruisers (npc-officers.js).
      const units = this.systems.police.units;
      const crews = this.policeCrews ??= new PoliceCrews(this.world, VEHICLES.police);
      crews.seen ??= (x, z) => inSight([{ x: this.camera.position.x, z: this.camera.position.z, view: this.cam.yaw }], x, z); // officers left behind get back in out of view
      for (const o of crews.update(this.time, units, units.length ? [this.policeSuspect(), ...this.remoteSuspects] : [])) { o.hit = gunplay.hitFor(this.pedHits, o.id, this.time); people.add(o); }
      // Traffic drivers out of their cars after a crash or a carjacking (traffic-drivers.js).
      for (const d of this.systems.traffic.walkers) {
        if (Math.abs(d.x - fx) > 160 || Math.abs(d.z - fz) > 160) continue;
        people.add({ id: d.id, x: d.x, y: this.world.heightAt(d.x, d.z), z: d.z, heading: d.heading, anim: d.anim, t: this.time, look: d.look });
      }
    }
    this.streetJobs?.render(people, fx, fz, jobVisible, v);
    this.roadside?.render(people, fx, fz, jobVisible);
    this.streetEvents?.render(people, fx, fz, jobVisible);
    drawRiders(this, people, fx, fz);
    this.emit('draw-people', people); // other players (roam-net.js)
    gunplay.drawDrops(this, people);
    people.end();
    // Vehicles.
    const vv = this.vviews;
    const tower = this.local?.extras?.tower;
    vv.dust?.weather(this.time, this.systems.weather.wetness, this.roadSnow);
    vv.begin(this.camera.position, this.camera.quaternion, tower?.open ? tower.previewId : v?.id, inView);
    this.parkedFleet?.update(fx, fz);
    this.parkedFleet?.show(inView);
    if (p.mode !== 'interior') {
      const own = this.myVehicle(); // signals, brakes and lights are the driver's: a rider's car is another player's
      for (const u of this.vehicles.values()) {
        if (Math.abs(u.x - fx) > 360 || Math.abs(u.z - fz) > 360) continue;
        const lean = u === own && this.vehicleViewLean(u);
        vv.add({ kind: u.kind, x: u.x, y: u.y, z: u.z, heading: u.heading,
          occupied: !!u.driver && !stillOutside(this.seatMotion, u.id, this.time), doorOpen: boardingDoor(this.seatMotion, u.id, this.time), driverLook: u === own ? look : this.net?.remote.get(u.driver)?.look,
          signal: u.wrecked && u.kind !== 'heli' && u.kind !== 'cart' ? 2
            : u === own ? this.indicators.side : u.remote ? u.remoteSignal : 0,
          driveLoad: u === own ? this.driveLoad : undefined,
          pitch: u.pitch + (lean ? this.driveLean.pitch : 0), roll: u.roll + (lean ? this.driveLean.roll : 0), steer: u.steer, speed: u.speed,
          wheelPitch: u.pitch - (u.impactMotion?.pitch ?? 0), wheelRoll: u.roll - (u.impactMotion?.roll ?? 0),
          colour: u.colour, trimId: u.trimId, variant: u.variant, deflation: u.deflation, rimScrape: u.rimScrape, rideDrop: u.rideDrop, rig: u, damageZone: u.damageZone, lastHit: u.lastHit, glassBroken: u.glassBroken, health: u.health, maxHealth: VEHICLES[u.kind].health, wrecked: u.wrecked, burning: u.burning, burnt: u.burnt, rotor: u.rotor,
          braking: u === own ? this.driveBraking : undefined, cockpit: u === own && this.cam.cockpitActive,
          handbrake: u === own && this.driveHandbrake, boosting: u === own && !!u.boosting,
          lights: u.kind !== 'heli' && ((!!u.driver && lampStrength > 0) || (u === own && this.highBeams)), id: u.id });
      }
      for (const c of this.systems.traffic.cars) {
        if (Math.abs(c.x - fx) > 360 || Math.abs(c.z - fz) > 360) continue;
        vv.add({ kind: c.kind, x: c.x, y: c.y ?? this.world.heightAt(c.x, c.z), z: c.z, heading: c.heading, speed: c.speed,
          occupied: !c.driver && !c.abandoned,
          signal: c.indicator ?? trafficSignalSide(c,this.systems.traffic),
          braking: c.braking, lights: lampStrength > 0 || c.flashing, colour: c.color, id: `traffic:${c.id}`, length: c.length,
          damageZone: c.damageZone, lastHit: c.lastHit, glassBroken: c.glassBroken, deflation: c.deflation, health: c.health, maxHealth: c.maxHealth, wrecked: c.wrecked, ...trafficRide(this, c) });
      }
      for (const u of this.systems.police.units) {
        const pv = u.vehicle;
        if (Math.abs(pv.x - fx) > 360 || Math.abs(pv.z - fz) > 360) continue;
        vv.add({ kind: pv.kind ?? 'police', colour: this.chase?.unitColour(u.id), x: pv.x, y: pv.y, z: pv.z, heading: pv.heading, pitch: pv.pitch, roll: pv.roll, steer: pv.steer, speed: pv.speed,
          occupied: this.policeCrews.crews.get(u.id)?.officers[0]?.state === 'seated',
          wheelPitch: pv.pitch - (pv.impactMotion?.pitch ?? 0), wheelRoll: pv.roll - (pv.impactMotion?.roll ?? 0),
          deflation: pv.deflation, rimScrape: pv.rimScrape, rideDrop: pv.rideDrop, damageZone: pv.damageZone, lastHit: pv.lastHit, glassBroken: pv.glassBroken, health: pv.health, maxHealth: VEHICLES[pv.kind ?? 'police'].health, wrecked: pv.wrecked, burning: pv.burning, burnt: pv.burnt, siren: u.siren, lights: true, id: u.id });
      }
      this.chase?.drawVehicles(vv); // the helicopter
    }
    vv.end(this.time);
    this.contacts.end();
    this.tireTrails.update(this.time, this.roadSnow);
    this.renderCombat();
    this.blaze?.render(dt);
    const r = this.renderer;
    if (this.cam.cockpitActive) {
      const sound = this.game.sound;
      const reverse = v.speed < -0.30 || (Math.abs(v.speed) < 0.20 && this.driveLoad < -0.12);
      const gear = reverse ? 'R' : sound?.enabled && sound.roadSound?.vehicle === v ? sound.roadSound.gear + 1 : null;
      // linear-frame.js: into a linear target, so the city keeps the programs it was prepared with
      drawOwn(r, this.lighting, () => this.cockpit.render(r, this.scene, this.camera, {
        time: this.time, throttle: this.driveLoad, braking: this.driveBraking, gear, live,
        signal: this.indicators.side, handbrake: this.driveHandbrake,
        rain: this.visibleWeather.rain, reducedMotion: this.weatherFrame.reducedMotion,
        night: this.visibleWeather.night, headlights: lampStrength > 0 || this.highBeams, highBeams: this.highBeams, look: this.cityLook,
      }));
    } else {
      // linear-frame.js: rung 2 and up keep the pipeline's programs instead of drawing straight to the canvas
      drawFrame(r, this.lighting, this.scene, this.camera, this.visibleWeather, this.weatherFrame.graphicsRung);
    }
    this.postcards?.finishFrame();
  }

  /**
   * Height in pixels of what the city is drawn into, for effects that size themselves in pixels. The pipeline may draw it
   * smaller than the canvas (city-lighting.js); the driver's-eye view and rung 2 draw at the canvas's own size.
   */
  get drawnHeight() {
    const own = this.cam?.cockpitActive || (this.weatherFrame?.graphicsRung ?? 0) >= 2;
    return (this.renderer?.domElement?.height || innerHeight) * (own ? 1 : this.lighting?.scale ?? 1);
  }

  setPixelScale() {
    this.lighting?.ease?.(this.weatherFrame.graphicsRung); // city.js calls this when the rung changes
    easeWater(this.weatherFrame.graphicsRung);
    const h = this.drawnHeight;
    this.vviews.setPixelScale(h / (2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov) / 2)));
  }

  updateHud(dt, job) {
    const p = this.player;
    const hud = this.hud;
    if (p.mode === 'golf') return;
    const showJob = !this.paused && !hud.overlayOpen && !this.homeAccountOpen && job && (job.active || job.result || job.distance < 65);
    hud.setJob(showJob ? job : null);
    hud.frameGuide?.(showJob && this.postcards?.lens, job?.meter?.key === 'Framing');
    const v = this.seatedIn();
    const exitHint = p.seat > 0 && v?.kind !== 'heli' ? '' : this.vehicleExitHint(v); // a rider may get out of a moving car
    const staged = v?.launchCharge > .2 && Math.abs(v.speed) < .25;
    const free = !this.paused && !hud.overlayOpen && !this.socialOpen;
    const tip = free && p.mode==='foot' && this.neighbor.tip;
    const prompt = !free || (exitHint && v?.kind !== 'heli') ? '' : exitHint ||
      (staged ? 'Release handbrake to launch' : core.promptLine(this.target, this.device));
    hud.setPrompt(prompt);
    hud.offerGreeting?.(free && !tip && p.mode==='foot' && this.neighbor.available, this.device);
    hud.showConversation?.(tip,this.device,this.neighbor.available);
    hud.setHealth(p.health);
    const condition = v ? Math.round(v.health / VEHICLES[v.kind].health * 100) : 100;
    const altitude = v?.kind === 'heli' ? ` · ${Math.round((v.y - this.world.heightAt(v.x, v.z)) * 3.281)} ft` : '';
    const wet = v && v.kind !== 'heli' && this.roadSnow > .15 ? ' · Snow' : v && v.kind !== 'heli' && this.systems.weather.wetness > 0.22 ? ' · Wet' : '';
    const pedals = !!v && !!VEHICLES[v.kind].pedals; // no gears shown, no lamps to switch, and the turbo is a sprint
    const gear = v && v.kind !== 'heli' && v.kind !== 'cart' && !pedals ? gearLabel(v.driveGear) : '';
    const turbo = v && (v.boosting || (v.boost != null && v.boost < 0.99)) ? ` · ${v.boosting ? (pedals ? 'Sprint ' : 'TURBO ') : pedals ? 'Legs ' : 'Boost '}${Math.round((v.boost ?? 1) * 100)}%` : '';
    hud.setSpeed(v ? (v.wrecked ? 'Wrecked' : `${core.speedText(v.speed)}${gear ? ` · ${gear}` : ''}${turbo}${altitude}${wet}${condition < 100 ? ` · ${condition}%` : ''}`) : '');
    const driving = v && v.kind !== 'heli' && v.kind !== 'cart';
    hud.showInstruments?.(driving && !(p.seat > 0) ? v : null, condition, wet.slice(3), v?.wrecked ? 2 : this.indicators.side, v ? null : this.stamina);
    hud.setDrift?.(v && !(p.seat > 0) && v.kind !== 'heli' && v.kind !== 'cart' && !v.wrecked ? this.drivePlay.view() : null);
    const highBeams = v && !(p.seat > 0) && v.kind !== 'heli' && !pedals && !v.wrecked ? this.highBeams : null;
    hud.setHighBeams(highBeams);
    hud.setFade(this.arrival?.dark ? 1 : p.mode === 'down' ? p.fade * 0.85 : 0);
    // Under a parachute parachute.js sets the buttons; a helicopter in the air has no way out to offer.
    if (!this.flight?.chute?.active) this.touch?.setMode(p.seat > 0 && v?.driver ? 'rider' : p.mode, this.paused || hud.overlayOpen || (exitHint && v.kind === 'heli') ? null : exitHint ? 'Exit' : this.target?.prompt || null,
      v?.kind ?? null, highBeams, { turbo: !!driving && !v.wrecked && !VEHICLES[v.kind].tracked, leans: !!driving && VEHICLES[v.kind].wheelie > 0.3, test: !!driving && !!v.id?.startsWith('exotic:') });
    this.updateCombatHud();
    this.mapClock -= dt;
    if (this.mapClock <= 0) {
      this.mapClock = 0.1;
      const heading = v ? v.heading : p.heading;
      const radius = v ? Math.min(420, 170 + Math.abs(v.speed) * 6 + (v.kind === 'heli' ? 120 : 0)) : 150;
      hud.drawMap(p.x, p.z, heading, this.cam.yaw, radius, job, this.net?.mapPeers(), p.mode !== 'interior' && v?.kind !== 'heli');
    }
  }

  // ---------- scripted control (window.__golf.roam) ----------

  /**
   * Run the simulation for `seconds` in 1/30 s steps with a fixed intent, then draw one frame.
   * Buttons that act once and look/zoom apply on the first step only.
   * @param {number} seconds
   * @param {Partial<ReturnType<typeof core.neutralIntent>>} [patch] e.g. {forward: 1, run: true}
   */
  advance(seconds, patch = {}) {
    const dt = 1 / 30;
    const n = Math.max(1, Math.round(seconds / dt));
    const t0 = performance.now();
    let sim = 0;
    for (let k = 0; k < n; k++) {
      const i = { ...core.neutralIntent(), ...patch };
      if (k > 0) Object.assign(i, { jump: false, camera: false, beams: false, interact: false, greet: false, anotherTip:false, signal:0, pause: false, lookX: 0, lookY: 0, zoom: 0, firePressed: false, reload: false, weaponNext: 0, weaponSlot: 0 });
      const s0 = performance.now();
      this.step(dt, i);
      sim += performance.now() - s0;
      this.updateCamera(dt);
      const [fx, fz] = this.player.mode === 'golf' ? [this.camera.position.x, this.camera.position.z] : this.focusXZ();
      this.view.update(fx, fz, dt);
    }
    this.lastAdvanceMs = (performance.now() - t0) / n;
    this.simMs = sim / n;
    this.render(0);
    return this.state();
  }

  /** Move the player (or their vehicle) to [x, z] and wait for the world there to load. */
  async teleport(x, z, heading = this.player.heading) {
    const p = this.player;
    if (p.mode === 'golf') return false;
    this.town?.heist?.stop();
    if (this.circuit?.phase === 'running') this.stopCircuit('Time trial canceled after moving the vehicle.');
    else this.circuit?.sample(null);
    if (p.mode === 'down') this.respawnAt([x, z, heading], 'teleport');
    if (p.mode === 'interior') this.leaveInterior();
    if (p.seat > 0) this.exitVehicle(); // a rider goes alone; the car stays its driver's
    const v = this.myVehicle();
    if (v) {
      Object.assign(v, { x, z, heading, speed: 0, lat: 0 });
      if (v.kind === 'heli') Object.assign(v, { vx: 0, vy: 0, vz: 0, y: Math.max(v.y, this.world.heightAt(x, z)) });
      if (v.kind === 'heli') heliStep(v, { lift: 0 }, this.world, 1 / 60); else vehicleStep(v, {}, this.world, 1 / 60);
      p.x = v.x;
      p.z = v.z;
    } else {
      this.avatar = newAvatar([x, z], heading, this.env);
      this.syncFromAvatar();
      if (this.avatar.swimming && p.mode === 'foot') core.transition(p, 'swim');
      if (!this.avatar.swimming && p.mode === 'swim') core.transition(p, 'foot');
    }
    Object.assign(this.cam, { yaw: heading, fresh: true });
    await this.arrival.to(x, z);
    this.mapClock = 0;
    this.render(0);
    return this.state();
  }

  /** Nearest things to the player, for scripts: kind 'vehicle' (optionally a vehicle kind), 'traffic', 'door' (optionally a building kind). */
  find(kind, sub = null, enterableOnly = true) {
    const p = this.player;
    const d = (o) => Math.hypot(o.x - p.x, o.z - p.z);
    let list = [];
    if (kind === 'vehicle') list = [...this.vehicles.values()].filter((v) => !v.driver && !v.wrecked && (!sub || v.kind === sub)).map((v) => ({ id: v.id, kind: v.kind, x: v.x, z: v.z, heading: v.heading }));
    else if (kind === 'traffic') list = this.systems.traffic.cars.map((c) => ({ id: c.id, kind: c.kind, x: c.x, z: c.z, heading: c.heading, speed: c.speed }));
    else if (kind === 'door') {
      list = this.doors.filter((o) => (!sub || o.b.kind === sub) && (!enterableOnly || this.canEnter(o.b)))
        .map((o) => ({ id: o.b.id, kind: o.b.kind, x: o.x, z: o.z, heading: o.heading, allowed: o.allowed }));
    }
    list.sort((a, b) => d(a) - d(b));
    return list.slice(0, 5).map((o) => ({ ...o, distance: +d(o).toFixed(1) }));
  }

  stats() {
    return { stepMs: +this.perf.step.toFixed(2), renderMs: +this.perf.render.toFixed(2), advanceStepMs: +(this.lastAdvanceMs ?? 0).toFixed(2),
      ...this.view.stats?.(), calls: this.renderer.info.render.calls, triangles: this.renderer.info.render.triangles };
  }

  // ---------- state for the network layer and debugging ----------

  /** The local player in the plan's wire shape. */
  wire() {
    const golf = this.player.mode === 'golf';
    if (golf) this.syncGolfPosition();
    return core.wireState({
      signal: this.indicators?.side,
      ...this.player, armed: !golf && cmb.isArmed(this.loadout) && !!cmb.poseClass(this.loadout.weapon), // others draw a gun (roam-net.js); a bat or grenade shows as bare hands
      seat: golf ? golfStage(this.game.me?.mode) : this.player.seat,
    });
  }

  /** The local player's vehicle in the plan's wire shape, or null. */
  vehicleWire() {
    const v = this.myVehicle();
    return v ? [v.id, v.kind, v.x, v.y, v.z, v.heading, v.pitch, v.roll, v.speed, v.steer, v.health] : null;
  }

  state() {
    const p = this.player;
    const v = this.myVehicle();
    return {
      mode: p.mode, x: +p.x.toFixed(2), y: +p.y.toFixed(2), z: +p.z.toFixed(2), heading: +p.heading.toFixed(3), anim: p.anim,
      health: Math.round(p.health), protected: p.protected, vehicleId: p.vehicleId, local: p.mode === 'interior' ? p.local?.map((n) => +n.toFixed(2)) : undefined,
      vehicle: v ? { kind: v.kind, speed: +v.speed.toFixed(2), y: +v.y.toFixed(2), agl: +(v.y - this.world.heightAt(v.x, v.z)).toFixed(2), rotor: v.rotor, landed: v.landed, wrecked: v.wrecked, health: Math.round(v.health) } : null,
      target: this.target ? { kind: this.target.kind, id: this.target.id, prompt: this.target.prompt } : null,
      interior: this.inside ? {
        building: this.inside.b.id, kind: this.inside.layout.kind, counter: this.inside.counter,
        ...(this.inside.layout.profile ? { floor: this.inside.layout.floor } : {}),
      } : null,
      golf: this.game.active, paused: this.paused, overlay: this.hud.overlayOpen, swimming: this.avatar.swimming,
      traffic: this.systems.traffic.cars.length, peds: this.systems.peds.peds.length, wire: this.wire(),
      combat: this.combatState(),
      mission: this.teeFavor ? { stage: this.teeFavor.stage, elapsed: this.teeFavor.elapsed,
        bestSeconds: this.teeFavor.bestSeconds, outfitUnlocked: this.teeFavor.unlocked } : null,
      economy: { cash: this.wallet.cash, restockSeconds: this.wallet.restockSeconds(), active: !!this.registerAction,
        checkout: this.inside?.checkout ? { kind: this.inside.checkout.kind, pos: [this.inside.checkout.x, this.inside.checkout.z] } : null },
    };
  }

  // ---------- combat debugging hooks (window.__golf.roam) ----------

  combatState() {
    const l = this.loadout;
    return {
      weapon: l.weapon, clip: WEAPONS[l.weapon].melee ? null : l.clip[l.weapon], reserve: WEAPONS[l.weapon].melee ? null : cmb.reserveOf(l, l.weapon), armor: l.armor ?? 0,
      owned: Object.keys(l.owned).filter((k) => l.owned[k]), reloading: l.reload > 0, holstered: l.holstered, aiming: this.aiming,
      armed: this.player.armed, block: this.blockKey, heat: this.heatState.level, police: this.systems.police.units.length, busted: this.busted,
    };
  }

  /** Give a weapon and rounds (default: a pickup's worth). */
  give(weapon = 'pistol', rounds = cmb.PICKUP_AMMO[weapon]) {
    cmb.giveWeapon(this.loadout, weapon, rounds);
    cmb.selectWeapon(this.loadout, weapon);
    this.loadout.cooldown = 0;
    return this.combatState();
  }

  /**
   * Pull the trigger once from a script, through the same gates as a player: `at: [x, y, z]`
   * aims at a point (the camera turns there), else along the camera. `aim` uses the aim camera.
   * @returns {{fired: boolean, hits: object[], block: string|null}}
   */
  fire({ at = null, aim = true } = {}) {
    const p = this.player;
    const a = this.avatar;
    if (at) {
      const dx = at[0] - a.x;
      const dz = at[2] - a.z;
      this.cam.yaw = Math.atan2(dx, -dz);
      this.cam.pitch = core.clampPitch(-Math.atan2(at[1] - (a.y + 1.6), Math.hypot(dx, dz)), -0.9, 1.35);
    }
    this.loadout.cooldown = Math.min(this.loadout.cooldown, 0);
    const ride = p.mode === 'vehicle' ? this.myVehicle() : null;
    const block = cmb.fightBlock(p, this.world, this.inside?.layout ?? null, ride, this.loadout);
    this.combatBlock = block;
    this.loadout.holstered = !!block;
    if (block) {
      this.stepCombat({ ...core.neutralIntent(), firePressed: true, fire: true, aim, driveAim: aim, driveFire: true, driveFirePressed: true }, 1 / 60);
      this.render(0);
      return { fired: false, hits: [], block: block.reason };
    }
    const seatWeapon = ride ? driveby.drivebyWeapon(this.loadout, ride.kind, p.seat ?? 0) : null;
    if (seatWeapon) cmb.selectWeapon(this.loadout, seatWeapon);
    this.loadout.cooldown = Math.min(this.loadout.cooldown, 0);
    this.aiming = aim && !WEAPONS[this.loadout.weapon]?.melee && (p.mode === 'foot' || p.mode === 'interior' || !!ride);
    this.aimWith = this.loadout.weapon;
    this.aimK = this.aiming ? 1 : 0;
    this.updateCamera(0);
    const r = cmb.pullTrigger(this.loadout, { pressed: true, held: true });
    let out = { fired: false, hits: [], block: null, empty: r.empty };
    if (r.fired) {
      const dir = at && !this.aiming ? [at[0] - a.x, at[1] - (a.y + 1.4), at[2] - a.z] : null;
      const s = this.shoot(dir ? { dir } : {});
      out = { fired: true, hits: s.hits.map((h) => ({ kind: h.kind, id: h.id, damage: +h.damage.toFixed(1) })), block: null };
    }
    this.render(0);
    return out;
  }

  heat() { return { level: this.heatState.level, value: +this.heatState.value.toFixed(1), seen: this.seenByPolice, quiet: +this.heatState.quiet.toFixed(1) }; }

  /** Set the heat to a level 0..3 (scripts). */
  setHeat(n) { this.setHeatLevel(n); return this.heat(); }

  /** Police units, nearest first. */
  police() {
    const p = this.player;
    return this.systems.police.units.map((u) => ({ id: u.id, state: u.state, siren: u.siren, x: +u.vehicle.x.toFixed(1), z: +u.vehicle.z.toFixed(1),
      speed: +u.vehicle.speed.toFixed(1), health: Math.round(u.vehicle.health), distance: +Math.hypot(u.vehicle.x - p.x, u.vehicle.z - p.z).toFixed(1) }))
      .sort((a, b) => a.distance - b.distance);
  }

  /** Weapon pickups, nearest first. */
  pickupList() {
    const p = this.player;
    return this.pickups.spots.map((s) => ({ id: s.id, weapon: s.weapon, x: s.x, z: s.z, ready: s.wait <= 0, distance: +Math.hypot(s.x - p.x, s.z - p.z).toFixed(1) }))
      .sort((a, b) => a.distance - b.distance);
  }
}
