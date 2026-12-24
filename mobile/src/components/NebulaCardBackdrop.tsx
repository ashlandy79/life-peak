import React, { useEffect, useRef } from 'react';
import { View, StyleSheet, Platform, useWindowDimensions } from 'react-native';
import Svg, { Path, Circle } from 'react-native-svg';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  cancelAnimation,
  Easing,
} from 'react-native-reanimated';
import type { CardDefinition } from '../types/card';
import { useMotionAndRender } from '../hooks/useMotionAndRender';
import { MINDSTONE_SWIRL_PATH } from '../utils/mindstoneVectors';

interface NebulaCardBackdropProps {
  card?: CardDefinition | null;
  /** 可选纯色兜底 */
  tintHex?: string;
  /** 强度：reveal 时更浓郁，detail 时克制通透 */
  intensity?: 'normal' | 'reveal';
  /** 卡片翻到正面瞬间，星云雾气轻柔散开呼吸一次（复刻素材库/卡牌 is-vortex-parted） */
  parted?: boolean;
}

const NATIVE_SPARKLES = [
  { x: 16, y: 18, r: 1.6, op: 0.72 },
  { x: 82, y: 15, r: 2.1, op: 0.65 },
  { x: 25, y: 34, r: 1.3, op: 0.56 },
  { x: 75, y: 29, r: 1.8, op: 0.68 },
  { x: 12, y: 60, r: 1.9, op: 0.58 },
  { x: 88, y: 56, r: 1.5, op: 0.62 },
  { x: 22, y: 78, r: 1.7, op: 0.52 },
  { x: 79, y: 81, r: 2.2, op: 0.60 },
  { x: 48, y: 12, r: 1.4, op: 0.55 },
  { x: 56, y: 88, r: 1.5, op: 0.52 },
  { x: 35, y: 22, r: 1.2, op: 0.62 },
  { x: 66, y: 72, r: 1.4, op: 0.58 },
];

/**
 * 1:1 复刻素材库/卡牌（mymind MindStone）白色星云旋转舞台背景：
 * - 日常卡：经典冷银白雾基底 (#cfd6e0) + 双层反向旋转巨幅有机同心云旋 SVG（外层 24s CW、内层 34s CCW）+ 漂浮白色光尘粒子；
 * - 时节限定卡：同款双层有机云旋结构，融入深邃星夜冷蓝/紫罗兰微光；
 * - 所有图层严格 pointerEvents="none"，绝不阻挡任何点击交互。
 */
export const NebulaCardBackdrop: React.FC<NebulaCardBackdropProps> = ({
  card,
  intensity = 'normal',
  parted = false,
}) => {
  const { width, height } = useWindowDimensions();
  const { reduceMotion } = useMotionAndRender();
  const safeW = Math.max(320, width || 390);
  const safeH = Math.max(560, height || 844);
  const vmax = Math.max(safeW, safeH);
  const outerSize = Math.round(vmax * 1.24);
  const innerSize = Math.round(vmax * 0.98);

  const isSeasonal = card?.editionType === 'seasonal';
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const spinCW = useSharedValue(-18);
  const spinCCW = useSharedValue(150);

  useEffect(() => {
    if (reduceMotion) {
      cancelAnimation(spinCW);
      cancelAnimation(spinCCW);
      return;
    }
    spinCW.value = -18;
    spinCW.value = withRepeat(
      withTiming(342, { duration: 24000, easing: Easing.linear }),
      -1,
      false
    );
    spinCCW.value = 150;
    spinCCW.value = withRepeat(
      withTiming(-210, { duration: 34000, easing: Easing.linear }),
      -1,
      false
    );
    return () => {
      cancelAnimation(spinCW);
      cancelAnimation(spinCCW);
    };
  }, [reduceMotion]);

  // Web 端 1:1 复刻素材库/卡牌 漂浮白色魔法星尘粒子引擎
  useEffect(() => {
    if (Platform.OS !== 'web' || reduceMotion) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(safeW * dpr);
    canvas.height = Math.floor(safeH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    interface Particle {
      x: number;
      y: number;
      vx: number;
      vy: number;
      size: number;
      maxAlpha: number;
      life: number;
      maxLife: number;
      phase: number;
      speed: number;
    }

    const spawn = (): Particle => ({
      x: safeW * 0.5 + (Math.random() - 0.5) * safeW * 0.92,
      y: safeH * 0.49 + (Math.random() - 0.5) * safeH * 0.84,
      vx: (Math.random() - 0.5) * 0.24,
      vy: -0.14 - Math.random() * 0.34,
      size: 1.0 + Math.random() * 2.1,
      maxAlpha: 0.28 + Math.random() * 0.56,
      life: 0,
      maxLife: 130 + Math.random() * 160,
      phase: Math.random() * Math.PI * 2,
      speed: 0.035 + Math.random() * 0.055,
    });

    const particles: Particle[] = [];
    const targetCount = intensity === 'reveal' ? 38 : 26;
    for (let i = 0; i < targetCount; i++) {
      const p = spawn();
      p.life = Math.random() * p.maxLife * 0.65;
      particles.push(p);
    }

    let raf = 0;
    const tick = () => {
      ctx.clearRect(0, 0, safeW, safeH);
      if (particles.length < targetCount && Math.random() < 0.32) {
        particles.push(spawn());
      }
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life += 1;
        if (p.life >= p.maxLife) {
          particles.splice(i, 1);
          continue;
        }
        p.x += p.vx;
        p.y += p.vy;
        const prog = p.life / p.maxLife;
        const env =
          prog < 0.2 ? prog / 0.2 : prog > 0.72 ? (1 - prog) / 0.28 : 1;
        const tw = 0.65 + 0.35 * Math.sin(p.phase + p.life * p.speed);
        const a = Math.max(0, Math.min(1, env * p.maxAlpha * tw));

        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size * 2.4);
        if (isSeasonal) {
          g.addColorStop(0, `rgba(224, 242, 254, ${a})`);
          g.addColorStop(0.45, `rgba(196, 181, 253, ${a * 0.55})`);
          g.addColorStop(1, 'rgba(196, 181, 253, 0)');
        } else {
          g.addColorStop(0, `rgba(255, 255, 255, ${a})`);
          g.addColorStop(0.45, `rgba(242, 246, 255, ${a * 0.55})`);
          g.addColorStop(1, 'rgba(255, 255, 255, 0)');
        }
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [safeW, safeH, reduceMotion, intensity, isSeasonal]);

  const outerAnimStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${spinCW.value}deg` }],
  }));

  const innerAnimStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${spinCCW.value}deg` }, { scale: 1.06 }],
  }));

  return (
    <View
      style={[
        styles.root,
        { backgroundColor: isSeasonal ? '#161C32' : '#B5BECE' },
      ]}
      pointerEvents="none"
    >
      {/* Layer 1: 1:1 卡牌/styles.css .modal-backdrop + .vortex-mist-base 银白云雾基底 */}
      <View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          Platform.OS === 'web'
            ? ({
                pointerEvents: 'none',
                background: isSeasonal
                  ? 'radial-gradient(circle at 50% 49%, rgba(36, 48, 86, 0.72) 0%, rgba(56, 72, 120, 0.44) 38%, rgba(28, 36, 66, 0.78) 76%, rgba(15, 20, 38, 0.94) 100%)'
                  : 'radial-gradient(circle at 50% 49%, rgba(96, 106, 126, 0.42) 0%, rgba(226, 232, 243, 0.62) 36%, rgba(236, 241, 250, 0.50) 68%, rgba(124, 134, 156, 0.42) 100%)',
              } as any)
            : {
                backgroundColor: isSeasonal
                  ? 'rgba(22, 28, 50, 0.88)'
                  : 'rgba(182, 192, 208, 0.68)',
              },
        ]}
      />

      {/* Layer 2: 双层巨幅有机同心云旋（外层顺时针 24s / 内层逆时针 34s） */}
      <View
        pointerEvents="none"
        style={[
          styles.vortexCenter,
          { opacity: parted ? 0.24 : 1 },
          Platform.OS === 'web'
            ? ({
                pointerEvents: 'none',
                transition: 'opacity 650ms ease-out',
              } as any)
            : null,
        ]}
      >
        <Animated.View
          pointerEvents="none"
          style={[
            styles.spinnerAbs,
            { width: outerSize, height: outerSize },
            outerAnimStyle,
            Platform.OS === 'web'
              ? ({
                  pointerEvents: 'none',
                  filter: isSeasonal
                    ? 'blur(16px) drop-shadow(0 0 24px rgba(165, 210, 255, 0.42))'
                    : 'blur(14px) drop-shadow(0 0 22px rgba(242, 246, 255, 0.88))',
                } as any)
              : null,
          ]}
        >
          <Svg
            width={outerSize}
            height={outerSize}
            viewBox="0 0 220 314"
            preserveAspectRatio="xMidYMid meet"
            pointerEvents="none"
          >
            <Path
              d={MINDSTONE_SWIRL_PATH}
              fillRule="evenodd"
              fill={
                isSeasonal
                  ? 'rgba(128, 158, 224, 0.42)'
                  : 'rgba(84, 94, 114, 0.68)'
              }
            />
          </Svg>
        </Animated.View>

        <Animated.View
          pointerEvents="none"
          style={[
            styles.spinnerAbs,
            { width: innerSize, height: innerSize, opacity: 0.48 },
            innerAnimStyle,
            Platform.OS === 'web'
              ? ({
                  pointerEvents: 'none',
                  filter: 'blur(18px)',
                } as any)
              : null,
          ]}
        >
          <Svg
            width={innerSize}
            height={innerSize}
            viewBox="0 0 220 314"
            preserveAspectRatio="xMidYMid meet"
            pointerEvents="none"
          >
            <Path
              d={MINDSTONE_SWIRL_PATH}
              fillRule="evenodd"
              fill={
                isSeasonal
                  ? 'rgba(167, 139, 250, 0.34)'
                  : 'rgba(74, 83, 104, 0.50)'
              }
            />
          </Svg>
        </Animated.View>
      </View>

      {/* Layer 3: 柔和文字可读护幕（保证顶部白字月桂与底部毛玻璃胶囊清晰锐利） */}
      <View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          Platform.OS === 'web'
            ? ({
                pointerEvents: 'none',
                background: isSeasonal
                  ? 'radial-gradient(circle at 50% 48%, rgba(14, 19, 38, 0.14) 0%, rgba(10, 14, 28, 0.58) 100%)'
                  : 'radial-gradient(circle at 50% 48%, rgba(110, 120, 142, 0.14) 0%, rgba(92, 102, 124, 0.44) 100%)',
              } as any)
            : {
                backgroundColor: isSeasonal
                  ? 'rgba(12, 16, 32, 0.35)'
                  : 'rgba(96, 106, 126, 0.24)',
              },
        ]}
      />

      {/* Layer 4: 漂浮白色光尘粒子 */}
      {Platform.OS === 'web' ? (
        <canvas
          ref={canvasRef}
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            pointerEvents: 'none',
            zIndex: 3,
          }}
        />
      ) : (
        <Svg
          width={safeW}
          height={safeH}
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        >
          {NATIVE_SPARKLES.map((pt, idx) => (
            <Circle
              key={idx}
              cx={pt.x}
              cy={pt.y}
              r={pt.r * 0.28}
              fill={isSeasonal ? '#E0F2FE' : '#FFFFFF'}
              opacity={pt.op}
            />
          ))}
        </Svg>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    overflow: 'hidden',
    zIndex: 0,
    ...(Platform.OS === 'web' ? ({ pointerEvents: 'none' } as any) : {}),
  },
  vortexCenter: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  spinnerAbs: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
