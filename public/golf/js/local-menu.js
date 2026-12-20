// Local-only: starts Brett's additions (the Starship, the Roadster, the Dale Drive car park and the Twin Towers in
// local-extras.js, and the crime module). Pause, travel and sound are the game's own (hud-roam.js, phone-taxi.js).
import { Extras } from './local-extras.js';
import { Phone } from './local-phone.js';
import { Banking } from './local-bank.js';
import { Crime } from './local-crime.js';

export class LocalMenu {
  constructor(roam) {
    this.roam = roam;
    this.extras = new Extras(roam);
    this.phone = new Phone(roam, this);
    this.bank = new Banking(roam);
    this.crime = new Crime(roam);
  }
}
