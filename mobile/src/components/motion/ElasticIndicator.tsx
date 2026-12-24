import React, { useEffect, useRef } from 'react';
import { View, Platform, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
} from 'react-native-reanimated';

export interface IndicatorLayoutRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface ElasticIndicatorProps {
  layout: IndicatorLayoutRect | null;
  backgroundColor: string;
  borderColor: string;
  borderRadius: number;
  iridescent?: boolean;
  style?: StyleProp<ViewStyle>;
}

const FAST_SPRING = { damping: 24, stiffness: 420, mass: 0.6 };
const SLOW_SPRING = { damping: 20, stiffness: 160, mass: 0.9 };

/**
 * 借鉴 `xiaxia-motion-library` 21-diffuse-dock「光标导航」前后沿时差滑块：
 * - 向右切换时，右沿高速先伸出触碰目标，左沿慢半拍弹性追上收拢
 * - 向左切换时，左沿高速先伸出，右沿随后追上，形成果冻流动质感
 */
export const ElasticIndicator: React.FC<ElasticIndicatorProps> = ({
  layout,
  backgroundColor,
  borderColor,
  borderRadius,
  iridescent = false,
  style,
}) => {
  const initializedRef = useRef(false);
  const leftSV = useSharedValue(layout?.x ?? 0);
  const rightSV = useSharedValue(layout ? layout.x + layout.width : 0);
  const topSV = useSharedValue(layout?.y ?? 0);
  const heightSV = useSharedValue(layout?.height ?? 0);
  const opacitySV = useSharedValue(layout ? 1 : 0);

  useEffect(() => {
    if (!layout || layout.width <= 0 || layout.height <= 0) return;

    const targetLeft = layout.x;
    const targetRight = layout.x + layout.width;

    if (!initializedRef.current) {
      initializedRef.current = true;
      leftSV.value = targetLeft;
      rightSV.value = targetRight;
      topSV.value = layout.y;
      heightSV.value = layout.height;
      opacitySV.value = 1;
      return;
    }

    const movingRight = targetLeft > leftSV.value + 0.5;
    if (movingRight) {
      rightSV.value = withSpring(targetRight, FAST_SPRING);
      leftSV.value = withSpring(targetLeft, SLOW_SPRING);
    } else {
      leftSV.value = withSpring(targetLeft, FAST_SPRING);
      rightSV.value = withSpring(targetRight, SLOW_SPRING);
    }
    topSV.value = withSpring(layout.y, FAST_SPRING);
    heightSV.value = withSpring(layout.height, FAST_SPRING);
    opacitySV.value = 1;
  }, [layout?.x, layout?.y, layout?.width, layout?.height]);

  const animStyle = useAnimatedStyle(() => {
    const w = Math.max(rightSV.value - leftSV.value, 0);
    return {
      position: 'absolute',
      left: leftSV.value,
      top: topSV.value,
      width: w,
      height: heightSV.value,
      opacity: opacitySV.value,
    };
  });

  if (!layout) return null;

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        {
          borderRadius,
          backgroundColor,
          borderWidth: 1,
          borderColor,
        },
        animStyle,
        style,
        Platform.OS === 'web' ? ({ pointerEvents: 'none' } as any) : null,
        Platform.OS === 'web' && iridescent
          ? ({ className: 'elastic-iridescent' } as any)
          : null,
      ]}
    >
      {iridescent && Platform.OS !== 'web' && (
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            inset: 0,
            borderRadius,
            borderWidth: 1,
            borderColor: 'rgba(124, 232, 255, 0.45)',
          }}
        />
      )}
    </Animated.View>
  );
};
