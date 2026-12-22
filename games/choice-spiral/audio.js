export class SpiralAudio {
  constructor() {
    this.context = null;
    this.bus = null;
    this.muted = false;
  }

  unlock() {
    if (!this.context) {
      try {
        if (typeof window.AudioContext !== 'function') return;
        this.context = new window.AudioContext();
        this.bus = this.context.createGain();
        this.bus.gain.value = this.muted ? 0 : 0.48;
        this.bus.connect(this.context.destination);
      } catch {
        this.context = null;
        this.bus = null;
        return;
      }
    }

    if (this.context.state === 'suspended') {
      this.context.resume().catch(() => {});
    }
  }

  setMuted(muted) {
    this.muted = muted;
    if (!this.context || !this.bus) return;
    this.bus.gain.cancelScheduledValues(this.context.currentTime);
    this.bus.gain.setTargetAtTime(muted ? 0 : 0.48, this.context.currentTime, 0.025);
  }

  play(kind, variant = 0) {
    if (this.muted || !this.context || !this.bus || this.context.state !== 'running') return;
    const now = this.context.currentTime;
    const pitch = 1 + (Math.random() - 0.5) * 0.026;

    const note = (frequency, offset, duration = 0.085, peak = 0.055, type = 'sine', endFrequency = null) => {
      const oscillator = this.context.createOscillator();
      const envelope = this.context.createGain();
      const start = now + offset;
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency * pitch, start);
      if (endFrequency !== null) {
        oscillator.frequency.exponentialRampToValueAtTime(endFrequency * pitch, start + duration);
      }
      envelope.gain.setValueAtTime(0.0001, start);
      envelope.gain.exponentialRampToValueAtTime(peak, start + 0.008);
      envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      oscillator.connect(envelope);
      envelope.connect(this.bus);
      oscillator.start(start);
      oscillator.stop(start + duration + 0.015);
    };

    if (kind === 'click') {
      note(740, 0, 0.045, 0.035, 'triangle');
      return;
    }
    if (kind === 'answer') {
      const roots = [392, 440, 523];
      const root = roots[Math.abs(variant) % roots.length];
      note(root, 0, 0.08, 0.055, 'triangle');
      note(root * 1.25, 0.055, 0.11, 0.045, 'sine');
      return;
    }
    if (kind === 'milestone') {
      [523, 659, 784].forEach((frequency, index) => note(frequency, index * 0.075, 0.14, 0.052, 'sine'));
      return;
    }
    if (kind === 'pause') {
      note(470, 0, 0.12, 0.045, 'sine', 340);
      return;
    }
    if (kind === 'resume') {
      note(392, 0, 0.085, 0.045, 'triangle');
      note(587, 0.065, 0.11, 0.05, 'sine');
      return;
    }
    if (kind === 'result') {
      [523, 659, 784, 1046].forEach((frequency, index) => note(frequency, index * 0.085, 0.19, 0.05, 'sine'));
    }
  }
}
