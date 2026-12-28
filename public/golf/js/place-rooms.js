// What the inside of an ordinary shop, office, restaurant, workshop or public building is: which
// kind of place it is, how it is finished and where its furniture stands. Buildings with a measured
// interior of their own (the libraries, Kingdom, Boji, the YMCA and so on) are not handled here.
// Places with photographs (Desktop "Interior Screenshots") follow them: El Toro, China Garden,
// The Donut Palace, Country Carpet, Chillicothe Ford, the Animal Hospital, the Hartman building,
// Hy-Vee, City Hall, the courthouse, Friends Clothing and Country Corner. The rest are invented,
// believable small-town rooms: the kind comes from the building's name, or else from its id, so a
// building always has the same room and its neighbours have different ones.
// Pure module: no DOM, no three.js, no clock. Deterministic per building.
//
// Furniture is placed in the canonical frame of interiors.js: the way in is on the wall z = -B/2,
// the room runs back along +z, and a prop with rot 0 faces the person coming in.

import { reachOf } from './room-reach.js';

/** Finishes. floor: [colour, pattern, second colour]; wains: a band round the lower wall. */
const F = {
  shop: { wall: 0xe9e5da, floor: [0xd8d3c6, 'tile', 0xc9c3b4], ceiling: 'grid' },
  vinyl: { wall: 0xe6e4dc, floor: [0xbfb9ab, 'tile', 0xb2ac9e], ceiling: 'grid' },
  main: { wall: 0xdedfdc, floor: [0xa87242, 'board'], ceiling: 'tin', brick: 'right', trim: 0xf2f0ea, tall: 3.3 },
  mainPlaster: { wall: 0xe8dcc3, floor: [0x8f6238, 'board'], ceiling: 'tin', trim: 0xf4efe2, tall: 3.3 },
  office: { wall: 0xdcd9cf, floor: [0x7d8287, 'carpet'], ceiling: 'grid', trim: 0x6b4a33, windows: 'office' },
  officeBlue: { wall: 0xd3dbe0, floor: [0x5d6b7a, 'carpet'], ceiling: 'grid', trim: 0xf0eee8, windows: 'office' },
  clinic: { wall: 0xe4eae6, floor: [0xcfd2cc, 'tile', 0xc4c8c2], ceiling: 'grid', windows: 'office', wains: { h: 0.95, colour: 0x9fb8b2, cap: 0xf0efe9 } },
  big: { wall: 0xe8e6de, floor: [0xb7b3aa, 'slab'], ceiling: 'open', tall: 4.4, windows: 'high' },
  shed: { wall: 0xcfd1cd, floor: [0x9a9791, 'slab'], ceiling: 'deck', tall: 4.6, windows: 'small', wains: { h: 1.2, colour: 0x9ea6a8, pattern: 'rib', cap: 0x7f868a } },
};

const fin = (base, more = {}) => ({ ...F[base], ...more });

/** Kinds of place: what the public room and the one behind it are, the finish (a few to pick from) and the wall signs. */
export const PLACE_KINDS = {
  gifts: { room: 'shop floor', back: 'back room', label: 'gift shop', finishes: [fin('main', { accent: 0x7f9a8c }), fin('mainPlaster', { accent: 0xa9584d }), fin('main', { brick: 'left', wall: 0xe7ded0 })], sign: ['GIFTS', 'HOME DECOR', 'NEW ARRIVALS'] },
  antiques: { room: 'shop floor', back: 'back room', label: 'antique shop', finishes: [fin('mainPlaster', { wall: 0xe2d3b4 }), fin('main', { brick: 'left', wall: 0xd9cdb8 })], sign: ['ANTIQUES', 'BOOTH 12', 'ASK FOR HELP'] },
  boutique: { room: 'shop floor', back: 'back room', label: 'clothing shop', finishes: [fin('main', { wall: 0xe9e4de, accent: 0x9fc0cb }), fin('mainPlaster', { wall: 0xf0e4d8, accent: 0xb8877e }), fin('shop', { wall: 0xd9e6ea, accent: 0xc64a3a })], sign: ['SALE', 'NEW FALL', 'FITTING ROOMS'] },
  books: { room: 'shop floor', back: 'back room', label: 'bookshop', finishes: [fin('mainPlaster', { wall: 0xe6dac0, accent: 0x486257 }), fin('main', { wall: 0xe0d6c3 })], sign: ['USED BOOKS', 'LOCAL HISTORY', 'MYSTERY'] },
  music: { room: 'shop floor', back: 'back room', label: 'music shop', finishes: [fin('main', { wall: 0xd8d2c8, accent: 0x34495c })], sign: ['GUITARS', 'LESSONS', 'RECORDS'] },
  quilts: { room: 'shop floor', back: 'back room', label: 'fabric shop', finishes: [fin('shop', { wall: 0xf0e8da, accent: 0x8f6f9a }), fin('mainPlaster', { wall: 0xf1e9dd })], sign: ['QUILTING COTTON', 'THREAD', 'CLASSES'] },
  florist: { room: 'shop floor', back: 'work room', label: 'florist', finishes: [fin('mainPlaster', { wall: 0xe4eadb, accent: 0x6f8f63, floor: [0xb9b3a5, 'tile', 0xa9a394] })], sign: ['FRESH FLOWERS', 'WEDDINGS', 'DELIVERY'] },
  salon: { room: 'salon floor', back: 'back room', label: 'hair salon', finishes: [fin('shop', { wall: 0xb9c1bb, accent: 0xa8322c, floor: [0xb9ab97, 'tile', 0xa99b87], trim: 0x24211f }), fin('main', { wall: 0xe5dfe2, accent: 0x7d5f78 })], sign: ['WALK-INS', 'TANNING', 'COLOR & CUT'] },
  barber: { room: 'barber floor', back: 'back room', label: 'barber shop', finishes: [fin('main', { wall: 0xe6e2d6, wains: { h: 1.05, colour: 0x7a2f2b, cap: 0x3a2a22 }, floor: [0xe2ddd1, 'tile', 0x2f3236] })], sign: ['BARBER', 'HAIRCUT $15', 'HOT SHAVE'] },
  office: { room: 'front office', back: 'private office', label: 'office', finishes: [fin('office'), fin('officeBlue'), fin('main', { wall: 0xdfe2e2 }), fin('office', { wall: 0xd9d2c0, floor: [0x6f5f50, 'carpet'] })], sign: ['WELCOME', 'PLEASE SIGN IN', 'NOTARY'] },
  insurance: { room: 'front office', back: 'private office', label: 'agency office', finishes: [fin('officeBlue', { accent: 0x8c2a2f }), fin('office', { accent: 0x2f5b86 })], sign: ['AUTO · HOME · FARM', 'ASK FOR A QUOTE', 'CLAIMS'] },
  clinic: { room: 'waiting room', back: 'exam room', split: 3, label: 'clinic', finishes: [fin('clinic'), fin('clinic', { wall: 0xe8e4d8, wains: { h: 0.95, colour: 0x8ba3b7, cap: 0xf0efe9 } })], sign: ['CHECK IN HERE', 'PATIENTS', 'THANK YOU'] },
  vet: { room: 'waiting room', back: 'exam room', split: 3, label: 'animal clinic', finishes: [fin('shop', { wall: 0xd9d5c6, floor: [0xb8b3a4, 'tile', 0xaaa596], mat: 0x6b2723, trim: 0x8d5a34 })], sign: ['NO SMOKING', 'OFFICE HOURS', 'FLEA & TICK'] },
  dealer: { room: 'showroom', back: 'service bay', label: 'car dealer', finishes: [fin('big', { wall: 0xeceae4, floor: [0xdad9d3, 'tile', 0xcfcec8], tall: 3.6, ceiling: 'grid', windows: 'shop', wains: { h: 1.0, colour: 0x1f4f9e, cap: 0x1f4f9e }, trim: 0x1f4f9e, stripe: 0x2560b4 }), fin('big', { tall: 3.6, ceiling: 'grid', windows: 'shop', accent: 0x3c4a57 })], sign: ['NEW ARRIVALS', 'CASHIER', 'FINANCE'] },
  garage: { room: 'service floor', back: 'parts room', label: 'garage', finishes: [fin('shed', { wall: 0xd9d8d2, tall: 4.2 }), fin('shed', { wall: 0xcfd3d6, tall: 4.2, wains: { h: 1.2, colour: 0x8e2b26, cap: 0x55585b } })], sign: ['OIL CHANGE', 'TIRES', 'CUSTOMERS WAIT HERE'] },
  hardware: { room: 'shop floor', back: 'stockroom', label: 'hardware store', finishes: [fin('big', { accent: 0xb4231f }), fin('big', { accent: 0x1d4f86, wall: 0xe5e6e4 })], goods: ['tools', 'electrical', 'paint', 'plumbing', 'garden'], sign: ['ELECTRICAL', 'PAINT', 'TOOLS'] },
  farm: { room: 'shop floor', back: 'feed store', label: 'farm store', finishes: [fin('big', { accent: 0x9a2f22, wall: 0xe7e1d2, tall: 4.2 }), fin('big', { accent: 0x2f6a3a, tall: 4 })], goods: ['feed', 'tools', 'workwear', 'garden', 'auto'], sign: ['FEED & SEED', 'WORKWEAR', 'FENCING'] },
  parts: { room: 'shop floor', back: 'parts room', label: 'auto parts', finishes: [fin('vinyl', { accent: 0x2d6b3f, tall: 3.2 }), fin('vinyl', { accent: 0xb3261e, tall: 3.2 })], goods: ['auto', 'auto', 'tools'], sign: ['BATTERIES', 'MOTOR OIL', 'PARTS COUNTER'] },
  gym: { room: 'training floor', back: 'locker room', label: 'gym', finishes: [fin('big', { wall: 0xd8d9d8, accent: 0x5c3d86, floor: [0x3c3f42, 'plain'], tall: 3.6, windows: 'shop' })], sign: ['RE-RACK WEIGHTS', 'TANNING', 'STRONG'] },
  phones: { room: 'shop floor', back: 'back room', label: 'phone store', finishes: [fin('shop', { wall: 0xf0efec, floor: [0x8b8378, 'board'], accent: 0xb4287a }), fin('shop', { wall: 0xf0efec, floor: [0x9b978f, 'board'], accent: 0xb3261e })], sign: ['UPGRADE TODAY', 'PLANS', 'REPAIRS'] },
  furniture: { room: 'showroom', back: 'warehouse', label: 'furniture store', finishes: [fin('shop', { wall: 0xe9e3d3, floor: [0x8f8371, 'carpet'], tall: 3.1 }), fin('mainPlaster', { floor: [0x7d6f60, 'carpet'] })], sign: ['SALE', 'FLOORING', 'FREE DELIVERY'] },
  carpet: { room: 'showroom', back: 'warehouse', label: 'carpet and furniture store', finishes: [fin('shop', { wall: 0xe9e3d3, floor: [0x8f8371, 'carpet'], path: 0x5b4333, tall: 3.1 })], sign: ['FLOORING', 'FURNITURE', 'SALE'] },
  mexican: { room: 'dining room', back: 'kitchen', label: 'Mexican restaurant', finishes: [fin('shop', { wall: 0x7fa03c, upper: { y: 2.35, colour: 0xe9e6dc }, wains: { h: 1.0, colour: 0x9a6b4a, pattern: 'tiles', alt: 0x7d5a45, cap: 0x5b3324 }, accent: 0xe0b63c, floor: [0x5f4535, 'plank', 0x73553f], sponge: true, rear: false, tall: 3.4 })], sign: ['BIENVENIDOS', 'FAJITAS', 'CERVEZAS'] },
  buffet: { room: 'buffet floor', back: 'kitchen', label: 'buffet', finishes: [fin('shop', { wall: 0xe6d6b8, floor: [0x7c7f80, 'slate'], ceiling: 'tray', cove: [0xc8323a, 0x2f8f5e], trim: 0x5a2a22, tall: 3.1 })], sign: ['BUFFET', 'PLEASE TAKE A CLEAN PLATE', 'HIBACHI'] },
  grill: { room: 'dining room', back: 'kitchen', label: 'bar and grill', finishes: [fin('main', { wall: 0xd8c8a4, wains: { h: 1.1, colour: 0x23272b, pattern: 'bead', cap: 0x23272b }, ceiling: 'black', floor: [0x4b4540, 'slab'], tall: 3.4 }), fin('shop', { wall: 0xc9b48c, wains: { h: 1.05, colour: 0x5a3322, pattern: 'bead', cap: 0x3c2217 }, floor: [0x6a4a33, 'board'], tall: 3 })], sign: ['TONIGHT’S SPECIAL', 'WINGS', 'ON TAP'] },
  cafe: { room: 'cafe floor', back: 'kitchen', label: 'café', finishes: [fin('main', { accent: 0x55706b }), fin('mainPlaster', { wall: 0xe9dcc6, floor: [0xd9d3c7, 'tile', 0x4a4d50], accent: 0xa3352e }), fin('mainPlaster', { wall: 0xe3e8df, floor: [0xe6e2d6, 'tile', 0x3f7f7c], accent: 0x2f7f7a })], sign: ['TODAY’S SOUP', 'PIE', 'BREAKFAST ALL DAY'] },
  donuts: { room: 'donut counter', back: 'bakery', label: 'donut shop', finishes: [fin('shop', { wall: 0xa9adae, floor: [0xc8c4ba, 'tile', 0xb9b5ab], accent: 0x8f9496, tall: 2.8 })], sign: ['DONUTS', 'KOLACHES', 'COFFEE'] },
  fuel: { room: 'shop floor', back: 'back room', label: 'fuel stop', finishes: [fin('vinyl', { accent: 0x1f7a4d }), fin('vinyl', { accent: 0xb23a2e })], goods: ['snacks', 'candy', 'auto', 'pantry'], sign: ['PAY HERE', 'HOT COFFEE', 'ATM INSIDE'] },
  grocery: { label: 'grocery', finishes: [fin('big', { wall: 0xf0efeb, floor: [0x9d9a95, 'plank', 0x8a8783], accent: 0xc02a2a, tall: 4.2 })], goods: ['pantry', 'pantry', 'snacks', 'household', 'care', 'candy'], sign: ['DAIRY', 'PRODUCE', 'MEAT'] },
  mall: { room: 'craft and antique mall', back: 'back room', label: 'craft and antique mall', finishes: [fin('mainPlaster', { wall: 0xefe6d2, accent: 0x853235, trim: 0x83917d, tall: 3.4 })], sign: ['BOOTHS', 'FUDGE', 'CHRISTMAS ROOM'] },
  law: { room: 'reception', back: 'law office', label: 'law office', finishes: [fin('main', { wall: 0xdbe3e4, floor: [0x9c6430, 'board'], brick: 'left', trim: 0xf5f4f0, tall: 3.4 })], sign: ['ATTORNEY AT LAW', 'NOTARY', 'PLEASE BE SEATED'] },
  chapel: { room: 'front parlor', back: 'service room', label: 'funeral home', finishes: [fin('mainPlaster', { wall: 0xe4d9c8, floor: [0x7b4d4a, 'carpet'], ceiling: 'plaster', tall: 3 })], sign: [] },
  lodge: { room: 'meeting hall', back: 'kitchen', label: 'hall', finishes: [fin('shop', { wall: 0xe1d8c4, wains: { h: 1.0, colour: 0x74502f, pattern: 'bead', cap: 0x54371f }, floor: [0xb9b0a0, 'tile', 0x9c2f2c] })], sign: ['BINGO FRIDAY', 'MEMBERS', 'FISH FRY'] },
  wash: { room: 'shop floor', back: 'pump room', label: 'car wash', finishes: [fin('vinyl', { accent: 0x1d5fa8 })], goods: ['auto', 'candy'], sign: ['WASH CLUB', 'VACUUMS FREE', 'PAY HERE'] },
  warehouse: { room: 'open floor', back: 'back room', label: 'warehouse', finishes: [fin('shed'), fin('shed', { wall: 0xd6d2c6, wains: null, tall: 5 }), fin('shed', { wall: 0xc6ccd0 })], sign: ['HARD HATS', 'DOCK 2', 'SAFETY FIRST'] },
  machine: { room: 'open floor', back: 'tool room', label: 'machine shop', finishes: [fin('shed', { wall: 0xcdd2d0 }), fin('shed', { wall: 0xd8d4c8, floor: [0x8c8a86, 'slab'] })], sign: ['EYE PROTECTION', 'TOOL CRIB', 'SAFETY FIRST'] },
  sewing: { room: 'open floor', back: 'cutting room', label: 'glove works', finishes: [fin('shed', { wall: 0xe0ddd0, tall: 4 })], sign: ['CUTTING', 'INSPECTION', 'SHIPPING'] },
  storage: { room: 'open floor', back: 'back room', label: 'storage units', finishes: [fin('shed', { wall: 0xd4d0c4, tall: 3.2 })], sign: ['UNITS 1-40', 'OFFICE', 'NO DUMPING'] },
  depot: { room: 'open floor', back: 'office', label: 'trade shop', finishes: [fin('shed', { wall: 0xdedbd0, tall: 4 }), fin('shed', { wall: 0xd2d8da, tall: 4 })], sign: ['DISPATCH', 'PARTS', 'SAFETY FIRST'] },
  hall: { room: 'lobby', label: 'public office', finishes: [fin('office', { wall: 0xe6e0d0, floor: [0xcfc9bb, 'tile', 0xbfb9ab], wains: { h: 1.0, colour: 0x7a5232, pattern: 'panel', cap: 0x5a3a24 }, tall: 3 })], sign: ['INFORMATION', 'UTILITY BILLS', 'CLERK'] },
  police: { room: 'lobby', label: 'police lobby', finishes: [fin('officeBlue', { wall: 0xd8dcdf, floor: [0xb9bbb9, 'tile', 0xa9abab], wains: { h: 1.0, colour: 0x2b3e5c, cap: 0x2b3e5c }, tall: 3 })], sign: ['RECORDS', 'RING FOR SERVICE', 'NOTICE'] },
  hotel: { room: 'hotel lobby', back: 'linen store', label: 'hotel', finishes: [fin('mainPlaster', { wall: 0xdcc894, wains: { h: 1.2, colour: 0x7a4a24, pattern: 'bead', cap: 0x5e3819 }, floor: [0xbfb49e, 'plain', 0x7a4636], ceiling: 'plaster', trim: 0x6e4220, tall: 3.4 })], sign: ['HOTEL OFFICE', 'COFFEE SHOP'] },
  // Lodging photos: the Days Inn's blue wall and tiled desk, the Super 8's dark laminate and slate, and the Fairfield's brown and pale wood.
  motel: { room: 'motel lobby', back: 'guest room', side: 'linen room', last: 'guest room', split: 3, label: 'motel', finishes: [
    fin('shop', { wall: 0xe8d5a4, accent: 0x44597d, floor: [0xa39b90, 'plank'], ceiling: 'plaster', trim: 0x6a5038, tall: 2.9, desk: [0x5d6771, 'tiles', 0x2f3236], seats: [0xd9503a, 0x2f8f92, 0xf1efe9] }),
    fin('shop', { wall: 0xe9e4d6, accent: 0xc9c5bb, floor: [0x5d646b, 'slate'], wains: { h: 1.0, colour: 0x2e2724, pattern: 'panel', cap: 0x231d1b }, trim: 0x2e2724, tall: 2.9, desk: [0x453c38, 'plain', 0xe4e2dc], seats: [0x1f1d1c, 0x7a3a22, 0x7d5149] }),
    fin('shop', { wall: 0xe2d8c4, accent: 0x5a3227, floor: [0xcaa572, 'plank'], trim: 0x5a3a26, tall: 3, desk: [0xe6dfd0, 'plain', 0x6b4327], seats: [0x9cb84a, 0x7a3f22, 0xd8b98a] })], sign: ['FRONT DESK', 'BREAKFAST 6-10', 'CHECK-OUT 11 AM'] },
  care: { room: 'lounge', back: 'resident room', side: 'linen room', last: 'resident room', split: 3, label: 'senior living', finishes: [fin('shop', { wall: 0xe6dcc6, accent: 0x6f8a7c, floor: [0x8a7d6c, 'carpet'], ceiling: 'plaster', trim: 0xf2eee3, tall: 2.9, wains: { h: 0.95, colour: 0xeae3d2, pattern: 'panel', cap: 0xd9cfb8 }, seats: [0x6f8a7c, 0x5a3a26, 0x7c5a3a] })], sign: ['WELCOME HOME', 'DINNER 5 PM', 'BINGO TUESDAY'] },
  bank: { room: 'banking hall', back: 'private office', last: 'vault', split: 3, label: 'bank', finishes: [
    fin('shop', { wall: 0xe6dfcf, accent: 0x21406b, floor: [0xd6d0c2, 'marble'], trim: 0x4a2c1a, wains: { h: 1.05, colour: 0x6b4327, pattern: 'panel', cap: 0x4a2c1a }, tall: 3.3 }),
    fin('shop', { wall: 0xe9e5d8, accent: 0x2f5b46, floor: [0xcfc8b8, 'tile', 0xbdb5a3], trim: 0x3f2a1c, wains: { h: 1.05, colour: 0x4f3423, pattern: 'panel', cap: 0x3a2417 }, tall: 3.2 })], sign: ['TELLERS', 'LOANS', 'SAFE DEPOSIT'] },
  // PC's Elkhorn Steakhouse: dark boards under pale plaster, red brick behind the booths, green tables, the bar with its stained-glass fan.
  steak: { room: 'dining room', back: 'kitchen', label: 'steakhouse', finishes: [fin('main', { wall: 0x4a3324, upper: { y: 2.5, colour: 0xdcd3bf }, wains: { h: 1.15, colour: 0x3a2619, pattern: 'bead', cap: 0x7a4a26 }, brick: 'left', floor: [0x64898a, 'carpet'], ceiling: 'plaster', trim: 0x3a2618, accent: 0x7a1f22, tall: 3.4 })], sign: ['STEAKS', 'PLEASE WAIT TO BE SEATED', 'BAR'] },
  liquor: { room: 'shop floor', back: 'stockroom', label: 'smoke and liquor shop', finishes: [fin('vinyl', { accent: 0xb23a2e }), fin('vinyl', { wall: 0xe2ddd0, accent: 0x2f5b46 })], goods: ['bottles', 'bottles', 'drinks', 'snacks'], sign: ['COLD BEER', 'WINE & SPIRITS', 'UNDER 21 NOT SERVED'] },
  workwear: { room: 'shop floor', back: 'stockroom', label: 'boot and work clothes store', finishes: [fin('shop', { wall: 0xe3d7c0, floor: [0x8f6238, 'board'], accent: 0x7a4a24, tall: 3.2 })], goods: ['workwear', 'workwear', 'tools'], sign: ['BOOTS', 'WORK WEAR', 'BOOT REPAIR'] },
  market: { room: 'shop floor', back: 'stockroom', label: 'market', finishes: [fin('main', { wall: 0xe8e2d2, accent: 0x3f6b4a, floor: [0xcfc9bb, 'tile', 0x9a9488] })], goods: ['pantry', 'snacks', 'household', 'candy'], sign: ['FRESH EGGS', 'PRODUCE', 'BREAD'] },
  paint: { room: 'shop floor', back: 'mixing room', label: 'paint store', finishes: [fin('vinyl', { accent: 0x1f4f8a, tall: 3.2 })], goods: ['paint', 'paint', 'tools'], sign: ['COLOR MATCHING', 'STAIN', 'WALLPAPER'] },
  radio: { room: 'front office', back: 'studio', label: 'radio station', finishes: [fin('officeBlue', { accent: 0x8c2a2f }), fin('office', { accent: 0x2f5b86 })], sign: ['ON AIR', 'REQUEST LINE', 'FARM REPORT 6 AM'] },
  dojo: { room: 'training floor', back: 'locker room', label: 'martial arts school', finishes: [fin('main', { wall: 0xe4e2dc, accent: 0x9c2224, floor: [0x3f5670, 'plain'], ceiling: 'black' })], sign: ['BOW BEFORE THE MAT', 'KIDS CLASS 5 PM', 'NO SHOES'] },
  cleaners: { room: 'shop floor', back: 'pressing room', label: 'dry cleaner', finishes: [fin('shop', { wall: 0xe4e8e6, accent: 0x2f7f93 })], sign: ['SHIRT LAUNDRY', 'READY BY 5', 'PICK UP HERE'] },
  cards: { room: 'shop floor', back: 'back room', label: 'card shop', finishes: [fin('main', { wall: 0xdfe0dc, accent: 0xb23a2e, floor: [0x7d8287, 'carpet'] })], sign: ['SPORTS CARDS', 'WE BUY CARDS', 'GAME NIGHT FRIDAY'] },
  kitchens: { room: 'showroom', back: 'warehouse', label: 'kitchen and bath showroom', finishes: [fin('shop', { wall: 0xece8de, accent: 0x7a2a24, floor: [0xb59a78, 'plank'], tall: 3.1 })], sign: ['CABINETS', 'COUNTERTOPS', 'FREE ESTIMATES'] },
  monuments: { room: 'showroom', back: 'engraving shop', label: 'monument works', finishes: [fin('shop', { wall: 0xdcd8cd, floor: [0x8b8a86, 'slab'], accent: 0x3d4a55 })], sign: ['GRANITE', 'ENGRAVING', 'BRONZE PLAQUES'] },
  billiards: { room: 'billiard hall', back: 'kitchen', label: 'billiard hall', finishes: [fin('main', { wall: 0x3c5a52, wains: { h: 1.1, colour: 0x4a2f1e, pattern: 'bead', cap: 0x32200f }, floor: [0x5c4334, 'board'], ceiling: 'black', accent: 0x8c2a2f })], sign: ['BILLIARDS', 'BOARD GAMES', 'COFFEE BAR'] },
  firehouse: { room: 'engine bay', back: 'crew room', label: 'fire station', finishes: [fin('shed', { wall: 0xdedcd4, wains: { h: 1.3, colour: 0xa3261f, cap: 0x6d1a16 }, floor: [0xa6a49e, 'slab'], accent: 0xa3261f, tall: 4.6 })], sign: ['ENGINE 1', 'KEEP BAY CLEAR', 'VISITORS SIGN IN'] },
  snacks: { room: 'shop floor', back: 'kitchen', label: 'concession stand', finishes: [fin('shop', { wall: 0xe9e3d0, accent: 0xb23a2e, floor: [0xb7b3aa, 'slab'] })], goods: ['snacks', 'candy'], sign: ['HOT DOGS', 'LEMONADE', 'POPCORN'] },
  courthouse: { room: 'entrance hall', label: 'courthouse', finishes: [{ wall: 0xeee9da, floor: [0xd9d6c8, 'mosaic', 0x6f8a78], ceiling: 'plaster', trim: 0xa5692e, tall: 3.9, wains: { h: 1.35, colour: 0xb9b19a, pattern: 'marble', cap: 0xa79f88 }, windows: 'office' }], sign: ['RECORDER OF DEEDS', 'COLLECTOR', 'CIRCUIT CLERK'] },
};

/** Named places, first match wins. Whole words only: "Days Inn" once missed every rule and "Workwear" was a farm store. */
const NAMED = [
  [/\b(Inn|Motel|Suites|Super 8)\b/i, 'motel'], [/\bBank\b/i, 'bank'], [/\bPawn\b/i, 'antiques'], [/^El Toro/i, 'mexican'], [/China Garden/i, 'buffet'],
  [/Steakhouse/i, 'steak'], [/Applebee/i, 'grill'], [/Smoke Shop|Tobacco|Liquor|7th Heaven/i, 'liquor'],
  [/Country Carpet|James Carpet/i, 'carpet'], [/Furniture/i, 'furniture'], [/Fabrics/i, 'quilts'],
  [/\bFord\b|Chrysler|Chevrolet|Auto Sales/i, 'dealer'], [/\bTires?\b|Muffler|Collision|Body Shop|Service Center/i, 'garage'],
  [/\bAnimal\b|Veterinary/i, 'vet'], [/Surgical|\bClinic\b|Medical|Dental|Dentist|Chiropract|\bEye/i, 'clinic'],
  [/\bLowe.s\b|Hardware|\bLumber\b|Outdoor Power/i, 'hardware'], [/Workwear|Bootery/i, 'workwear'], [/Tractor Supply|\bMFA\b|\bAgri/i, 'farm'],
  [/Auto Parts|O.Reilly/i, 'parts'], [/Fitness|\bGym\b/i, 'gym'], [/T-Mobile|Verizon|AT&T/i, 'phones'],
  [/Eagle Stop|Casey|\bBP\b|\bFuel\b|Cenex/i, 'fuel'], [/Hy-Vee/i, 'grocery'], [/Tunnel Wash|Car Wash/i, 'wash'],
  [/Insurance|State Farm|\bClaims?\b|Financial|H&R|Century 21|Realty/i, 'insurance'], [/Defender|\bLaw\b/i, 'law'],
  [/\bHair\b|\bSalon\b/i, 'salon'], [/\bBarber\b/i, 'barber'], [/Funeral/i, 'chapel'], [/\bPolice\b/i, 'police'], [/City Hall/i, 'hall'],
  [/\bLegion\b|\bLodge\b|\bHall$/i, 'lodge'], [/Barnabas|Villas|Auction|Training/i, 'office'],
  [/Heating|Cooling|Air Conditioning|Plumbing|Electric Cooperative|Construction|Utilities/i, 'depot'],
  [/\bTool\b|\bSMC\b|Engineering/i, 'machine'], [/\bGloves?\b/i, 'sewing'], [/\bStorage\b/i, 'storage'],
  [/\bFoods\b|\bMills\b|Bottling/i, 'warehouse'], [/Concessions/i, 'snacks'],
];

/** Nameless buildings whose real front is painted on the outside: the inside matches the sign. */
const BY_ID = new Map([
  [353727776, 'law'], [203179482, 'donuts'], [346465686, 'florist'], [857651857, 'salon'], [751885508, 'gifts'],
  [192479683, 'cafe'], [628793519, 'cards'], [68913671, 'office'], [813781062, 'garage'], [807907856, 'furniture'],
  [778750936, 'office'], [625987948, 'phones'], [695738044, 'office'], [597931264, 'gifts'], [180556277, 'boutique'],
  [396332311, 'bank'], [994151741, 'antiques'], [357559889, 'bank'], [352523547, 'bank'], [991000055, 'bank'],
  [1011393046, 'hotel'], [564517815, 'hall'], [209164303, 'office'], [6309284, 'steak'], [831041775, 'motel'],
  [-23022415, 'office'], // the sales office on the lot east of North Washington Street, photo 6232
]);

/** The same for shops opened from street photos and the rest of the painted signs, but the finish varies along the row. */
const BY_FRONT = new Map(Object.entries({
  gifts: [47505043, 243711446, 776226163, 424088805, 934141412], office: [903212549, 634797243, 517044497, 310358329, 1071969586, 171422117],
  clinic: [315952429, 701122951, 991893068], grill: [896348714, 506056956], antiques: [459755846, 929590365], boutique: [782667166, 11333234],
  garage: [86373853, 712639676, 616722624, 672263021, 708492164, 369819679], insurance: [5138079, 124526699, 8909734], gym: [1009731876, 119710342],
  depot: [691161548, 694583175, 1023041081, 441080311, 161131952, 682162580, 19943536], furniture: [295551719], phones: [266463290],
  storage: [421929577, 953610057, 986566895, 132984767, 748493050], warehouse: [149892152, 639948248, 114964599, 1009792456], lodge: [275700734],
  dealer: [10714621, 780767946], barber: [68583614], hardware: [86595394, 563552874, 263695230], machine: [261980550], wash: [935129334], vet: [951370401],
  care: [138], market: [472827175], radio: [1014092373, 469810449], dojo: [485216769], cleaners: [743911827], kitchens: [402009066],
  paint: [674446778], monuments: [880051900], billiards: [46801552], firehouse: [104748739],
}).flatMap(([key, ids]) => ids.map((id) => [id, key])));

/** Rooms furnished after a photograph of their own, in a kind most of which are invented: Images and City Hall. */
const PHOTOGRAPHED = new Set([857651857, 564517815]);
/** Chains whose own photographs differ: which of the kind's finishes each one has. */
const FINISH = new Map([[831041775, 0], [1465172215, 1], [973222365, 2], [842972618, 2]]);
BY_FRONT.set(1465172215, 'motel');

/**
 * What a building is known to be from its sign, its name or its photographs, or null when nothing says. A few businesses
 * are houses on the map (the Fairfield Inn, a bank branch, the Elks Lodge): interiors.js opens those as shops too.
 */
export function knownTrade(building) {
  if (building.homeLoft || building.ownedHome) return null; // a flat upstairs carries the shop's id, and an older purchase may be a shop today: both are homes
  const { id, placeKind } = building, name = building.venueName || building.name || '';
  return (Object.hasOwn(PLACE_KINDS, placeKind ?? '') ? placeKind : BY_ID.get(id) ?? BY_FRONT.get(id)) ?? (name && NAMED.find(([re]) => re.test(name))?.[1]) ?? null;
}

/** What a door and the notice behind it call a known business: its own name, or its kind; null for any other building. */
export function tradeName(building) {
  const key = knownTrade(building);
  return key ? (building.venueName || building.name || '').split(' - ').pop() || PLACE_KINDS[key].label : null;
}

const DOWNTOWN = ['gifts', 'antiques', 'office', 'boutique', 'barber', 'books', 'insurance', 'cafe', 'quilts', 'law', 'music', 'salon'];
const CORRIDOR = ['office', 'parts', 'clinic', 'insurance', 'garage', 'salon', 'hardware', 'phones', 'farm', 'gifts', 'cafe', 'depot'];
const WORKS = ['warehouse', 'machine', 'depot', 'garage', 'storage', 'warehouse'];
const SQUARE = [[90, 335], [1515, 1870]];

export function placeHash(id) {
  let h = Math.imul((Number(id) || 0) ^ 0x5bd1e995, 0x9e3779b1) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b) >>> 0;
  return (h ^ (h >>> 13)) >>> 0;
}

/**
 * The kind of place a plain public building is, or null when another module draws its interior.
 * `venue` is the building's program in interiors.js when it has one (those keep their own rooms).
 * @returns {{key: string, finish: object, seed: number, sign: string[], goods: string[]|null, title: string}|null}
 */
export function placeFor(building, { kind, store = null } = {}) {
  if (!['commercial', 'industrial', 'civic'].includes(kind)) return null;
  const seed = placeHash(building.id), name = building.venueName || building.name || '';
  const marked = building.placeKind || BY_ID.has(building.id) || BY_FRONT.has(building.id);
  let key = !marked && store?.kind === 'fuel' ? 'fuel' : knownTrade(building);
  if (!key) {
    const [x, z] = building.poly[0];
    const square = x > SQUARE[0][0] && x < SQUARE[0][1] && z > SQUARE[1][0] && z < SQUARE[1][1];
    const list = kind === 'industrial' ? WORKS : kind === 'civic' ? ['hall'] : square ? DOWNTOWN : CORRIDOR;
    // Position decides as well as the id, so a row of shops with neighbouring ids still varies.
    key = list[(seed + Math.floor(x / 9) * 5 + Math.floor(z / 7) * 3) % list.length];
  }
  const k = PLACE_KINDS[key], known = FINISH.get(building.id) ?? (building.serviceVenue || BY_ID.has(building.id) ? 0 : (seed >>> 3) % k.finishes.length); // a photographed place takes the first
  return { key, seed, photo: PHOTOGRAPHED.has(building.id), sells: !!building.serviceVenue, base: kind === 'civic' && !PUBLIC.has(key) ? 'commercial' : kind, title: name, sign: k.sign, goods: k.goods ?? null, finish: k.finishes[known] };
}

/** Finishes for buildings whose rooms interiors.js already plans by venue type. */
const TYPED = {
  coffeehouse: fin('main', { brick: 'right', wall: 0x3f4447, accent: 0x2f3336, floor: [0x8a5f3c, 'board'], tall: 3 }),
  diner: fin('shop', { accent: 0xa3352e, floor: [0xe0dccf, 'tile', 0x3a3d40] }),
  grocery: PLACE_KINDS.grocery.finishes[0],
  'general store': fin('vinyl', { accent: 0xd9a51f, tall: 3.3 }),
  'convenience shop': fin('vinyl', { accent: 0x1f7a4d }),
  laundromat: fin('shop', { wall: 0xdde7e6, accent: 0x2f7f93 }),
  'resale shop': fin('shop', { wall: 0xe5dcc8, floor: [0x9a8f80, 'slab'] }),
  'drive-in': fin('shop', { wall: 0xe7ead9, accent: 0x3b7a5f }),
  pizzeria: fin('shop', { wall: 0xe6e3dc, accent: 0x24588f }),
  'pizza market': fin('shop', { wall: 0xe9e2d2, accent: 0xb3261e }),
  'auto parts showroom': fin('big', { tall: 3.6, ceiling: 'grid', windows: 'shop', accent: 0x22405f }),
  'real estate office': fin('office', { accent: 0x4e6b5a }),
  'employment center': fin('officeBlue'),
  'service garage': fin('shed', { tall: 4 }),
  showroom: fin('big', { tall: 3.6, ceiling: 'grid', windows: 'shop' }),
  'recreation hall': fin('big', { tall: 4 }),
  salon: PLACE_KINDS.salon.finishes[0],
  'public office': fin('office'),
  'buffet restaurant': PLACE_KINDS.buffet.finishes[0],
  library: fin('office', { wall: 0xe6dfce, floor: [0x66707a, 'carpet'] }),
  'art gallery': fin('main'),
};
const TYPED_SIGNS = {
  coffeehouse: ['ESPRESSO', 'COLD BREW', 'ORDER HERE'], diner: ['PIE', 'BREAKFAST', 'SPECIALS'], grocery: ['DAIRY', 'PRODUCE', 'MEAT'],
  'general store': ['SAVE TIME', 'SEASONAL', 'PAY HERE'], 'convenience shop': ['PAY HERE', 'HOT COFFEE', 'ATM INSIDE'],
  laundromat: ['CHANGE', 'FOLDING ONLY', 'LAST WASH 9 PM'], pizzeria: ['CARRYOUT', 'TWO TOPPINGS', 'PICK UP'],
  'pizza market': ['PIZZA', 'HOT COFFEE', 'PAY HERE'], 'drive-in': ['SHAKES', 'TENDERLOIN', 'ROOT BEER'],
  salon: ['WALK-INS', 'COLOR & CUT', 'TANNING'], 'resale shop': ['VINYL', 'RESALE', 'AS IS'],
};

/** The finish of a building with a planned program (coffeehouse, diner, grocery and so on), or null. */
export function typedFinish(venue, id = 0) {
  if (id === 428) return null; // the photographed coffeehouse has its own finish (venue-interior-finishes.js)
  const finish = Object.hasOwn(TYPED, venue ?? '') ? TYPED[venue] : null;
  return finish && { key: 'typed', seed: placeHash(id), title: '', sign: TYPED_SIGNS[venue] ?? [], goods: venue === 'grocery' ? PLACE_KINDS.grocery.goods : null, finish };
}

// ---------- rooms ----------

const MIN = 2.4;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

const PUBLIC = new Set(['hall', 'police', 'courthouse']); // rooms with a lobby and offices
const SMALL = new Set(['salon', 'barber', 'office', 'insurance', 'clinic', 'vet', 'law', 'bank', 'radio']), LODGING = new Set(['motel', 'care']);
const NAMES = { commercial: ['shop floor', 'back room'], industrial: ['open floor', 'back room'], civic: ['lobby', 'office'] };

/**
 * Bands front to back for a place, in the form interiors.js `plan` returns. Rooms keep the names the
 * rest of the game looks for (shop floor, back room, lobby, office); `use` says what the room is here.
 */
export function placeBands(place, A, B, doorX = 0) {
  const kind = PLACE_KINDS[place.key], [main, back] = NAMES[place.base] ?? NAMES.commercial;
  const single = (use, depth = B, spine = false, name = main) => ({ depth, rooms: [{ name, use, w: A }], spine });
  if (place.key === 'courthouse' && A >= 22 && B >= 16) {
    const front = B * 0.62;
    return [{ depth: front, spine: false, rooms: [{ name: 'office', use: 'recorder’s office', w: A * 0.23 }, { name: 'lobby', use: 'entrance hall', w: A * 0.54 }, { name: 'office', use: 'collector’s office', w: A * 0.23 }] },
      single('county courtroom', B - front, false, 'courtroom')];
  }
  if (place.base === 'civic') {
    if (B < 5.4) return [single('lobby')];
    const lobby = clamp(B * 0.42, 2.8, 7.5), n = clamp(Math.floor(A / 4.2), 1, 5);
    return [single('lobby', lobby, true), { depth: B - lobby, spine: false, rooms: Array.from({ length: n }, () => ({ name: back, use: 'office', w: A / n })) }];
  }
  if (B < 6.6) return [single(kind.room)];
  const stay = LODGING.has(place.key);
  if ((SMALL.has(place.key) || stay) && A >= 16 && B >= 11.5 && A * B > (stay ? 180 : 300)) {
    // A practice in a big building: a waiting room of ordinary size, a room either side, a hallway and the rooms off it.
    // A motel is the same with a bigger lobby and a corridor of guest rooms.
    const front = clamp(B * (stay ? 0.46 : 0.42), 5.6, stay ? 9 : 7.6), hall = 1.9, w = clamp(A * (stay ? 0.6 : 0.48), 9, stay ? 17 : 13);
    let left = clamp(doorX - w / 2, -A / 2, A / 2 - w) + A / 2, right = A - w - left;
    if (left < 3.4) { right += left; left = 0; } if (right < 3.4) { left += left ? right : 0; right = 0; }
    // A wing is whole guest rooms, 4.2 to 5.2 m wide: in a narrower one nobody gets past the beds. The lobby has the rest.
    if (stay) { const whole = (side) => Math.min(side, Math.max(1, Math.floor(side / 4.2)) * 5.2); left = whole(left); right = right ? whole(Math.max(4.2, right)) : 0; }
    const side = (use, width) => { // the wide side of an inn is more guest rooms
      const count = stay ? Math.max(1, Math.ceil(width / 5.2 - 1e-6)) : 1;
      return width > 0 ? Array.from({ length: count }, (_, i) => ({ name: back, use: i ? kind.back : use, w: width / count })) : [];
    };
    const rest = B - front - hall, rows = (depth, widths, last) => ({ depth, spine: false, rooms: widths.map((w, i) => ({ name: back, use: w === hall ? 'hallway' : i === widths.length - 1 ? last : i % 3 === 2 && !stay ? 'office' : kind.back, w })) });
    const even = (count, width) => Array.from({ length: count }, () => width / count), corridor = { depth: hall, spine: true, rooms: [{ name: back, use: 'hallway', w: A }] };
    // A deep inn has a second corridor behind the first row of rooms, with a passage through to it.
    const across = (width, depth) => Math.max(2, Math.round(width / 4.4), Math.ceil(width * depth / 46)); // guest rooms of 46 m² at most
    const wing = stay && rest > 11.6 ? (rest - hall) / 2 : 0, n = stay ? Math.max(3, across(A, wing || rest)) : clamp(Math.floor(A / 5), 3, 6), inner = across(A - hall, wing), west = Math.ceil(inner / 2), each = (A - hall) / inner;
    return [{ depth: front, spine: false, rooms: [...side(kind.side ?? 'office', left), { name: main, use: kind.room, w: A - left - right }, ...side(kind.back, right)] },
      corridor, ...(wing ? [rows(wing, [...even(west, west * each), hall, ...even(inner - west, (inner - west) * each)], kind.back), { ...corridor }] : []),
      rows(wing || rest, even(n, A), kind.last ?? 'supply room')];
  }
  // A deep Main Street shop keeps most of its length for the public.
  const rear = clamp(B * (B > 18 ? 0.24 : 0.28), MIN, place.key === 'dealer' ? 8 : 6);
  const n = kind.split ? clamp(Math.floor(A / 3.6), 1, kind.split) : 1;
  return [single(kind.room, B - rear, n > 1), { depth: rear, spine: false, rooms: Array.from({ length: n }, (_, i) => ({ name: back, use: n > 1 && i === n - 1 ? kind.last ?? kind.back : kind.back, w: A / n })) }];
}

// ---------- furniture ----------

const hit = (a, b, m = 0) => Math.abs(a.x - b.x) < (a.w + b.w) / 2 + m && Math.abs(a.z - b.z) < (a.d + b.d) / 2 + m;
const EPS = 1e-6;
/** The gap between two pieces. */
const apart = (a, b) => Math.hypot(Math.max(0, Math.abs(a.x - b.x) - (a.w + b.w) / 2), Math.max(0, Math.abs(a.z - b.z) - (a.d + b.d) / 2));

/** Puts furniture in one room, keeping doorways and the first steps from the entrance clear. */
class Fit {
  constructor(room, keepOut, props, seed, exitX) {
    Object.assign(this, { room, keepOut, props, exitX, s: (seed % 2147483646) + 1, loose: new Set() }); // loose: what stands free on the floor
    this.x0 = room.x - room.w / 2 + 0.11; this.x1 = room.x + room.w / 2 - 0.11;
    this.z0 = room.z - room.d / 2 + 0.11; this.z1 = room.z + room.d / 2 - 0.11;
    this.w = this.x1 - this.x0; this.d = this.z1 - this.z0;
    this.cx = room.x; this.cz = room.z;
  }
  rnd() { return (this.s = (this.s * 48271) % 2147483647) / 2147483647; }
  pick(list) { return list[Math.floor(this.rnd() * list.length) % list.length]; }
  /** A prop of kind [kind, look] centred at x, z; `len` along its front, `dep` front to back. */
  at(kind, look, x, z, len, dep, h, rot = 0, more = null) {
    const side = Math.abs(Math.sin(rot)) > 0.5;
    // Collision and sight stop at 2.2 m, under the lintels; anything drawn taller says so.
    const p = { kind, x, z, w: side ? dep : len, d: side ? len : dep, h: Math.min(h, 2.2), rot, look, ...(h > 2.2 ? { tall: h } : {}), ...more };
    if (p.x - p.w / 2 < this.x0 - EPS || p.x + p.w / 2 > this.x1 + EPS || p.z - p.d / 2 < this.z0 - EPS || p.z + p.d / 2 > this.z1 + EPS) return null;
    if (this.keepOut.some(k => hit(p, k)) || this.props.some(q => hit(p, q, -0.004))) return null;
    this.props.push(p);
    return p;
  }
  /** As `at`, but a piece the room is known for shuffles along rather than going missing. */
  near(kind, look, x, z, ...rest) {
    for (const dx of [0, 0.6, -0.6, 1.3, -1.3, 2.1, -2.1, 3, -3, 4.2, -4.2]) for (const dz of [0, 0.4, 0.8, 1.2, -0.4]) { const p = this.at(kind, look, x + dx, z + dz, ...rest); if (p) return p; }
    return null;
  }
  nearBack(kind, look, x, len, dep, h, more) {
    for (const dx of [0, 0.7, -0.7, 1.5, -1.5, 2.4, -2.4, 3.4, -3.4]) { const p = this.back(kind, look, x + dx, len, dep, h, more); if (p) return p; }
    return null;
  }
  /** Where along the back wall `len` fits clear of its doors, as near the middle as it goes; null when nowhere. */
  backSpot(len) {
    const doors = this.keepOut.filter((k) => Math.abs(k.z - this.z1) < k.d / 2 + 0.5);
    for (let dx = 0; dx < this.w / 2; dx += 0.3) for (const x of [this.cx + dx, this.cx - dx]) if (x - len / 2 >= this.x0 && x + len / 2 <= this.x1 && !doors.some((k) => Math.abs(k.x - x) < (k.w + len) / 2)) return x;
    return null;
  }
  back(kind, look, x, len, dep, h, more) { return this.at(kind, look, x, this.z1 - dep / 2, len, dep, h, 0, more); }
  front(kind, look, x, len, dep, h, more) { return this.at(kind, look, x, this.z0 + dep / 2, len, dep, h, Math.PI, more); }
  /** Against a side wall (s = -1 left, 1 right), facing into the room. */
  side(s, kind, look, z, len, dep, h, more) { return this.at(kind, look, s < 0 ? this.x0 + dep / 2 : this.x1 - dep / 2, z, len, dep, h, s < 0 ? Math.PI / 2 : -Math.PI / 2, more); }
  /** A run of the same thing along a wall; `gap` between pieces. */
  run(wall, kind, look, len, dep, h, { from = 0, to = 1, gap = 0, max = 99, more = null } = {}) {
    const along = wall === 'back' || wall === 'front', L = along ? this.w : this.d, o = along ? this.x0 : this.z0;
    const a = o + L * from, b = o + L * to, n = Math.min(max, Math.floor((b - a + gap + EPS) / (len + gap)));
    const pad = (b - a - n * len - (n - 1) * gap) / 2;
    let placed = 0;
    for (let i = 0; i < n; i++) {
      const c = a + pad + len / 2 + i * (len + gap), m = typeof more === 'function' ? more(i) : more;
      const p = wall === 'back' ? this.back(kind, look, c, len, dep, h, m) : wall === 'front' ? this.front(kind, look, c, len, dep, h, m)
        : this.side(wall === 'left' ? -1 : 1, kind, look, c, len, dep, h, m);
      if (p) placed++;
    }
    return placed;
  }
  /** Rows and columns over part of the room (fractions), each piece `len` x `dep`. */
  grid(kind, look, len, dep, h, { x = [0, 1], z = [0, 1], gapX = 1.2, gapZ = 1.2, rot = 0, max = 60, more = null } = {}) {
    const a = this.x0 + this.w * x[0], b = this.x0 + this.w * x[1], c = this.z0 + this.d * z[0], e = this.z0 + this.d * z[1];
    const side = Math.abs(Math.sin(rot)) > 0.5, w = side ? dep : len, d = side ? len : dep;
    const nx = Math.max(0, Math.floor((b - a + gapX + EPS) / (w + gapX))), nz = Math.max(0, Math.floor((e - c + gapZ + EPS) / (d + gapZ)));
    const px = (b - a - nx * w - (nx - 1) * gapX) / 2, pz = (e - c - nz * d - (nz - 1) * gapZ) / 2;
    let n = 0;
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx && n < max; i++) {
      const m = typeof more === 'function' ? more(i, j) : more;
      const p = this.at(kind, look, a + px + w / 2 + i * (w + gapX), c + pz + d / 2 + j * (d + gapZ), len, dep, h, rot, m);
      if (p) { this.loose.add(p); n++; }
    }
    return n;
  }
  /** As `grid`, but each piece is two standing back to back. */
  pairs(kind, look, len, dep, h, o = {}) {
    const n = this.props.length;
    this.grid(kind, look, len, dep * 2, h, o);
    for (const p of this.props.splice(n)) for (const k of [0, 1]) {
      const rot = p.rot + k * Math.PI, a = Math.sin(rot), b = -Math.cos(rot), side = Math.abs(a) > 0.5;
      const half = { ...p, x: p.x + a * dep / 2, z: p.z + b * dep / 2, ...(side ? { w: dep } : { d: dep }), rot };
      this.props.push(half); this.loose.add(half);
    }
  }
  /** Takes back what stands free on the floor and shuts a door or a piece in, until everything can be walked up to. */
  tidy(from, doors) {
    const { room, props, loose } = this, gone = (p) => { loose.delete(p); props.splice(props.indexOf(p), 1); };
    for (let round = 0; round < 12; round++) {
      const here = props.slice(from), reach = reachOf(room, { x: this.exitX, z: this.z0 + 0.6 }, here, { step: 0.2, body: 0.34 }), shut = here.filter((p) => !reach?.beside(p, 0.6));
      for (const d of doors) if (!reach?.beside({ x: d.x, z: d.z, w: 0.6, d: 0.6 }, 0.6)) shut.push({ x: d.x, z: d.z, w: d.h ? 1 : 0.2, d: d.h ? 0.2 : 1 });
      const out = new Set(shut.map((p) => loose.has(p) ? p : here.filter((q) => loose.has(q)).sort((a, b) => apart(p, a) - apart(p, b)).find((q) => apart(p, q) < 0.9)).filter(Boolean));
      if (!out.size) return;
      out.forEach(gone);
    }
  }
  /** How many of something belong here: `base` in an ordinary room, one for every `per` m² in a bigger one. */
  many(base, per) { return clamp(Math.round(this.w * this.d / per), base, base * 4); }
  /** Shelving lines running away from the door, with a cross aisle every few metres. */
  aisles(place, h, { x = [0, 1], z = [0, 1], dep = 0.92, gap = 1.7, seg = 3.6, max = 14, dark = false } = {}) {
    const goods = place.goods ?? ['pantry'];
    const c = this.z0 + this.d * z[0], e = this.z0 + this.d * z[1], span = e - c;
    const rows = Math.max(1, Math.round(span / (seg + 1.6))), len = Math.min(seg, (span - (rows - 1) * 1.6) / rows);
    if (len < 1.4) return 0;
    return this.grid('rack', 'gondola', len, dep, h, { x, z, gapX: gap, gapZ: 1.6, rot: Math.PI / 2, max, more: (i, j) => ({ goods: goods[(i + j * 2) % goods.length], ...(dark && { dark }) }) });
  }
}

const chairs = (f, wall, colour, o = {}) => f.run(wall, 'chair', 'waiting', 0.62, 0.6, 0.86, { gap: 0.04, max: 5, more: { colour }, ...o });
const plant = (f, x, z) => f.at('plant', 'plant', x, z, 0.5, 0.5, 1.35);
const corners = (f) => { plant(f, f.x0 + 0.3, f.z0 + 0.3); plant(f, f.x1 - 0.3, f.z0 + 0.3); };

/** A counter for the way in: across the back of a shallow room, on the freer side of a deep one. */
function till(f, look, { len = 2.4, dep = 0.7, h = 0.98, colour, deep = 0.3, clerk = 1.15 } = {}) {
  const more = { colour }, s = f.exitX > f.cx ? -1 : 1;
  if (f.d > 7.5 && f.w > 4.6) {
    const z = f.z0 + Math.max(2.9, f.d * deep), x = s < 0 ? f.x0 + clerk + dep / 2 : f.x1 - clerk - dep / 2;
    const p = f.at('counter', look, x, z, len, dep, h, -s * Math.PI / 2, more);
    if (p) return p;
  }
  for (const u of [0.5, 0.3, 0.7, 0.2, 0.8]) {
    const p = f.at('counter', look, f.x0 + f.w * u, f.z1 - clerk - dep / 2, Math.min(len, f.w - 1.9), dep, h, 0, more);
    if (p) return p;
  }
  return f.back('counter', look, f.cx, Math.min(len, f.w - 1.9), dep, h, more);
}

const desks = (f, o = {}) => f.grid('table', 'desk', 1.6, 1.75, 0.76, { gapX: 1.3, gapZ: 1.1, max: 6, ...o });

/**
 * A café with the room of a small-town diner: a long counter with stools before the pass to the kitchen, booths back to
 * back along the side walls and under the front windows, tables between, and the till by the way out.
 */
function diner(f, colour) {
  const s = f.exitX > f.cx ? -1 : 1, deep = f.d > 7, vinyl = { colour, table: 0xd8d0be }, L = clamp(f.w * 0.36, 4.2, 9), mid = f.backSpot(L) ?? f.cx;
  // The counter: 1.1 m for whoever is behind it, and an open end toward the till.
  const bar = f.near('bar', 'diner-counter', mid, f.z1 - 1.98, L, 0.7, 1.0, 0, { colour });
  if (bar) {
    f.back('back-bar', 'pass-window', bar.x, 3.2, 0.34, 2.2, { colour });
    f.nearBack('back-bar', 'coffee-bar', bar.x - 2.8, 2.2, 0.5, 2.1); f.nearBack('fridge', 'pie-case', bar.x + 2.1, 0.8, 0.66, 1.85);
    const n = Math.floor((L - 0.3) / 0.72);
    for (let i = 0; i < n; i++) f.at('bar-stool', 'diner-stool', bar.x + (i - (n - 1) / 2) * 0.72, bar.z - 0.72, 0.4, 0.4, 0.74, 0, { colour });
  }
  // The till stands on the freer side of the way out, or at the counter's end where the room is shallow.
  const till = (...at) => f.at('counter', 'cafe-counter', at[0], at[1], 2.4, 0.76, 1.08, at[2], { colour });
  if (!(deep && till(f.exitX + s * 3.1, f.z0 + 3.1, s * -Math.PI / 2))) for (const k of [-s, s]) if (till((bar?.x ?? f.cx) + k * (L / 2 + 2.3), f.z1 - 1.98, 0)) break;
  f.front('shelf', 'jukebox', f.exitX + s * 1.95, 0.86, 0.58, 1.55); f.front('table', 'gumballs', f.exitX - s * 1.65, 0.56, 0.36, 1.2);
  // Booths: the benches stand back to back, open to the aisle.
  const booths = (n, put) => { for (let i = 0; i < n; i++) put(0.95 + i * 1.86); };
  for (const x of [f.x0 + 0.7, f.x1 - 0.7]) booths(Math.floor((f.d - 1.6) / 1.86), (z) => f.at('booth', 'booth', x, f.z0 + 1.5 + z, 1.36, 1.84, 1.1, 0, vinyl));
  booths(Math.floor((f.w - 3.1) / 1.86), (x) => f.at('booth', 'booth', f.x0 + 1.5 + x, f.z0 + 0.7, 1.36, 1.84, 1.1, Math.PI / 2, vinyl));
  // Tables fill what is left between them, with room to pull a chair back.
  const x = [2.4 / f.w, 1 - 2.4 / f.w], z0 = 2.5, z1 = f.d - 3.6;
  if (z1 - z0 > 1.9) f.grid('dining-set', 'four-top', 1.15, 1.95, 0.76, { x, z: [z0 / f.d, z1 / f.d], gapX: 1.25, gapZ: 0.95, max: 14, more: { colour: 0x7a5636, table: 0xd8d0be } });
}

/** Images on Washington Street, as in its photograph. */
function imagesSalon(f) {
  const n = f.d > 8 ? 6 : 4;
  till(f, 'desk-dark', { colour: 0x1f1d1c, len: 2.4, h: 1.08 });
  f.run(f.d > f.w ? 'left' : 'back', 'vanity', 'styling', 1.7, 1.55, 2.1, { from: 0.14, gap: 0.25, max: n });
  if (Math.min(f.w, f.d) > 9) f.run(f.d > f.w ? 'back' : 'left', 'vanity', 'styling', 1.7, 1.55, 2.1, { from: 0.3, gap: 0.3, max: 4 });
  chairs(f, 'front', 0x1f1d1c); f.run('right', 'chair', 'dryer-chair', 0.8, 0.85, 1.5, { from: 0.55, to: 1, gap: 0.3, max: 3 });
  f.run('right', 'shelf', 'slatwall', 1.6, 0.32, 2.1, { to: 0.4, max: 1, more: { goods: 'care' } });
}

const ROOMS = {
  gifts(f, p) {
    till(f, 'till', { colour: 0x7f9a8c });
    f.run('left', 'shelf', 'hutch', 1.5, 0.42, 2.0, { gap: 0.25 }); f.run('right', 'shelf', 'hutch', 1.5, 0.42, 2.0, { gap: 0.25 });
    f.run('back', 'shelf', 'hutch', 1.5, 0.42, 2.0, { gap: 0.2 });
    const big = f.w * f.d > 200; if (big) f.pairs('shelf', 'hutch', 1.5, 0.42, 2.0, { x: [0.1, 0.9], z: [0.56, 0.88], gapX: 1.5, gapZ: 1.6, max: 14, more: (i, j) => ({ n: i + j }) });
    f.grid('table', 'gift-table', 1.5, 0.85, 0.78, { x: big ? [0.1, 0.9] : [0.2, 0.8], z: [0.24, big ? 0.5 : 0.92], gapX: 1.4, gapZ: 1.3, max: f.many(8, 24) });
  },
  antiques(f, p) {
    till(f, 'till', { colour: 0x5a3a26 });
    f.run('left', 'shelf', 'cabinet', 1.3, 0.48, 2.05, { gap: 0.3 }); f.run('right', 'shelf', 'hutch', 1.5, 0.42, 2.0, { gap: 0.35 });
    f.run('back', 'shelf', 'cabinet', 1.3, 0.48, 2.05, { gap: 0.3 });
    if (f.w * f.d > 150) f.pairs('shelf', 'cabinet', 1.3, 0.48, 2.05, { x: [0.1, 0.9], z: [0.44, 0.74], gapX: 1.6, gapZ: 1.7, max: 12, more: (i, j) => ({ n: i + j }) });
    f.grid('table', 'gift-table', 1.5, 0.85, 0.78, { x: [0.14, 0.86], z: [0.22, 0.6], gapX: 1.4, gapZ: 1.3, max: f.many(4, 40) });
    f.grid('chair', 'rocker', 0.72, 0.8, 1.05, { x: [0.22, 0.78], z: [0.66, 0.94], gapX: 1.2, gapZ: 1.2, max: f.many(4, 60) });
  },
  mall(f, p) {
    f.near('service counter', 'till', f.x0 + 1.15 + 0.38, f.z0 + Math.max(4.2, f.d * 0.2), 2.6, 0.76, 1.0, Math.PI / 2, { colour: 0x853235 });
    f.near('table', 'sleigh', f.x1 - 1.35, f.z0 + 1.15, 2.1, 1.3, 1.35, Math.PI); f.near('plant', 'tree', f.x1 - 3.1, f.z0 + 0.75, 0.95, 0.95, 2.1);
    f.run('left', 'shelf', 'hutch', 1.5, 0.42, 2.0, { from: 0.36, gap: 0.3 }); f.run('right', 'shelf', 'cabinet', 1.3, 0.48, 2.05, { from: 0.18, gap: 0.4 });
    f.run('back', 'shelf', 'hutch', 1.5, 0.42, 2.0, { gap: 0.3 });
    f.grid('table', 'gift-table', 1.5, 0.85, 0.78, { x: [0.24, 0.8], z: [0.36, 0.94], gapX: 1.6, gapZ: 1.5, max: 9 });
    f.grid('chair', 'rocker', 0.72, 0.8, 1.05, { x: [0.55, 0.85], z: [0.2, 0.34], gapX: 1.0, max: 2 });
  },
  boutique(f, p) {
    till(f, 'till', { colour: 0x2b2e31 });
    f.run('left', 'dress-rail', 'wall-rail', 1.8, 0.5, 2.1, { gap: 0.15 }); f.run('right', 'shelf', 'slatwall', 1.8, 0.32, 2.2, { gap: 0.1 });
    f.run('back', 'fitting-mirror', 'fitting', 1.2, 0.5, 2.1, { gap: 0.4, max: 3 });
    f.grid('dress-rail', 'rail', 1.5, 0.6, 1.45, { x: [0.2, 0.8], z: [0.24, 0.9], gapX: 1.3, gapZ: 1.35, max: f.many(8, 20) });
    f.front('gown-form', 'mannequin', f.x0 + 0.55, 0.5, 0.5, 1.7); f.front('gown-form', 'mannequin', f.x1 - 0.55, 0.5, 0.5, 1.7);
  },
  books(f) {
    till(f, 'till', { colour: 0x4b3628 });
    f.run('left', 'shelf', 'books', 1.6, 0.36, 2.2, { gap: 0.02 }); f.run('right', 'shelf', 'books', 1.6, 0.36, 2.2, { gap: 0.02 }); f.run('back', 'shelf', 'books', 1.6, 0.36, 2.2, { gap: 0.02 });
    f.grid('shelf', 'books', 1.6, 0.6, 1.4, { x: [0.24, 0.76], z: [0.3, 0.9], gapX: 1.3, gapZ: 1.5, max: 8, more: { free: true } });
    f.front('sofa', 'armchair', f.x0 + 0.6, 0.9, 0.85, 0.9, { colour: 0x6d7a55 });
  },
  music(f) {
    till(f, 'till', { colour: 0x34495c });
    f.run('left', 'shelf', 'guitars', 1.8, 0.34, 2.2, { gap: 0.1 }); f.run('right', 'shelf', 'books', 1.6, 0.36, 1.5, { gap: 0.1 });
    f.nearBack('table', 'piano', f.cx, 1.5, 0.65, 1.2); f.grid('record-crate', 'bins', 1.5, 0.9, 0.95, { x: [0.25, 0.75], z: [0.3, 0.8], gapX: 1.4, gapZ: 1.5, max: 6 });
  },
  quilts(f) {
    till(f, 'till', { colour: 0x8f6f9a, len: 2.8 });
    for (const w of ['left', 'right', 'back']) f.run(w, 'shelf', 'bolts', 1.6, 0.42, 1.8, { gap: 0.03 });
    f.grid('table', 'bolt-table', 1.6, 0.95, 0.9, { x: [0.24, 0.76], z: [0.28, 0.86], gapX: 1.4, gapZ: 1.4, max: 6 });
  },
  florist(f) {
    till(f, 'till', { colour: 0x6f8f63 });
    f.run('left', 'flower-stand', 'blooms', 1.6, 0.6, 1.2, { gap: 0.2 }); f.run('right', 'fridge', 'cooler', 1.1, 0.72, 2.0, { gap: 0.02, max: 4, more: { goods: 'flowers' } });
    f.run('back', 'shelf', 'hutch', 1.5, 0.42, 2.0, { gap: 0.2 });
    f.grid('flower-stand', 'blooms', 1.5, 0.8, 1.0, { x: [0.25, 0.75], z: [0.3, 0.8], gapX: 1.3, gapZ: 1.3, max: 5 }); corners(f);
  },
  salon(f, p) {
    if (p.photo) return imagesSalon(f);
    // Reception by the way in, waiting chairs under the window, stations on the walls and in the middle, basins at the back.
    const s = f.exitX > f.cx ? -1 : 1, desk = { colour: 0x1f1d1c }, station = [1.7, 1.55, 2.1];
    if (f.d < 5 || !f.at('counter', 'desk-dark', f.exitX + s * 2.9, f.z0 + 2.7, 2.2, 0.7, 1.08, s * -Math.PI / 2, desk)) till(f, 'desk-dark', { ...desk, len: 2.4, h: 1.08 });
    chairs(f, 'front', 0x1f1d1c, s > 0 ? { from: 0.5, to: 0.8 } : { from: 0.2, to: 0.5 }); f.front('shelf', 'slatwall', s > 0 ? f.x1 - 1.1 : f.x0 + 1.1, 1.6, 0.32, 2.1, { goods: 'care' });
    f.run('back', 'vanity', 'basin-chair', 0.8, 1.35, 1.15, { ...(s > 0 ? { from: 0.68 } : { to: 0.32 }), gap: 0.3, max: 4 });
    f.run('back', 'vanity', 'styling', ...station, { gap: 0.3, max: 6 }); for (const w of ['left', 'right']) f.run(w, 'vanity', 'styling', ...station, { from: 0.3, to: 0.96, gap: 0.3, max: 4 });
    if (f.d > 7.2 && f.w > 9) f.pairs('vanity', 'styling', ...station, { x: [0.24, 0.76], z: [0.42, 0.72], gapX: 0.5, gapZ: 1.7, max: f.many(2, 60) });
    f.run('front', 'chair', 'dryer-chair', 0.8, 0.85, 1.5, { ...(s > 0 ? { to: 0.4 } : { from: 0.6 }), gap: 0.3, max: 3 }); corners(f);
  },
  barber(f) {
    f.run(f.d > f.w ? 'left' : 'back', 'vanity', 'styling', 1.8, 1.55, 2.1, { from: 0.14, gap: 0.3, max: 4, more: { colour: 0x7a2f2b } });
    chairs(f, f.d > f.w ? 'right' : 'front', 0x7a2f2b); till(f, 'till', { colour: 0x5a3322, len: 1.8 });
  },
  office(f) {
    till(f, 'reception', { colour: 0x6b4a33, len: 2.6, h: 1.08 });
    chairs(f, 'front', 0x4f5f66); chairs(f, 'left', 0x4f5f66, { from: 0.05, to: 0.4 });
    desks(f, { x: [0.1, 0.9], z: [0.5, 1], max: 6 }); f.run('back', 'shelf', 'files', 0.95, 0.5, 1.35, { gap: 0.02, max: 8 }); corners(f);
  },
  insurance(f) {
    chairs(f, 'front', 0x2f4a66); desks(f, { x: [0.06, 0.94], z: [0.28, 0.85], max: 6 });
    till(f, 'reception', { colour: 0x33567a, len: 2.2, h: 1.08 });
    f.run('back', 'shelf', 'files', 0.95, 0.5, 1.35, { gap: 0.02, max: 6 }); f.nearBack('shelf', 'books', f.x1 - 0.9, 1.6, 0.36, 1.9); corners(f);
  },
  law(f) {
    till(f, 'reception', { colour: 0x5b3a22, len: 2.2, h: 1.08 });
    f.front('sofa', 'sofa', f.exitX > f.cx ? f.x0 + 1.05 : f.x1 - 1.05, 1.9, 0.85, 0.85, { colour: 0x5a3322 });
    f.run('right', 'shelf', 'books', 1.6, 0.36, 2.2, { from: 0.35, gap: 0.03, max: 6 });
    f.grid('table', 'meeting', 2.4, 1.9, 0.76, { x: [0.1, 0.8], z: [0.55, 0.95], max: 1 }); desks(f, { x: [0.1, 0.8], z: [0.3, 0.6], max: 2 }); corners(f);
  },
  clinic(f) {
    till(f, 'reception', { colour: 0x8fa9a3, len: 3.2, h: 1.1 });
    chairs(f, 'front', 0x476a74, { to: 0.45 }); chairs(f, 'front', 0x476a74, { from: 0.55 }); chairs(f, 'left', 0x476a74, { from: 0.1, to: 0.6 });
    if (f.w * f.d > 60) {
      const s = f.exitX > f.cx ? -1 : 1; f.nearBack('case', 'fish-tank', f.cx, 1.4, 0.46, 1.4); f.nearBack('shelf', 'water-cooler', f.cx + 2.2, 0.36, 0.36, 1.35); f.near('table', 'play-table', s > 0 ? f.x1 - 1.3 : f.x0 + 1.3, f.z0 + 2.2, 1.1, 1.1, 0.5);
      for (const w of ['left', 'right']) f.side(w === 'left' ? -1 : 1, 'shelf', 'brochures', f.z0 + f.d * 0.74, 0.9, 0.4, 1.4);
    }
    f.pairs('chair', 'waiting', 0.62, 0.6, 0.86, { x: [0.2, 0.7], z: [0.36, 0.66], gapX: 0.04, gapZ: 1.7, max: f.many(6, 14), more: { colour: 0x476a74 } }); f.front('table', 'side-table', f.cx, 0.7, 0.6, 0.5); corners(f);
  },
  vet(f) {
    till(f, 'red-desk', { colour: 0x9d2b27, len: 3.4, h: 1.12, deep: 0.45 });
    chairs(f, 'front', 0xa3332c, { to: 0.45 }); chairs(f, 'front', 0xa3332c, { from: 0.55 });
    f.run('left', 'shelf', 'slatwall', 1.8, 0.32, 2.1, { from: 0.1, to: 0.9, gap: 0.12, more: { goods: 'pets', bare: 0xf1efe9 } });
    f.run('right', 'shelf', 'slatwall', 1.8, 0.32, 2.1, { from: 0.55, to: 1, gap: 0.12, more: { goods: 'pets', bare: 0xf1efe9 } });
    f.grid('rack', 'sacks', 1.4, 0.9, 0.8, { x: [0.12, 0.5], z: [0.35, 0.8], gapX: 1.6, gapZ: 1.5, max: 4 });
  },
  dealer(f) {
    const n = clamp(Math.floor((f.w - 4) / 4.4), 1, 3);
    for (let i = 0; i < n; i++) f.near('car', 'car', f.x0 + 1.6 + (f.w - 3.2) * (i + 0.5) / n, f.z0 + f.d * 0.47, 2.1, 4.7, 1.5, (i % 2 ? 1 : 0) * Math.PI, { car: ['truck', 'suv', 'sedan'][i % 3], colour: [0xa3261f, 0x27405e, 0xc9ccce][i % 3] });
    f.run('back', 'sales-desk', 'desk', 1.6, 1.6, 0.76, { gap: 1.2, max: 4 }); till(f, 'till', { colour: 0x1f4f9e, len: 2.4 });
    chairs(f, 'left', 0x23272b, { from: 0.5, to: 0.9 }); f.side(1, 'chair', 'wagon-bench', f.z0 + f.d * 0.42, 1.9, 0.95, 1.9);
    corners(f); f.front('shelf', 'brochures', f.x1 - 1.4, 0.8, 0.4, 1.4);
  },
  garage(f) {
    till(f, 'till', { colour: 0x8e2b26, len: 2.2 }); chairs(f, 'front', 0x23272b, { from: 0.55, max: 4 });
    const n = clamp(Math.floor((f.w - 3) / 5), 1, 3);
    for (let i = 0; i < n; i++) f.near('car', 'lift', f.x0 + 1.4 + (f.w - 2.8) * (i + 0.5) / n, f.z0 + f.d * 0.62, 2.9, 4.8, 2.2, 0, { car: ['suv', 'truck', 'sedan'][(i + 1) % 3], colour: [0x2f3b46, 0x4b5a3f, 0x8a8f94][i % 3], up: i % 2 ? 0.25 : 1 });
    f.run('back', 'tool-bench', 'bench', 2.2, 0.72, 1.7, { gap: 0.3 }); f.run('left', 'tire-display', 'tyres', 2.0, 0.62, 2.0, { from: 0.35, gap: 0.2, max: 4 });
    f.run('right', 'tool-bench', 'chest', 1.1, 0.6, 1.3, { from: 0.3, gap: 0.5, max: 4 });
  },
  hardware(f, p) { store(f, p, 1.85, 0xb4231f); },
  farm(f, p) { store(f, p, 1.7, 0x9a2f22, true); },
  parts(f, p) {
    f.near('parts-counter', 'till', f.cx, f.z1 - 1.5, Math.min(7, f.w * 0.55), 0.75, 1.02, 0, { colour: 0x2d6b3f });
    f.run('back', 'shelf', 'boxes', 1.8, 0.45, 2.2, { gap: 0.02 }); f.aisles(p, 1.5, { x: [0.1, 0.9], z: [0.2, 0.72], max: 8 });
    f.run('left', 'shelf', 'slatwall', 1.8, 0.32, 2.2, { from: 0.15, to: 0.8, gap: 0.02, more: { goods: 'auto' } }); f.run('right', 'rack', 'gondola', 2.2, 0.5, 2.0, { from: 0.15, to: 0.8, gap: 0.05, more: { goods: 'auto' } });
  },
  gym(f) {
    till(f, 'till', { colour: 0x3a2b52, len: 2.2 });
    f.run('front', 'treadmill', 'treadmill', 0.9, 1.9, 1.45, { gap: 0.35, max: 10 }); f.run('left', 'weight-rack', 'dumbbells', 2.2, 0.7, 1.1, { from: 0.3, gap: 0.2 });
    f.run('back', 'plate-loaded-press', 'cable', 1.6, 1.5, 2.1, { gap: 0.6, max: 5 }); f.grid('bench-press', 'bench-press', 1.5, 1.8, 1.25, { x: [0.2, 0.8], z: [0.38, 0.78], gapX: 1.3, gapZ: 1.3, max: 6 });
  },
  phones(f) {
    f.run('left', 'shelf', 'slatwall', 1.8, 0.32, 2.1, { gap: 0.3, more: { goods: 'phones' } }); f.run('right', 'shelf', 'slatwall', 1.8, 0.32, 2.1, { gap: 0.3, more: { goods: 'phones' } });
    till(f, 'till', { colour: 0xe8e6e1, len: 2.6 });
    if (f.w * f.d > 160) { // a bigger store: accessories along the back, desks to sit down at, sofas for whoever waits
      f.run('back', 'shelf', 'slatwall', 1.8, 0.32, 2.1, { gap: 0.4, more: { goods: 'phones' } }); f.grid('sales-desk', 'desk', 1.6, 1.75, 0.76, { x: [0.12, 0.88], z: [0.68, 0.94], gapX: 2.2, gapZ: 1.2, max: f.many(3, 90), more: (i) => ({ n: i }) });
      f.pairs('sofa', 'sofa', 1.9, 0.85, 0.85, { x: [0.12, 0.88], z: [0.5, 0.66], gapX: 6, max: 3, more: { colour: 0x4b5258 } });
    }
    f.grid('display-case', 'phone-table', 1.8, 0.8, 0.92, { x: [0.12, 0.88], z: f.w * f.d > 160 ? [0.2, 0.5] : [0.24, 0.68], gapX: 1.7, gapZ: 1.5, max: f.many(6, 34) }); chairs(f, 'front', 0x35383b, { max: 3 });
  },
  furniture(f) { showroom(f, false); },
  carpet(f) { showroom(f, true); },
  mexican(f) {
    // The tiled pass with its clay roof stands at the back; the order counter is in front of it.
    f.nearBack('order-pass', 'arch-pass', f.cx, Math.min(9, f.w - 3.6), 0.7, 2.95);
    f.near('service counter', 'tile-counter', f.exitX > f.cx ? f.x0 + 1.5 : f.x1 - 1.5, f.z0 + 2.6, 2.1, 0.72, 1.08, 0, { colour: 0x7b2422 });
    f.run('left', 'booth', 'booth', 1.35, 1.85, 1.1, { from: 0.42, to: 1, gap: 0.12, more: { colour: 0x6b3a22 } }); f.run('right', 'booth', 'booth', 1.35, 1.85, 1.1, { from: 0.42, to: 1, gap: 0.12, more: { colour: 0x6b3a22 } });
    f.near('table', 'half-wall', f.cx, f.z0 + f.d * 0.5, Math.min(6, f.w * 0.26), 0.2, 1.12, 0);
    f.grid('dining-set', 'four-top', 1.15, 1.95, 0.76, { x: [0.12, 0.88], z: [0.2, 0.84], gapX: 0.95, gapZ: 0.75, max: 16, more: { colour: 0xa2682f } }); corners(f);
  },
  buffet(f) {
    f.near('service counter', 'tile-counter', f.exitX > f.cx ? f.x0 + 1.6 : f.x1 - 1.6, f.z0 + 1.6, 2.2, 0.72, 1.08, 0, { colour: 0x5a2a22 });
    // Three islands side by side, running away from the door as in the photo.
    const L = clamp(f.d - 4.6, 2.4, 6); for (let i = 0; i < 3; i++) f.near('steam-table', 'buffet', f.cx + (i - 1) * 3.1, f.z0 + 2.5 + L / 2, L, 1.25, 1.5, Math.PI / 2, { seed: i });
    for (const s of ['left', 'right']) f.run(s, 'booth', 'booth', 1.35, 1.85, 1.1, { from: 0.36, gap: 0.12, more: { colour: 0x5e1a20 } });
    f.run('back', 'booth', 'booth', 1.35, 1.85, 1.1, { from: 0.06, to: 0.94, gap: 0.14, more: { colour: 0x5e1a20 } });
    f.grid('dining-set', 'four-top', 1.15, 1.95, 0.76, { x: [0.1, 0.9], z: [0.3, 0.8], gapX: 1.0, gapZ: 0.8, max: 8, more: { colour: 0x2b1d18, dark: true } }); corners(f);
  },
  grill(f) {
    f.near('bar', 'pub-bar', f.cx, f.z1 - 1.75, Math.min(9, f.w - 3), 0.75, 1.1, 0, { colour: 0x4a3626 }); f.nearBack('back-bar', 'back-bar', f.cx, Math.min(8, f.w - 3), 0.45, 2.2);
    const n = Math.floor(Math.min(9, f.w - 3) / 0.75);
    for (let i = 0; i < n; i++) f.near('bar-stool', 'stool', f.cx + (i - (n - 1) / 2) * 0.75, f.z1 - 2.45, 0.42, 0.42, 0.78, 0, { colour: 0xa32a22 });
    for (const s of ['left', 'right']) f.run(s, 'booth', 'booth', 1.35, 1.85, 1.1, { to: 0.72, gap: 0.1, more: { colour: 0x2b2f33 } });
    f.grid('dining-set', 'four-top', 1.15, 1.95, 0.76, { x: [0.16, 0.84], z: [0.16, 0.66], gapX: 1.0, gapZ: 0.8, max: 12, more: { colour: 0x1f2326 } });
  },
  cafe(f, p) {
    if (f.w > 13 && f.d > 5.4) return diner(f, p.finish.accent);
    till(f, 'cafe-counter', { colour: 0x55706b, len: 3.2, dep: 0.8, h: 1.1 }); f.run('back', 'back-bar', 'coffee-bar', 2.2, 0.5, 2.1, { gap: 0.1, max: 2 });
    const right = f.exitX > f.cx, aisle = 2.85 / f.w; // the booths' depth and a way along them
    f.run(right ? 'right' : 'left', 'booth', 'booth', 1.35, 1.85, 1.1, { from: 0.12, to: 0.8, gap: 0.12, max: 5, more: { colour: 0x7c2f2a } });
    f.grid('dining-set', 'two-top', 0.75, 1.75, 0.76, { x: right ? [0.12, 1 - aisle] : [aisle, 0.88], z: [0.2, 0.75], gapX: 1.0, gapZ: 0.8, max: 9, more: { colour: 0x7a5636 } }); corners(f);
  },
  donuts(f) {
    f.near('service counter', 'donut-case', f.cx, f.z0 + Math.min(4.9, f.d * 0.42), Math.min(5.2, f.w - 2.2), 0.86, 1.32, 0);
    f.nearBack('fridge', 'cooler', f.cx + 0.2, 1.2, 0.72, 2.05, { goods: 'drinks' }); f.nearBack('rack', 'bun-rack', f.cx + 1.55, 0.75, 0.62, 1.8); f.nearBack('rack', 'bun-rack', f.cx + 2.45, 0.75, 0.62, 1.8);
    f.nearBack('shelf', 'coffee-bar', f.cx - 2.2, 2.0, 0.5, 2.0); f.run('left', 'dining-set', 'two-top', 0.75, 1.75, 0.76, { to: 0.32, gap: 0.5, max: 2, more: { colour: 0x7a5636 } });
    f.run('right', 'dining-set', 'two-top', 0.75, 1.75, 0.76, { to: 0.32, gap: 0.5, max: 2, more: { colour: 0x7a5636 } }); corners(f);
  },
  fuel(f, p) {
    till(f, 'till', { colour: 0x1f7a4d, len: 2.6 }); f.run('back', 'fridge', 'cooler', 0.95, 0.72, 2.05, { gap: 0, max: 14, more: { goods: 'drinks' } });
    f.aisles(p, 1.45, { x: [0.16, 0.84], z: [0.26, 0.8], max: 8, seg: 2.8 }); f.run('left', 'shelf', 'coffee-bar', 2.2, 0.6, 2.0, { from: 0.3, to: 0.9, max: 1 }); f.run('right', 'rack', 'gondola', 2.2, 0.5, 1.8, { from: 0.4, to: 0.95, gap: 0.05, max: 2, more: { goods: 'snacks' } });
  },
  chapel(f) {
    for (const s of [-1, 1]) f.side(s, 'sofa', 'sofa', f.cz, 1.9, 0.85, 0.85, { colour: 0x6d7a75 }); f.near('table', 'side-table', f.cx, f.cz, 0.8, 0.8, 0.6);
    f.run('back', 'chair', 'waiting', 0.62, 0.6, 0.86, { gap: 0.1, more: { colour: 0x7b4d4a } }); corners(f); f.nearBack('counter', 'till', f.cx, 1.6, 0.6, 1.0, { colour: 0x5a3322 });
  },
  lodge(f) {
    f.nearBack('bar', 'pub-bar', f.cx, Math.min(5, f.w - 3), 0.75, 1.1, { colour: 0x74502f });
    f.grid('meeting table', 'folding-table', 1.9, 1.95, 0.75, { x: [0.08, 0.92], z: [0.16, 0.78], gapX: 0.9, gapZ: 0.9, max: 12 }); f.run('left', 'shelf', 'trophies', 1.6, 0.4, 1.9, { max: 2, gap: 0.6 });
  },
  wash(f, p) { till(f, 'till', { colour: 0x1d5fa8 }); f.run('left', 'fridge', 'cooler', 0.95, 0.72, 2.05, { from: 0.3, max: 2, more: { goods: 'drinks' } }); f.aisles(p, 1.4, { x: [0.25, 0.75], z: [0.3, 0.75], max: 3, seg: 2.4 }); chairs(f, 'front', 0x1d5fa8); corners(f); },
  warehouse(f) {
    f.grid('rack', 'pallets', 5.4, 1.1, 3.4, { x: [0.04, 0.96], z: [0.3, 1], gapX: 2.4, gapZ: 2.6, max: 9 }); till(f, 'till', { colour: 0x55606a, len: 2 });
    f.near('forklift', 'forklift', f.exitX > f.cx ? f.x0 + 2.2 : f.x1 - 2.2, f.z0 + 2.2, 1.3, 2.4, 2.1, Math.PI); f.run('front', 'rack', 'pallet', 1.2, 1.1, 1.0, { gap: 0.7, max: 5 });
  },
  machine(f) {
    f.grid('machine', 'lathe', 2.4, 1.1, 1.55, { x: [0.08, 0.92], z: [0.3, 0.62], gapX: 1.7, gapZ: 1.8, max: 6 }); f.grid('machine', 'mill', 1.4, 1.3, 2.2, { x: [0.1, 0.9], z: [0.66, 0.9], gapX: 2.2, gapZ: 1.8, max: 5 });
    f.run('back', 'tool-bench', 'bench', 2.2, 0.72, 1.7, { gap: 0.3 }); f.run('left', 'rack', 'bar-stock', 2.4, 0.7, 1.8, { from: 0.3, gap: 0.4 }); till(f, 'till', { colour: 0x55606a, len: 2 }); f.run('right', 'tool-bench', 'chest', 1.1, 0.6, 1.3, { from: 0.3, gap: 0.4 });
  },
  sewing(f) {
    f.grid('machine', 'sewing', 1.3, 1.25, 1.2, { x: [0.08, 0.92], z: [0.28, 0.9], gapX: 0.6, gapZ: 1.1, max: 28 }); till(f, 'till', { colour: 0x55606a, len: 2 }); f.run('left', 'shelf', 'bolts', 1.6, 0.42, 1.8, { gap: 0.1 }); f.run('right', 'rack', 'pallet', 1.2, 1.1, 1.0, { gap: 0.5 });
  },
  storage(f) {
    f.run('left', 'locker', 'unit-door', 2.6, 0.12, 2.5, { gap: 0.25 }); f.run('right', 'locker', 'unit-door', 2.6, 0.12, 2.5, { gap: 0.25 }); f.run('back', 'locker', 'unit-door', 2.6, 0.12, 2.5, { gap: 0.25 });
    till(f, 'till', { colour: 0x8c4a24, len: 1.9 });
    // Rows of units with driveways between, as wide as the hall allows.
    if (f.d > 7) f.grid('locker', 'unit-block', 5.6, 3, 2.5, { x: [2.2 / f.w, 1 - 2.2 / f.w], z: [Math.max(0.2, 3 / f.d), 1 - 2 / f.d], gapX: 2.2, gapZ: 2.3, max: 12, more: (i, j) => ({ n: 40 + (i + j * 6) * 4 }) });
    f.grid('rack', 'pallet', 1.2, 1.1, 1.0, { x: [0.3, 0.7], z: [0.4, 0.85], gapX: 2, gapZ: 2, max: 5 });
  },
  depot(f) {
    till(f, 'reception', { colour: 0x55606a, len: 2.6, h: 1.08 }); chairs(f, 'front', 0x35506b, { max: 4 });
    f.run('left', 'rack', 'shelving', 1.9, 0.6, 2.1, { from: 0.3, gap: 0.05 }); f.run('right', 'rack', 'shelving', 1.9, 0.6, 2.1, { from: 0.3, gap: 0.05 });
    f.grid('rack', 'units', 1.2, 1.1, 1.25, { x: [0.2, 0.8], z: [0.36, 0.66], gapX: 1.6, gapZ: 1.6, max: 8 }); f.run('back', 'tool-bench', 'bench', 2.2, 0.72, 1.7, { gap: 0.4 });
  },
  hall(f, p) {
    const s = f.exitX > f.cx ? -1 : 1, desk = f.near('service counter', 'reception', f.cx + s * Math.min(5, f.w * 0.24), f.z1 - 1.75, p.photo ? 3.2 : clamp(f.w * 0.2, 3.2, 6), 0.75, 1.1, 0, { colour: 0x7a5232 });
    if (!p.photo && desk && f.d > 5.5) { f.at('rack', 'rope', desk.x, desk.z - 1.7, desk.w * 0.8, 0.3, 0.98); for (const k of [-1, 1]) f.at('flag', 'flag', desk.x + k * (desk.w / 2 + 0.5), f.z1 - 0.35, 0.4, 0.4, 2.1); }
    chairs(f, 'front', 0x6b4a33, { to: 0.42 }); chairs(f, 'front', 0x6b4a33, { from: 0.58 }); f.side(-1, 'case', 'trophies', f.cz, 1.6, 0.4, 1.9); f.side(1, 'chair', 'oak-bench', f.cz, 2.1, 0.55, 0.95);
    if (p.photo) return corners(f);
    // Benches back to back for whoever waits, a stand to write at, leaflets and the water cooler.
    f.pairs('chair', 'oak-bench', 2.1, 0.55, 0.95, { x: [0.12, 0.88], z: [0.3, 0.6], gapX: 1.8, gapZ: 1.8, max: f.many(2, 50) }); f.near('table', 'writing-stand', f.cx - s * Math.min(4, f.w * 0.2), f.z1 - 2.4, 1.3, 0.55, 1.12);
    f.nearBack('shelf', 'brochures', f.cx - s * f.w * 0.3, 0.9, 0.4, 1.4); f.nearBack('shelf', 'water-cooler', f.cx - s * f.w * 0.38, 0.36, 0.36, 1.35); corners(f);
  },
  police(f) {
    f.near('counter', 'reception', f.cx, f.z1 - 1.7, 3.2, 0.75, 1.12, 0, { colour: 0x2b3e5c }); chairs(f, 'front', 0x2b3e5c, { to: 0.42 }); chairs(f, 'front', 0x2b3e5c, { from: 0.58 }); f.side(-1, 'shelf', 'brochures', f.cz, 0.8, 0.4, 1.4); f.side(1, 'case', 'trophies', f.cz, 1.6, 0.4, 1.9);
  },
  hotel(f) {
    // The Strand's lobby from its postcard and the 1942 photographs: the oak office with its pigeonholes and
    // longcase clock, square pillars, leather chairs and rockers round a terrazzo floor with a dark band.
    f.near('counter', 'oak-counter', f.cx - 3.2, f.z1 - 2.4, 3.8, 0.85, 1.1, 0); f.back('shelf', 'pigeonholes', f.cx - 3.2, 2.6, 0.34, 2.1); f.back('shelf', 'hall-clock', f.cx - 0.6, 0.5, 0.36, 2.2);
    for (const u of [0.27, 0.73]) for (const v of [0.36, 0.7]) f.near('table', 'pillar', f.x0 + f.w * u, f.z0 + f.d * v, 0.62, 0.62, 2.2, 0, { tall: 3.4 });
    for (const s of [-1, 1]) for (const v of [0.3, 0.44, 0.58]) f.side(s, 'sofa', 'armchair', f.z0 + f.d * v, 0.95, 0.9, 0.95, { colour: 0x4a2318 });
    f.grid('chair', 'rocker', 0.72, 0.8, 1.05, { x: [0.36, 0.64], z: [0.3, 0.62], gapX: 1.6, gapZ: 1.8, max: 4, more: { colour: 0x5b3217 } });
    f.grid('table', 'side-table', 0.7, 0.7, 0.7, { x: [0.12, 0.2], z: [0.3, 0.7], gapX: 1, gapZ: 2.4, max: 2 }); f.front('chair', 'oak-bench', f.x0 + 3, 2.2, 0.55, 0.98); f.front('chair', 'oak-bench', f.x1 - 3, 2.2, 0.55, 0.98); corners(f);
  },
  motel(f, p) {
    // The desk with its key rack stands one side of the lobby, breakfast the other, and armchairs by the door.
    const s = f.exitX > f.cx ? -1 : 1, [colour, front, top] = p.finish.desk, [seat, back, table] = p.finish.seats, x = f.cx + s * f.w * 0.26;
    if (s > 0 && f.w > 10.8) p.sign = [p.sign[1], p.sign[0], ...p.sign.slice(2)]; // the wall's two signs are hung from the low side: FRONT DESK over the desk
    f.near('counter', 'motel-desk', x, f.z1 - 1.95, clamp(f.w * 0.3, 2.6, 4.2), 0.85, 1.42, 0, { colour, front, top }); f.nearBack('shelf', 'key-rack', x, 1.5, 0.22, 2.0);
    f.side(-s, 'kitchen-counter', 'breakfast-bar', f.z0 + f.d * 0.56, clamp(f.d * 0.55, 2.4, 4.6), 0.66, 1.5);
    f.grid('dining-set', 'two-top', 0.8, 1.9, 0.76, { x: s > 0 ? [0.12, 0.5] : [0.5, 0.88], z: [0.24, 0.98], gapX: 0.75, gapZ: 0.6, max: 6, more: { colour: table, seat, back } });
    for (const [u, r] of [[1.0, 1], [2.9, -1]]) f.near('sofa', 'armchair', f.cx + s * (f.w / 2 - u), f.z0 + 1.7, 0.9, 0.9, 0.98, r * s * -Math.PI / 2, { colour: back }); f.near('table', 'side-table', f.cx + s * (f.w / 2 - 1.95), f.z0 + 1.7, 0.6, 0.6, 0.5);
    f.side(s, 'shelf', 'brochures', f.z0 + 3.4, 0.8, 0.4, 1.4); f.side(s, 'fridge', 'vending', f.z0 + 4.6, 0.95, 0.85, 1.85, { colour: 0x22405f }); corners(f);
  },
  care(f, p) {
    till(f, 'reception', { colour: 0x7c5a3a, len: 2.6, h: 1.08 }); const [seat, , table] = p.finish.seats;
    f.run('right', 'sofa', 'armchair', 0.95, 0.9, 0.98, { from: 0.3, gap: 0.5, max: 4, more: { colour: 0x7d5a4a } }); f.run('left', 'sofa', 'armchair', 0.95, 0.9, 0.98, { from: 0.45, gap: 0.5, max: 4, more: { colour: 0x5b6f8a } });
    f.nearBack('table', 'piano', f.cx - f.w * 0.2, 1.5, 0.65, 1.2); f.nearBack('shelf', 'books', f.cx + f.w * 0.2, 1.6, 0.36, 1.9);
    f.grid('dining-set', 'four-top', 1.15, 1.95, 0.76, { x: [0.2, 0.8], z: [0.3, 0.86], gapX: 1.1, gapZ: 0.8, max: 6, more: { colour: seat, table } }); corners(f);
  },
  bank(f) {
    const s = f.exitX > f.cx ? -1 : 1, L = clamp(f.w * 0.5, 2.6, 7);
    f.near('counter', 'teller', f.cx + s * f.w * 0.12, f.z1 - 1.8, L, 0.8, 1.1, 0, { colour: 0x6b4327 }); f.near('rack', 'rope', f.cx + s * f.w * 0.12, f.z1 - 3.7, Math.min(L, 4), 0.3, 0.98);
    f.grid('sales-desk', 'desk', 1.6, 1.75, 0.76, { x: s > 0 ? [0.02, 0.3] : [0.7, 0.98], z: [0.3, 0.98], gapX: 1.2, gapZ: 1.0, max: 3, more: { dark: true } });
    chairs(f, 'front', 0x21406b, { max: 4 }); f.side(s, 'table', 'writing-stand', f.z0 + f.d * 0.42, 1.3, 0.55, 1.12); f.side(s, 'shelf', 'brochures', f.z0 + f.d * 0.66, 0.8, 0.4, 1.4); corners(f);
  },
  steak(f) {
    // Red-capped booths under the brick wall, a brick half wall, and the bar at the back below the elk in coloured glass.
    const L = [8, 7, 6, 5, 4].find((len) => len < f.w - 3 && f.backSpot(len) !== null) ?? 4, x = f.backSpot(L) ?? f.cx, n = Math.floor(L / 0.8);
    f.near('bar', 'pub-bar', x, f.z1 - 1.75, L, 0.75, 1.1, 0, { colour: 0x33231a }); f.nearBack('back-bar', 'elk-bar', x, L, 0.45, 2.9);
    for (let i = 0; i < n; i++) f.near('bar-stool', 'stool', x + (i - (n - 1) / 2) * 0.8, f.z1 - 2.45, 0.42, 0.42, 0.78, 0, { colour: 0x8c2024 });
    f.near('table', 'half-wall', f.exitX + (f.exitX > x ? -1 : 1) * f.w * 0.2, f.z1 - 3.7, Math.min(5, f.w * 0.3), 0.22, 1.1, 0, { brick: true }); // beside the way in, not across it
    for (const w of ['left', 'right']) f.run(w, 'booth', 'booth', 1.35, 1.85, 1.1, { to: 0.74, gap: 0.1, more: { colour: 0x1f1d1c, cap: 0x8c1f27, table: w === 'left' ? 0x7a4a26 : 0x2f6a58 } });
    f.grid('dining-set', 'four-top', 1.15, 1.95, 0.76, { x: [0.2, 0.8], z: [0.18, 0.62], gapX: 1.0, gapZ: 0.8, max: 8, more: { colour: 0xa2682f, table: 0x2f6a58 } });
    f.front('case', 'trophies', f.exitX > f.cx ? f.x0 + 1.2 : f.x1 - 1.2, 1.6, 0.4, 1.9);
  },
  liquor(f, p) {
    till(f, 'till', { colour: 0x4a2f1e, len: 2.6 }); f.run('back', 'fridge', 'cooler', 0.95, 0.72, 2.05, { gap: 0, max: 12, more: { goods: 'drinks' } });
    for (const w of ['left', 'right']) f.run(w, 'rack', 'gondola', 2.2, 0.5, 2.0, { from: 0.2, to: 0.86, gap: 0.05, more: { goods: 'bottles' } }); f.aisles(p, 1.45, { x: [0.18, 0.82], z: [0.3, 0.8], max: 6, seg: 2.8 });
  },
  workwear(f, p) {
    till(f, 'till', { colour: 0x7a4a24 }); f.run('left', 'dress-rail', 'wall-rail', 1.8, 0.5, 2.1, { from: 0.2, gap: 0.15 }); f.run('right', 'rack', 'gondola', 2.2, 0.5, 2.0, { from: 0.2, gap: 0.05, more: { goods: 'workwear' } });
    f.run('back', 'shelf', 'boxes', 1.8, 0.45, 2.2, { gap: 0.02 }); f.aisles(p, 1.5, { x: [0.2, 0.8], z: [0.3, 0.72], max: 6, seg: 2.8 }); f.grid('chair', 'oak-bench', 1.8, 0.5, 0.48, { x: [0.3, 0.7], z: [0.78, 0.9], gapX: 1.4, max: 2 });
    f.front('gown-form', 'mannequin', f.x0 + 0.55, 0.5, 0.5, 1.7); f.front('gown-form', 'mannequin', f.x1 - 0.55, 0.5, 0.5, 1.7);
  },
  market(f, p) { store(f, p, 1.6, 0x3f6b4a); f.run('back', 'fridge', 'cooler', 0.95, 0.72, 2.05, { from: 0.1, to: 0.9, gap: 0.02, max: 4, more: { goods: 'dairy' } }); },
  paint(f, p) { store(f, p, 1.7, 0x1f4f8a); },
  radio(f) { ROOMS.office(f); f.front('record-crate', 'bins', f.exitX > f.cx ? f.x0 + 1.4 : f.x1 - 1.4, 1.5, 0.9, 0.95); },
  dojo(f) {
    chairs(f, 'front', 0x2a2c2e, { from: 0.55, max: 5 }); till(f, 'till', { colour: 0x9c2224, len: 1.8, deep: 0.2 }); f.run('left', 'locker', 'lockers', 1.8, 0.5, 1.9, { to: 0.4, max: 2, gap: 0.05 });
    f.run('right', 'shelf', 'trophies', 1.6, 0.4, 1.9, { from: 0.4, max: 2, gap: 0.8 }); f.run('back', 'weight-rack', 'dumbbells', 2.2, 0.7, 1.1, { max: 1 });
  },
  cleaners(f) {
    till(f, 'till', { colour: 0x2f7f93, len: 3 }); f.run('back', 'dress-rail', 'wall-rail', 1.8, 0.5, 2.1, { gap: 0.1, max: 7 });
    f.grid('dress-rail', 'rail', 1.5, 0.6, 1.45, { x: [0.12, 0.88], z: [0.5, 0.86], gapX: 1.4, gapZ: 0.9, max: 4, more: { plain: true } }); f.run('left', 'washer', null, 2.4, 0.83, 1.12, { from: 0.4, max: 2, gap: 0.05 }); chairs(f, 'front', 0x2f7f93, { max: 3 });
  },
  cards(f) {
    till(f, 'till', { colour: 0x23272b }); for (const w of ['left', 'right']) f.run(w, 'shelf', 'slatwall', 1.8, 0.32, 2.1, { from: 0.12, gap: 0.1, more: { goods: w === 'left' ? 'candy' : 'books', bare: 0xe9e6de } });
    f.grid('display-case', 'card-case', 1.7, 0.6, 1.0, { x: [0.2, 0.8], z: [0.24, 0.56], gapX: 1.3, gapZ: 1.3, max: 6 }); f.grid('meeting table', 'folding-table', 1.9, 1.95, 0.75, { x: [0.12, 0.88], z: [0.6, 0.96], gapX: 0.9, max: 3 });
  },
  kitchens(f) {
    till(f, 'reception', { colour: 0x7a2a24, len: 2.4, h: 1.08 }); const tones = [0xf1efe8, 0x7c4a28, 0x56707a, 0xb98a55];
    for (const w of ['left', 'right', 'back']) f.run(w, 'kitchen-counter', 'cabinets', 2.4, 0.6, 2.0, { from: 0.12, gap: 0.7, more: (i) => ({ colour: tones[(i + w.length) % 4] }) });
    f.grid('kitchen-counter', 'island', 2.2, 1.1, 0.94, { x: [0.24, 0.76], z: [0.36, 0.9], gapX: 1.8, gapZ: 1.8, max: 3, more: (i, j) => ({ colour: tones[(i + j + 2) % 4] }) }); f.front('sales-desk', 'desk', f.exitX > f.cx ? f.x0 + 1.4 : f.x1 - 1.4, 1.6, 1.75, 0.76);
  },
  monuments(f) {
    till(f, 'reception', { colour: 0x55606a, len: 2.2, h: 1.08 }); f.grid('museum-storefront', 'headstone', 1.1, 0.45, 1.05, { x: [0.1, 0.9], z: [0.26, 0.92], gapX: 1.3, gapZ: 1.5, max: 10, more: (i, j) => ({ tone: (i + j * 2) % 3 }) });
    f.run('back', 'shelf', 'files', 0.95, 0.5, 1.35, { max: 2, gap: 0.02 }); chairs(f, 'front', 0x55606a, { max: 3 }); corners(f);
  },
  billiards(f) {
    till(f, 'cafe-counter', { colour: 0x4a2f1e, len: 3, dep: 0.8, h: 1.1 }); f.run('back', 'back-bar', 'coffee-bar', 2.2, 0.5, 2.1, { gap: 0.1, max: 2 });
    f.grid('pool-table', null, 2.5, 1.35, 0.84, { x: [0.16, 0.84], z: [0.24, 0.84], gapX: 1.7, gapZ: 1.7, max: 6 }); f.run(f.exitX > f.cx ? 'right' : 'left', 'booth', 'booth', 1.35, 1.85, 1.1, { from: 0.2, to: 0.85, gap: 0.2, max: 4, more: { colour: 0x7c2f2a } });
  },
  firehouse(f) {
    const n = clamp(Math.floor((f.w - 2) / 5.2), 1, 3);
    for (let i = 0; i < n; i++) f.near('car', 'fire-engine', f.x0 + 1.2 + (f.w - 2.4) * (i + 0.5) / n, f.z0 + f.d * 0.56, 2.6, Math.min(8.4, f.d - 4.4), 2.2, 0, { tall: 3.1, n: i });
    f.run('left', 'locker', 'turnout', 1.8, 0.55, 2.0, { from: 0.2, gap: 0.1, max: 4 }); f.run('right', 'locker', 'turnout', 1.8, 0.55, 2.0, { from: 0.2, gap: 0.1, max: 4 }); f.front('table', 'folding-table', f.exitX > f.cx ? f.x0 + 1.5 : f.x1 - 1.5, 1.9, 1.95, 0.75);
  },
  snacks(f) {
    f.near('counter', 'cafe-counter', f.cx, f.z0 + Math.min(4, f.d * 0.55), Math.min(6, f.w - 2.4), 0.8, 1.1, 0, { colour: 0xb23a2e }); f.run('back', 'fridge', 'cooler', 0.95, 0.72, 2.05, { max: 3, gap: 0.02, more: { goods: 'drinks' } });
    f.run('back', 'back-bar', 'coffee-bar', 2.2, 0.5, 2.1, { from: 0.6, max: 1 }); f.run('left', 'rack', 'gondola', 2.2, 0.5, 1.8, { max: 1, more: { goods: 'snacks' } });
  },
  courthouse(f) {
    // Two iron stairs climb the back wall either side of the courtroom door; the vending machines,
    // the clerk's window and the long oak benches stand round the hall (2007 and 2026 photographs).
    for (const s of [-1, 1]) f.near('stair', 'iron-stair', f.cx + s * 3.15, f.z1 - 2.15, 1.75, 4.3, 3.8, 0, { side: s });
    f.side(1, 'service counter', 'vending', f.z0 + 2.1, 0.95, 0.85, 1.85, { colour: 0xa31f22 }); f.side(1, 'fridge', 'vending', f.z0 + 3.15, 0.95, 0.85, 1.85, { colour: 0x22252a });
    f.near('counter', 'oak-counter', f.x0 + 2.2, f.z0 + 2.6, 2.6, 0.75, 1.08, Math.PI / 2);
    f.side(1, 'chair', 'oak-bench', f.z0 + 5.6, 2.4, 0.6, 0.98); f.side(-1, 'chair', 'oak-bench', f.z1 - 1.6, 2.2, 0.55, 0.98);
    f.front('table', 'side-table', f.x0 + 1.0, 1.1, 0.7, 0.76); f.front('flag', 'flag', f.x1 - 0.5, 0.4, 0.4, 2.3); plant(f, f.x0 + 0.35, f.z1 - 3.2);
  },
};

function store(f, p, h, colour, sacks = false) {
  if (f.w > 14 && f.d > 9) {
    // Checkouts in a row by the way out, then the aisles.
    const s = f.exitX > f.cx ? -1 : 1;
    for (let i = 0; i < 3; i++) f.near('counter', 'checkout', f.exitX + s * (3 + i * 2.6), f.z0 + 2.7, 2.0, 0.8, 0.95, Math.PI / 2, { colour });
    f.aisles(p, h, { x: [0.05, 0.95], z: [0.34, 0.95], gap: 1.9, max: 18, seg: 4.2 });
  } else { till(f, 'till', { colour }); f.aisles(p, Math.min(h, 1.6), { x: [0.14, 0.86], z: [0.3, 0.9], max: 8, seg: 2.8 }); }
  for (const w of ['left', 'right']) f.run(w, 'rack', 'gondola', 2.4, 0.5, h + 0.2, { from: 0.25, gap: 0.03, more: (i) => ({ goods: (p.goods ?? ['tools'])[(i + (w === 'left' ? 0 : 2)) % (p.goods?.length ?? 1)] }) });
  if (sacks) f.run('front', 'rack', 'sacks', 1.4, 0.9, 0.9, { gap: 0.35, max: 6 }); else f.run('front', 'rack', 'pallet', 1.2, 0.9, 0.95, { gap: 0.6, max: 5 });
}

function showroom(f, carpets) {
  till(f, 'till', { colour: 0x6b4a33, len: 2.6, deep: 0.62 });
  if (carpets) {
    f.run('left', 'fabric-samples', 'plank-rack', 1.5, 0.75, 2.0, { from: 0.08, gap: 0.12 }); f.run('back', 'fabric-samples', 'carpet-rack', 1.5, 0.7, 1.7, { gap: 0.12 });
    f.at('chair', 'rocker', f.x0 + f.w * 0.22, f.z0 + 3, 0.72, 0.8, 1.05, -0);
  } else f.run('back', 'bed', 'bed', 1.7, 2.05, 1.1, { gap: 0.9 });
  const sets = [[0x4a4034, 'sectional'], [0x6d2f2a, 'sofa'], [0x5b6f8a, 'sofa'], [0x3b3f43, 'sectional'], [0x8a7a62, 'sofa'], [0x4e5d4c, 'sofa']];
  const x0 = f.x0 + f.w * (carpets ? 0.26 : 0.05), W = f.x1 - x0, nx = clamp(Math.floor(W / 4.6), 1, 5), nz = clamp(Math.floor((f.d - (carpets ? 3 : 5)) / 4), 1, 3);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const [colour, look] = sets[(i + j * 2) % sets.length], x = x0 + W * (i + 0.5) / nx, z = f.z0 + 2.2 + j * 4;
    f.near('sofa', look, x, z + 0.5, look === 'sectional' ? 2.7 : 2.1, look === 'sectional' ? 1.8 : 0.92, 0.86, 0, { colour });
    f.near('table', 'coffee-table', x, z - 0.95, 1.0, 0.55, 0.42); f.near('sofa', 'armchair', x - 1.65, z - 0.95, 0.9, 0.9, 0.95, Math.PI / 2, { colour }); f.near('table', 'lamp-table', x + 1.65, z - 0.75, 0.55, 0.55, 1.3);
  }
}

/** Rooms behind the public one. */
const BACK = {
  office(f) { f.at('sales-desk', 'desk', f.cx, f.cz + 0.3, 1.7, 1.75, 0.76, 0, { dark: true }); f.back('shelf', 'files', f.x0 + 0.6, 0.95, 0.5, 1.35); f.back('shelf', 'books', f.x1 - 0.95, 1.6, 0.36, 1.9); plant(f, f.x1 - 0.35, f.z0 + 0.35); },
  exam(f) { f.at('table', 'exam-table', f.cx, f.cz + 0.2, 1.8, 0.7, 0.9, Math.PI / 2); f.back('kitchen-counter', 'cabinets', f.cx, Math.min(2.4, f.w - 0.4), 0.58, 2.0, { colour: 0xe6e4dc }); f.front('chair', 'waiting', f.x1 - 0.4, 0.62, 0.6, 0.86, { colour: 0x4a5a66 }); },
  kitchen(f) { f.run('back', 'kitchen-counter', 'range', 2.2, 0.8, 1.9, { gap: 0.05, max: 6 }); f.run('left', 'fridge', 'steel-fridge', 1.3, 0.8, 2.0, { max: 2, gap: 0.1 }); f.grid('table', 'prep', 2.0, 0.8, 0.92, { x: [0.2, 0.9], z: [0, 0.55], gapX: 1.4, max: 3 }); f.run('right', 'rack', 'shelving', 1.6, 0.5, 1.9, { max: 1 }); },
  service(f) { f.at('car', 'lift', f.cx - Math.min(3.4, f.w * 0.2), f.cz + 0.2, 2.9, 4.8, 2.2, 0, { car: 'suv', colour: 0x2f3b46, up: 1 }); f.at('car', 'car', f.cx + Math.min(4.4, f.w * 0.24), f.cz + 0.2, 2.1, 4.7, 1.5, 0, { car: 'car', colour: 0x8a8f94 }); f.run('back', 'tool-bench', 'bench', 2.2, 0.72, 1.7, { gap: 0.5 }); f.run('left', 'tire-display', 'tyres', 2.0, 0.62, 2.0, { max: 2, gap: 0.2 }); f.run('right', 'tool-bench', 'chest', 1.1, 0.6, 1.3, { max: 3, gap: 0.3 }); },
  court(f) {
    f.back('sales-desk', 'judge-bench', f.cx, 4.2, 1.2, 1.5); f.at('table', 'meeting', f.cx - 3.4, f.cz + 0.6, 2.2, 1.5, 0.76); f.at('table', 'meeting', f.cx + 3.4, f.cz + 0.6, 2.2, 1.5, 0.76);
    for (const s of [-1, 1]) for (let i = 0; i < 2; i++) f.at('chair', 'oak-bench', f.cx + s * (3.2 + i * 4), f.z0 + 1.7, 3.4, 0.6, 0.98, 0); f.back('flag', 'flag', f.cx - 2.8, 0.4, 0.4, 2.3);
  },
  guest(f) {
    // Two beds with a lamp between them, the television opposite, and a desk and an armchair at the end away from the door.
    const door = f.keepOut.some((k) => Math.abs(k.x - f.cx) < f.w / 2 && Math.abs(k.z - f.z1) < 0.5), s = door ? -1 : 1, z = f.cz + s * 0.55;
    const end = (kind, look, x, ...rest) => { for (const dx of [0, 0.7, -0.7, 1.5, -1.5, 2.4, -2.4]) { const p = door ? f.front(kind, look, x + dx, ...rest) : f.back(kind, look, x + dx, ...rest); if (p) return p; } return null; };
    for (const k of [-1, 1]) f.side(1, 'bed', 'bed', z + k * 1.3, 1.5, 2.05, 1.1); f.side(1, 'table', 'lamp-table', z, 0.5, 0.5, 1.3);
    // In a narrow, deep room the television stands before the beds, not across from them: there is the way through.
    f.side(-1, 'shelf', 'tv-dresser', f.w < 3.9 ? z - s * 3 : z, 1.6, 0.5, 1.45);
    end('table', 'desk', f.x0 + 0.9, 1.3, 1.6, 0.76, { dark: true, plain: true }); end('sofa', 'armchair', f.x1 - 0.7, 0.9, 0.85, 0.95, { colour: 0x7d6a58 });
  },
  vault(f) { f.nearBack('case', 'vault-door', f.cx, 2.1, 0.5, 2.15); f.run('left', 'locker', 'deposit-boxes', 1.6, 0.45, 2.0, { gap: 0.02, max: 4 }); f.run('right', 'locker', 'deposit-boxes', 1.6, 0.45, 2.0, { gap: 0.02, max: 4 }); f.at('table', 'side-table', f.cx, f.cz, 1.1, 0.7, 0.8); },
  studio(f) {
    f.at('sales-desk', 'mixing-desk', f.cx, f.cz + 0.2, Math.min(2.4, f.w - 1.6), 1.8, 1.2, 0); f.run('left', 'shelf', 'books', 1.6, 0.36, 1.9, { max: 2, gap: 0.05 }); f.run('back', 'shelf', 'guitars', 1.8, 0.34, 2.2, { max: 1 }); f.nearBack('record-crate', 'bins', f.x1 - 1.0, 1.5, 0.9, 0.95);
  },
  store(f) { f.run('back', 'rack', 'shelving', 1.9, 0.6, 2.1, { gap: 0.05 }); f.run('left', 'rack', 'shelving', 1.9, 0.6, 2.1, { gap: 0.05, max: 3 }); f.grid('rack', 'pallet', 1.2, 1.1, 1.0, { x: [0.3, 0.9], z: [0.1, 0.5], gapX: 1.4, max: 3 }); },
};
const BACK_OF = [[/exam/, 'exam'], [/office/, 'office'], [/kitchen|bakery/, 'kitchen'], [/service bay/, 'service'], [/courtroom/, 'court'], [/guest|resident/, 'guest'], [/vault/, 'vault'], [/studio/, 'studio'], [/locker/, null]];

/** The room the public walks into: where the counter is and what the place is known for. */
export const isMain = (place, room, i) => (place.key === 'typed' ? i === 0 : room.use === (place.key === 'courthouse' ? 'entrance hall' : place.base === 'civic' ? 'lobby' : PLACE_KINDS[place.key].room));

/** Invented rooms with a floor full of loose pieces, and the wall pieces they can do without: see Fit.tidy. */
const TIDY = new Set(['salon', 'phones', 'clinic', 'hall', 'storage', 'gifts', 'antiques', 'boutique']), SPARE = new Set(['basin-chair', 'water-cooler', 'fish-tank', 'play-table', 'brochures', 'writing-stand', 'rope', 'waiting']);

/**
 * Furniture for a place's rooms (canonical frame, before interiors.js turns it to the building).
 * @param {object} place placeFor's result
 * @param {{x, z, w, d, name}[]} rooms
 * @param {{x, z, h: boolean, exit: boolean}[]} doors
 */
export function placeFurniture(place, rooms, doors) {
  const props = [];
  const keepOut = doors.map((d) => (d.h ? { x: d.x, z: d.z, w: 2.3, d: 2.5 } : { x: d.x, z: d.z, w: 2.5, d: 2.3 }));
  const exit = doors.find((d) => d.exit);
  keepOut.push({ x: exit.x, z: exit.z + 1.5, w: 1.5, d: 3 });
  rooms.forEach((room, i) => {
    const f = new Fit(room, keepOut, props, place.seed + i * 977, exit.x);
    if (isMain(place, room, i)) {
      const from = props.length;
      ROOMS[place.key](f, place);
      if (!TIDY.has(place.key) || place.photo) return;
      for (const p of props.slice(from)) if (SPARE.has(p.look)) f.loose.add(p); // not worth shutting anything in for
      f.tidy(from, doors.filter((d) => Math.abs(d.x - room.x) < room.w / 2 + 0.05 && Math.abs(d.z - room.z) < room.d / 2 + 0.05));
      return;
    }
    const back = BACK_OF.find(([re]) => re.test(room.use));
    if (room.use === 'hallway') { f.run('back', 'chair', 'waiting', 0.62, 0.6, 0.86, { gap: 2.4, max: 5, more: { colour: 0x4f5f66 } }); return; }
    if (back) { if (back[1]) BACK[back[1]](f); else { f.run('back', 'locker', 'lockers', 1.8, 0.5, 1.9, { gap: 0.05 }); f.grid('chair', 'oak-bench', 1.8, 0.5, 0.5, { max: 2 }); } } else BACK.store(f);
  });
  // The counter of a place that sells something is where the player orders.
  if (place.sells) { const desk = props.find((p) => p.kind === 'counter'); if (desk && !props.some((p) => p.kind === 'service counter')) desk.kind = 'service counter'; }
  return props;
}

const MORE = {
  grocery(f, p) {
    const s = f.exitX > f.cx ? -1 : 1;
    for (let i = 0; i < 4; i++) f.at('counter', 'checkout', f.exitX + s * (3.2 + i * 2.7), f.z0 + 1.9, 2.0, 0.8, 0.95, Math.PI / 2, { colour: 0xa9231f });
    for (const w of ['left', 'right']) f.run(w, 'fridge', 'cooler', 0.95, 0.72, 2.1, { from: 0.2, more: { goods: 'dairy' } });
    f.aisles(p, 2.1, { x: [0.1, 0.72], z: [0.42, 0.9], gap: 1.85, max: 8, seg: 5, dark: true });
    f.grid('steam-table', 'cold-island', 2.6, 1.2, 0.95, { x: [0.74, 0.94], z: [0.44, 0.9], gapX: 1.6, gapZ: 1.5, max: 4 });
  },
  'general store'(f, p) { store(f, { ...p, goods: ['household', 'pantry', 'snacks', 'care', 'candy', 'garden'] }, 1.7, 0xd9a51f); },
  'convenience shop'(f, p) { ROOMS.fuel(f, { ...p, goods: ['snacks', 'candy', 'auto', 'pantry'] }); },
  coffeehouse(f) {
    f.run('back', 'back-bar', 'coffee-bar', 2.2, 0.5, 2.1, { gap: 0.1, max: 2 }); f.run(f.exitX > f.cx ? 'left' : 'right', 'booth', 'booth', 1.35, 1.85, 1.1, { from: 0.15, to: 0.8, gap: 0.12, max: 4, more: { colour: 0x4a3a30 } });
    f.grid('dining-set', 'two-top', 0.75, 1.75, 0.76, { x: [0.12, 0.88], z: [0.16, 0.72], gapX: 1.1, gapZ: 0.9, max: 9, more: { colour: 0x8a5f3a } }); corners(f);
  },
  diner(f) {
    for (const w of ['left', 'right']) f.run(w, 'booth', 'booth', 1.35, 1.85, 1.1, { from: 0.15, gap: 0.12, more: { colour: 0xa3352e } });
    f.grid('dining-set', 'four-top', 1.15, 1.95, 0.76, { x: [0.16, 0.84], z: [0.16, 0.8], gapX: 1.1, gapZ: 0.9, max: 10 }); corners(f);
  },
  laundromat(f) { for (const w of ['left', 'right']) f.run(w, 'washer', null, 2.4, 0.83, 1.12, { gap: 0.02, max: 5 }); f.grid('table', 'fold', 2.0, 0.8, 0.92, { x: [0.25, 0.75], z: [0.3, 0.8], gapX: 1.6, gapZ: 1.8, max: 4 }); chairs(f, 'front', 0x2f7f93); f.back('fridge', 'vending', f.cx, 0.95, 0.85, 1.85, { colour: 0xa31f22 }); },
  'resale shop'(f, p) { ROOMS.antiques(f, p); },
  'real estate office'(f) { desks(f, { x: [0.1, 0.9], z: [0.3, 0.9], max: 4 }); chairs(f, 'front', 0x4e6b5a, { max: 3 }); f.grid('table', 'meeting', 2.4, 1.9, 0.76, { x: [0.05, 0.95], z: [0.2, 0.8], gapX: 6, max: 2 }); corners(f); },
  'employment center'(f) {
    f.grid('sales-desk', 'desk', 1.6, 1.75, 0.76, { x: [0.1, 0.9], z: [0.24, 0.72], gapX: 2.0, gapZ: 1.4, max: 10, more: (i) => ({ n: i }) }); chairs(f, 'front', 0x35506b, { max: 8 });
    f.run('left', 'shelf', 'brochures', 1.0, 0.4, 1.5, { gap: 0.5, max: 4 }); f.run('back', 'shelf', 'files', 0.95, 0.5, 1.35, { gap: 0.02, max: 6 }); corners(f);
  },
  // town-life.js parks the trucks for sale, and the player's own cars, on these two floors: only the walls are ours.
  'auto parts showroom'(f) {
    f.run('left', 'tire-display', 'tyres', 2.0, 0.62, 2.0, { from: 0.2, gap: 0.3, max: 4 }); f.run('right', 'shelf', 'slatwall', 1.6, 0.32, 2.1, { from: 0.2, gap: 0.3, max: 5, more: { goods: 'auto' } });
    f.run('back', 'sales-desk', 'desk', 1.6, 1.75, 0.76, { gap: 1.2, max: 3, more: { n: 1 } }); chairs(f, 'front', 0x22405f, { max: 6 }); corners(f);
  },
  'service garage'(f) {
    f.run('left', 'tire-display', 'tyres', 2.0, 0.62, 2.0, { gap: 0.3, max: 3 }); f.run('right', 'tool-bench', 'chest', 1.1, 0.6, 1.3, { gap: 0.4, max: 4 }); f.run('back', 'tool-bench', 'bench', 2.2, 0.72, 1.7, { gap: 0.4, max: 6 });
    f.run('front', 'shelf', 'shelving', 1.8, 0.6, 2.1, { gap: 0.5, max: 4 });
  },
  'drive-in'(f) { MORE.diner(f); },
  pizzeria(f) { chairs(f, 'front', 0x24588f); f.run('left', 'fridge', 'cooler', 0.95, 0.72, 2.05, { from: 0.3, max: 2, more: { goods: 'drinks' } }); f.grid('dining-set', 'two-top', 0.75, 1.75, 0.76, { x: [0.1, 0.9], z: [0.2, 0.7], gapX: 1.4, gapZ: 1, max: 6, more: { colour: 0x7a5636 } }); corners(f); },
  'pizza market'(f, p) { f.run('left', 'fridge', 'cooler', 0.95, 0.72, 2.05, { from: 0.2, more: { goods: 'drinks' } }); f.run('right', 'fridge', 'cooler', 0.95, 0.72, 2.05, { from: 0.2, more: { goods: 'dairy' } }); f.aisles({ ...p, goods: ['snacks', 'candy', 'auto', 'pantry'] }, 1.4, { x: [0.12, 0.88], z: [0.3, 0.76], max: 8, seg: 2.6 }); f.run('back', 'shelf', 'coffee-bar', 2.2, 0.6, 2.0, { max: 2, gap: 0.2 }); },
  salon(f) { for (const w of ['left', 'right']) f.run(w, 'vanity', 'styling', 1.7, 1.55, 2.1, { from: 0.2, gap: 0.3, max: 5 }); f.run('back', 'vanity', 'styling', 1.7, 1.55, 2.1, { gap: 0.3, max: 6 }); f.grid('chair', 'dryer-chair', 0.8, 0.85, 1.5, { x: [0.25, 0.75], z: [0.35, 0.65], gapX: 0.5, gapZ: 1.6, max: 10 }); chairs(f, 'front', 0x1f1d1c); },
  'public office'(f) { chairs(f, 'front', 0x4f5f66); desks(f, { x: [0.1, 0.9], z: [0.4, 0.9], max: 3 }); corners(f); },
};

/**
 * More furniture for a building whose rooms are planned by venue type: its first room is filled out
 * around the fixtures already there (which other systems use), and nothing planned is moved.
 */
export function typedFurniture(venue, place, room, doors, props) {
  const more = Object.hasOwn(MORE, venue) ? MORE[venue] : null;
  if (!more) return;
  // The better-stocked shelves replace the plain ones; counters and cases stay where they are.
  if (['grocery', 'general store', 'convenience shop'].includes(venue)) for (let i = props.length - 1; i >= 0; i--) { const p = props[i]; if (['rack', 'shelf', 'fridge'].includes(p.kind) && Math.abs(p.x - room.x) < room.w / 2 && Math.abs(p.z - room.z) < room.d / 2) props.splice(i, 1); }
  const keepOut = doors.map((d) => (d.h ? { x: d.x, z: d.z, w: 2.3, d: 2.6 } : { x: d.x, z: d.z, w: 2.6, d: 2.3 }));
  const exit = doors.find((d) => d.exit);
  // Room to stand in front of what is already there, and to walk round it.
  for (const p of props) keepOut.push({ x: p.x, z: p.z, w: p.w + 1.7, d: p.d + 1.7 });
  keepOut.push({ x: exit.x, z: exit.z + 1.5, w: 1.7, d: 3 });
  more(new Fit(room, keepOut, props, place.seed, exit.x), place);
}
