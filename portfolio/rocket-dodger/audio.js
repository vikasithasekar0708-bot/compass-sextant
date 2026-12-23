/**
 * Procedural Web Audio synthesizer for ROCKET DODGER – Space Adventure.
 * Generates arcade sound effects and an adaptive background synth loop
 * with zero external audio files required.
 */
class SpaceAudio {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.muted = false;
    this.musicTimer = null;
    this.musicStep = 0;
    this.musicLevel = 1;
    this.musicPlaying = false;
  }

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.musicGain = this.ctx.createGain();
    this.sfxGain = this.ctx.createGain();

    this.masterGain.gain.value = this.muted ? 0 : 0.75;
    this.musicGain.gain.value = 0.24;
    this.sfxGain.gain.value = 0.65;

    this.musicGain.connect(this.masterGain);
    this.sfxGain.connect(this.masterGain);
    this.masterGain.connect(this.ctx.destination);
  }

  toggleMute() {
    this.init();
    this.muted = !this.muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        this.muted ? 0 : 0.75,
        this.ctx.currentTime,
        0.03
      );
    }
    return this.muted;
  }

  playTone(freq, duration, type = 'sine', volume = 0.2, slideTo = null, dest = 'sfx') {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration);
    }

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);

    osc.connect(gain);
    gain.connect(dest === 'music' ? this.musicGain : this.sfxGain);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playButton() {
    this.init();
    this.playTone(540, 0.08, 'triangle', 0.18, 760);
  }

  playDodge() {
    if (!this.ctx || this.muted) return;
    this.playTone(620, 0.09, 'sine', 0.12, 880);
  }

  playTick() {
    if (!this.ctx || this.muted) return;
    this.playTone(920, 0.07, 'square', 0.08, 860);
  }

  playLevelComplete() {
    this.init();
    if (!this.ctx || this.muted) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      setTimeout(() => {
        this.playTone(freq, 0.24, 'triangle', 0.22, freq * 1.02);
      }, idx * 95);
    });
  }

  playExplosion() {
    this.init();
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;

    // Low bass impact drop
    this.playTone(160, 0.45, 'sawtooth', 0.35, 32);

    // Filtered noise burst
    const bufferSize = Math.floor(this.ctx.sampleRate * 0.5);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, 1.8);
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1200, now);
    filter.frequency.exponentialRampToValueAtTime(140, now + 0.45);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.45, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    noise.start(now);
    noise.stop(now + 0.5);
  }

  startMusic(level = 1) {
    this.init();
    this.stopMusic();
    if (!this.ctx) return;

    this.musicLevel = level;
    this.musicPlaying = true;
    this.musicStep = 0;

    // Level 1: relaxed cosmic pulse; Level 2: faster high-energy synthwave
    const intervalMs = level === 1 ? 260 : 175;
    const bassPattern =
      level === 1
        ? [110, 0, 110, 0, 130.81, 0, 146.83, 0]
        : [110, 110, 146.83, 110, 130.81, 130.81, 164.81, 146.83];
    const arpPattern =
      level === 1
        ? [220, 261.63, 329.63, 392, 329.63, 261.63, 293.66, 349.23]
        : [440, 523.25, 659.25, 587.33, 523.25, 659.25, 783.99, 659.25];

    this.musicTimer = setInterval(() => {
      if (!this.musicPlaying || !this.ctx || this.ctx.state !== 'running' || this.muted) {
        return;
      }
      const step = this.musicStep % 8;
      const bassFreq = bassPattern[step];
      const arpFreq = arpPattern[step];

      if (bassFreq > 0) {
        this.playTone(bassFreq, 0.22, 'sawtooth', 0.14, null, 'music');
      }
      if (arpFreq > 0) {
        this.playTone(arpFreq, 0.14, 'triangle', 0.1, null, 'music');
      }
      this.musicStep += 1;
    }, intervalMs);
  }

  pauseMusic() {
    this.musicPlaying = false;
  }

  resumeMusic() {
    this.init();
    if (this.musicTimer) {
      this.musicPlaying = true;
    }
  }

  stopMusic() {
    this.musicPlaying = false;
    if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }
}

window.SpaceAudio = SpaceAudio;
