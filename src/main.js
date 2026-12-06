import * as THREE from 'three';
import './style.css';
import { createAircraftState, stepAircraft } from './sim/aircraft.js';
import { TRAINER } from './sim/aircraftConfig.js';
import { RUNWAY } from './sim/airport.js';
import { PHASE, createMission, updateMission } from './sim/mission.js';
import { InputController } from './input/inputController.js';
import { createAirplaneModel } from './render/airplaneModel.js';
import { CameraRig } from './render/cameraRig.js';
import { createWorld } from './render/world.js';
import { Hud, renderResult } from './ui/hud.js';

const PHYSICS_STEP = 1 / 120; // seconds, fixed timestep keeps the physics deterministic
const MAX_FRAME_TIME = 0.25; // avoid a "spiral of death" after a background tab

const canvas = document.querySelector('#scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

const scene = createWorld();
const camera = new THREE.PerspectiveCamera(65, 1, 0.5, 20000);
const airplane = createAirplaneModel();
scene.add(airplane.root);
const cameraRig = new CameraRig(camera, airplane);

const input = new InputController(window);
input.bindTouchButtons(document);
const hud = new Hud(document);
const startPanel = document.querySelector('#start-panel');
const resultPanel = document.querySelector('#result-panel');
const helpPanel = document.querySelector('#help-panel');

let aircraft;
let mission;
let started = false;
let paused = false;
let accumulator = 0;
let propellerAngle = 0;

function reset() {
  aircraft = createAircraftState({ z: RUNWAY.lineUpZ });
  mission = createMission();
  accumulator = 0;
  resultPanel.hidden = true;
}

function start() {
  if (!started) {
    started = true;
    startPanel.hidden = true;
  } else if (mission.phase === PHASE.SUCCESS || mission.phase === PHASE.FAILED) {
    reset();
  }
}

input.onPress('Enter', start);
input.onPress('KeyC', () => cameraRig.nextMode());
input.onPress('KeyP', () => (paused = !paused));
input.onPress('KeyH', () => (helpPanel.hidden = !helpPanel.hidden));
input.onPress('Backspace', reset);
document.querySelector('#start-button').addEventListener('click', start);
document.querySelector('#retry-button').addEventListener('click', start);
document.querySelector('#camera-button').addEventListener('click', () => cameraRig.nextMode());

function resize() {
  const { clientWidth, clientHeight } = canvas;
  renderer.setSize(clientWidth, clientHeight, false);
  camera.aspect = clientWidth / clientHeight;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);

function syncAirplane(dt) {
  const { root, propeller } = airplane;
  root.position.set(aircraft.x, aircraft.altitude, aircraft.z);
  root.rotation.set(aircraft.pitch, -aircraft.heading, -aircraft.roll);
  propellerAngle += (4 + aircraft.throttle * 60) * dt;
  propeller.rotation.z = aircraft.crashed ? 0 : propellerAngle;
}

const clock = new THREE.Clock();
function frame() {
  const frameTime = Math.min(clock.getDelta(), MAX_FRAME_TIME);
  const active =
    started && !paused && mission.phase !== PHASE.SUCCESS && mission.phase !== PHASE.FAILED;

  if (active) {
    accumulator += frameTime;
    const controls = input.controls;
    while (accumulator >= PHYSICS_STEP) {
      aircraft = stepAircraft(aircraft, controls, PHYSICS_STEP, TRAINER);
      accumulator -= PHYSICS_STEP;
    }
    mission = updateMission(mission, aircraft, TRAINER);
    if (mission.phase === PHASE.SUCCESS || mission.phase === PHASE.FAILED) {
      renderResult(resultPanel, mission);
    }
  }

  syncAirplane(active ? frameTime : 0);
  cameraRig.update(frameTime);
  hud.update(aircraft, paused ? { ...mission, message: 'Paused. Press P to resume.' } : mission, {
    braking: input.controls.brake,
    cameraMode: cameraRig.mode,
  });
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

reset();
resize();
requestAnimationFrame(frame);
