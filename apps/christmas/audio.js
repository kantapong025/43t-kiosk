/* ==========================================================================
   FESTIVE WEB AUDIO SYNTHESIZER (ZERO EXTERNAL ASSETS, WORKS 100% OFFLINE)
   ========================================================================== */

class FestiveAudioEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensureContext() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setMuted(isMuted) {
    this.muted = !!isMuted;
  }

  isMuted() {
    return this.muted;
  }

  playTone(freq, startTime, duration, volume = 0.14, type = 'sine') {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.exponentialRampToValueAtTime(volume, startTime + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(startTime);
    osc.stop(startTime + duration + 0.04);
  }

  /* Crisp bell-like tap when touching a gift box */
  playTap() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.playTone(783.99, now, 0.32, 0.14, 'triangle'); // G5
    this.playTone(1567.98, now, 0.24, 0.06, 'sine');    // G6 shimmer
  }

  /* Magical rising sparkle during box shake */
  playSuspense() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5]; // C5..C6 pentatonic rise
    notes.forEach((freq, i) => {
      const t = now + i * 0.085;
      this.playTone(freq, t, 0.36, 0.09, 'sine');
      this.playTone(freq * 2, t, 0.22, 0.035, 'triangle');
    });
  }

  /* Joyful Christmas harp & bell flourish when box pops open (lightweight, zero main-thread stall) */
  playReveal() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Warm festive Cmaj9 chime arpeggio
    const chord = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    chord.forEach((freq, i) => {
      const t = now + i * 0.06;
      this.playTone(freq, t, 1.15, 0.13, 'triangle');
    });
  }

  /* Gentle UI button chime */
  playReset() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.playTone(659.25, now, 0.25, 0.1, 'sine');
    this.playTone(523.25, now + 0.07, 0.3, 0.09, 'sine');
  }
}

window.festiveAudio = new FestiveAudioEngine();
