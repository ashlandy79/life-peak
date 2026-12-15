import React, { useEffect, useRef } from 'react';

export type ParticleMorphMode = 'to-3d' | 'to-card' | null;
export type ParticleMorphStage = 'scatter' | 'converge';

interface ParticleMorphCanvasProps {
  mode: ParticleMorphMode;
  stage: ParticleMorphStage;
  accentColor?: string;
  className?: string;
}

interface MorphParticle {
  // 卡片矩形上的起/终点（相对画布中心）
  cardX: number;
  cardY: number;
  // 3D 模型轮廓内的起/终点（相对画布中心，偏中下贴合 60% 展台占比）
  modelX: number;
  modelY: number;
  // 螺旋星云轨道参数
  orbitAngle: number;
  orbitRadius: number;
  orbitSpeed: number;
  orbitYBias: number;
  // 当前位置
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  color: string;
  twinklePhase: number;
  twinkleSpeed: number;
  shape: 'dot' | 'diamond' | 'streak';
  delay: number;
}

const PALETTE_BASE = [
  '#e0f2fe',
  '#7dd3fc',
  '#38bdf8',
  '#a5b4fc',
  '#c4b5fd',
  '#fde68a',
  '#ffffff',
];

function rand(a: number, b: number) {
  return a + Math.random() * (b - a);
}

/**
 * 轻量级 2D Canvas 粒子化变形过渡层：
 * - mode="to-3d": 卡片表面崩解为 ~260 颗全息光粒 -> 3D 螺旋星云轻盈环绕（自然承接 GLB 挂载） -> 向中央 3D 模型轮廓急速汇聚并伴随柔和光晕消散
 * - mode="to-card": 粒子自 3D 展台轮廓散射旋出 -> 丝滑回拢并铺满 3:4 闪卡矩形区域，无缝衔接 2.5D 卡片像素重建
 */
export const ParticleMorphCanvas: React.FC<ParticleMorphCanvasProps> = ({
  mode,
  stage,
  accentColor,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<ParticleMorphStage>(stage);
  const stageChangedAtRef = useRef<number>(performance.now());

  useEffect(() => {
    stageRef.current = stage;
    stageChangedAtRef.current = performance.now();
  }, [stage, mode]);

  useEffect(() => {
    if (!mode) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let width = canvas.clientWidth || window.innerWidth;
    let height = canvas.clientHeight || window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = canvas.clientWidth || window.innerWidth;
      height = canvas.clientHeight || window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
    };
    resize();
    window.addEventListener('resize', resize);

    const palette = accentColor ? [accentColor, accentColor, ...PALETTE_BASE] : PALETTE_BASE;

    // 贴合居中大号 3:4 闪卡区域（--pw * 1.12 约 350~400px 宽）
    const cardW = Math.min(width * 0.72, 390);
    const cardH = cardW * 1.3333;
    const cardCenterYOffset = -24;

    // 贴合 60% 初始缩放下的 3D 盲盒展台与主角轮廓
    const modelRadiusX = Math.min(width * 0.24, 155);
    const modelRadiusY = Math.min(height * 0.24, 165);
    const modelCenterYOffset = 10;

    const COUNT = 260;
    const particles: MorphParticle[] = Array.from({ length: COUNT }, (_, i) => {
      // 约 35% 粒子沿着卡片边缘光框分布，65% 铺满卡面主体，形成高级全息崩解轮廓
      let cx: number;
      let cy: number;
      if (i < COUNT * 0.35) {
        const side = i % 4;
        const u = Math.random() - 0.5;
        if (side === 0) {
          cx = u * cardW;
          cy = -cardH * 0.5 + rand(-8, 8);
        } else if (side === 1) {
          cx = u * cardW;
          cy = cardH * 0.5 + rand(-8, 8);
        } else if (side === 2) {
          cx = -cardW * 0.5 + rand(-8, 8);
          cy = u * cardH;
        } else {
          cx = cardW * 0.5 + rand(-8, 8);
          cy = u * cardH;
        }
      } else {
        cx = rand(-0.48, 0.48) * cardW;
        cy = rand(-0.48, 0.48) * cardH;
      }
      cy += cardCenterYOffset;

      // 3D 模型轮廓采样（上窄下宽的盲盒手办 + 地台椭圆）
      const theta = Math.random() * Math.PI * 2;
      const radial = Math.pow(Math.random(), 0.55);
      const isBase = Math.random() < 0.38;
      const mx = Math.cos(theta) * radial * (isBase ? modelRadiusX * 1.15 : modelRadiusX * 0.68);
      const my = isBase
        ? modelCenterYOffset + modelRadiusY * 0.48 + Math.sin(theta) * radial * (modelRadiusY * 0.24)
        : modelCenterYOffset - modelRadiusY * 0.08 + Math.sin(theta) * radial * (modelRadiusY * 0.72);

      const startX = mode === 'to-3d' ? cx : mx;
      const startY = mode === 'to-3d' ? cy : my;

      return {
        cardX: cx,
        cardY: cy,
        modelX: mx,
        modelY: my,
        orbitAngle: Math.atan2(startY, startX) + rand(-0.35, 0.35),
        orbitRadius: rand(Math.min(cardW, height) * 0.16, Math.min(cardW, height) * 0.56),
        orbitSpeed: (mode === 'to-3d' ? 1 : -1) * rand(1.7, 3.2),
        orbitYBias: rand(-90, 80),
        x: startX,
        y: startY,
        vx: rand(-38, 38),
        vy: rand(-55, 25),
        size: rand(1.8, 4.8),
        alpha: 0,
        color: palette[Math.floor(Math.random() * palette.length)],
        twinklePhase: rand(0, Math.PI * 2),
        twinkleSpeed: rand(4.5, 9.5),
        shape: Math.random() < 0.26 ? 'diamond' : Math.random() < 0.45 ? 'streak' : 'dot',
        delay: rand(0, 0.24),
      };
    });

    const startTime = performance.now();
    let lastTime = startTime;

    const render = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      const elapsed = (now - startTime) / 1000;
      const currentStage = stageRef.current;
      const stageElapsed = (now - stageChangedAtRef.current) / 1000;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      const centerX = width * 0.5;
      const centerY = height * 0.5;

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      // 中央柔和全息汇聚光晕
      const haloProgress =
        currentStage === 'scatter'
          ? Math.min(1, elapsed / 0.45)
          : Math.max(0, 1 - stageElapsed / 0.72);
      if (haloProgress > 0.01) {
        const haloRadius =
          currentStage === 'converge'
            ? 120 + (1 - haloProgress) * 140
            : 180 + Math.sin(elapsed * 4) * 18;
        const grad = ctx.createRadialGradient(
          centerX,
          centerY,
          8,
          centerX,
          centerY,
          haloRadius
        );
        grad.addColorStop(0, `rgba(186, 230, 253, ${(0.28 * haloProgress).toFixed(3)})`);
        grad.addColorStop(0.45, `rgba(56, 189, 248, ${(0.14 * haloProgress).toFixed(3)})`);
        grad.addColorStop(1, 'rgba(6, 9, 19, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(centerX, centerY, haloRadius, 0, Math.PI * 2);
        ctx.fill();
      }

      for (const p of particles) {
        const localT = elapsed - p.delay;
        if (localT < 0) continue;

        let targetX: number;
        let targetY: number;
        let pull = 6.2;

        if (currentStage === 'scatter') {
          // 旋涡星云悬浮态：卡面/模型粒子自然剥离，沿立体螺旋轨迹缓缓收缩流动
          p.orbitAngle += p.orbitSpeed * dt;
          const swirlFactor = Math.min(1, localT / 0.48);
          const breathe = 0.88 + 0.12 * Math.sin(elapsed * 3.1 + p.twinklePhase);
          const rx = p.orbitRadius * breathe;
          const ry = p.orbitRadius * 0.62 * breathe;
          const swirlX = Math.cos(p.orbitAngle) * rx;
          const swirlY = Math.sin(p.orbitAngle) * ry + p.orbitYBias * (1 - swirlFactor * 0.35);

          const originX = mode === 'to-3d' ? p.cardX : p.modelX;
          const originY = mode === 'to-3d' ? p.cardY : p.modelY;
          targetX = originX + (swirlX - originX) * swirlFactor;
          targetY = originY + (swirlY - originY) * swirlFactor;
          pull = 5.4;

          const fadeIn = Math.min(1, localT / 0.22);
          p.alpha = fadeIn * (0.62 + 0.38 * Math.sin(elapsed * p.twinkleSpeed + p.twinklePhase));
        } else {
          // 汇聚成型态：所有星尘向目标形态（3D 模型轮廓或 2.5D 卡片轮廓）丝滑收拢并化光消散
          const destX = mode === 'to-3d' ? p.modelX : p.cardX;
          const destY = mode === 'to-3d' ? p.modelY : p.cardY;
          const convT = Math.min(1, stageElapsed / 0.62);
          const spinDecay = (1 - convT) * 0.45;
          p.orbitAngle += p.orbitSpeed * (1.35 + convT) * dt;
          targetX = destX + Math.cos(p.orbitAngle) * 34 * spinDecay;
          targetY = destY + Math.sin(p.orbitAngle) * 24 * spinDecay;
          pull = 9.5 + convT * 8.0;

          const fadeOut = Math.max(0, 1 - Math.max(0, stageElapsed - 0.28) / 0.44);
          p.alpha = fadeOut * (0.72 + 0.28 * Math.sin(elapsed * p.twinkleSpeed + p.twinklePhase));
        }

        // 柔和弹簧插值，保证高帧率丝滑运动与拖尾方向
        const dx = targetX - p.x;
        const dy = targetY - p.y;
        p.vx = (p.vx + dx * pull * dt) * Math.exp(-5.5 * dt);
        p.vy = (p.vy + dy * pull * dt) * Math.exp(-5.5 * dt);
        p.x += dx * Math.min(1, pull * dt) + p.vx * dt * 0.28;
        p.y += dy * Math.min(1, pull * dt) + p.vy * dt * 0.28;

        if (p.alpha <= 0.015) continue;

        const sx = centerX + p.x;
        const sy = centerY + p.y;

        ctx.globalAlpha = Math.max(0, Math.min(1, p.alpha));
        ctx.fillStyle = p.color;

        if (p.shape === 'diamond') {
          const r = p.size * 1.45;
          ctx.beginPath();
          ctx.moveTo(sx, sy - r);
          ctx.lineTo(sx + r * 0.55, sy);
          ctx.lineTo(sx, sy + r);
          ctx.lineTo(sx - r * 0.55, sy);
          ctx.closePath();
          ctx.fill();
        } else if (p.shape === 'streak') {
          const speed = Math.hypot(dx, dy);
          const angle = Math.atan2(dy, dx);
          const len = Math.min(20, p.size * 2.2 + speed * 0.06);
          ctx.save();
          ctx.translate(sx, sy);
          ctx.rotate(angle);
          ctx.beginPath();
          ctx.roundRect(-len * 0.5, -p.size * 0.32, len, p.size * 0.64, p.size * 0.32);
          ctx.fill();
          ctx.restore();
        } else {
          ctx.beginPath();
          ctx.arc(sx, sy, p.size * 0.72, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.restore();
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [mode, accentColor]);

  if (!mode) return null;

  return (
    <canvas
      ref={canvasRef}
      className={`pointer-events-none absolute inset-0 w-full h-full ${className}`}
    />
  );
};
