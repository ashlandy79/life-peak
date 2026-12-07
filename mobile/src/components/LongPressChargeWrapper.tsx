import React, { useRef, useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, Platform } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSpring,
  Easing,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';

interface LongPressChargeWrapperProps {
  /** 仅在卡片处于封印状态时启用长按蓄力破封 */
  enabled: boolean;
  /** 长按完成回调 */
  onChargeComplete: () => void;
  /** 蓄力所需时长（毫秒），默认 1100ms 兼顾仪式感与流畅度 */
  chargeDurationMs?: number;
  children: React.ReactNode;
}

const MOVE_CANCEL_PX = 12;
const SHOW_HUD_DELAY_MS = 140;

/**
 * Apple 级「长按聚能破封」无冲突手势容器：
 * - 被动侦听按下与位移：若手指滑动 >= 12px（用户在倾斜旋转 3D 卡面），立即静默让位给 WebGL 3D 检视，零冲突
 * - 原地按住 >= 140ms 后浮现中心星芒环形充能光圈 + 卡片微缩下沉蓄力 + 渐进式 Haptics 脉冲震感
 * - 蓄满 100% 瞬间触发重击震感并执行破封回调
 */
export const LongPressChargeWrapper: React.FC<LongPressChargeWrapperProps> = ({
  enabled,
  onChargeComplete,
  chargeDurationMs = 1100,
  children,
}) => {
  const [charging, setCharging] = useState(false);
  const [percent, setPercent] = useState(0);

  const pressScale = useSharedValue(1);
  const hudOpacity = useSharedValue(0);

  const activeRef = useRef(false);
  const completedRef = useRef(false);
  const startPtRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const startTimeRef = useRef<number>(0);
  const rafRef = useRef<number | null>(null);
  const showTimerRef = useRef<any>(null);
  const lastHapticStepRef = useRef<number>(0);

  const clearTimers = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (showTimerRef.current) {
      clearTimeout(showTimerRef.current);
      showTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => clearTimers();
  }, [clearTimers]);

  const cancelCharge = useCallback(() => {
    if (!activeRef.current) return;
    activeRef.current = false;
    clearTimers();
    setCharging(false);
    setPercent(0);
    pressScale.value = withSpring(1, { damping: 15, stiffness: 240 });
    hudOpacity.value = withTiming(0, { duration: 150 });
  }, [clearTimers]);

  const tickCharge = useCallback(() => {
    if (!activeRef.current || completedRef.current) return;
    const elapsed = Date.now() - startTimeRef.current;
    const p = Math.min(1, elapsed / chargeDurationMs);
    const pct = Math.round(p * 100);
    setPercent(pct);

    // 每上升 25% 触发一次渐进触觉脉冲
    const step = Math.floor(pct / 25);
    if (step > lastHapticStepRef.current && step < 4 && Platform.OS !== 'web') {
      lastHapticStepRef.current = step;
      try {
        void Haptics.impactAsync(
          step >= 3 ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light
        );
      } catch {}
    }

    if (p >= 1) {
      completedRef.current = true;
      activeRef.current = false;
      clearTimers();
      setCharging(false);
      hudOpacity.value = withTiming(0, { duration: 120 });
      pressScale.value = withSpring(1.03, { damping: 10, stiffness: 260 }, () => {
        pressScale.value = withSpring(1, { damping: 14, stiffness: 200 });
      });
      if (Platform.OS !== 'web') {
        try {
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        } catch {}
      }
      onChargeComplete();
      return;
    }

    rafRef.current = requestAnimationFrame(tickCharge);
  }, [chargeDurationMs, clearTimers, onChargeComplete]);

  const beginAt = useCallback(
    (x: number, y: number) => {
      if (!enabled) return;
      clearTimers();
      activeRef.current = true;
      completedRef.current = false;
      lastHapticStepRef.current = 0;
      startPtRef.current = { x, y };
      startTimeRef.current = Date.now();
      setPercent(0);

      showTimerRef.current = setTimeout(() => {
        if (!activeRef.current) return;
        setCharging(true);
        pressScale.value = withTiming(0.962, {
          duration: chargeDurationMs - SHOW_HUD_DELAY_MS,
          easing: Easing.out(Easing.quad),
        });
        hudOpacity.value = withTiming(1, { duration: 160 });
        if (Platform.OS !== 'web') {
          try {
            void Haptics.selectionAsync();
          } catch {}
        }
        rafRef.current = requestAnimationFrame(tickCharge);
      }, SHOW_HUD_DELAY_MS);
    },
    [enabled, chargeDurationMs, clearTimers, tickCharge]
  );

  const moveAt = useCallback(
    (x: number, y: number) => {
      if (!activeRef.current) return;
      const dx = x - startPtRef.current.x;
      const dy = y - startPtRef.current.y;
      if (Math.hypot(dx, dy) >= MOVE_CANCEL_PX) {
        cancelCharge();
      }
    },
    [cancelCharge]
  );

  const scaleStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pressScale.value }],
  }));

  const hudAnimStyle = useAnimatedStyle(() => ({
    opacity: hudOpacity.value,
  }));

  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - percent / 100);

  const webPointerProps =
    Platform.OS === 'web'
      ? ({
          onPointerDownCapture: (e: any) => beginAt(e.clientX ?? 0, e.clientY ?? 0),
          onPointerMoveCapture: (e: any) => moveAt(e.clientX ?? 0, e.clientY ?? 0),
          onPointerUpCapture: () => cancelCharge(),
          onPointerCancelCapture: () => cancelCharge(),
        } as any)
      : {};

  return (
    <Animated.View
      style={[styles.container, scaleStyle]}
      onTouchStart={(e) => {
        const t = e.nativeEvent;
        beginAt(t.pageX ?? 0, t.pageY ?? 0);
      }}
      onTouchMove={(e) => {
        const t = e.nativeEvent;
        moveAt(t.pageX ?? 0, t.pageY ?? 0);
      }}
      onTouchEnd={cancelCharge}
      onTouchCancel={cancelCharge}
      {...webPointerProps}
    >
      {children}

      {/* 居中星芒蓄力环形光圈 HUD */}
      {enabled && charging && (
        <Animated.View pointerEvents="none" style={[styles.hudOverlay, hudAnimStyle]}>
          <View style={styles.ringBadge}>
            <Svg width={108} height={108} viewBox="0 0 108 108">
              <Circle
                cx="54"
                cy="54"
                r={radius}
                stroke="rgba(255, 255, 255, 0.22)"
                strokeWidth="5"
                fill="rgba(8, 11, 18, 0.62)"
              />
              <Circle
                cx="54"
                cy="54"
                r={radius}
                stroke="#7CE8FF"
                strokeWidth="5.5"
                fill="none"
                strokeLinecap="round"
                strokeDasharray={`${circumference} ${circumference}`}
                strokeDashoffset={strokeDashoffset}
                transform="rotate(-90 54 54)"
              />
            </Svg>
            <View style={styles.ringCenterTextWrap}>
              <Text style={styles.ringStar}>✦</Text>
              <Text style={styles.ringPercent}>{`${percent}%`}</Text>
            </View>
          </View>
          <View style={styles.captionPill}>
            <Text style={styles.captionText}>持续按住破除封印...</Text>
          </View>
        </Animated.View>
      )}
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  hudOverlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 60,
  },
  ringBadge: {
    width: 108,
    height: 108,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  ringCenterTextWrap: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringStar: {
    fontSize: 16,
    color: '#FDE047',
    fontWeight: '900',
  },
  ringPercent: {
    fontSize: 15,
    fontWeight: '900',
    color: '#F8FAFC',
    marginTop: 1,
  },
  captionPill: {
    marginTop: 10,
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(8, 11, 18, 0.78)',
    borderWidth: 1,
    borderColor: 'rgba(124, 232, 255, 0.45)',
  },
  captionText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#E2E8F0',
    letterSpacing: 0.6,
  },
});
