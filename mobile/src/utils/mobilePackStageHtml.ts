// mobile/src/utils/mobilePackStageHtml.ts
// 1:1 物理全息卡包撕裂微舞台 HTML 引擎（iOS / Android WebView 与 Web iframe 共用）
// V1.0 修复：
// 1. 移除会与 <base href> 冲突且导致纯白扇形块穿帮的 SVG <mask>/url(#b) 射线，改用 Canvas 2D 柔和加色体积光束（透明边缘羽化，零白块）；
// 2. 撕开瞬间保留完整彩带（流苏长丝带 + 彩纸碎片 + 星环扩散 + 撕条抛飞）约 850ms 完整演出后再通知宿主翻卡，同时在 T=0ms 即发出 tearing_celebration 确保幂等落盘；
// 3. 接收宿主 { type: 'triggerAutoTear' } 指令，使「点击直接拆开卡包」同样展示完整顺滑撕包 + 彩带特效；
// 4. 降低多薄片 clip-path 顶点数并关闭薄片冗余 filter，保证手机端稳定 60fps。

export type MobilePackRarity = 'common' | 'rare' | 'epic' | 'secret';

export interface MobilePackHtmlOptions {
  frontUrl: string;
  backUrl: string;
  rarity: MobilePackRarity;
  soundEnabled: boolean;
  packWidth?: number;
  baseHref?: string;
  qualityTier?: 'high' | 'medium';
  reduceMotion?: boolean;
}

export function resolveMobilePackRarity(card?: {
  tier?: string;
  tags?: string[];
  rarityTag?: string;
}): MobilePackRarity {
  if (!card) return 'rare';
  const tags = (card.tags || []).map((t) => t.toLowerCase());
  const rt = (card.rarityTag || '').toLowerCase();
  if (tags.includes('secret') || tags.includes('隐藏') || rt === 'ur' || rt === 'sp' || rt === 'secret') {
    return 'secret';
  }
  if (tags.includes('epic') || tags.includes('史诗') || rt === 'ssr' || card.tier === 'advanced') {
    return 'epic';
  }
  if (card.tier === 'common') return 'common';
  return 'rare';
}

export function buildMobileHoloPackHtml(opts: MobilePackHtmlOptions): string {
  const safeFront = JSON.stringify(opts.frontUrl);
  const safeBack = JSON.stringify(opts.backUrl);
  const safeRarity = JSON.stringify(opts.rarity);
  const safeSound = opts.soundEnabled ? 'true' : 'false';
  const safeQuality = JSON.stringify(opts.qualityTier === 'medium' ? 'medium' : 'high');
  const safeReduceMotion = opts.reduceMotion ? 'true' : 'false';
  const packWidthCss = opts.packWidth
    ? `${Math.round(opts.packWidth)}px`
    : 'min(74vw, calc(78vh * 0.6115), 296px)';

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no" />
<style>
  * { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }
  html, body {
    margin: 0;
    padding: 0;
    width: 100%;
    height: 100%;
    overflow: hidden;
    background: transparent !important;
    user-select: none;
    -webkit-user-select: none;
    touch-action: none;
  }
  :root {
    --pack: #d7dce8;
    --pw: ${packWidthCss};
    --ph: calc(var(--pw) / 0.6115);
    --crimp: calc(var(--ph) * .068);
    --d: 14px;
    --rainbow: repeating-linear-gradient(110deg, #ff7aa8 0%, #ffcf6b 5%, #a8ff8a 10%, #6be2ff 15%, #9b8cff 20%, #ff7aa8 25%);
    --holo-front: url(${safeFront});
    --holo-back: url(${safeBack});
  }
  .stage {
    position: absolute;
    inset: 0;
    overflow: visible;
    perspective: 1400px;
    perspective-origin: 50% 48%;
    background: transparent;
  }
  .dim {
    position: absolute;
    inset: 0;
    pointer-events: none;
    background: radial-gradient(circle at 50% 44%, rgba(255, 255, 255, 0.52) 0%, rgba(186, 230, 253, 0.22) 34%, rgba(186, 230, 253, 0) 64%);
    opacity: 0;
    transition: opacity 0.25s ease;
    z-index: 2;
  }
  .burst-ring {
    position: absolute;
    left: 50%;
    top: 48%;
    width: var(--pw);
    height: var(--pw);
    margin: calc(var(--pw) / -2) 0 0 calc(var(--pw) / -2);
    border-radius: 50%;
    border: 4px solid transparent;
    pointer-events: none;
    opacity: 0;
    z-index: 12;
  }
  .burst-ring.active { animation: ringOut 0.72s cubic-bezier(0.16, 1, 0.3, 1) forwards; }
  @keyframes ringOut {
    0% { opacity: 0.92; transform: scale(0.35); border-width: 5px; }
    100% { opacity: 0; transform: scale(2.15); border-width: 1px; }
  }
  .burst-flash {
    position: absolute;
    inset: 0;
    pointer-events: none;
    opacity: 0;
    z-index: 22;
    mix-blend-mode: screen;
  }
  .burst-flash.active { animation: flashOut 0.52s cubic-bezier(0.16, 1, 0.3, 1) forwards; }
  @keyframes flashOut {
    0% { opacity: 0; }
    16% { opacity: 0.92; }
    100% { opacity: 0; }
  }
  .scene {
    position: absolute;
    inset: 0;
    transform-style: preserve-3d;
    pointer-events: none;
  }
  .ground {
    position: absolute;
    left: 50%;
    top: 50%;
    width: calc(var(--pw) * .88);
    height: calc(var(--pw) * .14);
    margin: calc(var(--pw) * -.07) 0 0 calc(var(--pw) * -.44);
    border-radius: 50%;
    background: radial-gradient(closest-side, rgba(0, 0, 0, 0.42), transparent);
    filter: blur(6px);
  }
  .pack {
    position: absolute;
    left: 50%;
    top: 50%;
    width: var(--pw);
    height: var(--ph);
    margin: calc(var(--ph) / -2) 0 0 calc(var(--pw) / -2);
    transform-style: preserve-3d;
    will-change: transform;
  }
  .holo-shadow {
    position: absolute;
    inset: 2% 4% -1%;
    z-index: 0;
    border-radius: 18%;
    background: radial-gradient(ellipse at 50% 58%, rgba(0, 0, 0, 0.48), rgba(0, 0, 0, 0.14) 48%, transparent 74%);
    filter: blur(14px);
    transform: translateZ(-2px);
    pointer-events: none;
  }
  .skin {
    position: absolute;
    inset: 0;
    backface-visibility: hidden;
    -webkit-backface-visibility: hidden;
    transform: translateZ(calc(var(--d) / 2));
    overflow: hidden;
  }
  .skin.front {
    background: var(--holo-front) center / 100% 100% no-repeat;
    -webkit-mask: var(--holo-front) center / 100% 100% no-repeat;
    mask: var(--holo-front) center / 100% 100% no-repeat;
  }
  .skin.back {
    transform: rotateY(180deg) translateZ(calc(var(--d) / 2));
    background: var(--holo-back) center / 100% 100% no-repeat;
  }
  .pack > .skin.front::before {
    content: "";
    position: absolute;
    inset: 0;
    z-index: 1;
    pointer-events: none;
    background:
      linear-gradient(90deg, transparent 2.4%, rgba(255,255,255,0.6) 3%, rgba(255,255,255,0.18) 5%, transparent 9%),
      var(--rainbow);
    mask: linear-gradient(transparent 7%, #000 13% 48%, transparent 84%);
    -webkit-mask: linear-gradient(transparent 7%, #000 13% 48%, transparent 84%);
    translate: calc(var(--gx, 0) * 1%) 0;
    opacity: 0.2;
    mix-blend-mode: screen;
  }
  .flap {
    position: absolute;
    inset: 0;
    transform-style: preserve-3d;
    visibility: hidden;
  }
  .flap.on { visibility: visible; }
  .ply {
    position: absolute;
    inset: 0;
    transform-style: preserve-3d;
    transform-origin: 0 0;
    will-change: transform;
  }
  .ply .skin.front {
    transform: translateZ(.4px);
    backface-visibility: hidden;
    -webkit-backface-visibility: hidden;
  }
  .ply .skin.foil {
    transform: rotateY(180deg) translateZ(.4px);
    backface-visibility: hidden;
    -webkit-backface-visibility: hidden;
    background: none;
    overflow: hidden;
  }
  .foil-coat {
    position: absolute;
    inset: 0;
    pointer-events: none;
    transform: scaleX(-1);
    background: linear-gradient(97deg, #d8e1f0, #f8fafc 16%, #c6d1e3 32%, #ffffff 48%, #d2dce9 66%, #eef3fb 84%, #cad4e4);
    -webkit-mask: var(--holo-front) center / 100% 100% no-repeat;
    mask: var(--holo-front) center / 100% 100% no-repeat;
  }
  .tone {
    position: absolute;
    inset: 0;
    z-index: 3;
    background: #0b0d1c;
    opacity: 0;
  }
  .lips {
    position: absolute;
    inset: 0;
    z-index: 2;
  }
  .lip {
    position: absolute;
    inset: 0;
    z-index: 2;
    clip-path: polygon(0 0);
    background: linear-gradient(100deg, #f4f6fb, #fff 14%, #bfc8da 27%, #fff 42%, #c9d1e1 58%, #fbfcff 72%, #b9c2d4 86%, #eef1f7);
  }
  .hit {
    position: absolute;
    inset: -24px -16px -8px;
    margin: 0;
    padding: 0;
    border: 0;
    background: none;
    appearance: none;
    cursor: grab;
    touch-action: none;
    pointer-events: auto;
    transform: translateZ(calc(var(--d) / 2 + 1px));
  }
  .fx-back {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
    z-index: 4;
  }
  .fx {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
    z-index: 16;
  }
  .guide {
    position: absolute;
    left: 10%;
    right: 10%;
    top: 7.5%;
    height: 28px;
    display: flex;
    align-items: center;
    gap: 8px;
    pointer-events: none;
    z-index: 20;
    transform: translateZ(calc(var(--d) / 2 + 2px));
    transition: opacity 0.25s ease;
  }
  .guide-dot {
    width: 22px;
    height: 22px;
    border-radius: 50%;
    background: rgba(103, 232, 249, 0.35);
    border: 1.5px solid #67e8f9;
    box-shadow: 0 0 12px rgba(103, 232, 249, 0.85);
    animation: pulseGuide 1.8s ease-in-out infinite;
  }
  @keyframes pulseGuide {
    0%, 100% { transform: scale(0.92); opacity: 0.78; }
    50% { transform: scale(1.08); opacity: 1; }
  }
  .guide-label {
    padding: 3px 9px;
    border-radius: 999px;
    background: rgba(10, 18, 34, 0.72);
    border: 1px solid rgba(103, 232, 249, 0.45);
    color: #e0f2fe;
    font: 700 10.5px/1 system-ui, sans-serif;
    letter-spacing: 0.4px;
  }
</style>
</head>
<body>
<main class="stage" id="stage">
  <div class="dim" id="dim"></div>
  <canvas class="fx-back" id="fxBack"></canvas>
  <div class="burst-ring" id="burstRing"></div>
  <div class="burst-flash" id="burstFlash"></div>
  <i class="ground" id="ground"></i>
  <div class="scene" id="scene">
    <div class="pack" id="pack">
      <i class="holo-shadow"></i>
      <div class="skin front"><span class="lips"><i class="lip"></i></span></div>
      <div class="skin back"></div>
      <div class="flap" id="flap"></div>
      <div class="guide" id="guide"><i class="guide-dot"></i><span class="guide-label">向右划开 ⟶</span></div>
      <button class="hit" id="hit" type="button" aria-label="Swipe to tear pack"></button>
    </div>
  </div>
  <canvas class="fx" id="fx"></canvas>
</main>
<script>
(() => {
  const RARITY_MAP = {
    common: {
      bands: ['#7dd3fc','#a5b4fc','#f9a8d4','#fde68a','#6ee7b7','#c4b5fd','#67e8f9'],
      leak: 0.22, dim: 0.08, shake: 0.65, count: 95, streamers: 18, grav: 0.92,
      flash: 'rgba(125,211,252,0.22)', ring: 'rgba(125,211,252,0.72)', shakePx: 1.5, boost: 0.85
    },
    rare: {
      bands: ['#ff5c8a','#ff9e44','#ffd34d','#4fd9a0','#4fb2ff','#8b6cff','#ff6ad5'],
      leak: 0.12, dim: 0.16, shake: 1.0, count: 150, streamers: 28, grav: 0.88,
      flash: 'rgba(103,232,249,0.28)', ring: 'rgba(103,232,249,0.82)', shakePx: 2.5, boost: 1.15
    },
    epic: {
      bands: ['#fef08a','#facc15','#f59e0b','#fb923c','#38bdf8','#fde047','#f472b6'],
      leak: 0.08, dim: 0.34, shake: 1.35, count: 185, streamers: 34, grav: 0.8,
      flash: 'rgba(250,204,21,0.36)', ring: 'rgba(251,191,36,0.9)', shakePx: 4.5, boost: 1.4
    },
    secret: {
      bands: ['#67e8f9','#c084fc','#f472b6','#fde047','#38bdf8','#a855f7','#ffffff'],
      leak: 0.04, dim: 0.54, shake: 1.65, count: 210, streamers: 40, grav: 0.66,
      flash: 'rgba(192,132,252,0.44)', ring: 'rgba(224,242,254,0.96)', shakePx: 6.5, boost: 1.6
    },
  };
  const qualityTier = ${safeQuality};
  const reduceMotion = ${safeReduceMotion};
  const baseRarity = RARITY_MAP[${safeRarity}] || RARITY_MAP.rare;
  let activeRarity = reduceMotion
    ? { ...baseRarity, count: 0, flash: null, ring: null, shakePx: 0, streamers: 0, shake: 0, dim: Math.min(baseRarity.dim, 0.2) }
    : qualityTier === 'medium'
    ? { ...baseRarity, count: Math.round(baseRarity.count * 0.55), streamers: Math.round(baseRarity.streamers * 0.6), shakePx: Math.min(baseRarity.shakePx, 2.5) }
    : { ...baseRarity };
  let soundEnabled = ${safeSound};

  const emitHost = (payload) => {
    const msg = JSON.stringify(payload);
    if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
      window.ReactNativeWebView.postMessage(msg);
    } else if (window.parent && window.parent !== window) {
      window.parent.postMessage(msg, '*');
    }
  };

  class Spring {
    constructor(x, response = 0.5, bounce = 0) { this.x = this.to = x; this.v = 0; this.set(response, bounce); }
    set(r, b = 0) { this.k = (2 * Math.PI / r) ** 2; this.c = 4 * Math.PI * (1 - b) / r; return this; }
    step(h) { this.v += (this.k * (this.to - this.x) - this.c * this.v) * h; this.x += this.v * h; }
  }
  const pose = (o, r, b) => { const out = {}; for (const k in o) out[k] = new Spring(o[k], r, b); return out; };
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const rand = (a, b) => a + Math.random() * (b - a);
  const poly = (a) => 'polygon(' + a.map(([x, y]) => (+x).toFixed(2) + '% ' + (+y).toFixed(2) + '%').join(',') + ')';
  const mirror = (a) => a.map(([x, y]) => [100 - x, y]);
  const band = (a, s) => [...a, ...a.slice().reverse().map(q => [q[0], q[1] + s * q[4]])];

  /* Lightweight procedural foil audio */
  const SFX = (() => {
    let ctx = null, master = null, foil = null, ripGain = null, ripShape = null;
    const init = () => {
      if (!soundEnabled || ctx) return;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try {
        ctx = new AC({ latencyHint: 'interactive' });
        master = ctx.createGain();
        master.gain.value = 0.85;
        master.connect(ctx.destination);
        const sr = ctx.sampleRate;
        const len = Math.floor(sr * 1.1);
        foil = ctx.createBuffer(1, len, sr);
        const d2 = foil.getChannelData(0);
        for (let k = 0; k < 420; k++) {
          const t0 = Math.floor(Math.random() * (len - 180));
          const a = (Math.random() - 0.5) * 0.72;
          for (let j = 0; j < 140; j++) d2[t0 + j] += a * Math.exp(-j / 30);
        }
        const rb = ctx.createBufferSource();
        rb.buffer = foil; rb.loop = true;
        ripShape = ctx.createBiquadFilter(); ripShape.type = 'bandpass'; ripShape.Q.value = 0.7;
        ripGain = ctx.createGain(); ripGain.gain.value = 0;
        rb.connect(ripShape).connect(ripGain).connect(master);
        rb.start();
      } catch {}
    };
    const wake = () => { init(); if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {}); };
    const rip = (v) => {
      if (!ctx || !ripGain || !soundEnabled) return;
      const now = ctx.currentTime;
      ripShape.frequency.setTargetAtTime(1400 + Math.min(2400, v * 900), now, 0.02);
      ripGain.gain.setTargetAtTime(v > 0.02 ? Math.min(0.32, 0.08 + v * 0.22) : 0, now, 0.015);
    };
    const tone = (freq, gain = 0.06, dur = 0.5, delay = 0) => {
      if (!ctx || !soundEnabled) return;
      const t = ctx.currentTime + delay;
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'triangle'; o.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(gain, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(master);
      o.start(t); o.stop(t + dur + 0.02);
    };
    const pop = (boost = 1) => {
      wake();
      if (!ctx || !soundEnabled) return;
      tone(140, 0.12 * boost, 0.18, 0);
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, 0.05 * boost, 0.65, i * 0.05));
    };
    const clue = () => {
      if (!ctx || !soundEnabled) return;
      tone(392, 0.055, 0.35, 0);
      tone(587.33, 0.05, 0.45, 0.06);
    };
    return { wake, rip, pop, clue };
  })();

  const stageEl = document.getElementById('stage');
  const dimEl = document.getElementById('dim');
  const burstRingEl = document.getElementById('burstRing');
  const burstFlashEl = document.getElementById('burstFlash');
  const groundEl = document.getElementById('ground');
  const packEl = document.getElementById('pack');
  const flapEl = document.getElementById('flap');
  const guideEl = document.getElementById('guide');
  const hitEl = document.getElementById('hit');
  const fxBackCanvas = document.getElementById('fxBack');
  const fxb = fxBackCanvas.getContext('2d');
  const fxCanvas = document.getElementById('fx');
  const fxc = fxCanvas.getContext('2d');

  const bodySkins = Array.from(packEl.querySelectorAll(':scope > .skin'));
  const bodyLip = packEl.querySelector('.lips .lip');

  const TEAR = 10.5, N = 48, K = 8, Y_MIN = 8.2, Y_MAX = 18.5, NR = 18;
  const p0 = new Path2D(); p0.arc(0, 0, 4.4, 0, 7);
  const p1 = new Path2D(); p1.roundRect(-3.4, -6.5, 6.8, 13, 2);
  const p2 = new Path2D('M0-6 1.4-1.4 6 0 1.4 1.4 0 6-1.4 1.4-6 0-1.4-1.4Z');
  const BIT_PATHS = [p0, p1, p2];

  flapEl.innerHTML = '';
  const plies = Array.from({ length: K }, () => {
    const el = document.createElement('div');
    el.className = 'ply'; el.hidden = true;
    el.innerHTML = '<div class="skin front"><i class="lip"></i><i class="tone"></i></div><div class="skin foil"><i class="foil-coat"></i><i class="tone"></i></div>';
    flapEl.appendChild(el);
    const [front, foil] = el.children;
    return { el, front, foil, lip: front.querySelector('.lip'), shade: front.querySelector('.tone'), under: foil.querySelector('.tone'), done: false };
  });

  const s = {
    t: 0, last: performance.now(), openedAt: 0, nudgeAt: 4.5,
    PW: 280, PH: 458, stageW: 380, stageH: 620, dpr: 1,
    state: 'enter', drag: null, fall: null, fly: null,
    jag: [], rays: [], bits: [], streamers: [],
    pointer: { x: 0, y: 0, in: false }, lastEmitPct: -1, lastClipP: -1, clueDone: false,
    openedNotified: false, openNotifyTimer: null,
    P: pose({ x: 0, y: 0, rx: 0, ry: 0, rz: 0 }, 0.65, 0.25),
    tear: { p: new Spring(0, 0.1), th: new Spring(0, 0.28, 0.35), ph: new Spring(0, 0.3, 0.2), dir: 1, last: 0, roll: 1 },
    squeeze: new Spring(0, 0.3, 0.45), glow: new Spring(0, 0.42),
  };

  const measure = () => {
    s.PW = packEl.offsetWidth || 280;
    s.PH = packEl.offsetHeight || 458;
    const d = qualityTier === 'medium' ? 1 : Math.min(1.5, window.devicePixelRatio || 1);
    const r = stageEl.getBoundingClientRect();
    s.stageW = Math.max(1, r.width);
    s.stageH = Math.max(1, r.height);
    s.dpr = d;
    fxBackCanvas.width = Math.max(1, Math.round(s.stageW * d));
    fxBackCanvas.height = Math.max(1, Math.round(s.stageH * d));
    fxCanvas.width = Math.max(1, Math.round(s.stageW * d));
    fxCanvas.height = Math.max(1, Math.round(s.stageH * d));
  };
  measure();
  window.addEventListener('resize', measure);

  const place = (q, bend) => { q[5] = bend; q[1] = clamp(q[2] + bend, Y_MIN, Y_MAX) + q[3]; };
  const makePath = () => {
    s.tear.roll = rand(0.7, 1.3);
    const slope = rand(-4.8, 4.8), bow = rand(-2.0, 2.0), freq = rand(1.5, 3.0), ph = rand(0, 6.28), wob = rand(0.25, 0.8), y0 = rand(10.5, 13.0);
    let walk = 0;
    s.jag = Array.from({ length: N + 1 }, (_, i) => {
      const x = (i / N) * 100, ss = x / 50 - 1;
      walk = clamp(walk + rand(-0.22, 0.22), -1.8, 1.8);
      const q = [i && i < N ? x + rand(-0.22, 0.22) : x, 0, y0 + slope * ss + bow * (1 - ss * ss) + wob * Math.sin(ss * freq * Math.PI + ph) + walk, rand(-0.36, 0.36), rand(0.45, 1.15), 0];
      place(q, 0);
      return q;
    });
  };
  const yAt = (x) => {
    if (!s.jag.length) return TEAR;
    const f = (clamp(x, 0, 100) / 100) * N, i = Math.min(N - 1, Math.floor(f));
    return s.jag[i][1] + (s.jag[i + 1][1] - s.jag[i][1]) * (f - i);
  };
  const clips = (p) => {
    const d = s.tear.dir, xt = d > 0 ? p * 100 : 100 - p * 100, yt = yAt(xt), tip = [xt, yt, 0, 0, 0];
    const torn = s.jag.filter(([x]) => d > 0 ? x < xt : x > xt);
    const rest = d > 0 ? [[xt, 0], [100, 0], [100, 100], [0, 100], ...torn, [xt, yt]] : [[0, 0], [xt, 0], [xt, yt], ...torn, [100, 100], [0, 100]];
    if (bodySkins[0]) bodySkins[0].style.clipPath = poly(rest);
    if (bodySkins[1]) bodySkins[1].style.clipPath = poly(mirror(rest));
    if (bodyLip) bodyLip.style.clipPath = poly(band(d > 0 ? [...torn, tip] : [tip, ...torn], 1));
    flapEl.style.transformOrigin = xt + '% ' + yt + '%';
    const w = 100 / K, lap = 0.35;
    plies.forEach((ply, k) => {
      const lo = d > 0 ? k * w : Math.max(k * w, xt), hi = d > 0 ? Math.min((k + 1) * w, xt) : (k + 1) * w;
      if (hi <= lo) { ply.el.hidden = true; return; }
      ply.el.hidden = false;
      if (ply.done) return;
      const L = d < 0 && lo === xt ? lo : Math.max(0, lo - lap), R = d > 0 && hi === xt ? hi : Math.min(100, hi + lap);
      const span = [[L, yAt(L), 0, 0, 0.8], ...s.jag.filter(q => q[0] > L && q[0] < R), [R, yAt(R), 0, 0, 0.8]];
      const piece = [[L, 0], [R, 0], ...span.slice().reverse()];
      ply.front.style.clipPath = poly(piece);
      ply.foil.style.clipPath = poly(mirror(piece));
      ply.lip.style.clipPath = poly(band(span, -1));
      ply.done = d > 0 ? hi < xt || xt >= 100 : lo > xt || xt <= 0;
    });
    const k0 = clamp(Math.floor((d > 0 ? xt - 1e-6 : xt) / w), 0, K - 1);
    const bend = (2.8 + 2.8 * p) * s.tear.roll;
    let m = '', sum = 0;
    for (let n = 0, k = k0; k >= 0 && k < K; n++, k -= d) {
      const x = (((n ? (d > 0 ? k + 1 : k) * w : xt) / 100) * s.PW).toFixed(2);
      const a = d * bend * (0.45 + 0.32 * n);
      const ply = plies[k]; if (!ply) continue;
      sum += a;
      m += 'translateX(' + x + 'px) rotateY(' + a.toFixed(2) + 'deg) translateX(-' + x + 'px) ';
      ply.el.style.transform = m;
      const lit = Math.sin((sum * Math.PI) / 180) * d;
      ply.shade.style.opacity = Math.max(0, -lit * 0.55).toFixed(3);
      ply.under.style.opacity = (Math.max(0, lit) * 0.22).toFixed(3);
    }
  };

  const hexAlpha = (hex, a) => {
    const h = hex.replace('#', '');
    const n = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h, 16);
    return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a.toFixed(3) + ')';
  };

  /* Canvas 2D 柔和羽化虹彩光束（同色相纯透明衰减，浅色/深色背景均零发灰、零白块） */
  const initRays = () => {
    const bands = activeRarity.bands;
    const k0 = (Math.random() * bands.length) | 0;
    s.rays = Array.from({ length: NR }, (_, j) => {
      const t = (j + 0.5) / NR;
      const spread = (t - 0.5) * 1.15 + rand(-0.025, 0.025);
      return {
        pctX: 8 + t * 84,
        angle: spread,
        width: rand(14, 28),
        color: bands[(j + k0) % bands.length],
        lenFactor: rand(0.75, 1.25),
        g: new Spring(0, 0.38, 0.25),
        on: false,
      };
    });
  };

  const drawVolumetricRays = (fy) => {
    fxb.setTransform(1, 0, 0, 1, 0, 0);
    fxb.clearRect(0, 0, fxBackCanvas.width, fxBackCanvas.height);
    if (reduceMotion || s.glow.x <= 0.01) return;

    const d = s.dpr;
    const cx = s.stageW / 2 + s.P.x.x;
    const cy = s.stageH / 2 + s.P.y.x + fy * 0.45;
    const packLeft = cx - s.PW / 2;
    const tearTopY = cy - s.PH / 2 + (TEAR / 100) * s.PH;
    const isOpen = s.state === 'open';
    const el = isOpen ? Math.max(0, s.t - s.openedAt) : 0;
    const fadeOut = isOpen ? clamp(1 - Math.max(0, el - 0.48) / 0.55, 0, 1) : 1;
    if (fadeOut <= 0.01) return;

    fxb.save();
    fxb.scale(d, d);

    // 撕口处柔和核心辉光（同色透明衰减，浅色底零发灰）
    const glowGrad = fxb.createRadialGradient(cx, tearTopY + 6, 4, cx, tearTopY - 12, s.PW * (isOpen ? 0.9 : 0.58));
    glowGrad.addColorStop(0, 'rgba(255,255,255,' + (0.48 * s.glow.x * fadeOut).toFixed(3) + ')');
    glowGrad.addColorStop(0.45, 'rgba(186,230,253,' + (0.22 * s.glow.x * fadeOut).toFixed(3) + ')');
    glowGrad.addColorStop(1, 'rgba(186,230,253,0)');
    fxb.fillStyle = glowGrad;
    fxb.beginPath();
    fxb.arc(cx, tearTopY - 10, s.PW * (isOpen ? 0.9 : 0.58), 0, Math.PI * 2);
    fxb.fill();

    for (let j = 0; j < s.rays.length; j++) {
      const r = s.rays[j];
      if (s.state === 'idle' && s.tear.p.x > 0) {
        const xt = s.tear.dir > 0 ? s.tear.p.x * 100 : 100 - s.tear.p.x * 100;
        if (s.tear.dir > 0 ? r.pctX <= xt : r.pctX >= xt) r.on = true;
      } else if (isOpen) {
        r.on = true;
      }
      r.g.to = r.on ? 1 : 0;
      const alpha = s.glow.x * clamp(r.g.x, 0, 1) * fadeOut;
      if (alpha <= 0.01) continue;

      const ox = packLeft + (r.pctX / 100) * s.PW;
      const oy = tearTopY + 4;
      const len = (s.PW * 0.44 * r.g.x + (isOpen ? Math.min(260, el * 460) : 0)) * r.lenFactor;
      const dx = Math.sin(r.angle);
      const dy = -Math.cos(r.angle);
      const ex = ox + dx * len;
      const ey = oy + dy * len;
      const perpX = -dy;
      const perpY = dx;
      const w0 = r.width * 0.22;
      const w1 = r.width * (isOpen ? 1.12 : 0.72);

      const grad = fxb.createLinearGradient(ox, oy, ex, ey);
      grad.addColorStop(0, 'rgba(255,255,255,' + (0.42 * alpha).toFixed(3) + ')');
      grad.addColorStop(0.28, hexAlpha(r.color, 0.44 * alpha));
      grad.addColorStop(0.72, hexAlpha(r.color, 0.16 * alpha));
      grad.addColorStop(1, hexAlpha(r.color, 0));

      fxb.fillStyle = grad;
      fxb.beginPath();
      fxb.moveTo(ox - perpX * w0, oy - perpY * w0);
      fxb.lineTo(ox + perpX * w0, oy + perpY * w0);
      fxb.lineTo(ex + perpX * w1, ey + perpY * w1);
      fxb.lineTo(ex - perpX * w1, ey - perpY * w1);
      fxb.closePath();
      fxb.fill();
    }
    fxb.restore();
  };

  /* 纸花碎屑 + 飘逸彩带流苏双粒子系统 */
  const loadBits = () => {
    const bs = activeRarity.bands;
    s.bits = Array.from({ length: activeRarity.count }, (_, i) => ({
      kind: i % 3,
      fill: [...bs, '#ffffff'][i % (bs.length + 1)],
    }));
    s.streamers = Array.from({ length: activeRarity.streamers || 0 }, (_, i) => ({
      color: bs[i % bs.length],
    }));
  };

  const burstBits = () => {
    const cx = s.stageW / 2;
    const originY = s.stageH / 2 - s.PH * 0.38;
    s.bits.forEach((b, i) => {
      const lx = rand(6, 94), vt = 250 + 380 * Math.random() ** 1.4;
      const spread = ((lx - 50) / 50 + rand(-0.48, 0.48)) * 0.92;
      const speed = rand(460, 1550);
      Object.assign(b, {
        x: cx + ((lx - 50) / 100) * s.PW * 0.9,
        y: originY + rand(-6, 18),
        vx: Math.sin(spread) * speed,
        vy: -Math.cos(spread) * speed - rand(120, 420),
        r: rand(0, 360), r0: rand(0, 360), spin: rand(-620, 620),
        c: 2000 / vt / vt, slip: rand(650, 1750),
        glide: Math.sign(lx - 50) * rand(-140, 480),
        sc: rand(0.95, 1.85), ph: rand(0, 6.28),
        age: i < 55 ? 0 : -rand(0, 0.16),
      });
    });

    s.streamers.forEach((st, i) => {
      const lx = rand(10, 90);
      const spread = ((lx - 50) / 50 + rand(-0.35, 0.35)) * 0.85;
      const speed = rand(520, 1250);
      Object.assign(st, {
        x: cx + ((lx - 50) / 100) * s.PW * 0.85,
        y: originY + rand(-4, 14),
        vx: Math.sin(spread) * speed,
        vy: -Math.cos(spread) * speed - rand(160, 360),
        len: rand(24, 46),
        width: rand(3.2, 5.2),
        waveFreq: rand(7, 12),
        waveAmp: rand(4, 9),
        ph: rand(0, 6.28),
        rot: spread,
        age: i < 12 ? 0 : -rand(0, 0.14),
      });
    });
  };

  const openPack = () => {
    if (s.state === 'open') return;
    s.state = 'open'; s.openedAt = s.t; s.drag = null; s.tear.p.x = s.tear.p.to = 1; clips(1); hitEl.disabled = true;
    guideEl.style.opacity = '0';

    requestAnimationFrame(() => {
      if (activeRarity.flash) {
        burstFlashEl.classList.remove('active');
        burstFlashEl.style.background = 'radial-gradient(circle at 50% 46%, ' + activeRarity.flash + ', transparent 72%)';
        requestAnimationFrame(() => burstFlashEl.classList.add('active'));
      }
      if (activeRarity.ring) {
        burstRingEl.classList.remove('active');
        burstRingEl.style.borderColor = activeRarity.ring;
        burstRingEl.style.boxShadow = '0 0 24px ' + activeRarity.ring;
        requestAnimationFrame(() => burstRingEl.classList.add('active'));
      }
    });

    s.fly = { x: 0, y: 0, vx: s.tear.dir * 260, vy: -1750, th: s.tear.th.x, vth: 520, ph: s.tear.ph.x, vph: -320 };
    s.P.y.v += 300; s.P.rz.v -= s.tear.dir * 38;
    burstBits();
    SFX.rip(0); SFX.pop(activeRarity.boost);

    emitHost({ type: 'progress', p: 1 });
    emitHost({ type: 'tearing_celebration', rarity: ${safeRarity} });

    // 让彩带、彩纸、光束与撕条飞出完整展示 ~820ms，再通知宿主切入卡面揭晓
    const celebrateMs = reduceMotion ? 160 : 820;
    if (s.openNotifyTimer) clearTimeout(s.openNotifyTimer);
    s.openNotifyTimer = setTimeout(() => {
      if (!s.openedNotified) {
        s.openedNotified = true;
        emitHost({ type: 'opened', rarity: ${safeRarity} });
      }
    }, celebrateMs);
  };

  const triggerAutoTear = () => {
    if (s.state === 'open') return;
    SFX.wake();
    s.state = 'idle';
    s.tear.dir = 1;
    flapEl.className = 'flap on';
    guideEl.style.opacity = '0';
    s.tear.p.set(0.22);
    s.tear.p.to = 1;
    s.tear.th.to = 22;
    s.tear.ph.to = 34;
    emitHost({ type: 'grab' });
  };

  const enter = () => {
    if (s.openNotifyTimer) { clearTimeout(s.openNotifyTimer); s.openNotifyTimer = null; }
    s.openedNotified = false;
    s.state = 'enter'; s.fall = null; s.fly = null; s.drag = null; s.tear.last = 0; s.tear.dir = 1; s.clueDone = false; s.lastEmitPct = -1; s.lastClipP = -1;
    makePath();
    bodySkins.forEach(b => b.style.clipPath = '');
    if (bodyLip) bodyLip.style.clipPath = '';
    plies.forEach(ply => { ply.el.hidden = true; ply.done = false; ply.el.style.transform = ''; });
    flapEl.className = 'flap'; flapEl.style.transform = '';
    dimEl.style.opacity = '0';
    fxb.setTransform(1,0,0,1,0,0); fxb.clearRect(0,0,fxBackCanvas.width,fxBackCanvas.height);
    fxc.setTransform(1,0,0,1,0,0); fxc.clearRect(0,0,fxCanvas.width,fxCanvas.height);
    hitEl.disabled = false; guideEl.style.opacity = '1';
    initRays(); loadBits();
    for (const sp of [s.tear.p, s.tear.th, s.tear.ph, s.squeeze, s.glow, ...Object.values(s.P)]) sp.x = sp.to = sp.v = 0;
    for (const sp of Object.values(s.P)) sp.set(0.65, 0.25);
    s.P.x.x = reduceMotion ? 0 : 180; s.P.y.x = reduceMotion ? 0 : -24; s.P.rz.x = reduceMotion ? 0 : 10; s.P.ry.x = reduceMotion ? 0 : 85;
    setTimeout(() => {
      if (s.state === 'enter') {
        s.state = 'idle';
        for (const sp of Object.values(s.P)) sp.set(0.32, 0.22);
      }
    }, reduceMotion ? 80 : 480);
  };
  enter();
  emitHost({ type: 'ready' });

  window.addEventListener('message', (e) => {
    try {
      const msg = typeof e.data === 'string' ? JSON.parse(e.data) : e.data;
      if (msg && msg.type === 'triggerAutoTear') triggerAutoTear();
      if (msg && msg.type === 'resetPack') enter();
    } catch {}
  });

  hitEl.addEventListener('pointerdown', (e) => {
    if (s.state === 'enter') {
      s.state = 'idle';
      for (const sp of Object.values(s.P)) sp.set(0.32, 0.22);
    }
    if (s.state !== 'idle' || s.tear.p.to >= 1) return;
    SFX.wake();
    const r = packEl.getBoundingClientRect();
    if (!s.tear.p.to) s.tear.dir = (e.clientX - r.left) / (r.width || 1) > 0.65 ? -1 : 1;
    s.drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, p0: s.tear.p.x, r, vx: 0, prevX: e.clientX, prevT: performance.now() };
    hitEl.setPointerCapture(e.pointerId);
    flapEl.className = 'flap on';
    guideEl.style.opacity = '0';
    s.P.rz.v += s.tear.dir * 75;
    emitHost({ type: 'grab' });
  });
  window.addEventListener('pointermove', (e) => {
    s.pointer = { x: e.clientX, y: e.clientY, in: true };
    if (!s.drag || s.drag.id !== e.pointerId || s.state !== 'idle') return;
    const now = performance.now(), ddt = Math.max(0.008, (now - s.drag.prevT) / 1000);
    s.drag.vx = (e.clientX - s.drag.prevX) / ddt;
    s.drag.prevX = e.clientX; s.drag.prevT = now;
    const dx = ((e.clientX - s.drag.x0) * s.tear.dir) / (s.drag.r.width || 280);
    const p = clamp(s.drag.p0 + dx * 1.18, 0, 1);
    s.tear.p.to = p;
    s.tear.th.to = clamp((e.clientY - s.drag.y0) / 10, -18, 22) + p * 12;
    s.tear.ph.to = 14 + p * 26;
    const pct = Math.round(p * 100);
    if (Math.abs(pct - s.lastEmitPct) >= 5) { s.lastEmitPct = pct; emitHost({ type: 'progress', p }); }
    if (p >= 0.45 && !s.clueDone) {
      s.clueDone = true;
      if (${safeRarity} === 'epic' || ${safeRarity} === 'secret') {
        SFX.clue();
        emitHost({ type: 'anticipation', rarity: ${safeRarity} });
      }
    }
    if (p >= 0.90) openPack();
  });
  const letGo = (e) => {
    if (!s.drag || (e.pointerId !== undefined && s.drag.id !== e.pointerId)) return;
    if (s.state === 'idle') {
      if (s.tear.p.to >= 0.36) {
        s.tear.p.to = 1;
        setTimeout(() => { if (s.state === 'idle') openPack(); }, 110);
      } else {
        s.tear.p.to = 0; s.tear.th.to = 0; s.tear.ph.to = 0;
        dimEl.style.opacity = '0';
        guideEl.style.opacity = '1';
        emitHost({ type: 'progress', p: 0 });
      }
    }
    s.drag = null; SFX.rip(0);
  };
  window.addEventListener('pointerup', letGo);
  window.addEventListener('pointercancel', letGo);

  window.resetMobilePack = enter;
  window.triggerAutoTear = triggerAutoTear;

  const loop = (now) => {
    const dt = clamp((now - s.last) / 1000, 0.001, 0.05);
    s.last = now; s.t += dt;
    if (s.state === 'idle') {
      const nx = s.pointer.in ? clamp((s.pointer.x / Math.max(1, s.stageW)) * 2 - 1, -1, 1) : 0;
      const ny = s.pointer.in ? clamp((s.pointer.y / Math.max(1, s.stageH)) * 2 - 1, -1, 1) : 0;
      const breath = reduceMotion ? 0 : Math.sin(s.t * 1.4) * 2.5;
      s.P.x.to = s.drag ? nx * 5 : 0; s.P.y.to = breath;
      s.P.rx.to = reduceMotion ? 0 : -ny * 9 + Math.sin(s.t * 0.9) * 1.4;
      s.P.ry.to = reduceMotion ? 0 : nx * 13 + Math.cos(s.t * 0.8) * 2.2;
      s.P.rz.to = reduceMotion ? 0 : nx * 2.2;
      packEl.style.setProperty('--gx', (nx * 35).toFixed(1));
      if (!reduceMotion && !s.drag && s.t > s.nudgeAt) { s.P.rz.v += (Math.random() < 0.5 ? -1 : 1) * 52; s.nudgeAt = s.t + rand(4, 6.5); }
    } else if (s.state === 'enter') {
      s.P.x.to = 0; s.P.y.to = 0; s.P.rx.to = 0; s.P.ry.to = 0; s.P.rz.to = 0;
    }

    const springs = [...Object.values(s.P), s.tear.p, s.tear.th, s.tear.ph, s.squeeze, s.glow, ...s.rays.map(r => r.g)];
    const n = Math.max(1, Math.ceil(dt * 180)), h = dt / n;
    for (let i = 0; i < n; i++) for (const sp of springs) sp.step(h);

    if (s.state === 'idle' && s.tear.p.x > 0) {
      const p = Math.min(1, s.tear.p.x), dp = p - s.tear.last; s.tear.last = p;
      SFX.rip(dp > 0 ? Math.min(3, (dp / Math.max(dt, 0.005)) * 0.7) : 0);
      if (dp > 0 && !reduceMotion) {
        s.P.rz.v += rand(-1, 1) * Math.min(dp, 0.02) * 720 * activeRarity.shake;
        s.P.y.v += dp * 340 * activeRarity.shake;
      }
      if (Math.abs(p - s.lastClipP) >= 0.008 || p >= 0.98) {
        s.lastClipP = p;
        clips(p);
      }
      flapEl.style.transform = 'rotateZ(' + (s.tear.th.x * s.tear.dir).toFixed(1) + 'deg) rotateX(' + s.tear.ph.x.toFixed(1) + 'deg)';
      if (activeRarity.dim > 0) {
        dimEl.style.opacity = (activeRarity.dim * clamp((p - 0.25) / 0.55, 0, 1)).toFixed(3);
      }
      if (p > 0.95 && s.tear.p.to >= 1) openPack();
    }

    s.glow.to = ((s.state === 'idle' && s.tear.p.x > activeRarity.leak) || s.state === 'open') ? 1 : 0;

    if (s.fly) {
      s.fly.vy += 2600 * dt; s.fly.x += s.fly.vx * dt; s.fly.y += s.fly.vy * dt;
      s.fly.th += s.fly.vth * dt; s.fly.ph += s.fly.vph * dt;
      flapEl.style.transform = 'translate3d(' + s.fly.x.toFixed(1) + 'px,' + s.fly.y.toFixed(1) + 'px,0) rotateZ(' + (s.fly.th * s.tear.dir).toFixed(1) + 'deg) rotateX(' + s.fly.ph.toFixed(1) + 'deg)';
      if (s.t - s.openedAt > 1.2) { s.fly = null; flapEl.className = 'flap'; }
    }
    if (s.state === 'open' && !s.fall && s.t - s.openedAt > 0.04) s.fall = { y: 0, v: (1250 * s.PH) / 420 };
    if (s.fall && s.fall.y < s.stageH + 120) { s.fall.v += 2600 * dt; s.fall.y += s.fall.v * dt; s.P.rz.to = s.tear.dir * 8; }

    const fy = s.fall ? s.fall.y : 0;
    packEl.style.transform = 'translate3d(' + s.P.x.x.toFixed(2) + 'px,' + (s.P.y.x + fy).toFixed(2) + 'px,0) rotateX(' + s.P.rx.x.toFixed(2) + 'deg) rotateY(' + s.P.ry.x.toFixed(2) + 'deg) rotateZ(' + s.P.rz.x.toFixed(2) + 'deg)';
    const gd = Math.max(0, 1 - fy / 360);
    groundEl.style.transform = 'translate3d(' + s.P.x.x.toFixed(2) + 'px,' + (s.PH * 0.52 + fy * 0.2).toFixed(2) + 'px,0) scale(' + (0.98 * gd).toFixed(3) + ')';
    groundEl.style.opacity = gd.toFixed(3);

    drawVolumetricRays(fy);

    if (s.state === 'open' && activeRarity.shakePx > 0) {
      const el = s.t - s.openedAt;
      if (el < 0.24) {
        const dec = 1 - el / 0.24;
        stageEl.style.transform = 'translate3d(' + (Math.sin(s.t * 95) * activeRarity.shakePx * dec).toFixed(2) + 'px,' + (Math.cos(s.t * 110) * activeRarity.shakePx * 0.7 * dec).toFixed(2) + 'px,0)';
      } else { stageEl.style.transform = ''; }
    }

    if ((s.bits.length || s.streamers.length) && s.state === 'open') {
      const d = s.dpr, R = Math.PI / 180;
      fxc.setTransform(1,0,0,1,0,0); fxc.clearRect(0,0,fxCanvas.width,fxCanvas.height);

      // 1. 渲染飘逸彩带流苏 (Streamers)
      fxc.save();
      fxc.scale(d, d);
      fxc.lineCap = 'round';
      s.streamers = s.streamers.filter((st) => {
        if ((st.age += dt) < 0) return true;
        st.vy += 1750 * activeRarity.grav * dt;
        st.vx *= 1 / (1 + 1.45 * dt);
        st.vy *= 1 / (1 + 1.15 * dt);
        st.x += st.vx * dt + Math.sin(st.ph + st.age * st.waveFreq) * 28 * dt;
        st.y += st.vy * dt;
        if (st.y > s.stageH + 90) return false;

        const dir = Math.atan2(st.vy, st.vx);
        fxc.save();
        fxc.translate(st.x, st.y);
        fxc.rotate(dir - Math.PI / 2);
        fxc.strokeStyle = st.color;
        fxc.lineWidth = st.width;
        fxc.beginPath();
        const segs = 4;
        for (let k = 0; k <= segs; k++) {
          const frac = k / segs;
          const sx = Math.sin(st.ph + st.age * st.waveFreq + frac * 4.5) * st.waveAmp * frac;
          const sy = -frac * st.len;
          if (k === 0) fxc.moveTo(sx, sy);
          else fxc.lineTo(sx, sy);
        }
        fxc.stroke();
        fxc.restore();
        return true;
      });
      fxc.restore();

      // 2. 渲染立体翻滚彩纸与四角星花 (Confetti Bits)
      s.bits = s.bits.filter((b) => {
        if ((b.age += dt) < 0) return true;
        b.vy += 2150 * activeRarity.grav * dt;
        b.vx += (Math.sin(b.ph) * b.slip + b.glide) * dt;
        const v = Math.hypot(b.vx, b.vy);
        const f = 1 / (1 + b.c * Math.min(1, 0.08 + b.age / 0.45) * v * dt);
        b.vx *= f; b.vy *= f; b.x += b.vx * dt; b.y += b.vy * dt;
        b.r += b.spin * (0.35 + v / 820) * dt; b.ph += 7 * dt;
        if (b.y > s.stageH + 70) return false;
        const k = d * b.sc, cr = Math.cos(b.r * R), sr = Math.sin(b.r * R), cq = Math.cos((b.r - b.r0) * 0.7 * R);
        fxc.setTransform(k * cr, k * sr, -k * sr * cq, k * cr * cq, b.x * d, b.y * d);
        fxc.fillStyle = b.fill; fxc.fill(BIT_PATHS[b.kind]);
        return true;
      });
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
})();
</script>
</body>
</html>`;
}
