import React, { useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Platform,
  useWindowDimensions as useRNWindowDimensions,
} from 'react-native';
import { Image } from 'expo-image';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  withSequence,
  cancelAnimation,
  Easing,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { CardDefinition } from '../types/card';
import { StaticCardView } from './StaticCardView';
import { SettingsRepository } from '../services/SettingsRepository';
import { useMotionAndRender } from '../hooks/useMotionAndRender';
import { useTheme } from '../theme/ThemeContext';
import { componentSizes } from '../theme/tokens';
import { TactilePress } from './motion/MotionPrimitives';
import { MagneticPress } from './motion/MagneticPress';

export type VitrineShowcaseState = 'PACK' | 'SEALED' | 'COLLECTED';

interface HolographicPackCardProps {
  onOpenPack: () => void;
  packImage?: any;
  quote?: string;
  packTitle?: string;
  showcaseState?: VitrineShowcaseState;
  isSealedCard?: boolean;
  sealedCard?: CardDefinition;
  onPressCard?: () => void;
  onExtraOpenPack?: () => void;
}

// 动态尺寸在组件内根据窗口宽度自适应计算（兼容移动端竖屏与 PC 端分栏工作台）

export const HolographicPackCard: React.FC<HolographicPackCardProps> = ({
  onOpenPack,
  packImage = require('../../assets/packs/pack_sealed.png'),
  quote = '今天也没啥事，要不要抽一张？',
  packTitle = 'SERIES 01 // HOLO FOIL EDITION',
  showcaseState,
  isSealedCard = false,
  sealedCard,
  onPressCard,
  onExtraOpenPack,
}) => {
  const effectiveState: VitrineShowcaseState =
    showcaseState || (isSealedCard ? 'SEALED' : 'PACK');
  const showingCard = (effectiveState === 'SEALED' || effectiveState === 'COLLECTED') && Boolean(sealedCard);
  const { width: windowWidth, height: windowHeight } = useRNWindowDimensions();
  const isCompactMobile = windowWidth < 960;
  const effectiveWidth = isCompactMobile ? windowWidth : 440;
  const cardWidth = Math.min(Math.max(effectiveWidth - 36, 260), 380);
  const maxPackH = isCompactMobile ? Math.max(250, Math.round(windowHeight * 0.37)) : 370;
  const basePackW = Math.round(cardWidth * 0.62);
  const packHeight = Math.min(Math.round(basePackW * (924 / 565)), maxPackH);
  const packWidth = Math.round(packHeight * (565 / 924));
  const { colors, isDark } = useTheme();
  const { reduceMotion, renderConfig } = useMotionAndRender();
  const allowIdleFloat = !reduceMotion && renderConfig.enableFloatingIdle;
  const translateY = useSharedValue(0);
  const tiltDeg = useSharedValue(0);

  useEffect(() => {
    if (!allowIdleFloat) {
      cancelAnimation(translateY);
      cancelAnimation(tiltDeg);
      translateY.value = 0;
      tiltDeg.value = 0;
      return;
    }

    translateY.value = withRepeat(
      withSequence(
        withTiming(-5, { duration: 2400, easing: Easing.inOut(Easing.quad) }),
        withTiming(0, { duration: 2400, easing: Easing.inOut(Easing.quad) })
      ),
      -1,
      true
    );
    tiltDeg.value = withRepeat(
      withSequence(
        withTiming(0.7, { duration: 3200, easing: Easing.inOut(Easing.quad) }),
        withTiming(-0.7, { duration: 3200, easing: Easing.inOut(Easing.quad) })
      ),
      -1,
      true
    );

    return () => {
      cancelAnimation(translateY);
      cancelAnimation(tiltDeg);
    };
  }, [allowIdleFloat]);

  const animatedPackStyle = useAnimatedStyle(() => {
    return {
      transform: [
        { translateY: translateY.value },
        { rotateZ: `${tiltDeg.value}deg` },
      ],
    };
  });

  const handlePress = async () => {
    try {
      const settings = await SettingsRepository.getSettings();
      if (settings.hapticsEnabled && Platform.OS !== 'web') {
        await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      }
    } catch {
      // ignore
    }
    if (showingCard && onPressCard) {
      onPressCard();
    } else {
      onOpenPack();
    }
  };

  const btnBg = isDark
    ? '#F4F6FA'
    : '#0D1017';
  const btnBorder = isDark
    ? 'rgba(124, 232, 255, 0.7)'
    : 'rgba(13, 16, 23, 0.85)';
  const btnTextColor = isDark ? '#08090D' : '#F4F6FA';
  const accentColor = isDark ? '#0EA5E9' : '#7CE8FF';

  return (
    <View style={styles.cardContainer}>
      {/* 展柜顶部元信息标尺栏 */}
      <View style={styles.vitrineMetaBar}>
        <Text style={[styles.vitrineMetaText, { color: colors.textSecondary }]}>
          {effectiveState === 'SEALED'
            ? 'STATUS // SEALED ARTIFACT'
            : effectiveState === 'COLLECTED'
            ? 'STATUS // TODAY COLLECTED ✦'
            : 'EDITION // SERIES 01'}
        </Text>
        <Text
          style={[
            styles.vitrineMetaText,
            {
              color:
                effectiveState === 'COLLECTED'
                  ? colors.gold
                  : isDark
                  ? colors.holoBlue
                  : colors.textPrimary,
            },
          ]}
        >
          {showingCard ? sealedCard?.cardCode || '#027' : 'NO.01 · HOLO'}
        </Text>
      </View>

      {/* 亚克力展柜取景框 + 居中悬浮镭射卡包 / 封印卡 / 今日已解封真卡 */}
      <TouchableOpacity
        style={styles.touchableCenter}
        onPress={handlePress}
        activeOpacity={0.92}
      >
        <View style={[styles.vitrineFrame, { borderColor: colors.border }]}>
          {/* 四角精密金属定位角标 */}
          <View style={[styles.cornerBracket, styles.cornerTL, { borderColor: isDark ? 'rgba(124, 232, 255, 0.55)' : 'rgba(13, 16, 23, 0.35)' }]} />
          <View style={[styles.cornerBracket, styles.cornerTR, { borderColor: isDark ? 'rgba(124, 232, 255, 0.55)' : 'rgba(13, 16, 23, 0.35)' }]} />
          <View style={[styles.cornerBracket, styles.cornerBL, { borderColor: isDark ? 'rgba(240, 168, 236, 0.45)' : 'rgba(13, 16, 23, 0.35)' }]} />
          <View style={[styles.cornerBracket, styles.cornerBR, { borderColor: isDark ? 'rgba(240, 168, 236, 0.45)' : 'rgba(13, 16, 23, 0.35)' }]} />

          <Animated.View
            style={[
              styles.packWrapper,
              { width: packWidth, height: packHeight },
              animatedPackStyle,
            ]}
          >
            {showingCard && sealedCard ? (
              <StaticCardView
                card={sealedCard}
                width={packWidth}
                height={packHeight * 0.9}
                isSealed={effectiveState === 'SEALED'}
              />
            ) : (
              <Image
                source={packImage}
                style={[styles.packImage, { width: packWidth, height: packHeight }]}
                contentFit="contain"
                transition={300}
              />
            )}
            {/* 展台底部冷光倒影 */}
            <View
              style={[
                styles.packShadow,
                {
                  width: packWidth * 0.7,
                  backgroundColor: isDark
                    ? 'rgba(124, 232, 255, 0.14)'
                    : 'rgba(13, 16, 23, 0.14)',
                },
              ]}
            />
          </Animated.View>
        </View>
      </TouchableOpacity>

      {/* 策展短句 */}
      <Text style={[styles.vitrineQuote, { color: colors.textSecondary }]} numberOfLines={1}>
        {effectiveState === 'SEALED'
          ? `已抽出「${sealedCard?.title || '今日奇遇'}」· 待你长按破封`
          : effectiveState === 'COLLECTED'
          ? `今日奇遇「${sealedCard?.title || '藏卡'}」已解封收录入册`
          : quote}
      </Text>

      {/* 主操作高对比金属质感胶囊按钮 (GSAP 弹性回弹 + PC 双层磁吸) */}
      <MagneticPress>
        <TactilePress
          style={[
            styles.ctaButton,
            {
              backgroundColor: btnBg,
              borderColor: btnBorder,
              shadowColor: isDark ? '#7CE8FF' : '#0D1017',
            },
            Platform.OS === 'web'
              ? ({ className: isDark ? 'frosted-pill-btn-night' : 'frosted-pill-btn-day' } as any)
              : null,
          ]}
          onPress={handlePress}
          haptic={false}
        >
          <Text style={[styles.ctaSparkle, { color: accentColor }]}>
            {effectiveState === 'COLLECTED' ? '★' : '✦'}
          </Text>
          <Text style={[styles.ctaButtonText, { color: btnTextColor }]}>
            {effectiveState === 'SEALED'
              ? '继续这次奇遇'
              : effectiveState === 'COLLECTED'
              ? '鉴赏今日藏卡'
              : '拆开看看'}
          </Text>
          <Text style={[styles.ctaArrow, { color: accentColor }]}>→</Text>
        </TactilePress>
      </MagneticPress>

      {/* V1.0 §2.1：仅在今日卡片已正式入册后才提供温和的额外体验入口，待处理期间绝不出现第二个抽卡主按钮 */}
      {effectiveState === 'COLLECTED' && onExtraOpenPack && (
        <TouchableOpacity
          onPress={onExtraOpenPack}
          activeOpacity={0.75}
          style={styles.extraPackLink}
        >
          <Text style={[styles.extraPackLinkText, { color: colors.textSecondary }]}>
            + 想再拆一包看看？
          </Text>
        </TouchableOpacity>
      )}

      {Platform.OS === 'web' && (
      <style>{`
        .frosted-pill-btn-night {
          backdrop-filter: blur(16px) saturate(180%);
          -webkit-backdrop-filter: blur(16px) saturate(180%);
          box-shadow: 0 8px 24px rgba(101, 189, 242, 0.35), 0 2px 10px rgba(0, 0, 0, 0.4) !important;
          transition: transform 0.2s cubic-bezier(0.2, 0.9, 0.3, 1), box-shadow 0.2s ease;
        }
        .frosted-pill-btn-night:hover {
          transform: scale(1.02);
          box-shadow: 0 10px 30px rgba(101, 189, 242, 0.5), 0 2px 12px rgba(0, 0, 0, 0.5) !important;
        }
        .frosted-pill-btn-night:active {
          transform: scale(0.97);
        }

        .frosted-pill-btn-day {
          backdrop-filter: blur(16px) saturate(180%);
          -webkit-backdrop-filter: blur(16px) saturate(180%);
          box-shadow: 0 8px 20px rgba(214, 174, 114, 0.28), 0 2px 8px rgba(36, 68, 92, 0.12) !important;
          transition: transform 0.2s cubic-bezier(0.2, 0.9, 0.3, 1), box-shadow 0.2s ease;
        }
        .frosted-pill-btn-day:hover {
          transform: scale(1.02);
          box-shadow: 0 10px 24px rgba(214, 174, 114, 0.4), 0 2px 10px rgba(36, 68, 92, 0.16) !important;
        }
        .frosted-pill-btn-day:active {
          transform: scale(0.97);
        }
      `}</style>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  cardContainer: {
    width: '100%',
    alignItems: 'center',
    backgroundColor: 'transparent',
    paddingTop: 0,
    paddingBottom: 12,
    paddingHorizontal: 20,
    position: 'relative',
  },
  vitrineMetaBar: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
    paddingHorizontal: 2,
  },
  vitrineMetaText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.4,
  },
  touchableCenter: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  vitrineFrame: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 20,
    borderWidth: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.02)',
    position: 'relative',
  },
  cornerBracket: {
    position: 'absolute',
    width: 14,
    height: 14,
  },
  cornerTL: {
    top: 8,
    left: 8,
    borderTopWidth: 1.5,
    borderLeftWidth: 1.5,
    borderTopLeftRadius: 4,
  },
  cornerTR: {
    top: 8,
    right: 8,
    borderTopWidth: 1.5,
    borderRightWidth: 1.5,
    borderTopRightRadius: 4,
  },
  cornerBL: {
    bottom: 8,
    left: 8,
    borderBottomWidth: 1.5,
    borderLeftWidth: 1.5,
    borderBottomLeftRadius: 4,
  },
  cornerBR: {
    bottom: 8,
    right: 8,
    borderBottomWidth: 1.5,
    borderRightWidth: 1.5,
    borderBottomRightRadius: 4,
  },
  vitrineQuote: {
    fontSize: 12,
    fontWeight: '500',
    letterSpacing: 0.6,
    marginTop: 12,
    marginBottom: 10,
  },
  packWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 4,
  },
  packImage: {},
  packShadow: {
    position: 'absolute',
    bottom: -10,
    height: 14,
    borderRadius: 8,
    zIndex: -1,
  },
  ctaButton: {
    height: componentSizes.buttonPrimaryHeight, // 严格遵照规范 50 px
    borderRadius: componentSizes.buttonPrimaryRadius, // 严格遵照规范 25 px
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 36,
    borderWidth: 1.5,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 14,
    elevation: 6,
    marginTop: 18,
    minWidth: 200,
  },
  ctaSparkle: {
    fontSize: 15,
    fontWeight: '800',
    marginRight: 8,
  },
  ctaButtonText: {
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 1.2,
  },
  ctaArrow: {
    fontSize: 16,
    fontWeight: '800',
    marginLeft: 8,
  },
  extraPackLink: {
    marginTop: 10,
    paddingVertical: 4,
    paddingHorizontal: 12,
  },
  extraPackLinkText: {
    fontSize: 11.5,
    fontWeight: '600',
    letterSpacing: 0.4,
    textDecorationLine: 'underline',
  },
});
