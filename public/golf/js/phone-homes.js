// The phone's window onto homes, garages and owned cars. The phone keeps no ownership data of its own:
// every read and purchase goes to the Homes & garages API (`roam.homes`, see local/gameplay-dec12/homes/NOTES.md)
// when the game has it, otherwise to a thin legacy adapter over the existing wallet (town-progress.js bays,
// the dealer catalog and property.js houses). `connect()` re-checks for the API whenever the phone opens.
import * as THREE from 'three';
import { DEALER_CATALOG, PAINTS, PRICES } from './town-progress.js';
import { PERFORMANCE_PARTS } from './vehicle-parts.js';
import { VEHICLES, vehicleTrim, newVehicle, vehicleStep } from './vehicle.js';
import { previewCar } from './garage-model.js';
import { renderModel } from './garage-renderer.js';
import { MAT, GeoBuffer, buildBuilding, frontOf } from './houses.js';
import { layoutFor } from './interiors.js';
import { classOf } from './phone-core.js';
import { realCarName } from './car-models.js';

const HOUSE_PRICE = 90; // property.js legacy price for an existing house
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const OK = new Set(['purchased', 'scheduled', 'recovered', 'delivered', 'ok']);
export const succeeded = (res) => !!res && (res.ok === true || OK.has(res.status));

/** Preview trim ids so garage-model.js picks the coachbuilt bodies. */
const previewId = (model) => model === 'vesper' ? 'dealer:vesper-preview' : model === 'crawler' ? 'dealer:crawler-preview' : 'dealer:preview';

function specFor(kind, model) {
  const trim = model === 'vesper' || model === 'crawler' ? vehicleTrim(kind, previewId(model)) : null;
  return trim?.handling ?? VEHICLES[kind];
}

/** A house building for a listing, so the phone can photograph it and draw its floor plan. */
function buildingFor(r, id) {
  return r.doorById?.get(id)?.b ?? r.course?.buildings?.find((b) => b.id === id) ?? null;
}

function layoutOf(b) {
  if (!b) return null;
  try { return layoutFor(b, b.id); } catch { return null; }
}

export class PhoneHomes {
  constructor(roam) {
    this.r = roam;
    this.api = null;
    this.unsubscribe = null;
    this.listeners = new Set();
    this.connect();
  }

  /** True when the phone runs on the Homes & garages API rather than the legacy wallet path. */
  connect() {
    const api = this.r.homes ?? null;
    if (api === this.api) return !!api;
    this.unsubscribe?.();
    this.api = api;
    this.unsubscribe = api?.onChange?.((e) => this.changed(e)) ?? null;
    return !!api;
  }

  get live() { return !!this.api; }

  /** fn({ kind: 'home'|'vehicle'|'delivery', id }) after any change made by the game or the phone. */
  onChange(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }

  changed(e) { for (const fn of this.listeners) try { fn(e); } catch (err) { console.error(err); } }

  get wallet() { return this.r.wallet; }
  get town() { return this.r.town; }

  cash() {
    this.wallet?.refresh?.();
    return this.wallet?.cash ?? 0;
  }

  // ---------- cars ----------

  /** Every model for sale: { id, name, kind, model, trimId, class, label, price, paints, options, spec, mph, blurb }. */
  models() {
    if (this.api?.vehicleCatalogue) {
      return this.api.vehicleCatalogue().map((m) => ({
        id: m.model, model: m.model, kind: m.kind, name: m.name, trimId: previewId(m.model), class: classOf(m.kind, m.model), label: m.class,
        price: m.price, colour: m.colours?.[0]?.value ?? 0x8a9099, mph: m.topSpeedMph,
        paints: (m.colours ?? []).map((c) => ({ id: c.name, name: c.name, colour: c.value, price: 0 })),
        options: (m.parts ?? []).map((p) => ({ id: p.id, name: p.name, price: p.price, detail: PERFORMANCE_PARTS[p.id]?.detail ?? (p.id === 'tune' ? 'Sharper throttle and more power.' : '') })),
        spec: specFor(m.kind, m.model), curb: !!m.curbDelivery, fits: m.fitsGarage !== false,
        blurb: (m.seats ? m.seats + ' seats' : '') + (m.curbDelivery ? ' · Curb delivery' : ''),
      }));
    }
    return Object.entries(DEALER_CATALOG).map(([key, offer]) => {
      const trim = vehicleTrim(offer.kind, offer.id ?? '');
      const paints = [{ id: 'factory', name: 'Factory', colour: offer.colour, price: 0 },
        ...Object.entries(PAINTS).filter(([, c]) => c !== offer.colour).map(([name, colour]) => ({ id: name, name, colour, price: PRICES.paint }))];
      const options = [{ id: 'tune', name: 'Street tune', price: PRICES.tune, detail: 'Sharper throttle and more power.' },
        ...Object.entries(PERFORMANCE_PARTS).map(([id, p]) => ({ id, name: p.name, price: p.price, detail: p.detail }))];
      return { id: key, model: trim?.model ?? offer.kind, kind: offer.kind,
        name: trim?.name ?? VEHICLES[offer.kind]?.name ?? ({ car: realCarName('compact', 'Honda Civic LX'), suv: realCarName('midsuv', 'Ford Explorer XLT'), pickup: realCarName('crewcab', 'Ford F-150 Lariat'), truck: realCarName('box', 'Isuzu NPR-HD') })[offer.kind] ?? cap(offer.kind),
        trimId: offer.id ?? 'dealer:preview', class: classOf(offer.kind, trim?.model), label: null, price: offer.price, colour: offer.colour,
        paints, options, spec: trim?.handling ?? VEHICLES[offer.kind], curb: false, fits: true, blurb: '' };
    });
  }

  /** Where a new car can go: owned-home garages, the curb, or (legacy) Prenger's bays. */
  garages(model = null) {
    if (this.api?.garages) {
      const list = this.api.garages().map((g) => {
        const used = (g.cars ?? []).filter(Boolean).length;
        const home = this.api.listing?.(g.homeId);
        return { id: g.homeId, name: g.name, note: home?.garage?.label ?? (g.kind ? cap(String(g.kind)) + ' garage' : 'Garage'), capacity: g.bays ?? 0, used, pos: home?.pos ?? null,
          place: this.homePlace(g.homeId) ?? g.name,
          free: Math.max(0, (g.bays ?? 0) - used) * (model && model.fits === false ? 0 : 1) };
      });
      if (!model || model.curb) list.push({ id: 'curb', name: 'Curb drop-off', note: this.ownedHomes().length ? 'A flatbed leaves it outside your home' : 'A flatbed leaves it on the street near you', capacity: 1, used: 0, free: 1, curb: true });
      return list;
    }
    this.wallet?.refresh?.();
    const bays = this.wallet?.town?.bays ?? [];
    const used = bays.filter(Boolean).length;
    const door = this.town?.doors?.garage;
    return [{ id: 'prengers', name: 'Prenger’s garage', place: 'Prenger’s on Washington Street', note: 'Washington Street workshop', capacity: bays.length, used, free: bays.length - used,
      pos: door ? [door.x, door.z] : null }];
  }

  /** How a text names one of your homes: "your ranch on Vine Street". */
  homePlace(id) {
    const l = id ? this.api?.listing?.(id) : null;
    if (!l) return null;
    return 'your ' + (l.typeLabel ?? 'home').toLowerCase() + (l.street ? ' on ' + l.street : '');
  }

  /** Cars you own: { id, name, kind, colour, where, status, eta, personal }. */
  cars() {
    if (this.api?.vehicles) {
      const homes = new Map((this.api.ownedHomes?.() ?? []).map((l) => [l.id, l]));
      return this.api.vehicles().map((v) => ({ id: v.id, name: v.name, kind: v.kind, colour: v.colour, status: v.status, eta: v.eta,
        personal: !!v.personal, plate: v.plate, pos: v.pos,
        where: v.status === 'garage' ? (homes.get(v.home)?.name ?? 'Garage') + (v.bay != null ? ' · bay ' + (v.bay + 1) : '')
          : { street: 'Parked on the street', driving: 'With you', shop: 'At the workshop', delivering: 'On its way', destroyed: 'Wrecked · insurance', impounded: 'Impound lot' }[v.status] ?? v.status }));
    }
    this.wallet?.refresh?.();
    const bays = this.wallet?.town?.bays ?? [];
    return bays.flatMap((c, slot) => c ? [{ id: c.id, kind: c.kind, colour: c.colour, personal: false,
      name: vehicleTrim(c.kind, c.id)?.name ?? VEHICLES[c.kind]?.name ?? ({
        car: realCarName('compact', 'Honda Civic LX'), suv: realCarName('midsuv', 'Ford Explorer XLT'),
        pickup: realCarName('crewcab', 'Ford F-150 Lariat'), truck: realCarName('box', 'Isuzu NPR-HD'),
      })[c.kind] ?? c.kind,
      status: this.r.vehicles?.has(this.town?.privateId?.(slot)) ? 'street' : 'garage', where: 'Prenger’s · bay ' + (slot + 1) }] : []);
  }

  /**
   * Buy a car online. order = { model, paint, options: string[], garage }.
   * @returns {Promise<{status, ok, message?, vehicle?, garage, paid, eta?}>}
   */
  async buyCar(order) {
    if (this.api?.purchaseVehicle) {
      const res = await this.api.purchaseVehicle(order.model.model, { colour: order.paint?.colour, parts: order.options ?? [],
        deliverTo: order.garage?.id ?? 'auto' });
      return { ...res, ok: succeeded(res), garage: order.garage, paid: res?.total ?? 0, eta: res?.vehicle?.eta ?? null };
    }
    const w = this.wallet;
    if (!w) return { status: 'unavailable', ok: false };
    w.refresh();
    const slot = w.town.bays.findIndex((c) => !c);
    if (slot < 0) return { status: 'full', ok: false };
    const extras = (order.paint?.price ?? 0) + (order.options ?? []).reduce((s, id) => s + (PRICES[id] ?? 0), 0);
    if (w.cash < order.model.price + extras) return { status: 'unaffordable', ok: false };
    const result = await w.updateTown({ type: 'buy-car', slot, kind: order.model.id });
    if (result.status !== 'purchased') return { status: result.status, ok: false };
    let paid = -result.delta;
    const id = w.town.bays[slot].id;
    if (order.paint && order.paint.id !== 'factory') paid -= (await w.updateTown({ type: 'paint', slot, id, paint: order.paint.id })).delta;
    for (const part of order.options ?? []) paid -= (await w.updateTown({ type: part, slot, id })).delta;
    this.r.hud?.setCash?.(w.cash);
    this.changed({ kind: 'vehicle', id });
    return { status: 'purchased', ok: true, garage: this.garages()[0], paid, eta: null,
      vehicle: { id, name: order.model.name, status: 'garage', bay: slot }, message: 'Delivered to Prenger’s, bay ' + (slot + 1) + '.' };
  }

  /** The mechanic brings a car to the player. */
  async deliverCar(id, near) {
    if (this.api?.requestDelivery) {
      const res = await this.api.requestDelivery(id ?? this.api.personalVehicle?.()?.id);
      return { ...res, ok: succeeded(res) };
    }
    return this.legacyDelivery(id, near);
  }

  legacyDelivery(carId, near) {
    const r = this.r, t = this.town, w = this.wallet;
    if (!t || !w) return { status: 'unavailable', ok: false };
    w.refresh();
    const slot = carId != null ? w.town.bays.findIndex((c) => c?.id === carId) : w.town.bays.findIndex(Boolean);
    const car = w.town.bays[slot];
    if (!car) return { status: 'missing', ok: false, message: 'You do not have a car in the garage.' };
    if (car.condition <= 0) return { status: 'unavailable', ok: false, message: 'That car needs a repair first.' };
    const id = t.privateId(slot);
    let v = r.vehicles.get(id);
    if (v?.driver) return { status: 'unavailable', ok: false, message: 'That car is in use.' };
    const spot = t.parkingSpot({ x: near.x, z: near.z, heading: near.heading + Math.PI }, car.kind, v);
    if (!spot) return { status: 'unavailable', ok: false, message: 'No space to park it near you.' };
    const [x, z, heading] = spot;
    if (!v) v = r.addVehicle(newVehicle(car.kind, [x, z], heading, { id, colour: car.colour }));
    Object.assign(v, { x, z, heading, y: r.world.heightAt(x, z), speed: 0, pitch: 0, roll: 0, steer: 0, moved: true });
    t.applyCar(v, car);
    t.issued.set(slot, v);
    vehicleStep(v, {}, r.world, 1 / 60);
    return { status: 'scheduled', ok: true, eta: 0, pos: [x, z], message: 'It is parked beside you.' };
  }

  personalCar() {
    if (this.api?.personalVehicle) return this.api.personalVehicle();
    return this.cars()[0] ?? null;
  }

  // ---------- homes ----------

  /** Homes for sale and owned: { id, name, address, price, beds, baths, floors, sqft, garage, x, z, owned, building, layout }. */
  listings(limit = 10) {
    const r = this.r;
    if (this.api?.listings) {
      return this.api.listings().map((l) => {
        const b = buildingFor(r, l.buildingId);
        const layout = layoutOf(b);
        return { id: l.id, name: l.name, address: l.street ? l.typeLabel + ' · ' + l.street : l.name, price: l.price, beds: l.beds, baths: l.baths,
          floors: b?.style?.form === 'two-storey' || l.type === 'victorian' || l.type === 'farmhouse' ? 2 : 1, sqft: l.sqft,
          garage: l.garage?.bays ?? 0, garageLabel: l.garage?.label ?? null, blurb: l.blurb, features: l.features ?? [], built: l.built, acres: l.acres,
          x: l.pos?.[0], z: l.pos?.[1], owned: l.status === 'owned', sellPrice: l.sellPrice ?? null, building: b, layout, rooms: layout?.rooms.map((x) => x.name) ?? [] };
      });
    }
    this.wallet?.refresh?.();
    const owned = new Set(this.wallet?.town?.property?.homes ?? []);
    const px = r.player?.x ?? 0, pz = r.player?.z ?? 0;
    const eligible = (r.doors ?? []).filter((d) => d.allowed && d.b.kind === 'house' && !d.b.name && d.b.door && !r.world?.safeZoneAt?.(d.x, d.z));
    eligible.sort((a, b) => Math.hypot(a.x - px, a.z - pz) - Math.hypot(b.x - px, b.z - pz) || a.b.id - b.b.id);
    const picks = [...eligible.filter((d) => owned.has(d.b.id)), ...eligible.filter((d) => !owned.has(d.b.id)).slice(0, limit)];
    return picks.map((d) => {
      const b = d.b;
      const layout = layoutOf(b);
      const street = (r.hud?.street?.(d.x, d.z, d.heading)?.split(' · ').pop() || 'Chillicothe').replace(/^(Near|On) /, '');
      return { id: b.id, name: (b.style?.form ? cap(b.style.form.replace('-', ' ')) : 'House') + ' on ' + street, address: cap(b.style?.form?.replace('-', ' ') ?? 'house') + ' · ' + street,
        price: HOUSE_PRICE, beds: layout?.rooms.filter((x) => x.name === 'bedroom').length || 2, baths: layout?.rooms.filter((x) => x.name === 'bathroom').length || 1,
        floors: b.style?.form === 'two-storey' ? 2 : 1, sqft: Math.round(polyArea(b.poly) * 10.764 * (b.style?.form === 'two-storey' ? 1.8 : 1)),
        garage: b.style?.garage?.type && b.style.garage.type !== 'none' ? 1 : 0, x: d.x, z: d.z, owned: owned.has(b.id), building: b, layout,
        rooms: layout?.rooms.map((x) => x.name) ?? [] };
    });
  }

  /** Homes the player owns: { id, name, pos }. */
  ownedHomes() {
    if (this.api?.ownedHomes) return this.api.ownedHomes().filter((l) => l.pos).map((l) => ({ id: l.id, name: l.name, pos: l.pos }));
    this.wallet?.refresh?.();
    const out = [];
    for (const id of this.wallet?.town?.property?.homes ?? []) {
      const d = this.r.doorById?.get(id);
      if (d) out.push({ id, name: 'Your house', pos: [d.x, d.z] });
    }
    return out;
  }

  async buyHome(listing) {
    if (this.api?.buyHome) {
      const res = await this.api.buyHome(listing.id);
      return { ...res, ok: succeeded(res) };
    }
    const w = this.wallet;
    if (!w) return { status: 'unavailable', ok: false };
    const res = await w.updateTown({ type: 'property', item: 'house', id: listing.id });
    this.r.hud?.setCash?.(w.cash);
    if (res.status === 'purchased') this.changed({ kind: 'home', id: listing.id });
    return { status: res.status, ok: res.status === 'purchased', paid: -res.delta };
  }

  /** Sell an owned home back to Hearthline (Homes API only; the older Homes & land houses cannot be sold). */
  async sellHome(listing) {
    if (!this.api?.sellHome) return { status: 'unavailable', ok: false, message: 'Selling is not available.' };
    const res = await this.api.sellHome(listing.id);
    return { ...res, ok: res?.ok === true || res?.status === 'sold' };
  }

  /** Route the map to a listing or an owned car (Homes API), else a plain map point. */
  waypoint(id, pos) {
    if (this.api?.waypoint && id != null && this.api.waypoint(id)) return true;
    if (pos && this.town) { this.town.waypoint = pos; this.r.mapClock = 0; return true; }
    return false;
  }

  // ---------- pictures ----------

  previewCar(canvas, model, colour, angle = 0) {
    return previewCar(canvas, { kind: model.kind, trimId: model.trimId, id: model.trimId, colour }, angle);
  }

  previewHome(canvas, listing) {
    const world = this.r.world;
    return listing.building ? housePhoto(canvas, listing.building, world ? (x, z) => world.heightAt(x, z) : () => 0) : () => {};
  }
}

export function polyArea(poly) {
  let a = 0;
  for (let i = 0; i < (poly?.length ?? 0); i++) {
    const [x0, z0] = poly[i], [x1, z1] = poly[(i + 1) % poly.length];
    a += x0 * z1 - x1 * z0;
  }
  return Math.abs(a) / 2;
}

/** A listing photo: the real in-game house geometry in afternoon light, seen from the street. */
export function housePhoto(canvas, b, ground = () => 0) {
  const buf = new GeoBuffer();
  try { buildBuilding(buf, b, { ground }); } catch { return () => {}; }
  if (!buf.pos.length) return () => {};
  buf.mat.forEach((mat, i) => { if (mat === MAT.GLASS) buf.col.splice(i * 3, 3, 0.07, 0.1, 0.13); });
  const xs = b.poly.map((p) => p[0]), zs = b.poly.map((p) => p[1]);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2;
  const size = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs), 8);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(buf.pos, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(buf.nrm, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(buf.col, 3));
  geometry.setIndex(buf.idx);
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geometry, material);
  let floor = Infinity;
  for (const [x, z] of b.poly) floor = Math.min(floor, ground(x, z));
  mesh.position.set(-cx, -(Number.isFinite(floor) ? floor : 0), -cz);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#9cc3e4');
  scene.fog = new THREE.Fog('#b9d3e6', size * 3, size * 9);
  const lawn = new THREE.Mesh(new THREE.CircleGeometry(size * 4, 48), new THREE.MeshLambertMaterial({ color: '#6f8f4e' }));
  lawn.rotation.x = -Math.PI / 2;
  lawn.position.y = -0.02;
  const F = frontOf(b);
  const fx = Math.sin(F), fz = -Math.cos(F);
  const sun = new THREE.DirectionalLight(0xfff1d6, 2.4);
  sun.position.set(fx * 8 - fz * 6, 12, fz * 8 + fx * 6);
  scene.add(mesh, lawn, sun, new THREE.HemisphereLight(0xdbeeff, 0x7d8a64, 1.5));
  const camera = new THREE.PerspectiveCamera(38, canvas.width / canvas.height, 0.5, size * 12);
  // A listing photo from the front lawn, three-quarters on, the whole house filling the frame.
  const tall = b.height ?? 4;
  const dist = Math.max(size * 0.95, tall * 2.2) + 3;
  camera.position.set(fx * dist - fz * dist * 0.38, 1.6 + tall * 0.18, fz * dist + fx * dist * 0.38);
  camera.lookAt(0, tall * 0.42, 0);
  const cancel = renderModel(canvas, scene, camera);
  return () => {
    cancel();
    geometry.dispose(); material.dispose(); lawn.geometry.dispose(); lawn.material.dispose();
  };
}
