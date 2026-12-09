/**
 * Lightweight zero-asset procedural Web Audio synthesizer for UI, footsteps,
 * CAVE transitions, and VR calibration mini-game feedback.
 */
class SoundFX {
  constructor() {
    this.ctx = null;
    this.enabled = true;
  }

  ensureContext() {
    if (!this.enabled) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  toggle() {
    this.enabled = !this.enabled;
    return this.enabled;
  }

  playTone(freq, duration = 0.12, type = "sine", gainVal = 0.08, endFreq = null) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainVal, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playFootstep() {
    this.playTone(95 + Math.random() * 25, 0.045, "triangle", 0.025, 55);
  }

  playInteract() {
    this.playTone(540, 0.09, "sine", 0.07, 780);
  }

  playStamp() {
    this.playTone(523.25, 0.11, "triangle", 0.09);
    setTimeout(() => this.playTone(659.25, 0.12, "triangle", 0.09), 75);
    setTimeout(() => this.playTone(783.99, 0.18, "triangle", 0.1), 150);
  }

  playCaveSwitch() {
    this.playTone(220, 0.28, "sawtooth", 0.05, 660);
    setTimeout(() => this.playTone(440, 0.22, "sine", 0.07, 880), 90);
  }

  playOrbHit(combo = 1) {
    const base = 440 + Math.min(combo, 10) * 55;
    this.playTone(base, 0.12, "sine", 0.09, base * 1.35);
  }

  playFanfare() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      setTimeout(() => this.playTone(n, 0.22, "triangle", 0.09), idx * 95);
    });
  }
}

export const soundFX = new SoundFX();
