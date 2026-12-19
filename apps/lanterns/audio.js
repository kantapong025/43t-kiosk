/* ==========================================================================
   NEW YEAR SKY LANTERN WEB AUDIO SYNTHESIZER (ZERO EXTERNAL ASSETS)
   ========================================================================== */

class NewYearAudioEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensure() {
    if (this.muted) return null;
    if (!this.ctx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      this.ctx = new Ctx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setMuted(m) {
    this.muted = !!m;
  }

  isMuted() {
    return this.muted;
  }

  tone(freq, start, dur, vol = 0.12, type = 'sine') {
    const ctx = this.ensure();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(vol, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + dur + 0.04);
  }

  playTap() {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.tone(659.25, now, 0.22, 0.09, 'triangle');
  }

  playSticker() {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.tone(880, now, 0.16, 0.08, 'sine');
    this.tone(1174.66, now + 0.05, 0.2, 0.07, 'sine');
  }

  playCheer() {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.tone(783.99, now, 0.22, 0.1, 'triangle');
    this.tone(1046.5, now + 0.06, 0.3, 0.1, 'triangle');
  }

  /* Warm ascending New Year wish chime when launching a lantern */
  playLaunch() {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Festive pentatonic upward glide (D major pentatonic)
    const notes = [587.33, 659.25, 739.99, 880.0, 1174.66, 1479.98];
    notes.forEach((freq, i) => {
      this.tone(freq, now + i * 0.075, 1.1, 0.11, 'triangle');
    });
  }
}

window.nyAudio = new NewYearAudioEngine();
