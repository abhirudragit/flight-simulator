import * as THREE from 'three';
import { createAirport } from './airportScene.js';
import { createEnvironment } from './environment.js';
import { createRegion } from './region.js';

/** Creates the scene: sky, lighting, Melbourne Airport and its surroundings. */
export function createWorld(renderer) {
  const scene = new THREE.Scene();
  const follow = createEnvironment(scene, renderer);
  scene.add(createRegion());
  scene.add(createAirport());
  return { scene, follow };
}
