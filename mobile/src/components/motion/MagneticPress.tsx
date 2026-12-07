import React, { useRef } from 'react';
import {
  View,
  Platform,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
} from 'react-native-reanimated';

interface MagneticPressProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  strength?: number;
  disabled?: boolean;
}

const SPRING_CONFIG = { damping: 12, stiffness: 180 };

/**
 * 借鉴 `xiaxia-motion-library` 01-rm11-04「磁吸按钮」分层微距吸引反馈：
 * - 仅在 Web/PC 端指针靠近时触发，移动端/Native 直接透传渲染
 * - 外层底板以 0.18 倍偏移（±6px），内层内容以 0.32 倍偏移（±10px）产生双层景深磁吸感
 */
export const MagneticPress: React.FC<MagneticPressProps> = ({
  children,
  style,
  strength = 1,
  disabled = false,
}) => {
  const sizeRef = useRef<{ width: number; height: number }>({ width: 0, height: 0 });
  const baseX = useSharedValue(0);
  const baseY = useSharedValue(0);
  const innerX = useSharedValue(0);
  const innerY = useSharedValue(0);

  const baseAnimStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: baseX.value }, { translateY: baseY.value }],
  }));

  const innerAnimStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: innerX.value }, { translateY: innerY.value }],
  }));

  if (Platform.OS !== 'web' || disabled) {
    return <View style={style}>{children}</View>;
  }

  const clampVal = (v: number, limit: number) => Math.max(-limit, Math.min(limit, v));

  return (
    <View
      style={[{ padding: 14, margin: -14 }, style]}
      onLayout={(e) => {
        const { width, height } = e.nativeEvent.layout;
        sizeRef.current = { width, height };
      }}
      {...({
        onMouseMove: (e: any) => {
          const rect = e.currentTarget?.getBoundingClientRect?.();
          if (!rect) return;
          const cx = rect.left + rect.width / 2;
          const cy = rect.top + rect.height / 2;
          const dx = (e.clientX - cx) * strength;
          const dy = (e.clientY - cy) * strength;
          baseX.value = clampVal(dx * 0.18, 6);
          baseY.value = clampVal(dy * 0.18, 6);
          innerX.value = clampVal(dx * 0.32, 10);
          innerY.value = clampVal(dy * 0.32, 10);
        },
        onMouseLeave: () => {
          baseX.value = withSpring(0, SPRING_CONFIG);
          baseY.value = withSpring(0, SPRING_CONFIG);
          innerX.value = withSpring(0, SPRING_CONFIG);
          innerY.value = withSpring(0, SPRING_CONFIG);
        },
      } as any)}
    >
      <Animated.View style={baseAnimStyle}>
        <Animated.View style={innerAnimStyle}>{children}</Animated.View>
      </Animated.View>
    </View>
  );
};
