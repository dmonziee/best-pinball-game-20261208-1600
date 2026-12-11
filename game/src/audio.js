// Synthesized sound: every effect and the music loop are WebAudio
// oscillators and filtered noise, so the game ships no audio files.
export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.musicTimer = 0;
    this.step = 0;
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  tone(freq, dur = 0.12, type = 'sine', gain = 0.2, slideTo = null, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(this.master);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  }

  noise(dur = 0.08, gain = 0.15, freq = 1800) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const buffer = this.ctx.createBuffer(1, Math.max(1, this.ctx.sampleRate * dur), this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass'; filter.frequency.value = freq;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter).connect(g).connect(this.master);
    src.start(t0);
  }

  flipper() { this.noise(0.045, 0.12, 900); this.tone(180, 0.05, 'square', 0.05, 90); }
  bumper() { this.tone(660 + Math.random() * 240, 0.16, 'triangle', 0.22, 330); this.noise(0.05, 0.08, 2600); }
  sling() { this.tone(240, 0.1, 'sawtooth', 0.12, 520); }
  target() { this.tone(880, 0.1, 'square', 0.1, 1320); }
  rollover() { this.tone(1046, 0.14, 'sine', 0.16, 1568); }
  ramp() { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.16, 'triangle', 0.16, null, i * 0.07)); }
  scoop() { this.tone(392, 0.22, 'sine', 0.2, 196); this.noise(0.12, 0.1, 500); }
  launch(power) { this.noise(0.18, 0.16, 700 + power * 900); this.tone(140, 0.2, 'sawtooth', 0.08, 420 + power * 500); }
  drain() { this.tone(440, 0.55, 'sawtooth', 0.12, 55); }
  jackpot() { [784, 988, 1175, 1568, 2093].forEach((f, i) => this.tone(f, 0.24, 'triangle', 0.2, null, i * 0.09)); }
  multiball() { [262, 392, 523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.3, 'square', 0.1, null, i * 0.1)); }
  tilt() { this.tone(110, 0.3, 'square', 0.18, 110); this.tone(110, 0.3, 'square', 0.18, 110, 0.35); }

  // A slow minor-key reef groove: sub bass pulse plus sparse glassy notes.
  updateMusic(dt, playing) {
    if (!this.ctx || this.muted || !playing) return;
    this.musicTimer -= dt;
    if (this.musicTimer > 0) return;
    this.musicTimer = 0.24;
    const bass = [55, 55, 65.4, 55, 49, 49, 73.4, 82.4];
    const arp = [440, 0, 523.25, 0, 659.25, 0, 523.25, 783.99];
    const i = this.step % 8;
    if (i % 2 === 0) this.tone(bass[i], 0.22, 'sine', 0.16);
    if (arp[i]) this.tone(arp[i], 0.3, 'sine', 0.045);
    this.step++;
  }
}
