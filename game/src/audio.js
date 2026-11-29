// Synthesized sound effects (WebAudio, no audio files). The bank stays
// silent until the first key press unlocks it, and every call is guarded so
// headless runs never throw.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.unlocked = false;
  }

  unlock() {
    if (this.unlocked) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
      this.unlocked = true;
    } catch {
      this.ctx = null;
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  resume() {
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  }

  tone(freq, endFreq, seconds, type, volume, when = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t0 + seconds);
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.02);
  }

  noise(seconds, volume, lowpass, when = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + when;
    const length = Math.max(1, Math.floor(this.ctx.sampleRate * seconds));
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    source.start(t0);
  }

  punch() {
    this.noise(0.09, 0.5, 900);
    this.tone(170, 60, 0.1, 'sine', 0.55);
  }

  kick() {
    this.noise(0.13, 0.55, 600);
    this.tone(120, 45, 0.14, 'sine', 0.6);
  }

  block() {
    this.tone(420, 300, 0.06, 'square', 0.16);
    this.noise(0.05, 0.2, 2400);
  }

  whiff() {
    this.noise(0.07, 0.14, 1800);
  }

  fireball() {
    this.tone(220, 660, 0.22, 'sawtooth', 0.2);
    this.noise(0.2, 0.22, 1400);
  }

  fireHit() {
    this.noise(0.22, 0.5, 800);
    this.tone(300, 70, 0.2, 'sawtooth', 0.3);
  }

  jump() {
    this.tone(280, 520, 0.12, 'sine', 0.14);
  }

  bell() {
    this.tone(880, 880, 0.5, 'sine', 0.3);
    this.tone(1320, 1320, 0.4, 'sine', 0.14, 0.02);
  }

  ko() {
    this.tone(90, 38, 0.7, 'sawtooth', 0.5);
    this.noise(0.5, 0.5, 500);
    this.tone(660, 660, 0.18, 'square', 0.16, 0.05);
    this.tone(660, 660, 0.18, 'square', 0.16, 0.3);
  }

  select() {
    this.tone(520, 780, 0.09, 'sine', 0.2);
  }
}
