import React, { useMemo, useRef } from 'react';
import { View, Text, StyleSheet, Platform, Dimensions } from 'react-native';
import Svg, { Line, Text as SvgText, G, Circle } from 'react-native-svg';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  runOnJS,
  type SharedValue,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { clampWorklet, snapWorklet } from '../motion/MotionPrimitives';
import { MicroSound } from '../../services/MicroSoundService';

interface ArcMoodDialProps {
  value: number; // 0..100
  onChange: (nextVal: number) => void;
  accentColor: string;
  isDark?: boolean;
  /** 可选外部共享值：传入后在手势拖动帧同步驱动全屏流体渐变与极简表情，实现零延迟联动 */
  externalValueSV?: SharedValue<number>;
  /** 在全画幅低饱和色卡模式下使用高对比深棕墨色刻度 */
  canvasMode?: boolean;
  /** Web 端支持 ← / → 微调刻度 */
  keyboardEnabled?: boolean;
}

const { width: SCREEN_W } = Dimensions.get('window');
const DIAL_W = Math.min(SCREEN_W - 24, 380);
const DIAL_H = 148;
const RADIUS = 228;
const CX = DIAL_W / 2;
const CY = RADIUS + 36;
// 刻度盘跨度：0..100 映射到 -50deg .. +50deg（每 1 单位 = 1.0deg）
const DEG_PER_UNIT = 1.15;

/**
 * 借鉴 greensock/gsap-skills `Draggable` + `snap` + `mapRange` 打造的高精度弧形刻度拨盘：
 * - 手指/鼠标横向拨动旋转弧形刻度
 * - 跨越每 5 格触发微震动反馈 (Haptics)
 * - 松手按速度惯性滑行并磁吸落位到 5 的倍数
 */
export const ArcMoodDial: React.FC<ArcMoodDialProps> = ({
  value,
  onChange,
  accentColor,
  isDark = true,
  externalValueSV,
  canvasMode = false,
  keyboardEnabled = false,
}) => {
  const internalSV = useSharedValue(value);
  const valSV = externalValueSV || internalSV;
  const startValSV = useSharedValue(value);
  const lastHapticSnapRef = useRef<number>(Math.round(value / 5) * 5);

  // 同步外部受控值（仅当手势未拖动时）
  React.useEffect(() => {
    if (Math.abs(valSV.value - value) > 0.5) {
      valSV.value = withSpring(value, { damping: 18, stiffness: 200 });
    }
  }, [value]);

  const emitChange = (nextVal: number) => {
    const rounded = Math.round(nextVal);
    const snapped5 = Math.round(rounded / 5) * 5;
    if (snapped5 !== lastHapticSnapRef.current) {
      lastHapticSnapRef.current = snapped5;
      MicroSound.tick();
      if (Platform.OS !== 'web') {
        try {
          void Haptics.selectionAsync();
        } catch {
          // ignore
        }
      }
    }
    onChange(rounded);
  };

  // PC 端键盘 ← / → 精细调频（按住 Shift 步进 ±5）
  React.useEffect(() => {
    if (!keyboardEnabled || Platform.OS !== 'web' || typeof window === 'undefined') {
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || target?.isContentEditable) return;
      e.preventDefault();
      const step = e.shiftKey ? 5 : 1;
      const dir = e.key === 'ArrowRight' ? 1 : -1;
      const next = Math.max(0, Math.min(100, Math.round(value + dir * step)));
      valSV.value = withSpring(next, { damping: 14, stiffness: 200 });
      emitChange(next);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [keyboardEnabled, value]);

  const panGesture = Gesture.Pan()
    .activeOffsetX([-8, 8])
    .failOffsetY([-18, 18])
    .onBegin(() => {
      startValSV.value = valSV.value;
    })
    .onUpdate((e) => {
      // 向左拖动增加数值，向右拖动减小数值（符合真实物理滚轮直觉）
      const deltaUnits = -e.translationX / 3.2;
      const next = clampWorklet(0, 100, startValSV.value + deltaUnits);
      valSV.value = next;
      runOnJS(emitChange)(next);
    })
    .onEnd((e) => {
      // 惯性滑行估算 + 磁吸到 5 的倍数（21-diffuse-dial 物理微超调回落定格）
      const momentumUnits = (-e.velocityX / 1000) * 14;
      const projected = clampWorklet(0, 100, valSV.value + momentumUnits);
      const snapped = clampWorklet(0, 100, snapWorklet(5, projected));
      valSV.value = withSpring(snapped, {
        damping: 9,
        stiffness: 180,
        mass: 0.8,
      });
      runOnJS(emitChange)(snapped);
    });

  // 旋转弧形刻度盘（与中心指针反向旋转）
  const wheelStyle = useAnimatedStyle(() => {
    const rotDeg = -(valSV.value - 50) * DEG_PER_UNIT;
    return {
      transform: [
        { translateY: CY - DIAL_H / 2 },
        { rotateZ: `${rotDeg}deg` },
        { translateY: -(CY - DIAL_H / 2) },
      ],
    };
  });

  // 预计算 0..100 的所有刻度几何坐标（每 2 单位一条刻度，每 10 单位一条主刻度 + 数字）
  const ticks = useMemo(() => {
    const arr: {
      unit: number;
      isMajor: boolean;
      isMid: boolean;
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      tx: number;
      ty: number;
      angleDeg: number;
    }[] = [];

    for (let u = 0; u <= 100; u += 2) {
      const angleDeg = (u - 50) * DEG_PER_UNIT;
      const rad = ((angleDeg - 90) * Math.PI) / 180;
      const isMajor = u % 10 === 0;
      const isMid = !isMajor && u % 5 === 0;
      const outerR = RADIUS;
      const innerR = isMajor ? RADIUS - 24 : isMid ? RADIUS - 16 : RADIUS - 11;
      const labelR = RADIUS + 18;

      arr.push({
        unit: u,
        isMajor,
        isMid,
        x1: CX + Math.cos(rad) * innerR,
        y1: CY + Math.sin(rad) * innerR,
        x2: CX + Math.cos(rad) * outerR,
        y2: CY + Math.sin(rad) * outerR,
        tx: CX + Math.cos(rad) * labelR,
        ty: CY + Math.sin(rad) * labelR,
        angleDeg,
      });
    }
    return arr;
  }, []);

  const majorColor = canvasMode
    ? 'rgba(34, 29, 26, 0.72)'
    : isDark
    ? 'rgba(244, 246, 250, 0.72)'
    : 'rgba(13, 16, 23, 0.72)';
  const minorColor = canvasMode
    ? 'rgba(34, 29, 26, 0.24)'
    : isDark
    ? 'rgba(148, 163, 184, 0.28)'
    : 'rgba(100, 109, 126, 0.26)';
  const needleStroke = canvasMode ? '#1F1B18' : accentColor;
  const hintColor = canvasMode ? 'rgba(34, 29, 26, 0.62)' : isDark ? '#8C95A8' : '#646D7E';
  const viewportHeight = canvasMode ? 122 : DIAL_H;

  return (
    <View style={styles.container}>
      <GestureDetector gesture={panGesture}>
        <View style={[styles.dialViewport, { width: DIAL_W, height: viewportHeight }]}>
          {/* 旋转刻度弧 */}
          <Animated.View style={[styles.wheelLayer, wheelStyle]}>
            <Svg width={DIAL_W} height={DIAL_H + 40} viewBox={`0 0 ${DIAL_W} ${DIAL_H + 40}`}>
              {ticks.map((t) => {
                const dist = Math.abs(t.unit - value);
                const isPointerCenter = dist <= 1.2;
                const isIridescentSweep = dist > 1.2 && dist <= 10;
                const palette = canvasMode
                  ? ['#1F5E7A', '#5B3A9A', '#9A2F66', '#8A6214']
                  : ['#7CE8FF', '#C084FC', '#F0A8EC', '#FDE68A'];
                const sweepColor = palette[Math.min(3, Math.floor(dist / 2.6))];
                const stroke = isPointerCenter
                  ? needleStroke
                  : isIridescentSweep
                  ? sweepColor
                  : t.isMajor
                  ? majorColor
                  : minorColor;
                const strokeWidth = isPointerCenter
                  ? 3.0
                  : isIridescentSweep
                  ? 2.4
                  : t.isMajor
                  ? 1.8
                  : 1.15;

                return (
                  <G key={t.unit}>
                    <Line
                      x1={t.x1}
                      y1={t.y1}
                      x2={t.x2}
                      y2={t.y2}
                      stroke={stroke}
                      strokeWidth={strokeWidth}
                      strokeLinecap="round"
                    />
                    {t.isMajor && (
                      <SvgText
                        x={t.tx}
                        y={t.ty}
                        fill={isPointerCenter ? needleStroke : isIridescentSweep ? sweepColor : majorColor}
                        fontSize={isPointerCenter ? 14 : 11}
                        fontWeight={isPointerCenter ? '900' : '700'}
                        textAnchor="middle"
                        alignmentBaseline="middle"
                      >
                        {t.unit}
                      </SvgText>
                    )}
                  </G>
                );
              })}
            </Svg>
          </Animated.View>

          {/* 固定中央指针 */}
          <View style={styles.needleOverlay} pointerEvents="none">
            <Svg width={24} height={viewportHeight} viewBox={`0 0 24 ${viewportHeight}`}>
              <Line
                x1="12"
                y1="22"
                x2="12"
                y2="86"
                stroke={needleStroke}
                strokeWidth="3.2"
                strokeLinecap="round"
              />
              <Circle cx="12" cy="90" r="5" fill={needleStroke} />
            </Svg>
          </View>
        </View>
      </GestureDetector>

      <Text style={[styles.dragHint, { color: hintColor }]}>
        ← 左右拨动轮盘，调谐此刻情绪频率 →
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
    alignItems: 'center',
  },
  dialViewport: {
    overflow: 'hidden',
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'flex-start',
  },
  wheelLayer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
  needleOverlay: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'flex-start',
  },
  dragHint: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.6,
    marginTop: -6,
  },
});
