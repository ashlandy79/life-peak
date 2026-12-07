import { Platform } from 'react-native';
import { SettingsRepository } from './SettingsRepository';

/**
 * 零资产体积程序化微拟音服务（Web Audio API 离线合成）
 * - 仅在 Web/PC 端生效；原生端静默空操作（原生端保留 Haptics 触感震动）
 * - 自动订阅 SettingsRepository 的 soundEnabled 开关
 */
class MicroSoundServiceImpl {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private soundEnabled = true;
  private settingsInitialized = false;
  private lastTickTime = 0;

  private ensureSettings(): void {
    if (this.settingsInitialized) return;
    this.settingsInitialized = true;
    void SettingsRepository.getSettings().then((s) => {
      this.soundEnabled = s.soundEnabled;
    });
    SettingsRepository.subscribe((s) => {
      this.soundEnabled = s.soundEnabled;
    });
  }

  private getAudioGraph(): { ctx: AudioContext; master: GainNode } | null {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
    this.ensureSettings();
    if (!this.soundEnabled) return null;

    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;

      if (!this.ctx) {
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = 0.8;
        this.masterGain.connect(this.ctx.destination);
      }

      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }

      if (!this.masterGain) return null;
      return { ctx: this.ctx, master: this.masterGain };
    } catch {
      return null;
    }
  }

  private playCrystalNote(
    ctx: AudioContext,
    master: GainNode,
    freq: number,
    startTime: number,
    peakGain = 0.045
  ): void {
    const tri = ctx.createOscillator();
    const harmonic = ctx.createOscillator();
    const noteGain = ctx.createGain();

    tri.type = 'triangle';
    tri.frequency.setValueAtTime(freq, startTime);

    harmonic.type = 'sine';
    harmonic.frequency.setValueAtTime(freq * 2, startTime);

    const harmonicGain = ctx.createGain();
    harmonicGain.gain.setValueAtTime(0.2, startTime);

    noteGain.gain.setValueAtTime(0.0001, startTime);
    noteGain.gain.linearRampToValueAtTime(peakGain, startTime + 0.005);
    noteGain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.605);

    tri.connect(noteGain);
    harmonic.connect(harmonicGain);
    harmonicGain.connect(noteGain);
    noteGain.connect(master);

    tri.start(startTime);
    harmonic.start(startTime);
    tri.stop(startTime + 0.63);
    harmonic.stop(startTime + 0.63);
  }

  /**
   * 刻度/标签轻哒声（带 35ms 节流防高频连响）
   */
  tick(): void {
    const nowMs = Date.now();
    if (nowMs - this.lastTickTime < 35) return;
    this.lastTickTime = nowMs;

    const graph = this.getAudioGraph();
    if (!graph) return;

    try {
      const { ctx, master } = graph;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(2400, now);
      osc.frequency.exponentialRampToValueAtTime(1600, now + 0.03);

      gain.gain.setValueAtTime(0.05, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);

      osc.connect(gain);
      gain.connect(master);
      osc.start(now);
      osc.stop(now + 0.05);
    } catch {
      // ignore audio context errors
    }
  }

  /**
   * 卡片滑移/换卡擦纸声
   */
  swap(): void {
    const graph = this.getAudioGraph();
    if (!graph) return;

    try {
      const { ctx, master } = graph;
      const now = ctx.currentTime;

      // 1. 0.2s 柔和带通白噪（纸卡滑擦）
      const bufferSize = Math.max(1, Math.floor(ctx.sampleRate * 0.2));
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      const noise = ctx.createBufferSource();
      noise.buffer = buffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1800, now);
      filter.Q.setValueAtTime(0.8, now);

      const noiseGain = ctx.createGain();
      noiseGain.gain.setValueAtTime(0.0001, now);
      noiseGain.gain.linearRampToValueAtTime(0.06, now + 0.01);
      noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.19);

      noise.connect(filter);
      filter.connect(noiseGain);
      noiseGain.connect(master);
      noise.start(now);
      noise.stop(now + 0.2);

      // 2. 低切空气涡流正弦滑音
      const sine = ctx.createOscillator();
      const sineGain = ctx.createGain();
      sine.type = 'sine';
      sine.frequency.setValueAtTime(520, now);
      sine.frequency.exponentialRampToValueAtTime(380, now + 0.16);

      sineGain.gain.setValueAtTime(0.03, now);
      sineGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);

      sine.connect(sineGain);
      sineGain.connect(master);
      sine.start(now);
      sine.stop(now + 0.17);
    } catch {
      // ignore
    }
  }

  /**
   * 轻柔三连音提示音（F5 - A5 - C6）
   */
  chime(): void {
    const graph = this.getAudioGraph();
    if (!graph) return;

    try {
      const { ctx, master } = graph;
      const now = ctx.currentTime;
      const notes = [698.46, 880.0, 1046.5];
      notes.forEach((freq, i) => {
        this.playCrystalNote(ctx, master, freq, now + i * 0.07, 0.045);
      });
    } catch {
      // ignore
    }
  }

  /**
   * 成就/完成六连水晶泛音（F5 - A5 - C6 - D6 - C6 - F6）
   */
  success(): void {
    const graph = this.getAudioGraph();
    if (!graph) return;

    try {
      const { ctx, master } = graph;
      const now = ctx.currentTime;
      const notes = [698.46, 880.0, 1046.5, 1174.66, 1046.5, 1396.91];
      notes.forEach((freq, i) => {
        this.playCrystalNote(ctx, master, freq, now + i * 0.055, 0.045);
      });
    } catch {
      // ignore
    }
  }
}

export const MicroSound = new MicroSoundServiceImpl();
