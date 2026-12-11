import { PHASE, TARGET_ALTITUDE } from '../sim/mission.js';
import { toFeet } from '../sim/units.js';
import { buildHudModel, formatHeading } from './hudModel.js';

/** Updates the DOM heads-up display and draws the attitude indicator. */
export class Hud {
  constructor(root) {
    this.el = {
      airspeed: root.querySelector('#hud-airspeed'),
      altitude: root.querySelector('#hud-altitude'),
      verticalSpeed: root.querySelector('#hud-vs'),
      heading: root.querySelector('#hud-heading'),
      throttle: root.querySelector('#hud-throttle'),
      throttleBar: root.querySelector('#hud-throttle-bar'),
      pitch: root.querySelector('#hud-pitch'),
      status: root.querySelector('#hud-status'),
      message: root.querySelector('#hud-message'),
      stall: root.querySelector('#hud-stall'),
      brake: root.querySelector('#hud-brake'),
      camera: root.querySelector('#hud-camera'),
      groundSpeed: root.querySelector('#hud-gs'),
      wind: root.querySelector('#hud-wind'),
      flaps: root.querySelector('#hud-flaps'),
      trim: root.querySelector('#hud-trim'),
      runway: root.querySelector('#hud-runway'),
    };
    this.attitude = root.querySelector('#hud-attitude').getContext('2d');
  }

  update(state, mission, { braking, cameraMode, magneticVariation, flaps }) {
    const m = buildHudModel(state, { magneticVariation, flaps });
    this.el.airspeed.textContent = m.airspeedKnots;
    this.el.altitude.textContent = m.altitudeFeet;
    this.el.verticalSpeed.textContent = `${m.verticalSpeedFpm > 0 ? '+' : ''}${m.verticalSpeedFpm}`;
    this.el.heading.textContent = formatHeading(m.headingDeg);
    this.el.throttle.textContent = `${m.throttlePercent}%`;
    this.el.throttleBar.style.height = `${m.throttlePercent}%`;
    this.el.pitch.textContent = `${m.pitchDeg.toFixed(1)}°`;
    this.el.status.textContent = m.onGround ? 'ON GROUND' : 'AIRBORNE';
    this.el.stall.hidden = !m.stalling;
    this.el.brake.hidden = !(braking && m.onGround);
    this.el.camera.textContent = cameraMode.toUpperCase();
    this.el.groundSpeed.textContent = m.groundSpeedKnots;
    this.el.wind.textContent =
      m.windFromDeg === null ? 'CALM' : `${formatHeading(m.windFromDeg)}° / ${m.windKnots} kt`;
    this.el.flaps.textContent = `${m.flapsDeg}°`;
    this.el.trim.textContent = `${m.trimDeg > 0 ? '+' : ''}${m.trimDeg.toFixed(1)}°`;
    this.el.runway.textContent = `RWY ${mission.runway.designator}`;
    this.el.message.textContent = mission.message;
    this.el.message.dataset.phase = mission.phase;
    this.drawAttitude(state.pitch, state.roll);
  }

  drawAttitude(pitch, roll) {
    const ctx = this.attitude;
    const { width, height } = ctx.canvas;
    const pixelsPerRadian = height * 1.6;
    ctx.save();
    ctx.clearRect(0, 0, width, height);
    ctx.beginPath();
    ctx.arc(width / 2, height / 2, width / 2 - 2, 0, Math.PI * 2);
    ctx.clip();
    ctx.translate(width / 2, height / 2);
    ctx.rotate(-roll);
    ctx.translate(0, pitch * pixelsPerRadian);
    ctx.fillStyle = '#3d8fd6';
    ctx.fillRect(-width, -height * 2, width * 2, height * 2);
    ctx.fillStyle = '#8a5a2b';
    ctx.fillRect(-width, 0, width * 2, height * 2);
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-width, 0);
    ctx.lineTo(width, 0);
    ctx.stroke();
    ctx.lineWidth = 1;
    ctx.font = '9px system-ui, sans-serif';
    ctx.fillStyle = '#fff';
    for (const deg of [-20, -10, 10, 20]) {
      const y = (-deg * Math.PI * pixelsPerRadian) / 180;
      ctx.beginPath();
      ctx.moveTo(-18, y);
      ctx.lineTo(18, y);
      ctx.stroke();
      ctx.fillText(String(Math.abs(deg)), 21, y + 3);
    }
    ctx.restore();

    // Fixed aircraft symbol.
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(width / 2 - 34, height / 2);
    ctx.lineTo(width / 2 - 10, height / 2);
    ctx.lineTo(width / 2, height / 2 + 8);
    ctx.lineTo(width / 2 + 10, height / 2);
    ctx.lineTo(width / 2 + 34, height / 2);
    ctx.stroke();
  }
}

/** Fills the end-of-attempt panel. */
export function renderResult(panel, mission) {
  const title = panel.querySelector('#result-title');
  const body = panel.querySelector('#result-body');
  if (mission.phase === PHASE.SUCCESS) {
    const r = mission.result;
    title.textContent = `Takeoff from runway ${mission.runway.designator} complete`;
    body.innerHTML = `
      <dl>
        <dt>Liftoff speed</dt><dd>${Math.round(r.liftoffSpeedKnots)} kt</dd>
        <dt>Takeoff roll</dt><dd>${Math.round(r.liftoffDistance)} m</dd>
        <dt>Time to liftoff</dt><dd>${r.liftoffTime.toFixed(1)} s</dd>
        <dt>Time to ${Math.round(toFeet(TARGET_ALTITUDE))} ft</dt><dd>${r.totalTime.toFixed(1)} s</dd>
      </dl>`;
  } else {
    title.textContent = 'Attempt failed';
    body.textContent = mission.result?.reason ?? mission.message;
  }
  panel.dataset.phase = mission.phase;
  panel.hidden = false;
}
