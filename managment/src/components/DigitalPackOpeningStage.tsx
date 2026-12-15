// src/components/DigitalPackOpeningStage.tsx
// 1:1 Pixel-Perfect Recreation of https://holo.yashb.xyz/ Foil Pack and Tearing

import React, {
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import type {
  CardDefinition,
  CardTemplate,
  DigitalPackDefinition,
} from '../core/lifepackTypes';
import type { ExtendedTcgCardHandle } from '../core/tcgHoloRenderer';
import { useResolvedCardPreview } from '../hooks/useResolvedCardPreview';
import { TcgHoloCard } from './TcgHoloCard';
import { PackAudioEngine } from '../core/packAudioEngine';
import { ART_SPARKLE } from '../core/sparkleArt';
import {
  PACK_RARITY_PRESETS,
  resolvePackRarityFromCard,
  type PackRarityTier,
} from '../core/packRarityPresets';
import './DigitalPackOpeningStage.css';

export interface PackStageActions {
  triggerDemo: () => void;
  resetPack: () => void;
  toggleMute: () => boolean;
}

export interface DigitalPackOpeningStageProps {
  pack?: DigitalPackDefinition | null;
  linkedCards?: CardDefinition[];
  templates?: CardTemplate[];
  config?: any;
  rarityOverride?: PackRarityTier;
  seamlessShowcase?: boolean;
  cardSealed?: boolean;
  onCardReady?: (handle: ExtendedTcgCardHandle) => void;
  onCardPresented?: () => void;
  onCardUnseal?: () => void;
  onCardUnsealComplete?: () => void;
  onPackReset?: () => void;
  onStageActionsReady?: (actions: PackStageActions) => void;
  onOpenCard?: (card: CardDefinition) => void;
  className?: string;
}

/* ---------- springs, SwiftUI's (response, bounce) mapping ---------- */
class Spring {
  x: number;
  to: number;
  v = 0;
  k = 0;
  c = 0;

  constructor(x: number, response = 0.5, bounce = 0) {
    this.x = this.to = x;
    this.set(response, bounce);
  }

  set(response: number, bounce = 0) {
    this.k = (2 * Math.PI / response) ** 2;
    this.c = 4 * Math.PI * (1 - bounce) / response;
    return this;
  }

  step(h: number) {
    this.v += (this.k * (this.to - this.x) - this.c * this.v) * h;
    this.x += this.v * h;
  }
}

const pose = (
  o: Record<string, number>,
  response: number,
  bounce: number
): Record<string, Spring> => {
  const res: Record<string, Spring> = {};
  for (const k in o) res[k] = new Spring(o[k], response, bounce);
  return res;
};

const TEAR = 10.5;
const N = 96;
const K = 12;
const Y_MIN = 8;
const Y_MAX = 19.5;

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const rand = (a: number, b: number) => a + Math.random() * (b - a);

const SKINS: [string, string][] = [
  ['Holo Silver', '#d7dce8'],
  ['Cobalt', '#2b3ff0'],
  ['Ember', '#f0542c'],
  ['Grape', '#7a42f0'],
  ['Pine', '#0e9c79'],
  ['Night', '#23273d'],
  ['Bubblegum', '#ec4f9a'],
];

const BANDS = [
  '#ff3d6e',
  '#ff8a3d',
  '#ffd34d',
  '#4fd9a0',
  '#4fb2ff',
  '#8b6cff',
  '#ff5cc8',
];
const NR = 35;
const CY = 107.5;
const SPAN = 1500;
const TIP = 36;

const poly = (a: number[][]) =>
  `polygon(${a
    .map(([x, y]) => `${(+x).toFixed(2)}% ${(+y).toFixed(2)}%`)
    .join(',')})`;

const mirror = (a: number[][]) => a.map(([x, y]) => [100 - x, y]);

const band = (a: number[][], sign: number) => [
  ...a,
  ...a
    .slice()
    .reverse()
    .map((q) => [q[0], q[1] + sign * q[4]]),
];

const svgDataUrl = (s: string) =>
  `url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100' preserveAspectRatio='none'>${s}</svg>")`;

function generateLightSvg(st: CSSStyleDeclaration) {
  const f = (n: number) => n.toFixed(2);
  let lit = '';
  let dark = 'M0 93.2V91.6';
  for (let x = 0; x < 100; ) {
    const w = rand(0.5, 2.6);
    lit += `<rect x='${f(x)}' y='6.8' width='${f(w)}' height='${f(
      rand(3.2, 8.5)
    )}' fill='url(%23g)' fill-opacity='${f(rand(0.08, 0.42))}'/>`;
    x += w + rand(0, 1.4);
  }
  for (let x = 0; x < 100; ) {
    const w = rand(2.5, 7);
    const peak = x + w * rand(0.35, 0.65);
    x = Math.min(100, x + w);
    dark += `Q${f(peak)} ${f(rand(86.6, 90))} ${f(x)} ${f(
      rand(91.1, 91.7)
    )}`;
  }
  st.setProperty(
    '--shine',
    svgDataUrl(
      `<linearGradient id='g' x2='0' y2='1'><stop stop-color='%23fff' stop-opacity='.7'/><stop offset='1' stop-color='%23fff' stop-opacity='0'/></linearGradient><filter id='b'><feGaussianBlur stdDeviation='.28 .5'/></filter><g filter='url(%23b)'>${lit}</g>`
    )
  );
  st.setProperty(
    '--shade',
    svgDataUrl(
      `<filter id='b'><feGaussianBlur stdDeviation='.35 .24'/></filter><path d='${dark}V93.2Z' fill-opacity='.1' filter='url(%23b)'/>`
    )
  );
}

const boxStyle = ([l, t, w]: (number | string)[]) => ({
  left: `${l}%`,
  top: `${t}%`,
  width: `${w}%`,
});

export const DigitalPackOpeningStage: React.FC<DigitalPackOpeningStageProps> = ({
  pack,
  linkedCards = [],
  templates = [],
  config,
  rarityOverride,
  seamlessShowcase = false,
  cardSealed = false,
  onCardReady,
  onCardPresented,
  onCardUnseal,
  onCardUnsealComplete,
  onPackReset,
  onStageActionsReady,
  onOpenCard,
  className = '',
}) => {
  // 严格约束：单卡展示，使用关联卡片
  const singleCard = linkedCards.length > 0 ? linkedCards[0] : undefined;
  const autoRarity = resolvePackRarityFromCard(singleCard);
  const [previewRarity, setPreviewRarity] = useState<PackRarityTier | null>(null);
  const activeRarity: PackRarityTier = rarityOverride || previewRarity || autoRarity;
  const raritySpecRef = useRef(PACK_RARITY_PRESETS[activeRarity]);
  raritySpecRef.current = PACK_RARITY_PRESETS[activeRarity];

  // 复用统一的 useResolvedCardPreview（支持模板双边框继承 + 缓存零重复合成）
  const { assets: tcgAssets, holoParams: tcgParams } = useResolvedCardPreview({
    card: singleCard || null,
    templates,
    isSealed: cardSealed,
  });
  const cardHandleRef = useRef<ExtendedTcgCardHandle | null>(null);
  const presentedNotifiedRef = useRef(false);
  const onCardPresentedRef = useRef(onCardPresented);
  onCardPresentedRef.current = onCardPresented;

  // 音频引擎
  const audioRef = useRef<PackAudioEngine | null>(null);
  if (!audioRef.current) {
    audioRef.current = new PackAudioEngine();
  }
  const [isMuted, setIsMuted] = useState<boolean>(() =>
    audioRef.current ? audioRef.current.isMuted() : false
  );

  const [currentSkinName, setCurrentSkinName] = useState<string>('Holo Silver');
  const [isStageTorn, setIsStageTorn] = useState(false);

  // DOM 节点引用
  const stageRootRef = useRef<HTMLDivElement | null>(null);
  const configRef = useRef<any>(config);
  configRef.current = config;

  // Phase 3: 动态读取当前选中卡包的正面/背面图层与长宽比 + 右侧实时微调参数
  useEffect(() => {
    const root = stageRootRef.current;
    if (!root) return;

    const frontUrl =
      pack?.frontCompositeAssetId ||
      pack?.packFrontArtworkAssetId ||
      pack?.packBaseAssetId ||
      '/packs/lifepack_series01_front.png';
    const backUrl =
      pack?.backCompositeAssetId ||
      pack?.packBackArtworkAssetId ||
      '/packs/lifepack_series01_back.png';

    const safeAspect =
      pack?.canvasWidth && pack?.canvasHeight && pack.canvasHeight > 0
        ? Math.min(0.85, Math.max(0.45, pack.canvasWidth / pack.canvasHeight))
        : 0.6115;

    const escapedFront = frontUrl.replace(/"/g, '\\"');
    const escapedBack = backUrl.replace(/"/g, '\\"');
    root.style.setProperty('--holo-front', `url("${escapedFront}")`);
    root.style.setProperty('--holo-back', `url("${escapedBack}")`);
    root.style.setProperty('--pack-aspect', safeAspect.toFixed(4));

    const holoOpacity = Math.min(0.65, Math.max(0.05, (config?.holoPower ?? 0.28) * 0.72));
    const specOpacity = Math.min(0.75, Math.max(0.06, (config?.specularIntensity ?? 0.2) * 1.35));
    const lipAlpha = Math.min(1, Math.max(0.12, config?.metalLip ?? 0.65));

    root.style.setProperty('--holo-opacity', holoOpacity.toFixed(3));
    root.style.setProperty('--spec-opacity', specOpacity.toFixed(3));
    root.style.setProperty('--metal-lip-alpha', lipAlpha.toFixed(3));

    // 若素材自有自然比例且未强行覆盖，自动探测对齐真实尺寸防止裁切
    let cancelled = false;
    const probe = new Image();
    probe.onload = () => {
      if (cancelled || !probe.naturalWidth || !probe.naturalHeight) return;
      const measured = Math.min(0.85, Math.max(0.45, probe.naturalWidth / probe.naturalHeight));
      root.style.setProperty('--pack-aspect', measured.toFixed(4));
      if (packRef.current) {
        stateVal.current.PW = packRef.current.offsetWidth || 300;
        stateVal.current.PH = packRef.current.offsetHeight || 435;
      }
    };
    probe.src = frontUrl;

    return () => {
      cancelled = true;
    };
  }, [
    pack?.id,
    pack?.frontCompositeAssetId,
    pack?.packFrontArtworkAssetId,
    pack?.packBaseAssetId,
    pack?.backCompositeAssetId,
    pack?.packBackArtworkAssetId,
    pack?.canvasWidth,
    pack?.canvasHeight,
    config?.holoPower,
    config?.specularIntensity,
    config?.metalLip,
  ]);
  const sceneRef = useRef<HTMLDivElement | null>(null);
  const packRef = useRef<HTMLDivElement | null>(null);
  const flapRef = useRef<HTMLDivElement | null>(null);
  const hitRef = useRef<HTMLButtonElement | null>(null);
  const groundRef = useRef<HTMLElement | null>(null);
  const flowRef = useRef<HTMLDivElement | null>(null);
  const raysRef = useRef<SVGSVGElement | null>(null);
  const fxCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const cardContainerRef = useRef<HTMLDivElement | null>(null);
  const stageElRef = useRef<HTMLElement | null>(null);
  const spotlightDimRef = useRef<HTMLDivElement | null>(null);
  const burstFlashRef = useRef<HTMLDivElement | null>(null);
  const burstRingRef = useRef<HTMLDivElement | null>(null);

  // 内部状态跟踪 Refs
  const stateRef = useRef<'enter' | 'idle' | 'open' | 'spread'>('enter');
  const stateVal = useRef({
    t: 0,
    last: performance.now(),
    openedAt: 0,
    blinkAt: 2.5,
    nudgeAt: 5,
    PW: 300,
    PH: 435,
    settleTimeout: null as any,
    wasDrag: false,
    viaKey: false,
    drag: null as any,
    fall: null as { y: number; v: number } | null,
    fly: null as {
      x: number;
      y: number;
      vx: number;
      vy: number;
      th: number;
      vth: number;
      ph: number;
      vph: number;
    } | null,
    pointer: { x: 0, y: 0, in: false },
    bits: [] as any[],
    jag: [] as number[][],
    lines: [] as any[],
    ribbons: [] as any[],
    stops: [] as SVGStopElement[],
    reach: 0,
    drained: false,
    Y0: 62.5,
    R0: 45,
    P: pose({ x: 0, y: 0, rx: 0, ry: 0, rz: 0 }, 0.7, 0.28),
    eye: pose({ x: 0, y: 0 }, 0.18, 0.3),
    tear: {
      p: new Spring(0, 0.1),
      th: new Spring(0, 0.28, 0.35),
      ph: new Spring(0, 0.3, 0.2),
      dir: 1,
      last: 0,
      vx: 0,
      roll: 1.0,
    },
    squeeze: new Spring(0, 0.3, 0.45),
    glow: new Spring(0, 0.5),
    cardPose: {
      x: new Spring(0, 0.55, 0.22),
      y: new Spring(0, 0.55, 0.22),
      z: new Spring(2, 0.55, 0.22),
      rx: new Spring(0, 0.55, 0.22),
      ry: new Spring(0, 0.55, 0.22),
      rz: new Spring(0, 0.55, 0.22),
      s: new Spring(0.86, 0.65, 0.18),
    },
    pliesData: [] as {
      el: HTMLDivElement;
      front: HTMLDivElement;
      foil: HTMLDivElement;
      lip: HTMLElement;
      shade: HTMLElement;
      under: HTMLElement;
      done: boolean;
    }[],
    rimsData: [] as { el: HTMLElement; s: number; top: number }[],
    bodySkins: [] as HTMLDivElement[],
    bodyLip: null as HTMLElement | null,
    rafId: null as number | null,
  });

  // 生成锯齿撕裂轨迹
  const place = (q: number[], bend: number) => {
    q[5] = bend;
    q[1] = clamp(q[2] + bend, Y_MIN, Y_MAX) + q[3];
  };

  const path = useCallback(() => {
    const s = stateVal.current;
    s.tear.roll = rand(0.65, 1.4);
    const slope = rand(-7.5, 7.5);
    const bow = rand(-3, 3);
    const freq = rand(1.5, 3.5);
    const ph = rand(0, 6.28);
    const wob = rand(0.3, 1.1);
    const y0 = rand(10.5, 14);
    let walk = 0;
    s.jag = Array.from({ length: N + 1 }, (_, i) => {
      const x = (i / N) * 100;
      const ss = x / 50 - 1;
      walk = clamp(
        walk + rand(-0.25, 0.25) + (Math.random() < 0.05 ? rand(-1.5, 1.5) : 0),
        -2.2,
        2.2
      );
      const q = [
        i && i < N ? x + rand(-0.3, 0.3) : x,
        0,
        y0 + slope * ss + bow * (1 - ss * ss) + wob * Math.sin(ss * freq * Math.PI + ph) + walk,
        rand(-0.42, 0.42) + (Math.random() < 0.14 ? rand(-1.2, 1.2) : 0),
        Math.random() < 0.12 ? rand(1.2, 2.1) : rand(0.35, 1.1),
        0,
      ];
      place(q, 0);
      return q;
    });
  }, []);

  const steer = useCallback((k: number) => {
    const s = stateVal.current;
    const d = s.tear.dir;
    const i0 = clamp(
      Math.round((d > 0 ? s.tear.p.x : 1 - s.tear.p.x) * N),
      0,
      N
    );
    for (let i = i0 + d; i >= 0 && i <= N; i += d) {
      place(s.jag[i], s.jag[i0][5] + (k * Math.abs(i - i0) * 100) / N);
    }
  }, []);

  const yAt = useCallback((x: number) => {
    const s = stateVal.current;
    if (!s.jag.length) return TEAR;
    const f = (clamp(x, 0, 100) / 100) * N;
    const i = Math.min(N - 1, Math.floor(f));
    return (
      s.jag[i][1] +
      (s.jag[i + 1][1] - s.jag[i][1]) * (f - i)
    );
  }, []);

  // 彩虹喷射粒子系统
  const sprout = useCallback(() => {
    const s = stateVal.current;
    if (!raysRef.current) return;
    const k0 = Math.floor(rand(0, 7));
    const u = s.PW / 100;
    s.Y0 = 62.5 + (((Y_MAX - TEAR) / 100) * s.PH) / u;
    s.R0 = CY - s.Y0;
    s.lines = Array.from({ length: NR + 1 }, (_, j) => {
      const ox = 3 + (94 * j) / NR;
      const x = 50 + ((ox - 50) * s.R0) / 45;
      const a = Math.atan2(x - 50, s.R0) + rand(-0.012, 0.012);
      return {
        ox,
        x,
        ux: Math.sin(a),
        uy: -Math.cos(a),
        ph: j * 0.35 + rand(-0.1, 0.1),
        r: Math.hypot(x - 50, s.R0),
      };
    });
    s.ribbons = Array.from({ length: NR }, (_, j) => {
      const r = (s.lines[j].r + s.lines[j + 1].r) / 2;
      const palette = raritySpecRef.current.bands;
      return {
        mx: (s.lines[j].ox + s.lines[j + 1].ox) / 2,
        gx: (s.lines[j].x + s.lines[j + 1].x) / 2,
        r,
        L: 0,
        c: palette[(j + k0) % palette.length],
        on: false,
        len: 0,
        g: new Spring(0, 0.4, 0.3),
      };
    });

    const raysEl = raysRef.current;
    raysEl.innerHTML = `<defs><radialGradient id="mote"><stop offset=".2" stop-color="#fff"/><stop offset=".45" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
      ${s.ribbons
        .map(
          (b, j) =>
            `<linearGradient id="b${j}" gradientUnits="userSpaceOnUse" x1="${b.gx.toFixed(
              2
            )}" y1="${s.Y0.toFixed(2)}" x2="${(
              b.gx -
              (s.lines[j].ux + s.lines[j + 1].ux) * 20
            ).toFixed(2)}" y2="${(
              s.Y0 -
              (s.lines[j].uy + s.lines[j + 1].uy) * 20
            ).toFixed(2)}"><stop stop-color="#fff"/><stop offset="1" stop-color="${
              b.c
            }"/></linearGradient>`
        )
        .join('')}
      <linearGradient id="fade" gradientUnits="userSpaceOnUse" x1="0" y1="${
        s.Y0
      }" x2="0" y2="${s.Y0 - SPAN}"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
      <mask id="fade-g"><rect x="-200" y="${
        s.Y0 - SPAN
      }" width="500" height="${SPAN}" fill="url(#fade)"/></mask>
      </defs><g mask="url(#fade-g)">${s.ribbons
        .map((_, j) => `<path fill="url(#b${j})"/>`)
        .join('')}</g>`;

    s.stops = Array.from(raysEl.querySelectorAll('#fade stop'));
    s.drained = false;
  }, []);

  const pour = useCallback(
    (dt: number) => {
      const s = stateVal.current;
      const ft = s.t;
      const xt =
        s.tear.dir > 0 ? s.tear.p.x * 100 : 100 - s.tear.p.x * 100;
      const sway = Math.sin(ft * 0.9) * 1.5;
      const go = stateRef.current === 'open' || stateRef.current === 'spread';
      const el = s.t - s.openedAt;
      const u = s.PW / 100;
      const a = (s.P.rz.x * Math.PI) / 180;
      const roof =
        60 +
        ((-window.innerHeight / 2 - s.P.y.x) / Math.cos(a) +
          s.PH * (0.5 - TEAR / 100)) /
          u;
      const soft = TIP;
      const full =
        ((s.Y0 + s.R0 - roof) * (s.ribbons[0]?.r || 45)) / s.R0 + soft + 20;
      const far = go
        ? s.reach +
          (full - s.reach) * (1 - (1 - Math.min(1, el / 0.5)) ** 2)
        : s.reach;
      const tail =
        s.R0 -
        5 +
        (go ? (full + 21 - s.R0) * clamp((el - 0.35) / 0.55, 0, 1) ** 2 : 0);
      const carry = go ? (45 * el * el) / (el + 0.25) : 0;

      for (const b of s.ribbons) {
        if (
          stateRef.current === 'idle' &&
          s.tear.p.x > 0 &&
          (s.tear.dir > 0 ? b.mx < xt : b.mx > xt)
        ) {
          b.on = true;
        }
        b.g.to = b.on ? 1 : 0;
        b.len = b.L * Math.max(0, b.g.x) + far - s.reach;
      }
      if (s.stops.length >= 4) {
        [tail - 16, tail, far - soft, far].forEach((o, i) =>
          s.stops[i]?.setAttribute(
            'offset',
            clamp(Math.min(o, far) / SPAN, 0, 1).toFixed(4)
          )
        );
      }
    },
    []
  );

  // 纸花碎屑物理系统
  const loadBits = useCallback(() => {
    const s = stateVal.current;
    const spec = raritySpecRef.current;
    const count = Math.max(40, Math.round(220 * spec.particleRatio));
    s.bits = [];
    for (let i = 0; i < count; i++) {
      s.bits.push({
        kind: i % 3,
        fill: [...spec.bands, '#fff'][i % (spec.bands.length + 1)],
      });
    }
  }, []);

  const burstBits = useCallback(() => {
    const s = stateVal.current;
    s.bits.forEach((b, i) => {
      const lx = rand(6, 94);
      const vt = 260 + 400 * Math.random() ** 1.5;
      Object.assign(b, {
        inside: true,
        lx,
        ly: yAt(lx) + rand(1, 16),
        lz: rand(4.6, 7),
        up: rand(900, 2600),
        a: ((lx - 50) / 50 + rand(-0.5, 0.5)) * clamp(window.innerWidth / 1000, 0.5, 1),
        sp: rand(500, 2700),
        r: rand(0, 360),
        spin: rand(-700, 700),
        c: 2600 / vt / vt,
        slip: rand(900, 2600),
        glide: Math.sign(lx - 50) * rand(-200, 900),
        sc: rand(0.9, 1.9),
        ph: rand(0, 6.28),
        age: i < 50 ? 0 : -rand(0, 0.22),
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        r0: 0,
      });
    });
  }, [yAt]);

  const onStage = useCallback(
    (lx: number, ly: number, lz: number) => {
      const s = stateVal.current;
      const R = Math.PI / 180;
      const cx = Math.cos(s.P.rx.x * R);
      const sx = Math.sin(s.P.rx.x * R);
      const cy = Math.cos(s.P.ry.x * R);
      const sy = Math.sin(s.P.ry.x * R);
      const cz = Math.cos(s.P.rz.x * R);
      const sz = Math.sin(s.P.rz.x * R);
      const x0 = ((lx - 50) / 100) * s.PW;
      const y0 = ((ly - 50) / 100) * s.PH;
      const x1 = x0 * cz - y0 * sz;
      const y1 = x0 * sz + y0 * cz;
      const x2 = x1 * cy + lz * sy;
      const z2 = -x1 * sy + lz * cy;
      return [
        x2 + s.P.x.x,
        y1 * cx - z2 * sx + s.P.y.x + (s.fall ? s.fall.y : 0),
        y1 * sx + z2 * cx,
      ];
    },
    []
  );

  // 1:1 精确多边形裁剪与翻折卷曲计算
  const clips = useCallback(
    (p: number) => {
      const s = stateVal.current;
      const d = s.tear.dir;
      const xt = d > 0 ? p * 100 : 100 - p * 100;
      const yt = yAt(xt);
      const tip = [xt, yt, 0, 0, 0];
      const torn = s.jag.filter(([x]) => (d > 0 ? x < xt : x > xt));
      const rest =
        d > 0
          ? [[xt, 0], [100, 0], [100, 100], [0, 100], ...torn, [xt, yt]]
          : [[0, 0], [xt, 0], [xt, yt], ...torn, [100, 100], [0, 100]];

      if (s.bodySkins[0]) s.bodySkins[0].style.clipPath = poly(rest);
      if (s.bodySkins[1]) s.bodySkins[1].style.clipPath = poly(mirror(rest));
      if (s.bodyLip)
        s.bodyLip.style.clipPath = poly(
          band(d > 0 ? [...torn, tip] : [tip, ...torn], 1)
        );

      for (const r of s.rimsData) {
        const side = r.s > 0 ? 100 : 0;
        if (d > 0 ? side <= xt : side >= xt) {
          r.el.style.top = `${Math.max(r.top, yAt(side) + 1.4).toFixed(2)}%`;
        }
      }

      if (flapRef.current) {
        flapRef.current.style.transformOrigin = `${xt}% ${yt}%`;
      }

      const w = 100 / K;
      const lap = 0.25;
      s.pliesData.forEach((ply, k) => {
        const lo = d > 0 ? k * w : Math.max(k * w, xt);
        const hi = d > 0 ? Math.min((k + 1) * w, xt) : (k + 1) * w;
        if (hi <= lo) {
          ply.el.hidden = true;
          return;
        }
        ply.el.hidden = false;
        if (ply.done) return;
        const L = d < 0 && lo === xt ? lo : Math.max(0, lo - lap);
        const R = d > 0 && hi === xt ? hi : Math.min(100, hi + lap);
        const span = [
          [L, yAt(L), 0, 0, 0.8],
          ...s.jag.filter((q) => q[0] > L && q[0] < R),
          [R, yAt(R), 0, 0, 0.8],
        ];
        const piece = [[L, 0], [R, 0], ...span.slice().reverse()];
        ply.front.style.clipPath = poly(piece);
        ply.foil.style.clipPath = poly(mirror(piece));
        ply.lip.style.clipPath = poly(band(span, -1));
        ply.done = d > 0 ? hi < xt || xt >= 100 : lo > xt || xt <= 0;
      });

      // 3D 卷曲翻折螺旋变换
      const k0 = clamp(
        Math.floor((d > 0 ? xt - 1e-6 : xt) / w),
        0,
        K - 1
      );
      const bend = (2.6 + 2.6 * p) * s.tear.roll;
      const jit = Math.min(1, Math.abs(s.tear.p.v) * 0.4) * 1.6;
      let m = '';
      let sum = 0;
      for (let n = 0, k = k0; k >= 0 && k < K; n++, k -= d) {
        const x = (
          ((n ? (d > 0 ? k + 1 : k) * w : xt) / 100) *
          s.PW
        ).toFixed(2);
        const a =
          d *
          (bend * (0.4 + 0.3 * n) +
            Math.sin(s.t * 16 + n * 0.9) * jit);
        const ply = s.pliesData[k];
        if (!ply) continue;
        sum += a;
        m += `translateX(${x}px) rotateY(${a.toFixed(
          2
        )}deg) rotateZ(${(d * 0.9 * n / 4).toFixed(2)}deg) translateX(-${x}px) `;
        ply.el.style.transform = m;
        ply.shade.style.opacity = Math.min(0.5, Math.abs(sum) / 200).toFixed(2);
        ply.under.style.opacity = Math.max(
          0,
          0.34 - Math.abs(sum) / 420
        ).toFixed(2);
      }
    },
    [yAt]
  );

  const startTear = useCallback(() => {
    const s = stateVal.current;
    if (packRef.current && !packRef.current.classList.contains('hurt')) {
      audioRef.current?.eep();
    }
    if (flapRef.current) flapRef.current.classList.add('on');
    if (packRef.current) {
      packRef.current.classList.remove('tug');
      packRef.current.classList.add('held', 'hurt');
    }
  }, []);

  const finishTear = useCallback((response: number) => {
    const s = stateVal.current;
    s.tear.p.set(response);
    s.tear.p.to = 1;
    s.tear.th.to = rand(14, 30);
    s.tear.ph.to = -rand(20, 44);
  }, []);

  // 撕开瞬间触发破袋、纸花与单卡升起
  const openPack = useCallback(() => {
    const s = stateVal.current;
    if (s.drag && hitRef.current && hitRef.current.hasPointerCapture(s.drag.id)) {
      try {
        hitRef.current.releasePointerCapture(s.drag.id);
      } catch {}
    }
    stateRef.current = 'open';
    s.openedAt = s.t;
    s.drag = null;
    s.tear.p.x = s.tear.p.to = 1;
    clips(1);

    // 卡片从裂口深处开始出场，初始状态与卡包姿态对齐（史诗/隐藏附加旋入初相）
    const spec = raritySpecRef.current;
    s.cardPose.x.x = s.cardPose.x.to = 0;
    s.cardPose.y.x = s.cardPose.y.to = 20;
    s.cardPose.z.x = s.cardPose.z.to = 2;
    s.cardPose.rx.x = s.cardPose.rx.to = 0;
    s.cardPose.ry.x = s.cardPose.ry.to = -spec.spinRevealDeg;
    s.cardPose.rz.x = s.cardPose.rz.to = 0;
    s.cardPose.s.x = s.cardPose.s.to = 0.86;
    s.cardPose.s.set(0.65, 0.18);

    if (hitRef.current) hitRef.current.disabled = true;

    // 品质级爆发闪烁与星环扩散
    if (burstFlashRef.current) {
      burstFlashRef.current.classList.remove('active');
      if (spec.burstFlashColor) {
        burstFlashRef.current.style.background = `radial-gradient(circle at 50% 44%, ${spec.burstFlashColor}, transparent 72%)`;
        void burstFlashRef.current.offsetWidth;
        burstFlashRef.current.classList.add('active');
      }
    }
    if (burstRingRef.current) {
      burstRingRef.current.classList.remove('active');
      if (spec.burstRingColor) {
        burstRingRef.current.style.borderColor = spec.burstRingColor;
        burstRingRef.current.style.boxShadow = `0 0 28px ${spec.burstRingColor}`;
        void burstRingRef.current.offsetWidth;
        burstRingRef.current.classList.add('active');
      }
    }
    if (spotlightDimRef.current) {
      spotlightDimRef.current.style.opacity =
        spec.id === 'secret' ? '0.55' : spec.id === 'epic' ? '0.25' : '0';
    }

    // 回弹与飞出
    s.fly = {
      x: 0,
      y: 0,
      vx: s.tear.dir * 240,
      vy: -1900,
      th: s.tear.th.x,
      vth: 520,
      ph: s.tear.ph.x,
      vph: -320,
    };
    s.P.y.v += 320;
    s.P.rz.v -= s.tear.dir * 40;

    burstBits();
    audioRef.current?.rip(0);
    audioRef.current?.pop(true);
    audioRef.current?.swirl(spec.audioBoost);
    audioRef.current?.rarityChord(spec.id);

    setIsStageTorn(true);
  }, [burstBits, clips]);

  // 新卡包飞入入场
  const enter = useCallback(() => {
    const s = stateVal.current;
    stateRef.current = 'enter';
    setIsStageTorn(false);

    // 1.0 系列统一使用“银箔 + 黑色手绘”卡包，重置时不再随机换色。
    const skinPair = SKINS[0];
    setCurrentSkinName(skinPair[0]);

    if (packRef.current) {
      const st = packRef.current.style;
      st.setProperty('--pack', skinPair[1]);
      generateLightSvg(st);
      packRef.current.style.visibility = '';
      packRef.current.classList.remove('held', 'hurt', 'tug');
    }
    if (flowRef.current) flowRef.current.style.visibility = '';
    if (groundRef.current) groundRef.current.style.opacity = '';

    path();

    for (const b of s.bodySkins) b.style.clipPath = '';
    if (s.bodyLip) s.bodyLip.style.clipPath = '';
    for (const ply of s.pliesData) {
      ply.el.hidden = true;
      ply.done = false;
      ply.el.style.transform = '';
    }
    for (const r of s.rimsData) {
      r.el.style.top = `${r.top}%`;
    }

    if (flapRef.current) {
      flapRef.current.className = 'flap';
      flapRef.current.style.transform = '';
    }
    if (raysRef.current) raysRef.current.style.cssText = '';
    if (sceneRef.current) sceneRef.current.classList.remove('flat');
    if (hitRef.current) hitRef.current.disabled = false;
    if (cardContainerRef.current) {
      cardContainerRef.current.style.visibility = 'hidden';
      cardContainerRef.current.style.opacity = '0';
      cardContainerRef.current.style.pointerEvents = 'none';
    }
    if (spotlightDimRef.current) spotlightDimRef.current.style.opacity = '0';
    if (burstFlashRef.current) burstFlashRef.current.classList.remove('active');
    if (burstRingRef.current) burstRingRef.current.classList.remove('active');
    if (stageElRef.current) stageElRef.current.style.transform = '';
    (s as any).anticipationPlayed = false;

    sprout();
    loadBits();
    audioRef.current?.arrive();

    s.fall = null;
    s.fly = null;
    s.drag = null;
    s.tear.last = 0;
    s.tear.dir = 1;

    s.last = performance.now();
    for (const spring of [
      s.tear.p,
      s.tear.th,
      s.tear.ph,
      s.squeeze,
      s.glow,
      ...Object.values(s.P),
      ...Object.values(s.cardPose),
    ]) {
      spring.x = spring.to = spring.v = 0;
    }
    for (const spring of Object.values(s.P)) spring.set(0.7, 0.28);
    s.cardPose.s.x = s.cardPose.s.to = 0.86;
    s.cardPose.s.set(0.65, 0.18);

    s.P.x.x = 260;
    s.P.y.x = -50;
    s.P.ry.x = -200;
    s.P.rz.x = 16;

    clearTimeout(s.settleTimeout);
    s.settleTimeout = setTimeout(() => {
      stateRef.current = 'idle';
    }, 950);
  }, [loadBits, path, sprout]);

  // 手势交互处理
  const letGo = useCallback(
    (e?: any) => {
      const s = stateVal.current;
      if (!s.drag || (e && e.pointerId !== undefined && e.pointerId !== s.drag.id))
        return;
      const wasDrag = s.drag.moved;
      s.drag = null;
      if (!wasDrag || stateRef.current !== 'idle') return;

      if (s.tear.p.to > 0.55) {
        return finishTear(0.18);
      }

      if (packRef.current?.classList.contains('hurt')) {
        audioRef.current?.phew();
      } else {
        audioRef.current?.boing();
      }

      if (packRef.current) {
        packRef.current.classList.remove('held', 'hurt', 'tug');
      }
      s.tear.th.to = 3 + s.tear.p.to * 10;
      s.tear.ph.to = -s.tear.p.to * 14;
    },
    [finishTear]
  );

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>) => {
      audioRef.current?.wake();
      const s = stateVal.current;
      s.viaKey = false;
      if (e.button || s.drag) return;
      if (stateRef.current === 'enter') {
        clearTimeout(s.settleTimeout);
        stateRef.current = 'idle';
        s.squeeze.v -= 6;
        for (const sp of Object.values(s.P)) sp.set(0.28, 0.25);
      }
      if (stateRef.current !== 'idle') return;

      hitRef.current?.setPointerCapture(e.pointerId);
      audioRef.current?.grab();
      s.drag = {
        id: e.pointerId,
        x0: e.clientX,
        y0: e.clientY,
        p0: s.tear.p.to,
        moved: false,
        lx: e.clientX,
        lt: e.timeStamp,
        dy: 0,
        k: 0,
      };
    },
    []
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>) => {
      const s = stateVal.current;
      if (e.pointerId !== s.drag?.id || stateRef.current !== 'idle') return;
      const dx = e.clientX - s.drag.x0;
      let dy = e.clientY - s.drag.y0;

      if (!s.drag.moved) {
        if (Math.hypot(dx, dy) < 6) return;
        s.drag.moved = true;
        s.tear.p.set(0.1);
        packRef.current?.classList.add('tug');
      }

      if (s.tear.p.to === 0) {
        s.drag.dy = dy;
        if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(dy) * 0.5) return;
        s.tear.dir = dx < 0 ? -1 : 1;
        s.drag.y0 = e.clientY;
        dy = 0;
      }

      startTear();
      s.tear.p.to = clamp(
        s.drag.p0 +
          (s.drag.p0 ? Math.abs(dx) : dx * s.tear.dir) / (s.PW * 0.85),
        s.tear.p.to,
        1
      );
      s.tear.th.to =
        6 + s.tear.p.to * 14 + clamp(-dy * 0.16, -6, 22);
      s.tear.ph.to =
        -(8 + s.tear.p.to * 22) - clamp(-dy * 0.2, 0, 24);
      s.tear.vx =
        ((e.clientX - s.drag.lx) / Math.max(8, e.timeStamp - s.drag.lt)) *
        1000;
      s.drag.lx = e.clientX;
      s.drag.lt = e.timeStamp;

      s.drag.k =
        (s.drag.k || 0) +
        (clamp(dy / Math.max(60, Math.abs(dx)), -0.7, 0.7) *
          (s.PW / s.PH) -
          (s.drag.k || 0)) *
          0.3;
      steer(s.drag.k);
    },
    [startTear, steer]
  );

  const handleClick = useCallback(
    (e: React.MouseEvent<HTMLButtonElement>) => {
      const s = stateVal.current;
      if (s.wasDrag && e.detail) {
        s.wasDrag = false;
        return;
      }
      if (stateRef.current !== 'idle') return;
      if (!s.tear.p.to) {
        s.tear.dir = Math.random() < 0.5 ? -1 : 1;
      }
      startTear();
      finishTear(s.tear.p.to ? 0.18 : 0.55);
    },
    [finishTear, startTear]
  );

  // 一键演示撕开演出
  const handleDemo = useCallback(() => {
    audioRef.current?.wake();
    const s = stateVal.current;
    if (stateRef.current === 'enter') {
      clearTimeout(s.settleTimeout);
      stateRef.current = 'idle';
    }
    if (stateRef.current !== 'idle') return;
    s.tear.dir = 1;
    startTear();
    finishTear(0.24);
  }, [finishTear, startTear]);

  // 一键重置卡包
  const handleReset = useCallback(() => {
    presentedNotifiedRef.current = false;
    audioRef.current?.wake();
    enter();
    onPackReset?.();
  }, [enter, onPackReset]);

  // 静音控制
  const handleToggleMute = useCallback(() => {
    if (!audioRef.current) return false;
    const next = audioRef.current.toggleMute();
    setIsMuted(next);
    return next;
  }, []);

  // 向外部连贯剧场暴露动作句柄（一键撕包 / 重播 / 静音）
  useEffect(() => {
    onStageActionsReady?.({
      triggerDemo: handleDemo,
      resetPack: handleReset,
      toggleMute: handleToggleMute,
    });
  }, [handleDemo, handleReset, handleToggleMute, onStageActionsReady]);

  // DOM 节点构建与初始化
  useEffect(() => {
    const s = stateVal.current;
    const packEl = packRef.current;
    const flapEl = flapRef.current;
    if (!packEl || !flapEl) return;

    s.bodySkins = Array.from(packEl.querySelectorAll(':scope > .skin'));
    s.bodyLip = packEl.querySelector('.lips .lip');

    // 1. 构建 18 层 3D 侧边圆角枕形结构 (.rim)
    s.rimsData = [];
    for (const sideSign of [-1, 1]) {
      for (const deg of [80, 60, 40, 20, 0, -20, -40, -60, -80]) {
        const a = (deg * Math.PI) / 180;
        const back = (1 - Math.sin(a)) / 2;
        const o = 4;
        const b = 5 * Math.cos(a);
        const el = document.createElement('i');
        const edge = Array.from({ length: 13 }, (_, i) => [
          ((o + b * Math.sin((Math.PI * i) / 12) ** 0.8) / (o + b)) * 100,
          (i / 12) * 100,
        ]);
        const shape = [[0, 0], ...edge, [0, 100]];
        const tone =
          sideSign > 0
            ? `#000 ${(10 + back * 40).toFixed(0)}%`
            : `#fff ${(45 * (1 - back)).toFixed(0)}%`;
        el.className = 'rim';
        el.style.cssText =
          `${sideSign > 0 ? 'left' : 'right'}:calc(50% + var(--pw)*.476 - ${o}px);width:${(
            o + b
          ).toFixed(2)}px;top:${(11.5 + back * 13).toFixed(2)}%;bottom:${(
            11.5 +
            back * 13
          ).toFixed(2)}%;` +
          `transform:translateZ(calc(var(--d)*${(Math.sin(a) / 2).toFixed(
            3
          )}));clip-path:${poly(
            sideSign > 0 ? shape : mirror(shape)
          )};background:color-mix(in srgb,var(--pack),${tone})`;
        packEl.insertBefore(el, flapEl);
        s.rimsData.push({ el, s: sideSign, top: 11.5 + back * 13 });
      }
    }

    // 2. 构建 12 段撕裂卷折多层薄片 (.ply)
    flapEl.innerHTML = '';
    s.pliesData = Array.from({ length: K }, () => {
      const el = document.createElement('div');
      el.className = 'ply';
      el.hidden = true;
      el.innerHTML =
        '<div class="skin front"><span class="tag">Tear here ⟶</span><i class="lip"></i><i class="tone"></i></div><div class="skin foil"><i class="foil-coat"></i><i class="tone"></i></div>';
      flapEl.appendChild(el);
      const [front, foil] = Array.from(el.children) as [
        HTMLDivElement,
        HTMLDivElement
      ];
      return {
        el,
        front,
        foil,
        lip: front.querySelector('.lip') as HTMLElement,
        shade: front.querySelector('.tone') as HTMLElement,
        under: foil.querySelector('.tone') as HTMLElement,
        done: false,
      };
    });

    // 测量视口与卡包尺寸
    const measure = () => {
      s.PW = packEl.offsetWidth || 300;
      s.PH = packEl.offsetHeight || 435;
      if (fxCanvasRef.current && stageRootRef.current) {
        const d = Math.min(2, window.devicePixelRatio || 1);
        const rect = stageRootRef.current.getBoundingClientRect();
        fxCanvasRef.current.width = rect.width * d;
        fxCanvasRef.current.height = rect.height * d;
      }
    };
    measure();
    window.addEventListener('resize', measure);

    enter();

    return () => {
      window.removeEventListener('resize', measure);
      clearTimeout(s.settleTimeout);
    };
  }, [enter]);

  // 主物理与渲染循环 (60FPS requestAnimationFrame)
  useEffect(() => {
    const s = stateVal.current;
    const fxCanvas = fxCanvasRef.current;
    const fxc = fxCanvas?.getContext('2d');

    const bitPath0 = new Path2D();
    bitPath0.arc(0, 0, 4.5, 0, 7);
    const bitPath1 = new Path2D();
    bitPath1.roundRect(-3.5, -6, 7, 12, 2);
    const bitPath2 = new Path2D(
      'M0-6 1.3-1.3 6 0 1.3 1.3 0 6-1.3 1.3-6 0-1.3-1.3Z'
    );
    const BIT_PATHS = [bitPath0, bitPath1, bitPath2];

    const frame = (now: number) => {
      (window as any).__STAGE_FRAME_COUNT = ((window as any).__STAGE_FRAME_COUNT || 0) + 1;
      try {
        const rawDt = (now - s.last) / 1000;
        s.last = now;
        if (rawDt <= 0.0001) {
          s.rafId = requestAnimationFrame(frame);
          return;
        }
        const dt = Math.min(0.05, rawDt);
        s.t += dt;

      const held = packRef.current?.classList.contains('held') || false;
      const tug =
        s.drag?.moved && !s.tear.p.to
          ? Math.sign(s.drag.dy) *
            170 *
            (1 - 1 / (1 + Math.abs(s.drag.dy) / 170))
          : 0;
      s.squeeze.to = tug
        ? -Math.abs(tug) / 90
        : held && stateRef.current === 'idle'
        ? 1
        : 0;

      // 待机与手势跟随
      if (stateRef.current === 'enter' || stateRef.current === 'idle') {
        const hold = s.drag?.moved ? 0.25 : 1;
        const nx = s.pointer.in ? clamp(s.pointer.x / window.innerWidth * 2 - 1, -1, 1) : 0;
        const ny = s.pointer.in ? clamp(s.pointer.y / window.innerHeight * 2 - 1, -1, 1) : 0;
        s.P.y.to = Math.sin(s.t * 1.4) * 7 + tug;
        const tiltFactor =
          configRef.current?.tiltSensitivity != null
            ? clamp(configRef.current.tiltSensitivity / 0.045, 0.25, 2.2)
            : 1;
        s.P.ry.to = nx * 22 * hold * tiltFactor;
        s.P.rx.to = -ny * 16 * hold * tiltFactor - s.squeeze.x * 6;
        s.P.rz.to =
          Math.sin(s.t * 0.9) * 1.6 -
          (held && s.tear.p.x > 0 ? s.tear.dir * s.tear.p.x * 3 : 0);

        if (
          stateRef.current === 'idle' &&
          !s.drag &&
          s.tear.p.to < 1 &&
          s.t > s.nudgeAt
        ) {
          s.P.rz.v += (Math.random() < 0.5 ? -1 : 1) * 70;
          if (s.tear.p.to) s.tear.th.v += 120;
          s.nudgeAt = s.t + rand(4, 7);
        }
      }

      // 眼球眨动与光标注视
      if (s.t > s.blinkAt) {
        s.blinkAt = s.t + rand(2.2, 5.5);
        if (!packRef.current?.classList.contains('held')) {
          const eyes = packRef.current?.querySelectorAll('.eye');
          if (eyes) {
            for (const eyeEl of Array.from(eyes)) {
              eyeEl.animate(
                [{ scale: '1 1' }, { scale: '1 .08' }, { scale: '1 1' }],
                {
                  duration: 170,
                  iterations: 1,
                  easing: 'cubic-bezier(.77,0,.175,1)',
                }
              );
            }
          }
        }
      }

      // 物理弹簧步进
      const springs = [
        ...Object.values(s.P),
        ...Object.values(s.eye),
        s.tear.p,
        s.tear.th,
        s.tear.ph,
        s.squeeze,
        s.glow,
        ...s.ribbons.map((b) => b.g),
        ...Object.values(s.cardPose),
      ];
      const n = Math.max(1, Math.ceil(dt * 240));
      const h = dt / n;
      for (let i = 0; i < n; i++) {
        for (const sp of springs) sp.step(h);
      }

      // 撕裂推进中
      if (stateRef.current === 'idle' && s.tear.p.x > 0) {
        const p = Math.min(1, s.tear.p.x);
        const dp = p - s.tear.last;
        s.tear.last = p;
        audioRef.current?.rip(
          dp > 0 ? (dp / Math.max(dt, 0.004) / 4) ** 0.6 : 0
        );

        if (dp > 0) {
          const shakeGain = raritySpecRef.current.tearingShake;
          s.P.rz.v += rand(-1, 1) * Math.min(dp, 0.02) * 900 * shakeGain;
          s.P.y.v += dp * 420 * shakeGain;
          s.tear.th.v += dp * 300;
          s.squeeze.v += dp * 20;
        }

        // 史诗 / 隐藏撕至 45% 时触发“暗场聚光 + 低鸣预兆”
        const spec = raritySpecRef.current;
        if (p >= 0.45 && !(s as any).anticipationPlayed) {
          (s as any).anticipationPlayed = true;
          audioRef.current?.anticipation(spec.id);
        }
        if (spotlightDimRef.current && spec.spotlightDimOpacity > 0) {
          const dimProgress = clamp((p - 0.25) / 0.55, 0, 1);
          spotlightDimRef.current.style.opacity = (
            spec.spotlightDimOpacity * dimProgress
          ).toFixed(3);
        }

        if (dp > 0 || Math.abs(s.tear.p.v) > 0.001) clips(p);

        const draft = s.drag
          ? 0
          : Math.sin(s.t * 5.3) + Math.sin(s.t * 8.7) * 0.5;
        if (flapRef.current) {
          flapRef.current.style.transform = `rotateZ(${
            (s.tear.th.x + draft) * s.tear.dir
          }deg) rotateX(${s.tear.ph.x + draft * 1.5}deg)`;
        }

        if (p > 0.985 && s.tear.p.to >= 1) {
          openPack();
        }
      }

      // 彩虹光芒喷射（依品质渗光阈值触发）
      const leakThresh = raritySpecRef.current.leakThreshold;
      s.glow.to =
        (stateRef.current === 'idle' && s.tear.p.x > leakThresh) ||
        stateRef.current === 'open' ||
        stateRef.current === 'spread'
          ? 1
          : 0;
      if (raysRef.current && (s.glow.x > 0.003 || s.glow.to)) {
        raysRef.current.style.opacity = s.glow.x.toFixed(3);
        pour(dt);
      }

      // 破袋微震屏反馈（仅史诗/隐藏/稀有破袋后 0.28s 内生效）
      if (stageElRef.current) {
        const shakePx = raritySpecRef.current.screenShakePx;
        if (stateRef.current === 'open' && shakePx > 0) {
          const el = s.t - s.openedAt;
          if (el < 0.28) {
            const decay = 1 - el / 0.28;
            const sx = (Math.sin(s.t * 95) * shakePx * decay).toFixed(2);
            const sy = (Math.cos(s.t * 110) * shakePx * 0.7 * decay).toFixed(2);
            stageElRef.current.style.transform = `translate3d(${sx}px,${sy}px,0)`;
          } else {
            stageElRef.current.style.transform = '';
          }
        } else {
          stageElRef.current.style.transform = '';
        }
      }

      // 撕落顶条抛飞弹道
      if (s.fly && flapRef.current) {
        s.fly.vy += 2600 * dt;
        s.fly.x += s.fly.vx * dt;
        s.fly.y += s.fly.vy * dt;
        s.fly.th += s.fly.vth * dt;
        s.fly.ph += s.fly.vph * dt;
        flapRef.current.style.transform = `translate3d(${s.fly.x.toFixed(
          1
        )}px,${s.fly.y.toFixed(1)}px,0) rotateZ(${(
          s.fly.th * s.tear.dir
        ).toFixed(1)}deg) rotateX(${s.fly.ph.toFixed(1)}deg)`;
        if (s.t - s.openedAt > 1.6) {
          s.fly = null;
          flapRef.current.className = 'flap';
        }
      }

      // 卡包下沉坠落重力加速度
      if (
        stateRef.current === 'open' &&
        !s.fall &&
        s.t - s.openedAt > 0.02
      ) {
        s.fall = { y: 0, v: (1500 * s.PH) / 420 };
      }
      if (s.fall && s.fall.y < window.innerHeight + 220) {
        s.fall.v += 2800 * dt;
        s.fall.y += s.fall.v * dt;
        s.P.rz.to = s.tear.dir * 9;
      }

      // 卡包主体矩阵更新（落出视口后自动隐藏，释放 CSS 3D 合成开销）
      if (packRef.current && packRef.current.style.visibility !== 'hidden') {
        const fy = s.fall ? s.fall.y : 0;
        if (s.fall && fy >= window.innerHeight + 180) {
          packRef.current.style.visibility = 'hidden';
          if (flowRef.current) flowRef.current.style.visibility = 'hidden';
          if (groundRef.current) groundRef.current.style.opacity = '0';
        } else {
          packRef.current.style.transform = `translate3d(${s.P.x.x.toFixed(
            2
          )}px,${(s.P.y.x + fy).toFixed(2)}px,0) rotateX(${s.P.rx.x.toFixed(
            2
          )}deg) rotateY(${s.P.ry.x.toFixed(2)}deg) rotateZ(${s.P.rz.x.toFixed(
            2
          )}deg) scale3d(${1 - s.squeeze.x * 0.02},${1 + s.squeeze.x * 0.03},1)`;

          if (groundRef.current) {
            const depth = Math.max(0, 1 - fy / 400);
            groundRef.current.style.transform = `translate3d(${s.P.x.x.toFixed(
              2
            )}px,${(236 + fy * 0.2).toFixed(2)}px,0) scale(${(
              0.98 * depth
            ).toFixed(3)})`;
            groundRef.current.style.opacity = depth.toFixed(3);
          }

          if (flowRef.current) {
            flowRef.current.style.transform = `translate3d(${s.P.x.x.toFixed(
              2
            )}px,${(s.P.y.x + fy * 0.8).toFixed(2)}px,0) rotateX(${s.P.rx.x.toFixed(
              2
            )}deg) rotateY(${s.P.ry.x.toFixed(2)}deg) rotateZ(${s.P.rz.x.toFixed(
              2
            )}deg)`;
          }
        }
      }

      // 单张卡片运动物理（破袋丝滑升起并放大至 >= 卡包尺寸）
      if (cardContainerRef.current) {
        const cardEl = cardContainerRef.current;
        if (stateRef.current === 'open' || stateRef.current === 'spread') {
          const el = s.t - s.openedAt;
          const nx = s.pointer.in ? clamp(s.pointer.x / window.innerWidth * 2 - 1, -1, 1) : 0;
          const ny = s.pointer.in ? clamp(s.pointer.y / window.innerHeight * 2 - 1, -1, 1) : 0;

          // 仅做平滑单段弹起与等比放大，避免中段重复重置弹簧刚度引起视觉顿挫
          const holdSec = Math.min(0.24, raritySpecRef.current.revealHoldSec);
          if (el < holdSec) {
            s.cardPose.x.to = 0;
            s.cardPose.y.to = -s.PH * 0.08;
            s.cardPose.z.to = 12;
            s.cardPose.s.to = 0.9;
            s.cardPose.rx.to = 0;
            s.cardPose.ry.to = 0;
            s.cardPose.rz.to = 0;
          } else {
            // 卡片最终宽度为 --pw * 1.12（明确略大于卡包，占据主视口焦点），同时留出底部按钮空间
            s.cardPose.s.to = seamlessShowcase ? 1.12 : 1.16;
            s.cardPose.x.to = 0;
            s.cardPose.y.to = seamlessShowcase ? -32 : -10;
            s.cardPose.z.to = 40;
            // 连贯剧场中让 TcgHoloCard 自身处理精细 3D 倾角，避免双重叠加旋转抖动
            s.cardPose.rx.to = seamlessShowcase ? -ny * 4 : -ny * 14;
            s.cardPose.ry.to = seamlessShowcase ? nx * 5 : nx * 18;
            s.cardPose.rz.to = 0;
            if (spotlightDimRef.current && stateRef.current === 'spread') {
              spotlightDimRef.current.style.opacity = '0';
            }
          }

          cardEl.style.visibility = 'visible';
          cardEl.style.pointerEvents = 'auto';
          cardEl.style.opacity = '1';

          // 等卡片弹起平滑趋稳后再通知外层浮现「解封卡片」按钮，杜绝弹起中段被 React 重绘打断
          if (el > holdSec + 0.52 && !presentedNotifiedRef.current) {
            presentedNotifiedRef.current = true;
            onCardPresentedRef.current?.();
          }

          if (el > 1.1 && stateRef.current === 'open') {
            stateRef.current = 'spread';
          }
        } else {
          // 未拆封 / 待机晃动：彻底隐藏卡片，严防任何 3D 穿模或露底穿帮
          cardEl.style.visibility = 'hidden';
          cardEl.style.pointerEvents = 'none';
          cardEl.style.opacity = '0';
          s.cardPose.x.to = s.P.x.x;
          s.cardPose.y.to = s.P.y.x;
          s.cardPose.z.to = -30;
          s.cardPose.rx.to = s.P.rx.x;
          s.cardPose.ry.to = s.P.ry.x;
          s.cardPose.rz.to = s.P.rz.x;
          s.cardPose.s.to = 0.86;
        }

        cardEl.style.transform = `translate3d(${s.cardPose.x.x.toFixed(
          2
        )}px,${s.cardPose.y.x.toFixed(2)}px,${s.cardPose.z.x.toFixed(
          2
        )}px) rotateX(${s.cardPose.rx.x.toFixed(
          2
        )}deg) rotateY(${s.cardPose.ry.x.toFixed(
          2
        )}deg) rotateZ(${s.cardPose.rz.x.toFixed(
          2
        )}deg) scale(${s.cardPose.s.x.toFixed(3)})`;
      }

      // 纸花全息碎屑粒子 Canvas 渲染（仅存在粒子时绘制，避免每帧 getBoundingClientRect 触发同步重排）
      if (fxCanvas && fxc) {
        if (s.bits.length > 0) {
          const w = fxCanvas.clientWidth || window.innerWidth;
          const h = fxCanvas.clientHeight || window.innerHeight;
          const d = fxCanvas.width / (w || 1);
          const ox = w / 2;
          const oy = h * 0.4;
          const R = Math.PI / 180;

          fxc.setTransform(1, 0, 0, 1, 0, 0);
          fxc.clearRect(0, 0, fxCanvas.width, fxCanvas.height);

          s.bits = s.bits.filter((b) => {
            if (b.age === undefined || (b.age += dt) < 0) return true;
            if (b.inside) {
              b.ly -= (b.up * dt) / s.PH * 100;
              b.r += b.spin * dt;
              if (b.ly > yAt(b.lx)) return true;
              [b.x, b.y, b.z] = onStage(b.lx, b.ly, b.lz);
              b.inside = false;
              b.age = 0;
              b.r0 = b.r;
              b.vx = Math.sin(b.a) * b.sp;
              b.vy = -Math.cos(b.a) * b.sp;
              b.vz = rand(0, 160);
            }
            b.z += b.vz * dt;
            b.vy += 2600 * raritySpecRef.current.particleGravityScale * dt;
            b.vx += (Math.sin(b.ph) * b.slip + b.glide) * dt;

            const v = Math.hypot(b.vx, b.vy);
            const f =
              1 /
              (1 +
                b.c *
                  Math.min(1, 0.06 + b.age / 0.45) *
                  v *
                  dt);
            const turn = 0.35 + v / 800;
            b.vx *= f;
            b.vy *= f;
            b.x += b.vx * dt;
            b.y += b.vy * dt;
            b.r += b.spin * turn * dt;
            b.ph += 7 * turn * dt;

            if (b.y >= h / 2 + 100) return false;

            const p = 1400 / (1400 - b.z);
            const k = d * p * b.sc;
            const cr = Math.cos(b.r * R);
            const sr = Math.sin(b.r * R);
            const cq = Math.cos((b.r - b.r0) * 0.7 * R);
            fxc.setTransform(
              k * cr,
              k * sr,
              -k * sr * cq,
              k * cr * cq,
              (ox + b.x * p) * d,
              (oy + b.y * p) * d
            );
            fxc.fillStyle = b.fill;
            fxc.fill(BIT_PATHS[b.kind]);
            return true;
          });
          if (s.bits.length === 0) {
            fxc.setTransform(1, 0, 0, 1, 0, 0);
            fxc.clearRect(0, 0, fxCanvas.width, fxCanvas.height);
          }
        }
      }

      } catch (err) {
        console.error('[DigitalPackStage Frame Error]:', err);
      }
      s.rafId = requestAnimationFrame(frame);
    };

    s.rafId = requestAnimationFrame(frame);
    return () => {
      if (s.rafId) cancelAnimationFrame(s.rafId);
    };
  }, []);

  // 全局指针跟踪
  useEffect(() => {
    const handleMove = (e: PointerEvent) => {
      stateVal.current.pointer.x = e.clientX;
      stateVal.current.pointer.y = e.clientY;
      stateVal.current.pointer.in = true;
    };
    const handleUp = (e: PointerEvent) => {
      letGo(e);
    };
    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);

    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
    };
  }, [letGo]);

  return (
    <div
      ref={stageRootRef}
      className={`pack-stage-root ${currentSkinName === 'Holo Silver' ? 'holo-silver' : ''} ${className}`}
      role="region"
      aria-label="全息撕裂卡包舞台"
    >
      {/* 顶部控制栏（连贯成品剧场模式下隐藏调试工具条，由外层统一极简顶栏接管） */}
      {!seamlessShowcase && (
      <div className="pack-stage-hud" role="toolbar">
        <div className="pack-hud-status">
          <span className="dot" />
          <span>{isStageTorn ? '已拆开 · 单卡展示' : '未拆封 · 顶端划开'}</span>
        </div>

        <div className="pack-rarity-pills" title="切换预览 4 档开包品质特效">
          {(['common', 'rare', 'epic', 'secret'] as PackRarityTier[]).map((t) => (
            <button
              key={t}
              type="button"
              data-tier={t}
              className={`pack-rarity-pill ${activeRarity === t ? 'active' : ''}`}
              onClick={() => {
                setPreviewRarity(t);
                raritySpecRef.current = PACK_RARITY_PRESETS[t];
                enter();
              }}
            >
              {PACK_RARITY_PRESETS[t].shortLabel}
            </button>
          ))}
        </div>

        <button
          type="button"
          className="pack-hud-btn pack-hud-btn--primary"
          onClick={handleDemo}
          title="自动演示撕开卡包全套演出"
        >
          <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
            <path d="M8 5v14l11-7z" />
          </svg>
          <span>演示</span>
        </button>

        <button
          type="button"
          className="pack-hud-btn"
          onClick={handleReset}
          title="重新装入一包未开封卡包"
        >
          <svg
            width="12"
            height="12"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
            <path d="M3 3v5h5" />
          </svg>
          <span>重置</span>
        </button>

        <button
          type="button"
          className="pack-hud-btn pack-hud-btn--icon"
          onClick={handleToggleMute}
          aria-pressed={isMuted}
          title={isMuted ? '开启程序化音效' : '静音'}
        >
          {isMuted ? (
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M11 5L6 9H2v6h4l5 4V5z" />
              <line x1="23" y1="9" x2="17" y2="15" />
              <line x1="17" y1="9" x2="23" y2="15" />
            </svg>
          ) : (
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M11 5L6 9H2v6h4l5 4V5z" />
              <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
              <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
            </svg>
          )}
        </button>
      </div>
      )}

      {/* 3D 舞台 */}
      <main ref={stageElRef} className="stage">
        <div ref={spotlightDimRef} className="stage-spotlight-dim" aria-hidden="true" />
        <div ref={burstRingRef} className="stage-burst-ring" aria-hidden="true" />
        <div ref={burstFlashRef} className="stage-burst-flash" aria-hidden="true" />
        <i ref={groundRef} className="ground" />

        <div ref={sceneRef} className="scene">
          {/* 彩虹流光 */}
          <div ref={flowRef} className="flow" aria-hidden="true">
            <svg ref={raysRef} className="rays" viewBox="0 0 100 76" />
          </div>

          {/* 3D 卡包外皮结构 */}
          <div ref={packRef} className="pack" id="pack">
            {/* 银箔卡包专用投影：不参与 3D 变换，仅垫在卡包后方 */}
            <i className="holo-shadow" aria-hidden="true" />
            {/* 正面皮层 */}
            <div className="skin front">
              <span className="tag">Tear here ⟶</span>
              <span className="lips">
                <i className="lip" />
              </span>
              <b className="mark">{pack?.title || 'LIFE PACK'}</b>
              <span className="series">{currentSkinName}</span>
              <div className="orb">
                <img
                  className="shade"
                  src={ART_SPARKLE.body}
                  alt=""
                />
                <img
                  className="body"
                  src={ART_SPARKLE.body}
                  alt=""
                />
                {ART_SPARKLE.eyes.map((e, idx) => (
                  <i key={idx} className="eye" style={boxStyle(e)}>
                    <img className="pupil" src={e[3] as string} alt="" />
                  </i>
                ))}
                <img
                  className="smile"
                  style={boxStyle(ART_SPARKLE.mouth)}
                  src={ART_SPARKLE.mouth[3] as string}
                  alt=""
                />
                <img
                  className="ouch"
                  style={boxStyle(ART_SPARKLE.ouch)}
                  src={ART_SPARKLE.ouch[3] as string}
                  alt=""
                />
                <img
                  className="drip"
                  style={boxStyle(ART_SPARKLE.sweat)}
                  src={ART_SPARKLE.sweat[3] as string}
                  alt=""
                />
              </div>
              <span className="foot l">RANDOM EVENT</span>
              <span className="foot r">★ RARE</span>
            </div>

            {/* 背面皮层 */}
            <div className="skin back">
              <i className="fin" />
              <b className="mark sm">{pack?.title || 'LIFE PACK'}</b>
              <p className="blurb">
                {pack?.description ||
                  'Collect rare moments in life and craft holographic memories.'}
              </p>
              <i className="code" />
            </div>

            {/* 卷曲撕裂条 (.flap) */}
            <div ref={flapRef} className="flap" />

            {/* 手势感应热区 */}
            <button
              ref={hitRef}
              className="hit"
              type="button"
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onClick={handleClick}
              aria-label="按住并向右滑动撕开卡包"
            />
          </div>

          {/* 唯一单张卡片：使用当前项目模板库的 TcgHoloCard（连贯模式下保持常驻不重挂载） */}
          <div
            ref={cardContainerRef}
            className="holo-stage-card"
            onClick={() => {
              if (!seamlessShowcase && singleCard && isStageTorn) {
                onOpenCard?.(singleCard);
              }
            }}
          >
            {singleCard && tcgAssets ? (
              <div
                style={{
                  width: '100%',
                  height: '100%',
                  transformStyle: 'preserve-3d',
                }}
              >
                <TcgHoloCard
                  assets={tcgAssets}
                  initialParameters={tcgParams}
                  onCardReady={(h) => {
                    cardHandleRef.current = h;
                    onCardReady?.(h);
                  }}
                  onUnseal={onCardUnseal}
                  onUnsealComplete={onCardUnsealComplete}
                />
              </div>
            ) : null}
          </div>
        </div>

        {/* 纸花粒子画布 */}
        <canvas ref={fxCanvasRef} className="fx" />
      </main>
    </div>
  );
};
