import * as THREE from 'three';
import './style.css';
import { EngineSound } from './audio/engineSound.js';
import { InputController } from './input/inputController.js';
import { createAirplaneModel } from './render/airplaneModel.js';
import { CameraRig } from './render/cameraRig.js';
import { createWorld } from './render/world.js';
import { setFlaps, stepAircraft } from './sim/aircraft.js';
import { TRAINER } from './sim/aircraftConfig.js';
import { MELBOURNE } from './sim/airport.js';
import { PHASE, createMission, updateMission } from './sim/mission.js';
import { createScenario } from './sim/scenarios.js';
import { Hud, renderResult } from './ui/hud.js';

const PHYSICS_STEP = 1 / 120; // seconds, fixed timestep keeps the physics deterministic
const MAX_FRAME_TIME = 0.25; // avoid a "spiral of death" after a background tab

const canvas = document.querySelector('#scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

const { scene, follow } = createWorld(renderer);
const camera = new THREE.PerspectiveCamera(60, 1, 0.5, 90000);
const airplane = createAirplaneModel();
scene.add(airplane.root);
const cameraRig = new CameraRig(camera, airplane);

const input = new InputController(window);
input.bindTouchButtons(document);
const hud = new Hud(document);
const sound = new EngineSound();
const startPanel = document.querySelector('#start-panel');
const resultPanel = document.querySelector('#result-panel');
const helpPanel = document.querySelector('#help-panel');
const runwaySelect = document.querySelector('#runway-select');
const weatherSelect = document.querySelector('#weather-select');

let scenario;
let aircraft;
let mission;
let started = false;
let paused = false;
let accumulator = 0;
let propellerAngle = 0;

function reset() {
  scenario = createScenario(runwaySelect.value, weatherSelect.value);
  aircraft = scenario.aircraft;
  mission = createMission(scenario.runway);
  accumulator = 0;
  resultPanel.hidden = true;
}

const isFinished = () => mission.phase === PHASE.SUCCESS || mission.phase === PHASE.FAILED;

function start() {
  sound.start();
  if (!started) {
    reset();
    started = true;
    startPanel.hidden = true;
  } else if (isFinished()) {
    reset();
  }
}

function showStartPanel() {
  started = false;
  resultPanel.hidden = true;
  startPanel.hidden = false;
}

const moveFlaps = (delta) => {
  if (!isFinished()) aircraft = setFlaps(aircraft, aircraft.flapIndex + delta, TRAINER);
};

input.onPress('Enter', start);
input.onPress('KeyC', () => cameraRig.nextMode());
input.onPress('KeyP', () => (paused = !paused));
input.onPress('KeyH', () => (helpPanel.hidden = !helpPanel.hidden));
input.onPress('KeyM', () => sound.toggleMute());
input.onPress('Backspace', reset);
input.onPress('Escape', showStartPanel);
input.onPress('BracketRight', () => moveFlaps(1));
input.onPress('BracketLeft', () => moveFlaps(-1));
document.querySelector('#start-button').addEventListener('click', start);
document.querySelector('#retry-button').addEventListener('click', start);
document.querySelector('#menu-button').addEventListener('click', showStartPanel);
document.querySelector('#camera-button').addEventListener('click', () => cameraRig.nextMode());
document.querySelector('#flaps-down').addEventListener('click', () => moveFlaps(1));
document.querySelector('#flaps-up').addEventListener('click', () => moveFlaps(-1));
// Preview the chosen runway behind the start panel.
for (const select of [runwaySelect, weatherSelect]) {
  select.addEventListener('change', () => {
    reset();
    select.blur();
  });
}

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
  airplane.setFlapAngle(TRAINER.flaps[aircraft.flapIndex].degrees);
}

const timer = new THREE.Timer();
function frame(timestamp) {
  timer.update(timestamp);
  const frameTime = Math.min(timer.getDelta(), MAX_FRAME_TIME);
  const active = started && !paused && !isFinished();
  const controls = input.controls;

  if (active) {
    accumulator += frameTime;
    while (accumulator >= PHYSICS_STEP) {
      aircraft = stepAircraft(aircraft, controls, PHYSICS_STEP, TRAINER, scenario.env);
      accumulator -= PHYSICS_STEP;
    }
    mission = updateMission(mission, aircraft, TRAINER);
    if (isFinished()) renderResult(resultPanel, mission);
  }

  syncAirplane(active ? frameTime : 0);
  cameraRig.update(frameTime);
  follow(airplane.root.position, camera.position);
  sound.update({ ...aircraft, throttle: started ? aircraft.throttle : 0 });
  hud.update(aircraft, paused ? { ...mission, message: 'Paused. Press P to resume.' } : mission, {
    braking: controls.brake,
    cameraMode: cameraRig.mode,
    magneticVariation: MELBOURNE.magneticVariation,
    flaps: TRAINER.flaps,
  });
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

reset();
resize();
requestAnimationFrame(frame);
