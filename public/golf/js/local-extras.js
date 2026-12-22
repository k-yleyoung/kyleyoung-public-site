// Local-only: the Starship behind the Dale Drive house, the Roadster, the Dale Drive car park and the Twin Towers.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

import { Launch } from './local-launch.js';
import { launchLevels, padSilhouette } from './launch-lod.js';

import { Roadster } from './local-roadster.js';

import { Tower } from './local-tower.js';

import { WorldTradeCenter } from './local-wtc.js';
import { September11 } from './local-911.js';
const EXOTICS_BASE = globalThis.document?.querySelector?.('meta[name="golf-exotics"]')?.content || '/golf/exotics/'; // set the meta tag to a bucket address to host the models elsewhere

export const ROCKET = [201, -493];

export class Extras {
  constructor(roam) {
    this.roam = roam;
    this.launch = new Launch(roam, this, ROCKET);
    this.roadster = new Roadster(roam);
    this.tower = new Tower(roam);
    this.wtc = new WorldTradeCenter(roam);
    this.wtc.init();
    this.september11 = new September11(roam, this.wtc);
    setInterval(() => this.tick(), 200);
  }

  build() {
    const scene = this.roam.vviews?.group.parent;
    if (!scene || this.built) return;
    this.built = true;
    const rocket = this.rocket = new THREE.Group();
    rocket.add(padSilhouette());
    rocket.position.set(ROCKET[0], this.roam.world.heightAt(...ROCKET), ROCKET[1]);
    scene.add(rocket);
  }

  // Request the detailed stack before reaching its 380 m LOD threshold.
  // Keep the same transform and boarding state if it arrives during launch.
  loadStack() {
    const rocket = this.rocket;
    if (!rocket || this.stackRequested) return;
    const { x, z } = this.roam.player;
    if (Math.hypot(x - ROCKET[0], z - ROCKET[1]) > 600 && !this.launch.state) return;
    this.stackRequested = true;
    new GLTFLoader().load(EXOTICS_BASE + 'starship.glb', ({ scene: model }) => {
      const box = new THREE.Box3().setFromObject(model);
      const size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3());
      const k = 60 / size.y;
      model.scale.setScalar(k);
      model.position.set(-mid.x * k, -box.min.y * k, -mid.z * k);
      model.traverse(o => { if (o.isMesh && 'metalness' in o.material) { o.material.metalness = Math.min(o.material.metalness, .35); o.material.roughness = Math.max(o.material.roughness, .4); } });
      const preview = rocket.children[0];
      rocket.add(launchLevels(model));
      rocket.remove(preview);
      preview.geometry.dispose();
      preview.material.dispose();
    }, undefined, e => console.warn('Keeping the launch pad model', e));
  }

  tick() {
    this.build();
    this.loadStack();
    this.september11.tick();
  }
}
