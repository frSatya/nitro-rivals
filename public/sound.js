export class SoundEngine {
  constructor() { this.ctx = null; this.muted = false; this.ready = false; this.bufs = {}; }

  async loadBuf(url) {
    try { const r = await fetch(url); return r.ok ? await this.ctx.decodeAudioData(await r.arrayBuffer()) : null; }
    catch { return null; }
  }

  makeDistortionCurve(amount = 18) {
    const n = 44100, curve = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = (i * 2) / n - 1;
      curve[i] = ((3 + amount) * x * 20 * (Math.PI / 180)) / (Math.PI + amount * Math.abs(x));
    }
    return curve;
  }

  async init() {
    if (this.ready) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    this.ready = true;

    const [engB, nitB, skdB, crsB] = await Promise.all([
      this.loadBuf('/sounds/engine.mp3'), this.loadBuf('/sounds/nitro.mp3'),
      this.loadBuf('/sounds/skid.mp3'), this.loadBuf('/sounds/crash.mp3')
    ]);
    this.bufs = { nitB, skdB, crsB };
    this.engGain = this.ctx.createGain(); this.engGain.gain.value = 0.16;
    this.engGain.connect(this.ctx.destination);

    if (engB) {
      this.engSrc = this.ctx.createBufferSource(); this.engSrc.buffer = engB; this.engSrc.loop = true;
      this.engSrc.connect(this.engGain); this.engSrc.start(); this.isRealAudio = true;
    } else {
      // V8 Combustion Firing Harmonic Spectrum (No flat beep!)
      const real = new Float32Array([0, 0.9, 1.0, 0.55, 0.7, 0.3, 0.45, 0.15, 0.25]);
      const imag = new Float32Array(real.length);
      const wave = this.ctx.createPeriodicWave(real, imag);

      this.osc1 = this.ctx.createOscillator(); this.osc1.setPeriodicWave(wave);
      this.osc2 = this.ctx.createOscillator(); this.osc2.setPeriodicWave(wave);

      this.shaper = this.ctx.createWaveShaper(); this.shaper.curve = this.makeDistortionCurve(22);
      this.muffler = this.ctx.createBiquadFilter(); this.muffler.type = 'lowpass'; this.muffler.frequency.value = 210; this.muffler.Q.value = 2.2;

      this.osc1.connect(this.shaper); this.osc2.connect(this.shaper);
      this.shaper.connect(this.muffler); this.muffler.connect(this.engGain);
      this.osc1.start(); this.osc2.start();
    }
  }

  playOneShot(buf, vol = 0.4) {
    if (!this.ready || this.muted || !buf) return;
    const s = this.ctx.createBufferSource(); s.buffer = buf;
    const g = this.ctx.createGain(); g.gain.value = vol;
    s.connect(g); g.connect(this.ctx.destination); s.start();
  }

  update(kmh, isNitro, isDrifting, throttle) {
    if (!this.ready || this.muted) return { gear: 1, rpm: 1200 };
    const t = this.ctx.currentTime;
    const gear = Math.min(6, Math.max(1, Math.floor(kmh / 46) + 1));
    const rpmNorm = ((kmh % 46) / 46) * 0.68 + (gear / 6) * 0.32;

    if (this.isRealAudio && this.engSrc) {
      this.engSrc.playbackRate.setTargetAtTime(0.65 + rpmNorm * 1.35 + (isNitro ? 0.25 : 0), t, 0.06);
      this.engGain.gain.setTargetAtTime(0.2 + rpmNorm * 0.2, t, 0.06);
    } else if (this.osc1) {
      const f = 26 + rpmNorm * 72 + (isNitro ? 16 : 0);
      this.osc1.frequency.setTargetAtTime(f, t, 0.05);
      this.osc2.frequency.setTargetAtTime(f * 0.505, t, 0.05);
      this.muffler.frequency.setTargetAtTime((throttle ? 240 : 130) + rpmNorm * (throttle ? 580 : 280), t, 0.07);
      this.engGain.gain.setTargetAtTime(throttle ? 0.09 + rpmNorm * 0.07 : 0.045, t, 0.07);
    }
    if (isNitro && !this.nc) { this.playOneShot(this.bufs.nitB, 0.35); this.nc = true; setTimeout(() => this.nc = false, 900); }
    if (isDrifting && kmh > 50 && !this.sc) { this.playOneShot(this.bufs.skdB, 0.25); this.sc = true; setTimeout(() => this.sc = false, 700); }
    return { gear, rpm: Math.round(1200 + rpmNorm * 6800) };
  }

  crash() {
    if (this.bufs.crsB) { this.playOneShot(this.bufs.crsB, 0.5); return; }
    if (!this.ready || this.muted) return;
    const t = this.ctx.currentTime, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.frequency.setValueAtTime(90, t); o.frequency.exponentialRampToValueAtTime(22, t + 0.22);
    g.gain.setValueAtTime(0.28, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
    o.connect(g); g.connect(this.ctx.destination); o.start(); o.stop(t + 0.25);
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.ready) this.engGain.gain.value = this.muted ? 0 : 0.09;
    return this.muted;
  }
}
