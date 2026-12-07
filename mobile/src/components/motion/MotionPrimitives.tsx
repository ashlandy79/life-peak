import React, { useEffect } from 'react';
import {
  TouchableOpacity,
  View,
  Text,
  Platform,
  type ViewStyle,
  type StyleProp,
  type TextStyle,
} from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withDelay,
  withSpring,
  Easing,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';

/**
 * 借鉴 greensock/gsap-skills `gsap-utils` 的 Worklet 数学工具集
 */
export function clampWorklet(min: number, max: number, value: number): number {
  'worklet';
  return Math.min(max, Math.max(min, value));
}

export function mapRangeWorklet(
  inMin: number,
  inMax: number,
  outMin: number,
  outMax: number,
  value: number
): number {
  'worklet';
  if (inMax === inMin) return outMin;
  const ratio = (value - inMin) / (inMax - inMin);
  return outMin + ratio * (outMax - outMin);
}

export function snapWorklet(increment: number, value: number): number {
  'worklet';
  return Math.round(value / increment) * increment;
}

/**
 * 借鉴 `gsap-timeline` + `stagger`：60fps 纯 GPU transform/opacity 策展序列入场容器
 */
interface StaggeredEntranceProps {
  index?: number;
  baseDelay?: number;
  staggerMs?: number;
  yOffset?: number;
  scaleFrom?: number;
  reduceMotion?: boolean;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}

export const StaggeredEntrance: React.FC<StaggeredEntranceProps> = ({
  index = 0,
  baseDelay = 40,
  staggerMs = 65,
  yOffset = 18,
  scaleFrom = 0.97,
  reduceMotion = false,
  style,
  children,
}) => {
  const opacity = useSharedValue(reduceMotion ? 1 : 0);
  const translateY = useSharedValue(reduceMotion ? 0 : yOffset);
  const scale = useSharedValue(reduceMotion ? 1 : scaleFrom);

  useEffect(() => {
    if (reduceMotion) {
      opacity.value = 1;
      translateY.value = 0;
      scale.value = 1;
      return;
    }
    const delay = baseDelay + index * staggerMs;
    const easing = Easing.out(Easing.exp);
    opacity.value = withDelay(delay, withTiming(1, { duration: 480, easing }));
    translateY.value = withDelay(delay, withTiming(0, { duration: 540, easing }));
    scale.value = withDelay(delay, withTiming(1, { duration: 520, easing }));
  }, [index, baseDelay, staggerMs, reduceMotion]);

  const animStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }, { scale: scale.value }],
  }));

  return <Animated.View style={[animStyle, style]}>{children}</Animated.View>;
};

/**
 * 借鉴 `gsap-core` 物理弹性按压反馈容器（按下微缩 + 松手 spring 回弹 + 可选触觉震动）
 */
interface TactilePressProps {
  onPress?: () => void;
  disabled?: boolean;
  pressScale?: number;
  haptic?: boolean;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}

export const TactilePress: React.FC<TactilePressProps> = ({
  onPress,
  disabled = false,
  pressScale = 0.96,
  haptic = true,
  style,
  children,
}) => {
  const scale = useSharedValue(1);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handlePressIn = () => {
    scale.value = withTiming(pressScale, {
      duration: 110,
      easing: Easing.out(Easing.quad),
    });
  };

  const handlePressOut = () => {
    scale.value = withSpring(1, {
      damping: 14,
      stiffness: 260,
      mass: 0.7,
    });
  };

  const handlePress = () => {
    if (haptic && Platform.OS !== 'web') {
      try {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      } catch {
        // ignore
      }
    }
    onPress?.();
  };

  return (
    <Animated.View style={animStyle}>
      <TouchableOpacity
        style={style}
        disabled={disabled}
        activeOpacity={0.92}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        onPress={handlePress}
      >
        {children}
      </TouchableOpacity>
    </Animated.View>
  );
};

/**
 * 借鉴 `SplitText` 动效哲学：按段落/字组交错上浮的策展动态排版
 */
interface KineticTextProps {
  text: string;
  style?: StyleProp<TextStyle>;
  containerStyle?: StyleProp<ViewStyle>;
  staggerMs?: number;
  chunkSize?: number;
}

const KineticChunk: React.FC<{
  chunk: string;
  idx: number;
  staggerMs: number;
  style?: StyleProp<TextStyle>;
}> = ({ chunk, idx, staggerMs, style }) => {
  const opacity = useSharedValue(0);
  const translateY = useSharedValue(9);

  useEffect(() => {
    opacity.value = 0;
    translateY.value = 9;
    const delay = Math.min(idx * staggerMs, 420);
    opacity.value = withDelay(
      delay,
      withTiming(1, { duration: 300, easing: Easing.out(Easing.cubic) })
    );
    translateY.value = withDelay(
      delay,
      withTiming(0, { duration: 360, easing: Easing.out(Easing.exp) })
    );
  }, [chunk, idx, staggerMs]);

  const animStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }],
  }));

  return (
    <Animated.View style={animStyle}>
      <Text style={style}>{chunk}</Text>
    </Animated.View>
  );
};

export const KineticText: React.FC<KineticTextProps> = ({
  text,
  style,
  containerStyle,
  staggerMs = 28,
  chunkSize = 2,
}) => {
  const chunks: string[] = [];
  for (let i = 0; i < text.length; i += chunkSize) {
    chunks.push(text.slice(i, i + chunkSize));
  }

  return (
    <View style={[{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' }, containerStyle]}>
      {chunks.map((chunk, idx) => (
        <KineticChunk
          key={`${text}-${idx}`}
          chunk={chunk}
          idx={idx}
          staggerMs={staggerMs}
          style={style}
        />
      ))}
    </View>
  );
};
