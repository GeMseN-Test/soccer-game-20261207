// Synthesised sound: crowd bed that swells near goal, whistle, kick, roar.
// No audio files, so the game loads nothing over the network.

export class Sound {
  constructor() {
    this.ctx = null;
    this.crowdGain = null;
    this.excitement = 0.25;
  }

  // Browsers need a user gesture before audio can start.
  unlock() {
    if (this.ctx) { if (this.ctx.state === "suspended") this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.startCrowd();
  }

  noiseBuffer(seconds = 2) {
    const rate = this.ctx.sampleRate;
    const buf = this.ctx.createBuffer(1, rate * seconds, rate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.03 * white) / 1.03;      // brown-ish rumble
      data[i] = last * 3.2;
    }
    return buf;
  }

  startCrowd() {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer(3);
    src.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = 620;
    filter.Q.value = 0.45;
    this.crowdGain = this.ctx.createGain();
    this.crowdGain.gain.value = 0.05;
    src.connect(filter).connect(this.crowdGain).connect(this.ctx.destination);
    src.start();
  }

  setExcitement(v) {
    this.excitement = Math.max(0.12, Math.min(1, v));
    if (this.crowdGain) {
      this.crowdGain.gain.setTargetAtTime(0.035 + this.excitement * 0.11,
        this.ctx.currentTime, 0.4);
    }
  }

  tone(freq, dur, type = "sine", gain = 0.12, slideTo = null) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(t); osc.stop(t + dur + 0.02);
  }

  kick(power = 0.5) { this.tone(120 + power * 60, 0.12, "sine", 0.16, 48); }
  bounce() { this.tone(180, 0.07, "triangle", 0.05, 90); }
  post() { this.tone(1180, 0.5, "triangle", 0.10, 1150); }
  whistle(long = false) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "square";
    osc.frequency.value = 2350;
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.frequency.value = 42; lfoGain.gain.value = 260;
    lfo.connect(lfoGain).connect(osc.frequency);
    const dur = long ? 0.9 : 0.28;
    g.gain.setValueAtTime(0.045, t);
    g.gain.setValueAtTime(0.045, t + dur - 0.05);
    g.gain.linearRampToValueAtTime(0, t + dur);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(t); lfo.start(t); osc.stop(t + dur); lfo.stop(t + dur);
  }

  goalRoar() {
    this.setExcitement(1);
    this.tone(392, 0.5, "triangle", 0.10);
    setTimeout(() => this.tone(523, 0.5, "triangle", 0.10), 130);
    setTimeout(() => this.tone(659, 0.8, "triangle", 0.12), 260);
    setTimeout(() => this.setExcitement(0.35), 2600);
  }
}
