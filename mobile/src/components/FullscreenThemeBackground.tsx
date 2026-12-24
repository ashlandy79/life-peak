import React from 'react';
import { View, StyleSheet, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import Svg, {
  Defs,
  LinearGradient as SvgLinearGradient,
  RadialGradient,
  Stop,
  Rect,
} from 'react-native-svg';
import { useTheme } from '../theme/ThemeContext';

interface FullscreenThemeBackgroundProps {
  customImage?: any;
  overlayOpacity?: number;
  children?: React.ReactNode;
}

/**
 * LIFE PACK V2.1 极简画廊背景：
 * 去掉繁杂标尺线、装饰圆点与噪音壁纸，仅保留极其柔和的温润漫射光场，把舞台 100% 让给卡包与藏卡。
 */
export const FullscreenThemeBackground: React.FC<FullscreenThemeBackgroundProps> = ({
  customImage,
  overlayOpacity = 0,
  children,
}) => {
  const { isDark, colors } = useTheme();
  const { width: SCREEN_W, height: SCREEN_H } = useWindowDimensions();

  return (
    <View
      style={[styles.container, { backgroundColor: colors.bg }]}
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
        <Svg
          width="100%"
          height="100%"
          viewBox={`0 0 ${Math.max(1, SCREEN_W)} ${Math.max(1, SCREEN_H)}`}
          preserveAspectRatio="xMidYMid slice"
          style={StyleSheet.absoluteFill}
        >
          <Defs>
            <SvgLinearGradient id="galleryBase" x1="0%" y1="0%" x2="0%" y2="100%">
              <Stop offset="0%" stopColor={isDark ? '#12151E' : '#FAF8F5'} />
              <Stop offset="55%" stopColor={isDark ? '#0E1015' : '#F6F4F0'} />
              <Stop offset="100%" stopColor={isDark ? '#0B0D12' : '#F0EDE7'} />
            </SvgLinearGradient>

            <RadialGradient id="gallerySoftLight" cx="50%" cy="22%" rx="62%" ry="38%">
              <Stop
                offset="0%"
                stopColor={isDark ? '#4E6B8A' : '#FFFFFF'}
                stopOpacity={isDark ? '0.10' : '0.68'}
              />
              <Stop
                offset="100%"
                stopColor={isDark ? '#0E1015' : '#F6F4F0'}
                stopOpacity="0"
              />
            </RadialGradient>
          </Defs>

          <Rect x="0" y="0" width={SCREEN_W} height={SCREEN_H} fill="url(#galleryBase)" />
          <Rect x="0" y="0" width={SCREEN_W} height={SCREEN_H} fill="url(#gallerySoftLight)" />
        </Svg>
      )}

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
  },
});
