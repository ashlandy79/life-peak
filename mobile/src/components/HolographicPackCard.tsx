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
import {
  CardDefinition,
  EVENT_MATERIAL_STYLES,
  SEASONAL_MATERIAL_STYLE,
  UserCardStatus,
} from '../types/card';
import { StaticCardView } from './StaticCardView';
import { SettingsRepository } from '../services/SettingsRepository';
import { useMotionAndRender } from '../hooks/useMotionAndRender';
import { useTheme } from '../theme/ThemeContext';
import { TactilePress } from './motion/MotionPrimitives';

export type VitrineShowcaseState = 'PACK' | UserCardStatus;

interface HolographicPackCardProps {
  onOpenPack: () => void;
  packImage?: any;
  showcaseState: VitrineShowcaseState;
  todayCard?: CardDefinition | null;
  onPressCard?: () => void;
}

/**
 * LIFE PACK V2.1 首页首屏核心展台：
 * 去掉冗余装饰角标与二次抽卡链接，把 100% 首屏视觉焦点留给今日待拆铝箔卡包或今日卡片。
 */
export const HolographicPackCard: React.FC<HolographicPackCardProps> = ({
  onOpenPack,
  packImage = require('../../assets/packs/lifepack_series01_front.png'),
  showcaseState,
  todayCard,
  onPressCard,
}) => {
  const { width: windowWidth, height: windowHeight } = useRNWindowDimensions();
  const isCompactMobile = windowWidth < 960;
  const maxPackH = isCompactMobile
    ? Math.min(Math.max(270, Math.round(windowHeight * 0.42)), 380)
    : 390;
  const packHeight = maxPackH;
  const packWidth = Math.round(packHeight * 0.6115);
  const cardWidth = Math.round(packWidth * 0.94);
  const cardHeight = Math.round(cardWidth * 1.4);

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
        withTiming(-5, { duration: 2600, easing: Easing.inOut(Easing.quad) }),
        withTiming(0, { duration: 2600, easing: Easing.inOut(Easing.quad) })
      ),
      -1,
      true
    );
    tiltDeg.value = withRepeat(
      withSequence(
        withTiming(0.6, { duration: 3400, easing: Easing.inOut(Easing.quad) }),
        withTiming(-0.6, { duration: 3400, easing: Easing.inOut(Easing.quad) })
      ),
      -1,
      true
    );

    return () => {
      cancelAnimation(translateY);
      cancelAnimation(tiltDeg);
    };
  }, [allowIdleFloat]);

  const animatedFloatStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: translateY.value },
      { rotateZ: `${tiltDeg.value}deg` },
    ],
  }));

  const showingCard = showcaseState !== 'PACK' && Boolean(todayCard);
  const isSkipped = showcaseState === 'SKIPPED';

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
    } else if (showcaseState === 'PACK') {
      onOpenPack();
    }
  };

  const editionTag = todayCard
    ? todayCard.editionType === 'seasonal'
      ? `时节限定 · ${todayCard.seasonalLabel || SEASONAL_MATERIAL_STYLE.label}`
      : `今日小事 · ${EVENT_MATERIAL_STYLES[todayCard.eventCategory]?.label || '慢时光'}`
    : 'SERIES 01 · 蓝莓的冬夜日常';

  const eyebrowLabel =
    showcaseState === 'PACK'
      ? '做好一件事就好'
      : showcaseState === 'SEALED'
      ? '已拆封 · 等待开始'
      : showcaseState === 'ACTIVE'
      ? '正在进行中'
      : showcaseState === 'UNLOCKED_MEMORY'
      ? '已完成 · 待启封入册'
      : showcaseState === 'COLLECTED'
      ? '今日已收藏入册'
      : '今日留白休息';

  return (
    <View style={styles.container}>
      <View style={styles.headerMeta}>
        <Text style={[styles.eyebrowText, { color: colors.textMuted }]}>
          {editionTag}
        </Text>
        <Text style={[styles.headlineText, { color: colors.textPrimary }]}>
          {eyebrowLabel}
        </Text>
      </View>

      <TouchableOpacity
        style={styles.stageTouch}
        onPress={handlePress}
        activeOpacity={0.92}
        accessibilityRole="button"
        accessibilityLabel={showingCard ? '查看今日卡片' : '拆开今日卡包'}
      >
        <Animated.View
          style={[
            styles.visualHolder,
            {
              width: showingCard ? cardWidth : packWidth,
              height: showingCard ? cardHeight : packHeight,
              opacity: isSkipped ? 0.56 : 1,
            },
            animatedFloatStyle,
          ]}
        >
          {showingCard && todayCard ? (
            <StaticCardView
              card={todayCard}
              width={cardWidth}
              height={cardHeight}
              isSealed={showcaseState === 'SEALED' || showcaseState === 'ACTIVE'}
            />
          ) : (
            <Image
              source={packImage}
              style={{ width: packWidth, height: packHeight }}
              contentFit="contain"
              transition={260}
            />
          )}

          <View
            style={[
              styles.softShadow,
              {
                width: (showingCard ? cardWidth : packWidth) * 0.72,
                backgroundColor: isDark
                  ? 'rgba(0, 0, 0, 0.45)'
                  : 'rgba(24, 24, 27, 0.14)',
              },
            ]}
          />
        </Animated.View>
      </TouchableOpacity>

      {showcaseState === 'PACK' && (
        <View style={styles.packActionArea}>
          <TactilePress
            style={[
              styles.primaryPill,
              {
                backgroundColor: isDark ? '#F4F2EC' : '#18181B',
              },
            ]}
            onPress={handlePress}
            haptic={false}
          >
            <Text
              style={[
                styles.primaryPillText,
                { color: isDark ? '#0E1015' : '#FFFFFF' },
              ]}
            >
              拆开今日卡包
            </Text>
          </TactilePress>

          <Text style={[styles.packSubHint, { color: colors.textMuted }]}>
            每天一包未知小事 · 不焦虑、不打卡
          </Text>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
    alignItems: 'center',
    paddingHorizontal: 22,
    paddingTop: 6,
    paddingBottom: 12,
  },
  headerMeta: {
    alignItems: 'center',
    gap: 4,
    marginBottom: 14,
  },
  eyebrowText: {
    fontSize: 11.5,
    fontWeight: '600',
    letterSpacing: 0.6,
  },
  headlineText: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  stageTouch: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
  },
  visualHolder: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  softShadow: {
    position: 'absolute',
    bottom: -14,
    height: 16,
    borderRadius: 12,
    zIndex: -1,
    ...(Platform.OS === 'web' ? ({ filter: 'blur(12px)' } as any) : {}),
  },
  packActionArea: {
    alignItems: 'center',
    marginTop: 22,
    gap: 10,
    width: '100%',
  },
  primaryPill: {
    height: 52,
    minWidth: 224,
    paddingHorizontal: 34,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#18181B',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.14,
    shadowRadius: 18,
    elevation: 6,
  },
  primaryPillText: {
    fontSize: 15.5,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  packSubHint: {
    fontSize: 12,
    fontWeight: '500',
  },
});
