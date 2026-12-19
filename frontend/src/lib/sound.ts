export type SoundName =
  | 'move'
  | 'capture'
  | 'castle'
  | 'check'
  | 'promote'
  | 'illegal'
  | 'select'
  | 'success'
  | 'error'
  | 'notify'
  | 'gameStart'
  | 'gameEnd'
  | 'click'
  | 'tick'
  | 'hint';

interface ToneOptions {
  freq: number;
  endFreq?: number;
  type?: OscillatorType;
  start?: number;
  dur?: number;
  gain?: number;
  filterFreq?: number;
  filterType?: BiquadFilterType;
  q?: number;
  detune?: number;
}

interface NoiseOptions {
  start?: number;
  dur?: number;
  gain?: number;
  filterFreq?: number;
  filterType?: BiquadFilterType;
  q?: number;
}

export type PackId = 'classic' | 'wood' | 'synth' | 'crystal' | 'retro';

/**
 * Zero-asset sound engine: every effect is synthesized with the Web Audio API,
 * so the app stays lightweight and works offline.
 */
class SoundEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private lastPlayed = new Map<string, number>();

  private ensure(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    if (!this.ctx) {
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => undefined);
    }
    return this.ctx;
  }

  unlock(): void {
    this.ensure();
  }

  private noise(ctx: AudioContext, dest: AudioNode, opts: NoiseOptions): void {
    const { start = 0, dur = 0.06, gain = 0.15, filterFreq = 1800, filterType = 'bandpass', q = 0.9 } = opts;
    if (!this.noiseBuffer) {
      const length = Math.floor(ctx.sampleRate * 0.4);
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
      this.noiseBuffer = buffer;
    }
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.value = filterFreq;
    filter.Q.value = q;
    const env = ctx.createGain();
    const t0 = ctx.currentTime + start;
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t0 + 0.004);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter).connect(env).connect(dest);
    src.start(t0);
    src.stop(t0 + dur + 0.03);
  }

  private tone(ctx: AudioContext, dest: AudioNode, opts: ToneOptions): void {
    const {
      freq,
      endFreq,
      type = 'sine',
      start = 0,
      dur = 0.12,
      gain = 0.15,
      filterFreq,
      filterType = 'lowpass',
      q = 0.8,
      detune = 0,
    } = opts;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.detune.value = detune;
    const env = ctx.createGain();
    const t0 = ctx.currentTime + start;
    osc.frequency.setValueAtTime(freq, t0);
    if (endFreq && endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t0 + dur);
    }
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t0 + Math.min(0.012, dur * 0.25));
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    let chain: AudioNode = osc;
    if (filterFreq) {
      const filter = ctx.createBiquadFilter();
      filter.type = filterType;
      filter.frequency.setValueAtTime(filterFreq, t0);
      filter.Q.value = q;
      chain = chain.connect(filter);
    }
    chain.connect(env).connect(dest);
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
  }

  private arp(
    ctx: AudioContext,
    dest: AudioNode,
    freqs: number[],
    step: number,
    dur: number,
    gain: number,
    type: OscillatorType = 'sine',
    filterFreq?: number,
  ): void {
    freqs.forEach((freq, i) => {
      this.tone(ctx, dest, { freq, type, start: i * step, dur, gain, filterFreq });
    });
  }

  private synth(pack: PackId, name: SoundName, ctx: AudioContext, dest: AudioNode): void {
    const t = (opts: ToneOptions) => this.tone(ctx, dest, opts);
    const n = (opts: NoiseOptions) => this.noise(ctx, dest, opts);

    if (pack === 'wood') {
      const thock = (gain = 0.2, start = 0, pitch = 150) => {
        n({ start, dur: 0.055, gain: gain * 0.9, filterFreq: 950, q: 0.7 });
        t({ freq: pitch, endFreq: pitch * 0.62, type: 'sine', start, dur: 0.11, gain: gain * 0.9 });
      };
      switch (name) {
        case 'move': thock(0.2); break;
        case 'capture': thock(0.32, 0, 118); n({ start: 0.01, dur: 0.08, gain: 0.18, filterFreq: 520, filterType: 'lowpass' }); break;
        case 'castle': thock(0.18, 0); thock(0.18, 0.09, 135); break;
        case 'check': thock(0.22, 0, 190); t({ freq: 740, type: 'sine', start: 0.05, dur: 0.2, gain: 0.11 }); break;
        case 'promote': this.arp(ctx, dest, [392, 523, 659, 784], 0.07, 0.22, 0.13, 'sine'); break;
        case 'illegal': thock(0.2, 0, 90); n({ start: 0.02, dur: 0.09, gain: 0.12, filterFreq: 380, filterType: 'lowpass' }); break;
        case 'select': n({ dur: 0.025, gain: 0.09, filterFreq: 2200, q: 2 }); break;
        case 'success': this.arp(ctx, dest, [523, 659, 784, 1047], 0.085, 0.34, 0.14, 'sine'); break;
        case 'error': thock(0.24, 0, 96); thock(0.16, 0.11, 82); break;
        case 'notify': this.arp(ctx, dest, [659, 880], 0.1, 0.22, 0.12, 'sine'); break;
        case 'gameStart': this.arp(ctx, dest, [330, 440, 550, 660], 0.08, 0.24, 0.13, 'triangle'); break;
        case 'gameEnd': this.arp(ctx, dest, [523, 659, 784, 1047, 1319], 0.09, 0.36, 0.13, 'sine'); break;
        case 'click': n({ dur: 0.02, gain: 0.07, filterFreq: 2400, q: 1.5 }); break;
        case 'tick': thock(0.08, 0, 240); break;
        case 'hint': this.arp(ctx, dest, [660, 990], 0.09, 0.2, 0.1, 'sine'); break;
      }
      return;
    }

    if (pack === 'synth') {
      const blip = (freq: number, endFreq: number, dur = 0.13, gain = 0.13, type: OscillatorType = 'sawtooth', start = 0) =>
        t({ freq, endFreq, type, dur, gain, start, filterFreq: 1400, filterType: 'lowpass', q: 4 });
      switch (name) {
        case 'move': blip(420, 300, 0.1, 0.11); break;
        case 'capture': blip(260, 90, 0.2, 0.16, 'square'); n({ dur: 0.08, gain: 0.1, filterFreq: 1200 }); break;
        case 'castle': blip(420, 300, 0.09, 0.1, 'sawtooth', 0); blip(520, 380, 0.09, 0.1, 'sawtooth', 0.09); break;
        case 'check': blip(880, 660, 0.16, 0.12, 'square'); blip(990, 740, 0.16, 0.1, 'square', 0.1); break;
        case 'promote': this.arp(ctx, dest, [392, 523, 659, 784, 1047], 0.06, 0.18, 0.1, 'sawtooth', 1800); break;
        case 'illegal': blip(180, 90, 0.2, 0.13, 'square'); blip(160, 80, 0.2, 0.1, 'square', 0.1); break;
        case 'select': blip(880, 880, 0.045, 0.06, 'sine'); break;
        case 'success': this.arp(ctx, dest, [523, 659, 784, 1047, 1319], 0.065, 0.22, 0.1, 'sawtooth', 2200); break;
        case 'error': blip(240, 120, 0.24, 0.12, 'square'); break;
        case 'notify': this.arp(ctx, dest, [784, 988, 1175], 0.07, 0.18, 0.09, 'triangle'); break;
        case 'gameStart': this.arp(ctx, dest, [330, 440, 550, 660, 880], 0.07, 0.2, 0.1, 'sawtooth', 1600); break;
        case 'gameEnd': this.arp(ctx, dest, [523, 659, 784, 1047, 1319, 1568], 0.075, 0.28, 0.1, 'sawtooth', 2000); break;
        case 'click': blip(660, 620, 0.04, 0.05, 'sine'); break;
        case 'tick': blip(1200, 1100, 0.03, 0.05, 'square'); break;
        case 'hint': this.arp(ctx, dest, [740, 988, 1175], 0.06, 0.14, 0.08, 'triangle'); break;
      }
      return;
    }

    if (pack === 'crystal') {
      const bell = (freq: number, dur = 0.5, gain = 0.11, start = 0) => {
        t({ freq, type: 'sine', dur, gain, start });
        t({ freq: freq * 2.01, type: 'sine', dur: dur * 0.6, gain: gain * 0.3, start });
        t({ freq: freq * 3.0, type: 'sine', dur: dur * 0.35, gain: gain * 0.14, start });
      };
      switch (name) {
        case 'move': bell(1318, 0.18, 0.08); break;
        case 'capture': bell(880, 0.28, 0.1); bell(587, 0.32, 0.09, 0.02); break;
        case 'castle': bell(1047, 0.2, 0.08, 0); bell(1318, 0.22, 0.08, 0.08); break;
        case 'check': bell(1568, 0.36, 0.1); bell(1976, 0.32, 0.08, 0.09); break;
        case 'promote': [1047, 1319, 1568, 2093].forEach((f, i) => bell(f, 0.5, 0.08, i * 0.075)); break;
        case 'illegal': bell(233, 0.24, 0.09); bell(196, 0.26, 0.08, 0.1); break;
        case 'select': bell(2093, 0.09, 0.045); break;
        case 'success': [1047, 1319, 1568, 2093, 2637].forEach((f, i) => bell(f, 0.65, 0.085, i * 0.085)); break;
        case 'error': bell(311, 0.28, 0.08); bell(262, 0.32, 0.07, 0.11); break;
        case 'notify': bell(1319, 0.35, 0.08); bell(1661, 0.4, 0.08, 0.1); break;
        case 'gameStart': [659, 880, 1109, 1319, 1760].forEach((f, i) => bell(f, 0.55, 0.075, i * 0.08)); break;
        case 'gameEnd': [1047, 1319, 1568, 2093, 2637, 3136].forEach((f, i) => bell(f, 0.8, 0.075, i * 0.09)); break;
        case 'click': bell(2637, 0.08, 0.035); break;
        case 'tick': bell(1760, 0.12, 0.04); break;
        case 'hint': bell(1319, 0.3, 0.07); bell(1760, 0.3, 0.06, 0.08); break;
      }
      return;
    }

    if (pack === 'retro') {
      const chip = (freq: number, dur = 0.1, gain = 0.09, start = 0, endFreq?: number) =>
        t({ freq, endFreq, type: 'square', dur, gain, start, filterFreq: 3200, filterType: 'lowpass' });
      switch (name) {
        case 'move': chip(440, 0.06, 0.08, 0, 330); break;
        case 'capture': chip(220, 0.1, 0.11, 0, 110); chip(330, 0.06, 0.08, 0.05, 165); n({ dur: 0.04, gain: 0.08, filterFreq: 1400 }); break;
        case 'castle': chip(392, 0.06, 0.08, 0); chip(523, 0.06, 0.08, 0.07); break;
        case 'check': chip(880, 0.07, 0.09, 0); chip(1175, 0.07, 0.09, 0.08); chip(880, 0.07, 0.09, 0.16); break;
        case 'promote': [523, 659, 784, 1047, 1319].forEach((f, i) => chip(f, 0.08, 0.08, i * 0.06)); break;
        case 'illegal': chip(196, 0.12, 0.09, 0, 147); chip(147, 0.12, 0.09, 0.12, 110); break;
        case 'select': chip(1047, 0.03, 0.045); break;
        case 'success': [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => chip(f, 0.12, 0.08, i * 0.075)); break;
        case 'error': chip(220, 0.14, 0.09, 0, 196); chip(196, 0.16, 0.09, 0.13, 147); break;
        case 'notify': [784, 1047, 784, 1047].forEach((f, i) => chip(f, 0.07, 0.075, i * 0.07)); break;
        case 'gameStart': [330, 392, 523, 659, 784].forEach((f, i) => chip(f, 0.1, 0.08, i * 0.075)); break;
        case 'gameEnd': [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => chip(f, 0.13, 0.08, i * 0.09)); break;
        case 'click': chip(660, 0.025, 0.045); break;
        case 'tick': chip(1320, 0.025, 0.04); break;
        case 'hint': [659, 880, 1175].forEach((f, i) => chip(f, 0.07, 0.07, i * 0.06)); break;
      }
      return;
    }

    // Classic pack (default)
    const soft = (freq: number, endFreq: number, dur = 0.1, gain = 0.15, type: OscillatorType = 'sine', start = 0) =>
      t({ freq, endFreq, type, dur, gain, start });
    switch (name) {
      case 'move':
        n({ dur: 0.03, gain: 0.1, filterFreq: 1700, q: 1.2 });
        soft(210, 150, 0.09, 0.17);
        break;
      case 'capture':
        n({ dur: 0.06, gain: 0.2, filterFreq: 850, q: 0.7 });
        soft(150, 76, 0.17, 0.25, 'triangle');
        break;
      case 'castle':
        soft(200, 150, 0.08, 0.15, 'sine', 0);
        soft(230, 170, 0.08, 0.14, 'sine', 0.09);
        break;
      case 'check':
        soft(880, 880, 0.12, 0.12);
        soft(1175, 1175, 0.2, 0.11, 'sine', 0.1);
        break;
      case 'promote':
        this.arp(ctx, dest, [523, 659, 784, 1047], 0.075, 0.28, 0.12, 'triangle');
        break;
      case 'illegal':
        soft(190, 120, 0.14, 0.1, 'sawtooth');
        soft(170, 110, 0.14, 0.09, 'sawtooth', 0.11);
        break;
      case 'select':
        soft(720, 720, 0.035, 0.055);
        break;
      case 'success':
        this.arp(ctx, dest, [523, 659, 784, 1047], 0.085, 0.38, 0.12, 'triangle');
        this.arp(ctx, dest, [1047, 1319], 0.085, 0.5, 0.05, 'sine');
        break;
      case 'error':
        soft(260, 190, 0.16, 0.1, 'triangle');
        soft(210, 150, 0.18, 0.09, 'triangle', 0.12);
        break;
      case 'notify':
        soft(784, 784, 0.18, 0.1);
        soft(988, 988, 0.26, 0.09, 'sine', 0.1);
        break;
      case 'gameStart':
        this.arp(ctx, dest, [392, 523, 659, 784], 0.09, 0.3, 0.12, 'triangle');
        break;
      case 'gameEnd':
        this.arp(ctx, dest, [523, 659, 784, 1047, 1319], 0.1, 0.45, 0.11, 'triangle');
        break;
      case 'click':
        soft(480, 420, 0.03, 0.045);
        break;
      case 'tick':
        soft(980, 900, 0.025, 0.045, 'square');
        break;
      case 'hint':
        this.arp(ctx, dest, [660, 880, 1100], 0.07, 0.2, 0.09, 'sine');
        break;
    }
  }

  play(name: SoundName, pack: PackId, volume: number, enabled: boolean): void {
    if (!enabled || volume <= 0.001) return;
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const last = this.lastPlayed.get(name) ?? 0;
    if (now - last < 24) return;
    this.lastPlayed.set(name, now);

    const ctx = this.ensure();
    if (!ctx || !this.master) return;
    this.master.gain.value = Math.min(1, Math.max(0, volume)) * 0.6;
    try {
      this.synth(pack, name, ctx, this.master);
    } catch {
      // Audio is a progressive enhancement — never break the game because of it.
    }
  }
}

export const sound = new SoundEngine();
