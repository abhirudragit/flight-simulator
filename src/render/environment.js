import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';

/**
 * Sky, sun and haze for a clear Melbourne summer afternoon. The sun sits to the north-west,
 * as it does in the southern hemisphere in the afternoon.
 */
export function createEnvironment(scene, renderer) {
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.55;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const sky = new Sky();
  // The sky only depends on direction, so a small box that follows the camera is enough.
  sky.scale.setScalar(10000);
  sky.renderOrder = -1;
  const uniforms = sky.material.uniforms;
  uniforms.turbidity.value = 4;
  uniforms.rayleigh.value = 1.4;
  uniforms.mieCoefficient.value = 0.004;
  uniforms.mieDirectionalG.value = 0.8;

  const elevation = THREE.MathUtils.degToRad(48);
  const azimuth = THREE.MathUtils.degToRad(315); // from north, clockwise
  const sunDirection = new THREE.Vector3(
    Math.cos(elevation) * Math.sin(azimuth),
    Math.sin(elevation),
    -Math.cos(elevation) * Math.cos(azimuth),
  );
  uniforms.sunPosition.value.copy(sunDirection);
  scene.add(sky);

  const haze = new THREE.Color(0xbfd3e2);
  scene.fog = new THREE.Fog(haze, 4000, 75000);

  scene.add(new THREE.HemisphereLight(0xcfe3ff, 0x6b6a45, 1.3));
  const sun = new THREE.DirectionalLight(0xfff1dc, 2.6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const shadowCamera = sun.shadow.camera;
  shadowCamera.left = -60;
  shadowCamera.right = 60;
  shadowCamera.top = 60;
  shadowCamera.bottom = -60;
  shadowCamera.near = 1;
  shadowCamera.far = 1200;
  sun.shadow.bias = -0.0005;
  scene.add(sun, sun.target);

  /** Keeps the shadow-casting light centred on the aircraft and the sky around the camera. */
  return function follow(aircraftPosition, cameraPosition) {
    sun.target.position.copy(aircraftPosition);
    sun.position.copy(aircraftPosition).addScaledVector(sunDirection, 500);
    sky.position.copy(cameraPosition);
  };
}
