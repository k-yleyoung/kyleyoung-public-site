// Local-only: starts Brett's additions (the Starship, the Roadster, the Dale Drive car park and the Twin Towers in
// local-extras.js, and the crime module). Pause, travel, sound and the phone are the game's own (hud-roam.js,
// phone-taxi.js, phone-system.js).
import { Extras } from './local-extras.js';
import { Crime } from './local-crime.js';

export class LocalMenu {
  constructor(roam) {
    this.roam = roam;
    this.extras = new Extras(roam);
    this.crime = new Crime(roam);
  }
}
