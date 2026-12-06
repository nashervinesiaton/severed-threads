/**
 * Zero-asset Web Audio synthesizer for Severed Thread:
 * - Layered harmonic + filtered-noise SFX for Duel, Dialogue, Map, and Title
 * - Subtle procedural Greek-mode ambient BGM with global mute state
 */

export type BgmMode = 'none' | 'title' | 'explore' | 'duel' | 'boss';

const BGM_PATTERNS: Record<
  Exclude<BgmMode, 'none'>,
  { tempoMs: number; notes: number[]; bass: number[]; gain: number }
> = {
  title: {
    tempoMs: 560,
    notes: [293.66, 349.23, 440.0, 392.0, 349.23, 329.63, 293.66, 261.63],
    bass: [146.83, 0, 0, 0, 130.81, 0, 0, 0],
    gain: 0.024,
  },
  explore: {
    tempoMs: 480,
    notes: [293.66, 440.0, 392.0, 349.23, 329.63, 523.25, 440.0, 392.0],
    bass: [146.83, 0, 220.0, 0, 174.61, 0, 196.0, 0],
    gain: 0.022,
  },
  duel: {
    tempoMs: 320,
    notes: [293.66, 0, 349.23, 440.0, 311.13, 0, 392.0, 349.23],
    bass: [146.83, 146.83, 220.0, 146.83, 155.56, 146.83, 196.0, 146.83],
    gain: 0.022,
  },
  boss: {
    tempoMs: 260,
    notes: [293.66, 311.13, 440.0, 311.13, 293.66, 466.16, 440.0, 349.23],
    bass: [110.0, 110.0, 146.83, 110.0, 116.54, 110.0, 146.83, 103.83],
    gain: 0.024,
  },
};

class SfxEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private bgmMasterGain: GainNode | null = null;
  private bgmMode: BgmMode = 'none';
  private bgmTimer: ReturnType<typeof setInterval> | null = null;
  private bgmStep = 0;
  private muted = false;
  private lastBlipTime = 0;
  private listeners = new Set<(muted: boolean) => void>();

  constructor() {
    if (typeof window !== 'undefined') {
      const unlock = () => {
        this.ensureContext();
      };
      window.addEventListener('pointerdown', unlock, { passive: true });
      window.addEventListener('keydown', unlock, { passive: true });
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.bgmMasterGain = this.ctx.createGain();
      this.bgmMasterGain.gain.value = this.muted ? 0 : 1;
      this.bgmMasterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private getContext(): AudioContext | null {
    if (this.muted) return null;
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return null;
    return ctx;
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer) return this.noiseBuffer;
    const sampleRate = ctx.sampleRate;
    const buffer = ctx.createBuffer(1, sampleRate, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  subscribeMute(cb: (muted: boolean) => void): () => void {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    if (this.bgmMasterGain && this.ctx) {
      this.bgmMasterGain.gain.setTargetAtTime(muted ? 0 : 1, this.ctx.currentTime, 0.04);
    }
    this.listeners.forEach((cb) => cb(muted));
  }

  isMuted(): boolean {
    return this.muted;
  }

  setBgm(mode: BgmMode) {
    if (this.bgmMode === mode) return;
    this.bgmMode = mode;
    this.bgmStep = 0;

    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }

    if (mode === 'none') return;

    const pattern = BGM_PATTERNS[mode];
    this.bgmTimer = setInterval(() => {
      this.tickBgm(mode);
    }, pattern.tempoMs);
  }

  private tickBgm(mode: Exclude<BgmMode, 'none'>) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running' || !this.bgmMasterGain) return;
    const ctx = this.ctx;
    const pattern = BGM_PATTERNS[mode];
    const idx = this.bgmStep % pattern.notes.length;
    this.bgmStep += 1;

    const melodyFreq = pattern.notes[idx];
    const bassFreq = pattern.bass[idx];
    const now = ctx.currentTime;

    if (melodyFreq > 0) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(melodyFreq, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(pattern.gain, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + pattern.tempoMs / 1000 * 0.92);
      osc.connect(gain);
      gain.connect(this.bgmMasterGain);
      osc.start(now);
      osc.stop(now + pattern.tempoMs / 1000);
    }

    if (bassFreq > 0) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(bassFreq, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(pattern.gain * 1.15, now + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + pattern.tempoMs / 1000 * 1.15);
      osc.connect(gain);
      gain.connect(this.bgmMasterGain);
      osc.start(now);
      osc.stop(now + (pattern.tempoMs / 1000) * 1.2);
    }
  }

  private playTone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType,
    volume = 0.08,
    delay = 0
  ) {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private playNoise(
    filterType: BiquadFilterType,
    startFreq: number,
    endFreq: number,
    duration: number,
    volume = 0.06,
    delay = 0,
    q = 1.4
  ) {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(startFreq, now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + duration + 0.02);
  }

  // --- TITLE / MAP / DIALOGUE SFX ---

  uiStart() {
    this.ensureContext();
    this.playTone(293.66, 293.66, 0.16, 'triangle', 0.07, 0);
    this.playTone(349.23, 349.23, 0.16, 'triangle', 0.07, 0.07);
    this.playTone(440.0, 440.0, 0.2, 'triangle', 0.08, 0.14);
    this.playTone(587.33, 587.33, 0.34, 'sine', 0.07, 0.21);
  }

  step(tile?: string) {
    const isSand = tile === 'S';
    this.playNoise(
      'bandpass',
      isSand ? 1600 : 750,
      isSand ? 900 : 320,
      0.055,
      isSand ? 0.032 : 0.025,
      0,
      1.8
    );
    this.playTone(isSand ? 140 : 120, 70, 0.045, 'triangle', 0.022);
  }

  nodeEnter() {
    this.playTone(440, 440, 0.14, 'triangle', 0.07, 0);
    this.playTone(659.25, 659.25, 0.26, 'sine', 0.07, 0.08);
  }

  nodeLocked() {
    this.playTone(130, 85, 0.12, 'triangle', 0.06);
  }

  typeBlip(speaker: string) {
    const now = performance.now();
    if (now - this.lastBlipTime < 52) return;
    this.lastBlipTime = now;

    if (speaker === 'Athena') {
      this.playTone(740, 880, 0.035, 'sine', 0.022);
    } else if (speaker === 'The Nemean Lion') {
      this.playTone(135, 95, 0.045, 'sawtooth', 0.025);
    } else if (speaker === 'Corinthian Raider') {
      this.playTone(320, 260, 0.03, 'triangle', 0.022);
    } else {
      this.playTone(480, 420, 0.025, 'sine', 0.016);
    }
  }

  athenaShimmer() {
    this.playTone(440, 440, 0.35, 'sine', 0.045, 0);
    this.playTone(659.25, 659.25, 0.38, 'sine', 0.04, 0.05);
    this.playTone(880, 880, 0.45, 'triangle', 0.035, 0.1);
  }

  lionRoar() {
    this.playNoise('lowpass', 620, 140, 0.48, 0.11, 0, 1.2);
    this.playTone(115, 52, 0.44, 'sawtooth', 0.08, 0);
    this.playTone(165, 78, 0.36, 'triangle', 0.06, 0.04);
  }

  // --- DUEL SFX ---

  cardDraw() {
    this.playNoise('bandpass', 1100, 2800, 0.09, 0.045, 0, 1.6);
    this.playTone(380, 560, 0.06, 'sine', 0.025, 0.01);
  }

  cardSelect() {
    this.playTone(540, 720, 0.055, 'triangle', 0.045);
  }

  phaseChange() {
    this.playTone(329.63, 329.63, 0.12, 'triangle', 0.05, 0);
    this.playTone(493.88, 493.88, 0.2, 'sine', 0.045, 0.05);
  }

  summon() {
    this.playNoise('lowpass', 480, 110, 0.14, 0.08);
    this.playTone(165, 72, 0.17, 'triangle', 0.11);
    this.playTone(330, 495, 0.14, 'sine', 0.055, 0.03);
  }

  stanceFlip() {
    this.playNoise('bandpass', 900, 2200, 0.075, 0.04);
    this.playTone(330, 510, 0.085, 'sine', 0.05, 0.015);
  }

  attackClash() {
    this.playNoise('highpass', 1400, 3200, 0.11, 0.08);
    this.playTone(620, 130, 0.14, 'sawtooth', 0.075);
    this.playTone(210, 62, 0.18, 'triangle', 0.1, 0.02);
  }

  deflect() {
    this.playTone(520, 430, 0.15, 'square', 0.045);
    this.playTone(780, 660, 0.16, 'triangle', 0.05, 0.03);
  }

  boonThunder() {
    this.playNoise('bandpass', 2400, 220, 0.34, 0.12, 0, 0.9);
    this.playTone(780, 95, 0.24, 'sawtooth', 0.08);
    this.playTone(125, 48, 0.32, 'triangle', 0.09, 0.05);
  }

  fateTrigger() {
    this.playTone(587.33, 415.3, 0.12, 'sawtooth', 0.06, 0);
    this.playTone(830.61, 587.33, 0.16, 'triangle', 0.06, 0.05);
  }

  hubrisSurge() {
    this.playNoise('bandpass', 700, 2400, 0.16, 0.04);
    this.playTone(280, 640, 0.18, 'triangle', 0.075);
    this.playTone(420, 880, 0.16, 'sine', 0.05, 0.05);
  }

  nemesisStrike() {
    this.playNoise('lowpass', 520, 90, 0.45, 0.12);
    this.playTone(146.83, 73.42, 0.42, 'sawtooth', 0.09, 0);
    this.playTone(220.0, 103.83, 0.38, 'triangle', 0.08, 0.06);
  }

  legacyAwaken() {
    this.playTone(293.66, 293.66, 0.12, 'triangle', 0.07, 0);
    this.playTone(369.99, 369.99, 0.12, 'triangle', 0.07, 0.08);
    this.playTone(440.0, 440.0, 0.14, 'triangle', 0.08, 0.16);
    this.playTone(587.33, 587.33, 0.3, 'sine', 0.08, 0.24);
  }

  victory() {
    this.playTone(392.0, 392.0, 0.16, 'triangle', 0.08, 0);
    this.playTone(493.88, 493.88, 0.16, 'triangle', 0.08, 0.12);
    this.playTone(587.33, 587.33, 0.32, 'triangle', 0.09, 0.24);
    this.playTone(783.99, 783.99, 0.38, 'sine', 0.07, 0.32);
  }

  defeat() {
    this.playTone(293.66, 246.94, 0.22, 'sawtooth', 0.06, 0);
    this.playTone(220.0, 146.83, 0.36, 'triangle', 0.08, 0.18);
  }
}

export const sfx = new SfxEngine();
