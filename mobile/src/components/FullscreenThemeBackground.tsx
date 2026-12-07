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

// 使用 hook 获取动态窗口尺寸，适配 PC 端窗口缩放

/**
 * LIFE PACK 路线 A 全屏展柜氛围舞台背景
 * - 暗夜展柜 (#08090D)：哑光碳黑基底 + 顶部斜射体积冷光束 + 极细策展轨道与建筑网格线
 * - 白盒画廊 (#F2F3F6)：极简美术馆柔光基底 + 淡冷灰建筑标尺线
 * 彻底消除旧水彩/玄幻壁纸与潮流镭射卡包的视觉割裂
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
            {/* 主底色垂直微妙层次 */}
            <SvgLinearGradient id="vaultBaseGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <Stop offset="0%" stopColor={isDark ? '#0B0D14' : '#F6F7FA'} />
              <Stop offset="48%" stopColor={isDark ? '#08090D' : '#F2F3F6'} />
              <Stop offset="100%" stopColor={isDark ? '#050609' : '#EAECEF'} />
            </SvgLinearGradient>

            {/* 顶部策展斜射棱镜光柱 */}
            <RadialGradient id="topPrismGlow" cx="50%" cy="16%" rx="68%" ry="42%">
              <Stop
                offset="0%"
                stopColor={isDark ? '#7CE8FF' : '#38BDF8'}
                stopOpacity={isDark ? '0.13' : '0.09'}
              />
              <Stop
                offset="45%"
                stopColor={isDark ? '#A78BFA' : '#A78BFA'}
                stopOpacity={isDark ? '0.07' : '0.04'}
              />
              <Stop offset="100%" stopColor={isDark ? '#08090D' : '#F2F3F6'} stopOpacity="0" />
            </RadialGradient>

            {/* 右下微弱虹彩氛围回光 */}
            <RadialGradient id="bottomAccentGlow" cx="84%" cy="76%" rx="48%" ry="32%">
              <Stop
                offset="0%"
                stopColor={isDark ? '#F0A8EC' : '#F472B6'}
                stopOpacity={isDark ? '0.07' : '0.04'}
              />
              <Stop offset="100%" stopColor={isDark ? '#08090D' : '#F2F3F6'} stopOpacity="0" />
            </RadialGradient>
          </Defs>

          {/* 1. 哑光碳黑 / 白盒画廊基底 */}
          <Rect x="0" y="0" width={SCREEN_W} height={SCREEN_H} fill="url(#vaultBaseGrad)" />

          {/* 2. 策展展柜环境光 */}
          <Rect x="0" y="0" width={SCREEN_W} height={SCREEN_H} fill="url(#topPrismGlow)" />
          <Rect x="0" y="0" width={SCREEN_W} height={SCREEN_H} fill="url(#bottomAccentGlow)" />

          {/* 3. 瑞士平面极细建筑纵横参考线 */}
          <Line
            x1="20"
            y1="0"
            x2="20"
            y2={SCREEN_H}
            stroke={isDark ? 'rgba(255,255,255,0.035)' : 'rgba(13,16,23,0.045)'}
            strokeWidth="1"
          />
          <Line
            x1={SCREEN_W - 20}
            y1="0"
            x2={SCREEN_W - 20}
            y2={SCREEN_H}
            stroke={isDark ? 'rgba(255,255,255,0.035)' : 'rgba(13,16,23,0.045)'}
            strokeWidth="1"
          />
          <Line
            x1="0"
            y1={SCREEN_H * 0.34}
            x2={SCREEN_W}
            y2={SCREEN_H * 0.34}
            stroke={isDark ? 'rgba(255,255,255,0.03)' : 'rgba(13,16,23,0.035)'}
            strokeWidth="1"
          />

          {/* 4. 展台细椭圆星轨线 (呼应卡包视觉语言) */}
          <Ellipse
            cx={SCREEN_W * 0.5}
            cy={SCREEN_H * 0.27}
            rx={SCREEN_W * 0.54}
            ry={88}
            transform={`rotate(-11 ${SCREEN_W * 0.5} ${SCREEN_H * 0.27})`}
            fill="none"
            stroke={isDark ? 'rgba(124,232,255,0.12)' : 'rgba(13,16,23,0.08)'}
            strokeWidth="1"
          />
          <Circle
            cx={SCREEN_W * 0.86}
            cy={SCREEN_H * 0.22}
            r="2.5"
            fill={isDark ? 'rgba(124,232,255,0.65)' : 'rgba(14,165,233,0.55)'}
          />
          <Circle
            cx={SCREEN_W * 0.14}
            cy={SCREEN_H * 0.33}
            r="2"
            fill={isDark ? 'rgba(240,168,236,0.55)' : 'rgba(124,58,237,0.45)'}
          />
        </Svg>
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
    backgroundColor: '#08090D',
  },
});
