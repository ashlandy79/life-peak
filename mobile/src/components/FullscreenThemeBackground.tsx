import React, { useEffect, useRef } from 'react';
import { View, StyleSheet, Platform } from 'react-native';
import { Image } from 'expo-image';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import { useTheme } from '../theme/ThemeContext';
import { dayTheme, nightTheme } from '../theme/colors';

interface FullscreenThemeBackgroundProps {
  customImage?: any;
  overlayOpacity?: number;
  children?: React.ReactNode;
}

/**
 * LIFE PACK 移动端全屏双主题背景组件
 * 严格依据《背景图片使用规则》实现：
 * - 独立全屏背景，覆盖整个屏幕容器，绝对定位
 * - 9:19.5 原始比例自适应，不拉伸，contentFit="cover" (Web: background-size: cover)
 * - 零前景元素烘焙，纯净底图
 * - 支持白天/黑夜主题平滑交叉淡入切换
 */
export const FullscreenThemeBackground: React.FC<FullscreenThemeBackgroundProps> = ({
  customImage,
  overlayOpacity = 0,
  children,
}) => {
  const { themeMode } = useTheme();

  // 双图平滑交叉渐变
  const dayOpacity = useSharedValue(themeMode === 'day' ? 1 : 0);
  const nightOpacity = useSharedValue(themeMode === 'night' ? 1 : 0);

  useEffect(() => {
    if (themeMode === 'day') {
      dayOpacity.value = withTiming(1, { duration: 400, easing: Easing.out(Easing.quad) });
      nightOpacity.value = withTiming(0, { duration: 400, easing: Easing.out(Easing.quad) });
    } else {
      nightOpacity.value = withTiming(1, { duration: 400, easing: Easing.out(Easing.quad) });
      dayOpacity.value = withTiming(0, { duration: 400, easing: Easing.out(Easing.quad) });
    }
  }, [themeMode]);

  const animatedDayStyle = useAnimatedStyle(() => ({
    opacity: dayOpacity.value,
  }));

  const animatedNightStyle = useAnimatedStyle(() => ({
    opacity: nightOpacity.value,
  }));

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: themeMode === 'day' ? '#F8F2E8' : '#061326' },
      ]}
      pointerEvents="none"
    >
      {customImage ? (
        <Image
          source={customImage}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          priority="high"
          cachePolicy="memory-disk"
        />
      ) : (
        <>
          {/* 白天手账水彩背景 (day.png) */}
          <Animated.View style={[StyleSheet.absoluteFill, animatedDayStyle]}>
            <Image
              source={dayTheme.bgImage}
              style={StyleSheet.absoluteFill}
              contentFit="cover"
              priority="high"
              cachePolicy="memory-disk"
            />
          </Animated.View>

          {/* 黑夜深蓝宇宙背景 (night.png) */}
          <Animated.View style={[StyleSheet.absoluteFill, animatedNightStyle]}>
            <Image
              source={nightTheme.bgImage}
              style={StyleSheet.absoluteFill}
              contentFit="cover"
              priority="high"
              cachePolicy="memory-disk"
            />
          </Animated.View>
        </>
      )}

      {/* 可选的微光半透遮罩 */}
      {overlayOpacity > 0 && (
        <View
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: '#000000', opacity: overlayOpacity },
          ]}
        />
      )}

      {children}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFill,
    zIndex: 0,
    overflow: 'hidden',
    backgroundColor: '#061326', // 基础底色防白屏闪烁
  },
});
