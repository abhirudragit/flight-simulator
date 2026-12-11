/**
 * Synthesised engine and wind sound with the Web Audio API (no audio files).
 * Browsers only allow audio after a user gesture, so call `start()` from a click or key.
 */
export class EngineSound {
  constructor() {
    this.context = null;
    this.muted = false;
  }

  start() {
    if (this.context) return;
    const AudioContextClass = window.AudioContext ?? window.webkitAudioContext;
    if (!AudioContextClass) return;
    const ctx = new AudioContextClass();
    this.context = ctx;

    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.5;
    this.master.connect(ctx.destination);

    // Engine: two detuned sawtooth oscillators through a low-pass filter.
    this.engineFilter = ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 400;
    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0.15;
    this.engineFilter.connect(this.engineGain).connect(this.master);
    this.oscillators = [0, 7].map((detune) => {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = 30;
      osc.detune.value = detune;
      osc.connect(this.engineFilter);
      osc.start();
      return osc;
    });

    // Wind and tyre rumble: filtered white noise.
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    this.windFilter = ctx.createBiquadFilter();
    this.windFilter.type = 'bandpass';
    this.windFilter.frequency.value = 600;
    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0;
    noise.connect(this.windFilter).connect(this.windGain).connect(this.master);
    noise.start();
  }

  /** Updates pitch and volume from throttle (0..1) and airspeed (m/s). */
  update({ throttle, speed, crashed }) {
    if (!this.context) return;
    const now = this.context.currentTime;
    const rpm = crashed ? 0 : 700 + throttle * 1700 + speed * 6;
    const firing = (rpm / 60) * 2; // four-cylinder four-stroke: two firing pulses per rev
    for (const osc of this.oscillators) osc.frequency.setTargetAtTime(firing, now, 0.15);
    this.engineFilter.frequency.setTargetAtTime(250 + throttle * 900, now, 0.2);
    this.engineGain.gain.setTargetAtTime(crashed ? 0 : 0.08 + throttle * 0.14, now, 0.2);
    this.windGain.gain.setTargetAtTime(Math.min(0.25, speed / 200), now, 0.3);
    this.windFilter.frequency.setTargetAtTime(400 + speed * 15, now, 0.3);
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }
}
