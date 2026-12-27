// The real cars that the game's vehicles are modelled on: make, model, year and class.
// CTA is a fan project. It has no licence from, and no connection with, any of these makers.
//
// Pure data: no DOM, no three.js, no clock, no randomness.

const car = (make, model, year, category) => Object.freeze({ make, model, year, category, name: make + ' ' + model });

/** Cars drawn in code (car-body.js, vehicles-view.js), by the internal model token. */
export const ROAD_CARS = Object.freeze({
  compact: car('Honda', 'Civic LX', 2025, 'Sedan'),
  midsize: car('Toyota', 'Camry SE', 2025, 'Sedan'),
  smallcross: car('Honda', 'HR-V EX', 2025, 'Compact SUV'),
  sedan2000: car('Toyota', 'Avalon XL', 2000, 'Sedan'),
  hatchback: car('Toyota', 'Corolla Hatchback XSE', 2024, 'Hatchback'),
  evsedan: car('Tesla', 'Model 3 Long Range', 2024, 'Electric sedan'),
  police: car('Dodge', 'Charger Pursuit', 2024, 'Police sedan'),
  midsuv: car('Ford', 'Explorer XLT', 2024, 'SUV'),
  crossover: car('Toyota', 'RAV4 XLE', 2024, 'Crossover'),
  minivan: car('Chrysler', 'Pacifica Touring L', 2024, 'Minivan'),
  offroad: car('Jeep', 'Wrangler Rubicon 4-Door', 2024, 'Off-road SUV'),
  fullsize: car('Chevrolet', 'Tahoe LT', 2024, 'Full-size SUV'),
  crewcab: car('Ford', 'F-150 Lariat', 2024, 'Pickup'),
  extcab: car('Chevrolet', 'Silverado 1500 LT', 2024, 'Pickup'),
  lifted: car('Ford', 'F-150 Raptor', 2024, 'Off-road pickup'),
  pickup_mid: car('Toyota', 'Tacoma TRD Off-Road', 2024, 'Midsize pickup'),
  service: car('Ram', '2500 Tradesman', 2024, 'Heavy-duty pickup'),
  flatbed: car('Ford', 'F-450 XL Chassis Cab', 2024, 'Chassis cab'),
  van: car('Chevrolet', 'Express 2500 Cargo', 2024, 'Cargo van'),
  box: car('Isuzu', 'NPR-HD', 2024, 'Box truck'),
  semi: car('Freightliner', 'Cascadia 126', 2024, 'Tractor-trailer'),
  coupe: car('Ferrari', 'Roma', 2025, 'Grand tourer'),
  roadster: car('Mazda', 'MX-5 Miata Club', 2024, 'Roadster'),
  rally: car('Subaru', 'WRX STI', 2024, 'Rally sedan'),
  'park:8': car('Toyota', '4Runner TRD Pro', 2024, 'Off-road SUV'),
  'park:11': car('Mazda', 'MX-5 Miata Grand Touring', 2024, 'Roadster'),
  'park:18': car('Subaru', 'WRX STI Type RA', 2024, 'Rally sedan'),
  vesper: car('Aston Martin', 'DB12', 2025, 'Grand tourer'),
  crawler: car('Ripsaw', 'EV3-F4', 2024, 'Tracked expedition vehicle'),
  cruiser: car('Harley-Davidson', 'Road King', 2024, 'Cruiser motorcycle'),
  dirtbike: car('Honda', 'CRF450RL', 2024, 'Dirt bike'),
  sportbike: car('Suzuki', 'GSX-R750', 2024, 'Sport bike'),
  standard: car('Honda', 'CB350', 1971, 'Motorcycle'),
  mountainbike: car('Trek', 'Marlin', 2023, 'Mountain bike'),
  bicycle: car('Schwinn', 'Typhoon', 1965, 'Bicycle'),
});

/** The showroom models in the Dale Drive parking tower (exotics.js), by id. */
export const SHOWROOM_CARS = Object.freeze({
  mclaren: car('McLaren', '720S', 2024, 'Supercar'),
  bolide: car('Bugatti', 'Bolide', 2024, 'Track hypercar'),
  divo: car('Bugatti', 'Divo', 2021, 'Hypercar'),
  mustang: car('Ford', 'Mustang RTR Spec 5', 2024, 'Muscle car'),
  mache: car('Ford', 'Mustang Mach-E GT', 2024, 'Electric SUV'),
  rb22: car('Red Bull', 'RB22', 2026, 'Formula 1 car'),
  supra: car('Toyota', 'Supra MK4 (A80)', 1998, 'Sports coupe'),
  gt3rs: car('Porsche', '911 GT3 RS (992)', 2024, 'Track coupe'),
  f1: car('McLaren', 'F1', 1995, 'Sports car'),
  f40: car('Ferrari', 'F40', 1992, 'Supercar'),
  huayra: car('Pagani', 'Huayra', 2024, 'Hypercar'),
  revuelto: car('Lamborghini', 'Revuelto', 2024, 'Hybrid V12 supercar'),
  laferrari: car('Ferrari', 'LaFerrari', 2015, 'Hybrid hypercar'),
  countach: car('Lamborghini', 'Countach LPI 800-4', 2022, 'Limited hypercar'),
  fordgt: car('Ford', 'GT', 2020, 'Supercar'),
  amg: car('Mercedes-AMG', 'GT3', 2024, 'GT race car'),
  jesko: car('Koenigsegg', 'Jesko', 2024, 'Hypercar'),
  attack: car('Koenigsegg', 'Jesko Attack', 2024, 'Track hypercar'),
  m600lt: car('McLaren', '600LT', 2020, 'Sports car'),
  mp45: car('McLaren', 'MP4/5', 1989, 'Formula 1 car'),
  mp421: car('McLaren', 'MP4-21', 2006, 'Formula 1 car'),
  gt3: car('Ford', 'Mustang GT3', 2024, 'GT race car'),
  c8: car('Chevrolet', 'Corvette Stingray C8', 2024, 'Mid-engine sports car'),
  tesla: car('Tesla', 'Roadster', 2024, 'Electric sports car'),
});

/** The real car behind a model token, showroom trim or tower car id ('exotic:mclaren'), or null. */
export function carModel(id) {
  if (id == null) return null;
  const key = String(id).replace(/^exotic:/, '').replace(/^dealer:vesper-.*/, 'vesper').replace(/^dealer:crawler-.*/, 'crawler');
  return SHOWROOM_CARS[key] ?? ROAD_CARS[key] ?? null;
}

/** Its display name, with a readable fallback. */
export function realCarName(id, fallback = '') {
  return carModel(id)?.name ?? fallback;
}
