/**
 * 纯程序化 Web Audio 铝箔卡包撕裂音效合成引擎 (Zero-Asset Procedural Audio Synthesizer)
 * - 汲取 holo.yashb.xyz 的纯代码合成精髓，无需任何外部 MP3/WAV 文件
 * - 白噪声带通滤波 (Hiss Bandpass) 模拟微风与空气破裂
 * - 随机多微簇脉冲 (Foil Micro-ticks) 模拟铝箔金属薄膜分子在撕扯时崩断的细腻微爆音
 * - 随手指拖拽速度实时映射音量与截止频率 (Realtime Velocity-Mapped Rip)
 * - 卡片破袋升起时的天体五声音阶风铃声 (Pentatonic Sparkle Chimes)
 */

export interface FoilAudioController {
  rip: (speedNorm: number) => void;
  grab: () => void;
  boing: () => void;
  pop: () => void;
  sparkle: () => void;
  crinkle: (speedNorm: number) => void;
  setMuted: (muted: boolean) => void;
  isMuted: () => boolean;
  toggleMute: () => boolean;
  wake: () => void;
  dispose: () => void;
}

const STORAGE_KEY = 'tcg-pack-audio-muted';

export function createFoilAudioSynthesizer(initialVolume = 0.85): FoilAudioController {
  let ctx: AudioContext | null = null;
  let masterGain: GainNode | null = null;
  let ripGain: GainNode | null = null;
  let ripFilter: BiquadFilterNode | null = null;
  let ripSource: AudioBufferSourceNode | null = null;
  let crinkleGain: GainNode | null = null;
  let crinkleSource: AudioBufferSourceNode | null = null;

  let currentRipLevel = 0;
  let currentCrinkleLevel = 0;
  let isMutedState = false;

  try {
    isMutedState = localStorage.getItem(STORAGE_KEY) === '1';
  } catch {
    // ignore
  }

  const pentatonicNote = (index: number) => {
    // 从 C5 (523.25Hz) 开始的五声音阶序列 (C, D, E, G, A)
    const scale = [0, 2, 4, 7, 9];
    const octave = Math.floor(index / 5);
    const semitone = 72 + octave * 12 + scale[index % 5];
    return 440 * Math.pow(2, (semitone - 69) / 12);
  };

  function initAudio() {
    if (ctx) {
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      return;
    }

    const AudioContextClass =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return;

    try {
      ctx = new AudioContextClass({ latencyHint: 'interactive' });
      const sr = ctx.sampleRate;

      // 1. 主输出与动态压缩器
      masterGain = ctx.createGain();
      masterGain.gain.value = isMutedState ? 0 : initialVolume;

      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -9;
      limiter.knee.value = 6;
      limiter.ratio.value = 8;
      limiter.attack.value = 0.002;
      limiter.release.value = 0.1;

      masterGain.connect(limiter).connect(ctx.destination);

      // 2. 空间微混响混音 (Room Reverb)
      const room = ctx.createConvolver();
      const wetGain = ctx.createGain();
      wetGain.gain.value = 0.28;

      // 合成 0.7 秒精巧铝箔明亮空间混响脉冲响应
      const roomLen = Math.floor(0.7 * sr);
      const roomBuffer = ctx.createBuffer(2, roomLen, sr);
      for (let c = 0; c < 2; c++) {
        const d = roomBuffer.getChannelData(c);
        let soft = 0;
        for (let i = 0; i < d.length; i++) {
          const k = i / d.length;
          soft += (Math.random() * 2 - 1 - soft) * (0.5 - 0.42 * k);
          d[i] = soft * Math.pow(1 - k, 3);
        }
      }
      room.buffer = roomBuffer;
      room.connect(wetGain).connect(masterGain);

      // 3. 生成铝箔微断裂脉冲缓冲区 (Foil Micro-ticks Buffer)
      const foilLen = Math.floor(2.0 * sr);
      const foilBuffer = ctx.createBuffer(1, foilLen, sr);
      const fd = foilBuffer.getChannelData(0);
      for (let n = 0; n < 950; n++) {
        const start = Math.floor(Math.random() * (fd.length - 400));
        const amp = Math.pow(Math.random(), 3) * (Math.random() < 0.5 ? -1 : 1);
        const len = 30 + Math.floor(Math.random() * 280);
        for (let i = 0; i < len; i++) {
          fd[start + i] += amp * (Math.random() * 2 - 1) * Math.exp((-i / len) * 5.2);
        }
      }

      // 4. 构建连续实时撕裂通道 (Continuous Tearing Channel)
      ripSource = ctx.createBufferSource();
      ripSource.buffer = foilBuffer;
      ripSource.loop = true;

      ripFilter = ctx.createBiquadFilter();
      ripFilter.type = 'bandpass';
      ripFilter.Q.value = 0.65;
      ripFilter.frequency.value = 2200;

      const ripTopCut = ctx.createBiquadFilter();
      ripTopCut.type = 'lowpass';
      ripTopCut.frequency.value = 6500;

      ripGain = ctx.createGain();
      ripGain.gain.value = 0;

      ripSource.connect(ripFilter).connect(ripTopCut).connect(ripGain);
      ripGain.connect(masterGain);
      ripGain.connect(room);
      ripSource.start();

      // 5. 构建卡包向下拉扯堆叠揉捏通道 (Crinkle Channel)
      crinkleSource = ctx.createBufferSource();
      crinkleSource.buffer = foilBuffer;
      crinkleSource.loop = true;

      const crinkleFilter = ctx.createBiquadFilter();
      crinkleFilter.type = 'bandpass';
      crinkleFilter.Q.value = 0.9;
      crinkleFilter.frequency.value = 1400;

      crinkleGain = ctx.createGain();
      crinkleGain.gain.value = 0;

      crinkleSource.connect(crinkleFilter).connect(crinkleGain);
      crinkleGain.connect(masterGain);
      crinkleSource.start();

      ctx.resume().catch(() => {});
    } catch {
      // ignore
    }
  }

  // 辅助函数：播放单次瞬态微风与空气破裂音
  function playPuff(fromFreq: number, toFreq: number, gainVal: number, dur: number) {
    if (!ctx || !masterGain || isMutedState) return;
    try {
      const now = ctx.currentTime;
      const sr = ctx.sampleRate;
      const noiseBuffer = ctx.createBuffer(1, Math.floor(0.8 * sr), sr);
      const nd = noiseBuffer.getChannelData(0);
      for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;

      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.value = 0.85;
      filter.frequency.setValueAtTime(fromFreq, now);
      filter.frequency.exponentialRampToValueAtTime(toFreq, now + dur);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(gainVal, now + dur * 0.2);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      src.connect(filter).connect(gain).connect(masterGain);
      src.start(now);
      src.stop(now + dur + 0.05);
    } catch {
      // ignore
    }
  }

  // 辅助函数：单次叮当微风铃音
  function playChime(freq: number, gainVal = 0.08, dur = 0.6) {
    if (!ctx || !masterGain || isMutedState) return;
    try {
      const now = ctx.currentTime;
      const g = ctx.createGain();
      g.gain.value = gainVal;
      g.connect(masterGain);

      // 基频与两层微金属泛音 (Overtones)
      const harmonics = [
        { ratio: 1.0, level: 1.0, life: 1.0 },
        { ratio: 3.92, level: 0.22, life: 0.35 },
        { ratio: 9.18, level: 0.08, life: 0.15 },
      ];

      for (const h of harmonics) {
        const osc = ctx.createOscillator();
        const a = ctx.createGain();
        const d = Math.max(0.04, dur * h.life);

        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq * h.ratio, now);

        a.gain.setValueAtTime(0.0001, now);
        a.gain.exponentialRampToValueAtTime(h.level, now + 0.003);
        a.gain.exponentialRampToValueAtTime(0.0001, now + d);

        osc.connect(a).connect(g);
        osc.start(now);
        osc.stop(now + d + 0.02);
      }
    } catch {
      // ignore
    }
  }

  return {
    wake: () => {
      initAudio();
    },

    rip: (speedNorm: number) => {
      initAudio();
      if (!ctx || !ripGain || !ripFilter || isMutedState) return;
      const v = Math.min(1.0, Math.max(0.0, speedNorm));
      if (Math.abs(v - currentRipLevel) < 0.01 && (v || !currentRipLevel)) return;

      const rising = v > currentRipLevel;
      currentRipLevel = v;
      const now = ctx.currentTime;

      // 音量由速度以非线性曲线映射
      const targetGain = Math.pow(v, 0.75) * 0.22;
      ripGain.gain.setTargetAtTime(targetGain, now, rising ? 0.008 : 0.04);
      // 带通频率由速度驱动：拖拽越快声音越高亢脆利
      ripFilter.frequency.setTargetAtTime(1700 + 2600 * v, now, 0.02);
      if (ripSource) {
        ripSource.playbackRate.setTargetAtTime(0.8 + 0.9 * v, now, 0.02);
      }
    },

    crinkle: (speedNorm: number) => {
      initAudio();
      if (!ctx || !crinkleGain || isMutedState) return;
      const v = Math.min(1.0, Math.max(0.0, speedNorm));
      if (Math.abs(v - currentCrinkleLevel) < 0.01 && (v || !currentCrinkleLevel)) return;
      currentCrinkleLevel = v;
      const now = ctx.currentTime;
      crinkleGain.gain.setTargetAtTime(Math.pow(v, 0.8) * 0.16, now, 0.03);
    },

    grab: () => {
      initAudio();
      playPuff(3200, 2100, 0.18, 0.08);
    },

    boing: () => {
      initAudio();
      playPuff(1400, 600, 0.12, 0.22);
    },

    pop: () => {
      initAudio();
      // 封条完全扯断瞬间的空气破裂与脆响
      playPuff(4800, 1600, 0.24, 0.09);
      // 全息光芒上升柔风
      setTimeout(() => {
        playPuff(600, 3200, 0.10, 0.45);
      }, 50);
    },

    sparkle: () => {
      initAudio();
      // 触发五声音阶全息星芒闪烁音
      for (let i = 0; i < 4; i++) {
        setTimeout(() => {
          const noteIndex = 6 + Math.floor(Math.random() * 8);
          playChime(pentatonicNote(noteIndex), 0.09, 0.65);
        }, i * 90);
      }
    },

    setMuted: (muted: boolean) => {
      isMutedState = muted;
      try {
        localStorage.setItem(STORAGE_KEY, muted ? '1' : '0');
      } catch {
        // ignore
      }
      if (ctx && masterGain) {
        const now = ctx.currentTime;
        masterGain.gain.setTargetAtTime(muted ? 0 : initialVolume, now, 0.015);
      }
    },

    isMuted: () => isMutedState,

    toggleMute: () => {
      const next = !isMutedState;
      isMutedState = next;
      try {
        localStorage.setItem(STORAGE_KEY, next ? '1' : '0');
      } catch {
        // ignore
      }
      if (ctx && masterGain) {
        const now = ctx.currentTime;
        masterGain.gain.setTargetAtTime(next ? 0 : initialVolume, now, 0.015);
      }
      return next;
    },

    dispose: () => {
      if (ctx) {
        try {
          ctx.close();
        } catch {
          // ignore
        }
        ctx = null;
      }
    },
  };
}
