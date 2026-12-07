// mobile/src/utils/mobilePackStageHtml.ts
// 1:1 物理全息卡包撕裂微舞台 HTML 引擎（iOS / Android WebView 与 Web iframe 共用）

export type MobilePackRarity = 'common' | 'rare' | 'epic' | 'secret';

export interface MobilePackHtmlOptions {
  frontUrl: string;
  backUrl: string;
  rarity: MobilePackRarity;
  soundEnabled: boolean;
  baseHref?: string;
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
  const baseTag = opts.baseHref ? `<base href="${opts.baseHref.replace(/"/g, '&quot;')}">` : '';

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no" />
${baseTag}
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
    --pw: min(76vw, calc(82vh * 0.6115), 320px);
    --ph: calc(var(--pw) / 0.6115);
    --crimp: calc(var(--ph) * .068);
    --d: 16px;
    --rainbow: repeating-linear-gradient(110deg, #ff7aa8 0%, #ffcf6b 5%, #a8ff8a 10%, #6be2ff 15%, #9b8cff 20%, #ff7aa8 25%);
    --holo-front: url(${safeFront});
    --holo-back: url(${safeBack});
  }
  .stage {
    position: absolute;
    inset: 0;
    overflow: hidden;
    perspective: 1400px;
    perspective-origin: 50% 44%;
    background: transparent;
  }
  .dim {
    position: absolute;
    inset: 0;
    pointer-events: none;
    background: radial-gradient(circle at 50% 45%, transparent 18%, rgba(4, 7, 15, 0.88) 74%);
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
  .burst-ring.active { animation: ringOut 0.7s cubic-bezier(0.16, 1, 0.3, 1) forwards; }
  @keyframes ringOut {
    0% { opacity: 0.95; transform: scale(0.35); border-width: 5px; }
    100% { opacity: 0; transform: scale(2.4); border-width: 1px; }
  }
  .burst-flash {
    position: absolute;
    inset: 0;
    pointer-events: none;
    opacity: 0;
    z-index: 22;
    mix-blend-mode: screen;
  }
  .burst-flash.active { animation: flashOut 0.55s cubic-bezier(0.16, 1, 0.3, 1) forwards; }
  @keyframes flashOut {
    0% { opacity: 0; }
    15% { opacity: 1; }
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
    width: calc(var(--pw) * .9);
    height: calc(var(--pw) * .15);
    margin: calc(var(--pw) * -.075) 0 0 calc(var(--pw) * -.45);
    border-radius: 50%;
    background: radial-gradient(closest-side, rgba(0, 0, 0, 0.45), transparent);
    filter: blur(6px);
  }
  .flow {
    position: absolute;
    left: 50%;
    top: 50%;
    width: var(--pw);
    height: var(--ph);
    margin: calc(var(--ph) / -2) 0 0 calc(var(--pw) / -2);
    transform-style: preserve-3d;
    pointer-events: none;
  }
  .rays {
    position: absolute;
    left: 0;
    width: 100%;
    top: calc(10.5% - var(--pw) * .6);
    height: calc(var(--pw) * .76);
    overflow: visible;
    opacity: 0;
    transform: translateZ(-6px);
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
    background: radial-gradient(ellipse at 50% 58%, rgba(0, 0, 0, 0.5), rgba(0, 0, 0, 0.16) 48%, transparent 74%);
    filter: blur(15px);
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
    -webkit-mask-image: var(--holo-front);
    -webkit-mask-position: center;
    -webkit-mask-size: 100% 100%;
    -webkit-mask-repeat: no-repeat;
    mask: var(--holo-front) center / 100% 100% no-repeat;
  }
  .skin.back {
    transform: rotateY(180deg) translateZ(calc(var(--d) / 2));
    background: var(--holo-back) center / 100% 100% no-repeat;
  }
  .skin::before, .skin::after {
    content: "";
    position: absolute;
    inset: 0;
    z-index: 1;
    pointer-events: none;
  }
  .skin::before {
    background:
      linear-gradient(90deg, transparent 2.4%, rgba(255,255,255,0.65) 3%, rgba(255,255,255,0.22) 5%, transparent 9%),
      var(--rainbow);
    mask: linear-gradient(transparent 7%, #000 13% 48%, transparent 84%);
    -webkit-mask: linear-gradient(transparent 7%, #000 13% 48%, transparent 84%);
    translate: calc(var(--gx, 0) * 1%) 0;
    opacity: 0.2;
    mix-blend-mode: screen;
  }
  .skin::after {
    background: var(--shine, none) 0 0/100% 100%;
    opacity: 0.3;
    mask: linear-gradient(90deg, rgba(0,0,0,0.45), #000 40% 60%, rgba(0,0,0,0.45)) calc(var(--gm, 50) * 1%) 0/250% 100%;
    -webkit-mask: linear-gradient(90deg, rgba(0,0,0,0.45), #000 40% 60%, rgba(0,0,0,0.45)) calc(var(--gm, 50) * 1%) 0/250% 100%;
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
  }
  .ply .front { transform: translateZ(.4px); }
  .ply .skin.foil {
    transform: rotateY(180deg) translateZ(.4px);
    background: none;
    overflow: hidden;
  }
  .ply .skin.foil::before, .ply .skin.foil::after { display: none; }
  .foil-coat {
    position: absolute;
    inset: 0;
    pointer-events: none;
    transform: scaleX(-1);
    background: linear-gradient(97deg, #e3e8f2, #fff 12%, #cfd7e6 26%, #fff 44%, #dbe1ee 58%, #fff 76%, #d3dbe9);
    -webkit-mask: var(--holo-front) center / 100% 100% no-repeat;
    -webkit-mask-image: var(--holo-front);
    -webkit-mask-position: center;
    -webkit-mask-size: 100% 100%;
    -webkit-mask-repeat: no-repeat;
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
    filter: drop-shadow(0 1.5px 1.2px rgba(0, 0, 0, 0.5));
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
  .fx {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
    z-index: 15;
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
  <div class="burst-ring" id="burstRing"></div>
  <div class="burst-flash" id="burstFlash"></div>
  <i class="ground" id="ground"></i>
  <div class="scene" id="scene">
    <div class="flow" id="flow"><svg class="rays" id="rays" viewBox="0 0 100 76"></svg></div>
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
    common: { bands: ['#f8fafc','#e2e8f0','#bae6fd','#f1f5f9','#cbd5e1','#e0f2fe','#ffffff'], leak: 0.25, dim: 0, shake: 0.65, count: 75, grav: 1.0, flash: null, ring: null, shakePx: 0, boost: 0.75 },
    rare: { bands: ['#ff3d6e','#ff8a3d','#ffd34d','#4fd9a0','#4fb2ff','#8b6cff','#ff5cc8'], leak: 0.12, dim: 0.15, shake: 1.0, count: 160, grav: 0.95, flash: 'rgba(103,232,249,0.24)', ring: 'rgba(103,232,249,0.75)', shakePx: 2, boost: 1.15 },
    epic: { bands: ['#fef08a','#facc15','#f59e0b','#fb923c','#38bdf8','#fde047','#f472b6'], leak: 0.08, dim: 0.36, shake: 1.45, count: 210, grav: 0.82, flash: 'rgba(250,204,21,0.36)', ring: 'rgba(251,191,36,0.9)', shakePx: 5, boost: 1.4 },
    secret: { bands: ['#67e8f9','#c084fc','#f472b6','#fde047','#38bdf8','#a855f7','#ffffff'], leak: 0.04, dim: 0.62, shake: 1.85, count: 220, grav: 0.62, flash: 'rgba(192,132,252,0.48)', ring: 'rgba(224,242,254,0.96)', shakePx: 8, boost: 1.65 },
  };
  let activeRarity = RARITY_MAP[${safeRarity}] || RARITY_MAP.rare;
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
    constructor(x, response = 0.5, bounce = 0) {
      this.x = this.to = x;
      this.v = 0;
      this.set(response, bounce);
    }
    set(response, bounce = 0) {
      this.k = (2 * Math.PI / response) ** 2;
      this.c = 4 * Math.PI * (1 - bounce) / response;
      return this;
    }
    step(h) {
      this.v += (this.k * (this.to - this.x) - this.c * this.v) * h;
      this.x += this.v * h;
    }
  }
  const pose = (o, r, b) => {
    const out = {};
    for (const k in o) out[k] = new Spring(o[k], r, b);
    return out;
  };
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const rand = (a, b) => a + Math.random() * (b - a);
  const poly = (a) => 'polygon(' + a.map(([x, y]) => (+x).toFixed(2) + '% ' + (+y).toFixed(2) + '%').join(',') + ')';
  const mirror = (a) => a.map(([x, y]) => [100 - x, y]);
  const band = (a, s) => [...a, ...a.slice().reverse().map(q => [q[0], q[1] + s * q[4]])];

  /* Lightweight procedural foil audio */
  const SFX = (() => {
    let ctx = null, master = null, hiss = null, foil = null, ripGain = null, ripShape = null;
    const init = () => {
      if (!soundEnabled || ctx) return;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try {
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = 0.85;
        master.connect(ctx.destination);
        const sr = ctx.sampleRate;
        const len = sr * 2;
        hiss = ctx.createBuffer(1, len, sr);
        const d1 = hiss.getChannelData(0);
        for (let i = 0; i < len; i++) d1[i] = Math.random() * 2 - 1;
        foil = ctx.createBuffer(1, len, sr);
        const d2 = foil.getChannelData(0);
        for (let k = 0; k < 850; k++) {
          const t0 = Math.floor(Math.random() * (len - 200));
          const a = (Math.random() - 0.5) * 0.7;
          for (let j = 0; j < 180; j++) d2[t0 + j] += a * Math.exp(-j / 35);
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

  const TEAR = 10.5, N = 96, K = 12, Y_MIN = 8, Y_MAX = 19.5, NR = 35, CY = 107.5, SPAN = 1500, TIP = 36;
  const stageEl = document.getElementById('stage');
  const dimEl = document.getElementById('dim');
  const burstRingEl = document.getElementById('burstRing');
  const burstFlashEl = document.getElementById('burstFlash');
  const groundEl = document.getElementById('ground');
  const flowEl = document.getElementById('flow');
  const raysEl = document.getElementById('rays');
  const packEl = document.getElementById('pack');
  const flapEl = document.getElementById('flap');
  const guideEl = document.getElementById('guide');
  const hitEl = document.getElementById('hit');
  const fxCanvas = document.getElementById('fx');
  const fxc = fxCanvas.getContext('2d');
  const BIT_PATHS = [new Path2D(), new Path2D(), new Path2D('M0-6 1.3-1.3 6 0 1.3 1.3 0 6-1.3 1.3-6 0-1.3-1.3Z')];
  BIT_PATHS[0].arc(0, 0, 3.2, 0, Math.PI * 2);
  BIT_PATHS[1].rect(-1.8, -6.5, 3.6, 13);

  const bodySkins = Array.from(packEl.querySelectorAll(':scope > .skin'));
  const bodyLip = packEl.querySelector('.lips .lip');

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
    PW: 280, PH: 458, state: 'enter', drag: null, fall: null, fly: null,
    jag: [], lines: [], ribbons: [], stops: [], bits: [], reach: 0, Y0: 62.5, R0: 45,
    pointer: { x: 0, y: 0, in: false }, lastEmitPct: -1, clueDone: false,
    P: pose({ x: 0, y: 0, rx: 0, ry: 0, rz: 0 }, 0.7, 0.28),
    tear: { p: new Spring(0, 0.1), th: new Spring(0, 0.28, 0.35), ph: new Spring(0, 0.3, 0.2), dir: 1, last: 0, roll: 1 },
    squeeze: new Spring(0, 0.3, 0.45), glow: new Spring(0, 0.5),
  };

  const measure = () => {
    s.PW = packEl.offsetWidth || 280;
    s.PH = packEl.offsetHeight || 458;
    const d = Math.min(2, window.devicePixelRatio || 1);
    const r = stageEl.getBoundingClientRect();
    fxCanvas.width = Math.max(1, r.width * d);
    fxCanvas.height = Math.max(1, r.height * d);
  };
  measure();
  window.addEventListener('resize', measure);

  const place = (q, bend) => { q[5] = bend; q[1] = clamp(q[2] + bend, Y_MIN, Y_MAX) + q[3]; };
  const makePath = () => {
    s.tear.roll = rand(0.7, 1.35);
    const slope = rand(-6, 6), bow = rand(-2.5, 2.5), freq = rand(1.5, 3.2), ph = rand(0, 6.28), wob = rand(0.25, 0.9), y0 = rand(10.5, 13.5);
    let walk = 0;
    s.jag = Array.from({ length: N + 1 }, (_, i) => {
      const x = (i / N) * 100, ss = x / 50 - 1;
      walk = clamp(walk + rand(-0.22, 0.22), -2, 2);
      const q = [i && i < N ? x + rand(-0.25, 0.25) : x, 0, y0 + slope * ss + bow * (1 - ss * ss) + wob * Math.sin(ss * freq * Math.PI + ph) + walk, rand(-0.38, 0.38), rand(0.4, 1.15), 0];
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
    const w = 100 / K, lap = 0.25;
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
    const bend = (2.6 + 2.6 * p) * s.tear.roll;
    let m = '', sum = 0;
    for (let n = 0, k = k0; k >= 0 && k < K; n++, k -= d) {
      const x = (((n ? (d > 0 ? k + 1 : k) * w : xt) / 100) * s.PW).toFixed(2);
      const a = d * bend * (0.4 + 0.3 * n);
      const ply = plies[k]; if (!ply) continue;
      sum += a;
      m += 'translateX(' + x + 'px) rotateY(' + a.toFixed(2) + 'deg) translateX(-' + x + 'px) ';
      ply.el.style.transform = m;
      const lit = Math.sin((sum * Math.PI) / 180) * d;
      ply.shade.style.opacity = Math.max(0, -lit * 0.65).toFixed(3);
      ply.under.style.opacity = (Math.max(0, lit) * 0.25).toFixed(3);
    }
  };
  const sprout = () => {
    const k0 = (Math.random() * 7) | 0;
    const bands = activeRarity.bands;
    s.Y0 = 107.5 - 45; s.R0 = 45;
    s.lines = Array.from({ length: NR + 1 }, (_, j) => {
      const ox = 3 + (94 * j) / NR, x = 50 + ((ox - 50) * s.R0) / 45, a = Math.atan2(x - 50, s.R0) + rand(-0.012, 0.012);
      return { ox, x, ux: Math.sin(a), uy: -Math.cos(a), r: Math.hypot(x - 50, s.R0) };
    });
    s.ribbons = Array.from({ length: NR }, (_, j) => ({
      mx: (s.lines[j].ox + s.lines[j + 1].ox) / 2, gx: (s.lines[j].x + s.lines[j + 1].x) / 2,
      r: (s.lines[j].r + s.lines[j + 1].r) / 2, c: bands[(j + k0) % bands.length], on: false, len: 0, g: new Spring(0, 0.4, 0.3)
    }));
    raysEl.innerHTML = '<defs>' + s.ribbons.map((b, j) => '<linearGradient id="b'+j+'" gradientUnits="userSpaceOnUse" x1="'+b.gx.toFixed(2)+'" y1="'+s.Y0.toFixed(2)+'" x2="'+(b.gx - (s.lines[j].ux + s.lines[j+1].ux)*20).toFixed(2)+'" y2="'+(s.Y0 - (s.lines[j].uy + s.lines[j+1].uy)*20).toFixed(2)+'"><stop stop-color="#fff"/><stop offset="1" stop-color="'+b.c+'"/></linearGradient>').join('') + '</defs>' + s.ribbons.map((_, j) => '<path fill="url(#b'+j+')"/>').join('');
    s.reach = s.R0 + TIP;
  };
  const loadBits = () => {
    const bs = activeRarity.bands;
    s.bits = Array.from({ length: activeRarity.count }, (_, i) => ({ kind: i % 3, fill: [...bs, '#fff'][i % (bs.length + 1)] }));
  };
  const burstBits = () => {
    s.bits.forEach((b, i) => {
      const lx = rand(6, 94), vt = 260 + 400 * Math.random() ** 1.5;
      Object.assign(b, {
        inside: true, lx, ly: yAt(lx) + rand(1, 14), up: rand(900, 2400),
        a: ((lx - 50) / 50 + rand(-0.45, 0.45)) * 0.75, sp: rand(500, 2300),
        r: rand(0, 360), spin: rand(-680, 680), c: 2400 / vt / vt, slip: rand(800, 2200),
        glide: Math.sign(lx - 50) * rand(-180, 700), sc: rand(0.9, 1.8), ph: rand(0, 6.28),
        age: i < 45 ? 0 : -rand(0, 0.2), x: 0, y: 0, vx: 0, vy: 0, r0: 0
      });
    });
  };
  const openPack = () => {
    if (s.state === 'open') return;
    s.state = 'open'; s.openedAt = s.t; s.drag = null; s.tear.p.x = s.tear.p.to = 1; clips(1); hitEl.disabled = true;
    guideEl.style.opacity = '0';
    if (activeRarity.flash) {
      burstFlashEl.classList.remove('active');
      burstFlashEl.style.background = 'radial-gradient(circle at 50% 45%, ' + activeRarity.flash + ', transparent 72%)';
      void burstFlashEl.offsetWidth;
      burstFlashEl.classList.add('active');
    }
    if (activeRarity.ring) {
      burstRingEl.classList.remove('active');
      burstRingEl.style.borderColor = activeRarity.ring;
      burstRingEl.style.boxShadow = '0 0 24px ' + activeRarity.ring;
      void burstRingEl.offsetWidth;
      burstRingEl.classList.add('active');
    }
    s.fly = { x: 0, y: 0, vx: s.tear.dir * 240, vy: -1900, th: s.tear.th.x, vth: 520, ph: s.tear.ph.x, vph: -320 };
    s.P.y.v += 320; s.P.rz.v -= s.tear.dir * 40;
    burstBits();
    SFX.rip(0); SFX.pop(activeRarity.boost);
    emitHost({ type: 'progress', p: 1 });
    emitHost({ type: 'opened', rarity: ${safeRarity} });
  };
  const enter = () => {
    s.state = 'enter'; s.fall = null; s.fly = null; s.drag = null; s.tear.last = 0; s.tear.dir = 1; s.clueDone = false; s.lastEmitPct = -1;
    makePath();
    bodySkins.forEach(b => b.style.clipPath = '');
    if (bodyLip) bodyLip.style.clipPath = '';
    plies.forEach(ply => { ply.el.hidden = true; ply.done = false; ply.el.style.transform = ''; });
    flapEl.className = 'flap'; flapEl.style.transform = '';
    raysEl.style.opacity = '0'; dimEl.style.opacity = '0';
    hitEl.disabled = false; guideEl.style.opacity = '1';
    sprout(); loadBits();
    for (const sp of [s.tear.p, s.tear.th, s.tear.ph, s.squeeze, s.glow, ...Object.values(s.P)]) sp.x = sp.to = sp.v = 0;
    for (const sp of Object.values(s.P)) sp.set(0.65, 0.25);
    s.P.x.x = 240; s.P.y.x = -40; s.P.rz.x = 12; s.P.ry.x = 110;
    setTimeout(() => {
      if (s.state === 'enter') {
        s.state = 'idle';
        for (const sp of Object.values(s.P)) sp.set(0.32, 0.22);
      }
    }, 600);
  };
  enter();
  emitHost({ type: 'ready' });

  hitEl.addEventListener('pointerdown', (e) => {
    if (s.state !== 'idle' || s.tear.p.to >= 1) return;
    SFX.wake();
    const r = packEl.getBoundingClientRect();
    if (!s.tear.p.to) s.tear.dir = (e.clientX - r.left) / (r.width || 1) > 0.65 ? -1 : 1;
    s.drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, p0: s.tear.p.x, r, vx: 0, prevX: e.clientX, prevT: performance.now() };
    hitEl.setPointerCapture(e.pointerId);
    flapEl.className = 'flap on';
    guideEl.style.opacity = '0';
    s.P.rz.v += s.tear.dir * 80;
    emitHost({ type: 'grab' });
  });
  window.addEventListener('pointermove', (e) => {
    s.pointer = { x: e.clientX, y: e.clientY, in: true };
    if (!s.drag || s.drag.id !== e.pointerId || s.state !== 'idle') return;
    const now = performance.now(), ddt = Math.max(0.008, (now - s.drag.prevT) / 1000);
    s.drag.vx = (e.clientX - s.drag.prevX) / ddt;
    s.drag.prevX = e.clientX; s.drag.prevT = now;
    const dx = ((e.clientX - s.drag.x0) * s.tear.dir) / (s.drag.r.width || 280);
    const p = clamp(s.drag.p0 + dx * 1.15, 0, 1);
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
    if (p >= 0.92) openPack();
  });
  const letGo = (e) => {
    if (!s.drag || (e.pointerId !== undefined && s.drag.id !== e.pointerId)) return;
    if (s.state === 'idle') {
      if (s.tear.p.to >= 0.38) {
        s.tear.p.to = 1;
        setTimeout(() => { if (s.state === 'idle') openPack(); }, 120);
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
  window.setMobilePackRarity = (r) => { activeRarity = RARITY_MAP[r] || RARITY_MAP.rare; enter(); };

  const loop = (now) => {
    const dt = clamp((now - s.last) / 1000, 0.001, 0.05);
    s.last = now; s.t += dt;
    if (s.state === 'idle') {
      const nx = s.pointer.in ? clamp((s.pointer.x / window.innerWidth) * 2 - 1, -1, 1) : 0;
      const ny = s.pointer.in ? clamp((s.pointer.y / window.innerHeight) * 2 - 1, -1, 1) : 0;
      const breath = Math.sin(s.t * 1.4) * 2.5;
      s.P.x.to = s.drag ? nx * 6 : 0; s.P.y.to = breath;
      s.P.rx.to = -ny * 10 + Math.sin(s.t * 0.9) * 1.5;
      s.P.ry.to = nx * 14 + Math.cos(s.t * 0.8) * 2.5;
      s.P.rz.to = nx * 2.5;
      packEl.style.setProperty('--gx', (nx * 35).toFixed(1));
      packEl.style.setProperty('--gm', (50 + nx * 25).toFixed(1));
      if (!s.drag && s.t > s.nudgeAt) { s.P.rz.v += (Math.random() < 0.5 ? -1 : 1) * 55; s.nudgeAt = s.t + rand(4, 6.5); }
    } else if (s.state === 'enter') {
      s.P.x.to = 0; s.P.y.to = 0; s.P.rx.to = 0; s.P.ry.to = 0; s.P.rz.to = 0;
    }
    const springs = [...Object.values(s.P), s.tear.p, s.tear.th, s.tear.ph, s.squeeze, s.glow, ...s.ribbons.map(b => b.g)];
    const n = Math.max(1, Math.ceil(dt * 240)), h = dt / n;
    for (let i = 0; i < n; i++) for (const sp of springs) sp.step(h);

    if (s.state === 'idle' && s.tear.p.x > 0) {
      const p = Math.min(1, s.tear.p.x), dp = p - s.tear.last; s.tear.last = p;
      SFX.rip(dp > 0 ? Math.min(3, (dp / Math.max(dt, 0.005)) * 0.7) : 0);
      if (dp > 0) {
        s.P.rz.v += rand(-1, 1) * Math.min(dp, 0.02) * 800 * activeRarity.shake;
        s.P.y.v += dp * 380 * activeRarity.shake;
      }
      if (dp > 0 || Math.abs(s.tear.p.v) > 0.001) clips(p);
      flapEl.style.transform = 'rotateZ(' + (s.tear.th.x * s.tear.dir).toFixed(1) + 'deg) rotateX(' + s.tear.ph.x.toFixed(1) + 'deg)';
      if (activeRarity.dim > 0) {
        dimEl.style.opacity = (activeRarity.dim * clamp((p - 0.25) / 0.55, 0, 1)).toFixed(3);
      }
      if (p > 0.985 && s.tear.p.to >= 1) openPack();
    }
    s.glow.to = ((s.state === 'idle' && s.tear.p.x > activeRarity.leak) || s.state === 'open') ? 1 : 0;
    if (s.glow.x > 0.005 || s.glow.to) {
      raysEl.style.opacity = s.glow.x.toFixed(3);
      const go = s.state === 'open', el = s.t - s.openedAt;
      s.ribbons.forEach((b, j) => {
        if (s.state === 'idle' && s.tear.p.x > 0 && (s.tear.dir > 0 ? b.mx < s.tear.p.x * 100 : b.mx > 100 - s.tear.p.x * 100)) b.on = true;
        b.g.to = b.on ? 1 : 0;
        const pathEl = raysEl.querySelectorAll('path')[j];
        if (pathEl && b.g.x > 0.01) {
          const L = (42 * b.g.x + (go ? el * 140 : 0));
          const ux = s.lines[j].ux, uy = s.lines[j].uy, ux2 = s.lines[j+1].ux, uy2 = s.lines[j+1].uy;
          pathEl.setAttribute('d', 'M' + s.lines[j].ox.toFixed(1) + ' ' + s.Y0 + ' L' + (s.lines[j].x + ux * L).toFixed(1) + ' ' + (s.Y0 + uy * L).toFixed(1) + ' L' + (s.lines[j+1].x + ux2 * L).toFixed(1) + ' ' + (s.Y0 + uy2 * L).toFixed(1) + ' L' + s.lines[j+1].ox.toFixed(1) + ' ' + s.Y0 + 'Z');
        }
      });
    }
    if (s.fly) {
      s.fly.vy += 2600 * dt; s.fly.x += s.fly.vx * dt; s.fly.y += s.fly.vy * dt;
      s.fly.th += s.fly.vth * dt; s.fly.ph += s.fly.vph * dt;
      flapEl.style.transform = 'translate3d(' + s.fly.x.toFixed(1) + 'px,' + s.fly.y.toFixed(1) + 'px,0) rotateZ(' + (s.fly.th * s.tear.dir).toFixed(1) + 'deg) rotateX(' + s.fly.ph.toFixed(1) + 'deg)';
      if (s.t - s.openedAt > 1.3) { s.fly = null; flapEl.className = 'flap'; }
    }
    if (s.state === 'open' && !s.fall && s.t - s.openedAt > 0.02) s.fall = { y: 0, v: (1500 * s.PH) / 420 };
    if (s.fall && s.fall.y < window.innerHeight) { s.fall.v += 2800 * dt; s.fall.y += s.fall.v * dt; s.P.rz.to = s.tear.dir * 9; }

    const fy = s.fall ? s.fall.y : 0;
    packEl.style.transform = 'translate3d(' + s.P.x.x.toFixed(2) + 'px,' + (s.P.y.x + fy).toFixed(2) + 'px,0) rotateX(' + s.P.rx.x.toFixed(2) + 'deg) rotateY(' + s.P.ry.x.toFixed(2) + 'deg) rotateZ(' + s.P.rz.x.toFixed(2) + 'deg)';
    flowEl.style.transform = packEl.style.transform;
    const gd = Math.max(0, 1 - fy / 380);
    groundEl.style.transform = 'translate3d(' + s.P.x.x.toFixed(2) + 'px,' + (s.PH * 0.52 + fy * 0.2).toFixed(2) + 'px,0) scale(' + (0.98 * gd).toFixed(3) + ')';
    groundEl.style.opacity = gd.toFixed(3);

    if (s.state === 'open' && activeRarity.shakePx > 0) {
      const el = s.t - s.openedAt;
      if (el < 0.25) {
        const dec = 1 - el / 0.25;
        stageEl.style.transform = 'translate3d(' + (Math.sin(s.t * 95) * activeRarity.shakePx * dec).toFixed(2) + 'px,' + (Math.cos(s.t * 110) * activeRarity.shakePx * 0.7 * dec).toFixed(2) + 'px,0)';
      } else { stageEl.style.transform = ''; }
    }

    if (s.bits.length && s.state === 'open') {
      const d = fxCanvas.width / (stageEl.clientWidth || 1), ox = (stageEl.clientWidth || 360) / 2, oy = (stageEl.clientHeight || 600) * 0.44, R = Math.PI / 180;
      fxc.setTransform(1,0,0,1,0,0); fxc.clearRect(0,0,fxCanvas.width,fxCanvas.height);
      s.bits = s.bits.filter((b) => {
        if (b.age === undefined || (b.age += dt) < 0) return true;
        if (b.inside) {
          b.ly -= (b.up * dt) / s.PH * 100; b.r += b.spin * dt;
          if (b.ly > yAt(b.lx)) return true;
          b.x = ((b.lx - 50) / 100) * s.PW; b.y = ((b.ly - 50) / 100) * s.PH; b.inside = false; b.age = 0; b.r0 = b.r;
          b.vx = Math.sin(b.a) * b.sp; b.vy = -Math.cos(b.a) * b.sp;
        }
        b.vy += 2600 * activeRarity.grav * dt; b.vx += (Math.sin(b.ph) * b.slip + b.glide) * dt;
        const v = Math.hypot(b.vx, b.vy), f = 1 / (1 + b.c * Math.min(1, 0.06 + b.age / 0.45) * v * dt);
        b.vx *= f; b.vy *= f; b.x += b.vx * dt; b.y += b.vy * dt; b.r += b.spin * (0.35 + v / 800) * dt; b.ph += 7 * dt;
        if (b.y > window.innerHeight / 2 + 80) return false;
        const k = d * b.sc, cr = Math.cos(b.r * R), sr = Math.sin(b.r * R), cq = Math.cos((b.r - b.r0) * 0.7 * R);
        fxc.setTransform(k * cr, k * sr, -k * sr * cq, k * cr * cq, (ox + b.x) * d, (oy + b.y) * d);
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
