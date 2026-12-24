// mobile/src/utils/mobilePackStageHtml.ts
// V2.1 四拍实体卡包物理撕裂微舞台引擎（iOS / Android WebView 与 Web iframe 共用）
// Beat 1: 高物理质感铝箔锯齿撕裂 + 缝隙微光渗出（按事件材质/时节色温和响应）
// Beat 2: 实体卡背从撕开的铝箔袋口顺滑向上滑出，空袋轻柔下沉淡出
// Beat 3-4: 交棒宿主执行 180° 翻转与 2.5D 景深揭晓（彻底移除廉价彩带与彩纸碎片）

import {
  CardDefinition,
  EVENT_MATERIAL_STYLES,
  SEASONAL_MATERIAL_STYLE,
  SeasonalThemeId,
} from '../types/card';

export interface PackVisualTheme {
  slitGlowHex: string;
  secondaryGlowHex: string;
  isSeasonal: boolean;
  seasonalTheme: SeasonalThemeId | 'none';
}

export interface MobilePackHtmlOptions {
  frontUrl: string;
  backUrl: string;
  cardBackUrl: string;
  slitGlowHex: string;
  secondaryGlowHex?: string;
  isSeasonal: boolean;
  seasonalTheme?: SeasonalThemeId | 'none';
  soundEnabled: boolean;
  packWidth?: number;
  qualityTier?: 'high' | 'medium';
  reduceMotion?: boolean;
}

export function resolvePackVisualTheme(card?: CardDefinition | null): PackVisualTheme {
  if (!card) {
    return {
      slitGlowHex: '#C8A97E',
      secondaryGlowHex: '#E8D5B7',
      isSeasonal: false,
      seasonalTheme: 'none',
    };
  }
  if (card.editionType === 'seasonal') {
    return {
      slitGlowHex: SEASONAL_MATERIAL_STYLE.accentHex,
      secondaryGlowHex: '#E0F2FE',
      isSeasonal: true,
      seasonalTheme: card.seasonalTheme || 'winter_snow',
    };
  }
  const style = EVENT_MATERIAL_STYLES[card.eventCategory] || EVENT_MATERIAL_STYLES.self;
  return {
    slitGlowHex: style.slitGlowHex,
    secondaryGlowHex: style.bevelSecondary,
    isSeasonal: false,
    seasonalTheme: 'none',
  };
}

export function buildMobileHoloPackHtml(opts: MobilePackHtmlOptions): string {
  const safeFront = JSON.stringify(opts.frontUrl);
  const safeBack = JSON.stringify(opts.backUrl);
  const safeCardBack = JSON.stringify(opts.cardBackUrl);
  const safeGlowHex = JSON.stringify(opts.slitGlowHex || '#C8A97E');
  const safeSecondaryHex = JSON.stringify(opts.secondaryGlowHex || '#F5EFE6');
  const safeIsSeasonal = opts.isSeasonal ? 'true' : 'false';
  const safeSeasonalTheme = JSON.stringify(opts.seasonalTheme || 'none');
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
    --pw: ${packWidthCss};
    --ph: calc(var(--pw) / 0.6115);
    --cw: calc(var(--pw) * 0.86);
    --ch: calc(var(--cw) * 1.4);
    --d: 14px;
    --rainbow: repeating-linear-gradient(112deg, rgba(255,255,255,0.42) 0%, rgba(210,226,255,0.28) 7%, rgba(255,244,218,0.28) 14%, rgba(218,242,255,0.34) 21%, rgba(255,255,255,0.42) 28%);
    --holo-front: url(${safeFront});
    --holo-back: url(${safeBack});
    --card-back: url(${safeCardBack});
  }
  .stage {
    position: absolute;
    inset: 0;
    overflow: visible;
    perspective: 1400px;
    perspective-origin: 50% 48%;
    background: transparent;
    pointer-events: none;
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
    width: calc(var(--pw) * .82);
    height: calc(var(--pw) * .12);
    margin: calc(var(--pw) * -.06) 0 0 calc(var(--pw) * -.41);
    border-radius: 50%;
    background: radial-gradient(closest-side, rgba(18, 22, 32, 0.28), transparent);
    filter: blur(7px);
  }
  /* Beat 2: 实体卡背从铝箔袋口中顺滑滑出 */
  .emerging-card {
    position: absolute;
    left: 50%;
    top: 50%;
    width: var(--cw);
    height: var(--ch);
    margin: calc(var(--ch) / -2) 0 0 calc(var(--cw) / -2);
    border-radius: 16px;
    background: #1C202A var(--card-back) center / cover no-repeat;
    box-shadow: 0 22px 46px rgba(12, 16, 28, 0.26), 0 4px 12px rgba(12, 16, 28, 0.14), inset 0 0 0 1px rgba(255, 255, 255, 0.26);
    opacity: 0;
    transform: translate3d(0, 44px, -24px) scale(0.9);
    will-change: transform, opacity;
    overflow: hidden;
    z-index: 6;
  }
  .emerging-card::after {
    content: "";
    position: absolute;
    inset: -30%;
    background: linear-gradient(115deg, transparent 36%, rgba(255, 255, 255, 0.34) 49%, rgba(255, 255, 255, 0.08) 54%, transparent 64%);
    transform: translateX(-110%);
    transition: transform 0.65s cubic-bezier(0.22, 1, 0.36, 1);
    pointer-events: none;
  }
  .emerging-card.sheen::after {
    transform: translateX(115%);
  }
  .pack {
    position: absolute;
    left: 50%;
    top: 50%;
    width: var(--pw);
    height: var(--ph);
    margin: calc(var(--ph) / -2) 0 0 calc(var(--pw) / -2);
    transform-style: preserve-3d;
    will-change: transform, opacity;
    z-index: 10;
  }
  .holo-shadow {
    position: absolute;
    inset: 2% 5% -1%;
    z-index: 0;
    border-radius: 16%;
    background: radial-gradient(ellipse at 50% 58%, rgba(16, 20, 30, 0.36), rgba(16, 20, 30, 0.1) 50%, transparent 74%);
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
      linear-gradient(96deg, transparent 8%, rgba(255,255,255,0.48) 12%, rgba(255,255,255,0.12) 16%, transparent 22%),
      var(--rainbow);
    mask: linear-gradient(transparent 7%, #000 13% 48%, transparent 86%);
    -webkit-mask: linear-gradient(transparent 7%, #000 13% 48%, transparent 86%);
    translate: calc(var(--gx, 0) * 1%) 0;
    opacity: 0.22;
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
    background: linear-gradient(97deg, #dbe2ee, #f8fafc 18%, #cad3e2 34%, #ffffff 50%, #d4dce9 68%, #eff3fa 84%, #ccd5e4);
    -webkit-mask: var(--holo-front) center / 100% 100% no-repeat;
    mask: var(--holo-front) center / 100% 100% no-repeat;
  }
  .tone {
    position: absolute;
    inset: 0;
    z-index: 3;
    background: #10141f;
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
    background: linear-gradient(100deg, #f4f6fb, #fff 16%, #c6cfdf 30%, #fff 46%, #cfd7e5 62%, #fbfcff 76%, #bec7d8 90%, #eef1f7);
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
    left: 11%;
    right: 11%;
    top: 7.2%;
    height: 28px;
    display: flex;
    align-items: center;
    gap: 8px;
    pointer-events: none;
    z-index: 20;
    transform: translateZ(calc(var(--d) / 2 + 2px));
    transition: opacity 0.22s ease;
  }
  .guide-dot {
    width: 20px;
    height: 20px;
    border-radius: 50%;
    background: rgba(255, 255, 255, 0.85);
    border: 1.5px solid rgba(24, 24, 27, 0.25);
    box-shadow: 0 2px 10px rgba(0, 0, 0, 0.22);
    animation: pulseGuide 1.9s ease-in-out infinite;
  }
  @keyframes pulseGuide {
    0%, 100% { transform: scale(0.92); opacity: 0.82; }
    50% { transform: scale(1.06); opacity: 1; }
  }
  .guide-label {
    padding: 4px 11px;
    border-radius: 999px;
    background: rgba(24, 24, 27, 0.74);
    border: 1px solid rgba(255, 255, 255, 0.22);
    backdrop-filter: blur(8px);
    -webkit-backdrop-filter: blur(8px);
    color: #FAFAF9;
    font: 600 10.5px/1 -apple-system, BlinkMacSystemFont, "SF Pro Text", system-ui, sans-serif;
    letter-spacing: 0.35px;
  }
</style>
</head>
<body>
<main class="stage" id="stage">
  <canvas class="fx-back" id="fxBack"></canvas>
  <i class="ground" id="ground"></i>
  <div class="scene" id="scene">
    <div class="emerging-card" id="emergingCard"></div>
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
  const glowHex = ${safeGlowHex};
  const secondaryHex = ${safeSecondaryHex};
  const isSeasonal = ${safeIsSeasonal};
  const seasonalTheme = ${safeSeasonalTheme};
  const qualityTier = ${safeQuality};
  const reduceMotion = ${safeReduceMotion};
  const soundEnabled = ${safeSound};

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

  const hexAlpha = (hex, a) => {
    const h = (hex || '#C8A97E').replace('#', '');
    const n = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h, 16);
    if (Number.isNaN(n)) return 'rgba(200,169,126,' + a.toFixed(3) + ')';
    return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a.toFixed(3) + ')';
  };

  /* 克制柔和的铝箔撕裂与揭封音效 */
  const SFX = (() => {
    let ctx = null, master = null, foil = null, ripGain = null, ripShape = null;
    const init = () => {
      if (!soundEnabled || ctx) return;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try {
        ctx = new AC({ latencyHint: 'interactive' });
        master = ctx.createGain();
        master.gain.value = 0.72;
        master.connect(ctx.destination);
        const sr = ctx.sampleRate;
        const len = Math.floor(sr * 1.1);
        foil = ctx.createBuffer(1, len, sr);
        const d2 = foil.getChannelData(0);
        for (let k = 0; k < 420; k++) {
          const t0 = Math.floor(Math.random() * (len - 180));
          const a = (Math.random() - 0.5) * 0.65;
          for (let j = 0; j < 140; j++) d2[t0 + j] += a * Math.exp(-j / 30);
        }
        const rb = ctx.createBufferSource();
        rb.buffer = foil; rb.loop = true;
        ripShape = ctx.createBiquadFilter(); ripShape.type = 'bandpass'; ripShape.Q.value = 0.75;
        ripGain = ctx.createGain(); ripGain.gain.value = 0;
        rb.connect(ripShape).connect(ripGain).connect(master);
        rb.start();
      } catch {}
    };
    const wake = () => { init(); if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {}); };
    const rip = (v) => {
      if (!ctx || !ripGain || !soundEnabled) return;
      const now = ctx.currentTime;
      ripShape.frequency.setTargetAtTime(1400 + Math.min(2200, v * 850), now, 0.02);
      ripGain.gain.setTargetAtTime(v > 0.02 ? Math.min(0.28, 0.06 + v * 0.2) : 0, now, 0.015);
    };
    const tone = (freq, gain = 0.045, dur = 0.42, delay = 0) => {
      if (!ctx || !soundEnabled) return;
      const t = ctx.currentTime + delay;
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(gain, t + 0.025);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(master);
      o.start(t); o.stop(t + dur + 0.03);
    };
    const slideReveal = () => {
      wake();
      if (!ctx || !soundEnabled) return;
      // 柔和的纸卡滑出与轻脆玻璃泛音
      tone(440, 0.038, 0.36, 0);
      tone(659.25, 0.032, 0.48, 0.06);
      if (isSeasonal) tone(880, 0.028, 0.56, 0.13);
    };
    return { wake, rip, slideReveal };
  })();

  const stageEl = document.getElementById('stage');
  const groundEl = document.getElementById('ground');
  const emergingCardEl = document.getElementById('emergingCard');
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

  const TEAR = 10.5, N = 48, K = 8, Y_MIN = 8.2, Y_MAX = 18.5;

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
    t: 0, last: performance.now(), openedAt: 0, nudgeAt: 5.0,
    PW: 280, PH: 458, stageW: 380, stageH: 620, dpr: 1,
    state: 'enter', drag: null, fall: null, fly: null,
    jag: [], motes: [], seasonalMotes: [],
    pointer: { x: 0, y: 0, in: false }, lastEmitPct: -1, lastClipP: -1,
    openedNotified: false, openNotifyTimer: null,
    P: pose({ x: 0, y: 0, rx: 0, ry: 0, rz: 0 }, 0.65, 0.25),
    tear: { p: new Spring(0, 0.1), th: new Spring(0, 0.28, 0.35), ph: new Spring(0, 0.3, 0.2), dir: 1, last: 0, roll: 1 },
    emerge: { y: new Spring(44, 0.38, 0.16), sc: new Spring(0.9, 0.4, 0.14), op: new Spring(0, 0.18, 0) },
    glow: new Spring(0, 0.35),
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
    s.tear.roll = rand(0.75, 1.2);
    const slope = rand(-3.2, 3.2), bow = rand(-1.5, 1.5), freq = rand(1.5, 2.6), ph = rand(0, 6.28), wob = rand(0.22, 0.65), y0 = rand(10.5, 12.6);
    let walk = 0;
    s.jag = Array.from({ length: N + 1 }, (_, i) => {
      const x = (i / N) * 100, ss = x / 50 - 1;
      walk = clamp(walk + rand(-0.2, 0.2), -1.5, 1.5);
      const q = [i && i < N ? x + rand(-0.2, 0.2) : x, 0, y0 + slope * ss + bow * (1 - ss * ss) + wob * Math.sin(ss * freq * Math.PI + ph) + walk, rand(-0.3, 0.3), rand(0.45, 1.05), 0];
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
    const bend = (2.6 + 2.5 * p) * s.tear.roll;
    let m = '', sum = 0;
    for (let n = 0, k = k0; k >= 0 && k < K; n++, k -= d) {
      const x = (((n ? (d > 0 ? k + 1 : k) * w : xt) / 100) * s.PW).toFixed(2);
      const a = d * bend * (0.45 + 0.3 * n);
      const ply = plies[k]; if (!ply) continue;
      sum += a;
      m += 'translateX(' + x + 'px) rotateY(' + a.toFixed(2) + 'deg) translateX(-' + x + 'px) ';
      ply.el.style.transform = m;
      const lit = Math.sin((sum * Math.PI) / 180) * d;
      ply.shade.style.opacity = Math.max(0, -lit * 0.5).toFixed(3);
      ply.under.style.opacity = (Math.max(0, lit) * 0.2).toFixed(3);
    }
  };

  /* Beat 1: 克制的缝隙柔光渗出 + 少量上浮光尘 */
  const initMotes = () => {
    const count = reduceMotion ? 0 : (qualityTier === 'medium' ? 6 : 10);
    s.motes = Array.from({ length: count }, () => ({
      rx: rand(0.14, 0.86),
      offsetY: rand(0, 32),
      speed: rand(22, 48),
      size: rand(1.6, 3.2),
      ph: rand(0, 6.28),
      alpha: rand(0.35, 0.78),
    }));
  };

  /* 仅时节限定卡在揭开时浮现 10-12 颗自然景深微粒 */
  const spawnSeasonalMotes = () => {
    if (!isSeasonal || reduceMotion) {
      s.seasonalMotes = [];
      return;
    }
    const cx = s.stageW / 2;
    const cy = s.stageH / 2 - s.PH * 0.14;
    const count = qualityTier === 'medium' ? 8 : 12;
    s.seasonalMotes = Array.from({ length: count }, () => ({
      x: cx + rand(-s.PW * 0.65, s.PW * 0.65),
      y: cy + rand(-s.PH * 0.32, s.PH * 0.25),
      vx: rand(-18, 18),
      vy: seasonalTheme === 'summer_firefly' ? rand(-32, -12) : rand(14, 34),
      size: rand(2.2, 4.8),
      ph: rand(0, 6.28),
      alpha: rand(0.42, 0.85),
    }));
  };

  const drawSlitLight = (fy) => {
    fxb.setTransform(1, 0, 0, 1, 0, 0);
    fxb.clearRect(0, 0, fxBackCanvas.width, fxBackCanvas.height);
    if (reduceMotion || s.glow.x <= 0.01) return;

    const d = s.dpr;
    const cx = s.stageW / 2 + s.P.x.x;
    const cy = s.stageH / 2 + s.P.y.x + fy * 0.35;
    const tearTopY = cy - s.PH / 2 + (TEAR / 100) * s.PH;
    const isOpen = s.state === 'open';
    const el = isOpen ? Math.max(0, s.t - s.openedAt) : 0;
    const fadeOut = isOpen ? clamp(1 - Math.max(0, el - 0.18) / 0.42, 0, 1) : 1;
    const intensity = s.glow.x * fadeOut;
    if (intensity <= 0.01) return;

    fxb.save();
    fxb.scale(d, d);

    // 柔焦径向缝隙光晕（按卡面材质主色温渲染）
    const radius = s.PW * (isOpen ? 0.72 : 0.48);
    const glowGrad = fxb.createRadialGradient(cx, tearTopY + 2, 2, cx, tearTopY - 8, radius);
    glowGrad.addColorStop(0, 'rgba(255,255,255,' + (0.58 * intensity).toFixed(3) + ')');
    glowGrad.addColorStop(0.35, hexAlpha(glowHex, 0.34 * intensity));
    glowGrad.addColorStop(0.7, hexAlpha(secondaryHex, 0.12 * intensity));
    glowGrad.addColorStop(1, hexAlpha(glowHex, 0));
    fxb.fillStyle = glowGrad;
    fxb.beginPath();
    fxb.arc(cx, tearTopY - 4, radius, 0, Math.PI * 2);
    fxb.fill();

    // 细缝横向高亮光带
    const seamW = s.PW * Math.max(0.24, s.tear.p.x) * 0.92;
    const seamGrad = fxb.createLinearGradient(cx - seamW / 2, tearTopY, cx + seamW / 2, tearTopY);
    seamGrad.addColorStop(0, hexAlpha(glowHex, 0));
    seamGrad.addColorStop(0.25, 'rgba(255,255,255,' + (0.65 * intensity).toFixed(3) + ')');
    seamGrad.addColorStop(0.75, hexAlpha(glowHex, 0.6 * intensity));
    seamGrad.addColorStop(1, hexAlpha(glowHex, 0));
    fxb.strokeStyle = seamGrad;
    fxb.lineWidth = isOpen ? 3.5 : 2.5;
    fxb.lineCap = 'round';
    fxb.beginPath();
    fxb.moveTo(cx - seamW / 2, tearTopY + 3);
    fxb.lineTo(cx + seamW / 2, tearTopY + 3);
    fxb.stroke();

    // 缝隙轻柔上浮光尘
    const packLeft = cx - s.PW / 2;
    for (let i = 0; i < s.motes.length; i++) {
      const m = s.motes[i];
      const mx = packLeft + m.rx * s.PW + Math.sin(s.t * 2.2 + m.ph) * 6;
      const travel = ((s.t * m.speed + m.offsetY) % 58);
      const my = tearTopY + 4 - travel;
      const ma = m.alpha * intensity * Math.sin((travel / 58) * Math.PI);
      if (ma <= 0.02) continue;
      fxb.fillStyle = 'rgba(255,255,255,' + ma.toFixed(3) + ')';
      fxb.beginPath();
      fxb.arc(mx, my, m.size, 0, Math.PI * 2);
      fxb.fill();
    }

    fxb.restore();
  };

  const drawSeasonalMotes = (dt) => {
    fxc.setTransform(1, 0, 0, 1, 0, 0);
    fxc.clearRect(0, 0, fxCanvas.width, fxCanvas.height);
    if (!isSeasonal || s.state !== 'open' || !s.seasonalMotes.length || reduceMotion) return;

    const d = s.dpr;
    const el = Math.max(0, s.t - s.openedAt);
    const env = clamp(el / 0.16, 0, 1) * clamp(1 - Math.max(0, el - 0.5) / 0.35, 0, 1);
    if (env <= 0.01) return;

    fxc.save();
    fxc.scale(d, d);
    for (let i = 0; i < s.seasonalMotes.length; i++) {
      const m = s.seasonalMotes[i];
      m.x += (m.vx + Math.sin(s.t * 2.4 + m.ph) * 14) * dt;
      m.y += m.vy * dt;
      const a = m.alpha * env;
      if (seasonalTheme === 'summer_firefly') {
        fxc.fillStyle = 'rgba(253, 224, 71, ' + a.toFixed(3) + ')';
      } else if (seasonalTheme === 'spring_petal') {
        fxc.fillStyle = 'rgba(251, 207, 232, ' + a.toFixed(3) + ')';
      } else if (seasonalTheme === 'autumn_amber') {
        fxc.fillStyle = 'rgba(251, 191, 36, ' + a.toFixed(3) + ')';
      } else {
        fxc.fillStyle = 'rgba(224, 242, 254, ' + a.toFixed(3) + ')';
      }
      fxc.beginPath();
      fxc.arc(m.x, m.y, m.size, 0, Math.PI * 2);
      fxc.fill();
    }
    fxc.restore();
  };

  const openPack = () => {
    if (s.state === 'open') return;
    s.state = 'open';
    s.openedAt = s.t;
    s.drag = null;
    s.tear.p.x = s.tear.p.to = 1;
    clips(1);
    hitEl.disabled = true;
    guideEl.style.opacity = '0';

    // Top foil strip drifts away smoothly
    s.fly = { x: 0, y: 0, vx: s.tear.dir * 220, vy: -1420, th: s.tear.th.x, vth: 380, ph: s.tear.ph.x, vph: -240 };
    s.P.y.v += 180;
    s.P.rz.v -= s.tear.dir * 22;

    // Beat 2: 实体卡背立即在铝箔口内现身并优雅上滑滑出
    s.emerge.op.x = 1;
    s.emerge.op.to = 1;
    s.emerge.y.x = 38;
    s.emerge.y.to = 0;
    s.emerge.sc.x = 0.9;
    s.emerge.sc.to = 1.0;
    emergingCardEl.style.opacity = '1';
    requestAnimationFrame(() => emergingCardEl.classList.add('sheen'));

    spawnSeasonalMotes();
    SFX.rip(0);
    SFX.slideReveal();

    emitHost({ type: 'progress', p: 1 });
    emitHost({ type: 'tearing_celebration' });

    // 让实体卡背从铝箔袋口顺滑滑出并稳稳停在视觉中心（~560ms）再无缝交棒给宿主 180° 翻卡
    const revealMs = reduceMotion ? 140 : 560;
    if (s.openNotifyTimer) clearTimeout(s.openNotifyTimer);
    s.openNotifyTimer = setTimeout(() => {
      if (!s.openedNotified) {
        s.openedNotified = true;
        emitHost({ type: 'opened' });
      }
    }, revealMs);
  };

  const triggerAutoTear = () => {
    if (s.state === 'open') return;
    SFX.wake();
    s.state = 'idle';
    s.tear.dir = 1;
    flapEl.className = 'flap on';
    guideEl.style.opacity = '0';
    s.tear.p.set(0.22);
    s.tear.p.x = Math.max(s.tear.p.x, 0.04);
    s.tear.p.to = 1;
    s.tear.th.to = 20;
    s.tear.ph.to = 30;
    emitHost({ type: 'grab' });
    emitHost({ type: 'progress', p: 0.12 });
    setTimeout(() => {
      if (s.state !== 'open') {
        openPack();
      }
    }, reduceMotion ? 120 : 420);
  };

  const enter = () => {
    if (s.openNotifyTimer) { clearTimeout(s.openNotifyTimer); s.openNotifyTimer = null; }
    s.openedNotified = false;
    s.state = 'enter'; s.fall = null; s.fly = null; s.drag = null;
    s.tear.last = 0; s.tear.dir = 1; s.lastEmitPct = -1; s.lastClipP = -1;
    makePath();
    bodySkins.forEach(b => b.style.clipPath = '');
    if (bodyLip) bodyLip.style.clipPath = '';
    plies.forEach(ply => { ply.el.hidden = true; ply.done = false; ply.el.style.transform = ''; });
    flapEl.className = 'flap'; flapEl.style.transform = '';
    packEl.style.opacity = '1';
    emergingCardEl.classList.remove('sheen');
    emergingCardEl.style.opacity = '0';
    emergingCardEl.style.transform = 'translate3d(0, 44px, -24px) scale(0.9)';
    fxb.setTransform(1,0,0,1,0,0); fxb.clearRect(0,0,fxBackCanvas.width,fxBackCanvas.height);
    fxc.setTransform(1,0,0,1,0,0); fxc.clearRect(0,0,fxCanvas.width,fxCanvas.height);
    hitEl.disabled = false; guideEl.style.opacity = '1';
    initMotes();
    s.seasonalMotes = [];
    for (const sp of [s.tear.p, s.tear.th, s.tear.ph, s.glow, ...Object.values(s.P)]) sp.x = sp.to = sp.v = 0;
    s.emerge.y.x = s.emerge.y.to = 44; s.emerge.y.v = 0;
    s.emerge.sc.x = s.emerge.sc.to = 0.9; s.emerge.sc.v = 0;
    s.emerge.op.x = s.emerge.op.to = 0; s.emerge.op.v = 0;
    for (const sp of Object.values(s.P)) sp.set(0.62, 0.22);
    s.P.y.x = reduceMotion ? 0 : 28;
    s.P.ry.x = reduceMotion ? 0 : 18;
    setTimeout(() => {
      if (s.state === 'enter') {
        s.state = 'idle';
        for (const sp of Object.values(s.P)) sp.set(0.34, 0.2);
      }
    }, reduceMotion ? 70 : 380);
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
      for (const sp of Object.values(s.P)) sp.set(0.34, 0.2);
    }
    if (s.state !== 'idle' || s.tear.p.to >= 1) return;
    SFX.wake();
    const r = packEl.getBoundingClientRect();
    if (!s.tear.p.to) s.tear.dir = (e.clientX - r.left) / (r.width || 1) > 0.65 ? -1 : 1;
    s.drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, p0: s.tear.p.x, r, vx: 0, prevX: e.clientX, prevT: performance.now() };
    hitEl.setPointerCapture(e.pointerId);
    flapEl.className = 'flap on';
    guideEl.style.opacity = '0';
    s.P.rz.v += s.tear.dir * 55;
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
    s.tear.th.to = clamp((e.clientY - s.drag.y0) / 10, -16, 20) + p * 11;
    s.tear.ph.to = 14 + p * 24;
    const pct = Math.round(p * 100);
    if (Math.abs(pct - s.lastEmitPct) >= 5) { s.lastEmitPct = pct; emitHost({ type: 'progress', p }); }
    if (p >= 0.90) openPack();
  });

  const letGo = (e) => {
    if (!s.drag || (e.pointerId !== undefined && s.drag.id !== e.pointerId)) return;
    if (s.state === 'idle') {
      if (s.tear.p.to >= 0.36) {
        s.tear.p.to = 1;
        setTimeout(() => { if (s.state === 'idle') openPack(); }, 105);
      } else {
        s.tear.p.to = 0; s.tear.th.to = 0; s.tear.ph.to = 0;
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
      const breath = reduceMotion ? 0 : Math.sin(s.t * 1.35) * 2.2;
      s.P.x.to = s.drag ? nx * 4 : 0; s.P.y.to = breath;
      s.P.rx.to = reduceMotion ? 0 : -ny * 7.5 + Math.sin(s.t * 0.85) * 1.1;
      s.P.ry.to = reduceMotion ? 0 : nx * 11 + Math.cos(s.t * 0.75) * 1.8;
      s.P.rz.to = reduceMotion ? 0 : nx * 1.8;
      packEl.style.setProperty('--gx', (nx * 32).toFixed(1));
      if (!reduceMotion && !s.drag && s.t > s.nudgeAt) { s.P.rz.v += (Math.random() < 0.5 ? -1 : 1) * 32; s.nudgeAt = s.t + rand(4.8, 7.2); }
    } else if (s.state === 'enter') {
      s.P.x.to = 0; s.P.y.to = 0; s.P.rx.to = 0; s.P.ry.to = 0; s.P.rz.to = 0;
    }

    const springs = [...Object.values(s.P), s.tear.p, s.tear.th, s.tear.ph, s.glow, s.emerge.y, s.emerge.sc, s.emerge.op];
    const n = Math.max(1, Math.ceil(dt * 180)), h = dt / n;
    for (let i = 0; i < n; i++) for (const sp of springs) sp.step(h);

    if (s.state === 'idle' && s.tear.p.x > 0) {
      const p = Math.min(1, s.tear.p.x), dp = p - s.tear.last; s.tear.last = p;
      SFX.rip(dp > 0 ? Math.min(2.6, (dp / Math.max(dt, 0.005)) * 0.65) : 0);
      if (dp > 0 && !reduceMotion) {
        s.P.rz.v += rand(-1, 1) * Math.min(dp, 0.02) * 420;
        s.P.y.v += dp * 210;
      }
      if (Math.abs(p - s.lastClipP) >= 0.008 || p >= 0.98) {
        s.lastClipP = p;
        clips(p);
      }
      flapEl.style.transform = 'rotateZ(' + (s.tear.th.x * s.tear.dir).toFixed(1) + 'deg) rotateX(' + s.tear.ph.x.toFixed(1) + 'deg)';
      if (p > 0.95 && s.tear.p.to >= 1) openPack();
    }

    s.glow.to = ((s.state === 'idle' && s.tear.p.x > 0.14) || s.state === 'open') ? 1 : 0;

    if (s.fly) {
      s.fly.vy += 2200 * dt; s.fly.x += s.fly.vx * dt; s.fly.y += s.fly.vy * dt;
      s.fly.th += s.fly.vth * dt; s.fly.ph += s.fly.vph * dt;
      flapEl.style.transform = 'translate3d(' + s.fly.x.toFixed(1) + 'px,' + s.fly.y.toFixed(1) + 'px,0) rotateZ(' + (s.fly.th * s.tear.dir).toFixed(1) + 'deg) rotateX(' + s.fly.ph.toFixed(1) + 'deg)';
      if (s.t - s.openedAt > 0.95) { s.fly = null; flapEl.className = 'flap'; }
    }

    // Beat 2: 留白 160ms 让实体卡背从铝箔口探出，再让空铝箔袋柔和下沉淡出
    if (s.state === 'open') {
      const el = s.t - s.openedAt;
      if (!s.fall && el > 0.16) {
        s.fall = { y: 0, v: (780 * s.PH) / 420 };
      }
      if (s.fall && s.fall.y < s.stageH + 140) {
        s.fall.v += 2100 * dt;
        s.fall.y += s.fall.v * dt;
        s.P.rz.to = s.tear.dir * 5;
      }
      const packFade = clamp(1 - Math.max(0, el - 0.18) / 0.28, 0, 1);
      packEl.style.opacity = packFade.toFixed(3);
      emergingCardEl.style.opacity = clamp(s.emerge.op.x, 0, 1).toFixed(3);
      emergingCardEl.style.transform = 'translate3d(0,' + s.emerge.y.x.toFixed(2) + 'px,16px) scale(' + s.emerge.sc.x.toFixed(4) + ')';
    }

    const fy = s.fall ? s.fall.y : 0;
    packEl.style.transform = 'translate3d(' + s.P.x.x.toFixed(2) + 'px,' + (s.P.y.x + fy).toFixed(2) + 'px,0) rotateX(' + s.P.rx.x.toFixed(2) + 'deg) rotateY(' + s.P.ry.x.toFixed(2) + 'deg) rotateZ(' + s.P.rz.x.toFixed(2) + 'deg)';
    const gd = Math.max(0, 1 - fy / 320);
    groundEl.style.transform = 'translate3d(' + s.P.x.x.toFixed(2) + 'px,' + (s.PH * 0.52 + fy * 0.18).toFixed(2) + 'px,0) scale(' + (0.96 * gd).toFixed(3) + ')';
    groundEl.style.opacity = gd.toFixed(3);

    drawSlitLight(fy);
    drawSeasonalMotes(dt);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
})();
</script>
</body>
</html>`;
}
