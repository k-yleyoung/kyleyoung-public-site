// Use with `node --import ./tests/golf/three-register.mjs ...` so view modules can import 'three' in Node.
import { register } from 'node:module';

register('./three-hooks.mjs', import.meta.url);
