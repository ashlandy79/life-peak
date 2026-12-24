import React, { useEffect, useRef } from 'react';
import { View, StyleSheet, Platform, Pressable } from 'react-native';
import Svg, { Defs, RadialGradient, Stop, Path, Circle, LinearGradient } from 'react-native-svg';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSequence,
  withTiming,
  withSpring,
  Easing,
} from 'react-native-reanimated';

/**
 * 1:1 移植素材库/Airbnb 实时 3D 高度场 24K 鎏金火漆印章引擎（图 2）：
 * - 0.00–0.28s：融化液态金珠膨胀
 * - 0.25–0.44s：印模压平为光滑金腊圆盘
 * - 0.40–0.72s：6 瓣波浪火漆边翻卷成型 + 中心图腾深度压印浮雕
 * - 0.65–1.45s：对角金属光泽冷却扫光
 * - 支持挂载到卡背左下角实时渲染与点击重演，以及静态导出 PNG DataURL 贴合至 WebGL 卡背贴图。
 */

const SEAL_RES = 200; // 200x200 既保持高精浮雕又能在移动端 60fps 丝滑渲染
const SEAL_TOTAL = SEAL_RES * SEAL_RES;
const WORLD_RANGE = 1.36;

interface PrecomputedSealFields {
  radialArr: Float32Array;
  waxRadiusArr: Float32Array;
  emblemDistArr: Float32Array;
}

let cachedFields: PrecomputedSealFields | null = null;

function evalCubic(
  p0: [number, number],
  p1: [number, number],
  p2: [number, number],
  p3: [number, number],
  t: number
): [number, number] {
  const mt = 1 - t;
  return [
    mt * mt * mt * p0[0] +
      3 * mt * mt * t * p1[0] +
      3 * mt * t * t * p2[0] +
      t * t * t * p3[0],
    mt * mt * mt * p0[1] +
      3 * mt * mt * t * p1[1] +
      3 * mt * t * t * p2[1] +
      t * t * t * p3[1],
  ];
}

function sampleEmblemPolyline(): Array<[number, number]> {
  // 复刻 Airbnb/script.js 的连续流线型火漆心环浮雕（与图 2 完全一致）
  const cubics: Array<[[number, number], [number, number], [number, number], [number, number]]> = [
    [[0.0, -0.42], [0.062, -0.42], [0.118, -0.34], [0.222, -0.10]],
    [[0.222, -0.10], [0.335, 0.145], [0.392, 0.275], [0.312, 0.378]],
    [[0.312, 0.378], [0.238, 0.462], [0.088, 0.415], [0.0, 0.275]],
    [[0.0, 0.275], [-0.088, 0.165], [-0.128, 0.048], [-0.088, -0.025]],
    [[-0.088, -0.025], [-0.048, -0.095], [0.048, -0.095], [0.088, -0.025]],
    [[0.088, -0.025], [0.128, 0.048], [0.088, 0.165], [0.0, 0.275]],
    [[0.0, 0.275], [-0.088, 0.415], [-0.238, 0.462], [-0.312, 0.378]],
    [[-0.312, 0.378], [-0.392, 0.275], [-0.335, 0.145], [-0.222, -0.10]],
    [[-0.222, -0.10], [-0.118, -0.34], [-0.062, -0.42], [0.0, -0.42]],
  ];
  const pts: Array<[number, number]> = [];
  const steps = 16;
  for (const seg of cubics) {
    for (let i = 0; i < steps; i++) {
      pts.push(evalCubic(seg[0], seg[1], seg[2], seg[3], i / steps));
    }
  }
  return pts;
}

function getSealFields(): PrecomputedSealFields {
  if (cachedFields) return cachedFields;
  const pts = sampleEmblemPolyline();
  const nPts = pts.length;
  const radialArr = new Float32Array(SEAL_TOTAL);
  const waxRadiusArr = new Float32Array(SEAL_TOTAL);
  const emblemDistArr = new Float32Array(SEAL_TOTAL);

  for (let py = 0; py < SEAL_RES; py++) {
    const ny = (((py + 0.5) / SEAL_RES) * 2 - 1) * WORLD_RANGE;
    for (let px = 0; px < SEAL_RES; px++) {
      const nx = (((px + 0.5) / SEAL_RES) * 2 - 1) * WORLD_RANGE;
      const idx = py * SEAL_RES + px;
      const r = Math.hypot(nx, ny);
      const theta = Math.atan2(ny, nx);
      radialArr[idx] = r;

      const t6 = 6 * (theta + Math.PI * 0.5);
      waxRadiusArr[idx] =
        0.955 +
        0.052 * Math.cos(t6) +
        0.014 * Math.cos(3 * (theta + 0.5)) +
        0.012 * Math.sin(2 * (theta - 0.55));

      if (r < 0.68) {
        let minD2 = 99;
        for (let k = 0; k < nPts; k++) {
          const pA = pts[k];
          const pB = pts[(k + 1) % nPts];
          const vx = pB[0] - pA[0];
          const vy = pB[1] - pA[1];
          const wx = nx - pA[0];
          const wy = ny - pA[1];
          const len2 = vx * vx + vy * vy || 1e-6;
          const proj = Math.max(0, Math.min(1, (wx * vx + wy * vy) / len2));
          const dx = wx - proj * vx;
          const dy = wy - proj * vy;
          const d2 = dx * dx + dy * dy;
          if (d2 < minD2) minD2 = d2;
        }
        emblemDistArr[idx] = Math.sqrt(minD2);
      } else {
        emblemDistArr[idx] = 1.0;
      }
    }
  }

  cachedFields = { radialArr, waxRadiusArr, emblemDistArr };
  return cachedFields;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}
function smoothstep(e0: number, e1: number, x: number): number {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
}
function easeOutCubic(t: number): number {
  const u = 1 - clamp01(t);
  return 1 - u * u * u;
}
function easeOutBack(t: number, s = 1.35): number {
  const u = clamp01(t) - 1;
  return 1 + (s + 1) * u * u * u + s * u * u;
}
function easeInOutCubic(t: number): number {
  const u = clamp01(t);
  return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
}

/** 将指定时间帧的 24K 鎏金火漆印章渲染到任意 2D Canvas */
export function drawGoldWaxSealToCanvas(
  ctx: CanvasRenderingContext2D,
  elapsedSec: number,
  lightX = 0,
  lightY = 0
) {
  const { radialArr, waxRadiusArr, emblemDistArr } = getSealFields();
  const heightBuf = new Float32Array(SEAL_TOTAL);
  const alphaBuf = new Float32Array(SEAL_TOTAL);
  const imgData = ctx.createImageData(SEAL_RES, SEAL_RES);
  const outPx = imgData.data;

  const growT = easeOutCubic(elapsedSec / 0.27);
  const flattenT = easeInOutCubic((elapsedSec - 0.24) / 0.22);
  const ruffleT = easeOutBack((elapsedSec - 0.39) / 0.34, 1.15);
  const embossT = easeOutCubic((elapsedSec - 0.38) / 0.32);
  const settleT = smoothstep(0.55, 0.95, elapsedSec);

  const wobble =
    Math.sin(elapsedSec * 19.0) * Math.exp(-elapsedSec * 4.5) * 0.018 * flattenT;
  const sphereR = 0.04 + 0.62 * growT;
  const discR = sphereR + (0.91 - sphereR) * flattenT + wobble;

  const aaWidth = 0.025;
  const rimBeadStrength = Math.max(0, ruffleT) * 0.85;
  const innerRingStrength = embossT;
  const beloStrength = embossT;

  for (let i = 0; i < SEAL_TOTAL; i++) {
    const r = radialArr[i];
    const clR = Math.min(1, Math.max(0, ruffleT));
    const targetR = discR * (1 - clR * 0.96) + waxRadiusArr[i] * (clR * 0.96);
    const effR = targetR + (ruffleT - Math.min(1, ruffleT)) * (waxRadiusArr[i] - 0.88) * 1.4;

    const sdIn = effR - r;
    if (sdIn <= -aaWidth) {
      heightBuf[i] = 0;
      alphaBuf[i] = 0;
      continue;
    }

    alphaBuf[i] = smoothstep(-aaWidth, aaWidth, sdIn);

    const nr = Math.min(1, r / Math.max(0.05, effR));
    const hSphere = 1.05 * Math.sqrt(Math.max(0, 1 - nr * nr * 0.94));
    const edgeRoll = smoothstep(0, 0.16, sdIn);
    const hFlat = (0.44 + 0.07 * Math.cos(nr * Math.PI * 0.5)) * Math.pow(edgeRoll, 0.52);

    let h = hSphere * (1 - flattenT) + hFlat * flattenT;

    if (rimBeadStrength > 0.001) {
      const beadDist = (sdIn - 0.112) / 0.105;
      const outerBead = Math.exp(-beadDist * beadDist * 1.75) * 0.42 * rimBeadStrength;
      const outerLip = Math.exp(-Math.pow((sdIn - 0.038) / 0.044, 2)) * 0.11 * rimBeadStrength;
      const valley = Math.exp(-Math.pow((r - 0.728) / 0.058, 2)) * 0.22 * innerRingStrength;
      const ringRidge = Math.exp(-Math.pow((r - 0.66) / 0.038, 2)) * 0.22 * innerRingStrength;
      const ringInnerGroove =
        Math.exp(-Math.pow((r - 0.602) / 0.03, 2)) * 0.15 * innerRingStrength;
      h += outerBead + outerLip - valley + ringRidge - ringInnerGroove;
    }

    if (beloStrength > 0.001 && r < 0.64) {
      const bd = emblemDistArr[i];
      const strokeHalfW = 0.048;
      if (bd < 0.14) {
        const u = clamp01(1 - bd / strokeHalfW);
        const ridge = Math.pow(u, 0.58) * 0.26 * beloStrength;
        const trench = Math.exp(-Math.pow((bd - 0.064) / 0.022, 2)) * 0.185 * beloStrength;
        h += ridge - trench;
      }
    }

    heightBuf[i] = Math.max(0, h);
  }

  const shOffX = Math.round(9 - 4 * flattenT);
  const shOffY = Math.round(12 - 5 * flattenT);
  const sweepPos = -1.6 + clamp01((elapsedSec - 0.56) / 0.78) * 3.4;
  const sweepActive =
    elapsedSec > 0.56 && elapsedSec < 1.38
      ? Math.sin(clamp01((elapsedSec - 0.56) / 0.78) * Math.PI)
      : 0;

  let lx1 = -0.52 + lightX * 0.35;
  let ly1 = -0.62 + lightY * 0.35;
  let lz1 = 0.59;
  const l1Len = Math.hypot(lx1, ly1, lz1);
  lx1 /= l1Len;
  ly1 /= l1Len;
  lz1 /= l1Len;

  let lx2 = 0.58 - lightX * 0.25;
  let ly2 = 0.66 - lightY * 0.25;
  let lz2 = 0.48;
  const l2Len = Math.hypot(lx2, ly2, lz2);
  lx2 /= l2Len;
  ly2 /= l2Len;
  lz2 /= l2Len;

  let hx1 = lx1,
    hy1 = ly1,
    hz1 = lz1 + 1;
  const h1Len = Math.hypot(hx1, hy1, hz1);
  hx1 /= h1Len;
  hy1 /= h1Len;
  hz1 /= h1Len;

  let hx2 = lx2,
    hy2 = ly2,
    hz2 = lz2 + 1;
  const h2Len = Math.hypot(hx2, hy2, hz2);
  hx2 /= h2Len;
  hy2 /= h2Len;
  hz2 /= h2Len;

  const normalGain = 2.4 + 3.4 * flattenT + 1.4 * settleT;

  for (let py = 0; py < SEAL_RES; py++) {
    const yPrev = Math.max(0, py - 1);
    const yNext = Math.min(SEAL_RES - 1, py + 1);
    const rowOff = py * SEAL_RES;
    const ny = (((py + 0.5) / SEAL_RES) * 2 - 1) * WORLD_RANGE;

    for (let px = 0; px < SEAL_RES; px++) {
      const idx = rowOff + px;
      const p4 = idx * 4;
      const a = alphaBuf[idx];

      let shadowAlpha = 0;
      if (a < 0.995) {
        const sx = px - shOffX;
        const sy = py - shOffY;
        if (sx >= 2 && sx < SEAL_RES - 2 && sy >= 2 && sy < SEAL_RES - 2) {
          const sC =
            alphaBuf[sy * SEAL_RES + sx] * 0.34 +
            alphaBuf[(sy - 2) * SEAL_RES + sx] * 0.165 +
            alphaBuf[(sy + 2) * SEAL_RES + sx] * 0.165 +
            alphaBuf[sy * SEAL_RES + (sx - 2)] * 0.165 +
            alphaBuf[sy * SEAL_RES + (sx + 2)] * 0.165;
          shadowAlpha = sC * (0.20 + 0.08 * flattenT) * Math.min(1, growT * 1.4);
        }
      }

      if (a <= 0.002) {
        outPx[p4] = 88;
        outPx[p4 + 1] = 64;
        outPx[p4 + 2] = 28;
        outPx[p4 + 3] = Math.round(shadowAlpha * 255);
        continue;
      }

      const xPrev = Math.max(0, px - 1);
      const xNext = Math.min(SEAL_RES - 1, px + 1);
      const dhdx = (heightBuf[rowOff + xNext] - heightBuf[rowOff + xPrev]) * normalGain;
      const dhdy = (heightBuf[yNext * SEAL_RES + px] - heightBuf[yPrev * SEAL_RES + px]) * normalGain;

      let nxN = -dhdx;
      let nyN = -dhdy;
      let nzN = 1.0;
      const nLen = Math.hypot(nxN, nyN, nzN);
      nxN /= nLen;
      nyN /= nLen;
      nzN /= nLen;

      const diff1 = Math.max(0, nxN * lx1 + nyN * ly1 + nzN * lz1);
      const diff2 = Math.max(0, nxN * lx2 + nyN * ly2 + nzN * lz2);
      const spec1 = Math.pow(Math.max(0, nxN * hx1 + nyN * hy1 + nzN * hz1), 22);
      const specSharp = Math.pow(Math.max(0, nxN * hx1 + nyN * hy1 + nzN * hz1), 68);
      const spec2 = Math.pow(Math.max(0, nxN * hx2 + nyN * hy2 + nzN * hz2), 16);

      const fresnel = Math.pow(1 - nzN, 2.2);
      const envCoord = nxN * 0.62 + nyN * 0.78;
      const envBand =
        Math.exp(-Math.pow((envCoord + 0.42) / 0.26, 2)) * 0.55 +
        Math.exp(-Math.pow((envCoord - 0.55) / 0.22, 2)) * 0.48;

      const nxW = (((px + 0.5) / SEAL_RES) * 2 - 1) * WORLD_RANGE;
      const diag = nxW * 0.75 + ny * 0.66;
      const sweep =
        sweepActive *
        Math.exp(-Math.pow((diag - sweepPos) / 0.28, 2)) *
        (0.35 + 0.65 * (1 - nzN * 0.4));

      const ao = clamp01(0.36 + heightBuf[idx] * 0.92);
      const lum = clamp01((0.20 + diff1 * 0.64 + diff2 * 0.26 + envBand * 0.28) * ao);

      let rCol: number, gCol: number, bCol: number;
      if (lum < 0.56) {
        const k = lum / 0.56;
        rCol = 88 + (214 - 88) * k;
        gCol = 53 + (146 - 53) * k;
        bCol = 9 + (28 - 9) * k;
      } else {
        const k = (lum - 0.56) / 0.44;
        rCol = 214 + (250 - 214) * k;
        gCol = 146 + (206 - 146) * k;
        bCol = 28 + (74 - 28) * k;
      }

      const hiAdd =
        spec1 * 0.36 + specSharp * 0.92 + spec2 * 0.42 + fresnel * 0.28 + sweep * 0.52;
      rCol = Math.min(255, rCol + hiAdd * 88);
      gCol = Math.min(255, gCol + hiAdd * 80);
      bCol = Math.min(255, bCol + hiAdd * 96);

      const rimDark = 1 - Math.pow(1 - nzN, 2.8) * (0.46 * settleT);
      rCol *= rimDark;
      gCol *= rimDark;
      bCol *= rimDark;

      if (a < 0.995 && shadowAlpha > 0.001) {
        const outA = a + shadowAlpha * (1 - a);
        outPx[p4] = Math.round((rCol * a + 88 * shadowAlpha * (1 - a)) / outA);
        outPx[p4 + 1] = Math.round((gCol * a + 64 * shadowAlpha * (1 - a)) / outA);
        outPx[p4 + 2] = Math.round((bCol * a + 28 * shadowAlpha * (1 - a)) / outA);
        outPx[p4 + 3] = Math.round(outA * 255);
      } else {
        outPx[p4] = Math.round(rCol);
        outPx[p4 + 1] = Math.round(gCol);
        outPx[p4 + 2] = Math.round(bCol);
        outPx[p4 + 3] = Math.round(a * 255);
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);
}

let cachedSettledSealDataUrl: string | null = null;

/** 供 WebGL 卡背贴图直接复用的已冷却 24K 鎏金火漆印章高精 PNG */
export function renderSettledGoldWaxSealDataUrl(): string {
  if (typeof document === 'undefined') return '';
  if (cachedSettledSealDataUrl) return cachedSettledSealDataUrl;
  const canvas = document.createElement('canvas');
  canvas.width = SEAL_RES;
  canvas.height = SEAL_RES;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  drawGoldWaxSealToCanvas(ctx, 1.55, 0, 0);
  cachedSettledSealDataUrl = canvas.toDataURL('image/png');
  return cachedSettledSealDataUrl;
}

export interface GoldWaxSealProps {
  size?: number;
  /** 是否在挂载或 playKey 变更时自动播放 4 阶段融金盖章动效 */
  autoPlay?: boolean;
  playKey?: number | string;
  interactiveRestamp?: boolean;
  onStampComplete?: () => void;
}

export const GoldWaxSeal: React.FC<GoldWaxSealProps> = ({
  size = 96,
  autoPlay = true,
  playKey = 0,
  interactiveRestamp = true,
  onStampComplete,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const animStartRef = useRef<number>(0);
  const lightRef = useRef({ tx: 0, ty: 0, cx: 0, cy: 0 });
  const doneNotifiedRef = useRef(false);

  // 原生端平滑印章弹簧缩放
  const nativeScale = useSharedValue(autoPlay ? 0.15 : 1);
  const nativeOpacity = useSharedValue(autoPlay ? 0 : 1);

  const playNativeAnimation = () => {
    nativeOpacity.value = withTiming(1, { duration: 180 });
    nativeScale.value = withSequence(
      withTiming(0.28, { duration: 60 }),
      withTiming(1.12, { duration: 240, easing: Easing.out(Easing.cubic) }),
      withSpring(1, { damping: 12, stiffness: 190 })
    );
    if (onStampComplete) {
      setTimeout(onStampComplete, 1100);
    }
  };

  const startWebStamp = () => {
    if (Platform.OS !== 'web') {
      playNativeAnimation();
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    doneNotifiedRef.current = false;
    animStartRef.current = performance.now();

    const step = (now: number) => {
      const elapsed = (now - animStartRef.current) / 1000;
      lightRef.current.cx += (lightRef.current.tx - lightRef.current.cx) * 0.12;
      lightRef.current.cy += (lightRef.current.ty - lightRef.current.cy) * 0.12;
      drawGoldWaxSealToCanvas(ctx, elapsed, lightRef.current.cx, lightRef.current.cy);

      const tiltDelta =
        Math.abs(lightRef.current.tx - lightRef.current.cx) +
        Math.abs(lightRef.current.ty - lightRef.current.cy);

      if (elapsed >= 1.25 && !doneNotifiedRef.current) {
        doneNotifiedRef.current = true;
        onStampComplete?.();
      }

      if (elapsed < 1.65 || tiltDelta > 0.005) {
        rafRef.current = requestAnimationFrame(step);
      } else {
        rafRef.current = null;
      }
    };

    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(step);
  };

  useEffect(() => {
    if (Platform.OS !== 'web') {
      if (autoPlay) playNativeAnimation();
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (autoPlay) {
      startWebStamp();
    } else {
      drawGoldWaxSealToCanvas(ctx, 1.55, 0, 0);
    }

    return () => {
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [autoPlay, playKey]);

  const nativeAnimStyle = useAnimatedStyle(() => ({
    opacity: nativeOpacity.value,
    transform: [{ scale: nativeScale.value }],
  }));

  if (Platform.OS === 'web') {
    return (
      <Pressable
        onPress={interactiveRestamp ? startWebStamp : undefined}
        style={[
          styles.wrap,
          { width: size, height: size },
          interactiveRestamp ? ({ cursor: 'pointer' } as any) : null,
        ]}
        accessibilityLabel="鎏金火漆印章"
      >
        <canvas
          ref={canvasRef}
          width={SEAL_RES}
          height={SEAL_RES}
          style={{ width: size, height: size, display: 'block' }}
        />
      </Pressable>
    );
  }

  return (
    <Pressable
      onPress={interactiveRestamp ? playNativeAnimation : undefined}
      style={[styles.wrap, { width: size, height: size }]}
      accessibilityLabel="鎏金火漆印章"
    >
      <Animated.View style={[{ width: size, height: size }, nativeAnimStyle]}>
        <Svg width={size} height={size} viewBox="0 0 120 120">
          <Defs>
            <RadialGradient id="waxGoldOuter" cx="35%" cy="30%" r="72%">
              <Stop offset="0%" stopColor="#FFF0A8" />
              <Stop offset="42%" stopColor="#E9B035" />
              <Stop offset="82%" stopColor="#B87612" />
              <Stop offset="100%" stopColor="#7C4B09" />
            </RadialGradient>
            <LinearGradient id="waxGoldRim" x1="0%" y1="0%" x2="100%" y2="100%">
              <Stop offset="0%" stopColor="#FFF5B8" />
              <Stop offset="50%" stopColor="#D79722" />
              <Stop offset="100%" stopColor="#8C530A" />
            </LinearGradient>
          </Defs>
          {/* 6-lobe scalloped molten gold wax silhouette */}
          <Path
            d="M60 8 C72 8 79 18 90 22 C101 26 110 34 108 46 C106 58 112 68 106 79 C100 90 90 94 80 102 C70 110 58 113 48 106 C38 99 26 98 19 88 C12 78 14 66 11 54 C8 42 15 30 26 24 C37 18 48 8 60 8 Z"
            fill="url(#waxGoldOuter)"
          />
          <Circle cx="60" cy="60" r="37" fill="none" stroke="url(#waxGoldRim)" strokeWidth="4" />
          <Circle cx="60" cy="60" r="32" fill="#D59520" stroke="#9B6210" strokeWidth="1.5" />
          {/* Embossed Bélo-inspired heart loop */}
          <Path
            d="M60 36 C65 36 72 48 77 60 C82 72 78 82 69 83 C64 84 61 79 60 74 C59 79 56 84 51 83 C42 82 38 72 43 60 C48 48 55 36 60 36 Z M60 74 C55 68 54 61 57 57 C59 54 61 54 63 57 C66 61 65 68 60 74 Z"
            fill="none"
            stroke="#FFF0A8"
            strokeWidth="3.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      </Animated.View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
