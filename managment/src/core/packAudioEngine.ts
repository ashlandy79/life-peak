// managment/src/core/packAudioEngine.ts
// 1:1 Synthesized Web Audio Engine based on https://holo.yashb.xyz/

const VOLUME = 0.8;
const MUTE_STORAGE_KEY = 'holo-muted';

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

// C major pentatonic note frequency calculation
const note = (i: number) =>
  440 * 2 ** ((72 + 12 * Math.floor(i / 5) + [0, 2, 4, 7, 9][i % 5] - 69) / 12);

export class PackAudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private limit: DynamicsCompressorNode | null = null;
  private room: ConvolverNode | null = null;
  private wet: GainNode | null = null;
  private hissBuffer: AudioBuffer | null = null;
  private foilBuffer: AudioBuffer | null = null;
  private ripBody: AudioBufferSourceNode | null = null;
  private ripShape: BiquadFilterNode | null = null;
  private ripTop: BiquadFilterNode | null = null;
  private ripGain: GainNode | null = null;
  private ripLevel = 0;
  private muted = false;
  private initialized = false;

  constructor() {
    try {
      if (typeof window !== 'undefined') {
        this.muted = localStorage.getItem(MUTE_STORAGE_KEY) === '1';
      }
    } catch {}
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(nextMuted: boolean): boolean {
    this.muted = nextMuted;
    try {
      if (typeof window !== 'undefined') {
        localStorage.setItem(MUTE_STORAGE_KEY, nextMuted ? '1' : '0');
      }
    } catch {}
    this.mute(nextMuted);
    if (!nextMuted) this.tick();
    return this.muted;
  }

  public toggleMute(): boolean {
    return this.setMuted(!this.muted);
  }

  public wake(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    if (typeof window === 'undefined') return;

    const AC =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AC) return;

    try {
      const ctx = new AC({ latencyHint: 'interactive' });
      this.ctx = ctx;
      const sr = ctx.sampleRate;

      const master = ctx.createGain();
      const limit = ctx.createDynamicsCompressor();
      const room = ctx.createConvolver();
      const wet = ctx.createGain();

      limit.threshold.value = -9;
      limit.knee.value = 6;
      limit.ratio.value = 8;
      limit.attack.value = 0.002;
      limit.release.value = 0.1;

      master.gain.value = this.muted ? 0 : VOLUME;
      wet.gain.value = 0.3;

      master.connect(limit).connect(ctx.destination);
      room.connect(wet).connect(master);

      this.master = master;
      this.limit = limit;
      this.room = room;
      this.wet = wet;

      const sheet = (
        channels: number,
        seconds: number,
        fill: (channelData: Float32Array) => void
      ) => {
        const b = ctx.createBuffer(channels, Math.floor(seconds * sr), sr);
        for (let c = 0; c < channels; c++) fill(b.getChannelData(c));
        return b;
      };

      this.hissBuffer = sheet(1, 1.0, (d) => {
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      });

      // Hundreds of tiny ticks, each is one fold of foil giving way (trimmed for <2ms init)
      this.foilBuffer = sheet(1, 1.0, (d) => {
        for (let n = 0; n < 420; n++) {
          const start = Math.floor(Math.random() * (d.length - 220));
          const amp =
            Math.random() ** 3 * (Math.random() < 0.5 ? -1 : 1);
          const len = 25 + Math.floor(Math.random() * 160);
          for (let i = 0; i < len; i++) {
            d[start + i] +=
              amp * (Math.random() * 2 - 1) * Math.exp((-i / len) * 5);
          }
        }
      });

      // Convolver room impulse response (compact stereo tail for zero first-touch hitch)
      room.buffer = sheet(2, 0.42, (d) => {
        let soft = 0;
        for (let i = 0; i < d.length; i++) {
          const k = i / d.length;
          soft += (Math.random() * 2 - 1 - soft) * (0.5 - 0.42 * k);
          d[i] = soft * (1 - k) ** 3;
        }
      });

      // Continuous ripping sound generator
      const ripBody = ctx.createBufferSource();
      const ripShape = ctx.createBiquadFilter();
      const ripTop = ctx.createBiquadFilter();
      const ripGain = ctx.createGain();

      ripBody.buffer = this.foilBuffer;
      ripBody.loop = true;
      ripShape.type = 'bandpass';
      ripShape.Q.value = 0.6;
      ripTop.type = 'lowpass';
      ripTop.frequency.value = 8500;
      ripGain.gain.value = 0;

      ripBody.connect(ripShape).connect(ripTop).connect(ripGain);
      this.out(ripGain, 0.12);
      ripBody.start();

      this.ripBody = ripBody;
      this.ripShape = ripShape;
      this.ripTop = ripTop;
      this.ripGain = ripGain;

      this.initialized = true;
      ctx.resume().catch(() => {});
    } catch {
      this.initialized = false;
    }
  }

  private out(node: AudioNode, send = 0): void {
    if (!this.ctx || !this.master) return;
    node.connect(this.master);
    if (send && this.room) {
      const s = this.ctx.createGain();
      s.gain.value = send;
      node.connect(s).connect(this.room);
    }
  }

  private env(
    param: AudioParam,
    at: number,
    peak: number,
    attack: number,
    dur: number
  ): void {
    param.setValueAtTime(0.0001, at);
    param.exponentialRampToValueAtTime(peak, at + attack);
    param.exponentialRampToValueAtTime(0.0001, at + dur);
  }

  private air({
    at = this.now(),
    buffer = this.hissBuffer,
    type = 'bandpass' as BiquadFilterType,
    from = 1000,
    to = 1000,
    Q = 1,
    gain = 0.1,
    attack = 0.004,
    dur = 0.1,
    send = 0,
    pan = [0, 0] as number[] | Float32Array,
    bell = false,
  }: {
    at?: number;
    buffer?: AudioBuffer | null;
    type?: BiquadFilterType;
    from?: number;
    to?: number;
    Q?: number;
    gain?: number;
    attack?: number;
    dur?: number;
    send?: number;
    pan?: number[] | Float32Array;
    bell?: boolean;
  }): void {
    if (!this.ctx || !buffer) return;
    const s = this.ctx.createBufferSource();
    const f = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    const p = this.ctx.createStereoPanner();

    s.buffer = buffer;
    s.loop = true;
    f.type = type;
    f.Q.value = Q;
    f.frequency.setValueAtTime(from, at);
    f.frequency.exponentialRampToValueAtTime(to, at + dur);

    if (bell) {
      g.gain.setValueCurveAtTime(
        Float32Array.from(
          { length: 48 },
          (_, i) => gain * Math.sin((Math.PI * i) / 47) ** 2
        ),
        at,
        dur
      );
    } else {
      this.env(g.gain, at, gain, attack, dur);
    }

    if (pan instanceof Float32Array || pan.length > 2) {
      p.pan.setValueCurveAtTime(pan as Float32Array, at, dur);
    } else {
      p.pan.setValueAtTime(pan[0] ?? 0, at);
      p.pan.linearRampToValueAtTime(pan[1] ?? pan[0] ?? 0, at + dur);
    }

    s.connect(f).connect(g).connect(p);
    this.out(p, send);
    s.start(at, Math.random() * 1.8);
    s.stop(at + dur + 0.02);
  }

  private chime(
    freq: number,
    {
      at = this.now(),
      gain = 0.1,
      dur = 0.5,
      send = 0.5,
      pan = 0,
    }: {
      at?: number;
      gain?: number;
      dur?: number;
      send?: number;
      pan?: number;
    } = {}
  ): void {
    if (!this.ctx) return;
    const g = this.ctx.createGain();
    const p = this.ctx.createStereoPanner();
    g.gain.value = gain;
    p.pan.value = pan;
    g.connect(p);
    this.out(p, send);

    for (const [ratio, level, life] of [
      [1, 1, 1],
      [3.9, 0.18, 0.22],
      [9.2, 0.05, 0.08],
    ]) {
      const o = this.ctx.createOscillator();
      const a = this.ctx.createGain();
      const d = Math.max(0.03, dur * life);
      o.frequency.value = freq * ratio;
      this.env(a.gain, at, level, 0.002, d);
      o.connect(a).connect(g);
      o.start(at);
      o.stop(at + d + 0.02);
    }
  }

  private coo(
    freq: number,
    shape: [number, number][],
    {
      at = this.now(),
      gain = 0.06,
      attack = 0.008,
      wobble = 0,
      send = 0.25,
      pan = 0,
      wave = 'triangle' as OscillatorType,
    }: {
      at?: number;
      gain?: number;
      attack?: number;
      wobble?: number;
      send?: number;
      pan?: number;
      wave?: OscillatorType;
    } = {}
  ): void {
    if (!this.ctx) return;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    const p = this.ctx.createStereoPanner();
    const lastPoint = shape[shape.length - 1];
    const dur = (lastPoint ? lastPoint[0] : 0.2) + 0.05;

    o.type = wave;
    p.pan.value = pan;
    for (const [s, m] of shape) {
      if (s) {
        o.frequency.exponentialRampToValueAtTime(freq * m, at + s);
      } else {
        o.frequency.setValueAtTime(freq * m, at);
      }
    }
    this.env(g.gain, at, gain, attack, dur);
    if (wobble) {
      const l = this.ctx.createOscillator();
      const d = this.ctx.createGain();
      l.frequency.value = 24;
      d.gain.value = freq * wobble;
      l.connect(d).connect(o.frequency);
      l.start(at);
      l.stop(at + dur);
    }
    o.connect(g).connect(p);
    this.out(p, send);
    o.start(at);
    o.stop(at + dur + 0.02);
  }

  private sparkle(n: number, at: number, spread: number, level: number): void {
    for (let i = 0; i < n; i++) {
      this.chime(note(8 + Math.floor(Math.random() * 5)), {
        at: at + Math.random() * spread,
        gain: level * (1 + Math.random()),
        pan: Math.random() * 1.6 - 0.8,
      });
    }
  }

  public now(): number {
    return this.ctx ? this.ctx.currentTime : 0;
  }

  public mute(off: boolean, at = this.now()): void {
    if (!this.master) return;
    this.master.gain.setTargetAtTime(off ? 0 : VOLUME, at, 0.015);
  }

  public rip(v: number, at = this.now()): void {
    this.wake();
    if (!this.ripGain || !this.ripShape || !this.ripBody) return;
    const clampedV = clamp(v, 0, 1);
    if (
      Math.abs(clampedV - this.ripLevel) < 0.01 &&
      (clampedV || !this.ripLevel)
    )
      return;
    const rising = clampedV > this.ripLevel;
    this.ripLevel = clampedV;
    this.ripGain.gain.setTargetAtTime(
      clampedV ** 0.8 * 0.15,
      at,
      rising ? 0.008 : 0.05
    );
    this.ripShape.frequency.setTargetAtTime(1800 + 2000 * clampedV, at, 0.02);
    this.ripBody.playbackRate.setTargetAtTime(0.7 + 0.8 * clampedV, at, 0.02);
  }

  public grab(at = this.now()): void {
    this.wake();
    this.air({
      at,
      buffer: this.foilBuffer,
      from: 3000,
      to: 2200,
      Q: 0.7,
      gain: 0.3,
      attack: 0.003,
      dur: 0.09,
    });
  }

  public eep(at = this.now()): void {
    this.wake();
    this.coo(
      1250,
      [
        [0, 0.82],
        [0.05, 1.25],
        [0.13, 1.02],
      ],
      { at, gain: 0.05, wobble: 0.04 }
    );
  }

  public phew(at = this.now()): void {
    this.wake();
    this.coo(
      900,
      [
        [0, 1.1],
        [0.24, 0.6],
      ],
      { at, gain: 0.05, send: 0.45 }
    );
    this.air({
      at,
      from: 1500,
      to: 700,
      Q: 0.6,
      gain: 0.03,
      attack: 0.02,
      dur: 0.26,
    });
  }

  public boing(at = this.now()): void {
    this.wake();
    this.coo(
      340,
      [
        [0, 0.8],
        [0.05, 1.6],
        [0.12, 0.85],
        [0.2, 1.25],
        [0.3, 1],
      ],
      { at, gain: 0.12, send: 0.2 }
    );
  }

  public pop(flies = true, at = this.now()): void {
    this.wake();
    this.air({
      at,
      from: 5000,
      to: 1800,
      Q: 0.9,
      gain: 0.14,
      attack: 0.002,
      dur: 0.1,
    });
    this.coo(
      300,
      [
        [0, 0.8],
        [0.05, 3.4],
      ],
      { at, gain: 0.3, send: 0.15 }
    );
    if (!flies) return;
    this.air({
      at: at + 0.01,
      from: 500,
      to: 3200,
      Q: 0.8,
      gain: 0.09,
      attack: 0.2,
      dur: 0.7,
      send: 0.6,
    });
    this.coo(
      540,
      [
        [0, 1],
        [0.6, 3],
      ],
      { at: at + 0.02, gain: 0.03, attack: 0.22, wobble: 0.012, send: 0.6 }
    );
    this.sparkle(3, at + 0.12, 0.5, 0.018);
  }

  public swirl(len = 1.25, at = this.now()): void {
    this.wake();
    this.air({
      at,
      from: 700,
      to: 1800,
      Q: 0.9,
      gain: 0.12,
      attack: len * 0.4,
      dur: len,
      send: 0.4,
      pan: Float32Array.from({ length: 64 }, (_, i) => {
        const u = i / 63;
        return Math.cos((1 - (1 - u) ** 2) * Math.PI * 2.5) * (1 - u) * 0.8;
      }),
    });
  }

  public land(at = this.now()): void {
    this.wake();
    this.air({
      at,
      from: 2600,
      to: 1300,
      Q: 0.6,
      gain: 0.07,
      attack: 0.002,
      dur: 0.05,
    });
    this.coo(
      659,
      [
        [0, 0.94],
        [0.035, 1],
      ],
      {
        at: at + 0.06,
        gain: 0.04,
        attack: 0.006,
        send: 0.06,
        pan: 0,
        wave: 'sine',
      }
    );
  }

  public lift(at = this.now()): void {
    this.wake();
    this.air({
      at,
      type: 'lowpass',
      from: 760,
      to: 480,
      Q: 0.3,
      gain: 0.045,
      bell: true,
      dur: 0.22,
      pan: [0, 0],
    });
  }

  public tick(at = this.now()): void {
    this.wake();
    this.coo(
      880,
      [
        [0, 0.9],
        [0.05, 1.12],
      ],
      { at, gain: 0.04, send: 0 }
    );
  }

  public anticipation(tier: 'common' | 'rare' | 'epic' | 'secret' = 'rare', at = this.now()): void {
    this.wake();
    if (tier === 'common') return;
    if (tier === 'epic' || tier === 'secret') {
      this.air({
        at,
        from: tier === 'secret' ? 420 : 620,
        to: tier === 'secret' ? 3200 : 2200,
        Q: 2.2,
        gain: tier === 'secret' ? 0.14 : 0.09,
        attack: 0.04,
        dur: 0.42,
        send: 0.55,
      });
      this.chime(tier === 'secret' ? note(10) : note(7), {
        at: at + 0.02,
        gain: tier === 'secret' ? 0.08 : 0.055,
        dur: 0.55,
        pan: 0,
        send: 0.5,
      });
    }
  }

  public rarityChord(tier: 'common' | 'rare' | 'epic' | 'secret' = 'rare', at = this.now()): void {
    this.wake();
    if (tier === 'common') return;
    const notes =
      tier === 'secret'
        ? [note(0), note(4), note(7), note(11), note(14)]
        : tier === 'epic'
          ? [note(0), note(4), note(7), note(10)]
          : [note(4), note(9)];
    notes.forEach((f, idx) => {
      this.chime(f, {
        at: at + idx * 0.055,
        gain: tier === 'secret' ? 0.085 : 0.065,
        dur: tier === 'secret' ? 1.1 : 0.75,
        pan: (idx % 2 === 0 ? -1 : 1) * 0.35,
        send: 0.55,
      });
    });
  }

  public arrive(at = this.now()): void {
    this.wake();
    this.air({
      at,
      from: 900,
      to: 2600,
      gain: 0.06,
      attack: 0.3,
      dur: 0.75,
      send: 0.4,
      pan: [0.7, 0],
    });
    if (this.foilBuffer) {
      this.air({
        at: at + 0.72,
        buffer: this.foilBuffer,
        from: 3000,
        to: 2200,
        Q: 0.7,
        gain: 0.16,
        attack: 0.003,
        dur: 0.09,
      });
    }
    this.coo(
      note(3),
      [
        [0, 0.9],
        [0.05, 1.03],
      ],
      { at: at + 0.78, gain: 0.05 }
    );
    this.coo(
      note(5),
      [
        [0, 0.9],
        [0.06, 1.03],
      ],
      { at: at + 0.87, gain: 0.05 }
    );
  }

  // Backward compatibility alias methods
  public unlock(): boolean {
    this.wake();
    return true;
  }
  public playTearLoop(speed = 0): void {
    this.rip(speed);
  }
  public stopTearLoop(): void {
    this.rip(0);
  }
  public playTearBurst(): void {
    this.pop(true);
  }
  public playSnapBack(): void {
    this.boing();
  }
  public playCardRevealChime(): void {
    this.land();
  }
  public dispose(): void {
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
