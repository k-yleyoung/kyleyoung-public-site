// Local-only: starts Brett's additions (the Starship, the Roadster, the Dale Drive car park and the Twin Towers in
// local-extras.js, and the crime module). Pause, travel, sound and calls are the game's own (see hud-roam.js).
import { Extras } from './local-extras.js';
import { Crime } from './local-crime.js';

export class LocalMenu {
  constructor(roam) {
    this.roam = roam;
    this.extras = new Extras(roam);
    this.crime = new Crime(roam);
  }
}
