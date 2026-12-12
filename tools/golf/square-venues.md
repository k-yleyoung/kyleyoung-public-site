# Downtown Chillicothe interiors

These four public rooms use original model geometry. The source photos inform the finishes, color, proportions and furnishings. The photographs stay out of the game assets. None of the venues requires a network request for a photo.

Open **Menu → Town guide & jobs → Places**, then choose **Visit** beside a venue. Use **E** near an activity or the exit, and **V** to switch views. Alternatively, walk up to the street entrance and use **E**.

## Kingdom Coffee · 701 Webster Street

The [roaster's Chillicothe photos](https://www.kcroastingco.com/chillicothe) show the inset entrance, steel-framed glazing, exposed brick, gray lounge chairs, wood window bar and violet sign above shelving on white planks. The counter and seating positions are estimates. Ordering uses the existing café wallet and health system.

## Boji Stone Café · 612 Washington Street

[My Family Travels](https://myfamilytravels.com/this-missouri-coffeehouse-doubles-as-a-bookstore-specializing-in-the-obscure-and-offbeat-817b8f64/) shows the striped awning, red curtains, framed prints and dark bookcase with face-out titles. [Rural Missouri](https://ruralmissouri.org/boji-stone-cafe/) shows red table linens and plated food. The game uses original wall art, book covers and short stories. The service counter and aisle clearance were placed for play.

## Skate-O-Rama · 813 Webster Street

The [rink's site](https://skateorama.com/) and [Mini Navigators](https://mininavigators.com/listing/skate-o-rama/) show the skating floor, blue stripe and open trusses, globe lighting, perimeter barrier and blue lobby floor. [Visit Chillicothe](https://visitchillicothe.com/listings/queen-livs-skate-o-rama/) shows the street frontage. The rental desk, marquee, skater paths and timed lap circuit are interpretations.

## Joyful Seasons · 443 Locust Street

The [commercial listing on Zillow](https://www.zillow.com/homedetails/443-Locust-St-Chillicothe-MO-64601/441799367_zpid/) shows the lettered frontage, round linen tables, dark chairs, round clock and illuminated photo bench. The [commercial historic district survey](https://mostateparks.com/sites/g/files/zuston361/files/media/pdf/2025/02/chillicothe-commercial-hd.pdf#page=14) provides context for the Locust Street row. The game represents the hall as pictured in the listing. Current occupancy and the exact room dimensions are unverified. The photo interaction saves a rendered portrait of the player's avatar locally.

## Map and verification

The building identifiers and street coordinates live in `public/golf/js/square-venues.js`. Each room has a separate layout for collisions and a view for rendering. The floor plans and furniture spacing are estimates based on the visible public areas and game footprints. Prices, menus, customers and activities are fictional.

From the repository root, run `node --import ./tests/golf/three-register.mjs --test tests/golf/square-venues.test.mjs` for the map and interaction routes. In the browser, enter from both the street and guide. Check ordering and book browsing, skate pickup and return, and save a portrait without the interaction marker. Exit each room through the entrance.
