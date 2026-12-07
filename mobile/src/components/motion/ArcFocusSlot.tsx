import React, { useEffect } from 'react';
import { View, StyleSheet, Platform } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  interpolate,
  Extrapolation,
  Easing,
  type SharedValue,
} from 'react-native-reanimated';

interface ArcFocusSlotProps {
  idx: number;
  arcFocusSV: SharedValue<number>;
  isActive: boolean;
  dissolveStyle?: any;
  cardWidth: number;
  cardHeight: number;
  children: React.ReactNode;
}

/**
 * 借鉴 `xiaxia-motion-library` 23-card-arc「弧形焦点画廊」：
 * - 3 张候选卡沿半径 900 的圆弧排开，切焦时平滑转动 14° 弧距并产生轻倾与回正缩放
 * - 居中激活卡到达弧顶时触发一束斜向玻璃高光掠过卡面
 */
export const ArcFocusSlot: React.FC<ArcFocusSlotProps> = ({
  idx,
  arcFocusSV,
  isActive,
  dissolveStyle,
  cardWidth,
  cardHeight,
  children,
}) => {
  const sheenXSV = useSharedValue(-cardWidth);
  const sheenOpacitySV = useSharedValue(0);

  useEffect(() => {
    if (isActive) {
      sheenXSV.value = -cardWidth;
      sheenOpacitySV.value = 1;
      sheenXSV.value = withTiming(cardWidth, {
        duration: 700,
        easing: Easing.out(Easing.cubic),
      });
    } else {
      sheenOpacitySV.value = 0;
    }
  }, [isActive, cardWidth]);

  const arcAnimStyle = useAnimatedStyle(() => {
    const rel = idx - arcFocusSV.value;
    const absRel = Math.abs(rel);
    const thetaDeg = rel * 14;
    const theta = (thetaDeg * Math.PI) / 180;
    const R = 900;
    const translateX = R * Math.sin(theta);
    const liftCenter = 10 * Math.max(0, 1 - absRel);
    const translateY = R * (1 - Math.cos(theta)) - liftCenter;
    const scale = interpolate(absRel, [0, 1], [1.08, 0.94], Extrapolation.CLAMP);
    const zIndex = Math.round(30 - absRel * 10);

    return {
      zIndex,
      elevation: Math.max(1, zIndex),
      transform: [
        { translateX },
        { translateY },
        { rotateZ: `${thetaDeg}deg` },
        { scale },
      ],
    };
  });

  const sheenAnimStyle = useAnimatedStyle(() => ({
    opacity: sheenOpacitySV.value,
    transform: [{ translateX: sheenXSV.value }],
  }));

  return (
    <Animated.View
      style={[
        styles.slotOuter,
        {
          width: cardWidth,
          marginLeft: -cardWidth / 2,
        },
        dissolveStyle,
        arcAnimStyle,
      ]}
    >
      <View style={styles.cardWrap}>
        {children}
        {isActive && (
          <View
            pointerEvents="none"
            style={[
              styles.sheenClip,
              { width: cardWidth, height: cardHeight },
            ]}
          >
            <Animated.View
              style={[
                styles.sheenBeam,
                { width: Math.round(cardWidth * 0.65), height: cardHeight },
                Platform.OS === 'web'
                  ? ({ className: 'arc-glass-sheen' } as any)
                  : {
                      backgroundColor: 'rgba(255, 255, 255, 0.24)',
                      transform: [{ skewX: '-16deg' }],
                    },
                sheenAnimStyle,
              ]}
            />
          </View>
        )}
      </View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  slotOuter: {
    position: 'absolute',
    left: '50%',
    top: 16,
    alignItems: 'center',
  },
  cardWrap: {
    position: 'relative',
    alignItems: 'center',
  },
  sheenClip: {
    position: 'absolute',
    top: 0,
    left: 0,
    borderRadius: 20,
    overflow: 'hidden',
    zIndex: 40,
  },
  sheenBeam: {
    position: 'absolute',
    top: 0,
    left: 0,
  },
});
