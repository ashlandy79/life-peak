import React from 'react';
import { View, StyleSheet, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import Svg, {
  Defs,
  LinearGradient as SvgLinearGradient,
  RadialGradient,
  Stop,
  Rect,
  Line,
  Ellipse,
  Circle,
} from 'react-native-svg';
import { useTheme } from '../theme/ThemeContext';

interface FullscreenThemeBackgroundProps {
  customImage?: any;
  overlayOpacity?: number;
  children?: React.ReactNode;
}

/**
 * LIFE PACK V1.0 双主题柔和纸感/深墨蓝背景：
 * - Light（默认）：暖纸白 (#F6F3EC) + 柔暖微光 + 极低对比纸面标尺线，克制透气
 * - Dark：深墨蓝炭灰 (#121622) + 低饱和珍珠虹彩微光，避免纯黑刺眼霓虹感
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
      style={[
        styles.container,
        { backgroundColor: colors.bg },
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
        <Svg
          width="100%"
          height="100%"
          viewBox={`0 0 ${SCREEN_W} ${SCREEN_H}`}
          preserveAspectRatio="xMidYMid slice"
          style={StyleSheet.absoluteFill}
        >
          <Defs>
            {/* 温润纸感 / 柔和深墨蓝垂直层次 */}
            <SvgLinearGradient id="vaultBaseGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <Stop offset="0%" stopColor={isDark ? '#161B2A' : '#F9F6F0'} />
              <Stop offset="52%" stopColor={isDark ? '#121622' : '#F6F3EC'} />
              <Stop offset="100%" stopColor={isDark ? '#0F131E' : '#EFEAE0'} />
            </SvgLinearGradient>

            {/* 顶部柔和珍珠微光（低饱和度，不抢占卡面焦点） */}
            <RadialGradient id="topPrismGlow" cx="50%" cy="14%" rx="68%" ry="38%">
              <Stop
                offset="0%"
                stopColor={isDark ? '#7EC4D9' : '#DFD5F2'}
                stopOpacity={isDark ? '0.09' : '0.32'}
              />
              <Stop
                offset="50%"
                stopColor={isDark ? '#AE9EDE' : '#E7DFC9'}
                stopOpacity={isDark ? '0.05' : '0.16'}
              />
              <Stop offset="100%" stopColor={isDark ? '#121622' : '#F6F3EC'} stopOpacity="0" />
            </RadialGradient>

            {/* 右下极柔余韵回光 */}
            <RadialGradient id="bottomAccentGlow" cx="84%" cy="78%" rx="48%" ry="32%">
              <Stop
                offset="0%"
                stopColor={isDark ? '#D8A2C9' : '#F0DFD0'}
                stopOpacity={isDark ? '0.06' : '0.24'}
              />
              <Stop offset="100%" stopColor={isDark ? '#121622' : '#F6F3EC'} stopOpacity="0" />
            </RadialGradient>
          </Defs>

          <Rect x="0" y="0" width={SCREEN_W} height={SCREEN_H} fill="url(#vaultBaseGrad)" />
          <Rect x="0" y="0" width={SCREEN_W} height={SCREEN_H} fill="url(#topPrismGlow)" />
          <Rect x="0" y="0" width={SCREEN_W} height={SCREEN_H} fill="url(#bottomAccentGlow)" />

          {/* 极细手账/画廊构图参考线 */}
          <Line
            x1="20"
            y1="0"
            x2="20"
            y2={SCREEN_H}
            stroke={isDark ? 'rgba(242,239,233,0.035)' : 'rgba(31,27,24,0.035)'}
            strokeWidth="1"
          />
          <Line
            x1={SCREEN_W - 20}
            y1="0"
            x2={SCREEN_W - 20}
            y2={SCREEN_H}
            stroke={isDark ? 'rgba(242,239,233,0.035)' : 'rgba(31,27,24,0.035)'}
            strokeWidth="1"
          />

          {/* 轻柔细轨道弧线 */}
          <Ellipse
            cx={SCREEN_W * 0.5}
            cy={SCREEN_H * 0.28}
            rx={SCREEN_W * 0.52}
            ry={82}
            transform={`rotate(-9 ${SCREEN_W * 0.5} ${SCREEN_H * 0.28})`}
            fill="none"
            stroke={isDark ? 'rgba(126,196,217,0.09)' : 'rgba(31,27,24,0.05)'}
            strokeWidth="1"
          />
          <Circle
            cx={SCREEN_W * 0.85}
            cy={SCREEN_H * 0.23}
            r="2.2"
            fill={isDark ? 'rgba(126,196,217,0.45)' : 'rgba(180,132,62,0.38)'}
          />
          <Circle
            cx={SCREEN_W * 0.14}
            cy={SCREEN_H * 0.34}
            r="1.8"
            fill={isDark ? 'rgba(216,162,201,0.40)' : 'rgba(134,120,184,0.34)'}
          />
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
