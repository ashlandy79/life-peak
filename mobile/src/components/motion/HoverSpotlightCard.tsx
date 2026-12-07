import React, { useEffect, useState } from 'react';
import {
  View,
  Pressable,
  StyleSheet,
  Platform,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
  withRepeat,
  cancelAnimation,
  Easing,
} from 'react-native-reanimated';

interface HoverSpotlightCardProps {
  width: number;
  height: number;
  accentColor: string;
  dimmed: boolean;
  onPress: () => void;
  onHoverChange?: (hovered: boolean) => void;
  children: React.ReactNode;
  bottomSlot?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

/**
 * 借鉴 `xiaxia-motion-library` 23-card-tech & 23-card-pricing：
 * - 悬停/按住时卡面微抬（1.04x / -6px），其余同排卡片柔暗退后
 * - 亮起四角精密定位准星 + 1400ms 往返激光扫描线
 * - Web 端随指针牵引液态玻璃径向反光斑
 */
export const HoverSpotlightCard: React.FC<HoverSpotlightCardProps> = ({
  width,
  height,
  accentColor,
  dimmed,
  onPress,
  onHoverChange,
  children,
  bottomSlot,
  style,
}) => {
  const [active, setActive] = useState(false);
  const [glarePos, setGlarePos] = useState<{ x: number; y: number } | null>(null);

  const activeSV = useSharedValue(0);
  const opacitySV = useSharedValue(1);
  const scanYSV = useSharedValue(6);

  useEffect(() => {
    activeSV.value = withSpring(active ? 1 : 0, { damping: 16, stiffness: 220 });
    if (active) {
      scanYSV.value = 6;
      scanYSV.value = withRepeat(
        withTiming(Math.max(8, height - 8), {
          duration: 1400,
          easing: Easing.inOut(Easing.sin),
        }),
        -1,
        true
      );
    } else {
      cancelAnimation(scanYSV);
    }
  }, [active, height]);

  useEffect(() => {
    opacitySV.value = withTiming(dimmed && !active ? 0.7 : 1, {
      duration: 180,
      easing: Easing.out(Easing.quad),
    });
  }, [dimmed, active]);

  const cardMotionStyle = useAnimatedStyle(() => {
    const scale = 1 + activeSV.value * 0.04;
    const translateY = -activeSV.value * 6;
    return {
      opacity: opacitySV.value,
      transform: [{ translateY }, { scale }],
    };
  });

  const scanLineStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: scanYSV.value }],
  }));

  const setHoveredState = (next: boolean) => {
    setActive(next);
    if (!next) setGlarePos(null);
    onHoverChange?.(next);
  };

  return (
    <Animated.View style={[cardMotionStyle, style]}>
      <Pressable
        onPress={onPress}
        onHoverIn={() => setHoveredState(true)}
        onHoverOut={() => setHoveredState(false)}
        onPressIn={() => {
          if (Platform.OS !== 'web') setActive(true);
        }}
        onPressOut={() => {
          if (Platform.OS !== 'web') setActive(false);
        }}
      >
        <View
          style={{ width, height, position: 'relative' }}
          {...(Platform.OS === 'web'
            ? ({
                onMouseMove: (e: any) => {
                  const rect = e.currentTarget?.getBoundingClientRect?.();
                  if (!rect) return;
                  setGlarePos({
                    x: e.clientX - rect.left,
                    y: e.clientY - rect.top,
                  });
                },
              } as any)
            : {})}
        >
          {children}

          {/* 指针牵引液态玻璃径向反光斑 (Web) */}
          {Platform.OS === 'web' && active && glarePos && (
            <View
              pointerEvents="none"
              style={[
                styles.glareLayer,
                {
                  borderRadius: 14,
                  overflow: 'hidden',
                },
              ]}
            >
              <View
                style={{
                  position: 'absolute',
                  left: glarePos.x - 80,
                  top: glarePos.y - 80,
                  width: 160,
                  height: 160,
                  borderRadius: 80,
                  backgroundColor: 'rgba(255, 255, 255, 0.14)',
                }}
              />
            </View>
          )}

          {/* 四角准星 + 激光扫描线 (仅悬停/按住激活态挂载) */}
          {active && (
            <View pointerEvents="none" style={styles.hudOverlay}>
              <View style={[styles.bracket, styles.bTL, { borderColor: accentColor }]} />
              <View style={[styles.bracket, styles.bTR, { borderColor: accentColor }]} />
              <View style={[styles.bracket, styles.bBL, { borderColor: accentColor }]} />
              <View style={[styles.bracket, styles.bBR, { borderColor: accentColor }]} />

              <Animated.View
                style={[
                  styles.scanLine,
                  {
                    backgroundColor: accentColor,
                    shadowColor: accentColor,
                  },
                  scanLineStyle,
                ]}
              />
            </View>
          )}
        </View>

        {bottomSlot}
      </Pressable>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  glareLayer: {
    ...StyleSheet.absoluteFill,
    zIndex: 15,
  },
  hudOverlay: {
    ...StyleSheet.absoluteFill,
    borderRadius: 14,
    overflow: 'hidden',
    zIndex: 20,
  },
  bracket: {
    position: 'absolute',
    width: 14,
    height: 14,
  },
  bTL: {
    top: 8,
    left: 8,
    borderTopWidth: 1.5,
    borderLeftWidth: 1.5,
  },
  bTR: {
    top: 8,
    right: 8,
    borderTopWidth: 1.5,
    borderRightWidth: 1.5,
  },
  bBL: {
    bottom: 8,
    left: 8,
    borderBottomWidth: 1.5,
    borderLeftWidth: 1.5,
  },
  bBR: {
    bottom: 8,
    right: 8,
    borderBottomWidth: 1.5,
    borderRightWidth: 1.5,
  },
  scanLine: {
    position: 'absolute',
    left: 8,
    right: 8,
    height: 2,
    opacity: 0.8,
    borderRadius: 1,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.9,
    shadowRadius: 8,
    elevation: 4,
  },
});
