/**
 * Procedural Web Audio synthesizer for Mafia Nights: The Circle.
 * Zero external audio files — generates atmospheric mansion drones, footsteps,
 * door creaks, document/terminal cues, meeting gongs, and dramatic faction stings.
 */

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private droneOscs: OscillatorNode[] = [];
  private muted = false;
  private masterVol = 0.7;
  private musicVol = 0.45;
  private sfxVol = 0.75;
  private lastStepTime = 0;

  ensureStarted(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.musicGain = this.ctx.createGain();
    this.sfxGain = this.ctx.createGain();

    this.musicGain.connect(this.masterGain);
    this.sfxGain.connect(this.masterGain);
    this.masterGain.connect(this.ctx.destination);
    this.applyVolumes();
    this.startAmbientDrone();
  }

  private applyVolumes(): void {
    if (!this.masterGain || !this.musicGain || !this.sfxGain || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.masterVol, now, 0.08);
    this.musicGain.gain.setTargetAtTime(this.musicVol, now, 0.08);
    this.sfxGain.gain.setTargetAtTime(this.sfxVol, now, 0.08);
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    this.applyVolumes();
  }

  setVolumes(master: number, music: number, sfx: number): void {
    this.masterVol = Math.max(0, Math.min(1, master));
    this.musicVol = Math.max(0, Math.min(1, music));
    this.sfxVol = Math.max(0, Math.min(1, sfx));
    this.applyVolumes();
  }

  private startAmbientDrone(): void {
    if (!this.ctx || !this.musicGain || this.droneOscs.length > 0) return;
    // Suspenseful low D-minor chord pad (D2, A2, F3) through warm lowpass filter
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320;
    filter.Q.value = 1.2;
    filter.connect(this.musicGain);

    const freqs = [73.42, 110.0, 146.83];
    for (const f of freqs) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = f < 100 ? 'sawtooth' : 'triangle';
      osc.frequency.value = f;
      g.gain.value = f < 100 ? 0.06 : 0.04;
      osc.connect(g);
      g.connect(filter);
      osc.start();
      this.droneOscs.push(osc);
    }

    // Subtle slow filter swell
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.frequency.value = 0.08;
    lfoGain.gain.value = 120;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start();
    this.droneOscs.push(lfo);
  }

  playFootstep(running = false): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const minInterval = running ? 0.27 : 0.42;
    if (now - this.lastStepTime < minInterval) return;
    this.lastStepTime = now;

    // Soft marble heel click using filtered short noise burst
    const buf = this.ctx.createBuffer(1, 2048, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / 280);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = running ? 620 : 480 + Math.random() * 140;
    filter.Q.value = 2.0;
    const g = this.ctx.createGain();
    g.gain.value = running ? 0.16 : 0.1;
    src.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    src.start(now);
  }

  playDoorToggle(open: boolean): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(open ? 120 : 180, now);
    osc.frequency.exponentialRampToValueAtTime(open ? 210 : 95, now + 0.22);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.18, now + 0.03);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  playInteract(): void {
    this.playTone(523.25, 0.12, 'sine', 0.12, 0);
    this.playTone(659.25, 0.18, 'sine', 0.1, 0.07);
  }

  playMissionComplete(): void {
    this.playTone(293.66, 0.25, 'triangle', 0.16, 0);
    this.playTone(440.0, 0.28, 'triangle', 0.15, 0.1);
    this.playTone(587.33, 0.55, 'sine', 0.18, 0.22);
  }

  playMeetingGong(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    this.playTone(110, 1.8, 'sawtooth', 0.18, 0, 480);
    this.playTone(165, 1.5, 'triangle', 0.14, 0.02);
    this.playTone(220, 1.2, 'sine', 0.12, 0.05);
  }

  playRecruitmentInvite(): void {
    this.playTone(349.23, 0.22, 'sine', 0.14, 0);
    this.playTone(415.3, 0.35, 'sine', 0.14, 0.12);
    this.playTone(523.25, 0.5, 'triangle', 0.12, 0.24);
  }

  playCaptureAlert(): void {
    this.playTone(146.83, 0.9, 'sawtooth', 0.2, 0, 420);
    this.playTone(155.56, 0.9, 'sawtooth', 0.16, 0.05, 420);
  }

  playVictory(won: boolean): void {
    const notes = won ? [293.66, 369.99, 440, 587.33] : [293.66, 261.63, 220, 174.61];
    notes.forEach((n, i) => this.playTone(n, 0.55, 'triangle', 0.16, i * 0.14));
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType,
    vol: number,
    delay: number,
    lowpassFreq?: number
  ): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, t + duration);

    if (lowpassFreq) {
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = lowpassFreq;
      osc.connect(f);
      f.connect(g);
    } else {
      osc.connect(g);
    }
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + duration + 0.05);
  }

  dispose(): void {
    for (const osc of this.droneOscs) {
      try {
        osc.stop();
      } catch {
        // ignore
      }
    }
    this.droneOscs = [];
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
