/**
 * 零依赖赛博电子音效合成器（Web Audio API）
 * 支持一键静音，无需加载外部音频文件。
 */

class CyberSfx {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensureCtx() {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  playTone({ freq = 440, endFreq = null, duration = 0.12, type = 'sine', gain = 0.08, delay = 0 }) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    g.gain.setValueAtTime(gain, now);
    g.gain.exponentialRampToValueAtTime(0.0008, now + duration);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  click() {
    this.playTone({ freq: 620, endFreq: 880, duration: 0.055, type: 'triangle', gain: 0.05 });
  }

  attack() {
    this.playTone({ freq: 240, endFreq: 75, duration: 0.14, type: 'sawtooth', gain: 0.09 });
    this.playTone({ freq: 520, endFreq: 180, duration: 0.09, type: 'square', gain: 0.04, delay: 0.02 });
  }

  shield() {
    this.playTone({ freq: 380, endFreq: 740, duration: 0.16, type: 'sine', gain: 0.07 });
    this.playTone({ freq: 760, endFreq: 980, duration: 0.12, type: 'triangle', gain: 0.04, delay: 0.04 });
  }

  power() {
    this.playTone({ freq: 320, endFreq: 640, duration: 0.18, type: 'triangle', gain: 0.07 });
    this.playTone({ freq: 480, endFreq: 960, duration: 0.22, type: 'sine', gain: 0.06, delay: 0.06 });
  }

  overclock() {
    this.playTone({ freq: 180, endFreq: 920, duration: 0.28, type: 'sawtooth', gain: 0.08 });
    this.playTone({ freq: 440, endFreq: 1320, duration: 0.26, type: 'triangle', gain: 0.07, delay: 0.08 });
  }

  cache() {
    this.playTone({ freq: 720, endFreq: 460, duration: 0.1, type: 'sine', gain: 0.06 });
  }

  victory() {
    [440, 554, 659, 880].forEach((f, idx) => {
      this.playTone({ freq: f, duration: 0.18, type: 'triangle', gain: 0.07, delay: idx * 0.08 });
    });
  }
}

export const sfx = new CyberSfx();
